/**
 * ASSET 2.1 PC Serial Port Bridge Service
 *
 * Responsibilities:
 * 1. Listens to the serial port of the ASSET 2.1 Hub (or direct Node) connected over USB.
 * 2. Parses Schema v3 (24-byte / 48-hex, 80-bit HMAC-SHA256) or JSON+rawHex packets.
 * 3. Rejects legacy v1/v2/unauthenticated formats in production (NODE_ENV=production or STRICT_PROTOCOL=true).
 * 4. Forwards verified telemetry (including rawHex for end-to-end backend HMAC verification) to /api/sensors/ingest.
 * 5. Synchronizes THRESHOLD:<N>\n commands from backend config:updated events over serial.
 */

const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const http = require("http");

// Durable, daily raw serial logs on the PC: every line received from the Hub /
// Node ports is appended to logs/bridge-YYYY-MM-DD.ndjson (local date).
const LOG_DIR = process.env.ASSET_LOG_DIR || path.join(__dirname, "..", "..", "logs");
function localDayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function writeBridgeLog(type, fields = {}) {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    const now = new Date();
    const file = path.join(LOG_DIR, `bridge-${localDayKey(now)}.ndjson`);
    fs.appendFileSync(file, JSON.stringify({ ts: now.toISOString(), type, ...fields }) + "\n");
  } catch (e) {
    // Logging must never stop telemetry ingestion.
  }
}

const {
  BLE_SCHEMA_V3,
  encodeAssetPacketV3,
  parseAssetPacketBuffer,
} = require("../src/utils/packetCodec");
const { validateNodeKeysForStartup } = require("../src/config/nodeKeys");

const BACKEND_HOST = process.env.BACKEND_HOST || "localhost";
const BACKEND_PORT = process.env.BACKEND_PORT || 5000;
const INGEST_PATH = "/api/sensors/ingest";
const THRESHOLDS_PATH = "/api/config/thresholds";
const HUB_STATUS_PATH = "/api/hub/status";

function isStrictMode() {
  return process.env.NODE_ENV === "production" || process.env.STRICT_PROTOCOL === "true";
}

function parseAssetPacket(buf) {
  const parsed = parseAssetPacketBuffer(buf);
  if (parsed.crcOk === false) {
    console.warn(`⚠️ CRC mismatch: received=0x${parsed.receivedCrc.toString(16)}, calculated=0x${parsed.computedCrc.toString(16)}`);
  }
  if (parsed.authOk === false) {
    console.warn(`🚫 HMAC mismatch: deviceId=${parsed.deviceId}, schema=v${parsed.schemaVersion}`);
  }
  return parsed;
}

/**
 * Pure parser for a serial line coming from Hub or Node.
 * Returns { action: 'forward', payload, meta } | { action: 'ignore' } | { action: 'reject', reason }.
 */
function parseSerialLine(line, context = {}) {
  const trimmed = String(line || "").trim();
  if (!trimmed) return { action: "ignore" };

  if (trimmed.startsWith("THRESHOLD_ACK:") || trimmed.startsWith("[CONFIG]")) {
    return { action: "ack", message: trimmed };
  }

  const strict = context.strict ?? isStrictMode();
  const allowLegacyV1 = !strict && process.env.ALLOW_LEGACY_V1 === "true";

  // 1. JSON output from Hub or Node
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    let json;
    try {
      json = JSON.parse(trimmed);
    } catch (e) {
      return { action: "reject", reason: `json_parse_error:${e.message}` };
    }

    if (typeof json.rawHex === "string" && /^[0-9a-fA-F]+$/.test(json.rawHex)) {
      let parsed;
      try {
        parsed = parseAssetPacketBuffer(Buffer.from(json.rawHex, "hex"));
      } catch (e) {
        return { action: "reject", reason: `rawhex_parse_error:${e.message}` };
      }

      if (strict && parsed.schemaVersion !== BLE_SCHEMA_V3) {
        return { action: "reject", reason: "legacy_protocol_forbidden_in_production" };
      }
      if (parsed.schemaVersion === 1 && !allowLegacyV1) {
        return { action: "reject", reason: "legacy_v1_forbidden" };
      }
      if (parsed.authOk === false) {
        return { action: "reject", reason: "hmac_auth_failed" };
      }
      if (parsed.crcOk === false) {
        return { action: "reject", reason: "crc_failed" };
      }
      if (parsed.rangeOk === false) {
        return { action: "reject", reason: "out_of_range" };
      }

      return {
        action: "forward",
        payload: {
          rawHex: json.rawHex,
          rssi: json.rssi,
          source: json.source || "hardware",
        },
        meta: {
          deviceId: parsed.deviceId,
          bootCounter: parsed.bootCounter || 0,
          seqNo: parsed.seqNo,
          smokeRaw: parsed.smokeRaw,
          tempC: parsed.tempC,
          schemaVersion: parsed.schemaVersion,
        },
      };
    }

    // Unsigned JSON without rawHex
    if (strict) {
      return { action: "reject", reason: "unauthenticated_json_forbidden_in_production" };
    }
    if (json.schemaVersion === 1 && !allowLegacyV1) {
      return { action: "reject", reason: "legacy_v1_forbidden" };
    }
    if (!json.source) json.source = "hardware";
    return {
      action: "forward",
      payload: json,
      meta: {
        deviceId: json.deviceId ? String(json.deviceId) : null,
        bootCounter: json.bootCounter || 0,
        seqNo: json.seqNo,
        smokeRaw: json.smokeRaw,
        tempC: json.tempC,
        schemaVersion: json.schemaVersion || 0,
      },
    };
  }

  // 2. Raw binary hex line (48 chars = 24B v3, 40 chars = 20B v2, 26 chars = 13B v1)
  if (/^[0-9a-fA-F]{26}$|^[0-9a-fA-F]{40}$|^[0-9a-fA-F]{48}$/.test(trimmed)) {
    let parsed;
    try {
      parsed = parseAssetPacketBuffer(Buffer.from(trimmed, "hex"));
    } catch (e) {
      return { action: "reject", reason: `hex_parse_error:${e.message}` };
    }

    if (strict && parsed.schemaVersion !== BLE_SCHEMA_V3) {
      return { action: "reject", reason: "legacy_protocol_forbidden_in_production" };
    }
    if (parsed.schemaVersion === 1 && !allowLegacyV1) {
      return { action: "reject", reason: "legacy_v1_forbidden" };
    }
    if (parsed.authOk === false) {
      return { action: "reject", reason: "hmac_auth_failed" };
    }
    if (parsed.crcOk === false) {
      return { action: "reject", reason: "crc_failed" };
    }
    if (parsed.rangeOk === false) {
      return { action: "reject", reason: "out_of_range" };
    }

    return {
      action: "forward",
      payload: {
        rawHex: trimmed,
        source: "hardware",
      },
      meta: {
        deviceId: parsed.deviceId,
        bootCounter: parsed.bootCounter || 0,
        seqNo: parsed.seqNo,
        smokeRaw: parsed.smokeRaw,
        tempC: parsed.tempC,
        schemaVersion: parsed.schemaVersion,
      },
    };
  }

  // 3. Legacy Turkish text fallback ([Seq #...])
  if (trimmed.includes("[Seq #")) {
    if (strict) {
      return { action: "reject", reason: "legacy_text_forbidden_in_production" };
    }
    const seqMatch = trimmed.match(/\[Seq #(\d+)\]/);
    const smokeMatch = trimmed.match(/Telafili Duman:\s*(\d+)/);
    const tempMatch = trimmed.match(/Sıcaklık:\s*([-\d\.]+)°C/);
    const humidityMatch = trimmed.match(/Nem:\s*([\d\.]+)%/);

    if (smokeMatch && tempMatch && humidityMatch && context.lastDetectedNodeId) {
      const payload = {
        deviceId: String(context.lastDetectedNodeId),
        seqNo: seqMatch ? parseInt(seqMatch[1], 10) : 1,
        smokeRaw: parseInt(smokeMatch[1], 10),
        tempC: parseFloat(tempMatch[1]),
        humidityPct: parseFloat(humidityMatch[1]),
        batteryPct: 95,
        source: "hardware",
      };
      return {
        action: "forward",
        payload,
        meta: {
          deviceId: payload.deviceId,
          bootCounter: 0,
          seqNo: payload.seqNo,
          smokeRaw: payload.smokeRaw,
          tempC: payload.tempC,
          schemaVersion: 0,
        },
      };
    }
  }

  return { action: "ignore" };
}

function createBackendQueue({
  send,
  maxQueueSize = 500,
  retryDelayMs = 1000,
  maxRetryDelayMs = 30000,
  setTimeoutFn = setTimeout,
  clearTimeoutFn = clearTimeout,
  onDrop = () => {},
} = {}) {
  if (typeof send !== "function") throw new TypeError("send is required");
  const pending = [];
  const pendingKeys = new Set();
  const deliveredKeys = new Set();
  let retryTimer = null;
  let sending = false;
  let closed = false;

  function packetKey(payload, meta) {
    const deviceId = meta.deviceId || payload.deviceId;
    const seqNo = meta.seqNo ?? payload.seqNo;
    if (deviceId == null || seqNo == null) return null;
    return `${deviceId}:${meta.bootCounter ?? payload.bootCounter ?? 0}:${seqNo}`;
  }

  function scheduleRetry(entry) {
    if (closed || retryTimer) return;
    const delay = Math.min(retryDelayMs * (2 ** Math.min(entry.attempts - 1, 10)), maxRetryDelayMs);
    retryTimer = setTimeoutFn(() => {
      retryTimer = null;
      pump();
    }, delay);
  }

  async function pump() {
    if (closed || sending || retryTimer || pending.length === 0) return;
    sending = true;
    const entry = pending[0];
    try {
      await send(entry);
      pending.shift();
      if (entry.key) {
        pendingKeys.delete(entry.key);
        deliveredKeys.add(entry.key);
        if (deliveredKeys.size > 2048) deliveredKeys.delete(deliveredKeys.values().next().value);
      }
    } catch (error) {
      entry.attempts += 1;
      if (error?.retryable === false) {
        pending.shift();
        if (entry.key) pendingKeys.delete(entry.key);
        onDrop(entry, error);
      }
    } finally {
      sending = false;
      if (pending.length && !retryTimer && !closed) {
        if (pending[0].attempts > 0) scheduleRetry(pending[0]);
        else pump();
      }
    }
  }

  return {
    enqueue(payload, meta = {}, portName = "Unknown") {
      if (closed) return false;
      const key = packetKey(payload, meta);
      if (key && (pendingKeys.has(key) || deliveredKeys.has(key))) return false;
      if (pending.length >= maxQueueSize) {
        onDrop({ payload, meta, portName }, new Error("bridge_queue_full"));
        return false;
      }
      const entry = { payload, meta, portName, key, attempts: 0 };
      pending.push(entry);
      if (key) pendingKeys.add(key);
      pump();
      return true;
    },
    get pendingCount() { return pending.length; },
    close() {
      closed = true;
      if (retryTimer) clearTimeoutFn(retryTimer);
      retryTimer = null;
    },
  };
}

function createSerialPortSupervisor({
  createPort,
  onPort = () => {},
  onClose = () => {},
  onError = () => {},
  baseDelayMs = 1000,
  maxDelayMs = 30000,
  setTimeoutFn = setTimeout,
  clearTimeoutFn = clearTimeout,
} = {}) {
  const states = new Map();
  let stopped = false;

  function open(state) {
    if (stopped || state.port || state.timer) return;
    try {
      const port = createPort(state.path);
      state.port = port;
      port.on("open", () => {
        if (state.port !== port || stopped) return;
        state.attempt = 0;
        onPort(port, state.path);
      });
      port.on("error", (error) => {
        onError(error, state.path);
        if (state.port === port && !port.isOpen) {
          state.port = null;
          schedule(state);
        }
      });
      port.on("close", () => {
        if (state.port !== port) return;
        state.port = null;
        onClose(port, state.path);
        if (!stopped) schedule(state);
      });
      // A port can close before it ever emitted open (e.g. unplug during startup).
      if (port.isOpen) state.attempt = 0;
    } catch (error) {
      onError(error, state.path);
      schedule(state);
    }
  }

  function schedule(state) {
    if (stopped || state.timer || state.port) return;
    const delay = Math.min(baseDelayMs * (2 ** Math.min(state.attempt, 10)), maxDelayMs);
    state.attempt += 1;
    state.timer = setTimeoutFn(() => {
      state.timer = null;
      open(state);
    }, delay);
  }

  return {
    start(path) {
      if (states.has(path)) return states.get(path).port;
      const state = { path, port: null, timer: null, attempt: 0 };
      states.set(path, state);
      open(state);
      return state.port;
    },
    close() {
      stopped = true;
      for (const state of states.values()) {
        if (state.timer) clearTimeoutFn(state.timer);
        state.timer = null;
        const port = state.port;
        state.port = null;
        if (port?.isOpen && typeof port.close === "function") port.close(() => {});
      }
      states.clear();
    },
  };
}

// ── Packet deduplication is performed by the bounded forwarding queue. ──
const openSerialPorts = [];
const hubSerialPaths = new Set();
let lastHubStatusErrorAt = 0;

function isHubSerialDevice(item) {
  if (!item || !item.path) return false;
  if (process.env.HUB_PORT && item.path === process.env.HUB_PORT) return true;
  const vendor = String(item.vendorId || "").toLowerCase();
  const manufacturer = String(item.manufacturer || "").toLowerCase();
  return (
    vendor === "303a" ||
    manufacturer.includes("espressif") ||
    String(item.path).includes("ttyACM")
  );
}

function isHubSerialPath(portPath) {
  if (!portPath) return false;
  if (process.env.HUB_PORT && portPath === process.env.HUB_PORT) return true;
  return hubSerialPaths.has(portPath) || String(portPath).includes("ttyACM");
}

function postHubStatus(connected, port) {
  const ADMIN_API_KEY = process.env.ADMIN_API_KEY || "";
  if (!ADMIN_API_KEY) return;
  const postData = JSON.stringify({ connected: Boolean(connected), port: port || null });
  try {
    const req = http.request(
      {
        hostname: BACKEND_HOST,
        port: BACKEND_PORT,
        path: HUB_STATUS_PATH,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(postData),
          "x-admin-key": ADMIN_API_KEY,
        },
      },
      (res) => {
        res.resume();
        if (res.statusCode < 200 || res.statusCode >= 300) {
          const now = Date.now();
          if (now - lastHubStatusErrorAt > 30000) {
            lastHubStatusErrorAt = now;
            console.warn(`⚠️ [Hub Status] Backend returned HTTP ${res.statusCode}`);
          }
        }
      }
    );
    req.setTimeout(3000, () => req.destroy(new Error("hub_status_timeout")));
    req.on("error", (err) => {
      const now = Date.now();
      if (now - lastHubStatusErrorAt > 30000) {
        lastHubStatusErrorAt = now;
        console.warn(`⚠️ [Hub Status] Could not report to backend: ${err.message}`);
      }
    });
    req.write(postData);
    req.end();
  } catch (err) {
    console.warn(`⚠️ [Hub Status] Report error: ${err.message}`);
  }
}

function reportCurrentHubStatus() {
  const entry = openSerialPorts.find(
    (item) => isHubSerialPath(item.path) && item.port && item.port.isOpen
  );
  postHubStatus(Boolean(entry), entry ? entry.path : null);
  return Boolean(entry);
}

function sendToBackend(entry) {
  const { payload, meta, portName } = entry;
  const INGEST_API_KEY = process.env.INGEST_API_KEY;
  if (payload && payload.crcOk === false) {
    const error = new Error("crc_failed");
    error.retryable = false;
    return Promise.reject(error);
  }

  const devId = meta.deviceId || payload.deviceId;
  const boot = meta.bootCounter || payload.bootCounter || 0;
  const seq = meta.seqNo ?? payload.seqNo;
  const postData = JSON.stringify(payload);
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: BACKEND_HOST,
      port: BACKEND_PORT,
      path: INGEST_PATH,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(postData),
        "x-api-key": INGEST_API_KEY,
      },
    }, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          console.log(
            `${new Date().toISOString()} ✅ [Forwarded] Node #${devId} (${portName}): Schema=v${meta.schemaVersion || "?"}, Boot=${boot}, Seq=${seq}, Smoke=${meta.smokeRaw ?? payload.smokeRaw}, Temp=${meta.tempC ?? payload.tempC}°C`
          );
          writeBridgeLog("forwarded", {
            port: portName,
            deviceId: String(devId),
            bootCounter: boot,
            seqNo: seq,
            smokeRaw: meta.smokeRaw ?? payload.smokeRaw,
            tempC: meta.tempC ?? payload.tempC,
            schemaVersion: meta.schemaVersion || null,
          });
          resolve();
        } else {
          const error = new Error(`backend_status_${res.statusCode}: ${body.slice(0, 512)}`);
          error.retryable = res.statusCode >= 500 || res.statusCode === 429;
          writeBridgeLog("forward_error", { port: portName, deviceId: String(devId), seqNo: seq, status: res.statusCode, body: body.slice(0, 300) });
          reject(error);
        }
      });
    });
    req.setTimeout(8000, () => req.destroy(new Error("backend_request_timeout")));

    req.on("error", (err) => {
      writeBridgeLog("forward_error", { port: portName, deviceId: String(devId), seqNo: seq, error: err.message });
      reject(err);
    });
    req.write(postData);
    req.end();
  });
}

const backendQueue = createBackendQueue({
  send: sendToBackend,
  maxQueueSize: Math.max(1, Number.parseInt(process.env.BRIDGE_QUEUE_LIMIT || "500", 10) || 500),
  onDrop: (entry, error) => console.error(`❌ [Bridge Queue] Dropped packet (${entry.portName || "Unknown"}): ${error.message}`),
});

function forwardToBackend(payload, meta = {}, portName = "Unknown") {
  backendQueue.enqueue(payload, meta, portName);
}

function fetchAndSendThreshold(isMock) {
  const ADMIN_API_KEY = process.env.ADMIN_API_KEY || "";
  const req = http.request(
    {
      hostname: BACKEND_HOST,
      port: BACKEND_PORT,
      path: THRESHOLDS_PATH,
      method: "GET",
      headers: { "x-admin-key": ADMIN_API_KEY },
    },
    (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        try {
          const data = JSON.parse(body);
          const threshold = data?.data?.smokeThreshold;
          if (threshold !== undefined) {
            writeBridgeLog("threshold_config", {
              smokeThreshold: threshold,
              nodeSmokeThresholds: data?.data?.nodeSmokeThresholds || {},
            });
            broadcastThreshold(threshold, isMock, data?.data?.nodeSmokeThresholds || {});
          } else {
            console.warn("⚠️ [Threshold Sync] Could not retrieve smokeThreshold:", body);
          }
        } catch (e) {
          console.error("❌ [Threshold Sync] JSON parse error:", e.message);
        }
      });
    }
  );
  req.on("error", (err) => {
    console.warn(`⚠️ [Threshold Sync] Could not connect to backend: ${err.message}`);
  });
  req.end();
}

function broadcastThreshold(value, isMock, perNode = {}) {
  const cmdFor = (nodeId) => {
    const per = nodeId != null && perNode && perNode[nodeId] !== undefined ? perNode[nodeId] : value;
    return `THRESHOLD:${per}\n`;
  };
  if (isMock) {
    console.log(`[Threshold Sync][MOCK] Command to send to firmware: ${cmdFor(null).trim()}`);
    return;
  }
  if (openSerialPorts.length === 0) {
    console.warn("⚠️ [Threshold Sync] No open serial ports found.");
    return;
  }
  openSerialPorts.forEach(({ path: portPath, port, nodeId }) => {
    if (port && port.isOpen) {
      const cmd = cmdFor(nodeId);
      port.write(cmd, (err) => {
        if (err) {
          console.error(`❌ [Threshold Sync] (${portPath}) Write error: ${err.message}`);
          writeBridgeLog("threshold_write_error", { port: portPath, nodeId, error: err.message });
        } else {
          console.log(`🔧 [Threshold Sync] (${portPath}${nodeId ? ` Node #${nodeId}` : ""}) Sent: ${cmd.trim()}`);
          writeBridgeLog("threshold_sent", { port: portPath, nodeId: nodeId || null, command: cmd.trim() });
        }
      });
    }
  });
}

function connectSocketForThresholdSync(isMock) {
  const ADMIN_API_KEY = process.env.ADMIN_API_KEY || "";
  try {
    if (!ADMIN_API_KEY) {
      console.warn("⚠️ [Threshold Sync] ADMIN_API_KEY is not set; live threshold sync disabled.");
      setTimeout(() => fetchAndSendThreshold(isMock), 2000);
      return;
    }

    const { io: ioClient } = require("socket.io-client");
    const backendUrl = `http://${BACKEND_HOST}:${BACKEND_PORT}`;
    const socket = ioClient(backendUrl, {
      reconnection: true,
      reconnectionDelay: 3000,
      auth: { key: ADMIN_API_KEY },
    });

    socket.on("connect", () => {
      console.log(`🔗 [Socket] Connected to backend (${backendUrl}) — listening for config:updated.`);
      fetchAndSendThreshold(isMock);
    });

    socket.on("config:updated", (newConfig) => {
      const threshold = newConfig?.smokeThreshold;
      if (threshold !== undefined) {
        broadcastThreshold(threshold, isMock, newConfig?.nodeSmokeThresholds || {});
      }
    });
  } catch (e) {
    console.warn("⚠️ [Threshold Sync] Socket error:", e.message);
  }
}

if (require.main === module) {
  if (!process.env.INGEST_API_KEY) {
    console.error("INGEST_API_KEY is not set; check your environment configuration.");
    process.exit(1);
  }

  validateNodeKeysForStartup();

  const rawPortArg = process.argv.find((arg) => arg.startsWith("--port=") || arg.startsWith("--ports="))?.split("=")[1];
  const baudRate = parseInt(process.argv.find((arg) => arg.startsWith("--baud="))?.split("=")[1] || "115200", 10);
  const isMock = process.argv.includes("--mock");

  if (isMock) {
    if (isStrictMode()) {
      console.error("❌ --mock mode is forbidden in production / strict mode.");
      process.exit(1);
    }

    console.log("🛰️ ASSET 2.1 PC Bridge Service — MOCK (Schema v3)");
    postHubStatus(false, null);
    connectSocketForThresholdSync(true);

    // Saha kurulumu: tam olarak 2 düğüm + 1 hub. Mock akışı da 2 düğüm yayınlar.
    const mockSeq = { 1: 0, 2: 0 };
    setInterval(() => {
      for (let id = 1; id <= 2; id++) {
        mockSeq[id]++;
        const tempC = parseFloat((24.0 + Math.random()).toFixed(1));
        const humidityPct = Math.round(50 + Math.random() * 5);
        const smokeRaw = Math.round(250 + Math.random() * 50);
        const buf = encodeAssetPacketV3({
          deviceId: id,
          tempC,
          humidityPct,
          smokeRaw,
          bootCounter: 1,
          seqNo: mockSeq[id],
          batteryPct: 95,
        });
        forwardToBackend(
          { rawHex: buf.toString("hex"), source: "mock" },
          { deviceId: String(id), bootCounter: 1, seqNo: mockSeq[id], smokeRaw, tempC, schemaVersion: 3 },
          "MOCK"
        );
      }
    }, 5000);
  } else {
    (async () => {
      try {
        const { SerialPort } = require("serialport");
        const { ReadlineParser } = require("@serialport/parser-readline");

        let portPaths = [];
        let autoDetect = false;
        const listCandidates = async () => {
          const availablePorts = await SerialPort.list();
          hubSerialPaths.clear();
          for (const p of availablePorts) {
            if (isHubSerialDevice(p)) hubSerialPaths.add(p.path);
          }
          return availablePorts
            .filter(
              (p) =>
                p.path.includes("ttyUSB") ||
                p.path.includes("ttyACM") ||
                (p.vendorId && p.vendorId.toLowerCase() === "10c4") ||
                isHubSerialDevice(p)
            )
            .map((p) => p.path);
        };

        if (rawPortArg) {
          portPaths = rawPortArg.split(",").map((p) => p.trim()).filter(Boolean);
        } else {
          autoDetect = true;
          portPaths = await listCandidates();
          if (portPaths.length === 0) portPaths = ["/dev/ttyUSB0"];
        }

        console.log(`🛰️ ASSET 2.1 Bridge listening on: ${portPaths.join(", ")} (@ ${baudRate} baud)`);
        writeBridgeLog("bridge_start", { ports: portPaths, baudRate, logDir: LOG_DIR });
        reportCurrentHubStatus();
        const hubHeartbeatMs = Math.max(2000, Number.parseInt(process.env.HUB_HEARTBEAT_MS || "5000", 10) || 5000);
        setInterval(reportCurrentHubStatus, hubHeartbeatMs).unref();
        connectSocketForThresholdSync(false);

        const serialSupervisor = createSerialPortSupervisor({
          createPort: (portPath) => new SerialPort({ path: portPath, baudRate }),
          onPort: (port, portPath) => {
            console.log(`✅ Serial port opened: ${portPath}`);
            writeBridgeLog("port_open", { port: portPath });
            port.set({ dtr: true, rts: true }, (err) => {
              if (err) console.warn(`⚠️ (${portPath}) DTR/RTS warning: ${err.message}`);
            });
            const portEntry = { path: portPath, port, nodeId: null };
            // A port that errors without a close event must not accumulate entries.
            const staleIdx = openSerialPorts.findIndex((entry) => entry.path === portPath);
            if (staleIdx !== -1) openSerialPorts.splice(staleIdx, 1);
            openSerialPorts.push(portEntry);
            reportCurrentHubStatus();
            if (global.thresholdSyncTimeout) clearTimeout(global.thresholdSyncTimeout);
            global.thresholdSyncTimeout = setTimeout(() => fetchAndSendThreshold(false), 800);

            const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));
            let lastDetectedNodeId = null;
            parser.on("data", (line) => {
              const rawLine = String(line).replace(/[\r\n]+$/g, "");
              if (rawLine.trim()) writeBridgeLog("serial_line", { port: portPath, line: rawLine });
              const initMatch = String(line).match(/Node\s*#(\d+)/i);
              if (initMatch) { lastDetectedNodeId = initMatch[1]; portEntry.nodeId = initMatch[1]; }

              const result = parseSerialLine(line, { lastDetectedNodeId });
              if (result.action === "ack") {
                console.log(`📟 [Firmware][${portPath}]: ${result.message}`);
                writeBridgeLog("firmware_ack", { port: portPath, message: result.message });
              } else if (result.action === "reject") {
                console.warn(`🚫 [Rejected][${portPath}]: ${result.reason}`);
                writeBridgeLog("rejected", { port: portPath, reason: result.reason });
              } else if (result.action === "forward") {
                const wasUnknown = !portEntry.nodeId;
                if (result.meta?.deviceId) { lastDetectedNodeId = String(result.meta.deviceId); portEntry.nodeId = lastDetectedNodeId; }
                // First packet identifies the node on this port: re-sync so the
                // per-node threshold (not the shared one) reaches the firmware.
                if (wasUnknown && portEntry.nodeId) setTimeout(() => fetchAndSendThreshold(false), 200);
                forwardToBackend(result.payload, result.meta, portPath);
              }
            });
          },
          onClose: (port, portPath) => {
            console.warn(`🔌 Serial port closed: ${portPath}; reconnect scheduled.`);
            writeBridgeLog("port_close", { port: portPath });
            const index = openSerialPorts.findIndex((entry) => entry.port === port);
            if (index !== -1) openSerialPorts.splice(index, 1);
            reportCurrentHubStatus();
          },
          onError: (error, portPath) => {
            console.error(`❌ Serial port error (${portPath}): ${error.message}`);
            writeBridgeLog("port_error", { port: portPath, error: error.message });
          },
        });
        portPaths.forEach((portPath) => serialSupervisor.start(portPath));

        // Hot-plug: a node or the hub can be plugged in after the service started.
        // Re-scan periodically and attach newly appeared candidates (existing ports are
        // ignored by the supervisor, and duplicate packets are deduplicated by the queue).
        if (autoDetect) {
          const rescanMs = Math.max(5000, Number.parseInt(process.env.BRIDGE_RESCAN_MS || "15000", 10) || 15000);
          setInterval(async () => {
            try {
              const found = await listCandidates();
              for (const portPath of found) {
                if (!openSerialPorts.some((entry) => entry.path === portPath)) {
                  console.log(`🔎 [Hot-plug] New serial candidate: ${portPath}`);
                  writeBridgeLog("hot_plug", { port: portPath });
                  serialSupervisor.start(portPath);
                }
              }
            } catch (error) {
              console.warn(`⚠️ [Hot-plug] Serial rescan failed: ${error.message}`);
            }
          }, rescanMs).unref();
        }
      } catch (e) {
        console.warn(`⚠️ Could not start serial port: ${e.message}`);
      }
    })();
  }
}

module.exports = {
  parseAssetPacket,
  parseSerialLine,
  isStrictMode,
  createBackendQueue,
  createSerialPortSupervisor,
};
