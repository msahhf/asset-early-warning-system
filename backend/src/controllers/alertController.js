const Alert = require("../models/Alert");
const Device = require("../models/Device");

// @desc    Returns all alerts for the user's devices
// @route   GET /api/alerts
// @access  Private
exports.getMyAlerts = async (req, res) => {
  try {
    // Find the user's devices first
    const devices = await Device.find({ owner: req.user.id }).select("_id deviceId zoneId");
    const objectIds = devices.map((d) => d._id);
    const stringIds = devices.map((d) => d.deviceId).filter(Boolean);
    const zoneIds = [...new Set(devices.map((d) => d.zoneId).filter(Boolean))];

    // Match direct device alerts as well as zone consensus fire alerts
    const alerts = await Alert.find({
      $or: [
        { device: { $in: objectIds } },
        { triggeringDeviceIds: { $in: stringIds } },
        { zoneId: { $in: zoneIds } },
      ],
    })
      .sort({ createdAt: -1 })
      .populate("device", "name location");

    res.status(200).json({
      success: true,
      count: alerts.length,
      data: alerts,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
