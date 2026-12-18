# Node v3 DENEYSEL v3 — USB-C önde, anahtar arkada ve alçak

DENEYSEL v3 varyantı: **USB-C önde, anahtar arkada** — Deneyap kartın USB-C kanalı/açıklığı **y=32 → y=38**'e, güç anahtarı **y=32 → y=88**'e (arkaya) alındı. Anahtar ayrıca **z=22 → z=12**'ye indirildi; dış kesim z **5,4…18,6** olup USB-C açıklığı (z 3…14) seviyesindedir (altta ~1,25 mm duvar kalır). Kablo fişi payı için USB duvar açıklığı **14×10 → 16×11 mm**'dir. Anahtar kesimi ile USB kanalı arası **27,1 mm** (duvar açıklığı ile 32,4 mm). Diğer her şey `node-v3-sade/` ile aynıdır; asıl klasör bozulmadı. (Önceki y=18 ve y=88 denemeleri git geçmişinde `6ca6c18` / `251578b`'de.)
Taban içi boş; içeride **4 köşe vida kulesi**, **kılavuz tırnaklı USB-C kanalı**, **pimler yukarı kart için yalnızca iki ön raf; arka destek yok, orta bölüm boş** ve **köşe gussetleri** var. Parçaları kullanıcı kendi yapıştırır.

Tasarım `node-v1/` sürümünün sadeleştirilmiş, küçültülmüş ve vidalı hâlidir; `node-v1/` tarihsel referans olarak kalır.
Görsel dil, q-hub referansındaki **minimalist, büyük düz yüzeyli, az sayıda temiz yuvarlak açıklıklı** çizgiden hafifçe esinlenir; teknik test cihazı görünümünden uzaklaştırılmıştır.

## Sade tasarım vurguları (baskı süresini artırmaz)

- **Taban dış çevresinde V gölge kanalı:** 1,2 mm derinlik, 2,4 mm yükseklik (z 55,3…57,7), 45° V profil — 0,2 mm katman basamaklarıyla kendinden destekli, kapak hattını ince bir gölgeyle ayırır.
- **Kapakta 1 mm basamaklı üst çerçeve:** alt 1,5 mm tam boy, üst 1,5 mm kenardan 1 mm içeride; katmanlı, temiz görünüm.
- **Kapak üstünde gömme takım adı "Boli Bolingoli Mbombo":** 0,4 mm derinlik (0,20 mm katmanda tam 2 katman), dış ölçüyü değiştirmez.
- **Ön yüzde yalnızca iki açıklık (yan yana, aynı z hizasında):** MQ-2 sensör başı Ø24 (x=100…124) ve tek dikdörtgen ızgara 30×5 mm (x=126…156): 4 yuvarlak slot, 3 adet 2 mm dikey çubuk; DHT11 x=133 ve buzzer x=147 slotların arkasındadır.
- **Kapakta sensör/havalandırma deliği yok:** MQ-2, DHT11, buzzer ve LED için kapak delikleri kaldırıldı; kapakta yalnızca 4 M3 vida deliği var.
- **Pimler yukarı kart desteği:** Kart ters çevrilir (bileşenler aşağı); PCB altı **z=8,9** ve üstü **z=10,5**. USB kanalı yanlarında iki ön raf; arka Ø3 postlar kaldırıldı, orta bölüm boş. Kart arkada konsol kalır ve yalnız önden desteklenir; taşıma/darbe altında esneme riski vardır; kılavuz tırnaklar **7,5 mm** yüksekliğinde PCB üstüne kadar uzanır.
- **q-hub esintili vida kuleleri:** Ø8 mm boss + Ø2,6×12 mm pilot; içe bakan iki üçgen gusset ve kapakta 90° havşa.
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

- **4 adet M3×12 mm havşa başlı (alyen) vida** — kendinden kılavuzlu / self-tapping.
- Vida kuleleri: köşelerden 8 mm içeride, Ø8 mm, tabandan kapak düzlemine (z=59) kadar; her kulede içe bakan **2 adet 2 mm kalın, 10 mm yüksek üçgen gusset** (genel dışa uzama 8 mm; (8,8) köşesindeki +Y gusset 6 mm, kart kenarı boşluğu için).
- Tabanda pilot delik: **Ø2,6 mm, 12 mm derin** (kör, tabana inmez).
- Kapakta geçiş deliği: **Ø3,3 mm** + vida başı için **Ø6,9 mm ağız, 90° havşa** (M3 havşa başlı vida ile aynı hizada).

## USB-C kanalı + kart oyuğuna oturan kılavuz tırnaklar (x=0 duvarı, DENEYSEL v3: y=38)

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
| Kılavuz tırnak profili | **2,0 mm geniş** (oyuk 2,4 − 2×0,2), **R1,0** yuvarlak uç (oyuk R1,2 − 0,2), 7,5 mm yüksek |
| Tırnak konumu | duvar iç yüzünden x **5…7** (oyuk 4,8…7,2), merkez hattından y **±10,5…±11,5** |
| Kablo/konnektör açıklığı | **16 mm geniş × 11 mm yüksek (DENEYSEL kablo fişi payı; sade 14×10)**, taban hizasından (z 3…14), duvar boyunca |
| Kanal merkezi | **y = 38 (DENEYSEL v3)**; sade sürümde y = 63 |

Kart pimler yukarı bakacak şekilde yalnızca ön raflarda durur (PCB altı z=8,9; üstü z=10,5); arka postlar kaldırılmıştır, orta bölüm boştur ve kart arkada konsol kaldığından esneme/darbe riski vardır; PCB ucu duvarın iç yüzüne (x=3) kadar gelir ve
USB-C konnektörü duvar açıklığının tam karşısına düşer. Tırnaklar oyukların içinde kaldığı için
kart x/y yönünde kendiliğinden kilitlenir. Ters çevrilmiş resmî Deneyap Kart 1A v2 modeliyle
(PCB altı z=8,9) hedefli kontrol: kart bbox **x 2…66,5 · y 19,3…44,7 · z 3,32…18,97**;
raf/USB blok/zemin hacimlerinde kart bileşeni yok; tırnaklar PCB oyuklarından **0,2 mm**
boşlukla geçiyor; USB-C konnektörü **16×11** duvar açıklığının içinde; JST konnektörü tabana
**0,32 mm** mesafede. (1.700+ parçalı tam boolean 120 sn'de zaman aşımına uğradığı için
bileşen/bölge bazlı kontrol kullanıldı; şüpheli bölgeler ayrıca bbox ile tarandı.)

**Deneysel v3 konum toleransları (y=38):** kart y 25,3…50,7; kanal y 24,7…51,3 (kart 25,4 mm) → **her yanda 0,6 mm boşluk**; kılavuz tırnak/oyuk boşluğu 0,2 mm. Ön iç duvara
22,3 mm, ön-sol vida boss/gussetinden USB bloğuna 3 mm (takviye bloğu y 21…55, köşe vidası y 4…12), anahtar kesimine
27,1 mm (32,4 mm duvar açıklığına) mesafe var. Kart yukarıdan sorunsuz iner; USB-C fişi 16×11 duvar açıklığından rahat geçer.

## Açıklıklar — yalnızca bunlar

**Ön yüz (y=0 duvarı):** yan yana ve aynı z hizasında iki açıklık. Merkezler
duvarın dış köşesinden (x 0…186; z tabandan 0…59):

| Sıra | Öğe | Merkez (x, z) | Açıklık | Kenar aralığı |
|---|---|---|---|---|
| 1 | MQ-2 sensör başı | (112, 22) | **Ø24** yuvarlak (x 100…124) | — |
| 2 | DHT11 + buzzer hava/ses ızgarası | (141, 22) | **30×5 mm dikdörtgen** (x 126…156), 4 yuvarlak slot / 3 adet 2 mm dikey çubuk; DHT11 x=133, buzzer x=147 arkada | MQ-2 ile 2 mm |

- MQ-2 baş açıklığı Ø24'tür; gerçek MQ-2 metal gövdesi Ø19,0±0,2 mm; 2 mm'den fazla boşlukla geçer, ızgara/çubuk yoktur.
- İki açıklık da yatay yönde kesilir (duvar içine dikey delik değil); köprüleme gerekmez.
- **Kapakta hiçbir sensör/havalandırma açıklığı yoktur** (eski MQ-2 Ø26, DHT11 3 × Ø5, LED çerçevesi ve buzzer halkası kaldırıldı). Kapakta yalnızca 4 köşe M3 vida geçiş deliği/havşası ve gömme "Boli Bolingoli Mbombo" yazısı bulunur.
- **USB-C duvar açıklığı** (**16 × 11 — DENEYSEL kablo fişi payı**, x=0 duvarı), **4 × M3 vida deliği** ve **güç anahtarı kesimi** mekanik zorunlu açıklıklardır; sensör açıklığı sayılmaz.

### Güç anahtarı (KCD1-B1 — sistemde x4)

Gerçek KCD1-B1 ölçüleri: gövde **19 × 13 mm**, dış bezel **21 × 15 mm**. Dışarıdan takılır ve yan tırnaklarıyla yerine kilitlenir; bezel dış duvara dayanır.

- Basamaklı kesim: **x=0 duvarında, USB kanalının arkasında/sağında**, merkez **y=88, z=12**. Dıştan **19,2 × 13,2 mm** geçiş kesimi (0,1 mm/yan tolerans), dış duvar dudağında **1,2 mm** kalınlık; içeriden **21,5 × 15,5 mm**, **1,8 mm** derinliğinde (x=1,2…3,0) iç yuva. Bezel dış yüzeyde oturur, anahtar dışarıdan içeri takılır ve tırnakları iç yuvaya geçer. Dış kesim z=5,4…18,6; iç yuva z=4,25…19,75. Anahtar merkezi y=88, z=12. USB-C kanalı y=38'e alındığı için anahtar ile kanal arası **27,1 mm** (duvar açıklığı ile 32,4 mm).
- **Alçaltıldı:** dış kesim alt kenarı tabandan **5,4 mm** yukarıda; iç yuva 4,25 mm’ye iner (altta ~1,25 mm duvar). USB-C açıklığı (z 3…14) seviyesinde durur, "havada" değildir.
- Bağlantı: pil **kırmızı (+) kablo → anahtar → JST-PH Pin 1 (VBAT)**; siyah (−) doğrudan Pin 2 (GND).
- Anahtar **kapalı (iletimde)** iken USB-C takılıysa kart şarj eder; **açık** iken pil tamamen ayrıdır (USB-C kartı yine çalıştırır ama şarj etmez).
- Gövde içeri ~20 mm girer (x 3…23); pil bölgesi x=28…78'den başlar ve anahtar gövdesinden 5 mm açıklık bırakır.

## Önerilen iç yerleşim (yapıştırma kılavuzu)

Ön yüz açıklıkları bu yerleşim esas alınarak konumlandırıldı; parçaları bu konumlara yapıştırın (üstten görünüm: [interior_layout.png](renders/interior_layout.png)):

| Parça | Konum (x, y) | Not |
|---|---|---|
| Deneyap Kart 1A | x 3…66,5 · **y 25,3…50,7** | USB ucu x=3 duvarındaki kanalda (y=38), tırnaklar oyuklarda |
| Küçük breadboard (82×55, 400 delik) | x 90…172 · y 4…59 | MQ-2, DHT11, buzzer üstüne |
| MQ-2 modülü (breadboard üstü) | sensör merkezi (112, 30) | Ön MQ-2 açıklığı x=112 hizasında |
| DHT11 | merkez (150, 30) | Ön hava girişi x=133; sensör bölgesine yakın |
| Buzzer | (160, 50) | Ön ses çıkışı x=147; buzzer bölgesine yakın |
| Pil bölgesi (Micron 103450 Li-Po, 50×34) | **x 28…78 · y 75…109** | Anahtar gövdesinden (x≤23) 5 mm açıklık |
| 3× WAGO 221-415 | **x 83…143 · y 88…118** | Kartın sağında (çakışmaz); klemensler yatık/rahat |

İçeride yükseklik 56 mm: breadboard (8,5) + MQ-2 başlığı (~25) → ~34 mm; üstte ~22 mm boşluk kalır (WAGO ve kablo rahat sığar).

## Pil sistemi (satın alınan — 17.12.2026)

**Bu projede 4×AA / 1N4007 / alkalin pil YOKTUR.** Kullanılan gerçek sistem:

| Bileşen | Model | Adet | Link |
|---|---|---|---|
| Li-Po pil | **Micron 103450 3.7 V 2000 mAh** Li-Polymer | **3** | https://www.trendyol.com/micron/103450-3-7v-2000mah-li-polymer-li-po-sarj-edilebilir-pil-lityum-polimer-batarya-p-1165210138 |
| Konnektör | **JST-PH 2.0 2 pin kablolu dişi konnektör** | **4** | https://www.motorobit.com/jst-ph-20-2-pin-kablolu-disi-konnektor |
| Anahtar | **KCD1-B1 on/off anahtar** | **4** | https://www.motorobit.com/kcd1-b1-onoff-anahtar |

3 pil (2 node + 1 hub), 4 JST-PH ve 4 KCD1-B1 (1'er yedek) olarak alındı. 50×34×10 mm pil içeri rahat sığar; 2000 mAh, MQ-2 + ESP32-S3 + DHT11'in ~0,3–0,4 A ortalama tüketimine göre tahminen **~3,5–4,5 saat** dayanır.

- Deneyap Kart 1A v2 Li-Po girişi: **JST-PH 2.0 mm 2 pin** (Pin 1 = VBAT +, Pin 2 = GND −).
- Bağlantı: pil kırmızı (+) → **KCD1-B1 anahtar** → JST-PH Pin 1 (VBAT); siyah (−) → Pin 2 (GND). Anahtar kapalıyken USB-C takılıysa MCP73831 pili şarj eder; açıkken pil tamamen ayrıdır (USB-C kartı yine çalıştırır, şarj etmez). TP4056 gerekmez; şarj kart üzerindeki **MCP73831**'dedir.
- İlk takıştan önce polarite multimetreyle doğrulanır: pil fişinde + hangi pin; sokette hangi pin kart GND'sine bağlı. Ters polarite kartı/MCP73831'i bozar.
- **Pil yüzdesi (Seçenek A — firmware uygulandı; bölücüyü kablola):** VBAT (anahtardan sonra) → **100 kΩ** → **A1 (GPIO5, ADC1_CH4)** → **100 kΩ** → GND; A1–GND arası **100 nF**. 4,2 V → 2,1 V (ADC güvenli aralık), bölücü oranı 1:2. Firmware `readBatteryPct()` 16 örnek ortalar, `analogReadMilliVolts()` × 2 ile VBAT'a çevirir ve Li-Po eğrisine eşler (4,2 V %100; 3,3 V %0). Şarj sırasındaki gerilim yükselmesi nedeniyle ölçüm deşarjdayken anlamlıdır; anahtar kapalıyken A1 ≈ 0 V → %0.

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

| Malzeme | Parça | Katman | Süre | Filament |
|---|---|---:|---:|---:|
| PETG | Taban | 295 | 5 sa 19 dk 11 sn | 163,8 g |
| PETG | Kapak | 15 | 1 sa 47 dk | 54,8 g |
| PLA | Taban | 295 | 4 sa 58 dk 49 sn | 165,6 g |
| PLA | Kapak | 15 | 1 sa 41 dk | 55,4 g |

- MK4 yatağı 250 × 210 mm: her parça **tek tek** basılır (2 taban yan yana 126+126=252 > 250 sığmaz).
- Değerler OrcaSlicer 2.5.4 CLI (`--slice --export-statistics`) ile elde edilmiştir; duvar/dolgu değişirse süre değişir.
- **Hazır G-code:** PETG — [`gcode/node_v3_base_prusa-mk4_02mm_petg.gcode`](gcode/node_v3_base_prusa-mk4_02mm_petg.gcode) ve [`gcode/node_v3_lid_prusa-mk4_02mm_petg.gcode`](gcode/node_v3_lid_prusa-mk4_02mm_petg.gcode); **PLA** — [`gcode/node_v3_base_prusa-mk4_02mm_pla.gcode`](gcode/node_v3_base_prusa-mk4_02mm_pla.gcode) ve [`gcode/node_v3_lid_prusa-mk4_02mm_pla.gcode`](gcode/node_v3_lid_prusa-mk4_02mm_pla.gcode). Prusa MK4, 0,20 mm katman, 3 duvar, %15 dolgu, destek yok; PETG 245/85 °C, PLA 220/60 °C (ayarların özeti `gcode/README.md`).
- **PLA uyarısı (hocada yalnız PLA varsa):** PLA güneşte/güçlü ısıda yumuşar (camsı geçiş ~60 °C). Sunum iç mekânda ve doğrudan güneş görmeyen yerde ise sorun olmaz. MQ-2 ısıtıcılı sensörün başı ön açıklıktan **dışarı taşar**; gövde kısmı duvardan 2–3 mm uzakta kalır. Uzun süreli/yoğun kullanım için PETG tercih edilir; PLA ile baskı süresi kısalır (taban 4 sa 58 dk 49 sn, kapak 1 sa 41 dk).

## Doğrulama

Her iki STL de Trimesh ile kontrol edildi: tek gövde, su sızdırmaz (watertight), taban z=0 düzleminde; bu güncellemede kart PCB altı z=8,9 ve üstü z=10,5 seviyesinde desteklenir (key_h=7,5; raflar y=24,5…28,3 ve 47,7…51,5; tırnaklar y=26,5/49,5; arka post yok).

| Mesh | Sınır kutusu (mm) | Hacim |
|---|---|---|
| `node_v3_base.stl` | 186 × 126 × 59 (z 0…59) | 180,037 cm³ |
| `node_v3_lid.stl` | 186 × 126 × 3 (z 0…3) | 68,946 cm³ |

Ek doğrulamalar: 4 köşe vida kulesi + Ø2,6×12 mm pilot delikleri; USB kanalı açık üstlü; iki ön
raf; arka postlar kaldırıldı ve orta bölüm boş bırakıldı (arka uç konsol, darbe/esneme riski); köşe başına iki adet 2 mm kalın gusset (boss yüzeyinde 10 mm yüksek; 4 mm boss içine; dışa uzama 8 mm (8,8) köşesindeki +Y gusset 6 mm, kart kenarı açıklığı için); 4× Ø3,3 mm geçiş +
Ø6,9 mm/90° havşa. Ters çevrilmiş resmî kart modeliyle hedefli kontrol yukarıda özetlendi
(raf/USB blok/zemin hacimlerinde bileşen yok; USB-C 16×11 açıklığın içinde; JST tabana
0,32 mm). Tam 1.700+ parçalı boolean 120 sn'de tamamlanmadığı için bileşen/bölge bazlı kontrol
kullanıldı.
Bu **deneysel v3** varyantta sade tasarıma göre `usb_cy` 63→32, `usb_op_w/h` 14×10→16×11,
`switch_y` 32→88 ve `switch_z` 22→12 değişti. Base STL watertight/tek gövde (**180,037 cm³**);
kapak (**68,946 cm³**) aynı dış ölçüde. Ön açıklıklar: MQ-2 Ø24 (x=100…124) ve 30×5 mm dikdörtgen ızgara (x=126…156; 4 slot/3 çubuk; DHT11 x=133, buzzer x=147 arkada). Pil bölgesi x=28…78, y=75…109 (anahtar gövdesine 5 mm); WAGO x=83…143, y=88…118.

USB dock: kart y=25,3…50,7; kanal y=24,7…51,3; ön iç duvardan 22,3 mm; boss/gusset ile blok arasında 3 mm. Switch boşluğu kanal için 27,1 mm / duvar açıklığı için 32,4 mm. Raflar y=24,5…28,3 ve 47,7…51,5, tırnaklar y=26,5/49,5; arka postlar kaldırıldı. Pil x=28…78, WAGO x=83…143; anahtara 5 mm açıklık.

Yeniden üretmek için:

```bash
openscad -o node_v3_base.stl -D 'part="base"' node_v3_kutu.scad
openscad -o node_v3_lid.stl  -D 'part="lid"'  node_v3_kutu.scad
```
