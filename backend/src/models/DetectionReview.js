const mongoose = require("mongoose");

const detectionReviewSchema = new mongoose.Schema(
  {
    sensorLog: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SensorLog",
      required: true,
      unique: true,
    },
    deviceId: { type: String, required: true, index: true },
    label: { type: String, enum: ["normal", "event", "uncertain"], required: true },
    note: { type: String, trim: true, maxlength: 500, default: "" },
    reviewedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: false }
);

module.exports = mongoose.model("DetectionReview", detectionReviewSchema);
