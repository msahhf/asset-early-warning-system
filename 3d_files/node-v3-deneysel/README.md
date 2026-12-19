# Node v3 DENEYSEL v3 — V1 Micro-B, 186×140×62

Deneyap Kart 1A **V1 (Micro-B / ESP32-WROVER-E)** için güncellenmiş deneysel kutu. V2 Type-C dock’u kullanılmaz. Dış ölçü **186×140×62 mm** (WAGO/kablo servis alanı için derinlik 126→140 mm). Taban içi boş; kullanıcı komponentleri kendi yerleştirir.

## Sade tasarım vurguları

- **Ön yüzde iki açıklık:** MQ-2 Ø21 + DHT11/buzzer için 26×22 mm ızgara (4 eşit 5 mm bölme, 3 adet 2 mm dikey bar).
- **Kapakta sensör/havalandırma deliği yok:** yalnızca 4 M3 vida deliği ve gömme **“Boli Bolingoli Mbombo”** yazısı.
- **Micro-B dock:** V1 kartının USB ucundaki oyuklara oturan kılavuz tırnaklar; dış duvarda **18×13×1,5 mm** çevre cebi (duvar 1,5 mm’ye inceltilir), içinde **13×7,5 mm** kablo açıklığı.
- **Kart yukarıda:** PCB altı **z=12,9**, üstü **z=14,5**; JST fişi için tabana **~4,26 mm** boşluk. Arka post yok; orta alan boş, kart arkası serbest (kullanıcı silikon/destek koyar).
- **Vida kuleleri sade:** Ø8 mm boss + Ø2,6×12 mm pilot; gusset yok.
- **KCD1-B1 anahtar:** gövde 19×13, bezel 21×15; dış geçiş **19,6×13,6 mm**, iç yuva 21,5×15,5×1,8 mm, dış dudak 1,2 mm.

## Dosyalar

| Dosya | Açıklama |
|---|---|
| `node_v3_kutu.scad` | OpenSCAD kaynak (`part = "base" \| "lid" \| "assembly" \| "exploded"`) |
| `node_v3_base.stl` | Taban — baskıya hazır |
| `node_v3_lid.stl` | Kapak — baskıya hazır |
| `renders/` | `base_iso`, `base_top`, `lid_top`, `assembly_iso`, `exploded_iso`, `usb_dock`, `usb_wall`, `interior_layout` |
| `gcode/` | Eski/legacy Prusa MK4 PETG/PLA G-code (önceki geometri) |
| `hocayagonderdiklerim/` | **Güncel final PLA G-code + istatistikler + AYARLAR.md** |

## Ölçüler (mm)

| Ölçü | Değer |
|---|---|
| Dış ölçü | **186 × 140 × 62** |
| İç ölçü | **180 × 134 × 56,5** |
| Duvar / taban / kapak plakası | 3 / 3 / 2,5 (+3 içe dudak) |
| Dış köşe yarıçapı | 6 |
| Taban (STL) | 186×140×59,5, z 0…59,5 |
| Kapak (STL) | 186×140×5,5 (2,5 plaka + 3 dudak), z 0…5,5 |

## Vida bağlantısı

- **4× M3×12 vida** (kendinden kılavuzlu; vida türü/boyu aynı kaldı).
- Boss: Ø8 mm, köşelerden 8 mm içeride, z=3…56 (üst kot z=56); **gusset yok**.
- Pilot: **Ø2,6×12 mm** (kör, z=44…56).
- Kapak: **Ø3,3 mm geçiş + Ø6,9×1,87 mm düz gömme cebi** (q-hub tarzı; 90° havşa değil).

## Micro-B dock (x=0 duvarı, merkez y=38)

Deneyap Kart 1A **V1** yatay ve **pimler yukarı** (bileşenler aşağı) yerleştirilir; kart kapak açıkken yukarıdan kanala iner.

| Öğe | Değer |
|---|---|
| PCB | 25,414 × 63,5 × 1,6 mm |
| Kart konumu | x 3…66,5 · y 25,3…50,7 · PCB z 12,9…14,5 |
| Kanal | 26,6 mm geniş, 5 mm derin, x=3…8, y=24,7…51,3 |
| Ön destek rafları | x 3…8, z 10,9…12,9; y 24,5…28,3 ve 47,7…51,5 |
| Kılavuz tırnakları | y 26,438 / 49,562; z 3…14,5; x 4,45…5,90; genişlik 1,45, uç R0,725 |
| V1 yan oyukları | **2,25 mm geniş (1,05…3,30), 2,27 mm derin, R1,125**; tırnak/oyuk boşluğu **0,4 mm/yan** |
| Micro-B açıklığı | **13×7,5 mm**, z 8,125…15,675, merkez z=11,925 |
| Dış çevre cebi | **18×13×1,5 mm** (dış yüzden); duvar burada 1,5 mm kalır |
| Ön iç duvara | 22,3 mm |
| Ön sol boss/gusset–USB bloğu | **3 mm** (gusset yok; boss silindiri ile blok arası 9 mm) |
| Arka destek | Yok — orta alan boş; kart arkası serbest |

Micro-B konnektörü z 10,325…13,525’te, 13×7,5 açıklığın içinde kalır. Dış çevre cebi fiş/overmoldun duvara gömülmesini ve fiş ucunun konnektöre rahat yetişmesini sağlar.

## Ön yüz açıklıkları (y=0)

| Sıra | Öğe | Merkez (x, z) | Açıklık |
|---|---|---|---|
| 1 | MQ-2 sensör başı | (103, 22) | **Ø21** (x 92,5…113,5) + 4 tutma pimi (q-hub: Ø2,8, içe 4,59 mm) |
| 2 | DHT11 + buzzer ızgarası | (143, 24) | **26×22 mm** dikdörtgen (x 130…156, z 13…35), 4 eşit 5 mm bölme, 3 adet 2 mm bar |

- MQ-2 metal gövde Ø19,0±0,2 mm; Ø21 ≈0,9 mm radial temizleme; alt pim–delik boşluğu ~0,8 mm.
- MQ-2 x=103 (ızgaradan 16 mm uzak). 4 tutma pimi q-hub ölçüsünde: Ø2,8 × 4,59 mm, açıklık merkezine göre dx=±7,65, dikey -10,15/+17,15 (z 11,85 / 39,15).
- Izgara: yükseklik 22 mm (z 13…35), x 26 mm; 4 eşit bölme (5 mm), 3 adet 2 mm bar (x=136/143/150, z=12…36). DHT11 x=133 ve buzzer x=147 arkada.
- Kapak q-hub tarzı: tam boy üst plaka 186×140×2,5 (z 59,5…62) + içe giren dudak 179×133×3 (z 56,5…59,5, 0,5 mm/yan boşluk). Vida kuleleri üstü z=56; baş gömme cebi Ø6,9×1,87.
- **Kapakta sensör/havalandırma deliği yoktur.**

## Güç anahtarı (KCD1-B1, x=0 duvarı)

- Merkez y=88, z=12; gövde 19×13, bezel 21×15.
- Dış geçiş **19,6×13,6 mm** (z 5,2…18,8); dış dudak 1,2 mm.
- İç yuva **21,5×15,5×1,8 mm** (z 4,25…19,75). Bezel dış yüzeye oturur; snap tırnakları iç yuvada kilitlenir.
- Anahtar gövdesi x≤23; pil x=28’den başlar (5 mm boşluk).

## Önerilen iç yerleşim

| Parça | Konum (x, y) | Not |
|---|---|---|
| Deneyap Kart 1A V1 | x 3…66,5 · y 25,3…50,7 | Micro-B y=38; tırnaklar oyuklarda |
| Küçük breadboard 82×55 | **x 90…172 · y 12…67** | MQ-2 pimlerinden uzak dursun diye geriye çekilir; eski y4…59 çakışır |
| MQ-2 modülü | sensör merkezi **x=103, z=22** | Ön duvardaki 4 tutma piminde (breadboard'a takılmaz); header yukarı |
| DHT11 | x=133 | Izgara arkasında |
| Buzzer | x=147 | Izgara arkasında |
| Li-Po pil (Micron 103450 50×34) | **x 28…78 · y 75…109** | Anahtardan 5 mm uzak |
| 3× WAGO 221-415 | **x 83…143 · y 98…128** | Arka servis payı ~9 mm |

İç yükseklik 56,5 mm; MQ-2 PCB üst kenarı ~z=41,5, kapak altı z=59,5 → header/jumper için **~18 mm** boşluk. Breadboard üstü z=11,5; MQ-2'nin altına girmiyor.

## Pil sistemi

**4×AA / 1N4007 / alkalin pil YOKTUR.**

| Bileşen | Model | Adet | Link |
|---|---|---|---|
| Li-Po pil | **Micron 103450 3.7 V 2000 mAh** | **3** | https://www.trendyol.com/micron/103450-3-7v-2000mah-li-polymer-li-po-sarj-edilebilir-pil-lityum-polimer-batarya-p-1165210138 |
| Konnektör | **JST-PH 2.0 2 pin kablolu dişi** | **4** | https://www.motorobit.com/jst-ph-20-2-pin-kablolu-disi-konnektor |
| Anahtar | **KCD1-B1 on/off** | **4** | https://www.motorobit.com/kcd1-b1-onoff-anahtar |

- Bağlantı: pil kırmızı (+) → **KCD1-B1 anahtar** → JST-PH Pin 1 (VBAT); siyah (−) → Pin 2 (GND). Şarj: kart üstü **MCP73831**, USB’den. TP4056 gerekmez.
- Polariteyi ilk takıştan önce multimetreyle doğrula.
- Pil yüzdesi (Seçenek A): VBAT → 100 kΩ → **A1 (GPIO5, ADC1_CH4)** → 100 kΩ → GND + 100 nF; 1:2 oran; firmware 16 örnek ortalar, `analogReadMilliVolts()×2` ve 1S Li-Po eğrisi (4,20 V %100 … 3,30 V %0). Ölçüm deşarjdayken anlamlıdır; anahtar kapalıyken A1≈0 V → %0.

## Baskı ayarları

- 0,4 mm nozul, **0,20 mm** katman, 3 duvar, 4 üst/4 alt, %15 grid, **5 mm brim (outer_only)**, destek yok.
- Final gcode **PLA 220/60 °C**; alternatif PETG 245/85 °C.
- **Taban:** dış tabanı yatağa, içi yukarı. **Kapak:** yüzüstü (plaka yatağa, dudak yukarı), desteksiz.
- Vida pilotları baskıda daralabilir; M3 vidayı yavaş ve düz çevir.

### Prusa MK4 G-code (güncel final PLA)

Klasör: `hocayagonderdiklerim/`

| Parça | Katman | Süre | Filament |
|---|---:|---:|---:|
| Taban (`node_v3_base_prusa-mk4_02mm_pla.gcode`) | 297 | **5 sa 19 dk 59 sn** | 175,9 g |
| Kapak (`node_v3_lid_prusa-mk4_02mm_pla.gcode`) | 27 | **1 sa 57 dk 26 sn** | 63,4 g |

- Toplam: **≈7 sa 17 dk / 239,3 g PLA**.
- G-code: OrcaSlicer 2.5.4, Prusa MK4 0.4 mm nozul, `0.20mm Standard @MK4`, `Generic PLA @Prusa MK4`; 0,20 mm katman, 3 duvar, 4 üst/alt, %15 grid, destek yok, 5 mm brim, 220/60 °C, `filament_density=1.24`.
- MK4 yatağı 250×210 mm; 186×140 parça tek tek sığar (iki taban yan yana 140+140=280 > 210).
- `gcode/` klasöründeki PETG/PLA dosyaları **önceki geometriye** aittir (legacy); güncel STL'lerle kullanılmaz.

## Doğrulama

| Mesh | Sınır kutusu (mm) | Hacim | Durum |
|---|---|---|---|
| `node_v3_base.stl` | 186 × 140 × 59,5 (z 0…59,5) | **191,89 cm³** | watertight, tek gövde |
| `node_v3_lid.stl` | 186 × 140 × 5,5 (z 0…5,5; baskıda plaka z0…2,5 + dudak yukarı) | **68,24 cm³** | watertight, tek gövde |

- V1 resmî STL ile FreeCAD kesişim: PCB **0**, Micro-B konnektör **0**, JST konnektör **0**.
- Micro-B konnektör z 10,325…13,525; 13×7,5 açıklık z 8,125…15,675; dış çevre cebi 18×13×1,5.
- JST tabana **4,265 mm**; kılavuz tırnakları V1 oyuklarında **0,4 mm/yan**; raflar PCB altı z=12,9.
- V1 oyukları: 2,25 mm geniş (1,05…3,30), 2,27 mm derin, R1,125; tırnak 1,45 mm geniş, R0,725, merkezler y=26,438/49,562; 0,4 mm/yan boşluk.
- Dört köşe boss + Ø2,6×12 pilot; gusset yok; arka post yok.
- Dış V kanalı; kapak Ø6,9×1,87 düz gömme cebi; logo merkezi y=70.

Yeniden üretmek için:

```bash
openscad -o node_v3_base.stl -D 'part="base"' node_v3_kutu.scad
openscad -o node_v3_lid.stl  -D 'part="lid"'  node_v3_kutu.scad
```
