const Device = require("../models/Device");
const SensorLog = require("../models/SensorLog");
const DetectionReview = require("../models/DetectionReview");
const Alert = require("../models/Alert");
const ThresholdConfig = require("../models/ThresholdConfig");
const SiteConfig = require("../models/SiteConfig");
const fusionEngine = require("../services/fusionEngine");
const RedisService = require("../services/redisService");
const logger = require("../utils/logger");
const { NODE_POSITIONS, HANGAR, getNodePosition, hasValidCoordinates, getDisplayCoordinates } = require("../config/nodePositions");
const { resolveNodeLocation } = require("../utils/nodeLocation");
const anomalyModel = require("../services/anomalyModel");
const { runDetectionReplay } = require("../utils/detectionReplay");
const { buildSensorExportQuery, serializeSensorLogsCsv, serializeSensorLogsJson } = require("../utils/sensorExport");
const { emitAdmin } = require("../socket/broadcast");
const { parseAssetPacketHex, BLE_SCHEMA_V3 } = require("../utils/packetCodec");

function isStrictProtocolMode() {
  return process.env.NODE_ENV === "production" || process.env.STRICT_PROTOCOL === "true";
}

if (!process.env.INGEST_API_KEY) {
  logger.error("INGEST_API_KEY is not set; check your environment configuration.");
  process.exit(1);
}

// ── Middleware: IoT & bridge API key validation ──
exports.verifyApiKey = async (req, res, next) => {
  try {
    // The key is read only from the header. Query-string support
    // was intentionally removed: keys in URLs can leak into Morgan HTTP logs and
    // the request log. (bridge.js and simulate_scenarios.js already
    // use the x-api-key header.)
    const apiKey = req.headers["x-api-key"];
    const masterKey = process.env.INGEST_API_KEY;

    // 1. Check the master ingest key (bridge or authorized hardware request)
    if (apiKey && apiKey === masterKey) {
      req.isMasterIngest = true;
      return next();
    }

    // 2. Check the device-specific API key (MongoDB Device)
    if (apiKey) {
      const device = await Device.findOne({ apiKey }).select("+apiKey").populate("owner contacts");
      if (device) {
        req.device = device;
        return next();
      }
    }

    // 3. Invalid or missing key
    return res.status(401).json({
      success: false,
      message: "Unauthorized (401): A valid X-API-KEY header is required.",
    });
  } catch (error) {
    next(error);
  }
};

// ── POST /api/sensors/heartbeat ────────────────────────
exports.heartbeat = async (req, res, next) => {
  try {
    const { deviceId, batteryLevel } = req.body;
    const targetDeviceId = req.device?.deviceId || deviceId || "1";

    const device = await Device.findOne({ deviceId: String(targetDeviceId) });
    if (device) {
      device.isOnline = true;
      device.lastHeartbeat = new Date();
      if (batteryLevel !== undefined) {
        device.batteryLevel = batteryLevel;
        device.batteryPct = batteryLevel;
      }
      await device.save();

      const io = req.app.get("io");
      if (io) {
        emitAdmin(io, "device_status", {
          deviceId: device.deviceId,
          isOnline: true,
          status: device.status,
          lastHeartbeat: device.lastHeartbeat,
          batteryPct: device.batteryPct,
        });
      }
    }

    res.json({ success: true, message: "Heartbeat received." });
  } catch (error) {
    next(error);
  }
};

// ── POST /api/sensors/ingest (PC bridge / hub ingestion) ─
exports.ingestPacket = async (req, res, next) => {
  try {
    const io = req.app.get("io");
    const strict = isStrictProtocolMode();
    const allowLegacyV1 = !strict && process.env.ALLOW_LEGACY_V1 === "true";
    const incomingSource = req.body.source || "hardware";
    let packet = req.body;

    // Parse the payload if binary hex was provided
    if (req.body.rawHex) {
      packet = parseAssetPacketHex(req.body.rawHex);
      packet.source = incomingSource;
    }

    // Production / strict protocol downgrade protection:
    // Reject unauthenticated v1, legacy v2, or unsigned JSON payloads (except non-prod sim/mock).
    const isSimulated = incomingSource === "sim" || incomingSource === "mock";
    if (strict && isSimulated) {
      return res.status(403).json({
        success: false,
        message: "Simulated/mock packets are forbidden in production.",
      });
    }

    if (packet.schemaVersion === 1 && !allowLegacyV1) {
      return res.status(401).json({
        success: false,
        message: "Unauthenticated v1 protocol rejected (downgrade blocked).",
      });
    }

    if (strict) {
      const hasValidV3 =
        packet.schemaVersion === BLE_SCHEMA_V3 &&
        packet.authenticated === true &&
        packet.authOk === true &&
        packet.rangeOk === true &&
        Number(packet.bootCounter) >= 1 &&
        Number(packet.seqNo) >= 1;
      if (!hasValidV3) {
        logger.warn(
          `🚫 [Ingest Downgrade/Auth Rejected] deviceId=${packet.deviceId} schema=${packet.schemaVersion} authOk=${packet.authOk}`
        );
        return res.status(401).json({
          success: false,
          message: "Authenticated Schema v3 packet is required in production.",
        });
      }
    } else if (incomingSource === "hardware" && !isSimulated && !req.body.rawHex) {
      // Even in dev: if rawHex is omitted on hardware JSON, reject explicit v1 downgrade if flagged
      if (packet.schemaVersion === 1 && !allowLegacyV1) {
        return res.status(401).json({
          success: false,
          message: "Unauthenticated v1 protocol rejected (downgrade blocked).",
        });
      }
    }

    if (packet.authOk === false) {
      logger.warn(
        `🚫 [Ingest Auth Rejected] deviceId=${packet.deviceId} seq=${packet.seqNo} — HMAC validation failed.`
      );
      return res.status(401).json({
        success: false,
        message: "HMAC authentication failed: packet rejected.",
      });
    }

    if (packet.rangeOk === false) {
      return res.status(400).json({
        success: false,
        message: "Sensor packet field out of valid range.",
      });
    }

    // Reject packets with a calculated but invalid CRC (legacy v1 path when allowed).
    if (packet.crcOk === false) {
      logger.warn(
        `🚫 [Ingest CRC Rejected] deviceId=${packet.deviceId} seq=${packet.seqNo} — CRC-8 mismatch; packet was not passed to fusion.`
      );
      return res.status(422).json({
        success: false,
        message: "CRC-8 validation failed: packet rejected.",
      });
    }

    if (!packet.deviceId) {
      return res.status(400).json({ success: false, message: "deviceId is required." });
    }

    // Send to the fusion and consensus engines (preserve explicit null for invalid DHT readings)
    const tempVal = packet.tempC !== undefined ? packet.tempC : (packet.temperature ?? 24.0);
    const humVal = packet.humidityPct !== undefined ? packet.humidityPct : (packet.humidity ?? 50.0);
    const smokeVal = packet.smokeRaw ?? packet.mq2Value ?? 350;
    const seqVal = packet.seqNo ?? 0;
    const batVal = packet.batteryPct ?? packet.batteryLevel ?? 100;
    const bootVal = packet.bootCounter !== undefined && packet.bootCounter !== null ? Number(packet.bootCounter) : null;
    const rssiVal = req.body.rssi !== undefined && req.body.rssi !== null ? Number(req.body.rssi) : null;

    const result = await fusionEngine.processPacket({
      deviceId: String(packet.deviceId),
      tempC: tempVal === null ? null : Number(tempVal),
      humidityPct: humVal === null ? null : Number(humVal),
      smokeRaw: Number(smokeVal),
      bootCounter: bootVal,
      seqNo: Number(seqVal),
      batteryPct: Number(batVal),
      rssi: Number.isFinite(rssiVal) ? rssiVal : null,
      // Preserve the data source: bridge --mock and simulation packets specify a source
      source: incomingSource,
    }, io);

    res.json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    logger.error("Ingest packet error:", error);
    next(error);
  }
};

// ── POST /api/sensors/data (backward compatibility; disabled in production) ─────
exports.uploadSensorData = async (req, res, next) => {
  try {
    if (isStrictProtocolMode()) {
      return res.status(403).json({
        success: false,
        message: "Legacy unauthenticated /api/sensors/data endpoint is disabled in production.",
      });
    }
    const io = req.app.get("io");
    const { deviceId = "1", mq2Value, temperature, humidity, batteryLevel, seqNo } = req.body;

    const result = await fusionEngine.processPacket({
      deviceId: String(deviceId),
      tempC: Number(temperature ?? 24.5),
      humidityPct: Number(humidity ?? 50.0),
      smokeRaw: Number(mq2Value ?? 350),
      seqNo: Number(seqNo ?? 0),
      batteryPct: Number(batteryLevel ?? 100),
    }, io);

    res.json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
};

// ── GET /api/config/thresholds (get thresholds) ───────────
exports.getThresholds = async (req, res, next) => {
  try {
    const config = await ThresholdConfig.getActiveConfig();
    res.json({ success: true, data: config });
  } catch (error) {
    next(error);
  }
};

// ── PUT /api/config/thresholds (update thresholds) ────────
exports.updateThresholds = async (req, res, next) => {
  try {
    const {
      smokeThreshold,
      nodeSmokeThresholds,
      heatRateThresholdCPerSec,
      humidityDropThresholdPct,
      windowSeconds,
      minNodesForFire,
      cooldownSeconds,
      movingAverageSize,
    } = req.body;

    const errors = [];
    const inRange = (val, min, max, intOnly = false) => {
      const n = Number(val);
      if (typeof val === "boolean" || val === null || val === "" || !Number.isFinite(n)) return false;
      if (intOnly && !Number.isInteger(n)) return false;
      return n >= min && n <= max;
    };

    if (smokeThreshold !== undefined && !inRange(smokeThreshold, 1, 4095, true)) {
      errors.push("smokeThreshold must be an integer between 1 and 4095.");
    }
    if (heatRateThresholdCPerSec !== undefined && !inRange(heatRateThresholdCPerSec, 0.01, 20)) {
      errors.push("heatRateThresholdCPerSec must be between 0.01 and 20.");
    }
    if (humidityDropThresholdPct !== undefined && !inRange(humidityDropThresholdPct, 0.1, 100)) {
      errors.push("humidityDropThresholdPct must be between 0.1 and 100.");
    }
    if (windowSeconds !== undefined && !inRange(windowSeconds, 1, 3600, true)) {
      errors.push("windowSeconds must be an integer between 1 and 3600.");
    }
    if (minNodesForFire !== undefined && !inRange(minNodesForFire, 1, 50, true)) {
      errors.push("minNodesForFire must be an integer between 1 and 50.");
    }
    if (cooldownSeconds !== undefined && !inRange(cooldownSeconds, 0, 86400, true)) {
      errors.push("cooldownSeconds must be an integer between 0 and 86400.");
    }
    if (movingAverageSize !== undefined && !inRange(movingAverageSize, 1, 10, true)) {
      errors.push("movingAverageSize must be an integer between 1 and 10.");
    }
    if (nodeSmokeThresholds !== undefined) {
      if (
        typeof nodeSmokeThresholds !== "object" ||
        nodeSmokeThresholds === null ||
        Array.isArray(nodeSmokeThresholds)
      ) {
        errors.push("nodeSmokeThresholds must be an object mapping a device ID to an integer threshold.");
      } else {
        for (const [key, value] of Object.entries(nodeSmokeThresholds)) {
          if (!/^\d+$/.test(key) || Number(key) < 1 || Number(key) > 250) {
            errors.push(`nodeSmokeThresholds key '${key}' must be a device ID between 1 and 250.`);
            continue;
          }
          if (value === null) continue; // null clears the per-node override
          if (!inRange(value, 1, 4095, true)) {
            errors.push(`nodeSmokeThresholds['${key}'] must be an integer between 1 and 4095.`);
          }
        }
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({ success: false, message: errors.join(" ") });
    }

    const config = await ThresholdConfig.getActiveConfig();
    if (smokeThreshold !== undefined) config.smokeThreshold = Number(smokeThreshold);
    if (heatRateThresholdCPerSec !== undefined) config.heatRateThresholdCPerSec = Number(heatRateThresholdCPerSec);
    if (humidityDropThresholdPct !== undefined) config.humidityDropThresholdPct = Number(humidityDropThresholdPct);
    if (windowSeconds !== undefined) config.windowSeconds = Number(windowSeconds);
    if (minNodesForFire !== undefined) config.minNodesForFire = Number(minNodesForFire);
    if (cooldownSeconds !== undefined) config.cooldownSeconds = Number(cooldownSeconds);
    if (movingAverageSize !== undefined) config.movingAverageSize = Number(movingAverageSize);
    if (nodeSmokeThresholds !== undefined && errors.length === 0) {
      const merged = { ...(config.nodeSmokeThresholds || {}) };
      for (const [key, value] of Object.entries(nodeSmokeThresholds)) {
        if (value === null) {
          delete merged[String(Number(key))];
        } else {
          merged[String(Number(key))] = Number(value);
        }
      }
      config.nodeSmokeThresholds = merged;
      config.markModified("nodeSmokeThresholds");
    }

    await config.save();

    const io = req.app.get("io");
    if (io) {
      emitAdmin(io, "config:updated", config);
    }

    logger.info("⚙️ Threshold values updated:", config.toJSON());
    res.json({ success: true, message: "Threshold values updated.", data: config });
  } catch (error) {
    next(error);
  }
};

// ── GET /api/config/site (hub base location + RSSI calibration) ───
exports.getSiteConfig = async (req, res, next) => {
  try {
    const config = await SiteConfig.getActiveConfig();
    res.json({ success: true, data: config });
  } catch (error) {
    next(error);
  }
};

// ── PUT /api/config/site ───
exports.updateSiteConfig = async (req, res, next) => {
  try {
    const { baseCoordinates, baseLabel, rssiTxPowerAt1m, rssiPathLossExponent } = req.body;
    const config = await SiteConfig.getActiveConfig();

    if (baseCoordinates !== undefined) {
      const rawLat = baseCoordinates?.lat;
      const rawLng = baseCoordinates?.lng;
      const lat = rawLat === null || rawLat === undefined || rawLat === "" ? null : Number(rawLat);
      const lng = rawLng === null || rawLng === undefined || rawLng === "" ? null : Number(rawLng);
      if (
        (lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) ||
        (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180)) ||
        ((lat === null) !== (lng === null))
      ) {
        return res.status(400).json({
          success: false,
          message: "baseCoordinates must provide both lat (-90..90) and lng (-180..180), or both null.",
        });
      }
      config.baseCoordinates = { lat, lng };
    }
    if (baseLabel !== undefined && String(baseLabel).trim()) {
      config.baseLabel = String(baseLabel).trim().slice(0, 80);
    }
    if (rssiTxPowerAt1m !== undefined) {
      const v = Number(rssiTxPowerAt1m);
      if (!Number.isFinite(v) || v < -100 || v > 0) {
        return res.status(400).json({ success: false, message: "rssiTxPowerAt1m must be between -100 and 0." });
      }
      config.rssiTxPowerAt1m = v;
    }
    if (rssiPathLossExponent !== undefined) {
      const v = Number(rssiPathLossExponent);
      if (!Number.isFinite(v) || v < 1 || v > 6) {
        return res.status(400).json({ success: false, message: "rssiPathLossExponent must be between 1 and 6." });
      }
      config.rssiPathLossExponent = v;
    }

    await config.save();

    const io = req.app.get("io");
    if (io) emitAdmin(io, "site:updated", config);

    res.json({ success: true, message: "Site configuration updated.", data: config });
  } catch (error) {
    next(error);
  }
};

// ── GET /api/sensors/history?date=YYYY-MM-DD&deviceId=1 ──
// Daily, downsampled sensor history for the dashboard chart. The raw rows stay
// in MongoDB; the response is capped so a full day loads quickly in the browser.
const HISTORY_MAX_POINTS_PER_NODE = 900;
// Relative chart ranges (all end at "now"); date picker uses the day path instead.
const HISTORY_RANGE_MINUTES = {
  "2m": 2,
  "5m": 5,
  "10m": 10,
  "15m": 15,
  "30m": 30,
  "45m": 45,
  "1h": 60,
  "3h": 180,
  "7h": 420,
  "1d": 1440,
  "3d": 4320,
  "4d": 5760,
  "7d": 10080,
  "5h": 300,
};

function localDateKey(value) {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function localDayRange(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ""))) return null;
  const [y, m, d] = String(dateStr).split("-").map(Number);
  const start = new Date(y, m - 1, d, 0, 0, 0, 0);
  if (
    start.getFullYear() !== y ||
    start.getMonth() !== m - 1 ||
    start.getDate() !== d
  ) {
    return null;
  }
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end, date: dateStr };
}

function todayLocalKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

exports.getSensorHistory = async (req, res, next) => {
  try {
    const rangeKey = req.query.range ? String(req.query.range) : null;
    let day = null;
    let start;
    let end;
    if (rangeKey) {
      const minutes = HISTORY_RANGE_MINUTES[rangeKey];
      if (rangeKey !== "all" && !minutes) {
        return res.status(400).json({
          success: false,
          message: `range must be one of: ${Object.keys(HISTORY_RANGE_MINUTES).join(", ")}, all`,
        });
      }
      end = new Date();
      start = rangeKey === "all" ? new Date(0) : new Date(end.getTime() - minutes * 60 * 1000);
    } else {
      day = localDayRange(req.query.date || todayLocalKey());
      if (!day) {
        return res.status(400).json({ success: false, message: "date must be YYYY-MM-DD." });
      }
      start = day.start;
      end = day.end;
    }
    const deviceId = req.query.deviceId ? String(req.query.deviceId) : null;
    const baseFilter = {
      timestamp: { $gte: start, $lt: end },
      source: "hardware",
    };
    if (deviceId) baseFilter.deviceId = deviceId;

    const nodeIds = deviceId
      ? [deviceId]
      : Object.keys(NODE_POSITIONS);
    const nodes = [];

    for (const id of nodeIds) {
      const filter = { ...baseFilter, deviceId: id };
      const count = await SensorLog.countDocuments(filter);
      if (count === 0) continue;

      let points;
      if (count <= HISTORY_MAX_POINTS_PER_NODE) {
        const rows = await SensorLog.find(filter)
          .select("timestamp smokeRaw tempC humidityPct movingAvgSmoke")
          .sort({ timestamp: 1 })
          .lean();
        points = rows.map((row) => ({
          t: row.timestamp,
          smokeRaw: row.smokeRaw,
          tempC: row.tempC,
          humidityPct: row.humidityPct,
          movingAvgSmoke: row.movingAvgSmoke,
        }));
      } else {
        // Do the downsampling in MongoDB: never load a full day of raw rows into
        // the Node process when only ~900 chart points are needed.
        const bucketCount = Math.max(1, Math.min(HISTORY_MAX_POINTS_PER_NODE, count));
        const buckets = await SensorLog.aggregate([
          { $match: filter },
          { $sort: { timestamp: 1 } },
          {
            $project: {
              _id: 0,
              timestamp: 1,
              smokeRaw: 1,
              tempC: 1,
              humidityPct: 1,
              movingAvgSmoke: 1,
            },
          },
          {
            $bucketAuto: {
              groupBy: "$timestamp",
              buckets: bucketCount,
              output: {
                timestamp: { $min: "$timestamp" },
                smokeRaw: { $avg: "$smokeRaw" },
                tempC: { $avg: "$tempC" },
                humidityPct: { $avg: "$humidityPct" },
                movingAvgSmoke: { $avg: "$movingAvgSmoke" },
                bucketSize: { $sum: 1 },
              },
            },
          },
          { $sort: { timestamp: 1 } },
          { $project: { _id: 0 } },
        ]);
        points = buckets.map((row) => ({
          t: row.timestamp,
          smokeRaw: row.smokeRaw === null ? null : Math.round(row.smokeRaw),
          tempC: row.tempC === null ? null : Math.round(row.tempC * 10) / 10,
          humidityPct: row.humidityPct === null ? null : Math.round(row.humidityPct),
          movingAvgSmoke: row.movingAvgSmoke === null ? null : Math.round(row.movingAvgSmoke),
          bucketSize: row.bucketSize,
        }));
      }

      nodes.push({
        deviceId: id,
        count,
        step: count <= HISTORY_MAX_POINTS_PER_NODE ? 1 : Math.ceil(count / HISTORY_MAX_POINTS_PER_NODE),
        points,
      });
    }
    nodes.sort((a, b) => Number(a.deviceId) - Number(b.deviceId));

    res.json({
      success: true,
      date: day ? day.date : null,
      range: rangeKey,
      start,
      end,
      maxPointsPerNode: HISTORY_MAX_POINTS_PER_NODE,
      nodes,
    });
  } catch (error) {
    next(error);
  }
};

// ── GET /api/history/days ──
// Days that actually contain data, for the chart and Events day dropdowns.
exports.getHistoryDays = async (req, res, next) => {
  try {
    const sensorAgg = await SensorLog.aggregate([
      { $match: { source: "hardware" } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$timestamp",
              timezone: "Europe/Istanbul",
            },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: 120 },
    ]);
    const sensorDays = sensorAgg
      .filter((d) => d._id)
      .map((d) => ({ date: d._id, count: d.count }));

    const alerts = await Alert.find({}, { createdAt: 1, resolvedAt: 1 }).lean();
    const alertDayMap = new Map();
    const noteAlertDay = (d, kind) => {
      if (!d) return;
      const key = localDateKey(d);
      if (!alertDayMap.has(key)) alertDayMap.set(key, { date: key, alertCount: 0, resolvedCount: 0 });
      const entry = alertDayMap.get(key);
      if (kind === "created") entry.alertCount += 1;
      else if (kind === "resolved") entry.resolvedCount += 1;
    };
    for (const a of alerts) {
      noteAlertDay(a.createdAt, "created");
      noteAlertDay(a.resolvedAt, "resolved");
    }
    const alertDays = Array.from(alertDayMap.values()).sort((a, b) => (a.date < b.date ? 1 : -1));

    res.json({ success: true, sensorDays, alertDays });
  } catch (error) {
    next(error);
  }
};

// ── GET /api/alerts/history?date=YYYY-MM-DD ──
// Persistent, day-scoped alert/event history for the Events view.
exports.getAlertHistory = async (req, res, next) => {
  try {
    const day = localDayRange(req.query.date || todayLocalKey());
    if (!day) {
      return res.status(400).json({ success: false, message: "date must be YYYY-MM-DD." });
    }
    const alerts = await Alert.find({
      $or: [
        { createdAt: { $gte: day.start, $lt: day.end } },
        { resolvedAt: { $gte: day.start, $lt: day.end } },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(1000)
      .lean();

    const counts = {
      fire: alerts.filter((a) => a.severity === "fire").length,
      warning: alerts.filter((a) => a.severity === "warning").length,
      resolved: alerts.filter((a) => a.resolvedAt).length,
    };

    res.json({ success: true, date: day.date, start: day.start, end: day.end, counts, alerts });
  } catch (error) {
    next(error);
  }
};

// ── GET /api/devices/nodes-overview (all dashboard nodes) ─
exports.getNodesOverview = async (req, res, next) => {
  try {
    // The number of registered nodes varies; all node IDs in NODE_POSITIONS are included
    const nodeIds = Object.keys(NODE_POSITIONS);
    const nodes = [];

    const site = await SiteConfig.getActiveConfig();
    const base = {
      lat: site.baseCoordinates?.lat ?? null,
      lng: site.baseCoordinates?.lng ?? null,
    };

    for (const sId of nodeIds) {
      let d = await Device.findOne({ deviceId: sId });
      if (!d) {
        const pos = getNodePosition(sId);
        const idx = parseInt(sId) || 1;
        d = await Device.create({
          deviceId: sId,
          name: pos.name,
          zoneId: pos.zoneId,
          coordinates: { lat: pos.lat, lng: pos.lng },
          coordinatesVerified: hasValidCoordinates(pos),
          isOnline: true,
          status: "online",
          batteryPct: Math.max(80, 98 - idx * 2),
          lastSeen: new Date(),
        });
      }

      // Latest 20 sensor records (for charts) — real hardware data only
      const logs = await SensorLog.find({ deviceId: sId })
        .sort({ timestamp: -1 })
        .limit(20)
        .lean();

      // Give the dashboard a score on first load, including legacy rows written
      // before the advisory model existed. The baseline is cached in memory;
      // GET stays read-only and the score cannot change alarm status.
      if (logs.length > 0) {
        const latest = logs[0]; // query is descending; response is reversed below
        if ((!latest.source || latest.source === "hardware") && !latest.aiAnalysis?.available) {
          try {
            latest.aiAnalysis = await anomalyModel.scoreReading(sId, {
              smokeRaw: latest.smokeRaw ?? latest.mq2Value,
              tempC: latest.tempC ?? latest.temperature,
              humidityPct: latest.humidityPct ?? latest.humidity,
            }, latest.timestamp);
          } catch (error) {
            // Sensor overview remains available when model scoring is unavailable.
          }
        }
      }

      const deviceData = typeof d.toObject === "function" ? d.toObject() : { ...d };
      const location = resolveNodeLocation(deviceData, site, deviceData.lastRssi);
      deviceData.estimatedDistanceM = location.estimatedDistanceM;
      deviceData.coordinates = location.coordinates;
      deviceData.coordinatesDerived = location.coordinatesDerived;
      deviceData.coordinateSource = location.coordinateSource;
      if (location.coordinateSource !== "manual") deviceData.coordinatesVerified = false;
      nodes.push({
        device: deviceData,
        recentLogs: logs.reverse(),
      });
    }

    // Active alerts
    const activeAlerts = await Alert.find({ resolved: false })
      .sort({ createdAt: -1 })
      .limit(5);
    // Recent alert history (fire/warning) for the Events view
    const recentAlerts = await Alert.find({})
      .sort({ createdAt: -1 })
      .limit(20);

    const config = await ThresholdConfig.getActiveConfig();

    // Hangar coordinates come from the central config (no longer hard-coded in the frontend)
    res.json({
      success: true,
      nodes,
      activeAlerts,
      recentAlerts,
      config,
      site: {
        baseLabel: site.baseLabel,
        baseCoordinates: base,
        rssiTxPowerAt1m: site.rssiTxPowerAt1m,
        rssiPathLossExponent: site.rssiPathLossExponent,
      },
      hangarCoordinates: HANGAR,
    });
  } catch (error) {
    next(error);
  }
};

// ── GET /api/sensors/export?format=csv|json&deviceId=&from=&to=&limit= ──
// Admin-only, read-only export of stored readings including the location
// snapshot written with each reading. Defaults to real hardware data.
exports.exportSensorLogs = async (req, res, next) => {
  try {
    const parsed = buildSensorExportQuery(req.query || {});
    if (parsed.error) {
      return res.status(400).json({ success: false, message: parsed.error });
    }

    const logs = await SensorLog.find(parsed.filter)
      .sort({ timestamp: 1 })
      .limit(parsed.limit)
      .lean();

    const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15);
    const filename = `asset-sensor-logs-${stamp}.${parsed.format}`;
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Cache-Control", "no-store");

    if (parsed.format === "json") {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      return res.send(serializeSensorLogsJson(logs));
    }

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    return res.send(serializeSensorLogsCsv(logs));
  } catch (error) {
    next(error);
  }
};

// ── GET /api/sensors/review-candidates?deviceId=&from=&to=&limit= ──
// Returns a bounded admin-only page of hardware readings with separate manual
// review labels. Raw SensorLog records are never modified by the review flow.
exports.listDetectionReviewCandidates = async (req, res, next) => {
  try {
    const now = new Date();
    const from = req.query.from ? new Date(String(req.query.from)) : new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const to = req.query.to ? new Date(String(req.query.to)) : now;
    const rawLimit = req.query.limit === undefined ? 40 : Number(req.query.limit);
    if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from >= to) {
      return res.status(400).json({ success: false, message: "Geçerli ve artan bir from/to tarih aralığı gerekli." });
    }
    if (!Number.isInteger(rawLimit) || rawLimit < 1 || rawLimit > 100) {
      return res.status(400).json({ success: false, message: "limit 1–100 arasında bir tam sayı olmalı." });
    }

    const filter = { source: "hardware", timestamp: { $gte: from, $lte: to } };
    if (req.query.deviceId && String(req.query.deviceId).trim()) filter.deviceId = String(req.query.deviceId).trim();
    const logs = await SensorLog.find(filter)
      .sort({ timestamp: -1, _id: -1 })
      .limit(rawLimit)
      .select("deviceId timestamp smokeRaw mq2Value movingAvgSmoke tempC temperature humidityPct humidity gasStatus aiAnalysis")
      .lean();
    const reviews = logs.length
      ? await DetectionReview.find({ sensorLog: { $in: logs.map((log) => log._id) } }).lean()
      : [];
    const reviewByLogId = new Map(reviews.map((review) => [String(review.sensorLog), review]));

    res.json({
      success: true,
      from,
      to,
      candidates: logs.map((log) => {
        const review = reviewByLogId.get(String(log._id));
        return {
          id: String(log._id),
          deviceId: log.deviceId,
          timestamp: log.timestamp,
          smokeRaw: log.smokeRaw ?? log.mq2Value,
          movingAvgSmoke: log.movingAvgSmoke ?? null,
          tempC: log.tempC ?? log.temperature ?? null,
          humidityPct: log.humidityPct ?? log.humidity ?? null,
          gasStatus: log.gasStatus,
          score: log.aiAnalysis?.score ?? null,
          riskLabel: log.aiAnalysis?.riskLabel ?? null,
          review: review ? { label: review.label, note: review.note, reviewedAt: review.reviewedAt } : null,
        };
      }),
    });
  } catch (error) {
    next(error);
  }
};

// ── PUT /api/sensors/review/:logId ──
exports.upsertDetectionReview = async (req, res, next) => {
  try {
    const { logId } = req.params;
    if (!/^[a-f\d]{24}$/i.test(String(logId || ""))) {
      return res.status(400).json({ success: false, message: "Geçersiz sensör kayıt kimliği." });
    }
    const label = String(req.body?.label || "").trim().toLowerCase();
    if (!["normal", "event", "uncertain"].includes(label)) {
      return res.status(400).json({ success: false, message: "Etiket normal, event veya uncertain olmalı." });
    }
    const note = String(req.body?.note || "").trim();
    if (note.length > 500) {
      return res.status(400).json({ success: false, message: "Not en fazla 500 karakter olabilir." });
    }

    const log = await SensorLog.findById(logId).select("deviceId source").lean();
    if (!log) return res.status(404).json({ success: false, message: "Sensör kaydı bulunamadı." });
    if (log.source !== "hardware") {
      return res.status(400).json({ success: false, message: "Yalnızca gerçek donanım kayıtları etiketlenebilir." });
    }
    const review = await DetectionReview.findOneAndUpdate(
      { sensorLog: log._id },
      { $set: { deviceId: log.deviceId, label, note, reviewedAt: new Date() } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean();
    res.json({ success: true, review });
  } catch (error) {
    next(error);
  }
};

// ── POST /api/sensors/replay ──
exports.replayDetectionHistory = async (req, res, next) => {
  try {
    const from = new Date(String(req.body?.from || ""));
    const to = new Date(String(req.body?.to || ""));
    if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from >= to) {
      return res.status(400).json({ success: false, message: "Geçerli ve artan bir from/to tarih aralığı gerekli." });
    }
    if (to.getTime() - from.getTime() > 30 * 24 * 60 * 60 * 1000) {
      return res.status(400).json({ success: false, message: "Replay tarih aralığı en fazla 30 gün olabilir." });
    }
    const threshold = req.body?.threshold === undefined ? 70 : Number(req.body.threshold);
    if (!Number.isInteger(threshold) || threshold < 0 || threshold > 100) {
      return res.status(400).json({ success: false, message: "Eşik 0–100 arasında bir tam sayı olmalı." });
    }
    const rawDeviceId = String(req.body?.deviceId || "").trim();
    if (rawDeviceId && rawDeviceId.length > 80) {
      return res.status(400).json({ success: false, message: "Node kimliği en fazla 80 karakter olabilir." });
    }
    const deviceIds = rawDeviceId ? [rawDeviceId] : Object.keys(NODE_POSITIONS);
    const result = await runDetectionReplay({ deviceIds, from, to, threshold });
    res.json({ success: true, result });
  } catch (error) {
    next(error);
  }
};

// ── GET /api/public/status (public aggregate status; no key required) ──
// Returns only aggregate information needed for the badge: node counts and active
// fire alert count. Coordinates, sensor readings, thresholds, and alert
// details (message/location/temperature, etc.) are NOT included in the response.
exports.getPublicStatus = async (req, res, next) => {
  try {
    const devices = await Device.find({}, { status: 1, isOnline: 1, _id: 0 }).lean();
    const nodesOnline = devices.filter((d) => d.status === "online" || d.isOnline).length;
    const fireAlertCount = await Alert.countDocuments({ resolved: false, severity: "fire" });

    res.json({
      success: true,
      nodesTotal: devices.length,
      nodesOnline,
      fireAlertActive: fireAlertCount > 0,
      fireAlertZoneCount: fireAlertCount,
    });
  } catch (error) {
    next(error);
  }
};

// ── POST /api/sensors/simulate-scenario (dashboard quick scenario test) ─
exports.simulateScenario = async (req, res, next) => {
  try {
    const io = req.app.get("io");
    const { scenario } = req.body; // 'normal', 'single_warning', 'consensus_fire', 'cooldown'

    logger.info(`🧪 Test scenario started: ${scenario}`);

    // Clear all node warning states before the scenario starts.
    // This prevents activeNodeWarnings left over from a previous test session from
    // incorrectly triggering consensus (state-leakage fix).
    fusionEngine.clearNodeWarnings();

    if (scenario === "normal") {
      // Send normal clean-air readings to all nodes
      const nodeIds = Object.keys(NODE_POSITIONS);
      for (const sId of nodeIds) {
        await fusionEngine.processPacket({
          deviceId: sId,
          tempC: 22.5 + Math.random() * 1.5,
          humidityPct: 55 - Math.random() * 3,
          smokeRaw: 250 + Math.floor(Math.random() * 80),
          seqNo: Date.now() % 100000,
          batteryPct: 95,
          source: "sim",
        }, io);
      }
      return res.json({ success: true, message: "Normal scenario applied. All nodes are green." });
    }

    if (scenario === "single_warning") {
      // Only Node 1 reports high smoke and a temperature rise -> WARNING (yellow)
      // Other nodes remain normal -> NO CONSENSUS (minNodesForFire >= 2); the drone does not launch!
      const nodeIds = Object.keys(NODE_POSITIONS);
      for (const sId of nodeIds.filter((id) => id !== "1")) {
        await fusionEngine.processPacket({
          deviceId: sId,
          tempC: 22.0,
          humidityPct: 55,
          smokeRaw: 260,
          seqNo: 100 + parseInt(sId),
          batteryPct: 95,
          source: "sim",
        }, io);
      }

      // Node 1 triggers WARNING with three consecutive samples; since the other nodes are clean,
      // zone-alpha has only one WARNING -> minNodesForFire (2) is not met -> no FIRE.
      for (let step = 0; step < 3; step++) {
        await fusionEngine.processPacket({
          deviceId: "1",
          tempC: 24.0 + step * 2.5, // Rapid temperature increase!
          humidityPct: 52 - step * 4, // Rapid humidity decrease!
          smokeRaw: 1400 + step * 200, // Smoke above threshold!
          seqNo: 200 + step,
          batteryPct: 94,
          source: "sim",
        }, io);
      }

      return res.json({
        success: true,
        message: "Single-warning scenario applied: Node 1 entered WARNING (yellow), but consensus was not reached — minNodesForFire=2 and only one node issued WARNING. The drone did not launch.",
      });
    }

    if (scenario === "consensus_fire") {
      // Nodes 1 AND 2 report high smoke and a temperature rise simultaneously (Zone-Alpha)
      // -> two WARNINGs in zone-alpha -> minNodesForFire=2 -> CONSENSUS -> FIRE -> drone!
      const nodeIds = Object.keys(NODE_POSITIONS);
      for (const sId of nodeIds.filter((id) => id !== "1" && id !== "2")) {
        await fusionEngine.processPacket({
          deviceId: sId,
          tempC: 23.0,
          humidityPct: 50,
          smokeRaw: 280,
          seqNo: 300 + parseInt(sId),
          batteryPct: 93,
          source: "sim",
        }, io);
      }

      // Nodes 1 and 2 send high readings in three consecutive samples -> both enter WARNING
      for (let step = 0; step < 3; step++) {
        await fusionEngine.processPacket({
          deviceId: "1",
          tempC: 25.0 + step * 3.0,
          humidityPct: 50 - step * 5,
          smokeRaw: 1800 + step * 250,
          seqNo: 400 + step,
          batteryPct: 92,
          source: "sim",
        }, io);

        await fusionEngine.processPacket({
          deviceId: "2",
          tempC: 26.0 + step * 3.2,
          humidityPct: 48 - step * 5,
          smokeRaw: 1950 + step * 200,
          seqNo: 500 + step,
          batteryPct: 91,
          source: "sim",
        }, io);
      }

      return res.json({
        success: true,
        message: "Consensus-fire scenario applied: Nodes 1 and 2 issued WARNING in zone-alpha simultaneously (2/2 = minNodesForFire met) → Red FIRE alert triggered; simulated drone launch started!",
      });
    }

    res.status(400).json({ success: false, message: "Unknown scenario. Options: normal, single_warning, consensus_fire" });
  } catch (error) {
    next(error);
  }
};

// Backward compatibility for the legacy simulate method
exports.simulateData = exports.simulateScenario;

// ── PUT /api/sensors/nodes/:deviceId/position (editable node coordinates/zone) ──
exports.updateNodePosition = async (req, res, next) => {
  try {
    const deviceId = String(req.params.deviceId || "").trim();
    if (!deviceId) {
      return res.status(400).json({ success: false, message: "deviceId is required." });
    }

    const { lat, lng, zoneId, name, mode, bearingDeg } = req.body;

    // RSSI-based placement: the distance comes from the node's RSSI plus the
    // site calibration; the bearing is chosen by the operator (drag on the map).
    if (mode === "rssi") {
      const b = bearingDeg === null || bearingDeg === undefined || bearingDeg === "" ? null : Number(bearingDeg);
      if (b === null || !Number.isFinite(b)) {
        return res.status(400).json({
          success: false,
          message: "bearingDeg (0..360) is required for rssi placement mode.",
        });
      }
      const normBearing = ((b % 360) + 360) % 360;

      let device = await Device.findOne({ deviceId });
      if (!device) {
        const pos = getNodePosition(deviceId);
        device = await Device.create({
          deviceId,
          name: name ? String(name).trim().slice(0, 80) : pos.name,
          zoneId: zoneId ? String(zoneId).trim() : pos.zoneId,
          coordinates: { lat: null, lng: null },
          coordinatesVerified: false,
          positionMode: "rssi",
          bearingDeg: normBearing,
        });
      } else {
        device.positionMode = "rssi";
        device.bearingDeg = normBearing;
        if (zoneId !== undefined && String(zoneId).trim()) device.zoneId = String(zoneId).trim();
        if (name !== undefined && String(name).trim()) device.name = String(name).trim().slice(0, 80);
        await device.save();
      }

      const ioRssi = req.app.get("io");
      if (ioRssi) {
        emitAdmin(ioRssi, "device_status", {
          deviceId: device.deviceId,
          zoneId: device.zoneId,
          status: device.status,
          positionMode: device.positionMode,
          bearingDeg: device.bearingDeg,
        });
      }
      return res.json({ success: true, message: "Node placement updated (rssi mode).", data: device });
    }

    const numLat = lat === null || lat === undefined || lat === "" ? null : Number(lat);
    const numLng = lng === null || lng === undefined || lng === "" ? null : Number(lng);

    if ((numLat !== null && (!Number.isFinite(numLat) || numLat < -90 || numLat > 90)) ||
        (numLng !== null && (!Number.isFinite(numLng) || numLng < -180 || numLng > 180)) ||
        ((numLat === null) !== (numLng === null))) {
      return res.status(400).json({
        success: false,
        message: "Both lat (-90..90) and lng (-180..180) must be valid numbers or both null.",
      });
    }

    let device = await Device.findOne({ deviceId });
    if (!device) {
      const pos = getNodePosition(deviceId);
      device = await Device.create({
        deviceId,
        name: name ? String(name).trim().slice(0, 80) : pos.name,
        zoneId: zoneId ? String(zoneId).trim() : pos.zoneId,
        coordinates: { lat: numLat, lng: numLng },
        coordinatesVerified: numLat !== null,
      });
    } else {
      if (numLat !== null || lat === null) {
        device.coordinates = { lat: numLat, lng: numLng };
        device.coordinatesVerified = numLat !== null;
        device.positionMode = "manual";
        device.bearingDeg = null;
      }
      if (zoneId !== undefined && String(zoneId).trim()) {
        device.zoneId = String(zoneId).trim();
      }
      if (name !== undefined && String(name).trim()) {
        device.name = String(name).trim().slice(0, 80);
      }
      await device.save();
    }

    const io = req.app.get("io");
    if (io) {
      emitAdmin(io, "device_status", {
        deviceId: device.deviceId,
        name: device.name,
        zoneId: device.zoneId,
        coordinates: getDisplayCoordinates(device),
        isOnline: device.isOnline,
        status: device.status,
        lastSeen: device.lastSeen,
        batteryPct: device.batteryPct,
        rssi: device.lastRssi,
        sensorDegraded: device.sensorDegraded,
      });
    }

    res.json({ success: true, data: device });
  } catch (error) {
    next(error);
  }
};
