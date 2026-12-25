const { getDisplayCoordinates } = require("../config/nodePositions");
const { estimateDistanceM, destinationPoint, isValidLatLng } = require("./geo");

const DEFAULT_BEARING = { "1": 120, "2": 240 };

/**
 * Resolve a node's location for a single sensor reading.
 *
 * Node hardware has no GPS. When the PC location button (or the live browser
 * geolocation stream) has stored a base location, a non-manually-verified node
 * is placed from that base using the current RSSI distance estimate plus the
 * operator-chosen bearing. Manually verified coordinates win.
 *
 * @param {object} device Device document or plain object
 * @param {object} site SiteConfig document or plain object
 * @param {number|null} currentRssi RSSI from the packet being processed
 * @returns {{coordinates:{lat:number|null,lng:number|null}, coordinateSource:"pc"|"manual"|"none", coordinatesDerived:boolean, estimatedDistanceM:number|null}}
 */
function resolveNodeLocation(device, site, currentRssi = null) {
  const base = site?.baseCoordinates || {};
  const rssi = Number.isFinite(currentRssi) ? currentRssi : device?.lastRssi;
  const estimatedDistanceM = estimateDistanceM(
    rssi,
    site?.rssiTxPowerAt1m,
    site?.rssiPathLossExponent
  );

  const manualVerified = device?.positionMode === "manual" && device?.coordinatesVerified === true;
  if (!manualVerified && isValidLatLng(base) && estimatedDistanceM !== null) {
    const nodeId = String(device?.deviceId ?? "");
    const bearing = Number.isFinite(device?.bearingDeg)
      ? device.bearingDeg
      : (DEFAULT_BEARING[nodeId] ?? 90);
    const coordinates = destinationPoint(base, bearing, estimatedDistanceM);
    if (coordinates) {
      return {
        coordinates,
        coordinateSource: "pc",
        coordinatesDerived: true,
        estimatedDistanceM,
      };
    }
  }

  const coordinates = getDisplayCoordinates(device);
  if (isValidLatLng(coordinates)) {
    return {
      coordinates,
      coordinateSource: "manual",
      coordinatesDerived: false,
      estimatedDistanceM,
    };
  }

  return {
    coordinates: { lat: null, lng: null },
    coordinateSource: "none",
    coordinatesDerived: false,
    estimatedDistanceM,
  };
}

module.exports = { resolveNodeLocation, DEFAULT_BEARING };
