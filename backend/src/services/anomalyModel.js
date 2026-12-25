const SensorLog = require("../models/SensorLog");

const MODEL_VERSION = "asset-robust-baseline-v2";
const TRAINING_LIMIT = 1500;
const MINIMUM_SAMPLES = 40;
const INSUFFICIENT_BASELINE_RETRY_MS = 60_000;
const BASELINE_REFRESH_MS = 6 * 60 * 60 * 1000;
const TEMPORAL_GAP_RESET_MS = 60_000;
const EWMA_ALPHA = 0.35;
const CUSUM_SLACK = 0.5;
const CUSUM_LIMIT = 8;
const TREND_INFLUENCE = 0.7;

const baselineCache = new Map();
const baselineLoads = new Map();
const temporalStates = new Map();

const FEATURES = [
  { key: "smokeRaw", direction: "high", weight: 0.65, floor: 20 },
  { key: "tempC", direction: "high", weight: 0.25, floor: 0.8 },
  { key: "humidityPct", direction: "low", weight: 0.1, floor: 3 },
];

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function getFeatureStats(rows, feature) {
  const legacyKey = feature.key === "smokeRaw" ? "mq2Value" : feature.key === "tempC" ? "temperature" : "humidity";
  const values = rows
    .map((row) => row[feature.key] ?? row[legacyKey])
    .filter((value) => value !== null && value !== undefined && value !== "")
    .map(Number)
    .filter(Number.isFinite);
  const center = median(values);
  if (center === null) return { center: null, scale: null, count: 0 };

  const mad = median(values.map((value) => Math.abs(value - center)));
  const scale = Math.max((mad || 0) * 1.4826, feature.floor);
  return { center, scale, count: values.length };
}

function buildBaselineFromRows(deviceId, rows, trainedAt = new Date()) {
  return {
    deviceId: String(deviceId),
    version: MODEL_VERSION,
    trainedAt,
    loadedAt: Date.now(),
    sampleCount: rows.length,
    features: Object.fromEntries(FEATURES.map((feature) => [feature.key, getFeatureStats(rows, feature)])),
  };
}

async function loadBaseline(deviceId, beforeTimestamp) {
  if (baselineCache.has(deviceId)) {
    const cached = baselineCache.get(deviceId);
    const smokeCount = cached.features.smokeRaw?.count || 0;
    const age = Date.now() - cached.loadedAt;
    if (smokeCount >= MINIMUM_SAMPLES && age < BASELINE_REFRESH_MS) return cached;
    if (smokeCount < MINIMUM_SAMPLES && age < INSUFFICIENT_BASELINE_RETRY_MS) return cached;
    baselineCache.delete(deviceId);
    temporalStates.delete(deviceId);
  }
  if (baselineLoads.has(deviceId)) return baselineLoads.get(deviceId);

  const filter = { deviceId, source: "hardware", gasStatus: "safe" };
  const requestedBefore = new Date(beforeTimestamp ?? Date.now());
  const before = Number.isFinite(requestedBefore.getTime()) ? requestedBefore : new Date();
  filter.timestamp = { $lt: before };

  const load = SensorLog.find(filter)
    .sort({ timestamp: -1 })
    .limit(TRAINING_LIMIT)
    .select("smokeRaw mq2Value tempC temperature humidityPct humidity")
    .lean()
    .then((rows) => {
      const baseline = buildBaselineFromRows(deviceId, rows);
      baselineCache.set(deviceId, baseline);
      return baseline;
    })
    .finally(() => baselineLoads.delete(deviceId));

  baselineLoads.set(deviceId, load);
  return load;
}

function timestampMs(timestamp) {
  const value = timestamp instanceof Date ? timestamp.getTime() : new Date(timestamp ?? Date.now()).getTime();
  return Number.isFinite(value) ? value : Date.now();
}

function scoreWithState(baseline, reading, timestamp, state = {}) {
  const features = [];
  let weightedRisk = 0;
  let weightedZ = 0;
  let totalWeight = 0;

  for (const feature of FEATURES) {
    const rawValue = reading[feature.key];
    const stats = baseline.features[feature.key];
    if (rawValue === null || rawValue === undefined || rawValue === "" || !stats || stats.count < MINIMUM_SAMPLES) continue;

    const value = Number(rawValue);
    if (!Number.isFinite(value)) continue;
    const signedDelta = feature.direction === "high" ? value - stats.center : stats.center - value;
    const zScore = Math.max(0, signedDelta / stats.scale);
    const featureScore = Math.min(100, (zScore / 6) * 100);
    features.push({
      feature: feature.key,
      zScore: Math.round(zScore * 100) / 100,
      score: Math.round(featureScore),
      weight: feature.weight,
    });
    weightedRisk += featureScore * feature.weight;
    weightedZ += zScore * feature.weight;
    totalWeight += feature.weight;
  }

  if (!features.length || totalWeight === 0) {
    return {
      available: false,
      modelVersion: baseline.version,
      score: null,
      baselineScore: null,
      trendScore: null,
      riskLevel: "unknown",
      riskLabel: "baz çizgisi hazırlanıyor",
      sampleCount: baseline.sampleCount,
      trainedAt: baseline.trainedAt,
      features: [],
    };
  }

  const baselineScore = Math.round(weightedRisk / totalWeight);
  const signalZ = weightedZ / totalWeight;
  const now = timestampMs(timestamp);
  const previousTimestamp = Number(state.lastTimestamp) || null;

  // Only advance once per strictly newer sample. A long outage clears old
  // accumulated evidence so a returning node is not judged on stale history.
  if (!previousTimestamp || now > previousTimestamp) {
    if (previousTimestamp && now - previousTimestamp > TEMPORAL_GAP_RESET_MS) {
      state.ewmaZ = 0;
      state.cusum = 0;
    }
    state.ewmaZ = previousTimestamp ? EWMA_ALPHA * signalZ + (1 - EWMA_ALPHA) * (state.ewmaZ || 0) : signalZ;
    state.cusum = Math.max(0, (state.cusum || 0) + signalZ - CUSUM_SLACK);
    state.lastTimestamp = now;
  }

  const ewmaScore = Math.min(100, Math.round(((state.ewmaZ || 0) / 6) * 100));
  const cusumScore = Math.min(100, Math.round(((state.cusum || 0) / CUSUM_LIMIT) * 100));
  const trendScore = Math.max(ewmaScore, cusumScore);
  const score = Math.max(baselineScore, Math.round(trendScore * TREND_INFLUENCE));

  for (const item of features) {
    item.contribution = Math.round((item.score * item.weight) / totalWeight);
  }
  const strongest = [...features].sort((a, b) => b.zScore - a.zScore)[0];
  const riskLevel = score >= 70 ? "high" : score >= 40 ? "watch" : "normal";
  const riskLabel = riskLevel === "high" ? "yüksek sapma" : riskLevel === "watch" ? "izle" : "normal";

  return {
    available: true,
    modelVersion: baseline.version,
    score,
    baselineScore,
    trendScore,
    trendInfluence: TREND_INFLUENCE,
    trend: {
      ewmaZ: Math.round((state.ewmaZ || 0) * 100) / 100,
      ewmaScore,
      cusum: Math.round((state.cusum || 0) * 100) / 100,
      cusumScore,
    },
    riskLevel,
    riskLabel,
    strongestFeature: strongest.feature,
    sampleCount: baseline.sampleCount,
    trainedAt: baseline.trainedAt,
    features,
  };
}

function scoreAgainstBaseline(baseline, reading, timestamp, state = {}) {
  return scoreWithState(baseline, reading, timestamp, state);
}

async function scoreReading(deviceId, reading, timestamp = new Date()) {
  const key = String(deviceId);
  const baseline = await loadBaseline(key, timestamp);
  if (!temporalStates.has(key)) temporalStates.set(key, {});
  return scoreWithState(baseline, reading, timestamp, temporalStates.get(key));
}

function clearCache(deviceId) {
  if (deviceId === undefined) {
    baselineCache.clear();
    baselineLoads.clear();
    temporalStates.clear();
  } else {
    const key = String(deviceId);
    baselineCache.delete(key);
    baselineLoads.delete(key);
    temporalStates.delete(key);
  }
}

module.exports = {
  scoreReading,
  scoreAgainstBaseline,
  buildBaselineFromRows,
  clearCache,
  MODEL_VERSION,
  MINIMUM_SAMPLES,
  TRAINING_LIMIT,
};
