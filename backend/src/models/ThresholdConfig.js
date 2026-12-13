const mongoose = require("mongoose");

const thresholdConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "default_config",
      unique: true,
    },
    // 1. Smoke threshold (MQ-2 0-4095 ADC)
    // 08.11.2026 kalibrasyonu (Node #1, temiz hava, 90 dk burn-in sonrası):
    //   ham A0 ~546 → bölücü telafili (x2) ~1092, σ ≈ 11
    //   eşik = taban × 1.37 ≈ 1500   (histerezis kapanışı 1350)
    // Eski 850 değeri bu donanımda sürekli alarm veriyordu; 1275 de
    // oturmuş tabana göre yalnızca %5 marj bırakıyordu.
    smokeThreshold: {
      type: Number,
      default: 1500,
      required: true,
    },
    // 1b. Per-node smoke threshold overrides (deviceId -> MQ-2 ADC value).
    //     Nodes ship with different clean-air baselines (Node #1 ~1500,
    //     Node #2 ~2000), so the fusion engine must judge each node against
    //     its own threshold. Keys with no entry fall back to smokeThreshold.
    //     Note: this only changes the backend decision; a battery-powered node
    //     still uses its own firmware-local threshold for the local buzzer/LED.
    nodeSmokeThresholds: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    // 2. Heat rise rate threshold (Delta T / Delta t - °C / second)
    heatRateThresholdCPerSec: {
      type: Number,
      default: 0.15,
      required: true,
    },
    // 3. Sudden humidity drop threshold (% relative humidity)
    humidityDropThresholdPct: {
      type: Number,
      default: 5.0,
      required: true,
    },
    // 4. Consensus time window (seconds)
    windowSeconds: {
      type: Number,
      default: 45,
      required: true,
    },
    // 5. Minimum number of nodes required for a fire alarm (FIRE) in the same zone
    minNodesForFire: {
      type: Number,
      default: 2,
      required: true,
    },
    // 6. Post-fire cooldown duration (seconds)
    cooldownSeconds: {
      type: Number,
      default: 180,
      required: true,
    },
    // 7. Moving average window size (number of samples)
    movingAverageSize: {
      type: Number,
      default: 3,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Helper to get the singleton config instance
thresholdConfigSchema.statics.getActiveConfig = async function () {
  let config = await this.findOne({ key: "default_config" });
  if (!config) {
    config = await this.create({ key: "default_config" });
  }
  return config;
};

module.exports = mongoose.model("ThresholdConfig", thresholdConfigSchema);
