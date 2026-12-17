# ASSET 2.1 — BLE Forest-Fire Early-Warning System

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![CI](https://github.com/msahhf/asset-early-warning-system/actions/workflows/ci.yml/badge.svg)](https://github.com/msahhf/asset-early-warning-system/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/msahhf/asset-early-warning-system?sort=semver)](https://github.com/msahhf/asset-early-warning-system/releases/latest)
[![Node.js](https://img.shields.io/badge/node-%3E%3D20-339933.svg)](backend/package.json)
[![Platform](https://img.shields.io/badge/platform-ESP32%20%7C%20Linux-informational.svg)](#hardware)
[![Status](https://img.shields.io/badge/status-prototype-orange.svg)](#known-limitations)

ASSET is an early-warning prototype that collects smoke, temperature, and humidity readings from outdoor sensor nodes over Bluetooth Low Energy (BLE). A hub forwards the readings to a local PC backend, where a sensor-fusion service evaluates fire conditions and sends real-time updates to the protected admin dashboard and the public status portal.

> **Project status:** Prototype. Field calibration and hardware validation are still required before operational use. See [Known limitations](#known-limitations).

## System architecture

```mermaid
flowchart LR
    N1["BLE sensor node"] --> H["BLE hub"]
    N2["BLE sensor node"] --> H
    H -- "USB serial" --> B["Node.js bridge"]
    B -- "HTTP ingest" --> BE["Express backend + sensor fusion"]
    BE --> DB[("MongoDB")]
    BE --> R[("Redis, with in-memory fallback")]
    BE -- "authenticated Socket.IO" --> ADM["Admin dashboard"]
    BE -- "public status events" --> WEB["Public portal"]
```

- **Sensor nodes** (`iot/asset_node_ble`, `iot/asset_node2_ble`): Deneyap/ESP32-S3 boards with an MQ-2 smoke sensor, DHT11 temperature/humidity sensor, and a local buzzer/LED alarm output.
- **Hub** (`iot/asset_hub_ble`): Collects BLE node packets and forwards them to the PC over USB serial.
- **Bridge** (`backend/bridge/bridge.js`): Reads serial packets, validates the packet CRC, and sends accepted readings to the backend. It can use a detected serial hub or run in mock mode.
- **Backend** (`backend/`): Express API, MongoDB persistence, optional Redis cache, sensor fusion and alert handling, and Socket.IO event delivery.
- **Admin dashboard** (`backend/public/admin.html`): Authenticated node monitoring, alert, and threshold-management interface.
- **Public portal** (`backend/public/index.html`): Displays a limited fire-status summary. It does not receive node identifiers or sensor measurements.

## Components

| Component | Path | Technology | Responsibility |
| --- | --- | --- | --- |
| Sensor nodes | `iot/asset_node_ble/`, `iot/asset_node2_ble/` | C++ / Arduino (ESP32) | MQ-2 + DHT11 sampling, local LED/buzzer alarm, authenticated BLE beacon |
| BLE hub | `iot/asset_hub_ble/` | C++ / Arduino (ESP32) | BLE central scan, HMAC verification, replay protection, USB-serial output |
| PC bridge | `backend/bridge/bridge.js` | Node.js | Serial parsing, auth/CRC checks, reconnect and queueing, HTTP ingest |
| Backend API | `backend/` | Express 5 / Mongoose 9 | Ingest, sensor fusion, zone consensus, thresholds, Socket.IO |
| Dashboard | `backend/public/admin.html` | Leaflet / Chart.js | Authenticated monitoring and threshold calibration |
| Public portal | `backend/public/index.html` | HTML | Limited public fire status |
| Control script | `asset-control.sh` | Bash | Start/stop backend + bridge, hub detection |

## Hardware

| Component | Role |
|---|---|
| Deneyap Kart 1A v2 (ESP32-S3) | One board per node and one for the hub |
| MQ-2 smoke sensor | Analog smoke reading at A0 |
| DHT11 sensor | Temperature and humidity at D4 |
| Red LED + active buzzer | Alarm output on D1, direct active-LOW drive (MOSFET removed) |
| Li-Po 103450 2000 mAh + KCD1-B1 switch | Node power (3.7 V Li-Po via JST-PH 2.0 to VBAT/GND; KCD1-B1 rocker switches the battery + line; MCP73831 charges from USB-C). Never connect 6 V / 4×AA directly to board pins. |
| PC | Runs the Node.js backend and bridge; MongoDB is required, Redis is optional |

See [`docs/ASSET_2.0_PINOUT.md`](docs/ASSET_2.0_PINOUT.md) and [`docs/ASSET_2.0_PINOUT_V2.md`](docs/ASSET_2.0_PINOUT_V2.md) for pin assignments and wiring notes. Firmware changes require hardware testing; the firmware is maintained separately from routine software changes.

## Quick start

### Requirements

- Node.js and npm
- MongoDB
- Redis is optional; the backend has an in-memory fallback
- A supported USB serial hub for live hardware mode

### Configure and run

```bash
# Install backend dependencies
cd backend
npm install

# Create and configure a local environment file from the template
cp .env.example .env
# Set the required local values in .env, including database and API keys.

# Return to the repository root, then start the backend and bridge
cd ..
./asset-control.sh start
./asset-control.sh status
```

The control script starts the backend and selects live serial mode when it detects a single supported hub. If no hub is detected, it starts the bridge in mock mode. Ambiguous or failed live-hub startup is reported; the script does not silently switch a failed hardware connection to mock mode.

Stop the processes started by the script with:

```bash
./asset-control.sh stop
```

Open the local interfaces (development):

- Admin dashboard: `http://localhost:5000/admin` — requires a valid `ADMIN_API_KEY`.
- Public portal: `http://localhost:5000/`.

**Yayımlanan site (2026-12-16):** kök `https://airdusremote.com/` Vercel'deki arayüz kabuğudur; `/admin` ve canlı veri PC'den `https://api.airdusremote.com` (cloudflared tüneli → 127.0.0.1:5000) üzerinden gelir. PC kapalıyken `/` ve `/admin` sade “Sistemler şu an kapalı” ekranı gösterir.

### Run components manually

```bash
# Terminal 1: backend
cd backend && npm run dev

# Terminal 2: live bridge
cd backend && node bridge/bridge.js

# Or run a mock data stream without the hub
cd backend && node bridge/bridge.js --mock
```

## Configuration

Use `backend/.env.example` as the template for local configuration. The real `.env` file is machine-specific and must not be committed.

| Variable | Purpose |
|---|---|
| `PORT` | Backend HTTP port; defaults to 5000 |
| `MONGODB_URI` | MongoDB connection string |
| `REDIS_URI` | Optional Redis connection string |
| `INGEST_API_KEY` | Authenticates bridge-to-backend sensor ingestion |
| `ADMIN_API_KEY` | Protects admin API routes and the admin Socket.IO connection |
| `JWT_SECRET` | Used by legacy-compatible authentication routes |
| `ALLOWED_ORIGINS` | Allowed browser origins for cross-origin requests |
| `NODE_ENV` | Runtime mode; simulation endpoints are disabled in production |
| `FIREBASE_*`, `TWILIO_*` | Reserved for notification integrations; not currently active |

Never place real keys or credentials in source files, documentation, URLs, or public issue reports.

## Security and data flow

- Sensor ingestion requires the `x-api-key` request header.
- Admin API routes and the admin Socket.IO connection require admin authentication.
- Simulation endpoints are disabled when `NODE_ENV=production`.
- The public portal receives only a limited aggregate fire-status event; detailed sensor data remains on the protected admin channel.

## Known limitations

1. **Per-node thresholds:** The backend stores per-node MQ-2 thresholds (`ThresholdConfig.nodeSmokeThresholds`, e.g. Node #1 `1500`, Node #2 `2000`) and the fusion engine judges each node against its own baseline. Values are editable over the admin API/dashboard. However, a battery-powered node still cannot receive a new threshold wirelessly: its local buzzer/LED threshold is firmware-local and only changes over a USB serial connection (`THRESHOLD:<N>`).
2. **Battery measurement:** `readBatteryPct()` currently returns a fixed value; voltage measurement and battery-curve calibration remain to be implemented.
3. **Notifications:** Email, SMS, and voice-call notifications are not implemented.
4. **MQ-2 calibration:** Smoke thresholds require field calibration under real outdoor conditions.
5. **Alarm load:** The LED and buzzer are driven directly from `D1` (~25 mA). The IRF5210 was removed because it did not fully switch at a 3.3 V gate drive.
6. **3D enclosure fit:** Current print design is `3d_files/node-v3-sade/` (186×126×62 mm, 3 front openings, plain lid with debossed team name, USB-C dock, KCD1-B1 switch cut and Li-Po/switch layout documented there). `3d_files/node-v3-deneysel/` keeps the switch at the sade position and shifts the Deneyap USB-C dock from y=63 to y=88 with a 16×11 mm cable opening. Check the physical sensor/buzzer/breadboard variants before printing.

## 3D files

- **Current design:** `3d_files/node-v3-sade/` — 186×126×62 mm two-part shell (3 mm walls, 4× M3 lid screws, R6 corners); three front openings (MQ-2 Ø24, DHT11 Ø8, buzzer Ø10); plain lid with debossed **“Boli Bolingoli Mbombo”**; Deneyap Kart 1A v2 USB-C dock with guide keys; KCD1-B1 rocker switch cut (19.2×13 mm, y=32, z=22) on the x=0 wall; Li-Po zone and wiring documented in its README (Micron 103450 2000 mAh, JST-PH 2.0; red + → switch → VBAT Pin 1, black − → GND Pin 2). Ready G-code for Prusa MK4 (PETG 245/85 °C and PLA 220/60 °C) is under `gcode/`.
- **Experimental variant:** `3d_files/node-v3-deneysel/` — same as sade except the USB-C dock/opening is moved **y=63 → y=88** (+25 mm, away from the unchanged y=32 switch) with a 16×11 mm cable opening; card/clearance tolerances are documented there. It also includes its own Prusa MK4 PETG/PLA G-code.
- `3d_files/node-v1/` is the historical v1 design; superseded models are retained under `3d_files/archive/`. No Hub enclosure is part of the current Node enclosure design.
- Battery & switch details: see [`3d_files/node-v3-sade/README.md`](3d_files/node-v3-sade/README.md) (battery comparison/BOM, JST-PH polarity check, MCP73831 charging, KCD1-B1 cut/wiring) and [`3d_files/node-v3-deneysel/README.md`](3d_files/node-v3-deneysel/README.md).

## Repository structure

```text
assetaydem/
├── backend/       # Express API, bridge, fusion services, and web interfaces
├── iot/           # BLE node and hub firmware
├── docs/          # Hardware and project documentation
├── 3d_files/      # OpenSCAD sources and STL exports
├── asset-control.sh
└── README.md      # Primary project documentation (English)
```

## Documentation

- [`docs/ASSET_2.0_PINOUT.md`](docs/ASSET_2.0_PINOUT.md) and [`docs/ASSET_2.0_PINOUT_V2.md`](docs/ASSET_2.0_PINOUT_V2.md) — hardware pinout and wiring references.
- [`docs/PROJECT_HANDOVER.md`](docs/PROJECT_HANDOVER.md) — project handover and history.
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — development setup, firmware builds and PR checks.
- [`SECURITY.md`](SECURITY.md) — responsible disclosure and secret management.
- [`CHANGELOG.md`](CHANGELOG.md) — release history.

## Releases

See the [latest release](https://github.com/msahhf/asset-early-warning-system/releases/latest) and [`CHANGELOG.md`](CHANGELOG.md). The first public source release is `v2.1.0`.

## License

ASSET is licensed under the [Apache License 2.0](LICENSE).

Copyright 2026 Muhammedşah Fidan.
