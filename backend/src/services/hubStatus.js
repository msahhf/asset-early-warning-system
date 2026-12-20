const { emitAdmin } = require("../socket/broadcast");

/**
 * In-memory Hub/bridge link status.
 *
 * The PC bridge reports whether the USB Hub serial port is open. The backend
 * stores the last report and expires it when heartbeats stop, so the dashboard
 * never shows "connected" based only on the browser <-> server socket.
 */
const DEFAULT_TIMEOUT_MS = 12000;

function timeoutMs() {
  return Number(process.env.HUB_STATUS_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;
}

let state = {
  connected: false,
  port: null,
  lastHeartbeat: null,
  updatedAt: null,
};

function snapshot() {
  let connected = state.connected;
  const last = state.lastHeartbeat ? Date.parse(state.lastHeartbeat) : 0;
  if (connected && (!last || Date.now() - last > timeoutMs())) {
    connected = false;
  }
  return {
    connected,
    port: state.port,
    lastHeartbeat: state.lastHeartbeat,
    updatedAt: state.updatedAt,
  };
}

function broadcast(io) {
  emitAdmin(io, "hub:status", snapshot());
}

function setHubStatus(update = {}, io) {
  const before = snapshot();
  const now = new Date().toISOString();

  if (typeof update.connected === "boolean") state.connected = update.connected;
  if ("port" in update) state.port = update.port || null;
  state.lastHeartbeat = now;
  state.updatedAt = now;

  const after = snapshot();
  if (io && (before.connected !== after.connected || before.port !== after.port)) {
    broadcast(io);
  }
  return after;
}

function checkStale(io) {
  const after = snapshot();
  if (state.connected && !after.connected) {
    state.connected = false;
    state.updatedAt = new Date().toISOString();
    broadcast(io);
    return true;
  }
  return false;
}

module.exports = {
  setHubStatus,
  getHubStatus: snapshot,
  checkStale,
};
