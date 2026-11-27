/**
 * ASSET 2.1 — Central Node Location / Zone Configuration
 *
 * Node coordinates and hangar location are read from here.
 * For a field deployment, update only this file (or the
 * NODE_POSITIONS_JSON environment variable in .env);
 * fusionEngine.js and sensorController.js depend on this file.
 *
 * To override via .env:
 *   NODE_POSITIONS_JSON='{"1":{"lat":...,"lng":...,"zoneId":"zone-alpha","name":"Node 1"},...}'
 *   HANGAR_LAT=39.9220
 *   HANGAR_LNG=32.8520
 *   HANGAR_NAME="Drone Hangar Alpha"
 */

/**
 * @typedef {{ lat: number|null, lng: number|null, zoneId: string, name: string }} NodePosition
 * @typedef {{ lat: number, lng: number, name: string }} HangarPosition
 */

/** @type {Object.<string, NodePosition>} */
const DEFAULT_NODE_POSITIONS = {
  "1": { lat: null, lng: null, zoneId: "zone-alpha", name: "ASSET Node #1" },
  "2": { lat: null, lng: null, zoneId: "zone-alpha", name: "ASSET Node #2" },
  "3": { lat: null, lng: null, zoneId: "zone-alpha", name: "ASSET Node #3" },
  "4": { lat: null, lng: null, zoneId: "zone-bravo", name: "ASSET Node #4" },
  "5": { lat: null, lng: null, zoneId: "zone-bravo", name: "ASSET Node #5" },
};

// Older releases seeded these placeholder coordinates into Device documents.
// Keep the values only to hide those legacy defaults unless a user verified them.
const LEGACY_UNVERIFIED_COORDINATES = {
  "1": { lat: 39.9208, lng: 32.8541 },
  "2": { lat: 39.9212, lng: 32.8548 },
  "3": { lat: 39.9205, lng: 32.8555 },
  "4": { lat: 39.9195, lng: 32.853 },
  "5": { lat: 39.919, lng: 32.8538 },
};
const LEGACY_DEVICE_SCHEMA_COORDINATES = { lat: 39.92077, lng: 32.85411 };

/** @type {HangarPosition} */
const DEFAULT_HANGAR = {
  lat: parseFloat(process.env.HANGAR_LAT) || 39.9220,
  lng: parseFloat(process.env.HANGAR_LNG) || 32.8520,
  name: process.env.HANGAR_NAME || "Drone Hangar Alpha",
};

// JSON override support from .env
let NODE_POSITIONS = DEFAULT_NODE_POSITIONS;
if (process.env.NODE_POSITIONS_JSON) {
  try {
    const parsed = JSON.parse(process.env.NODE_POSITIONS_JSON);
    NODE_POSITIONS = parsed;
    console.log("[nodePositions].env location override loaded.");
  } catch (e) {
    console.warn("[nodePositions] Failed to parse NODE_POSITIONS_JSON; using defaults:", e.message);
  }
}

/**
 * Returns location data for the given deviceId.
 * Returns a fallback near the zone-alpha center for unknown nodes.
 * @param {string} deviceId
 * @returns {NodePosition}
 */
function getNodePosition(deviceId) {
  return NODE_POSITIONS[String(deviceId)] || {
    lat: DEFAULT_HANGAR.lat - 0.002,
    lng: DEFAULT_HANGAR.lng + 0.003,
    zoneId: "zone-alpha",
    name: `ASSET Node #${deviceId}`,
  };
}

function hasValidCoordinates(coordinates) {
  return Number.isFinite(coordinates?.lat) && coordinates.lat >= -90 && coordinates.lat <= 90 &&
    Number.isFinite(coordinates?.lng) && coordinates.lng >= -180 && coordinates.lng <= 180;
}

/**
 * Return coordinates safe to expose to map consumers. Existing user coordinates
 * are preserved; only exact historical seed values are hidden unless explicitly
 * verified through configuration or the position editor.
 */
function getDisplayCoordinates(device) {
  const coordinates = device?.coordinates;
  if (!hasValidCoordinates(coordinates)) return { lat: null, lng: null };

  if (!Object.prototype.hasOwnProperty.call(NODE_POSITIONS, String(device.deviceId)) && device.coordinatesVerified !== true) {
    return { lat: null, lng: null };
  }

  const legacy = LEGACY_UNVERIFIED_COORDINATES[String(device.deviceId)];
  if (
    legacy &&
    device.coordinatesVerified !== true &&
    ((coordinates.lat === legacy.lat && coordinates.lng === legacy.lng) ||
      (coordinates.lat === LEGACY_DEVICE_SCHEMA_COORDINATES.lat && coordinates.lng === LEGACY_DEVICE_SCHEMA_COORDINATES.lng))
  ) {
    return { lat: null, lng: null };
  }

  return { lat: coordinates.lat, lng: coordinates.lng };
}

module.exports = {
  NODE_POSITIONS,
  HANGAR: DEFAULT_HANGAR,
  getNodePosition,
  hasValidCoordinates,
  getDisplayCoordinates,
};
