const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { parseSerialLine } = require("../bridge/bridge");
const { encodeAssetPacketV3, encodeAssetPacketV2, calculateCrc8 } = require("../src/utils/packetCodec");

describe("Bridge serial line parser & production protocol enforcement", () => {
  it("accepts authentic Schema v3 rawHex and JSON+rawHex in strict/production mode", () => {
    const pkt = encodeAssetPacketV3({
      deviceId: 1,
      tempC: 25.0,
      humidityPct: 45,
      smokeRaw: 1200,
      bootCounter: 2,
      seqNo: 11,
    });
    const hex = pkt.toString("hex");

    const rawRes = parseSerialLine(hex, { strict: true });
    assert.equal(rawRes.action, "forward");
    assert.equal(rawRes.payload.rawHex, hex);
    assert.equal(rawRes.meta.bootCounter, 2);
    assert.equal(rawRes.meta.seqNo, 11);

    const jsonLine = JSON.stringify({
      schemaVersion: 3,
      deviceId: 1,
      tempC: 25.0,
      humidityPct: 45,
      smokeRaw: 1200,
      bootCounter: 2,
      seqNo: 11,
      rssi: -60,
      authOk: true,
      rawHex: hex,
    });
    const jsonRes = parseSerialLine(jsonLine, { strict: true });
    assert.equal(jsonRes.action, "forward");
    assert.equal(jsonRes.payload.rawHex, hex);
    assert.equal(jsonRes.payload.rssi, -60);
  });

  it("rejects v1 hex, v2 hex, unsigned JSON, and legacy text in strict/production mode", () => {
    const v1 = Buffer.alloc(13);
    v1.writeUInt8(0x01, 0);
    v1.writeUInt8(1, 1);
    v1.writeUInt8(calculateCrc8(v1.subarray(0, 12)), 12);
    assert.equal(parseSerialLine(v1.toString("hex"), { strict: true }).action, "reject");

    const v2 = encodeAssetPacketV2({ deviceId: 1, sessionId: 5, seqNo: 1 });
    assert.equal(parseSerialLine(v2.toString("hex"), { strict: true }).action, "reject");

    assert.equal(
      parseSerialLine('{"deviceId":1,"tempC":25.0,"smokeRaw":1200,"seqNo":1}', { strict: true }).action,
      "reject"
    );

    assert.equal(
      parseSerialLine("[Seq #1] A0 Ham: 500 | Telafili Duman: 1000 | Sıcaklık: 25.0°C | Nem: 45%", {
        strict: true,
        lastDetectedNodeId: "1",
      }).action,
      "reject"
    );
  });

  it("rejects forged/tampered v3 HMAC in both dev and strict modes", () => {
    const pkt = encodeAssetPacketV3({ deviceId: 1, smokeRaw: 1200, bootCounter: 1, seqNo: 1 });
    pkt[20] ^= 0xff;
    const hex = pkt.toString("hex");
    assert.equal(parseSerialLine(hex, { strict: false }).action, "reject");
    assert.equal(parseSerialLine(hex, { strict: true }).action, "reject");
  });
});

