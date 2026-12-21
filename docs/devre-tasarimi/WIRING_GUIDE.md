# WIRING GUIDE — ASSET 2.1 Sensör Düğümü

Bu kılavuz breadboard üzerinde **sıfırdan** kurulum içindir. Görsel: [`breadboard/asset-node-breadboard.png`](breadboard/asset-node-breadboard.png)

> **Delik koordinatları:** `12B` = 12. sütun, B sırası. Sütunlar görselin üstünde/altında 1–63 olarak numaralı; sıralar solda A–E (üst yarı) ve F–J (alt yarı).
>
> **Raylar:** Üst çift = **5 V (+)** / **GND (−)**. Alt çift = **3.3 V (+)** / **GND (−)**.

---

## 1. Bağlantı tablosu

| Bileşen | Bileşen pini | Bağlanacağı nokta | Açıklama |
|---------|--------------|--------------------|----------|
| MQ-2 modülü | VCC | Üst ray **+ (5 V)**, sütun 4 | Isıtıcı 5 V ister. Sürekli ~161 mA çeker. |
| MQ-2 modülü | AOUT | **12B** — R1'in sol bacağı | Analog çıkış; bölücüye girer. |
| MQ-2 modülü | GND | Üst ray **− (GND)**, sütun 3 | Ortak toprak. |
| MQ-2 modülü | D0 | **Bağlanmaz** (boş) | Dijital eşik çıkışı; firmware kullanmıyor. |
| R1 — 10 kΩ | Sol bacak, **12B** | MQ-2 AOUT | Bölücünün üst direnci. |
| R1 — 10 kΩ | Sağ bacak, **15B** | R2 sol bacağı (**15C**) + A0 hattı (**15E**) | Orta nokta. Aynı sütun olduğu için otomatik bağlı. |
| R2 — 10 kΩ | Sol bacak, **15C** | R1 sağ bacağı / orta nokta | Bölücünün alt direnci. |
| R2 — 10 kΩ | Sağ bacak, **18C** | Üst ray **− (GND)** | Bölücünün alt ucu toprağa. |
| Bölücü orta noktası | **15E** | **Deneyap Kart A0 (GPIO4)** | Firmware okunan değeri ×2 çarpar. |
| DHT11 | VCC | Alt ray **+ (3.3 V)**, sütun 26 | 3.3 V besleme (5 V da olur ama DATA 5 V'a çıkar → **3.3 V kullanın**). |
| DHT11 | DATA | **F27** + R4 sol bacağı (**H27**) + **Deneyap Kart D4 (GPIO42)** | Tek tel veri hattı; 10 kΩ ile 3.3 V'a çekilir. |
| DHT11 | NC | **Bağlanmaz** | Boş pin. |
| DHT11 | GND | Alt ray **− (GND)**, sütun 31 (F29 → G29 → 31 üzerinden) | Ortak toprak. |
| R4 — 10 kΩ | Sol bacak, **H27** | DATA sütunu (F27 ile aynı sütun) | Pull-up üst ucu. |
| R4 — 10 kΩ | Sağ bacak, **H30** | Alt ray **+ (3.3 V)**, sütun 30 | Pull-up alt ucu 3.3 V'a. |
| C1 — 100 nF *(opsiyonel)* | Bacak 1 | Bölücü orta noktası (**A0 hattı**) | ADC giriş filtreleme. |
| C1 — 100 nF *(opsiyonel)* | Bacak 2 | Üst ray **− (GND)** | Kısa bacaklar; A0'a mümkünse en yakın. |
| R3 — 330 Ω | Sol bacak, **42F** | Alt ray **+ (3.3 V)**, sütun 42 | LED akım sınırlama. |
| R3 — 330 Ω | Sağ bacak, **45F** | LED1 **anodu (48F)** | |
| LED1 — kırmızı 5 mm | Anot (uzun bacak), **48F** | R3 sağ bacağı | |
| LED1 — kırmızı 5 mm | Katot (kısa bacak), **49F** | Buzzer **(−)** + **Deneyap Kart D1 (GPIO2)** | D1 = LOW iken yanar (active-LOW). |
| Buzzer — aktif | **(−)**, **G53** | LED katodu / **Deneyap Kart D1** | D1 = LOW iken çalar. |
| Buzzer — aktif | **(+)**, **G55** | Alt ray **+ (3.3 V)**, sütun 55 | |
| Deneyap Kart | **5V** | Üst ray **+ (5 V)** | Kartın regüle 5 V çıkışı. |
| Deneyap Kart | **GND** | Üst ray **− (GND)** | |
| Deneyap Kart | **3.3V** | Alt ray **+ (3.3 V)** | Kartın regüle 3.3 V çıkışı. |
| Deneyap Kart | **GND** | Alt ray **− (GND)** | İkinci toprak bağlantısı. |
| *(köprü)* | — | Üst **GND** rayı ↔ alt **GND** rayı, **sütun 60** | İki GND rayı birbirinden bağımsızdır; bu tel şart. |
| Deneyap Kart | **A0** | Bölücü orta noktası | |
| Deneyap Kart | **D4** | DHT11 DATA | |
| Deneyap Kart | **D1** | LED katodu + buzzer (−) | |
| R5 — 100 kΩ | VBAT (anahtar sonrası, pil +) | A1 düğümü | Pil bölücü üst direnci — **üst uç JST-PH Pin 1'de olmalı; pil tarafında boşta bırakılmaz** |
| R6 — 100 kΩ | A1 düğümü | GND | Pil bölücü alt direnci |
| C2 — 100 nF | A1 düğümü | GND | Pil ADC filtre |
| Deneyap Kart | **A1 (GPIO5)** | R5/R6 orta noktası | Pil yüzdesi ölçümü |

### Bağlanmayacaklar
- MQ-2 **D0** — kullanılmıyor.
- DHT11 **NC** — kullanılmıyor.
- Kartın diğer tüm pinleri — boş.

---

## 2. Montaj sırası

Aşağıdaki sırayı bozmayın; her adımda bir önceki adımın yerinde durduğunu gözle kontrol edin.

**Adım 1 — Kartı yerleştirin (breadboard dışında).**
Deneyap Kart breadboard'a takılmaz; yanında durur, jumper ile bağlanır. USB kablosunu **en son** takın.

**Adım 2 — MQ-2 modülünü yerleştirin.**
Modülün 4 bacağı **E6, E7, E8, E9** deliklerine girecek şekilde, ısıtıcı gövdesi **yukarı** bakacak şekilde oturtun.
⚠️ **Kendi modülünüzün baskısındaki pin sırasına bakın.** Yaygın modüllerde sıra `VCC-GND-D0-A0` veya `A0-D0-GND-VCC` olabilir; görseldeki sıra `VCC-AOUT-GND-D0`'dır. Sıra farklıysa **bacakları değil, bağlantıları** uyarlayın (VCC → 5 V, AOUT → 12B, GND → GND rayı).

**Adım 3 — DHT11'i yerleştirin.**
4 bacağı **F26, F27, F28, F29**'a; ızgara yüzü size bakacak şekilde. Pin 1 (VCC) en solda olacak.
⚠️ 3 pinli modül kullanıyorsanız sıra `VCC-DATA-GND`'dir; NC deliği boş kalır.

**Adım 4 — Dirençleri takın.**
- R1: **12B ↔ 15B**
- R2: **15C ↔ 18C** (R1'in hemen altında, bir sıra aşağıda)
- R4: **H27 ↔ H30**
- R3: **42F ↔ 45F**

Bacakları kısaltmayın; gerekiyorsa 90° bükün.

**Adım 5 — LED ve buzzer.**
- LED1: anot **48F**, katot **49F**. Uzun bacak = anot = **R3 tarafı**.
- Buzzer: (−) **G53**, (+) **G55**. Buzzer'da bacaklar 5 mm aralıklıysa 53 ve 55 doğrudur; 2.54 mm ise 54 ve 55 kullanın ve (+) işaretini kontrol edin.

**Adım 6 — GND köprüsü.**
**60. sütundan** üst GND rayını alt GND rayına bağlayan tek bir jumper atın. Bu tel olmadan alt ray topraklanmaz.

**Adım 7 — Kart bağlantıları (7 tel).**
| Kart pini | Nereye |
|-----------|--------|
| 5V | Üst ray + |
| GND | Üst ray − |
| 3.3V | Alt ray + |
| GND | Alt ray − |
| A0 | Bölücü orta noktası (15E'den çıkan hat) |
| D4 | DHT11 DATA (F27) |
| D1 | LED katodu / buzzer (−) |
| A1 | Pil bölücü orta noktası (aşağıdaki adım) |

**Adım 8 — C1 (varsa).**
100 nF'ı A0 hattı ile GND arasına, karta en yakın noktaya takın.

**Adım 8b — Pil bölücüsü (Seçenek A).**
Kartın A1 (GPIO5) girişine: VBAT (anahtar sonrası pil +) → **100 kΩ** → A1 → **100 kΩ** → GND. A1 ile GND arasına **100 nF** ekleyin. Breadboard'da boş bir bölge kullanın (ör. 20–23 sütunları); pil/anahtar kabloları kart dışında kalabilir. Bu bölücü yoksa `batteryPct` 0 görünür.

> **Dikkat:** R5 üst ucu eski anahtarın pil tarafında kalırsa yeni direkt konnektörlü pilde boşta kalır → `A1 ≈ 0.14 V` → `batteryPct = 0`. R5 üst ucunu doğrudan **JST-PH Pin 1 (VBAT)** veya anahtarın **çıkış** ayağına bağlayın.

**Adım 9 — Görsel kontrol.**
`PRE_POWER_CHECKLIST.md` dosyasını baştan sona uygulayın. **Bu adımı atlamayın.**

---

## 3. İlk çalıştırma testleri

Güç vermeden önce checklist tamamlanmış olmalı.

### 3.1 Boşta (kart bağlı değil)
1. 5 V rayı ile GND arası: **kısa devre olmamalı** (multimetre diyot/continuity).
2. 3.3 V rayı ile GND arası: **kısa devre olmamalı**.
3. 5 V rayı ile 3.3 V rayı arası: **kısa devre olmamalı**.
4. A0 hattı ile GND arası: ~**5 kΩ** (R1+R2 seri; MQ-2 modülü takılıyken daha düşük okunabilir).
5. D1 hattı ile 3.3 V arası: LED yönüne göre tek yönde ~**330 Ω + LED**; ters yönde yüksek.
6. A1 hattı ile GND arası: ~**50 kΩ** (100k ∥ 100k); 0 Ω ise bölücüde kısa devre var.

### 3.2 Kart tek başına (sensörler bağlı değil)
6. USB'yi takın. Kart LED'i yanıyor mu?
7. Seri port 115200'de açılıyor mu? Açılış satırlarında:
   - `[DONANIM] D1=... active-LOW · MOSFET yok · LED+buzzer 3.3V'tan`
   - `[CONFIG] Başlangıç smokeThresholdLocal: 1500`
8. `D1` boşta iken (hiçbir şey bağlı değil) alarm **kapalı** olmalı (D1 = HIGH).

### 3.3 Sensörler bağlıyken
9. **MQ-2 ısınma:** ilk 30–90 dakika okunan değer düşer/yükselir; bu normaldir. Firmware'de ısınma beklemesi **yok**; ilk dakikalarda yanlış alarm olabilir.
10. **DHT11:** seri çıktıda sıcaklık/nem makul mü? (oda: 18–28 °C, %30–70). `nan` geliyorsa pull-up veya DATA teli sorunlu.
11. **A0 ölçümü:** seri çıktıda `smokeRaw` değeri temiz havada tipik **1800–2600** (bölücü ×2 telafili). Sürekli **0** ise AOUT bağlı değil; sürekli **4095** ise bölücü yok veya AOUT 3.3 V üstü.
12. **Alarm testi:** çakmak gazını (ateşsiz) MQ-2'ye 2–3 saniye tutun. Değer eşiği geçince LED yanmalı ve buzzer çalmalı. Eşik aşılmıyorsa `THRESHOLD:<daha küçük sayı>` komutu gönderin.
13. **Buzzer akımı:** çalarken D1 üzerinden geçen akımı ölçün. **> 15 mA ise** buzzer'ı transistörle sürün (BOM'da opsiyonel).
14. **Pil:** anahtar ON + USB çekili; `batteryPct` makul (dolu Li-Po ~%80–100). Multimetreyle VBAT'ı ölçün; A1'de VBAT/2 görünmeli. Şarj sırasında değer yüksek çıkar (normal).

---

## 4. Sık karşılaşılan hatalar

| Belirti | Olası neden |
|---------|-------------|
| `smokeRaw` hep 0 | AOUT teli yanlış delikte; bölücü orta noktası A0'a gitmiyor |
| `smokeRaw` hep 4095 | Bölücü yok (AOUT doğrudan A0'da) veya R2 toprağa bağlı değil |
| Değer çok düşük / gazda az artıyor | MQ-2 5 V yerine 3.3 V'ta; veya ısınma tamamlanmadı |
| DHT11 `nan` | Pull-up (R4) yok; DATA teli D4'e gitmiyor; 3.3 V yok |
| LED sönük, buzzer zayıf | D1 yükü 20 mA'yı aşıyor; veya LED ters |
| Alarm hiç çalmıyor | D1'e giden tel yok; `smokeThresholdLocal` çok yüksek |
| Kart hiç açılmıyor | 5 V/GND ters; USB-C→C kablo (aşağıya bakın) |

> **USB-C notu:** Deneyap Kart 1A v2'nin şemasında CC1/CC2 dirençleri yok. **C→C kablo ile bilgisayar VBUS vermeyebilir.** USB-A → USB-C kablo kullanın (veya C→C'de sorun yaşarsanız A→C'ye geçin).