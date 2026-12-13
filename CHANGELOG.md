# Changelog

All notable changes to ASSET are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project aims to
follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.1.0] - 2026-12-13

First public source release. ASSET remains a prototype; field calibration and
hardware validation are still required before operational use.

### Added

- **Authenticated BLE protocol (schema v3).** 24-byte packets with an 80-bit
  HMAC-SHA256 tag, per-node PSK, persistent boot counter and a 24-bit session
  sequence number.
- **Per-node MQ-2 thresholds.** `ThresholdConfig.nodeSmokeThresholds` lets the
  backend judge each node against its own clean-air baseline (`Node #1 = 1500`,
  `Node #2 = 2000`), configurable over the admin API and dashboard.
- **Real node positions.** Unverified/default coordinates are hidden from the map
  (`NO COORD`), and coordinates are only shown once a user assigns them through
  the position editor (`coordinatesVerified`).
- **Bridge resilience.** Serial-port reconnect and bounded queueing when the
  backend is unavailable.
- **Backend test suite.** 30 `node:test` tests covering the packet codec, fusion,
  bridge, security validation and node locations.
- **LED/buzzer diagnostic sketch** under `iot/test_led_buzzer`.

### Changed

- Project documentation translated to English.
- Node #2 firmware default smoke threshold set to `2000` after clean-air
  observation (Node #1 remains `1500`).
- Default placeholder node coordinates removed.

### Fixed

- Threshold update input validation (bounds, per-node maps).
- Zero-value handling for temperature/humidity/smoke readings.
- Authentication fallbacks, alert queries and Redis in-memory fallback.
- Scenario simulator now authenticates its ingest requests.

### Security

- Production PSK enforcement and rejection of unsigned/legacy packet downgrades.
- Monotonic `(boot_counter, seq_no)` replay protection in the hub.
- Admin routes fail closed when `ADMIN_API_KEY` is unset.

## [Unreleased]

- Wireless threshold synchronization to battery-powered nodes (GATT/ESP-NOW + NVS).
- Real battery voltage measurement and curve calibration.
- MQ-2 field calibration and offline-node detection.