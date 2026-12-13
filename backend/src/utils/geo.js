/**
 * Geolocation helpers for hub-based node placement.
 *
 * With a single BLE hub the RSSI only yields a distance estimate (no bearing),
 * so node placement is expressed as: base location + estimated distance
 * (from RSSI) + a user-chosen bearing.
 */

const EARTH_RADIUS_M = 6371000;

function isValidLatLng(c) {
  return (
    c &&
    Number.isFinite(c.lat) &&
    Number.isFinite(c.lng) &&
    c.lat >= -90 &&
    c.lat <= 90 &&
    c.lng >= -180 &&
    c.lng <= 180
  );
}

/**
 * Estimate distance (meters) from an RSSI sample using the log-distance path
 * loss model. Returns null when inputs are not finite. Capped at 1 km.
 */
function estimateDistanceM(rssi, txPowerAt1m = -59, pathLossExponent = 2.0) {
  if (
    !Number.isFinite(rssi) ||
    !Number.isFinite(txPowerAt1m) ||
    !Number.isFinite(pathLossExponent) ||
    pathLossExponent <= 0
  ) {
    return null;
  }
  const distance = Math.pow(10, (txPowerAt1m - rssi) / (10 * pathLossExponent));
  if (!Number.isFinite(distance)) return null;
  return Math.round(Math.min(distance, 1000) * 10) / 10;
}

/**
 * Great-circle destination point given a start point, bearing in degrees
 * (0 = north, 90 = east) and distance in meters. Returns null on bad input.
 */
function destinationPoint(base, bearingDeg, distanceM) {
  if (!isValidLatLng(base) || !Number.isFinite(bearingDeg) || !Number.isFinite(distanceM)) {
    return null;
  }
  const R = EARTH_RADIUS_M;
  const br = (bearingDeg * Math.PI) / 180;
  const lat1 = (base.lat * Math.PI) / 180;
  const lng1 = (base.lng * Math.PI) / 180;

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(distanceM / R) +
      Math.cos(lat1) * Math.sin(distanceM / R) * Math.cos(br)
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(br) * Math.sin(distanceM / R) * Math.cos(lat1),
      Math.cos(distanceM / R) - Math.sin(lat1) * Math.sin(lat2)
    );

  const lng = ((((lng2 * 180) / Math.PI + 540) % 360) - 180);
  return { lat: (lat2 * 180) / Math.PI, lng };
}

module.exports = { EARTH_RADIUS_M, isValidLatLng, estimateDistanceM, destinationPoint };