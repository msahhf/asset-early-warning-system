const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

process.env.INGEST_API_KEY = process.env.INGEST_API_KEY || "test-ingest-key";

const positionConfig = require("../src/config/nodePositions");
const Device = require("../src/models/Device");
const Alert = require("../src/models/Alert");
const SensorLog = require("../src/models/SensorLog");
const ThresholdConfig = require("../src/models/ThresholdConfig");
const SiteConfig = require("../src/models/SiteConfig");
const fusionEngine = require("../src/services/fusionEngine");
const { getNodesOverview } = require("../src/controllers/sensorController");

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

describe("unverified device locations", () => {
  it("configures the two deployed nodes and leaves removed nodes unassigned", () => {
    for (const id of ["1", "2"]) {
      const position = positionConfig.getNodePosition(id);
      assert.equal(position.lat, null, `node ${id} latitude should be unassigned`);
      assert.equal(position.lng, null, `node ${id} longitude should be unassigned`);
      assert.ok(position.name);
      assert.ok(position.zoneId);
    }

    // Nodes 3-5 are not part of the deployment (two nodes + one hub).
    const removed = positionConfig.getNodePosition("3");
    assert.equal(removed.zoneId, "unassigned");
    assert.equal(removed.lat, null);
  });

  it("hides legacy fallback coordinates unless a user verified them", () => {
    assert.deepEqual(
      positionConfig.getDisplayCoordinates({
        deviceId: "1",
        coordinates: { lat: 39.9208, lng: 32.8541 },
        coordinatesVerified: false,
      }),
      { lat: null, lng: null }
    );

    assert.deepEqual(
      positionConfig.getDisplayCoordinates({
        deviceId: "1",
        coordinates: { lat: 39.9208, lng: 32.8541 },
        coordinatesVerified: true,
      }),
      { lat: 39.9208, lng: 32.8541 }
    );
  });

  it("hides default coordinates from unconfigured device IDs", () => {
    assert.deepEqual(
      positionConfig.getDisplayCoordinates({
        deviceId: "99",
        coordinates: { lat: 39.92077, lng: 32.85411 },
        coordinatesVerified: false,
      }),
      { lat: null, lng: null }
    );
  });

  it("keeps a valid saved coordinate when preparing it for display", () => {
    const storedDevice = {
      deviceId: "1",
      coordinates: { lat: 40.7128, lng: -74.006 },
      coordinatesVerified: false,
    };
    assert.deepEqual(
      positionConfig.getDisplayCoordinates(storedDevice),
      { lat: 40.7128, lng: -74.006 }
    );
    assert.deepEqual(storedDevice.coordinates, { lat: 40.7128, lng: -74.006 });
  });

  it("omits old placeholder locations from overview without changing stored positions", async () => {
    const originals = {
      findOne: Device.findOne,
      create: Device.create,
      sensorFind: SensorLog.find,
      alertFind: Alert.find,
      getConfig: ThresholdConfig.getActiveConfig,
      getSite: SiteConfig.getActiveConfig,
    };
    const devices = new Map([
      ["1", { deviceId: "1", coordinates: { lat: 39.9208, lng: 32.8541 }, coordinatesVerified: false, toObject() { return { ...this }; } }],
      ["2", { deviceId: "2", coordinates: { lat: 40.7128, lng: -74.006 }, coordinatesVerified: false, toObject() { return { ...this }; } }],
      ["3", { deviceId: "3", coordinates: { lat: null, lng: null }, coordinatesVerified: false, toObject() { return { ...this }; } }],
      ["4", { deviceId: "4", coordinates: { lat: null, lng: null }, coordinatesVerified: false, toObject() { return { ...this }; } }],
      ["5", { deviceId: "5", coordinates: { lat: null, lng: null }, coordinatesVerified: false, toObject() { return { ...this }; } }],
    ]);
    Device.findOne = async ({ deviceId }) => devices.get(deviceId);
    Device.create = async () => { throw new Error("overview should not create existing devices"); };
    SensorLog.find = () => ({
      sort: () => ({ limit: () => ({ lean: async () => [] }) }),
    });
    Alert.find = () => ({ sort: () => ({ limit: async () => [] }) });
    ThresholdConfig.getActiveConfig = async () => ({});
    SiteConfig.getActiveConfig = async () => ({
      baseCoordinates: { lat: null, lng: null },
      rssiTxPowerAt1m: -59,
      rssiPathLossExponent: 2.0,
    });

    try {
      const res = mockRes();
      await getNodesOverview({ app: { get: () => null } }, res, (error) => { throw error; });

      assert.equal(res.statusCode, 200);
      assert.deepEqual(res.body.nodes[0].device.coordinates, { lat: null, lng: null });
      assert.deepEqual(res.body.nodes[1].device.coordinates, { lat: 40.7128, lng: -74.006 });
      assert.deepEqual(devices.get("1").coordinates, { lat: 39.9208, lng: 32.8541 });
    } finally {
      Device.findOne = originals.findOne;
      Device.create = originals.create;
      SensorLog.find = originals.sensorFind;
      Alert.find = originals.alertFind;
      ThresholdConfig.getActiveConfig = originals.getConfig;
      SiteConfig.getActiveConfig = originals.getSite;
    }
  });

  it("does not give alerts coordinates when none were configured", () => {
    const alert = new Alert({ message: "Fire alert without located devices" });
    assert.equal(alert.coordinates.lat, null);
    assert.equal(alert.coordinates.lng, null);
  });

  it("broadcasts a fire alert without fallback coordinates for an unlocated zone", async () => {
    const originals = {
      find: Device.find,
      updateMany: Device.updateMany,
      alertUpdateMany: Alert.updateMany,
      alertCreate: Alert.create,
      alertCountDocuments: Alert.countDocuments,
    };
    const zoneDevices = [
      {
        _id: "dev1",
        deviceId: "1",
        zoneId: "zone-alpha",
        coordinates: { lat: 39.9208, lng: 32.8541 },
        coordinatesVerified: false,
        contacts: [],
      },
      {
        _id: "dev2",
        deviceId: "2",
        zoneId: "zone-alpha",
        coordinates: { lat: null, lng: null },
        coordinatesVerified: false,
        contacts: [],
      },
    ];
    const emittedEvents = [];
    const fakeIo = {
      to: () => ({ emit: (event, payload) => emittedEvents.push({ event, payload }) }),
    };
    let createdAlert;

    Device.find = () => ({ populate: async () => zoneDevices });
    Device.updateMany = async () => ({ modifiedCount: 2 });
    Alert.updateMany = async () => ({ modifiedCount: 0 });
    Alert.create = async (data) => {
      createdAlert = { ...data, alertId: "alert-1", createdAt: new Date() };
      return createdAlert;
    };
    Alert.countDocuments = async () => 1;
    fusionEngine.activeNodeWarnings.set("1", { timestamp: Date.now(), zoneId: "zone-alpha" });
    fusionEngine.activeNodeWarnings.set("2", { timestamp: Date.now(), zoneId: "zone-alpha" });

    try {
      const result = await fusionEngine._evaluateZoneConsensus("zone-alpha", {
        minNodesForFire: 2,
        windowSeconds: 45,
        cooldownSeconds: 180,
      }, fakeIo);
      const fireEvent = emittedEvents.find((entry) => entry.event === "alert:fire");

      assert.equal(result.status, "fire");
      assert.equal(createdAlert.coordinates, null);
      assert.equal(fireEvent.payload.coordinates, null);
    } finally {
      Device.find = originals.find;
      Device.updateMany = originals.updateMany;
      Alert.updateMany = originals.alertUpdateMany;
      Alert.create = originals.alertCreate;
      Alert.countDocuments = originals.alertCountDocuments;
    }
  });
});
