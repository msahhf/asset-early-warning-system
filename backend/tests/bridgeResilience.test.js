const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { createBackendQueue, createSerialPortSupervisor } = require("../bridge/bridge");

describe("Bridge recovery helpers", () => {
  it("retries backend failures without growing beyond the configured queue limit", async () => {
    const scheduled = [];
    const sent = [];
    let fail = true;
    const queue = createBackendQueue({
      maxQueueSize: 2,
      send: async (entry) => {
        sent.push(entry.payload.seqNo);
        if (fail) throw new Error("backend unavailable");
      },
      setTimeoutFn: (callback) => { scheduled.push(callback); return scheduled.length; },
      clearTimeoutFn: () => {},
    });

    queue.enqueue({ seqNo: 1 }, { deviceId: "1", seqNo: 1 });
    await new Promise((resolve) => setImmediate(resolve));
    queue.enqueue({ seqNo: 2 }, { deviceId: "1", seqNo: 2 });
    queue.enqueue({ seqNo: 3 }, { deviceId: "1", seqNo: 3 });
    assert.equal(queue.pendingCount, 2);

    fail = false;
    scheduled.shift()();
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));

    assert.deepEqual(sent, [1, 1, 2]);
    assert.equal(queue.pendingCount, 0);
    queue.close();
  });

  it("reopens a failed serial port once, using backoff", () => {
    const scheduled = [];
    const ports = [];
    const supervisor = createSerialPortSupervisor({
      createPort: (path) => {
        const port = new EventEmitter();
        port.path = path;
        ports.push(port);
        return port;
      },
      setTimeoutFn: (callback, delay) => { scheduled.push({ callback, delay }); return scheduled.length; },
      clearTimeoutFn: () => {},
      onPort: () => {},
      onClose: () => {},
    });

    supervisor.start("/dev/test");
    ports[0].emit("close");
    ports[0].emit("close");
    assert.equal(scheduled.length, 1);
    assert.ok(scheduled[0].delay > 0);

    scheduled[0].callback();
    assert.equal(ports.length, 2);
    supervisor.close();
  });

  it("does not retry permanent backend responses", async () => {
    const scheduled = [];
    let dropped = 0;
    const queue = createBackendQueue({
      send: async () => {
        const error = new Error("backend rejected packet");
        error.retryable = false;
        throw error;
      },
      setTimeoutFn: (callback) => { scheduled.push(callback); return scheduled.length; },
      clearTimeoutFn: () => {},
      onDrop: () => { dropped += 1; },
    });

    queue.enqueue({ seqNo: 1 }, { deviceId: "1", seqNo: 1 });
    await new Promise((resolve) => setImmediate(resolve));

    assert.equal(queue.pendingCount, 0);
    assert.equal(dropped, 1);
    assert.equal(scheduled.length, 0);
    queue.close();
  });
});
