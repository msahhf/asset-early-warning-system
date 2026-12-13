# Contributing to ASSET

Thanks for your interest in ASSET, a BLE forest-fire early-warning prototype.
This guide covers the repository layout, development setup and the checks a
change should pass before it is merged.

## Project Overview

ASSET is a multi-component system:

| Component | Path | Technology | Responsibility |
| --------- | ---- | ---------- | -------------- |
| Sensor node firmware | `iot/asset_node_ble/`, `iot/asset_node2_ble/` | C++ / Arduino (ESP32) | MQ-2 + DHT11 sampling, local LED/buzzer alarm, authenticated BLE beacon |
| Hub firmware | `iot/asset_hub_ble/` | C++ / Arduino (ESP32) | BLE central scan, HMAC verification, replay protection, USB-serial JSON |
| PC bridge | `backend/bridge/bridge.js` | Node.js | Serial parsing, CRC/auth checks, reconnect/resilience, HTTP ingest |
| Backend API | `backend/` | Node.js / Express 5 / Mongoose 9 | Ingest, sensor fusion, zone consensus, thresholds, Socket.IO |
| Dashboard | `backend/public/admin.html` | HTML / Leaflet / Chart.js | Authenticated monitoring and threshold calibration |
| Public portal | `backend/public/index.html` | HTML | Limited public status |
| Control script | `asset-control.sh` | Bash | Start/stop backend + bridge, hub detection |
| Documentation | `docs/` | Markdown | Pinout, handover, circuit design |

## Repository Structure

```text
assetaydem/
├── backend/            # Express API, bridge, fusion, web interfaces, tests
├── iot/                # Node #1 / Node #2 / Hub firmware + test sketch
├── docs/               # Hardware, handover, audit and circuit-design docs
├── 3d_files/           # Enclosure sources, STL exports and renders
├── asset-control.sh    # Single-command backend + bridge control
├── README.md
├── SECURITY.md
├── CONTRIBUTING.md
└── CHANGELOG.md
```

## Prerequisites

- **Node.js** 20+ and npm
- **MongoDB** (required by the backend)
- **Redis** (optional; the backend falls back to an in-memory cache)
- **Arduino IDE 2.x** or `arduino-cli` with the **Deneyap Kart** board package
  (`deneyap:esp32`) for firmware builds
- A supported USB serial hub for live-hardware mode

## Backend Development

```bash
cd backend
cp .env.example .env        # fill in local values; never commit .env
npm install
npm test                    # node:test suite
npm run dev                 # nodemon server.js
```

The backend listens on `http://localhost:5000`. Start the bridge separately:

```bash
cd backend
node bridge/bridge.js                 # auto-detect a hub
node bridge/bridge.js --port=/dev/ttyACM0
node bridge/bridge.js --mock          # virtual stream, no hardware
```

Or use the control script from the repository root:

```bash
./asset-control.sh start [--mock | --port=/dev/ttyACM0]
./asset-control.sh status
./asset-control.sh stop
```

## Firmware

Firmware is built and flashed locally. Node #1 and Node #2 differ only by
`NODE_DEVICE_ID` and their PSK; their default smoke threshold is ID-based
(Node #1 = 1500, Node #2 = 2000).

```bash
# Deneyap Kart 1A v1 (nodes)
arduino-cli compile --fqbn deneyap:esp32:deneyapkart1A iot/asset_node_ble
# Deneyap Kart 1A v2 (hub)
arduino-cli compile --fqbn deneyap:esp32:deneyapkart1Av2 iot/asset_hub_ble
```

Do not flash or change GPIO/NVS settings without documenting the hardware
mapping and testing on real boards.

## Tests & Checks

Before opening a pull request:

```bash
cd backend && npm test
# syntax check for every JavaScript file
find . -name '*.js' -not -path '*/node_modules/*' -print0 | xargs -0 -n1 node --check
```

CI runs the backend test suite and a syntax check on every push and pull request.

## Commit & Pull Request Style

- Use clear, conventional commit messages, e.g. `feat(backend): ...`,
  `fix(bridge): ...`, `docs: ...`, `test: ...`.
- Keep commits focused; one logical change per commit.
- Do not commit secrets, `backend/.env`, build artifacts or `node_modules/`.
- Describe the hardware used when a change affects firmware or wiring.
- Link related issues and include test evidence in the pull request.

## Security

Do not open public issues for security vulnerabilities. See
[`SECURITY.md`](SECURITY.md) for the responsible disclosure process.

## License

By contributing you agree that your contributions are licensed under the
project's [Apache License 2.0](LICENSE).