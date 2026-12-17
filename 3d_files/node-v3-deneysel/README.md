# Node v3 DENEYSEL — USB-C kanalı sağa alınmış varyant (anahtar sade konumunda)

DENEYSEL varyant: **anahtar sade sürümdeki yerinde kaldı (y=32, z=22)**; Deneyap kartın USB-C kanalı/açıklığı **y=63 → y=88**'e (+25 mm) taşındı. Anahtar kesimi ile USB kanalı arası **~33 mm** (duvar açıklığı ile ~39 mm; sade sürümde kanal arası ~8 mm). Kablo fişi payı için USB duvar açıklığı **14×10 → 16×11 mm** büyütüldü. Diğer her şey `node-v3-sade/` ile aynıdır; asıl klasör bozulmadı. (Daha önceki anahtar y=18 varyantı git geçmişinde `6ca6c18` commit'indedir.)
Taban içi boş; içeride **yalnızca 4 köşe vida kulesi** ve **kılavuz tırnaklı USB-C kanalı** var. Parçaları kullanıcı kendi yapıştırır.

Tasarım `node-v1/` sürümünün sadeleştirilmiş, küçültülmüş ve vidalı hâlidir; `node-v1/` tarihsel referans olarak kalır.
Görsel dil, q-hub referansındaki **minimalist, büyük düz yüzeyli, az sayıda temiz yuvarlak açıklıklı** çizgiden hafifçe esinlenir; teknik test cihazı görünümünden uzaklaştırılmıştır.

## Sade tasarım vurguları (baskı süresini artırmaz)

- **Taban dış çevresinde V gölge kanalı:** 1,2 mm derinlik, 2,4 mm yükseklik (z 55,3…57,7), 45° V profil — 0,2 mm katman basamaklarıyla kendinden destekli, kapak hattını ince bir gölgeyle ayırır.
- **Kapakta 1 mm basamaklı üst çerçeve:** alt 1,5 mm tam boy, üst 1,5 mm kenardan 1 mm içeride; katmanlı, temiz görünüm.
- **Kapak üstünde gömme takım adı "Boli Bolingoli Mbombo":** 0,4 mm derinlik (0,20 mm katmanda tam 2 katman), dış ölçüyü değiştirmez.
- **Ön yüzde yalnızca üç açıklık (yan yana, hafif aralıklarla, aynı z hizasında):** MQ-2 sensör başı Ø24, DHT11 hava girişi Ø8, buzzer ses/hava çıkışı Ø10; kenar aralıkları 5 mm.
- **Kapakta sensör/havalandırma deliği yok:** MQ-2, DHT11, buzzer ve LED için kapak delikleri kaldırıldı; kapakta yalnızca 4 M3 vida deliği var.
- **İki ton renk (isteğe bağlı):** taban antrasit, kapak açık gri. Tek filamentle de basılabilir; iki renk süre eklemez.

## Dosyalar

| Dosya | Açıklama |
|---|---|
| `node_v3_kutu.scad` | OpenSCAD kaynak (`part = "base" \| "lid" \| "assembly" \| "exploded"`) |
| `node_v3_base.stl` | Taban — doğrudan baskıya hazır |
| `node_v3_lid.stl` | Kapak — doğrudan baskıya hazır |
| `renders/` | Önizleme görselleri (`base_iso`, `base_top`, `lid_top`, `exploded_iso`, `assembly_iso`, `usb_wall`, `usb_dock`) |

## Ölçüler (tam sayı mm)

| Ölçü | Değer |
|---|---|
| Dış ölçüler (L × G × Y) | **186 × 126 × 62** |
| İç hacim | 180 × 120 × 56 |
| Duvar / taban / kapak kalınlığı | 3 / 3 / 3 |
| Dış köşe yarıçapı | 6 |
| Taban (STL z) | 0…59 |
| Kapak (STL z) | 0…3 (düz plaka, 3 mm; yatağa düz basılır) |

> Eski v1 kutu 215,8 × 128,8 × 49,8 mm, ilk sade tasarım 240 × 152 × 70 mm idi.
> Şimdi parçaların gerçek boyutuna + 2–3 cm pay ile **186 × 126 × 62 mm**.
> 186 mm uzunluk 220 mm yatakta rahat basılır.

## Vida bağlantısı

- **4 adet M3 vida** (kendinden kılavuzlu / self-tapping, uzunluk ~14–16 mm).
- Vida kuleleri: köşelerden 8 mm içeride, Ø8 mm, tabandan kapak düzlemine (z=59) kadar.
- Tabanda pilot delik: **Ø2,6 mm, 12 mm derin** (kör, tabana inmez).
- Kapakta geçiş deliği: **Ø3,3 mm** + vida başı için **Ø6,6 mm, 2 mm havşa**.

## USB-C kanalı + kart oyuğuna oturan kılavuz tırnaklar (x=0 duvarı, DENEYSEL: y=88)

Deneyap Kart yatay (pimler yukarı) ve USB-C ucu bu duvara bakacak şekilde yerleştirilir.
**Kapak açıkken kart yukarıdan kanala indirilir** (yana sürülmez).

Kartın USB ucundaki iki yan oyuk, resmî **Deneyap Kart 1A v2 STEP** modelinden ölçüldü
(kart 25,4 × 63,5 × 1,6 mm, köşe R1):

- Yan oyuklar USB ucu kenarından **1,8…4,2 mm** mesafede, her iki kenarda.
- Oyuk derinliği kenardan **2,4 mm**, dip yarıçapı **R1,2** (2,4 mm ağız, 1,2 mm dik + R1,2 yay).
- Kartın aynı oyukları arka uçta da var; kutu yalnızca USB ucundaki iki oyuğu tutar.

Kutu tarafındaki kılavuz tırnaklar bu oyuklara **0,2 mm boşlukla** oturur:

| Öğe | Ölçü |
|---|---|
| Kanal | **26,6 mm geniş**, 5 mm derin (x 3…8), üstten tamamen açık (kart eni 25,4 mm) |
| Duvar içi takviye | 34 mm geniş, 16 mm yüksek; kanalın iki yanında 3,7 mm'lik sütunlar |
| Kılavuz tırnak profili | **2,0 mm geniş** (oyuk 2,4 − 2×0,2), **R1,0** yuvarlak uç (oyuk R1,2 − 0,2), 4,0 mm yüksek |
| Tırnak konumu | duvar iç yüzünden x **5…7** (oyuk 4,8…7,2), merkez hattından y **±10,5…±11,5** |
| Kablo/konnektör açıklığı | **16 mm geniş × 11 mm yüksek (DENEYSEL kablo fişi payı; sade 14×10)**, taban hizasından (z 3…14), duvar boyunca |
| Kanal merkezi | **y = 88 (DENEYSEL)**; sade sürümde y = 63 |

Kart kanala indiğinde PCB tabana (z=3) oturur; PCB ucu duvarın iç yüzüne (x=3) kadar gelir ve
USB-C konnektörü duvar açıklığının tam karşısına düşer. Tırnaklar oyukların içinde kaldığı için
kart x/y yönünde kendiliğinden kilitlenir. Kaynakta doğrulandı: kartın STEP'ten çıkarılan
dış hattı ile tabanın kesişimi **0 mm³**; 1 mm x veya 0,4 mm y kaydırınca tırnaklara çarpar.

**Deneysel konum toleransları (y=88):** kart y 75,3…100,7; kanal y 74,7…101,3. Kanal 26,6 mm
(kart 25,4 mm) → **her yanda 0,6 mm boşluk**; kılavuz tırnak/oyuk boşluğu 0,2 mm. Arka iç duvara
22,3 mm, arka köşe vidasına 13,3 mm (takviye bloğuna 9 mm), anahtar kesimine 33,1 mm mesafe var.
Kart yukarıdan sorunsuz iner; USB-C fişi 16×11 duvar açıklığından rahat geçer.

## Açıklıklar — yalnızca bunlar

**Ön yüz (y=0 duvarı):** yan yana, hafif aralıklarla ve aynı z hizasında üç açıklık. Merkezler
duvarın dış köşesinden (x 0…186; z tabandan 0…59):

| Sıra | Öğe | Merkez (x, z) | Açıklık | Kenar aralığı |
|---|---|---|---|---|
| 1 | MQ-2 sensör başı | (112, 22) | **Ø24** yuvarlak (x 100…124) | — |
| 2 | DHT11 hava girişi | (133, 22) | **Ø8** yuvarlak (x 129…137) | 5 mm |
| 3 | Buzzer ses/hava çıkışı | (147, 22) | **Ø10** yuvarlak (x 142…152) | 5 mm |

- MQ-2 baş açıklığı Ø24'tür; ~Ø19,5 mm'lik sensör başı 2 mm'den fazla boşlukla geçer, ızgara/çubuk yoktur.
- Üç açıklık da desteksiz basılır (duvar içine dikey olmayan yuvarlak delik değil, yatay yönde silindirik kesim; köprüleme gerekmez).
- **Kapakta hiçbir sensör/havalandırma açıklığı yoktur** (eski MQ-2 Ø26, DHT11 3 × Ø5, LED çerçevesi ve buzzer halkası kaldırıldı). Kapakta yalnızca 4 köşe M3 vida geçiş deliği/havşası ve gömme "Boli Bolingoli Mbombo" yazısı bulunur.
- **USB-C duvar açıklığı** (**16 × 11 — DENEYSEL kablo fişi payı**, x=0 duvarı), **4 × M3 vida deliği** ve **güç anahtarı kesimi** mekanik zorunlu açıklıklardır; sensör açıklığı sayılmaz.

### Güç anahtarı (KCD1-B1, opsiyonel ama tavsiye)

- Kesim: **x=0 duvarında, USB kanalının solunda (sade konumu)** — 19,2 × 13 mm panel açıklığı (**merkez y=32**, z=22). USB-C kanalı y=88'e taşındığı için anahtar ile kanal arası **~33 mm** (duvar açıklığı ile ~39 mm).
- Bağlantı: pil **kırmızı (+) kablo → anahtar → JST-PH Pin 1 (VBAT)**; siyah (−) doğrudan Pin 2 (GND).
- Anahtar **kapalı (iletimde)** iken USB-C takılıysa kart şarj eder; **açık** iken pil tamamen ayrıdır (USB-C kartı yine çalıştırır ama şarj etmez).
- Gövde içeri ~20 mm girer; kesim merkezi z=22 olduğu için pilin (z≈3…13) üzerinde kalır, çakışma olmaz.

## Önerilen iç yerleşim (yapıştırma kılavuzu)

Ön yüz açıklıkları bu yerleşim esas alınarak konumlandırıldı; parçaları bu konumlara yapıştırın (üstten görünüm: [interior_layout.png](renders/interior_layout.png)):

| Parça | Konum (x, y) | Not |
|---|---|---|
| Deneyap Kart 1A | x 3…66,5 · **y 75,3…100,7** | USB ucu x=3 duvarındaki kanalda (y=88), tırnaklar oyuklarda |
| Küçük breadboard (82×55, 400 delik) | x 90…172 · y 4…59 | MQ-2, DHT11, buzzer üstüne |
| MQ-2 modülü (breadboard üstü) | sensör merkezi (112, 30) | Ön MQ-2 açıklığı x=112 hizasında |
| DHT11 | merkez (150, 30) | Ön hava girişi x=133; sensör bölgesine yakın |
| Buzzer | (160, 50) | Ön ses çıkışı x=147; buzzer bölgesine yakın |
| Pil bölgesi (Micron 103450 Li-Po, 50×34) | x 20…70 · y 10…44 | Kartın altı/önü; anahtar kablosu kısa kalır |
| 3× WAGO 221-415 | **x 80…140 · y 88…118** | Kartın sağında (çakışmaz); klemensler yatık/rahat |

İçeride yükseklik 56 mm: breadboard (8,5) + MQ-2 başlığı (~25) → ~34 mm; üstte ~22 mm boşluk kalır (WAGO ve kablo rahat sığar).

## Pil boyutu karşılaştırması (4×AA vs Li-Po)

| | 4×AA yuva (2×2 tipik) | Robotistan 1500 mAh 45C (X5C 2.0) | **Micron 103450 2000 mAh (seçilen)** |
|---|---|---|---|
| Boyut (mm) | ~60 × 55 × 15 | 73 × 35 × 10 | 50 × 34 × 10 (103450 kılıf) |
| Hacim | ~50 cm³ | ~26 cm³ | ~17 cm³ |
| Ağırlık | ~100–120 g (dolu) | 28,1 g | ~35–40 g (tahmini) |
| Kapasite / deşarj | 4×AA (6 → 4,4 V) | 1500 mAh / 45C (URL'de 35C yazıyor; sayfa 45C diyor) | 2000 mAh / 7,4 Wh (deşarj 1S standart) |
| Konnektör | — | X5C 2.0 = **Molex 51005** (JST-DS/Losi) — JST-PH değil | **çıplak kablo uç** → JST-PH 2.0 dişi pigtail lehimlenir |
| Şarj | Yok (elle değiştirilir) | Kart üzerindeki MCP73831 ile USB-C'den | aynı |

**Seçim (2026-12-16):** Trendyol'daki üç aday arasından **Micron 103450 2000 mAh** (334,90 TL) seçildi —
en yüksek kapasite, en düşük fiyat, ucu çıplak kablo olduğu için konnektör uyumsuzluğu riski yok.
Diğerleri (ULUVORA 650 mAh 25C, Profuse 950 mAh 40C) RC tipi beyaz fişli, kapasiteleri düşük ve
fiyatları daha yüksek. 650 mAh ≈ 1–1,5 saat, 950 mAh ≈ 2–2,5 saat, 2000 mAh ≈ 3,5–4,5 saat.
Alınacak konnektör: **JST-PH 2.0 mm 2 pin dişi konnektörlü kablo (pigtail)**, 2–3 adet yedek.
Örnek doğrulanmış ürün: Motorobit "JST-PH 2.0 2 Pin Kablolu Dişi Konnektör" (kod KBL.JST.01.000008,
kablo 10 cm, 4,99 TL, stokta). Pil kabloları **tek tek** kesilip lehimlenir, makaronla kapatılır; polarite multimetreyle doğrulanır.

**Pil BOM (2 node için):** Micron 103450 2000 mAh 3.7 V pil ×2 (veya ×1 yedek) + JST-PH 2.0 2 pin
dişi pigtail ×3–4 + 2–3 mm ısı büzüşmeli makaron + havya/lehim. TP4056 ayrı modül gerekmez:
Deneyap Kart 1A v2'nin üzerinde **MCP73831** Li-Po şarj entegresi vardır, 3,7 V pil JST-PH soketine
takılıyken USB-C kablosuyla şarj edilir (şarj akımı PROG direnciyle belirlenir, şemadaki değeri
doğrulanamadı; 1 saatlik test için şarj süresi kritik değildir).

- Deneyap Kart 1A v2'deki Li-Po girişi resmî dokümanda **JST-PH 2.0 mm 2 pin** (Pin 1 = VBAT +, Pin 2 = GND −).
- **X5C 2.0 ile JST-PH 2.0 aynı konnektör değil.** İkisi de 2,0 mm adımlı 2 pin olduğu için fiş
  çoğu zaman sokete girer, ama gövde/anahtar geometrisi farklı (X5C = Molex 51005 ailesi): kilit
  sesi yok, tam oturmaz, **ters de takılabilir**. Ters polarite MCP73831'i ve kartı bozabilir.
- Bu yüzden: pil **JST-PH 2.0 uçlu** alınır, ya da X5C ucu kesilip JST-PH 2.0 dişi pigtail takılır
  (kablo tek tek kesilir, kırmızı/siyah korunur). Adaptör (PH 2.0 ↔ Molex 51005) de var ama ek
  eklem demek; sunum için önerilmez.
- İlk takıştan önce **zorunlu ölçüm** (kart kapalı, pil takılı değil):
  1. Multimetre süreklilik: soketin hangi pini kartın GND'sine (USB-C gövdesi) bağlı → o pin **−**.
  2. Pil fişinde DC voltaj: hangi pin **+** (kırmızı prob) → o pin VBAT'a gidecek.
  3. Kırmızı = VBAT (Pin 1), siyah = GND (Pin 2). Tersse pimler soketten çıkarılıp yer değiştirilir.
- Seçilen 50×34×10 mm Micron 103450 pil içeri rahat sığar (bölge x 20…70, y 10…44); 2000 mAh,
  MQ-2 + ESP32-S3 + DHT11'in ~0,3–0,4 A ortalama tüketimine göre tahminen **~3,5–4,5 saat** dayanır.
  (Pil bölgesi 4×AA yuva alternatifini de kapsayacak kadar geniştir.)

## Baskı ayarları

- Malzeme: **PETG** (MQ-2 ısıtıcısı çevresinde PLA tercih edilmez; mat siyah/antrasit taban + açık gri kapak önerilir).
- Nozzle 0,4 mm, **katman 0,20 mm (seçilen değer)**, 3 çevre, 4 üst / 4 alt katman, %15–20 dolgu (grid veya gyroid).
  - 0,20 mm seçildi: tırnak/kanal toleransları, gömme takım adı yazısının (0,4 mm) 2 tam katmana denk gelmesi ve yüzey kalitesi için. 0,24 mm yalnızca hız alternatifiydi; önerilmez.
- Sıcaklık: nozul 240–250 °C (ilk katman 245 °C), yatak 80–85 °C, fan %20–40 (aux fan kapalı).
- **Taban:** dış taban yatağa, içi yukarı. Destek gerekmez.
- **Kapak:** düz yüzü yatağa (yazı yukarı). Destek gerekmez.
- Vida kulelerinin pilot delikleri baskıda dolabilir; M3 vidayı ilk çevirmede yavaş ve düz çevirin.

### Örnek dilimleme — Prusa MK4 (OrcaSlicer 2.5.4 CLI)

Profil: `Prusa MK4 0.4 nozzle` + `0.20mm Standard @MK4` + `Generic PETG @Prusa MK4`; ayarlar: 0,20 mm katman, 3 duvar, 4 üst/4 alt, %15 grid dolgu, destek yok, 245 °C / 85 °C, ölçek %100.

| Parça | Katman | Süre (dilimlenmiş) | Filament |
|---|---|---|---|
| Taban `node_v3_base.stl` | 295 | **5 sa 14 dk** | ~163 g |
| Kapak `node_v3_lid.stl` | 15 | **1 sa 47 dk** | ~55 g |
| **1 takım (taban + kapak)** | | **≈ 7 sa 2 dk** | **≈ 219 g** |
| **2 takım (2 taban + 2 kapak)** | | **≈ 14 sa** | **≈ 438 g** |

- MK4 yatağı 250 × 210 mm: her parça **tek tek** basılır (2 taban yan yana 126+126=252 > 250 sığmaz).
- Değerler OrcaSlicer 2.5.4 CLI (`--slice --export-statistics`) ile elde edilmiştir; duvar/dolgu değişirse süre değişir.
- **Hazır G-code:** PETG — [`gcode/node_v3_base_prusa-mk4_02mm_petg.gcode`](gcode/node_v3_base_prusa-mk4_02mm_petg.gcode) ve [`gcode/node_v3_lid_prusa-mk4_02mm_petg.gcode`](gcode/node_v3_lid_prusa-mk4_02mm_petg.gcode); **PLA** — [`gcode/node_v3_base_prusa-mk4_02mm_pla.gcode`](gcode/node_v3_base_prusa-mk4_02mm_pla.gcode) ve [`gcode/node_v3_lid_prusa-mk4_02mm_pla.gcode`](gcode/node_v3_lid_prusa-mk4_02mm_pla.gcode). Prusa MK4, 0,20 mm katman, 3 duvar, %15 dolgu, destek yok; PETG 245/85 °C, PLA 220/60 °C (ayarların özeti `gcode/README.md`).
- **PLA uyarısı (hocada yalnız PLA varsa):** PLA güneşte/güçlü ısıda yumuşar (camsı geçiş ~60 °C). Sunum iç mekânda ve doğrudan güneş görmeyen yerde ise sorun olmaz. MQ-2 ısıtıcılı sensörün başı ön açıklıktan **dışarı taşar**; gövde kısmı duvardan 2–3 mm uzakta kalır. Uzun süreli/yoğun kullanım için PETG tercih edilir; PLA ile baskı süresi kısalır (taban 4 sa 54 dk, kapak 1 sa 41 dk).

## Doğrulama

Her iki STL de Trimesh ile kontrol edildi: tek gövde, su sızdırmaz (watertight), taban z=0 düzleminde.

| Mesh | Sınır kutusu (mm) | Hacim |
|---|---|---|
| `node_v3_base.stl` | 186 × 126 × 59 (z 0…59) | ≈ 179,4 cm³ |
| `node_v3_lid.stl` | 186 × 126 × 3 (z 0…3) | ≈ 68,8 cm³ |

Ek doğrulamalar: 4 köşe vida kulesi + pilot delikleri mevcut; USB kanalı açık üstlü; kartın
STEP dış hattı kanala indirildiğinde tabanla kesişim 0 (düşey iniş yolu temiz), kaydırılınca
kılavuz tırnaklarla çakışıyor. Dikey iniş taraması (kart izdüşümü z 3…59) tabanla kesişim vermedi.
Bu **deneysel** varyantta sade tasarıma göre yalnızca `usb_cy` 63→88, `usb_op_w/h` 14×10→16×11
değişti; `switch_y=32` sade sürümle aynı. Base STL watertight/tek gövde (179,4 cm³); kapak
değişmedi (68,8 cm³). Ön yüzdeki Ø24 MQ-2 + Ø8 DHT11 + Ø10 buzzer açıklıkları aynen duruyor.

Yeniden üretmek için:

```bash
openscad -o node_v3_base.stl -D 'part="base"' node_v3_kutu.scad
openscad -o node_v3_lid.stl  -D 'part="lid"'  node_v3_kutu.scad
```
