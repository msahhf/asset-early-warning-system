# Changelog

All notable changes to ASSET are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project aims to
follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased] - 2026-12-19

### Changed

- **Dashboard live hub base + separated node markers:** the map base now follows live browser geolocation (`watchPosition`) and saves accurate fixes (≤200 m) to `/api/config/site`; coarse Linux GeoClue/IP fixes are shown with their accuracy but never move the stored base. Node markers are fanned out around the hub using RSSI distance and bearing so Node #1/#2 no longer overlap each other or the hub.
- **Final Node v3 Deneysel (V1 Micro-B) enclosure:** 186×140×62 mm; base 186×140×59,5, lid 186×140×5,5; q-hub-style inset lid (186×140×2,5 top + 179×133×3 lip, 0,5 mm/side), M3×12 with Ø6,9×1,87 counterbores; MQ-2 Ø21 at x=103 z=22 with 4 q-hub posts (Ø2,8×4,59); 26×22 grille with 4 equal 5 mm slots; official V1 USB notch keys (2,25 mm / R1,125 slot, 1,45 mm / R0,725 key, 0,4 mm/side); breadboard moved back to y=12…67.
- **Final PLA G-code (Prusa MK4, 0,4 mm):** `3d_files/node-v3-deneysel/hocayagonderdiklerim/` — base 5h19m59s / 175,9 g, lid 1h57m26s / 63,4 g; 0,20 mm, 3 walls, 4/4, 15% grid, no support, 5 mm brim, 220/60 °C. Old `gcode/` marked legacy.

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

### Added

- **Redesigned public portal** (`/`) based on the original Airdus Remote site, with
  the drone content removed and a right-side section dot navigation.
- **Admin dashboard overhaul:** Turkish UI, top average metrics (smoke / temperature /
  humidity / nodes online / status), a combined Node #1 + Node #2 telemetry chart,
  full-width map, no side panel, automatic hub-location, and distance-based node
  placement (RSSI estimate + draggable bearing).
- **Alert history in Events:** the dashboard now seeds the Events view from persisted
  warning/fire alerts and merges live Socket.IO events.
- **Persistent warning events:** a warning is recorded on the transition into WARNING
  and resolved automatically on return to normal.
- **Temporary demo scenarios:** Maintenance scenarios now run client-side and never
  persist data or change real node state.
- `GET/PUT /api/config/site` for the hub base location and RSSI calibration; the
  nodes overview now returns `recentAlerts`.
- 2-second telemetry beacon interval in the node firmware for denser demo data.

### Changed

- Admin refreshes the overview every 3 seconds as a fallback to WebSocket updates.
- Fire cooldown lowered to 45 s so a demo alarm clears shortly after the smoke ends
  (the cooldown input in Maintenance now accepts 15 s steps).
- Local `.env` secrets rotated (not committed).

### Open

- Wireless threshold synchronization to battery-powered nodes (GATT/ESP-NOW + NVS).
- Production firmware build with real per-node PSKs and `NODE_ENV=production`.
- Real battery voltage measurement and curve calibration.
- MQ-2 field calibration and offline-node detection.