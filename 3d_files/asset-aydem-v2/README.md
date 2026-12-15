# ASSET 2.1 — 3D Files (v2)

Editable source CAD files (OpenSCAD). All dimensions are in **mm**.

## Scope

| File | Description | Status |
|---|---|---|
| `../archive/asset-aydem-v2/asset_node_enclosure_v2.scad` | Superseded v2 node enclosure draft | Archived; not the current Node design |
| `../archive/asset-aydem-v2/asset_node_enclosure_v2_base.stl` | Superseded v2 base export | Archived; do not print as the current enclosure |
| `../archive/asset-aydem-v2/asset_node_enclosure_v2_lid.stl` | Superseded v2 lid export | Archived; do not print as the current enclosure |
| `../archive/asset-aydem-v2/asset_hub_enclosure_v2.scad` | Historical Hub draft | Archived; Hub remains outside the current scope |
| Current print design: `../node-v3-sade/` | İçi boş sade kutu + kapak (240×152×70 mm, vidasız sıkı geçme) | **Baskı için bunu kullan** (`README.md`) |
| Historical Node v1: `../node-v1/` | İç yapılı parametric enclosure, STL/STEP ve doğrulama notları | Tarihsel referans |
| v1 capsule: `../archive/asset-aydem-v1/` | Earlier enclosure (`.scad` + `.stl`) | Archived reference only |

## Assumptions (measure these before manufacturing)

| Parameter | Value in file | Status |
|---|---|---|
| Board (Deneyap 1A v2) | 63.5×25.4×15.7 | ASSUMPTION (carried over from v1); measure the actual board |
| MQ-2 module | 40×22×27 | ASSUMPTION (models range from 32–40); measure the purchased module |
| 18650 battery | 65.0×18.4 (nominal) | ASSUMPTION; measure the actual cell and wrapping |
| WAGO 221-413 | 18.7×18.6×8.3 | Catalog value |
| PG7 cable-gland hole | Ø12.5 | Catalog value |
| M3 holes | Ø2.6 / Ø3.5 | Catalog value |
| Button hole | Ø12.2 | ASSUMPTION (12 mm button assumed) |
| USB-C opening | 14×8 | ASSUMPTION (v1 center); measure connector alignment |
| DHT11 grille opening (lid) | 13×7 | ASSUMPTION (new in v2) |
| Buzzer hole (lid) | Ø16.2 | ASSUMPTION and **DISABLED (`buzzer_hole=false`)** |
| Hub enclosure (all dimensions) | — | ALL DRAFT; see the checklist in the source file |

## Verified details (documentation + firmware, high confidence)

- MCU: Deneyap Kart 1A v2 (ESP32-S3, Type-C) — `docs/PROJECT_HANDOVER.md` §4.1
- MQ-2 → A0 (10k:10k divider, ×2 compensation), DHT11 → D4, LED+buzzer → D1 active-LOW — `iot/asset_node_ble/asset_node_ble.ino`
- Active buzzer + 5 mm LED directly between 3.3 V and D1 (no MOSFET) — BOM in `docs/ASSET_2.0_PINOUT.md`

## v2 ↔ v1 change log

- Battery compartment: v1's 40×28 (ASSUMPTION) → **18650, 65×18.4 nominal**.
- The v1 inner enclosure (125×75) **could not fit** an 18650 — the battery extended through the +X wall
  (caught by the bounding-box check). The v2 inner enclosure was enlarged to **140×80** and the layout
  was reorganized: front bay = board + MQ-2 (front-wall ventilation); rear bay = WAGO (left) + 18650 (right).
- Lid: a **DHT11 grille opening** was added (assumed dimensions); the **buzzer hole** is parametric but disabled by default.
- End walls were retained on the battery holder to prevent the cell from sliding.
- Historical v2 files were moved to `../archive/asset-aydem-v2/`; this directory now points to the current Node v1 design.

## Summary of dimension sources

The three repository documents (`docs/ASSET_2.0_PINOUT*.md`, `docs/PROJECT_HANDOVER.md`)
do **not include** enclosure outer dimensions or hole diameters; therefore, the v2 sources are marked
as parametric DRAFTS. The source of each historical parameter is documented in the archived
source `../archive/asset-aydem-v2/asset_node_enclosure_v2.scad` and in the assumptions table above.
