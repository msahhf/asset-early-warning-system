# Node v3 — içi boş kutu + vidalı kapak

İki düğüm (Node #1 ve Node #2) için aynı kutu iki kez basılır.
Taban içi boş; içeride **yalnızca 4 köşe vida kulesi** ve **USB-C geçme yuvası** var. Parçaları kullanıcı kendi yapıştırır.

Tasarım `node-v1/` sürümünün sadeleştirilmiş, küçültülmüş ve vidalı hâlidir; `node-v1/` tarihsel referans olarak kalır.

## Dosyalar

| Dosya | Açıklama |
|---|---|
| `node_v3_kutu.scad` | OpenSCAD kaynak (`part = "base" \| "lid" \| "assembly" \| "exploded"`) |
| `node_v3_base.stl` | Taban — doğrudan baskıya hazır |
| `node_v3_lid.stl` | Kapak — doğrudan baskıya hazır |
| `renders/` | Önizleme görselleri (`base_iso`, `base_top`, `lid_top`, `exploded_iso`, `assembly_iso`, `usb_wall`) |

## Ölçüler (tam sayı mm)

| Ölçü | Değer |
|---|---|
| Dış ölçüler (L × G × Y) | **186 × 126 × 62** |
| İç hacim | 180 × 120 × 56 |
| Duvar / taban / kapak kalınlığı | 3 / 3 / 3 |
| Dış köşe yarıçapı | 6 |
| Taban (STL z) | 0…59 |
| Kapak (STL z) | 59…62 (düz plaka, 3 mm) |

> Eski v1 kutu 215,8 × 128,8 × 49,8 mm, ilk sade tasarım 240 × 152 × 70 mm idi.
> Şimdi parçaların gerçek boyutuna + 2–3 cm pay ile **186 × 126 × 62 mm**.
> 186 mm uzunluk 220 mm yatakta rahat basılır.

## Vida bağlantısı

- **4 adet M3 vida** (kendinden kılavuzlu / self-tapping, uzunluk ~14–16 mm).
- Vida kuleleri: köşelerden 8 mm içeride, Ø8 mm, tabandan kapak düzlemine (z=59) kadar.
- Tabanda pilot delik: **Ø2,6 mm, 12 mm derin** (kör, tabana inmez).
- Kapakta geçiş deliği: **Ø3,3 mm** + vida başı için **Ø6,6 mm, 2 mm havşa**.

## USB-C geçme yuvası (x=0 duvarı, orta)

Deneyap Kart yatay (pimler yukarı) ve USB-C ucu bu duvara bakacak şekilde yerleştirilir.
Kartın USB ucundaki yuvarlak kenarlar **duvarın içindeki 26,6 mm'lik yuvaya** girer; kart kendiliğinden hizalanır.

| Öğe | Ölçü |
|---|---|
| Duvar içi takviye bloğu | 4 mm kalın (x 3…7), 34 mm geniş, 16 mm yüksek |
| Kart geçme yuvası | **26,6 mm geniş × 3,0 mm yüksek**, 4 mm derin (kart eni 25,4 mm) |
| Kablo açıklığı (duvar + blok) | **14 mm geniş × 10 mm yüksek**, taban hizasından başlar |
| Yuva merkezi | y = 63 (duvar ortası) |

Kart bu yuvaya sürüldüğünde kartın ucu duvarın iç yüzüne (x=3) kadar girer; USB-C konnektörü açıklığın tam karşısına gelir.

## Kapak açıklıkları — yalnızca bunlar

Merkez koordinatları kapağın dış köşesinden (x 0…186, y 0…126):

| Öğe | Merkez (x, y) | Açıklık |
|---|---|---|
| MQ-2 | (112, 30) | Ø26 delik + 4 yönde 11 × 2,8 kanal (±15, ±12) |
| DHT11 | (150, 30) | 5 paralel kanal 13 × 2,4, aralık 5 mm (x = 140…160) |
| LED | (140, 50) | Ø6,2 |
| Buzzer | (160, 50) | 3×3 ızgara, Ø2,2, aralık 4 mm (x, y = 152…168 / 42…58) |

Taban yan duvarı: **ön duvarda (y=0)** MQ-2 için 5 dikey yarık (3 × 24 mm, z 10…34, x merkezleri 100, 106, 112, 118, 124).

## Önerilen iç yerleşim (yapıştırma kılavuzu)

Kapak delikleri bu yerleşime göre açıldı; parçaları bu konumlara yapıştırın:

| Parça | Konum (x, y) | Not |
|---|---|---|
| Deneyap Kart 1A | x 3…66,5 · y 50,3…75,7 | USB ucu x=3 duvarındaki yuvada |
| Küçük breadboard (82×55, 400 delik) | x 90…172 · y 4…59 | MQ-2, DHT11, LED, buzzer üstüne |
| MQ-2 modülü (breadboard üstü) | sensör merkezi (112, 30) | Kapak deliğinin tam altı |
| DHT11 | merkez (150, 30) | MQ-2'den uzakta |
| LED | (140, 50) | |
| Buzzer | (160, 50) | |
| 4×AA pil yuvası (~65×60) | x 88…153 · y 63…123 | Sağ-ön bölge |
| 3× WAGO 221-415 | x 14…74 · y 80…110 | Sol-arka bölge; klemensler yatık/rahat |

İçeride yükseklik 56 mm: breadboard (8,5) + MQ-2 başlığı (~25) → ~34 mm; üstte ~22 mm boşluk kalır (WAGO ve kablo rahat sığar).

## Pil boyutu karşılaştırması (4×AA vs Li-Po)

| | 4×AA yuva (2×2 tipik) | 1S Li-Po paket (PX103450) |
|---|---|---|
| Boyut (mm) | ~60 × 55 × 15 | 52 × 34 × 10,2 |
| Hacim | ~50 cm³ | ~18 cm³ (~1/3) |
| Ağırlık (dolu) | ~100–120 g | ~35 g |
| Gerilim | 6,0 V (yeni) → 4,4 V (bitik) | 4,2 V (dolu) → 3,0 V (bitik) |
| Şarj | Yok (elle değiştirilir) | Kart üzerindeki MCP73831 ile USB-C'den |

Li-Po kullanılırsa kutu içinde pil bölgesi küçülür; bu kutu yine de rahatça yeter.

## Baskı ayarları

- Malzeme: MQ-2 ısıtıcısı çevresinde **PETG** tercih edilir; PLA'da sensör başlığı plastiğe değmemeli.
- Nozzle 0,4 mm, katman 0,20 mm, 3 çevre, 4–5 üst/alt, %15–20 gyroid dolgu.
- **Taban:** dış taban yatağa, içi yukarı. Destek gerekmez.
- **Kapak:** düz yüzü yatağa (delikler yukarı). Destek gerekmez.
- Vida kulelerinin pilot delikleri baskıda dolabilir; M3 vidayı ilk çevirmede yavaş ve düz çevirin.

## Doğrulama

Her iki STL de Trimesh ile kontrol edildi: tek gövde, su sızdırmaz (watertight), taban z=0 düzleminde.

| Mesh | Sınır kutusu (mm) | Hacim |
|---|---|---|
| `node_v3_base.stl` | 186 × 126 × 59 | ≈ 170 cm³ |
| `node_v3_lid.stl` | 186 × 126 × 3 | ≈ 67 cm³ |

Yeniden üretmek için:

```bash
openscad -o node_v3_base.stl -D 'part="base"' node_v3_kutu.scad
openscad -o node_v3_lid.stl  -D 'part="lid"'  node_v3_kutu.scad
```
