const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

process.env.INGEST_API_KEY = process.env.INGEST_API_KEY || "test-ingest-key";

const {
  buildSensorExportQuery,
  sensorLogToExportRecord,
  serializeSensorLogsCsv,
  serializeSensorLogsJson,
} = require("../src/utils/sensorExport");
const SensorLog = require("../src/models/SensorLog");
const { exportSensorLogs } = require("../src/controllers/sensorController");

function mockRes() {
  const headers = {};
  return {
    statusCode: 200,
    body: null,
    headers,
    setHeader(name, value) {
      headers[name.toLowerCase()] = value;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
    send(data) {
      this.body = data;
      return this;
    },
  };
}

describe("sensor export query + serialization", () => {
  it("builds a safe hardware-only filter with time bounds, device and limit", () => {
    const q = buildSensorExportQuery({
      format: "csv",
      deviceId: "1",
      from: "2026-12-01T00:00:00.000Z",
      to: "2026-12-02T00:00:00.000Z",
      limit: "500",
    });

    assert.equal(q.error, undefined);
    assert.equal(q.format, "csv");
    assert.equal(q.filter.source, "hardware");
    assert.equal(q.filter.deviceId, "1");
    assert.equal(q.filter.timestamp.$gte.toISOString(), "2026-12-01T00:00:00.000Z");
    assert.equal(q.filter.timestamp.$lt.toISOString(), "2026-12-02T00:00:00.000Z");
    assert.equal(q.limit, 500);
  });

  it("rejects invalid format, invalid dates, reversed ranges, and clamps limit", () => {
    assert.match(buildSensorExportQuery({ format: "xml" }).error, /format/);
    assert.match(buildSensorExportQuery({ from: "not-a-date" }).error, /from/);
    assert.match(
      buildSensorExportQuery({
        from: "2026-12-02T00:00:00.000Z",
        to: "2026-12-01T00:00:00.000Z",
      }).error,
      /before/
    );
    assert.equal(buildSensorExportQuery({ limit: "0" }).error !== undefined, true);
    assert.equal(buildSensorExportQuery({ limit: "9999999" }).limit, 200000);
    assert.equal(buildSensorExportQuery({}).limit, 100000);
  });

  it("flattens a log with coordinates into an export record", () => {
    const rec = sensorLogToExportRecord({
      timestamp: new Date("2026-12-01T12:00:00.000Z"),
      deviceId: "1",
      zoneId: "zone-alpha",
      coordinates: { lat: 39.92, lng: 32.85 },
      coordinateSource: "pc",
      smokeRaw: 310,
      movingAvgSmoke: 305.5,
      tempC: 26.5,
      humidityPct: 41,
      batteryPct: 94,
      rssi: -63,
      gasStatus: "safe",
      smokeFlag: false,
      heatRateFlag: true,
      humidityDropFlag: false,
      rawSeqNo: 42,
      source: "hardware",
    });

    assert.deepEqual(rec, {
      timestamp: "2026-12-01T12:00:00.000Z",
      deviceId: "1",
      zoneId: "zone-alpha",
      lat: 39.92,
      lng: 32.85,
      coordinateSource: "pc",
      smokeRaw: 310,
      movingAvgSmoke: 305.5,
      tempC: 26.5,
      humidityPct: 41,
      batteryPct: 94,
      rssi: -63,
      gasStatus: "safe",
      smokeFlag: false,
      heatRateFlag: true,
      humidityDropFlag: false,
      rawSeqNo: 42,
      source: "hardware",
    });
  });

  it("serializes CSV with header, nulls, booleans and comma/quote escaping", () => {
    const logs = [
      {
        timestamp: new Date("2026-12-01T12:00:00.000Z"),
        deviceId: "1",
        zoneId: "zone,alpha",
        coordinates: { lat: null, lng: null },
        coordinateSource: "none",
        smokeRaw: 310,
        movingAvgSmoke: null,
        tempC: 25.2,
        humidityPct: 40,
        batteryPct: 93,
        rssi: -70,
        gasStatus: "safe",
        smokeFlag: false,
        heatRateFlag: false,
        humidityDropFlag: false,
        rawSeqNo: 7,
        source: "hardware",
      },
      {
        timestamp: new Date("2026-12-01T12:00:01.000Z"),
        deviceId: "2",
        zoneId: 'zone "beta"',
        coordinates: { lat: 39.92, lng: 32.85 },
        coordinateSource: "pc",
        smokeRaw: 1600,
        movingAvgSmoke: 1580,
        tempC: 38,
        humidityPct: 22,
        batteryPct: 88,
        rssi: -55,
        gasStatus: "warning",
        smokeFlag: true,
        heatRateFlag: false,
        humidityDropFlag: true,
        rawSeqNo: 8,
        source: "hardware",
      },
    ];

    const csv = serializeSensorLogsCsv(logs);
    const lines = csv.replace(/^\uFEFF/, "").trimEnd().split("\r\n");
    assert.match(lines[0], /^timestamp,deviceId,zoneId,lat,lng,coordinateSource,smokeRaw/);
    assert.ok(lines[1].includes("2026-12-01T12:00:00.000Z,1,\"zone,alpha\",,,"));
    assert.ok(lines[1].includes("305.5") === false, "null movingAvgSmoke must render empty");
    assert.ok(lines[2].includes('"zone ""beta"""'));
    assert.ok(lines[2].includes(",true,"));
  });

  it("serializes JSON records and flattens coordinates", () => {
    const body = JSON.parse(
      serializeSensorLogsJson([
        {
          timestamp: new Date("2026-12-01T12:00:00.000Z"),
          deviceId: "1",
          coordinates: { lat: 1, lng: 2 },
          coordinateSource: "pc",
          smokeRaw: 10,
        },
      ])
    );
    assert.equal(body.count, 1);
    assert.deepEqual(body.data[0].coordinates, undefined);
    assert.equal(body.data[0].lat, 1);
    assert.equal(body.data[0].lng, 2);
    assert.equal(body.data[0].timestamp, "2026-12-01T12:00:00.000Z");
  });

  it("exports CSV through the admin controller with attachment headers", async () => {
    const origFind = SensorLog.find;
    let capturedFilter = null;
    let capturedLimit = null;
    SensorLog.find = (filter) => {
      capturedFilter = filter;
      return {
        sort() {
          return this;
        },
        limit(n) {
          capturedLimit = n;
          return this;
        },
        lean: async () => [
          {
            timestamp: new Date("2026-12-01T12:00:00.000Z"),
            deviceId: "1",
            zoneId: "zone-alpha",
            coordinates: { lat: 39.92, lng: 32.85 },
            coordinateSource: "pc",
            smokeRaw: 310,
          },
        ],
      };
    };

    try {
      const res = mockRes();
      await exportSensorLogs(
        {
          query: { format: "csv", deviceId: "1" },
          headers: {},
          app: { get: () => null },
        },
        res,
        (err) => {
          throw err;
        }
      );
      assert.equal(res.statusCode, 200);
      assert.equal(capturedFilter.source, "hardware");
      assert.equal(capturedFilter.deviceId, "1");
      assert.equal(capturedLimit, 100000);
      assert.match(res.headers["content-type"], /text\/csv/);
      assert.match(res.headers["content-disposition"], /attachment; filename="asset-sensor-logs-/);
      assert.match(res.body, /timestamp,deviceId,zoneId/);
    } finally {
      SensorLog.find = origFind;
    }
  });

  it("returns 400 JSON on invalid export query", async () => {
    const res = mockRes();
    await exportSensorLogs(
      { query: { format: "xml" }, headers: {}, app: { get: () => null } },
      res,
      (err) => {
        throw err;
      }
    );
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
  });
});
