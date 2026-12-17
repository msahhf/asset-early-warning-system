# 🔌 ASSET 2.0 Sensor Node — Pinout and Hardware Wiring Diagram

> **Historical document:** kept for reference. Current pin map is [`devre-tasarimi/PIN_HARITASI.md`](devre-tasarimi/PIN_HARITASI.md); current setup guide is [`ASSET_2.0_PINOUT_V2.md`](ASSET_2.0_PINOUT_V2.md).
> **Power system (17.12.2026):** Li-Po (Micron 103450 2000 mAh ×3, JST-PH 2.0 ×4, KCD1-B1 ×4). **4×AA / 1N4007 / alkaline is not used.**

This document describes the circuit connections, pin assignments, and hardware-driving logic of the **ASSET 2.0 (Sensor Node)** prototype.

> **Pin mapping note:** Firmware uses symbolic pin names (`A0`, `D4`, `D1`). On **Deneyap Kart 1A (v1 / ESP32-D0WD-V3)** `D1 = GPIO22`, while on **Deneyap Kart 1A v2 (ESP32-S3)** `D1 = GPIO2` (see [PIN_HARITASI.md](devre-tasarimi/PIN_HARITASI.md)).

> **Revision note (08.11.2026):** The IRF5210 P-channel MOSFET was **removed** from the design.
> At 3.3 V gate drive the IRF5210 never fully enhanced (datasheet needs V_GS ≈ −10 V), so the
> LED was dim and the buzzer weak. The load is now driven directly by `D1` in **active-LOW**
> configuration (sink mode), which the ESP32 handles comfortably (~25 mA, limit 40 mA).
> The firmware logic is unchanged: **LOW = alarm**.

---

## 1. Bill of Materials (BOM)

| # | Component | Model / Specification | Function |
|---|---|---|---|
| **1** | **Microcontroller** | Deneyap Kart 1A (ESP32-D0WD-V3) | BLE advertising, sensor readings, and alarm control |
| **2** | **Gas/Smoke Sensor** | MQ-2 sensor module (4-pin) | Smoke and flammable-gas detection (analog reading) |
| **3** | **Temperature and Humidity Sensor** | DHT11 (4-pin package) | Ambient temperature rise (&Delta;T) and humidity drop (&Delta;H) |
| **4** | **Visual Indicator** | 5 mm red LED + 220&Omega;–330&Omega; resistor | Local visual fire/hazard warning |
| **5** | **Audible Indicator** | 3.3 V active buzzer | Local audible siren |
| **6** | **Resistors** | 10k&Omega; (3), 220&Omega;–330&Omega; (1) | DHT11 pull-up, voltage-divider pair (10k : 10k), LED current limiting |

**Removed:** IRF5210 MOSFET and its 10k&Omega; gate pull-up. They are no longer needed.

---

## 2. Pin Layouts (Pinout Guide)

### A. MQ-2 Module (4-pin)

```
     +-------------------+
     |   MQ-2  MODULE    |
     +-------------------+
       |   |   |   |
      VCC AOUT GND  D0
```
* **VCC:** 5 V (the internal heater needs 5 V; do not run it from 3.3 V).
* **AOUT:** Analog output → **through a 10k : 10k voltage divider** → `A0`.
* **GND:** Common ground.
* **D0:** Unconnected (the threshold is decided in software).

> **Why the divider?** The MQ-2 AOUT can swing up to ~5 V, but the ESP32 ADC input
> tolerates only ~3.3 V. A 10k/10k divider halves the voltage. The firmware compensates
> for this by multiplying the ADC reading by 2 (`smokeCompensated = raw * 2`), so the
> published `smoke_raw` value is on the *pre-divider* scale.

### B. DHT11 (4-Pin Package — Front Grille Facing You, Left to Right)

```
     +---------------+
     |  |||||||||||  |
     |  DHT11 SENSOR |
     +---------------+
       |   |   |   |
       1   2   3   4
      VCC DATA NC GND
```
* **Pin 1 (VCC):** 3.3 V supply
* **Pin 2 (DATA):** Deneyap Kart `D4` pin (connect to VCC through a 10k&Omega; pull-up resistor)
* **Pin 3 (NC):** Unconnected (no connection)
* **Pin 4 (GND):** Common ground (GND)

### C. LED + Active Buzzer (direct drive, no MOSFET)

Both loads sit between **3.3 V** and **D1**. D1 sinks the current to ground when it goes LOW:

```
3.3V ──[ 220–330Ω ]── LED anode ── LED cathode ──┐
                                                 ├── D1 (GPIO22)
3.3V ────────────── buzzer (+) ── buzzer (−) ────┘
```

* `D1` = **HIGH** → no current path → LED off, buzzer silent.
* `D1` = **LOW**  → current flows → LED lights, buzzer sounds.
* Total load ≈ 25 mA (well under the ESP32's 40 mA per-pin limit).
* **No gate pull-up is needed.** There is no MOSFET gate to protect. A short beep during
  board reset is normal: the pin floats briefly before `setup()` drives it HIGH.

---

## 3. Complete Pin Connection Table

| Component | Component Pin | Deneyap Kart 1A Pin | Description / Inline Component |
|---|---|---|---|
| **MQ-2** | **VCC** | **5V** | A 5 V supply is required for the sensor's internal heater. |
| **MQ-2** | **GND** | **GND** | Common ground line. |
| **MQ-2** | **AOUT** | **A0** | Via 10k : 10k voltage divider (AOUT → R1 → node → R2 → GND, node → A0). |
| **MQ-2** | **D0** | *UNCONNECTED* | Not used (the threshold is set in software). |
| **DHT11** | **Pin 1 (VCC)** | **3.3V** | Positive supply. |
| **DHT11** | **Pin 2 (DATA)** | **D4** | Data pin (10k&Omega; pull-up resistor to VCC). |
| **DHT11** | **Pin 3 (NC)** | *UNCONNECTED* | Unused pin. |
| **DHT11** | **Pin 4 (GND)** | **GND** | Common ground line. |
| **Red LED** | **Anode (+)** | **3.3V** | Through a 220&Omega;–330&Omega; series current-limiting resistor. |
| **Red LED** | **Cathode (−)** | **D1** | Sink side; current flows when D1 is LOW. |
| **Active Buzzer** | **(+)** | **3.3V** | Positive supply directly from 3.3 V. |
| **Active Buzzer** | **(−)** | **D1** | Sink side; current flows when D1 is LOW. |

---

## 4. Block and Circuit Diagram

```
                        DENEYAP KART 1A
                      +------------------+
                      |                  |
   [MQ-2 VCC] <------ | 5V               |
                      |                  |
   [MQ-2 AOUT] --+    |                  |
                 |    |                  |
             [R1 10k] |                  |
                 |    |                  |
                 +--- | A0               |
                 |    |                  |
             [R2 10k] |                  |
                 |    |                  |
                GND   |                  |
                      |                  |
                GND   | GND              |
                      |                  |
   [DHT11 Pin 1] <--- | 3.3V             |
   [LED resistor] <---|                  |
   [Buzzer (+)]  <--- |                  |
                      |                  |
   [DHT11 Pin 4] <--->| GND              |
                      |                  |
   [DHT11 Pin 2] <--->| D4               |
                      |                  |
   [LED cathode] <--->| D1               |
   [Buzzer (−)]  <--->|                  |
                      +------------------+

   Pull-up: 10kΩ between D4 and 3.3V (DHT11 DATA)
   Divider: MQ-2 AOUT → 10k → A0 node → 10k → GND   (÷2, firmware ×2 telafi)
   Load   : 3.3V → 220–330Ω → LED anode · LED cathode → D1
            3.3V → buzzer (+) · buzzer (−) → D1
```

---

## 5. Alarm Drive Logic (no MOSFET)

The load is a **low-side / sink** arrangement. The ESP32 pin pulls the load's return path to ground:

1. **D1 = HIGH (3.3 V):**
   - Both load terminals sit at 3.3 V → no potential difference → no current.
   - **LED is OFF and the buzzer is SILENT.**
2. **D1 = LOW (0 V):**
   - 3.3 V across the load → current flows (~25 mA total).
   - **LED LIGHTS and the BUZZER SOUNDS.**

> [!IMPORTANT]
> **Active-low trigger, unchanged from the MOSFET design:**
> ```cpp
> #define ALARM_PIN D1
>
> void setup() {
>   pinMode(ALARM_PIN, INPUT_PULLUP);   // pre-charge the pin HIGH …
>   digitalWrite(ALARM_PIN, HIGH);      // … so the load stays off …
>   pinMode(ALARM_PIN, OUTPUT);         // … then switch to output
>   digitalWrite(ALARM_PIN, HIGH);
> }
>
> void triggerAlarm(bool active) {
>   digitalWrite(ALARM_PIN, active ? LOW : HIGH);
> }
> ```

### Noise rejection in the current firmware

Because the MQ-2 line was measured with ~340 mV peak-to-peak noise (≈380 ADC counts),
single-sample decisions caused constant alarm chatter. The shipped firmware therefore:

* averages **200 ADC samples per cycle** (`SMOKE_OVERSAMPLE`),
* applies an **EMA** across cycles (`SMOKE_EMA_ALPHA = 0.30`),
* uses **10 % hysteresis** at the threshold (`ALARM_HYST_PCT`),
* enforces a **1 s minimum dwell** between state changes (`ALARM_MIN_DWELL_MS`),
* writes `D1` **only when the state actually changes**.

Measured baseline after these changes: raw A0 ≈ **546**, compensated ≈ **1092**, σ ≈ **11**
(after ~90 min of burn-in; the first 30 min read ≈455/910 and was still settling).
Recommended threshold: **1500** (baseline × 1.37), which is also the backend default.

---

## 6. Threshold Synchronisation

`smokeThresholdLocal` in the firmware is a **cache**, not the source of truth.

* Backend `ThresholdConfig.smokeThreshold` (default **1500**) is authoritative.
* The bridge sends `THRESHOLD:<N>\n` over serial on connect and whenever the config changes.
* The firmware replies `THRESHOLD_ACK:<N>` and updates its local copy at runtime.
* Do **not** edit the firmware constant by hand; change the threshold from the dashboard
  or via `PUT /api/config/thresholds`.

---

## 7. Safety and Assembly Tips

1. **MQ-2 warm-up time:** Allow 20–30 seconds for stabilization after powering the board so
   the internal nichrome-wire heater can produce accurate readings.
2. **Common ground:** Connect all GND pins of the Deneyap Kart, MQ-2, DHT11 (through the
   divider's lower leg), LED/buzzer sink side, to the **same rail**.
3. **Active buzzer polarity:** Active buzzers usually have a `+` mark or a longer lead. They
   will not sound if connected with reversed polarity.
4. **DHT11 pull-up:** 10k&Omega; between DATA (Pin 2) and VCC (Pin 1) is required. Without it
   the sensor returns intermittent bit errors (temperature jumping 3–5 °C between readings).
5. **Divider values:** Keep both resistors equal (10k : 10k). Changing one breaks the ×2
   compensation in the firmware and shifts every threshold.
6. **Pin current budget:** LED + buzzer together draw ≈25 mA. Do not add a second buzzer or a
   high-power LED without a transistor stage; the ESP32 limit is 40 mA per pin.
7. **Power budget:** The MQ-2 heater is the largest consumer. If the on-board regulator runs
   hot (>50 °C chip temperature), feed the MQ-2 from a separate 5 V supply with a shared ground.
