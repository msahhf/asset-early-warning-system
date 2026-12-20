const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");

const hubStatus = require("../src/services/hubStatus");

function fakeIo(events) {
  return {
    to(room) {
      return {
        emit(event, payload) {
          events.push({ room, event, payload });
        },
      };
    },
  };
}

describe("Hub/bridge link status", () => {
  let savedTimeout;
  beforeEach(() => {
    savedTimeout = process.env.HUB_STATUS_TIMEOUT_MS;
    hubStatus.setHubStatus({ connected: false, port: null });
  });
  afterEach(() => {
    if (savedTimeout === undefined) delete process.env.HUB_STATUS_TIMEOUT_MS;
    else process.env.HUB_STATUS_TIMEOUT_MS = savedTimeout;
  });

  it("broadcasts only real transitions and keeps the reported port", () => {
    const events = [];
    const io = fakeIo(events);

    const up = hubStatus.setHubStatus({ connected: true, port: "/dev/ttyACM0" }, io);
    assert.equal(up.connected, true);
    assert.equal(up.port, "/dev/ttyACM0");
    assert.equal(events.length, 1);
    assert.equal(events[0].event, "hub:status");
    assert.equal(events[0].payload.connected, true);

    // Heartbeat with the same state must not spam the dashboard.
    hubStatus.setHubStatus({ connected: true, port: "/dev/ttyACM0" }, io);
    assert.equal(events.length, 1);

    hubStatus.setHubStatus({ connected: false, port: null }, io);
    assert.equal(events.length, 2);
    assert.equal(events[1].payload.connected, false);
  });

  it("expires a stale connection when heartbeats stop", async () => {
    process.env.HUB_STATUS_TIMEOUT_MS = "30";
    const events = [];
    const io = fakeIo(events);

    hubStatus.setHubStatus({ connected: true, port: "/dev/ttyACM0" }, io);
    assert.equal(hubStatus.getHubStatus().connected, true);

    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(hubStatus.getHubStatus().connected, false);

    const changed = hubStatus.checkStale(io);
    assert.equal(changed, true);
    assert.equal(events[events.length - 1].payload.connected, false);
    // Second check must not broadcast again.
    assert.equal(hubStatus.checkStale(io), false);
  });
});
