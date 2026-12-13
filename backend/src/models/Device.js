const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const deviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Device name is required."],
      trim: true,
      maxlength: [80, "Device name must be shorter than 80 characters."],
    },
    deviceId: {
      type: String,
      required: true,
      unique: true,
      default: () => uuidv4(),
    },
    apiKey: {
      type: String,
      required: true,
      select: false,
      default: () => uuidv4().replace(/-/g, ""),
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
      default: null,
    },
    contacts: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    zoneId: {
      type: String,
      trim: true,
      default: "zone-alpha",
      index: true,
    },
    coordinates: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    coordinatesVerified: {
      type: Boolean,
      default: false,
    },
    // Placement: "manual" (surveyed lat/lng) or "rssi" (derived from the hub
    // base + RSSI distance estimate + a user-set bearing).
    positionMode: {
      type: String,
      enum: ["manual", "rssi"],
      default: "manual",
    },
    bearingDeg: {
      type: Number,
      default: null,
    },
    location: {
      type: String,
      trim: true,
      default: "ASSET Sector 1",
    },
    isOnline: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["online", "offline", "warning", "fire"],
      default: "offline",
    },
    lastHeartbeat: {
      type: Date,
      default: null,
    },
    lastSeen: {
      type: Date,
      default: null,
    },
    lastSeq: {
      type: Number,
      default: 0,
    },
    lastBootCounter: {
      type: Number,
      default: 0,
    },
    totalPacketsReceived: {
      type: Number,
      default: 0,
    },
    totalPacketsLost: {
      type: Number,
      default: 0,
    },
    wifiSSID: {
      type: String,
      trim: true,
      default: null,
    },
    firmwareVersion: {
      type: String,
      default: "2.0.0",
    },
    batteryLevel: {
      type: Number,
      default: 100,
    },
    batteryPct: {
      type: Number,
      default: 100,
    },
    lastRssi: {
      type: Number,
      default: null,
    },
    sensorDegraded: {
      type: Boolean,
      default: false,
    },
    hasActiveAlert: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

deviceSchema.virtual("offlineSince").get(function () {
  if (!this.lastHeartbeat) return null;
  return Math.floor((Date.now() - this.lastHeartbeat.getTime()) / 1000);
});

module.exports = mongoose.model("Device", deviceSchema);
