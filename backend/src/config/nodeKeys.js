/**
 * Per-node HMAC-SHA256 Pre-Shared Keys (PSK) for BLE v3 packet authentication.
 *
 * Security rule:
 * - In development/test, DEFAULT_NODE_KEYS may be used unless STRICT_NODE_KEYS=true.
 * - In production (NODE_ENV=production or STRICT_NODE_KEYS=true), DEFAULT_NODE_KEYS
 *   are NEVER used; NODE_KEYS_JSON must provide unique >=32-char keys per node.
 */
const DEFAULT_NODE_KEYS = Object.freeze({
  "1": "a7f3c91e4b2d8056f1a2c3d4e5f60718",
  "2": "b8e4d02f5c3e916702b3d4e5f6071829",
  "3": "c9f5e1306d4fa27813c4e5f60718293a",
  "4": "da06f2417e50b38924d5e6f708192a4b",
  "5": "eb1703528f61c49a35e6f708192a3b5c",
});

const DEFAULT_KEY_SET = new Set(Object.values(DEFAULT_NODE_KEYS));

function isStrictNodeKeyMode() {
  return process.env.NODE_ENV === "production" || process.env.STRICT_NODE_KEYS === "true";
}

function loadNodeKeys() {
  const strict = isStrictNodeKeyMode();

  if (strict) {
    const raw = process.env.NODE_KEYS_JSON;
    if (!raw) {
      throw new Error("Configuration error: NODE_KEYS_JSON is required in production (default PSKs are forbidden).");
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      throw new Error(`Configuration error: NODE_KEYS_JSON is invalid JSON (${err.message}).`);
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || Object.keys(parsed).length === 0) {
      throw new Error("Configuration error: NODE_KEYS_JSON must be a non-empty object mapping deviceId -> unique PSK.");
    }

    const seenKeys = new Set();
    const validated = {};
    for (const [id, key] of Object.entries(parsed)) {
      if (typeof key !== "string" || key.length < 32) {
        throw new Error(`Configuration error: PSK for node '${id}' must be at least 32 characters.`);
      }
      if (DEFAULT_KEY_SET.has(key)) {
        throw new Error(`Configuration error: default repository PSK is forbidden in production (node '${id}').`);
      }
      if (seenKeys.has(key)) {
        throw new Error(`Configuration error: duplicate PSK detected across nodes (node '${id}'); each node must have a unique key.`);
      }
      seenKeys.add(key);
      validated[String(id)] = key;
    }
    return validated;
  }

  // Non-production mode: allow defaults + optional NODE_KEYS_JSON override
  let keys = { ...DEFAULT_NODE_KEYS };
  if (process.env.NODE_KEYS_JSON) {
    try {
      const parsed = JSON.parse(process.env.NODE_KEYS_JSON);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        keys = { ...keys, ...parsed };
      }
    } catch (err) {
      console.warn("[nodeKeys] Failed to parse NODE_KEYS_JSON; using defaults:", err.message);
    }
  }
  return keys;
}

function validateNodeKeysForStartup() {
  return loadNodeKeys();
}

function getNodeKey(deviceId) {
  const keys = loadNodeKeys();
  return keys[String(deviceId)] || null;
}

module.exports = {
  DEFAULT_NODE_KEYS,
  isStrictNodeKeyMode,
  loadNodeKeys,
  validateNodeKeysForStartup,
  getNodeKey,
};
