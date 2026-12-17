# ASSET 2.0 Sensor Node — Setup and Operation Guide

This guide brings together the complete process, from wiring the ASSET 2.0 hardware and starting the backend/bridge services to making the code changes required for each node.

> **Revision note (08.11.2026):** The IRF5210 MOSFET has been **removed**. At 3.3 V gate drive it
> never fully enhanced (datasheet wants V_GS ≈ −10 V). The LED and buzzer are now driven directly
> from `D1` in active-LOW sink configuration. Firmware logic is unchanged: **LOW = alarm**.
>
> **Power revision (17.12.2026):** The power system is **Li-Po**, not 4×AA. Purchased: **3× Micron 103450 3.7 V 2000 mAh**, **4× JST-PH 2.0 2-pin female connectors**, **4× KCD1-B1 ON/OFF switches**. Battery measurement uses **A1 (GPIO5, ADC1_CH4)** with a 100k/100k divider + 100 nF; firmware `readBatteryPct()` is implemented.

---

## 1. Hardware — Bill of Materials

| # | Component | Model / Specification | Function |
|---|---|---|---|
| 1 | Microcontroller | Deneyap Kart 1A v2 (ESP32-S3) | BLE advertising, sensor readings, alarm control |
| 2 | Gas/Smoke Sensor | MQ-2 module (4-pin) | Smoke/flammable-gas detection (analog) |
| 3 | Temperature/Humidity Sensor | DHT11 (4-pin) | ΔT and ΔH detection |
| 4 | Visual Indicator | 5 mm red LED + 220–330Ω resistor | Local visual alarm |
| 5 | Audible Indicator | 3.3 V active buzzer | Local audible alarm |
| 6 | Resistors | 10kΩ ×3, 220–330Ω ×1, **100kΩ ×2** | DHT11 pull-up, MQ-2 divider, LED current limiting, **battery divider** |
| 7 | Li-Po battery | **Micron 103450 3.7 V 2000 mAh** | **3** (2 nodes + hub) |
| 8 | Battery connector | **JST-PH 2.0 mm 2-pin female pigtail** | **4** (one spare) |
| 9 | Power switch | **KCD1-B1 ON/OFF rocker** | **4** (one spare) |
| 10 | Capacitor | 100 nF | Battery ADC filter at A1 (plus 100 nF at A0) |

**Removed:** IRF5210 MOSFET (TO-220) and its 10kΩ gate pull-up.

## 2. Pin Connection Table

| Component | Pin | Deneyap Kart Pin | Note |
|---|---|---|---|
| MQ-2 | VCC | 5V | 5 V required for heater |
| MQ-2 | GND | GND | |
| MQ-2 | AOUT | A0 | **Via 10k : 10k divider** (AOUT → R1 → node → R2 → GND, node → A0) |
| MQ-2 | D0 | *Unconnected* | Not used; threshold is set in software |
| DHT11 | Pin 1 (VCC) | 3.3V | |
| DHT11 | Pin 2 (DATA) | D4 | 10kΩ pull-up to VCC |
| DHT11 | Pin 3 (NC) | *Unconnected* | |
| DHT11 | Pin 4 (GND) | GND | |
| Red LED | Anode (+) | 3.3V | Through a 220–330Ω series resistor |
| Red LED | Cathode (−) | D1 | Sink side |
| Active Buzzer | (+) | 3.3V | |
| Active Buzzer | (−) | D1 | Sink side |
| Li-Po battery | (+) red | KCD1-B1 → JST-PH Pin 1 (VBAT) | Switch in series with battery + |
| Li-Po battery | (−) black | JST-PH Pin 2 (GND) | Common ground |
| Battery divider | VBAT → 100k → A1 → 100k → GND | A1 (GPIO5, ADC1_CH4) | 1:2 divider; 4.2 V → 2.1 V; 100 nF at A1 |

**Alarm logic (active-low, direct drive):** `D1` is normally `HIGH` (alarm silent). When the alarm
is triggered, set `D1` to `LOW` → current flows from 3.3 V through the load into the pin → the LED
lights and the buzzer sounds. Total load ≈ 25 mA (ESP32 limit is 40 mA per pin).

```cpp
#define ALARM_PIN D1
void setup() {
  pinMode(ALARM_PIN, INPUT_PULLUP);  // keep the load off …
  digitalWrite(ALARM_PIN, HIGH);     // … pre-charge to 3.3 V …
  pinMode(ALARM_PIN, OUTPUT);        // … then drive it
  digitalWrite(ALARM_PIN, HIGH);     // silent at startup
}
void triggerAlarm(bool active) {
  digitalWrite(ALARM_PIN, active ? LOW : HIGH);
}
```

A short beep during board reset is normal — the pin floats before `setup()` runs.

### Voltage divider and the ×2 compensation

The MQ-2 AOUT can reach ~5 V, above the ESP32 ADC's ~3.3 V ceiling. A 10k : 10k divider halves it.
The firmware compensates by doubling the ADC value (`smokeCompensated = raw * 2`), so the
`smokeRaw` value published over BLE and serial is on the **pre-divider** scale. Keep both divider
resistors equal; changing one silently shifts every threshold.

### Li-Po power, switch and battery measurement

```
Micron 103450 Li-Po (+) ──► KCD1-B1 ON/OFF ──► JST-PH Pin 1 (VBAT)
Micron 103450 Li-Po (−) ─────────────────────► JST-PH Pin 2 (GND)
USB-C ──► MCP73831 (on-board Li-Po charger)

VBAT (after switch) ── 100 kΩ ──┬── A1 (GPIO5, ADC1_CH4)
                                ├── 100 kΩ ── GND
                                └── 100 nF ── GND
```

* **Do not** connect 6 V / 4×AA / alkaline packs to any board pin. Valid power inputs are **USB-C** and the **Li-Po connector (3.3–5.5 V)**.
* Switch ON + USB-C: board runs and the MCP73831 charges the cell. Switch OFF: battery disconnected; USB-C still powers the board without charging.
* Verify JST-PH polarity with a multimeter before the first plug-in. Pin 1 = VBAT (+), Pin 2 = GND (−).
* `readBatteryPct()` (both node sketches) averages `analogReadMilliVolts(A1)`, multiplies by 2, and maps a 1S Li-Po curve. Read on discharge; charging raises terminal voltage. With switch OFF/USB-only, A1 ≈ 0 V → 0 %.

### Threshold synchronisation

`smokeThresholdLocal` in the firmware is only a **cache**. The backend `ThresholdConfig.smokeThreshold`
(default **1500**) is authoritative:

* The bridge writes `THRESHOLD:<N>\n` on connect and on every config change.
* The firmware answers `THRESHOLD_ACK:<N>` and updates the value at runtime.
* Never hardcode the threshold in firmware. Use the dashboard or
  `PUT /api/config/thresholds` with the `x-admin-key` header.

Calibration reference (Node #1, clean air, after 30 min burn-in):

| Quantity | Value |
|---|---|
| Raw A0 | ≈ 546 |
| Compensated (×2) | ≈ 1092 |
| Standard deviation | ≈ 11 |
| Recommended threshold | **1500** (baseline × 1.37) |

These are the values after ~90 min of burn-in. The first 30 min read ≈455 raw / ≈910
compensated while the MQ-2 heater was still settling. The old 850 default produced a
permanent alarm on this hardware; 1275 was also too tight (only ~5 % margin above the settled
baseline, which left the hysteresis release point at 1147).

## 3. Starting the Backend and Bridge Services

### 3.1 Backend Server (Terminal 1)
```bash
cd backend      # (from the repository root)
npm run dev
```
Expected output:
```
✅ MongoDB connected: localhost
✅ Redis connected.
🚀 ASSET Backend API is running: http://localhost:5000
```
Open the dashboard at `http://localhost:5000` in a browser.

### 3.2 Uploading Firmware (Arduino IDE)
> Before uploading code, stop the bridge service with **Ctrl+C** in the terminal if it is already running, to avoid a port conflict.

1. Open Arduino IDE.
2. **Board:** `Tools → Board → Deneyap Kart → Deneyap Kart 1A v2`
3. **Port:** `Tools → Port → /dev/ttyUSB0` (or the port name on your system)
4. Open `asset_node_ble.ino` and click **Upload**.
5. When the upload is complete, **close** Arduino IDE's Serial Monitor to release the port to the bridge.

> **Port-opening note:** any host tool that opens the serial port with `DTR = 0 / RTS = 0` gets stuck
> after its first write — the board keeps running but stops transmitting. Open the port with
> `DTR = 1 / RTS = 1` (pyserial's default) and everything works.

### 3.3 PC Bridge Service (Terminal 2)
```bash
cd backend      # (from the repository root)
node bridge/bridge.js --port=/dev/ttyUSB0 --baud=115200
```
As the board sends data, you should see output like this in the console:
```
📥 [Serial Port]: {"deviceId":1,"tempC":24.2,"humidityPct":48,"smokeRaw":910,"seqNo":1,"batteryPct":95}
✅ [Forwarded] Node #1: Smoke=910, Temperature=24.2°C, Seq=1
```
The corresponding node should update live on the dashboard.

**Test without hardware:** `node bridge/bridge.js --mock` or `node scripts/simulate_scenarios.js --scenario=consensus_fire`.

## 4. Per-Node Code Changes (Checklist)

If all five nodes are wired exactly as shown in this guide (all using A0/D4/D1), only **one line** needs to change in the firmware:

- [ ] `NODE_DEVICE_ID` constant — change it for each board, sequentially from 1 to 5

The following **must not change** (they must remain the same on every node):
- [ ] Pin definitions (A0, D4, D1) — keep the same if wiring is standardized
- [ ] BLE advertising logic and CRC8 calculation function
- [ ] Alarm threshold — do not hardcode it; it is synchronised from the backend

The `zoneId` is assigned in the backend (`Device.js`/database), **not** in the firmware. After physically placing each node, assign its zone through the dashboard/backend; do not change the code.

## 5. Test Scenarios

1. **Stable state:** Wait 20–30 seconds after powering the board (MQ-2 warm-up time). With the
   divider in place, the compensated smoke reading should settle around **1070–1120** on clean air,
   and the buzzer/LED should remain off.
2. **Alarm threshold test (no gas needed):** Send `THRESHOLD:600` over serial. The firmware replies
   `THRESHOLD_ACK:600` and the next cycle should show `Alarm: ACIK` with the LED lit and buzzer
   sounding. Send `THRESHOLD:1500` to return to the calibrated value.
3. **Single-node test (WARNING expected, not FIRE):** Apply a controlled amount of smoke/gas to one node. That node should enter `warning` in the backend, but the zone should not trigger `FIRE` (there is no consensus).
4. **Consensus test (FIRE expected):** Trigger two nodes in the same zone at the same time. `alert:fire` should be emitted, the dashboard should turn red, the simulated drone animation should start, and the 180-second cooldown should begin.
5. **Return to normal:** Remove the gas. With 10 % hysteresis the alarm clears when the reading falls
   below 90 % of the threshold, and the LED/buzzer turn off automatically.

## 6. Troubleshooting

| Issue | Possible Cause | Solution |
|---|---|---|
| `nodemon: Permission denied` | Missing execute permission for `node_modules/.bin/` | `chmod +x node_modules/.bin/*` |
| Bridge cannot open the port | Arduino IDE's Serial Monitor is still open | Close the IDE's Serial Monitor window |
| Serial output stops right after a write | Host opened the port with DTR=0/RTS=0 | Reopen with `DTR=1 / RTS=1` |
| Everything reads high / permanent alarm | Threshold left at the old 850 default | Verify `GET /api/config/thresholds` returns 1500 |
| Alarm chatters on clean air | Threshold too close to baseline, or filtering disabled | Keep 1500 and leave oversampling + EMA enabled |
| CRC mismatch / packet rejected | Firmware and bridge use different CRC8 implementations | Compare both against the same test vector |
| DHT11 jumps 3–5 °C between readings | Missing or weak 10kΩ pull-up, unstable 3.3 V rail | Add/verify the pull-up; check supply |
| FIRE triggers in a single-node test | The zone-consensus layer may be bypassed | Check `fusionEngine.js` |
