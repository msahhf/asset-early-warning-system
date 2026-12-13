const mongoose = require("mongoose");

// Singleton site configuration for the deployed site (two sensor nodes + one hub).
//
// The hub has no GPS of its own, so its location is provided by the PC
// (browser Geolocation) or entered manually. Node positions can then be derived
// from the hub location plus the BLE RSSI distance estimate and a user-set
// bearing (single-hub placement gives a distance ring, not a bearing).
const siteConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "site",
      unique: true,
    },
    baseLabel: {
      type: String,
      default: "Hub / Base Station",
      trim: true,
      maxlength: 80,
    },
    baseCoordinates: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    // Log-distance path loss model:
    //   distance_m = 10 ^ ((rssiTxPowerAt1m - rssi) / (10 * rssiPathLossExponent))
    // rssiTxPowerAt1m is the RSSI (dBm) measured at 1 meter; calibrate it on site.
    rssiTxPowerAt1m: {
      type: Number,
      default: -59,
    },
    rssiPathLossExponent: {
      type: Number,
      default: 2.0,
    },
  },
  { timestamps: true }
);

siteConfigSchema.statics.getActiveConfig = async function () {
  let config = await this.findOne({ key: "site" });
  if (!config) {
    config = await this.create({ key: "site" });
  }
  return config;
};

module.exports = mongoose.model("SiteConfig", siteConfigSchema);