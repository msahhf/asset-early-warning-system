const crypto = require("crypto");
const { getNodeKey } = require("../config/nodeKeys");

/**
 * Shared AssetPacket binary codec:
 *  - v1 (13 bytes, schema_version=0x01): legacy CRC-8 (unauthenticated)
 *  - v2 (20 bytes, schema_version=0x02): legacy 32-bit HMAC-SHA256 + 32-bit random sessionId
 *  - v3 (24 bytes, schema_version=0x03): 80-bit HMAC-SHA256 + persistent 32-bit bootCounter + 24-bit seqNo
 *
 * BLE Legacy Advertising limit:
 *  31 bytes total = 3B Flags (optional) + 2B AD Header + 2B Company ID (0xFFFF) + 24B AssetPacketV3
 */
const INVALID_TEMP_X10 = 0x7fff;
const INVALID_HUM_PCT = 0xff;
const BLE_SCHEMA_V1 = 0x01;
const BLE_SCHEMA_V2 = 0x02;
const BLE_SCHEMA_V3 = 0x03;
const BLE_AUTH_TAG_BYTES_V3 = 10; // 80-bit MAC
const MAX_SEQ_24BIT = 0xffffff;
const BLE_LEGACY_MAX_ADV_BYTES = 31;

function calculateCrc8(buffer) {
  let crc = 0x00;
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i];
    for (let j = 0; j < 8; j++) {
      if (crc & 0x80) {
        crc = ((crc << 1) ^ 0x07) & 0xff;
      } else {
        crc = (crc << 1) & 0xff;
      }
    }
  }
  return crc;
}

function computeAuthTag(payload, psk, tagBytes = BLE_AUTH_TAG_BYTES_V3) {
  const digest = crypto.createHmac("sha256", psk).update(payload).digest();
  return digest.subarray(0, tagBytes);
}

function encodeAssetPacketV3({
  deviceId = 1,
  tempC = 24.0,
  humidityPct = 50,
  smokeRaw = 1000,
  bootCounter = 1,
  seqNo = 1,
  batteryPct = 95,
  psk = getNodeKey(deviceId),
} = {}) {
  if (!psk) throw new Error(`No PSK configured for deviceId=${deviceId}`);
  const buf = Buffer.alloc(24);
  buf.writeUInt8(BLE_SCHEMA_V3, 0);
  buf.writeUInt8(Number(deviceId), 1);
  buf.writeInt16LE(tempC === null ? INVALID_TEMP_X10 : Math.round(tempC * 10), 2);
  buf.writeUInt8(humidityPct === null ? INVALID_HUM_PCT : Math.round(humidityPct), 4);

  const clampedSmoke = Math.max(0, Math.min(4095, Math.round(smokeRaw)));
  const batNibble = Math.max(0, Math.min(15, Math.floor((Math.max(0, Math.min(100, batteryPct)) * 15 + 50) / 100)));
  const smokeAndBat = (clampedSmoke & 0x0fff) | ((batNibble & 0x0f) << 12);
  buf.writeUInt16LE(smokeAndBat, 5);

  buf.writeUInt32LE(bootCounter >>> 0, 7);
  const seq24 = seqNo >>> 0;
  buf.writeUInt8(seq24 & 0xff, 11);
  buf.writeUInt8((seq24 >> 8) & 0xff, 12);
  buf.writeUInt8((seq24 >> 16) & 0xff, 13);

  const tag = computeAuthTag(buf.subarray(0, 14), psk, BLE_AUTH_TAG_BYTES_V3);
  tag.copy(buf, 14);
  return buf;
}

function encodeAssetPacketV2({
  deviceId = 1,
  tempC = 24.0,
  humidityPct = 50,
  smokeRaw = 1000,
  sessionId = 1,
  seqNo = 1,
  batteryPct = 95,
  psk = getNodeKey(deviceId),
} = {}) {
  if (!psk) throw new Error(`No PSK configured for deviceId=${deviceId}`);
  const buf = Buffer.alloc(20);
  buf.writeUInt8(BLE_SCHEMA_V2, 0);
  buf.writeUInt8(Number(deviceId), 1);
  buf.writeInt16LE(tempC === null ? INVALID_TEMP_X10 : Math.round(tempC * 10), 2);
  buf.writeUInt8(humidityPct === null ? INVALID_HUM_PCT : Math.round(humidityPct), 4);
  buf.writeUInt16LE(smokeRaw, 5);
  buf.writeUInt32LE(sessionId >>> 0, 7);
  buf.writeUInt32LE(seqNo >>> 0, 11);
  buf.writeUInt8(batteryPct, 15);
  const tag = computeAuthTag(buf.subarray(0, 16), psk, 4);
  tag.copy(buf, 16);
  return buf;
}

/**
 * Builds the exact BLE AD Manufacturer Specific Data frame (Flags + AD Header + Company ID 0xFFFF + Packet)
 * to verify compliance with the 31-byte BLE Legacy Advertising limit.
 */
function buildBleAdvFrame(packetBuf, { includeFlags = true } = {}) {
  const mfgData = Buffer.concat([Buffer.from([0xff, 0xff]), packetBuf]);
  const adElement = Buffer.concat([Buffer.from([mfgData.length + 1, 0xff]), mfgData]);
  if (!includeFlags) return adElement;
  const flagsElement = Buffer.from([0x02, 0x01, 0x06]);
  return Buffer.concat([flagsElement, adElement]);
}

function validateRanges({ deviceId, tempCx10, rawHum, smokeRaw, batteryPct }) {
  if (deviceId < 1 || deviceId > 250) return false;
  const tempOk = tempCx10 === INVALID_TEMP_X10 || (tempCx10 >= -500 && tempCx10 <= 1500);
  const humOk = rawHum === INVALID_HUM_PCT || rawHum <= 100;
  if (!tempOk || !humOk || smokeRaw > 4095 || batteryPct > 100) return false;
  return true;
}

function parseAssetPacketBuffer(buf, options = {}) {
  if (!Buffer.isBuffer(buf) || buf.length < 13) {
    throw new Error(`Invalid packet length: ${buf ? buf.length : 0} bytes (at least 13 bytes expected)`);
  }

  const schemaVersion = buf.readUInt8(0);

  if (schemaVersion === BLE_SCHEMA_V3) {
    if (buf.length !== 24) {
      throw new Error(`Invalid v3 packet length: ${buf.length} bytes (exactly 24 bytes expected)`);
    }
    const deviceId = buf.readUInt8(1);
    const tempCx10 = buf.readInt16LE(2);
    const rawHum = buf.readUInt8(4);
    const smokeAndBat = buf.readUInt16LE(5);
    const smokeRaw = smokeAndBat & 0x0fff;
    const batNibble = (smokeAndBat >> 12) & 0x0f;
    const batteryPct = Math.round((batNibble * 100) / 15);
    const bootCounter = buf.readUInt32LE(7);
    const seqNo = buf.readUInt8(11) | (buf.readUInt8(12) << 8) | (buf.readUInt8(13) << 16);
    const receivedTag = buf.subarray(14, 24);

    const psk = options.psk || getNodeKey(deviceId);
    let authOk = false;
    if (psk) {
      const expectedTag = computeAuthTag(buf.subarray(0, 14), psk, BLE_AUTH_TAG_BYTES_V3);
      authOk = crypto.timingSafeEqual(receivedTag, expectedTag);
    }

    const rangeOk =
      bootCounter > 0 &&
      seqNo > 0 &&
      seqNo <= MAX_SEQ_24BIT &&
      validateRanges({ deviceId, tempCx10, rawHum, smokeRaw, batteryPct });

    const tempValid = tempCx10 !== INVALID_TEMP_X10;
    const humValid = rawHum !== INVALID_HUM_PCT;

    return {
      schemaVersion,
      deviceId: String(deviceId),
      tempC: tempValid ? parseFloat((tempCx10 / 10.0).toFixed(1)) : null,
      tempValid,
      humidityPct: humValid ? rawHum : null,
      humValid,
      smokeRaw,
      bootCounter,
      seqNo,
      batteryPct,
      authenticated: true,
      authOk,
      rangeOk,
    };
  }

  if (schemaVersion === BLE_SCHEMA_V2) {
    if (buf.length !== 20) {
      throw new Error(`Invalid v2 packet length: ${buf.length} bytes (exactly 20 bytes expected)`);
    }
    const deviceId = buf.readUInt8(1);
    const tempCx10 = buf.readInt16LE(2);
    const rawHum = buf.readUInt8(4);
    const smokeRaw = buf.readUInt16LE(5);
    const sessionId = buf.readUInt32LE(7);
    const seqNo = buf.readUInt32LE(11);
    const batteryPct = buf.readUInt8(15);
    const receivedTag = buf.subarray(16, 20);

    const psk = options.psk || getNodeKey(deviceId);
    let authOk = false;
    if (psk) {
      const expectedTag = computeAuthTag(buf.subarray(0, 16), psk, 4);
      authOk = crypto.timingSafeEqual(receivedTag, expectedTag);
    }

    const rangeOk =
      sessionId > 0 &&
      seqNo > 0 &&
      validateRanges({ deviceId, tempCx10, rawHum, smokeRaw, batteryPct });

    const tempValid = tempCx10 !== INVALID_TEMP_X10;
    const humValid = rawHum !== INVALID_HUM_PCT;

    return {
      schemaVersion,
      deviceId: String(deviceId),
      tempC: tempValid ? parseFloat((tempCx10 / 10.0).toFixed(1)) : null,
      tempValid,
      humidityPct: humValid ? rawHum : null,
      humValid,
      smokeRaw,
      sessionId,
      seqNo,
      batteryPct,
      authenticated: true,
      authOk,
      rangeOk,
    };
  }

  if (schemaVersion === BLE_SCHEMA_V1) {
    if (buf.length !== 13) {
      throw new Error(`Invalid v1 packet length: ${buf.length} bytes (exactly 13 bytes expected)`);
    }
    const payloadBuf = buf.subarray(0, 12);
    const receivedCrc = buf[12];
    const computedCrc = calculateCrc8(payloadBuf);

    const deviceId = buf.readUInt8(1);
    const tempCx10 = buf.readInt16LE(2);
    const rawHum = buf.readUInt8(4);
    const smokeRaw = buf.readUInt16LE(5);
    const seqNo = buf.readUInt32LE(7);
    const batteryPct = buf.readUInt8(11);

    const tempValid = tempCx10 !== INVALID_TEMP_X10;
    const humValid = rawHum !== INVALID_HUM_PCT;
    const rangeOk = validateRanges({ deviceId, tempCx10, rawHum, smokeRaw, batteryPct });

    return {
      schemaVersion,
      deviceId: String(deviceId),
      tempC: tempValid ? parseFloat((tempCx10 / 10.0).toFixed(1)) : null,
      tempValid,
      humidityPct: humValid ? rawHum : null,
      humValid,
      smokeRaw,
      sessionId: null,
      seqNo,
      batteryPct,
      authenticated: false,
      crcOk: receivedCrc === computedCrc,
      receivedCrc,
      computedCrc,
      rangeOk,
    };
  }

  throw new Error(`Unsupported schema_version: 0x${schemaVersion.toString(16)}`);
}

function parseAssetPacketHex(hexString, options = {}) {
  const cleanHex = String(hexString || "").replace(/\s+/g, "");
  const buf = Buffer.from(cleanHex, "hex");
  return parseAssetPacketBuffer(buf, options);
}

module.exports = {
  BLE_SCHEMA_V1,
  BLE_SCHEMA_V2,
  BLE_SCHEMA_V3,
  BLE_AUTH_TAG_BYTES_V3,
  BLE_LEGACY_MAX_ADV_BYTES,
  MAX_SEQ_24BIT,
  INVALID_TEMP_X10,
  INVALID_HUM_PCT,
  calculateCrc8,
  computeAuthTag,
  encodeAssetPacketV2,
  encodeAssetPacketV3,
  buildBleAdvFrame,
  parseAssetPacketBuffer,
  parseAssetPacketHex,
};
