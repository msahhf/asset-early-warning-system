const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { estimateDistanceM, destinationPoint, isValidLatLng } = require("../src/utils/geo");

describe("geo helpers (RSSI distance + bearing placement)", () => {
  it("estimates distance with the log-distance path loss model", () => {
    // At the reference RSSI the distance is ~1 m.
    assert.equal(estimateDistanceM(-59, -59, 2.0), 1);
    // Weaker signal -> farther away; stronger -> closer.
    const near = estimateDistanceM(-50, -59, 2.0);
    const far = estimateDistanceM(-80, -59, 2.0);
    assert.ok(near < 1, `expected < 1 m, got ${near}`);
    assert.ok(far > 1, `expected > 1 m, got ${far}`);
    assert.ok(far > near);
    // Bad input -> null, and the result is capped at 1 km.
    assert.equal(estimateDistanceM(undefined, -59, 2.0), null);
    assert.equal(estimateDistanceM(-59, -59, 0), null);
    assert.ok(estimateDistanceM(-200, -59, 2.0) <= 1000);
  });

  it("computes a destination point at a bearing and distance", () => {
    const base = { lat: 39.92, lng: 32.85 };
    // Due east (90°) is further east; due north (0°) increases latitude.
    const east = destinationPoint(base, 90, 1000);
    const north = destinationPoint(base, 0, 1000);
    assert.ok(east.lng > base.lng);
    assert.ok(Math.abs(east.lat - base.lat) < 0.001);
    assert.ok(north.lat > base.lat);
    assert.ok(Math.abs(north.lng - base.lng) < 0.001);
    // Zero distance returns the base point.
    const zero = destinationPoint(base, 123, 0);
    assert.ok(Math.abs(zero.lat - base.lat) < 1e-9);
    assert.ok(Math.abs(zero.lng - base.lng) < 1e-9);
    // Invalid inputs -> null.
    assert.equal(destinationPoint({ lat: null, lng: null }, 90, 100), null);
    assert.equal(destinationPoint(base, NaN, 100), null);
  });

  it("validates coordinates", () => {
    assert.equal(isValidLatLng({ lat: 0, lng: 0 }), true);
    assert.equal(isValidLatLng({ lat: 91, lng: 0 }), false);
    assert.equal(isValidLatLng({ lat: null, lng: null }), false);
  });
});