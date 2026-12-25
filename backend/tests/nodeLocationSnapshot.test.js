const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { resolveNodeLocation } = require("../src/utils/nodeLocation");
const { destinationPoint } = require("../src/utils/geo");

const SITE = {
  baseCoordinates: { lat: 39.92, lng: 32.85 },
  rssiTxPowerAt1m: -59,
  rssiPathLossExponent: 2.0,
};

describe("resolveNodeLocation (per-reading location snapshot)", () => {
  it("derives coordinates from the PC/base location plus current RSSI and bearing", () => {
    const device = {
      deviceId: "1",
      positionMode: "rssi",
      bearingDeg: 90,
      coordinatesVerified: false,
      coordinates: { lat: null, lng: null },
      lastRssi: -80,
    };

    const snap = resolveNodeLocation(device, SITE, -65);

    assert.equal(snap.coordinateSource, "pc");
    assert.equal(snap.coordinatesDerived, true);
    assert.ok(snap.coordinates.lat > 39.9 && snap.coordinates.lat < 40.0);
    assert.ok(snap.coordinates.lng > 32.85);
    assert.ok(snap.estimatedDistanceM > 0);

    // The current packet RSSI wins over the stored previous RSSI.
    const expected = destinationPoint(SITE.baseCoordinates, 90, snap.estimatedDistanceM);
    assert.ok(Math.abs(snap.coordinates.lat - expected.lat) < 1e-9);
    assert.ok(Math.abs(snap.coordinates.lng - expected.lng) < 1e-9);
  });

  it("uses the default fan bearing when the node has no saved bearing", () => {
    const device = {
      deviceId: "2",
      positionMode: "rssi",
      bearingDeg: null,
      coordinatesVerified: false,
      coordinates: { lat: null, lng: null },
    };
    const snap = resolveNodeLocation(device, SITE, -65);
    const expected = destinationPoint(SITE.baseCoordinates, 240, snap.estimatedDistanceM);

    assert.equal(snap.coordinateSource, "pc");
    assert.ok(Math.abs(snap.coordinates.lat - expected.lat) < 1e-9);
    assert.ok(Math.abs(snap.coordinates.lng - expected.lng) < 1e-9);
  });

  it("keeps verified manual node coordinates regardless of the PC base", () => {
    const device = {
      deviceId: "1",
      positionMode: "manual",
      coordinatesVerified: true,
      coordinates: { lat: 40.7128, lng: -74.006 },
    };

    const snap = resolveNodeLocation(device, SITE, -65);
    assert.equal(snap.coordinateSource, "manual");
    assert.deepEqual(snap.coordinates, { lat: 40.7128, lng: -74.006 });
    assert.equal(snap.coordinatesDerived, false);
  });

  it("returns none when there is no PC base and no usable node coordinates", () => {
    const device = {
      deviceId: "1",
      positionMode: "rssi",
      coordinatesVerified: false,
      coordinates: { lat: null, lng: null },
    };

    const snap = resolveNodeLocation(
      device,
      { baseCoordinates: { lat: null, lng: null }, rssiTxPowerAt1m: -59, rssiPathLossExponent: 2 },
      -65
    );
    assert.equal(snap.coordinateSource, "none");
    assert.deepEqual(snap.coordinates, { lat: null, lng: null });
  });

  it("does not derive from base when no RSSI is available", () => {
    const device = {
      deviceId: "1",
      positionMode: "rssi",
      coordinatesVerified: false,
      coordinates: { lat: null, lng: null },
      lastRssi: null,
    };

    const snap = resolveNodeLocation(device, SITE, null);
    assert.equal(snap.coordinateSource, "none");
    assert.deepEqual(snap.coordinates, { lat: null, lng: null });
  });
});
