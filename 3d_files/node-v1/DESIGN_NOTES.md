# AssetAydem Node v1 enclosure — design notes

> **Tarihsel sürüm.** Güncel baskı tasarımı `../node-v3-sade/` (içi boş sade kutu + kapak, tam sayı ölçüler, 240 × 152 × 70 mm). Bu klasördeki v1 iç yapılı (breadboard tutucu, WAGO yuvaları, vida kuleleri) tasarımı korunur; referans amaçlıdır.

One parametric enclosure is intended to be printed twice, for Node #1 and Node #2. The board target is Deneyap Kart 1A **v1** (ESP32-D0WD-V3); this is not the v2 ESP32-S3 board. The design uses the existing breadboard wiring layout as a placement reference and does not change electronics or firmware.

## Deliverables

- `node_v1_enclosure.scad`: editable OpenSCAD source; `part` accepts `base`, `lid`, `inside`, `assembly`, or `exploded`.
- `node_v1_base.stl`, `node_v1_lid.stl`: separate print meshes.
- `node_v1_assembly.step`: assembly reference with the official board STEP geometry and simplified component envelopes. Components whose exact purchased variant is unknown are labeled as reference envelopes; this STEP is for layout review, not a fully detailed manufacturing model.
- `reference/deneyap-kart-1a-v1-official.step`: official board model used for assembly alignment.
- `renders/`: top layout, side, closed-case, and isometric/exploded illustrations.

## Dimensional references and confidence

| Part | Source dimension / current CAD envelope | Confidence and note |
|---|---|---|
| Deneyap Kart 1A v1 | 63.50 × 25.40 × 15.70 mm | Manufacturer documentation and official STEP. The official STEP geometry is included. [Deneyap documentation](https://www.deneyapkart.org/docs/deneyap-kart-1a), [official STEP](https://cdn.deneyapkart.org/media/upload/userFormUpload/SK8Spuor6H3o40tonT3iN1aBsj49B95V.STEP) |
| 830-point breadboard | CAD tray 170.5 × 60 mm; reference model 165.1 × 54.6 × 8.5 mm | BB830 example dimensions, not verified against the user's board. [BusBoard BB830 datasheet](https://www.mouser.com/datasheet/2/268/BPS-DAT-%28BB830%29-Datasheet-1839220.pdf) |
| MQ-2 module/head | 45 × 27 mm board envelope; 25 mm top vent; 35 mm assumed total head envelope | Exact purchased module variant is unverified. 40 × 21 mm is only the Waveshare variant. [Waveshare MQ-2](https://www.waveshare.com/product/modules/mq-2-gas-sensor.htm) |
| DHT11 | 16 × 20 × 12 mm allowance | Bare package drawing is approximately 12 × 15.5 × 5.8 mm; project may instead use a module. Both the actual module type and its dimensions are unverified. [Aosong DHT11 manual](https://www.aosong.com/userfiles/files/media/dataSheet/DHT11%20Humidity%20Temperature%20Sensor%20（A1）.pdf) |
| Active buzzer | CAD envelope Ø16 × 14 mm | Current replacement buzzer's model/dimensions remain unknown. This is a roomy placeholder, not a confirmed part size. |
| LED | 5 mm body; 6.2 mm lid opening and 7.2 mm light-pipe bore | Nominal LED size is from the project inventory; exact LED body and lead orientation should be checked. |
| WAGO | Three 221-415 pockets, each 19.6 × 31.2 mm; nominal connector envelope 18.3 × 29.8 × 8.15 mm | Quantity 3 follows the user's inventory update. [WAGO 221-415 product/CAD](https://www.wago.com/global/installation-terminal-blocks-and-connectors/splicing-connector-with-levers/p/221-415) |
| Battery | Tray 56 × 38 × 14 mm; reference pouch 52 × 34 × 10.2 mm | PX103450, 3.7 V, 1800 mAh from the user. The cited manufacturer sheet lists a 52 × 34 × 10.2 mm pack for one revision; exact pack revision/PCM geometry should be verified. [Power-Xtra datasheet](https://www.power-xtra.com/uploads/content/900869503027-dspdf.pdf?v=1561029945) |

The buzzer and sensor envelope uncertainty is deliberate. Do not treat their placeholder geometry as evidence that a specific unit fits. MQ-2 ventilation includes a large lid opening and sidewall slots; preserve clearance around its heated metal sensing can. The DHT has separate lid slots and is spaced away from the MQ-2 heater. WAGO levers remain open from above. The USB opening is on the board end; the antenna end is kept away from battery and WAGO pieces.

## Layout and dimensions

The base inner plan is 211 × 124 mm, with a 2.4 mm wall/floor and 45 mm internal wall height. Outside footprint is 215.8 × 128.8 mm; closed overall height is 49.8 mm including the lid. The enclosure is intentionally a shallow rectangular electronics tray rather than a compact closed box: it accommodates the long breadboard and three full-size 221-415 connectors without stacking them.

The breadboard is retained by a low perimeter guide and two tie slots so it can be secured with cable ties without covering the terminal rows. The board rests on narrow edge rails; no undocumented board mounting holes are assumed. Four corner bosses accept M3 self-tapping screws using 2.6 mm pilot holes. Lid skirt clearance is parameterized at 0.35 mm per side. These values are starting print tolerances and may need adjustment for printer/material calibration.

## Fit and validation status

OpenSCAD renders were generated for layout and visual review. Both STL meshes were parsed with Trimesh: each is one connected component and watertight. The base mesh bounding box is approximately 215.8 × 128.8 × 47.4 mm (the model origin extends 2.4 mm below the inner floor); lid mesh is approximately 215.8 × 128.8 × 23.4 mm including the 21 mm LED light tube below the cover. The cover's normal lid plate is 2.4 mm thick.

The official board STEP was placed in the assembly STEP. Non-board parts in STEP are envelope proxies. A CAD overlap check can only validate these assumed envelopes; the exact breadboard, MQ-2 module, DHT variant, buzzer, WAGO quantity/model, battery revision, cable exits, and actual wiring have not been physically measured or assembled in this case. Therefore this is a CAD-complete fit prototype, not a confirmed fit-tested production enclosure. Check a first print and actual parts before making the second copy if any envelope differs.

The model's 215.8 mm long footprint nominally fits a 220 mm bed, leaving only about 2.1 mm per side before any brim. Check printer usable area and bed clips; use a skirt or small mouse ears rather than a full brim if the build plate is exactly 220 mm.
