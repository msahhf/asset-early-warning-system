const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const {
  BLE_SCHEMA_V1,
  BLE_SCHEMA_V2,
  BLE_SCHEMA_V3,
  BLE_AUTH_TAG_BYTES_V3,
  BLE_LEGACY_MAX_ADV_BYTES,
  calculateCrc8,
  encodeAssetPacketV2,
  encodeAssetPacketV3,
  buildBleAdvFrame,
  parseAssetPacketBuffer,
  parseAssetPacketHex,
} = require("../src/utils/packetCodec");

function buildV1Buffer({
  schemaVersion = BLE_SCHEMA_V1,
  deviceId = 1,
  tempCx10 = 255,
  humidityPct = 48,
  smokeRaw = 1100,
  seqNo = 42,
  batteryPct = 95,
} = {}) {
  const buf = Buffer.alloc(13);
  buf.writeUInt8(schemaVersion, 0);
  buf.writeUInt8(deviceId, 1);
  buf.writeInt16LE(tempCx10, 2);
  buf.writeUInt8(humidityPct, 4);
  buf.writeUInt16LE(smokeRaw, 5);
  buf.writeUInt32LE(seqNo, 7);
  buf.writeUInt8(batteryPct, 11);
  buf.writeUInt8(calculateCrc8(buf.subarray(0, 12)), 12);
  return buf;
}

describe("packetCodec (BLE v3 80-bit HMAC + 31-byte limit + cross-impl vector)", () => {
  it("enforces exact 24-byte v3 packet and fits within 31-byte BLE Legacy Advertising limit", () => {
    const pkt = encodeAssetPacketV3({
      deviceId: 1,
      tempC: 25.4,
      humidityPct: 45,
      smokeRaw: 1200,
      bootCounter: 7,
      seqNo: 42,
      batteryPct: 95,
    });
    assert.equal(pkt.length, 24);

    const advWithFlags = buildBleAdvFrame(pkt, { includeFlags: true });
    const advRaw = buildBleAdvFrame(pkt, { includeFlags: false });
    assert.equal(advRaw.length, 28);
    assert.equal(advWithFlags.length, 31);
    assert.ok(advWithFlags.length <= BLE_LEGACY_MAX_ADV_BYTES);
  });

  it("matches exact RFC 2104 / C mbedTLS-compatible OpenSSL HMAC-SHA256 80-bit vector byte-for-byte", () => {
    const psk = "a7f3c91e4b2d8056f1a2c3d4e5f60718";
    const pkt = encodeAssetPacketV3({
      deviceId: 1,
      tempC: 25.4,
      humidityPct: 45,
      smokeRaw: 1200,
      bootCounter: 3,
      seqNo: 99,
      batteryPct: 93,
      psk,
    });

    // Independently compute HMAC-SHA256 over the exact 14-byte header using system OpenSSL CLI
    const payload14 = pkt.subarray(0, 14);
    const opensslOut = execFileSync(
      "openssl",
      ["dgst", "-sha256", "-mac", "HMAC", "-macopt", `key:${psk}`, "-binary"],
      { input: payload14 }
    );
    const expected80BitTag = opensslOut.subarray(0, BLE_AUTH_TAG_BYTES_V3);
    assert.deepEqual(pkt.subarray(14, 24), expected80BitTag);

    // Verify exact layout offsets match C struct __attribute__((packed)) AssetPacketV3
    assert.equal(pkt.readUInt8(0), 0x03);
    assert.equal(pkt.readUInt8(1), 1);
    assert.equal(pkt.readInt16LE(2), 254);
    assert.equal(pkt.readUInt8(4), 45);
    assert.equal(pkt.readUInt16LE(5) & 0x0fff, 1200);
    assert.equal(pkt.readUInt32LE(7), 3);
    assert.equal(pkt.readUInt8(11) | (pkt.readUInt8(12) << 8) | (pkt.readUInt8(13) << 16), 99);
  });

  it("rejects wrong-key spoofing and 1-bit tampered payload or 80-bit HMAC tag", () => {
    const forged = encodeAssetPacketV3({
      deviceId: 1,
      smokeRaw: 3500,
      bootCounter: 1,
      seqNo: 0xffffff,
      psk: "wrong-attacker-key-0000000000000",
    });
    assert.equal(parseAssetPacketBuffer(forged).authOk, false);

    const valid = encodeAssetPacketV3({ deviceId: 2, tempC: -5.5, humidityPct: 60, smokeRaw: 1850, bootCounter: 2, seqNo: 10 });
    const tamperedPayload = Buffer.from(valid);
    tamperedPayload[5] ^= 0x01;
    assert.equal(parseAssetPacketBuffer(tamperedPayload).authOk, false);

    const tamperedTag = Buffer.from(valid);
    tamperedTag[23] ^= 0x80; // flip last bit of 80-bit tag
    assert.equal(parseAssetPacketBuffer(tamperedTag).authOk, false);
  });

  it("decodes negative temps and DHT invalid sentinels (0x7FFF / 0xFF) in v3", () => {
    const neg = parseAssetPacketBuffer(encodeAssetPacketV3({ deviceId: 2, tempC: -5.5, humidityPct: 60, bootCounter: 1, seqNo: 1 }));
    assert.equal(neg.authOk, true);
    assert.equal(neg.tempC, -5.5);

    const noDht = parseAssetPacketBuffer(encodeAssetPacketV3({ deviceId: 1, tempC: null, humidityPct: null, smokeRaw: 1700, bootCounter: 4, seqNo: 5 }));
    assert.equal(noDht.authOk, true);
    assert.equal(noDht.rangeOk, true);
    assert.equal(noDht.tempC, null);
    assert.equal(noDht.tempValid, false);
    assert.equal(noDht.humidityPct, null);
    assert.equal(noDht.humValid, false);
  });

  it("rejects out-of-range fields and wrong packet lengths for v3/v2/v1", () => {
    const badBoot = encodeAssetPacketV3({ deviceId: 1, bootCounter: 0, seqNo: 1 });
    assert.equal(parseAssetPacketBuffer(badBoot).rangeOk, false);

    assert.throws(() => parseAssetPacketBuffer(Buffer.alloc(12)), /Invalid packet length/);
    const v3TooLong = Buffer.concat([encodeAssetPacketV3({ deviceId: 1 }), Buffer.from([0x00])]);
    assert.throws(() => parseAssetPacketBuffer(v3TooLong), /Invalid v3 packet length/);

    const v2 = encodeAssetPacketV2({ deviceId: 1, sessionId: 1, seqNo: 1 });
    assert.equal(parseAssetPacketBuffer(v2).schemaVersion, BLE_SCHEMA_V2);

    const v1 = buildV1Buffer({ tempCx10: 0, humidityPct: 0, smokeRaw: 0, seqNo: 0, batteryPct: 0 });
    const p1 = parseAssetPacketHex(v1.toString("hex"));
    assert.equal(p1.schemaVersion, BLE_SCHEMA_V1);
    assert.equal(p1.authenticated, false);
    assert.equal(p1.crcOk, true);
  });
});
