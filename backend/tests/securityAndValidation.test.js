const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

process.env.INGEST_API_KEY = process.env.INGEST_API_KEY || "test-ingest-key";

const { requireAdminKey } = require("../src/middleware/adminAuth");
const { protect } = require("../src/middleware/authMiddleware");
const { DEFAULT_NODE_KEYS, validateNodeKeysForStartup } = require("../src/config/nodeKeys");
const { updateThresholds, ingestPacket, uploadSensorData } = require("../src/controllers/sensorController");
const { getMyAlerts } = require("../src/controllers/alertController");
const { encodeAssetPacketV3, encodeAssetPacketV2, calculateCrc8 } = require("../src/utils/packetCodec");
const NotificationService = require("../src/services/notificationService");
const Device = require("../src/models/Device");
const Alert = require("../src/models/Alert");
const ThresholdConfig = require("../src/models/ThresholdConfig");
const fusionEngine = require("../src/services/fusionEngine");

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
}

describe("Production PSK enforcement, downgrade protection, and security validation", () => {
  it("rejects production startup when NODE_KEYS_JSON is missing, uses default keys, or has duplicate keys", () => {
    const prevEnv = process.env.NODE_ENV;
    const prevKeys = process.env.NODE_KEYS_JSON;
    process.env.NODE_ENV = "production";

    try {
      delete process.env.NODE_KEYS_JSON;
      assert.throws(() => validateNodeKeysForStartup(), /NODE_KEYS_JSON is required in production/);

      process.env.NODE_KEYS_JSON = JSON.stringify({ "1": DEFAULT_NODE_KEYS["1"] });
      assert.throws(() => validateNodeKeysForStartup(), /default repository PSK is forbidden/);

      const dupKey = "99999999999999999999999999999999";
      process.env.NODE_KEYS_JSON = JSON.stringify({ "1": dupKey, "2": dupKey });
      assert.throws(() => validateNodeKeysForStartup(), /duplicate PSK detected/);

      process.env.NODE_KEYS_JSON = JSON.stringify({
        "1": "11111111111111111111111111111111",
        "2": "22222222222222222222222222222222",
      });
      const loaded = validateNodeKeysForStartup();
      assert.equal(loaded["1"], "11111111111111111111111111111111");
      assert.equal(loaded["3"], undefined);
    } finally {
      if (prevEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevEnv;
      if (prevKeys === undefined) delete process.env.NODE_KEYS_JSON;
      else process.env.NODE_KEYS_JSON = prevKeys;
    }
  });

  it("blocks v1 downgrade, v2 downgrade, unsigned JSON, and legacy /api/sensors/data in production", async () => {
    const prevEnv = process.env.NODE_ENV;
    const prevKeys = process.env.NODE_KEYS_JSON;
    const prodKey1 = "f1e2d3c4b5a69788796a5b4c3d2e1f00";
    process.env.NODE_ENV = "production";
    process.env.NODE_KEYS_JSON = JSON.stringify({ "1": prodKey1 });

    try {
      // 1. v1 CRC-valid downgrade attempt -> 401
      const v1 = Buffer.alloc(13);
      v1.writeUInt8(0x01, 0);
      v1.writeUInt8(1, 1);
      v1.writeInt16LE(250, 2);
      v1.writeUInt8(50, 4);
      v1.writeUInt16LE(3000, 5);
      v1.writeUInt32LE(1, 7);
      v1.writeUInt8(95, 11);
      v1.writeUInt8(calculateCrc8(v1.subarray(0, 12)), 12);

      const resV1 = mockRes();
      await ingestPacket({ body: { rawHex: v1.toString("hex") }, app: { get: () => null } }, resV1, () => {});
      assert.equal(resV1.statusCode, 401);

      // 2. v2 downgrade attempt -> 401
      const v2 = encodeAssetPacketV2({ deviceId: 1, sessionId: 1, seqNo: 1, psk: prodKey1 });
      const resV2 = mockRes();
      await ingestPacket({ body: { rawHex: v2.toString("hex") }, app: { get: () => null } }, resV2, () => {});
      assert.equal(resV2.statusCode, 401);

      // 3. Unsigned plain JSON downgrade attempt -> 401
      const resJson = mockRes();
      await ingestPacket(
        { body: { deviceId: "1", tempC: 30, humidityPct: 40, smokeRaw: 2500, seqNo: 1 }, app: { get: () => null } },
        resJson,
        () => {}
      );
      assert.equal(resJson.statusCode, 401);

      // 4. Legacy /api/sensors/data endpoint -> 403
      const resLegacy = mockRes();
      await uploadSensorData({ body: { deviceId: "1", mq2Value: 2000 }, app: { get: () => null } }, resLegacy, () => {});
      assert.equal(resLegacy.statusCode, 403);

      // 5. Valid production v3 rawHex -> accepted
      const origProcess = fusionEngine.processPacket;
      let captured = null;
      fusionEngine.processPacket = async (pkt) => {
        captured = pkt;
        return { success: true };
      };
      try {
        const v3 = encodeAssetPacketV3({
          deviceId: 1,
          tempC: 26.5,
          humidityPct: 42,
          smokeRaw: 1600,
          bootCounter: 2,
          seqNo: 5,
          psk: prodKey1,
        });
        const resOk = mockRes();
        await ingestPacket({ body: { rawHex: v3.toString("hex") }, app: { get: () => null } }, resOk, () => {});
        assert.equal(resOk.statusCode, 200);
        assert.equal(captured.bootCounter, 2);
        assert.equal(captured.seqNo, 5);
      } finally {
        fusionEngine.processPacket = origProcess;
      }
    } finally {
      if (prevEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevEnv;
      if (prevKeys === undefined) delete process.env.NODE_KEYS_JSON;
      else process.env.NODE_KEYS_JSON = prevKeys;
    }
  });

  it("requireAdminKey and protect fail closed (503) when secrets are unset", async () => {
    const prevAdmin = process.env.ADMIN_API_KEY;
    const prevJwt = process.env.JWT_SECRET;
    delete process.env.ADMIN_API_KEY;
    delete process.env.JWT_SECRET;
    try {
      const resA = mockRes();
      requireAdminKey({ headers: {} }, resA, () => {});
      assert.equal(resA.statusCode, 503);

      const resJ = mockRes();
      await protect({ headers: { authorization: "Bearer fake.token.here" } }, resJ, () => {});
      assert.equal(resJ.statusCode, 503);
    } finally {
      if (prevAdmin !== undefined) process.env.ADMIN_API_KEY = prevAdmin;
      if (prevJwt !== undefined) process.env.JWT_SECRET = prevJwt;
    }
  });

  it("updateThresholds validates bounds and ingestPacket preserves 0 and null", async () => {
    const resBad = mockRes();
    await updateThresholds(
      { body: { smokeThreshold: -5, movingAverageSize: 0, minNodesForFire: 1.5 }, app: { get: () => null } },
      resBad,
      () => {}
    );
    assert.equal(resBad.statusCode, 400);

    const origProcess = fusionEngine.processPacket;
    let captured = null;
    fusionEngine.processPacket = async (pkt) => {
      captured = pkt;
      return { success: true };
    };
    try {
      const resZero = mockRes();
      await ingestPacket(
        { body: { deviceId: "1", temperature: 0, humidity: 0, mq2Value: 0, seqNo: 0, batteryLevel: 0 }, app: { get: () => null } },
        resZero,
        () => {}
      );
      assert.equal(resZero.statusCode, 200);
      assert.equal(captured.tempC, 0);
      assert.equal(captured.humidityPct, 0);
      assert.equal(captured.smokeRaw, 0);

      const resNull = mockRes();
      await ingestPacket(
        { body: { deviceId: "1", tempC: null, humidityPct: null, smokeRaw: 900, seqNo: 5 }, app: { get: () => null } },
        resNull,
        () => {}
      );
      assert.equal(resNull.statusCode, 200);
      assert.equal(captured.tempC, null);
      assert.equal(captured.humidityPct, null);
    } finally {
      fusionEngine.processPacket = origProcess;
    }
  });

  it("updateThresholds validates and persists per-node smoke thresholds", async () => {
    // Out-of-range per-node value -> 400
    const resBad = mockRes();
    await updateThresholds(
      { body: { nodeSmokeThresholds: { "1": 5000 } }, app: { get: () => null } },
      resBad,
      () => {}
    );
    assert.equal(resBad.statusCode, 400);

    // Non-object per-node payload -> 400
    const resBadShape = mockRes();
    await updateThresholds(
      { body: { nodeSmokeThresholds: [1500, 2000] }, app: { get: () => null } },
      resBadShape,
      () => {}
    );
    assert.equal(resBadShape.statusCode, 400);

    // Valid payload is merged (and null clears an override)
    const origGetConfig = ThresholdConfig.getActiveConfig;
    let savedConfig = null;
    ThresholdConfig.getActiveConfig = async () => ({
      smokeThreshold: 1500,
      nodeSmokeThresholds: { "1": 1500, "2": 2000, "3": 1700 },
      markModified() {},
      toJSON() {
        return { smokeThreshold: this.smokeThreshold, nodeSmokeThresholds: this.nodeSmokeThresholds };
      },
      async save() {
        savedConfig = this;
      },
    });
    try {
      const resOk = mockRes();
      await updateThresholds(
        {
          body: { nodeSmokeThresholds: { "2": 2100, "4": 1800, "3": null } },
          app: { get: () => null },
        },
        resOk,
        () => {}
      );
      assert.equal(resOk.statusCode, 200);
      assert.equal(savedConfig.nodeSmokeThresholds["2"], 2100);
      assert.equal(savedConfig.nodeSmokeThresholds["4"], 1800);
      assert.equal(savedConfig.nodeSmokeThresholds["3"], undefined);
      assert.equal(savedConfig.nodeSmokeThresholds["1"], 1500);
    } finally {
      ThresholdConfig.getActiveConfig = origGetConfig;
    }
  });

  it("NotificationService returns skipped when unconfigured and getMyAlerts queries zone/device alerts", async () => {
    const resNotif = await NotificationService.sendPushNotification("tok", "T", "B", { count: 2 });
    assert.equal(resNotif.sent, false);
    assert.equal(resNotif.skipped, true);

    const origDevFind = Device.find;
    const origAlertFind = Alert.find;
    let capturedQuery = null;
    Device.find = () => ({ select: async () => [{ _id: "obj1", deviceId: "1", zoneId: "zone-alpha" }] });
    Alert.find = (q) => {
      capturedQuery = q;
      return { sort: () => ({ populate: async () => [{ alertId: "a1" }] }) };
    };
    try {
      const res = mockRes();
      await getMyAlerts({ user: { id: "u1" } }, res);
      assert.equal(res.statusCode, 200);
      assert.equal(capturedQuery.$or.length, 3);
    } finally {
      Device.find = origDevFind;
      Alert.find = origAlertFind;
    }
  });
});
