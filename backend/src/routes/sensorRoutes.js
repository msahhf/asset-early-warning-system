const express = require("express");
const router = express.Router();
const { requireAdminKey, simulateGuard } = require("../middleware/adminAuth");
const {
  verifyApiKey,
  heartbeat,
  uploadSensorData,
  ingestPacket,
  getThresholds,
  updateThresholds,
  getNodesOverview,
  updateNodePosition,
  exportSensorLogs,
  listDetectionReviewCandidates,
  upsertDetectionReview,
  replayDetectionHistory,
  simulateScenario,
} = require("../controllers/sensorController");

// ── IoT device and PC bridge routes ────────────────────
router.post("/heartbeat", verifyApiKey, heartbeat);
router.post("/data", verifyApiKey, uploadSensorData);
router.post("/ingest", verifyApiKey, ingestPacket);

// ── Dashboard and threshold calibration routes (admin key required) ──
router.get("/thresholds", requireAdminKey, getThresholds);
router.put("/thresholds", requireAdminKey, updateThresholds);
router.get("/nodes-overview", requireAdminKey, getNodesOverview);
router.get("/export", requireAdminKey, exportSensorLogs);
router.get("/review-candidates", requireAdminKey, listDetectionReviewCandidates);
router.put("/review/:logId", requireAdminKey, upsertDetectionReview);
router.post("/replay", requireAdminKey, replayDetectionHistory);
router.put("/nodes/:deviceId/position", requireAdminKey, updateNodePosition);

// ── Simulation routes (admin key + production lock) ──
router.post("/simulate-scenario", requireAdminKey, simulateGuard, simulateScenario);
router.post("/simulate", requireAdminKey, simulateGuard, simulateScenario);

module.exports = router;
