const DetectionReview = require("../models/DetectionReview");
const SensorLog = require("../models/SensorLog");
const anomalyModel = require("../services/anomalyModel");

const MAX_REPLAY_ROWS_PER_NODE = 10000;
const TRAINING_LOOKUP_LIMIT = anomalyModel.TRAINING_LIMIT * 2;

function emptyConfusion() {
  return { truePositive: 0, falsePositive: 0, trueNegative: 0, falseNegative: 0 };
}

function metrics(confusion) {
  const { truePositive: tp, falsePositive: fp, trueNegative: tn, falseNegative: fn } = confusion;
  const precision = tp + fp ? tp / (tp + fp) : null;
  const recall = tp + fn ? tp / (tp + fn) : null;
  const f1 = precision !== null && recall !== null && precision + recall > 0
    ? (2 * precision * recall) / (precision + recall)
    : null;
  const evaluated = tp + fp + tn + fn;
  return {
    confusion,
    evaluated,
    accuracy: evaluated ? (tp + tn) / evaluated : null,
    precision,
    recall,
    f1,
  };
}

function readingFromLog(log) {
  return {
    smokeRaw: log.smokeRaw ?? log.mq2Value,
    tempC: log.tempC ?? log.temperature,
    humidityPct: log.humidityPct ?? log.humidity,
  };
}

async function loadTrainingBaseline(deviceId, from) {
  const logs = await SensorLog.find({
    deviceId,
    source: "hardware",
    gasStatus: "safe",
    timestamp: { $lt: from },
  })
    .sort({ timestamp: -1 })
    .limit(TRAINING_LOOKUP_LIMIT)
    .select("smokeRaw mq2Value tempC temperature humidityPct humidity")
    .lean();

  if (!logs.length) return anomalyModel.buildBaselineFromRows(deviceId, []);
  const ids = logs.map((log) => log._id);
  const excludedLabels = await DetectionReview.find({ sensorLog: { $in: ids }, label: { $in: ["event", "uncertain"] } })
    .select("sensorLog")
    .lean();
  const excludedIds = new Set(excludedLabels.map((review) => String(review.sensorLog)));
  const cleanTrainingRows = logs.filter((log) => !excludedIds.has(String(log._id))).slice(0, anomalyModel.TRAINING_LIMIT);
  return anomalyModel.buildBaselineFromRows(deviceId, cleanTrainingRows);
}

async function replayDevice({ deviceId, from, to, threshold }) {
  const baseline = await loadTrainingBaseline(deviceId, from);
  const logs = await SensorLog.find({
    deviceId,
    source: "hardware",
    timestamp: { $gte: from, $lte: to },
  })
    .sort({ timestamp: 1, _id: 1 })
    .limit(MAX_REPLAY_ROWS_PER_NODE + 1)
    .select("smokeRaw mq2Value tempC temperature humidityPct humidity timestamp")
    .lean();

  if (logs.length > MAX_REPLAY_ROWS_PER_NODE) {
    const error = new Error(`Node ${deviceId} aralığında ${MAX_REPLAY_ROWS_PER_NODE} satır sınırı aşıldı; tarih aralığını daraltın.`);
    error.statusCode = 413;
    throw error;
  }

  const reviews = logs.length
    ? await DetectionReview.find({ sensorLog: { $in: logs.map((log) => log._id) } }).select("sensorLog label").lean()
    : [];
  const labels = new Map(reviews.map((review) => [String(review.sensorLog), review.label]));
  const state = {};
  const confusion = emptyConfusion();
  let skippedUncertain = 0;
  let unscored = 0;

  for (const log of logs) {
    // Score every row in time order so unlabeled samples still contribute to
    // EWMA/CUSUM state. Only manually reviewed normal/event rows enter metrics.
    const result = anomalyModel.scoreAgainstBaseline(baseline, readingFromLog(log), log.timestamp, state);
    const label = labels.get(String(log._id));
    if (!label) continue;
    if (label === "uncertain") {
      skippedUncertain++;
      continue;
    }
    if (!result.available) {
      unscored++;
      continue;
    }

    const predictedEvent = result.score >= threshold;
    if (label === "event" && predictedEvent) confusion.truePositive++;
    else if (label === "event") confusion.falseNegative++;
    else if (predictedEvent) confusion.falsePositive++;
    else confusion.trueNegative++;
  }

  return {
    deviceId,
    trainingSamples: baseline.sampleCount,
    reviewCount: reviews.length,
    skippedUncertain,
    unscored,
    ...metrics(confusion),
  };
}

async function runDetectionReplay({ deviceIds, from, to, threshold = 70 }) {
  const nodes = [];
  const total = emptyConfusion();
  let reviewCount = 0;
  let skippedUncertain = 0;
  let unscored = 0;

  for (const deviceId of deviceIds) {
    const result = await replayDevice({ deviceId, from, to, threshold });
    nodes.push(result);
    reviewCount += result.reviewCount;
    skippedUncertain += result.skippedUncertain;
    unscored += result.unscored;
    for (const key of Object.keys(total)) total[key] += result.confusion[key];
  }

  return {
    threshold,
    from,
    to,
    trainingMethod: "hardware safe logs before the evaluation window, excluding event and uncertain labels",
    reviewCount,
    skippedUncertain,
    unscored,
    ...metrics(total),
    nodes,
  };
}

module.exports = { runDetectionReplay, MAX_REPLAY_ROWS_PER_NODE };
