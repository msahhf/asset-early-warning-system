const EXPORT_FIELDS = [
  "timestamp",
  "deviceId",
  "zoneId",
  "lat",
  "lng",
  "coordinateSource",
  "smokeRaw",
  "movingAvgSmoke",
  "tempC",
  "humidityPct",
  "batteryPct",
  "rssi",
  "gasStatus",
  "smokeFlag",
  "heatRateFlag",
  "humidityDropFlag",
  "rawSeqNo",
  "source",
];

const EXPORT_SOURCES = ["hardware", "mock", "sim", "all"];
const DEFAULT_EXPORT_LIMIT = 100000;
const MAX_EXPORT_LIMIT = 200000;

function toIsoString(value) {
  if (value === null || value === undefined || value === "") return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

/**
 * Parse an ISO timestamp from the query string.
 * Returns { value, error } so callers can return a precise 400.
 */
function parseDateBound(raw, name) {
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return { value: null };
  }
  const d = new Date(String(raw));
  if (!Number.isFinite(d.getTime())) {
    return { error: `${name} must be a valid ISO date/time.` };
  }
  return { value: d };
}

function buildSensorExportQuery(query = {}) {
  const rawFormat = query.format === undefined ? "csv" : String(query.format).trim().toLowerCase();
  if (!["csv", "json"].includes(rawFormat)) {
    return { error: "format must be csv or json." };
  }

  const rawSource = query.source === undefined || String(query.source).trim() === ""
    ? "hardware"
    : String(query.source).trim().toLowerCase();
  if (!EXPORT_SOURCES.includes(rawSource)) {
    return { error: `source must be one of: ${EXPORT_SOURCES.join(", ")}.` };
  }

  const filter = {};
  if (rawSource !== "all") filter.source = rawSource;
  if (query.deviceId !== undefined && String(query.deviceId).trim() !== "") {
    filter.deviceId = String(query.deviceId).trim();
  }

  const from = parseDateBound(query.from, "from");
  if (from.error) return { error: from.error };
  const to = parseDateBound(query.to, "to");
  if (to.error) return { error: to.error };
  if (from.value && to.value && from.value.getTime() > to.value.getTime()) {
    return { error: "from must be before to." };
  }
  if (from.value || to.value) {
    filter.timestamp = {};
    if (from.value) filter.timestamp.$gte = from.value;
    if (to.value) filter.timestamp.$lt = to.value;
  }

  let limit = DEFAULT_EXPORT_LIMIT;
  if (query.limit !== undefined && String(query.limit).trim() !== "") {
    const n = Number(query.limit);
    if (!Number.isInteger(n) || n < 1) {
      return { error: "limit must be a positive integer." };
    }
    limit = Math.min(n, MAX_EXPORT_LIMIT);
  }

  return { format: rawFormat, filter, limit };
}

function sensorLogToExportRecord(log) {
  const coordinates = log?.coordinates || {};
  return {
    timestamp: toIsoString(log?.timestamp),
    deviceId: log?.deviceId ?? null,
    zoneId: log?.zoneId ?? null,
    lat: Number.isFinite(coordinates.lat) ? coordinates.lat : null,
    lng: Number.isFinite(coordinates.lng) ? coordinates.lng : null,
    coordinateSource: log?.coordinateSource ?? "none",
    smokeRaw: log?.smokeRaw ?? log?.mq2Value ?? null,
    movingAvgSmoke: log?.movingAvgSmoke ?? null,
    tempC: log?.tempC ?? log?.temperature ?? null,
    humidityPct: log?.humidityPct ?? log?.humidity ?? null,
    batteryPct: log?.batteryPct ?? null,
    rssi: log?.rssi ?? null,
    gasStatus: log?.gasStatus ?? null,
    smokeFlag: Boolean(log?.smokeFlag),
    heatRateFlag: Boolean(log?.heatRateFlag),
    humidityDropFlag: Boolean(log?.humidityDropFlag),
    rawSeqNo: log?.rawSeqNo ?? 0,
    source: log?.source ?? null,
  };
}

function escapeCsvValue(value) {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "boolean") return value ? "true" : "false";
  const s = String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function serializeSensorLogsCsv(logs = []) {
  const lines = [EXPORT_FIELDS.join(",")];
  for (const log of logs) {
    const rec = sensorLogToExportRecord(log);
    lines.push(EXPORT_FIELDS.map((field) => escapeCsvValue(rec[field])).join(","));
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

function serializeSensorLogsJson(logs = []) {
  const records = logs.map(sensorLogToExportRecord);
  return JSON.stringify({ success: true, count: records.length, data: records });
}

module.exports = {
  EXPORT_FIELDS,
  DEFAULT_EXPORT_LIMIT,
  MAX_EXPORT_LIMIT,
  buildSensorExportQuery,
  sensorLogToExportRecord,
  serializeSensorLogsCsv,
  serializeSensorLogsJson,
};
