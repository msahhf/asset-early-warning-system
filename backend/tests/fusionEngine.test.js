const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");

const fusionEngine = require("../src/services/fusionEngine");
const Device = require("../src/models/Device");
const SensorLog = require("../src/models/SensorLog");
const ThresholdConfig = require("../src/models/ThresholdConfig");
const SiteConfig = require("../src/models/SiteConfig");
const anomalyModel = require("../src/services/anomalyModel");
const { destinationPoint, estimateDistanceM } = require("../src/utils/geo");

function createAtomicDeviceMock(initialDoc) {
  let doc = initialDoc ? { ...initialDoc } : null;

  const origFindOneAndUpdate = Device.findOneAndUpdate;
  const origFindOne = Device.findOne;
  const origCreate = Device.create;
  const origUpdateOne = Device.updateOne;

  Device.findOneAndUpdate = async (filter, update) => {
    if (!doc || doc.deviceId !== filter.deviceId) return null;
    const conds = filter.$or || [];
    const matched = conds.some((c) => {
      if (c.lastBootCounter && typeof c.lastBootCounter === "object" && "$lt" in c.lastBootCounter) {
        return (doc.lastBootCounter || 0) < c.lastBootCounter.$lt;
      }
      if (c.lastBootCounter !== undefined && c.lastSeq && "$lt" in c.lastSeq) {
        return (doc.lastBootCounter || 0) === c.lastBootCounter && (doc.lastSeq || 0) < c.lastSeq.$lt;
      }
      return false;
    });
    if (!matched) return null;

    const prevSnapshot = { ...doc };
    if (update.$set) Object.assign(doc, update.$set);
    if (update.$inc) {
      for (const [k, v] of Object.entries(update.$inc)) {
        doc[k] = (doc[k] || 0) + v;
      }
    }
    return prevSnapshot;
  };

  Device.findOne = async ({ deviceId }) => (doc && doc.deviceId === deviceId ? { ...doc } : null);
  Device.create = async (newDoc) => {
    if (doc && doc.deviceId === newDoc.deviceId) {
      const err = new Error("Duplicate key");
      err.code = 11000;
      throw err;
    }
    doc = { _id: "dev1", ...newDoc };
    return { ...doc };
  };
  Device.updateOne = async (_filter, update) => {
    if (!doc) return { modifiedCount: 0 };
    if (update.$set) Object.assign(doc, update.$set);
    if (update.$inc) {
      for (const [k, v] of Object.entries(update.$inc)) {
        doc[k] = (doc[k] || 0) + v;
      }
    }
    return { modifiedCount: 1 };
  };

  return {
    getDoc: () => doc,
    restore: () => {
      Device.findOneAndUpdate = origFindOneAndUpdate;
      Device.findOne = origFindOne;
      Device.create = origCreate;
      Device.updateOne = origUpdateOne;
    },
  };
}

describe("FusionEngine monotonic bootCounter, concurrency, and degraded-sensor tests", () => {
  const defaultConfig = {
    smokeThreshold: 1500,
    heatRateThresholdCPerSec: 0.15,
    humidityDropThresholdPct: 5.0,
    windowSeconds: 45,
    minNodesForFire: 2,
    cooldownSeconds: 180,
    movingAverageSize: 3,
  };

  const origScoreReading = anomalyModel.scoreReading;

  beforeEach(() => {
    fusionEngine.deviceWindows.clear();
    fusionEngine.activeNodeWarnings.clear();
    fusionEngine.zoneCooldowns.clear();
    fusionEngine.activeZoneFireAlerts.clear();
    // The advisory model queries MongoDB for its baseline; unit tests here
    // exercise the deterministic fusion path without a database connection.
    anomalyModel.scoreReading = async () => null;
  });

  afterEach(() => {
    anomalyModel.scoreReading = origScoreReading;
  });

  it("handles 12 consecutive reboots and rejects replay of first and last packets of old boots", async () => {
    const origGetConfig = ThresholdConfig.getActiveConfig;
    const origGetSite = SiteConfig.getActiveConfig;
    const origLogCreate = SensorLog.create;
    const mock = createAtomicDeviceMock(null);

    ThresholdConfig.getActiveConfig = async () => ({ ...defaultConfig });
    SiteConfig.getActiveConfig = async () => ({
      baseCoordinates: { lat: null, lng: null },
      rssiTxPowerAt1m: -59,
      rssiPathLossExponent: 2.0,
    });
    SensorLog.create = async (doc) => ({ _id: "log1", ...doc });

    try {
      // Simulate 12 consecutive boots; boot 1 sends seq 1..50, boots 2..12 send seq 1..5
      for (let boot = 1; boot <= 12; boot++) {
        const maxSeq = boot === 1 ? 50 : 5;
        for (let seq = 1; seq <= maxSeq; seq++) {
          const res = await fusionEngine.processPacket({
            deviceId: "1",
            tempC: 24,
            humidityPct: 50,
            smokeRaw: 1000,
            bootCounter: boot,
            seqNo: seq,
            source: "hardware",
          });
          assert.equal(res.success, true);
          assert.equal(res.stale, undefined);
        }
      }
      assert.equal(mock.getDoc().lastBootCounter, 12);
      assert.equal(mock.getDoc().lastSeq, 5);

      // Replay FIRST packet of old boot 1 (boot=1, seq=1) -> REJECTED
      const replayBoot1First = await fusionEngine.processPacket({
        deviceId: "1",
        tempC: 24,
        humidityPct: 50,
        smokeRaw: 1000,
        bootCounter: 1,
        seqNo: 1,
        source: "hardware",
      });
      assert.equal(replayBoot1First.stale, true);

      // Replay LAST packet of old boot 1 (boot=1, seq=50) -> REJECTED
      const replayBoot1Last = await fusionEngine.processPacket({
        deviceId: "1",
        tempC: 24,
        humidityPct: 50,
        smokeRaw: 1000,
        bootCounter: 1,
        seqNo: 50,
        source: "hardware",
      });
      assert.equal(replayBoot1Last.stale, true);

      // Replay LAST packet of boot 11 (boot=11, seq=5) -> REJECTED
      const replayBoot11Last = await fusionEngine.processPacket({
        deviceId: "1",
        tempC: 24,
        humidityPct: 50,
        smokeRaw: 1000,
        bootCounter: 11,
        seqNo: 5,
        source: "hardware",
      });
      assert.equal(replayBoot11Last.stale, true);
    } finally {
      mock.restore();
      ThresholdConfig.getActiveConfig = origGetConfig;
      SiteConfig.getActiveConfig = origGetSite;
      SensorLog.create = origLogCreate;
    }
  });

  it("accepts exactly 1 of 10 concurrent identical packet requests via atomic boot/seq claim", async () => {
    const origGetConfig = ThresholdConfig.getActiveConfig;
    const origGetSite = SiteConfig.getActiveConfig;
    const origLogCreate = SensorLog.create;
    const mock = createAtomicDeviceMock({
      _id: "dev1",
      deviceId: "1",
      zoneId: "zone-alpha",
      status: "online",
      lastBootCounter: 3,
      lastSeq: 9,
      totalPacketsReceived: 9,
      totalPacketsLost: 0,
    });

    let logCreates = 0;
    ThresholdConfig.getActiveConfig = async () => ({ ...defaultConfig });
    SiteConfig.getActiveConfig = async () => ({
      baseCoordinates: { lat: null, lng: null },
      rssiTxPowerAt1m: -59,
      rssiPathLossExponent: 2.0,
    });
    SensorLog.create = async (doc) => {
      logCreates++;
      return { _id: `log_${logCreates}`, ...doc };
    };

    try {
      const requests = Array.from({ length: 10 }, () =>
        fusionEngine.processPacket({
          deviceId: "1",
          tempC: 25,
          humidityPct: 48,
          smokeRaw: 1100,
          bootCounter: 3,
          seqNo: 10,
          source: "hardware",
        })
      );

      const results = await Promise.all(requests);
      const accepted = results.filter((r) => !r.stale);
      const rejected = results.filter((r) => r.stale === true);

      assert.equal(accepted.length, 1);
      assert.equal(rejected.length, 9);
      assert.equal(logCreates, 1);
      assert.equal(fusionEngine.deviceWindows.get("1").length, 1);
    } finally {
      mock.restore();
      ThresholdConfig.getActiveConfig = origGetConfig;
      SiteConfig.getActiveConfig = origGetSite;
      SensorLog.create = origLogCreate;
    }
  });

  it("triggers independent smoke alarm when DHT fails (sensorDegraded = true) and emits flag in sensor:update", async () => {
    const origGetConfig = ThresholdConfig.getActiveConfig;
    const origGetSite = SiteConfig.getActiveConfig;
    const origLogCreate = SensorLog.create;
    const mock = createAtomicDeviceMock(null);

    const emittedEvents = [];
    const fakeIo = {
      to: () => ({
        emit: (event, payload) => emittedEvents.push({ event, payload }),
      }),
    };

    ThresholdConfig.getActiveConfig = async () => ({ ...defaultConfig });
    SiteConfig.getActiveConfig = async () => ({
      baseCoordinates: { lat: null, lng: null },
      rssiTxPowerAt1m: -59,
      rssiPathLossExponent: 2.0,
    });
    SensorLog.create = async (doc) => ({ _id: "log1", ...doc });

    try {
      for (let seq = 1; seq <= 3; seq++) {
        await fusionEngine.processPacket(
          {
            deviceId: "1",
            tempC: null,
            humidityPct: null,
            smokeRaw: 1650,
            bootCounter: 1,
            seqNo: seq,
            source: "hardware",
          },
          fakeIo
        );
      }

      const lastSensorUpdate = emittedEvents.filter((e) => e.event === "sensor:update").pop();
      assert.ok(lastSensorUpdate);
      assert.equal(lastSensorUpdate.payload.flags.sensorDegraded, true);
      assert.equal(lastSensorUpdate.payload.flags.smokeFlag, true);
      assert.equal(lastSensorUpdate.payload.status, "warning");
    } finally {
      mock.restore();
      ThresholdConfig.getActiveConfig = origGetConfig;
      SiteConfig.getActiveConfig = origGetSite;
      SensorLog.create = origLogCreate;
    }
  });

  it("stores a location snapshot (zone, coordinates, battery, current RSSI) on each SensorLog", async () => {
    const origGetConfig = ThresholdConfig.getActiveConfig;
    const origGetSite = SiteConfig.getActiveConfig;
    const origLogCreate = SensorLog.create;
    const mock = createAtomicDeviceMock({
      _id: "dev1",
      deviceId: "1",
      zoneId: "zone-alpha",
      status: "online",
      positionMode: "rssi",
      bearingDeg: 90,
      coordinatesVerified: false,
      coordinates: { lat: null, lng: null },
      lastRssi: -90,
      lastBootCounter: 1,
      lastSeq: 0,
    });

    const site = {
      baseCoordinates: { lat: 39.92, lng: 32.85 },
      rssiTxPowerAt1m: -59,
      rssiPathLossExponent: 2.0,
    };
    let captured = null;
    ThresholdConfig.getActiveConfig = async () => ({ ...defaultConfig });
    SiteConfig.getActiveConfig = async () => site;
    SensorLog.create = async (doc) => {
      captured = doc;
      return { _id: "log1", ...doc };
    };

    try {
      await fusionEngine.processPacket({
        deviceId: "1",
        tempC: 25,
        humidityPct: 48,
        smokeRaw: 320,
        bootCounter: 1,
        seqNo: 1,
        batteryPct: 91,
        rssi: -65,
        source: "hardware",
      });

      assert.ok(captured);
      assert.equal(captured.zoneId, "zone-alpha");
      assert.equal(captured.coordinateSource, "pc");
      assert.equal(captured.batteryPct, 91);
      assert.equal(captured.rssi, -65);
      assert.ok(Math.abs(captured.coordinates.lat - 39.92) < 0.01);
      assert.ok(captured.coordinates.lng > 32.85);
      assert.ok(captured.coordinates.lng < 32.86);
      const expected = destinationPoint(
        site.baseCoordinates,
        90,
        estimateDistanceM(-65, site.rssiTxPowerAt1m, site.rssiPathLossExponent)
      );
      assert.ok(Math.abs(captured.coordinates.lat - expected.lat) < 1e-6);
      assert.ok(Math.abs(captured.coordinates.lng - expected.lng) < 1e-6);
    } finally {
      mock.restore();
      ThresholdConfig.getActiveConfig = origGetConfig;
      SiteConfig.getActiveConfig = origGetSite;
      SensorLog.create = origLogCreate;
    }
  });

  it("applies a per-node smoke threshold override over the global threshold", async () => {
    const origGetConfig = ThresholdConfig.getActiveConfig;
    const origGetSite = SiteConfig.getActiveConfig;
    const origLogCreate = SensorLog.create;
    const logs = [];
    SensorLog.create = async (doc) => {
      logs.push(doc);
      return { _id: `log_${logs.length}`, ...doc };
    };

    async function feed(config) {
      const mock = createAtomicDeviceMock(null);
      ThresholdConfig.getActiveConfig = async () => ({ ...config });
      SiteConfig.getActiveConfig = async () => ({
        baseCoordinates: { lat: null, lng: null },
        rssiTxPowerAt1m: -59,
        rssiPathLossExponent: 2.0,
      });
      fusionEngine.deviceWindows.clear();
      try {
        for (let seq = 1; seq <= 3; seq++) {
          await fusionEngine.processPacket({
            deviceId: "1",
            tempC: 25,
            humidityPct: 50,
            smokeRaw: 1600,
            bootCounter: 1,
            seqNo: seq,
            source: "hardware",
          });
        }
      } finally {
        mock.restore();
      }
      return logs[logs.length - 1];
    }

    try {
      // Global threshold 1500, but Node #1 override 2000 -> 1600 stays below its own threshold.
      const withOverride = await feed({
        ...defaultConfig,
        smokeThreshold: 1500,
        nodeSmokeThresholds: { "1": 2000 },
      });
      assert.equal(withOverride.smokeFlag, false);

      logs.length = 0;
      // No override -> global 1500 -> 1600 crosses the threshold.
      const withoutOverride = await feed({
        ...defaultConfig,
        smokeThreshold: 1500,
        nodeSmokeThresholds: {},
      });
      assert.equal(withoutOverride.smokeFlag, true);
    } finally {
      ThresholdConfig.getActiveConfig = origGetConfig;
      SiteConfig.getActiveConfig = origGetSite;
      SensorLog.create = origLogCreate;
    }
  });

  it("rejects invalid/NaN/negative sensor packets with 400 error", async () => {
    await assert.rejects(
      () => fusionEngine.processPacket({ deviceId: "1", tempC: NaN, humidityPct: 50, smokeRaw: 1000 }),
      (err) => err.statusCode === 400
    );
    await assert.rejects(
      () => fusionEngine.processPacket({ deviceId: "1", tempC: 24, humidityPct: 50, smokeRaw: -10 }),
      (err) => err.statusCode === 400
    );
  });

  it("marks stale online devices as offline and clears activeNodeWarnings", async () => {
    const origFind = Device.find;
    let saved = false;
    const staleDevice = {
      deviceId: "1",
      isOnline: true,
      status: "online",
      lastSeen: new Date(Date.now() - 120_000),
      batteryPct: 95,
      save: async function () { saved = true; },
    };

    fusionEngine.activeNodeWarnings.set("1", { timestamp: Date.now(), zoneId: "zone-alpha" });
    Device.find = async () => [staleDevice];

    try {
      const count = await fusionEngine.checkOfflineNodes(null, 60_000);
      assert.equal(count, 1);
      assert.equal(saved, true);
      assert.equal(staleDevice.isOnline, false);
      assert.equal(staleDevice.status, "offline");
      assert.equal(fusionEngine.activeNodeWarnings.has("1"), false);
    } finally {
      Device.find = origFind;
    }
  });

});
