# EK-A — ASSET 2.1 Sensör Düğümü Donanım Araştırması

### Bileşen doğrulama · pin dizilimi · elektriksel limitler · enerji bütçesi

**Proje kökü:** `/home/sah/Belgeler/githubprojelerim/assetaydem`
**Araştırma tarihi:** 23.11.2026
**Kapsam:** Deneyap Kart 1A v2 (ESP32-S3R8) · MQ-2 · DHT11 · 5 mm kırmızı LED · 3.3 V aktif buzzer · (08.11.2026'da çıkarılan) IRF5210 P-MOSFET
**Kardeş rapor:** `ek-B-firmware-pin-mapping.md` (pin ↔ firmware eşlemesi). Bu rapor pin-mapping'i tekrar türetmez; **elektriksel** doğrulamaya odaklanır ve gerektiğinde EK-B'ye atıf yapar.

---

## 0. Yöntem, kaynak hiyerarşisi ve sınırlar

### 0.1 Kaynak hiyerarşisi
1. **Üretici şeması** — Deneyap Kart 1A v2 resmî şeması (`DY1Av2_Sematik.pdf`, Altium Designer çıktısı, oluşturma 01.09.2022).
2. **Üretici pin/elektriksel tabloları** — `DY1Av2_DetaylıPinÖzellikleriTablosu.pdf` + `docs.deneyapkart.org`.
3. **Çip veri sayfaları** — Espressif ESP32-S3 v2.2, Diodes AP3428, Aosong DHT11, Winsen MQ-2, Infineon IRF5210, Alpha & Omega AO3400A / AO3401A.
4. **Yerel kurulu paket** — `~/.arduino15/packages/deneyap/hardware/esp32/2.0.1/` (varyant, `boards.txt`, çekirdek C kaynağı).
5. **Proje dokümanları + fiziksel fotoğraflar** — `docs/`, `iot/`, `docs/fotolar/`.

> Kural: 1–3 **birincil**, 5 **ikincil** kabul edildi. Proje dokümanı üretici kaynağıyla çeliştiğinde üretici kaynağı esas alındı; çelişki ayrıca raporlandı.

### 0.2 Araç sınırları (şeffaflık)
- **`websearch` aracı çalışmadı:** her sorguda `HTTP 402` döndü. Arama motoru kullanılamadı; kaynaklara **doğrudan URL** ve **GitHub API** üzerinden erişildi.
- `webfetch` ve `curl` çalıştı. PDF'ler `curl` + `pdftotext` / `pdftoppm` ile çözüldü, şema PNG'ye render edilip **görsel olarak** okundu.
- Bazı siteler (mouser.com, olimex.com, diodic.com'un bir kısmı) bot koruması nedeniyle HTML döndürdü; **aynı üreticinin alternatif kopyaları** kullanıldı (kaynakçada belirtildi).
- `sudo`/root kullanılmadı, servis/port açılmadı, sistem değiştirilmedi, hiçbir proje dosyası değiştirilmedi.

### 0.3 Bu raporun en kritik 6 bulgusu (özet)
1. **`D1 = GPIO22` yanlıştır.** 1A v2'de `D1 = GPIO2`'dir ve ESP32-S3'te GPIO22 **fiziksel olarak yoktur** (0–21, 26–48). Kaynak: `pins_arduino.h:58`, ESP32-S3 DS §2.
2. **"Pin sınırı 40 mA" yanlış uygulanıyor.** 40 mA **kaynak** (IOH) akımıdır; **emme** (IOL) nominal **28 mA**'dir ve ESP32-S3'ün **varsayılan sürüş gücü 20 mA**'dir. 25 mA'lik sink yükü varsayılan sürüş gücünün **üzerindedir**.
3. **5 V rayı ham USB değil**, 5 pinli bir **boost DC-DC** çıkışıdır (resmî doküman: 5 V / **0.5 A**). 3V3 rayı **AP3428 1 A buck**. İkisi de batarya veya USB'den beslenir.
4. **10k:10k bölücü ×2 telafisi sistematik hatalıdır.** MQ-2 AOUT kaynak empedansı `Rs‖RL` (1.7–6.7 kΩ) yüklendiği için gerçek bölme oranı 0.5 değil **0.375–0.46**'dır → telafi **%8–25 eksik** ve gaz konsantrasyonuna göre **değişken** (doğrusal olmayan bozulma).
5. **IRF5210 3.3 V gate ile kullanılamaz:** `V_GS(th) = −2.0…−4.0 V`, `R_DS(on)` yalnızca `V_GS = −10 V` için tanımlı. 3.3 V'ta eşik altında kalabilir.
6. **Batarya senaryosu pratik değil:** MQ-2 ısıtıcısı tek başına ~0.8 W → 2000 mAh 18650'de **~7.8 saat**; tüm sistem ~5.5 saat.

---

## 1. Deneyap Kart 1A v2

### 1.1 Kart kimliği — doğrulandı

| Özellik | Değer | Kaynak |
|---|---|---|
| Hedef çip | `esp32s3` (ESP32-S3R8, 8 MB OPI PSRAM) | `boards.txt:650-651`, `:660-671` |
| Flash | 4 MB, QIO 80 MHz | `boards.txt:661-665` |
| USB modu | `build.usb_mode=1`, `build.cdc_on_boot=1` (yerleşik USB-Serial/JTAG) | `boards.txt:656-657` |
| CPU | 240 MHz çift çekirdek LX7 | [TS] |
| Çalışma gerilimi | 3.3 V | [TS] |
| Çıkış gerilimleri | **3.3 V ve 5 V** | [TS], [PD] |
| Giriş gerilimi | 3.3–5.5 V (VIN/USB) | [TS] |
| ADC | 12-bit, 13 analog pin | [TS] |

**Doküman hatası:** `docs/ASSET_2.0_PINOUT.md:17` ve `ASSET_2.0_PINOUT_V2.md:15` kartı **"ESP32-D0WD-V3"** olarak tanımlıyor. Bu, **eski Deneyap Kart 1A**'nın (ESP32) çipidir; 1A **v2** ESP32-S3'tür. Firmware başlığı da aynı hatayı taşıyor (`asset_node_ble.ino:3`). Sonuç: ADC/GPIO/JTAG ile ilgili tüm varsayımlar eski çipe göre yapılmış olabilir.

### 1.2 Güç mimarisi — resmî şemadan çözüldü

`DY1Av2_Sematik.pdf` (tek sayfa, "GÜÇ BLOĞU" + "ŞARJ ÜNİTESİ" + ESP32-S3 modülü) render edilerek okundu. Güç yolu:

```
USB-C P1 (VBUS) ──► VUSB ──► D1 (Schottky) ──┐
                                              ├──► VIN ──► F1 ──┬──► U1 (AP3428 buck) ──► 3V3
Li-Po VBAT ──► Q1 (P-MOSFET OR-ing) ─────────┘                  └──► U4 (5-pin boost) ──► D3 ──► 5V
                    ▲
        VUSB ──R4 10k──┘ (USB varken Q1 kesimde, yokken Q1 iletimde)
```

| Blok | Parça | Doğrulanan değer | Kaynak |
|---|---|---|---|
| U1 | **AP3428** (Diodes, 1.5 MHz senkron buck, TSOT25) | Vin 2.5–5.5 V, **Iout max 1 A**, Vref **0.6 V**, %100 duty-cycle | [AP3428] §Features; şema U1 |
| U1 geri besleme | R1 = 453 kΩ, R3 = 100 kΩ | `Vout = 0.6 × (1 + 453/100) = **3.318 V**` | şema U1 FB ağı (hesap) |
| U4 | **5 pinli boost** (VIN/SHDN/GND/SW/FB), L2 10 µH, D3 Schottky | **Parça numarası şemada YOK** → DOĞRULANAMADI | şema U4 |
| U4 geri besleme | R7 = 300 kΩ, R9 = 100 kΩ | `Vref = 1.25 V ⇒ Vout = 5.00 V` (0.6 V olsaydı 2.40 V çıkardı) | şema U4 FB ağı (çıkarım) |
| 5 V rayı kapasitesi | — | **5 V / 0.5 A** ("DC-DC voltaj yükselteci") | [PD] |
| 3V3 rayı kapasitesi | — | **3.3 V / 1 A** ("DC-DC voltaj düşürücü") | [PD] |
| Q1 | P-kanal MOSFET (OR-ing) | parça no. yok | şema |
| D1 | Schottky (USB→VIN) | parça no. yok | şema |
| F1 | Sigorta/PTC (VIN → DC-DC'ler) | **akım değeri YOK** → DOĞRULANAMADI | şema |
| Şarj | **MCP73831T** Li-Po şarj denetleyicisi | tek hücre Li-Po şarjı | şema "ŞARJ ÜNİTESİ" |

**Sonuç — "5V pini nereden besleniyor?" sorusunun cevabı:** USB VBUS'tan **doğrudan değil**. VBUS → D1 → VIN → U4 boost → D3 → 5V pini. Dolayısıyla:
- 5 V pini **regüle** bir çıkıştır (USB takılıyken bile VIN ≈ 4.6 V olduğu için boost devrededir).
- Batarya takılıyken de 5 V üretilir (bu yüzden MQ-2 ısıtıcısı bataryadan da çalışabilir).
- **MQ-2 ısıtıcı akımı U4 boost'tan geçer.** U4'ün gerçek akım limiti bilinmiyor → kritik belirsizlik (bkz. §9).

**Doküman çelişkisi:** [ES] sayfası "5V pinindeki çıkış gerilimi USB konektöründen ürünü besleyen güç kaynağının gerilimine eşittir" diyor. Bu, şemadaki boost topolojisiyle ve [PD]'deki "DC-DC yükselteç, 0.5 A" ifadesiyle **çelişiyor**. Şema + [PD] daha spesifik olduğu için onlar esas alındı; [ES] ifadesi muhtemelen eski 1A kartından miras.

### 1.3 3.3 V rayı toplam akım bütçesi

| Kısıt | Değer | Kaynak |
|---|---|---|
| AP3428 maksimum çıkış | **1 A** | [AP3428] |
| ESP32-S3 önerilen tek besleme akımı | ≥ 500 mA | ESP32-S3 DS §5.2 not 4 |
| ESP32-S3 kümülatif IO çıkış akımı (abs. max) | 1500 mA | ESP32-S3 DS Tablo 5-1 |
| Kümülatif giriş akımı | 0.5 A min | ESP32-S3 DS Tablo 5-2 |

→ 3.3 V rayında **1 A** donanımsal tavan var; bu projede tepe tüketim ~0.2–0.35 A (bkz. §7). **Ray kapasitesi yeterli.**

**Ancak batarya düşükken regülasyon kaybı var:** AP3428 bir **buck**'tır (boost değil), `Vin min 2.5 V` olsa da çıkışı girişi geçemez. VIN = VBAT − Q1 düşümü. Li-Po 3.0 V'a indiğinde `VIN ≈ 2.95 V < 3.318 V` hedefi → 3V3 rayı **~2.9 V'a düşer**, ESP32-S3'ün önerilen minimumu **3.0 V** (DS Tablo 5-2). → **düşük bataryada brown-out riski** (çıkarım; ölçülmedi).

### 1.4 Her IO pininin maksimum kaynak/emme akımı — kritik düzeltme

| Parametre | Değer | Koşul | Kaynak |
|---|---|---|---|
| `IOH` (kaynak / source) | **40 mA** (typ) | VDD=3.3 V, VOH ≥ 2.64 V, `PAD_DRIVER=3` | ESP32-S3 DS Tablo 5-4; [ES] |
| `IOL` (emme / sink) | **28 mA** (typ) | VDD=3.3 V, VOL = 0.495 V, `PAD_DRIVER=3` | ESP32-S3 DS Tablo 5-4; [ES] |
| **Varsayılan sürüş gücü** | **20 mA** (diğer tüm pinler) | reset sonrası | ESP32-S3 DS §2 not 5 |
| Varsayılan sürüş gücü istisnaları | GPIO17/18 → 10 mA; GPIO19/20 → 40 mA | — | aynı |
| Kümülatif IO çıkış akımı | 1500 mA (abs. max) | tüm pinler | DS Tablo 5-1 |
| `VOH` / `VOL` | ≥ 0.8×VDD / ≤ 0.1×VDD | yüksek empedanslı yük | DS Tablo 5-4 |

**Arduino çekirdeği sürüş gücünü yükseltmiyor — doğrulandı:**
`~/.arduino15/.../cores/esp32/esp32-hal-gpio.c:92-130` içindeki `__pinMode()` yalnızca `gpio_config()` çağırır; **`gpio_set_drive_capability()` çağrısı yoktur**. Yani `pinMode(OUTPUT)` sonrası pin, IDF varsayılanı olan **GPIO_DRIVE_CAP_2 = 20 mA** sürüş gücünde kalır. 40 mA'ya çıkmak için açıkça `gpio_set_drive_capability(pin, GPIO_DRIVE_CAP_3)` gerekir (projede böyle bir çağrı yok).

**Proje dokümanındaki hata:** `ASSET_2.0_PINOUT.md:8,77,212` ve `PINOUT_V2.md:43` "ESP32 limiti pin başına 40 mA" diyerek **kaynak akımı** limitini **emme** için kullanıyor. Tasarım **sink** (emme) olduğu için geçerli sayı **28 mA** (ve varsayılan ayarda 20 mA). 25 mA'lik yük:
- `IOL = 28 mA`'nin **%89**'u → marj çok dar,
- varsayılan sürüş gücü `20 mA`'nin **%125**'i → **spesifikasyon dışı**.

Pratik sonuç: `VOL` 0.495 V'u aşar (yük 3.3 V yerine ~2.8 V görür), pin içinde ~15–20 mW ısı oluşur, uzun vadede güvenilirlik düşer. **Öneri:** yükü tek pinden sürmek yerine §6'daki logic-level MOSFET'i kullanmak veya LED akımını düşürüp buzzer'ı ayrı pine almak.

### 1.5 ESP32-S3 ADC özellikleri ve A0 = GPIO4

| Parametre | Değer | Kaynak |
|---|---|---|
| ADC tipi | 2 × **12-bit SAR**, 20 kanal | DS §1, §4.2.2.1 |
| **ADC1 kanalları** | **GPIO1…GPIO10** = ADC1_CH0…CH9 | DS §2 Tablo "Pin Overview" (`:1345-1354`) |
| **ADC2 kanalları** | GPIO11…GPIO20 = ADC2_CH0…CH9 | DS (`:1355-1361`) |
| **A0 = GPIO4** | **ADC1_CH3** ✔ | `pins_arduino.h:37` + DS |
| ADC2 kısıtı | Wi-Fi aktifken ADC2 kullanılamaz (klasik ESP32 kısıtı; S3'te de çift kullanımda çakışma) | — |
| Örnekleme hızı | ≤ 100 kSPS | DS Tablo 5-5 |
| DNL / INL | ±4 LSB / ±8 LSB | DS Tablo 5-5 |
| Ölçüm koşulu | **harici 100 nF kapasitör** bağlı, DC giriş | DS §5.5 başlığı |

**Zayıflatma (attenuation) tablosu — DS Tablo 5-6:**

| Arduino sabiti | ATTEN | Etkin ölçüm aralığı | Toplam hata |
|---|---|---|---|
| `ADC_0db` | ATTEN0 | 0 – **850 mV** | ±5 mV |
| `ADC_2_5db` | ATTEN1 | 0 – **1100 mV** | ±6 mV |
| `ADC_6db` | ATTEN2 | 0 – **1600 mV** | ±10 mV |
| `ADC_11db` | ATTEN3 | 0 – **2900 mV** | **±50 mV** |

**Kritik:** Firmware `analogSetAttenuation(ADC_11db)` kullanıyor ve yorumu **"0..~3.1 V"** diyor (`asset_node_ble.ino:214`). Veri sayfası etkin aralığı **2900 mV** olarak veriyor. Deneyap dokümanı ise analog pinlerin **~3.15 V**'ta 4095'e doyduğunu söylüyor ([W]). Yani:
- Üst sınır ~2.9–3.15 V; **3.3 V'a kadar ölçüm yok**.
- 2900 mV üzerinde okuma **doygun** ve hata ±50 mV.
- 12-bit LSB ≈ 2.9 V / 4095 ≈ **0.71 mV** (pratikte gürültü nedeniyle daha kaba).

**Bölücü tasarımı bu aralığa uyuyor mu?** MQ-2 AOUT max ~5 V → bölücü sonrası ~2.5 V < 2.9 V ✔ (marj var). Ama §3.4'te görüleceği gibi gerçek bölme oranı 0.5'ten küçük olduğu için A0'a ulaşan tepe gerilim ~1.9–2.3 V olur; bu **ADC'nin alt yarısını** kullanmak demektir → çözünürlük kaybı.

**Ek not:** `analogSetAttenuation()` çekirdekte **global** bir değişkeni yazar (`esp32-hal-adc.c:60-62`) ve `analogRead` içinde `esp_adc_cal_characterize()` ile kalibrasyon uygulanır (`:226-232`). Yani okunan değer ham oran değil, kalibre edilmiş mV üzerinden hesaplanır — firmware'in "ham ADC" dediği değer aslında kalibre edilmiş sayıdır. (Bu, eşik kalibrasyonunun taşınabilirliğini etkiler.)

### 1.6 Strapping pinler ve özel işlev çakışmaları

**ESP32-S3 strapping pinleri:** `GPIO0`, `GPIO3`, `GPIO45`, `GPIO46` (DS §2 Tablo not `:1297`, §3 `:1591-1613`).

| Pin | GPIO | Strapping? | Özel işlev | Projede kullanım | Risk |
|---|---|---|---|---|---|
| **D1** | **GPIO2** | **HAYIR** ✔ | ADC1_CH1, TOUCH2, FSPIQ | LED + buzzer sink | **Strapping riski yok** (iyi haber) |
| **D4** | **GPIO42** | **HAYIR** | **MTMS — JTAG TMS** (doğrulandı) | DHT11 DATA | JTAG hata ayıklaması kullanılırsa çakışır; ayrıca resmî dokümanda **`SS` (SPI CS)** olarak da tanımlı → SPI kullanılırsa çakışır |
| D0 | GPIO1 | HAYIR | ADC1_CH0, TOUCH1 | boş | — |
| D15 | GPIO0 | **EVET** | Boot mode | boş (kart üstü buton) | Harici yük bağlanırsa boot bozulur |
| D13 | GPIO3 | **EVET** | JTAG kaynak seçimi | boş | — |
| D9 | GPIO48 | HAYIR | RGB LED (WS2812) | boş | Harici bağlantı yapılmamalı ([W]) |
| D2/D3 | GPIO43/44 | HAYIR | U0TXD/U0RXD (USB-Serial) | boş | Yükleme sırasında bağlanmamalı ([W]) |
| D10/D11 | GPIO47/GPIO21 | HAYIR | SDA/SCL, 10k pull-up | boş | I2C konnektörü |

**"GPIO42 = MTMS/JTAG, gerçek mi?" → EVET, doğrulandı.** ESP32-S3 DS Tablo "Pin Overview" satırı: `48  MTMS  IO  VDD3P3_CPU  IE  ...  IO MUX` (`es3.txt:838`) ve pad tablosunda `48  GPIO42  MTMS  I1  GPIO42 I/O/T` (`:1090`). Deneyap'ın resmî pin tablosu da `D4 → MTMS (GPIO42)` ve JTAG kolonunda `MTMS` yazıyor ([PT] satır "D4").

**JP1/MTMS'in reset davranışı:** DS not 7 — `EFUSE_DIS_PAD_JTAG = 0` ise JTAG pinlerinde **dahili weak pull-up (WPU) etkindir**; `=1` ise pin **yüzer**. Yani DHT hattı reset anında muhtemelen dahili pull-up ile HIGH'ta kalır (DHT idle durumu için uygun). Kesin eFuse değeri **DOĞRULANAMADI**.

**D1 = GPIO2 strapping olmadığı için** "boot sırasında yanlış seviye" riski yoktur. Ancak reset anında GPIO2 **yüksek empedanslıdır** (ne WPU ne WPD varsayılanı); proje dokümanındaki "reset sırasında kısa bip normaldir" gözlemi (`PINOUT_V2.md:57`) bu yüzen durumla açıklanabilir, fakat **kesin neden DOĞRULANAMADI** (ROM bootloader'ın pin sürme davranışı incelenmedi).

> **Not:** EK-B §Ç-1, `D1 = GPIO22` iddiasının yanlış olduğunu ve ESP32-S3'te GPIO22 bulunmadığını ayrıntılı olarak kanıtladı. Bu raporda bağımsız olarak doğrulandı: `pins_arduino.h:58 → D1 = 2`; ESP32-S3 pin listesinde GPIO22/23/24/25 yoktur.

### 1.7 USB-C bağlantısı — şemadan çıkan uyarı

`DY1Av2_Sematik.pdf` P1 (USB Type-C) bloğunda **CC1 (pin 4) ve CC2 (pin 5) kırmızı X ile "bağlantısız"** işaretli; 5.1 kΩ CC pull-down dirençleri **yok**.

**Sonuç:** USB-C → USB-C kablo ile USB-C kaynağa bağlanırsa, kaynak CC üzerinden sink algılamaz ve **VBUS vermeyebilir**. USB-A → USB-C kablo ile sorun yoktur (VBUS sürekli açık). Projede kullanılan kablo tipi **DOĞRULANAMADI — fiziksel kontrol gerekli**. (Ayrıca pin 4/5 X işaretleri şema çizim tercihi de olabilir; PCBA'da 5.1k direnç varlığı fiziksel olarak teyit edilmeli.)

---

## 2. MQ-2 duman/gaz sensörü (4 pinli hazır modül)

### 2.1 Sensör (sensör elemanı) — doğrulanmış teknik özellikler

| Parametre | Sembol | Değer | Kaynak |
|---|---|---|---|
| Isıtıcı gerilimi | V_H | **5.0 V ± 0.2 V** (AC veya DC) | [MQ2] Tablo |
| Isıtıcı direnci | R_H | **31 Ω ± 3 Ω** (oda sıcaklığı) | [MQ2] |
| Isıtıcı gücü | P_H | **≤ 900 mW** | [MQ2] |
| → Isıtıcı akımı (hesap) | I_H | `5.0 / 31 ≈ **161 mA**` (147–179 mA aralığı: 34–28 Ω) | hesap |
| Devre gerilimi | V_C | ≤ 24 V DC | [MQ2] |
| Yük direnci | R_L | **Ayarlanabilir** (adjustable) | [MQ2] |
| Sensör direnci | R_S | **2 kΩ – 20 kΩ** (2000 ppm C₃H₈'de) | [MQ2] |
| Duyarlılık | S | `Rs(hava)/Rs(1000 ppm izobütan) ≥ 5` | [MQ2] |
| Eğim | α | ≤ 0.6 (R5000/R3000 CH₄) | [MQ2] |
| **Ön ısınma (preheat)** | — | **> 48 saat** | [MQ2] "Condition" |
| Test koşulu | V_C, V_H | 5.0 ± 0.1 V, 20 °C ± 2 °C, %65 ± %5 RH | [MQ2] |
| Ölçüm aralığı | — | 300 – 10 000 ppm (yanıcı gaz) | [MQ2] |
| Algılama | — | Yanıcı gaz **ve duman** | [MQ2] |

**Sıcaklık/nem bağımlılığı:** [MQ2] Şekil 2 — `Rs/Ro` oranı −20…+50 °C ve %30–85 RH aralığında yaklaşık **0.7 – 1.7** bandında değişiyor (yani **±%30–40** sapma). Orman yangını düğümü açık havada çalışacağı için bu, eşik kalibrasyonunu ciddi biçimde kaydırır.

**Proje ile çelişki:** `PINOUT_V2.md:141` "20–30 saniye ısınma" diyor, kalibrasyon notu ~30–90 dakikalık burn-in'den söz ediyor. Veri sayfası ise **>48 saat** ön ısınma istiyor. 90 dakika, veri sayfası koşuluna göre **çok kısa**; baseline kayması bu yüzden beklenmeli.

### 2.2 Modül (4 pinli breakout) — kısmen doğrulanamadı

Fotoğrafta görülen mavi PCB (`docs/fotolar/crop_topdown_detail.jpg`, sağ kenar), klasik **LM393 karşılaştırıcılı** MQ-2 breakout'udur.

| Öğe | Durum | Kanıt |
|---|---|---|
| Pin dizilimi `VCC / AOUT / GND / D0` | Proje dokümanında ve 4 pinli standart modülde bu sıra | `PINOUT.md:36-40` |
| **Onboard R_L değeri** | **DOĞRULANAMADI** — modüle göre 1 k–10 k arası değişir; bazı modüllerde trimpot AOUT'un yük direnci olarak da çalışır | fiziksel kontrol gerekli |
| D0 karşılaştırıcı | LM393 + trimpot (eşik) + LED; **D0 projede bağlanmıyor** | fotoğraf; `PINOUT.md:41` |
| AOUT tamponlanmış mı? | **HAYIR** (tipik modülde AOUT doğrudan Rs/R_L düğümünden alınır) — modül bazında DOĞRULANAMADI | — |
| AOUT çıkış aralığı | `0 … V_CC` (yani 0–5 V); teorik `V_out = V_CC·R_L/(R_S+R_L)` | [MQ2] temel test devresi |
| AOUT çıkış empedansı | `Z_out ≈ R_S ‖ R_L` → **1.7 kΩ … 6.7 kΩ** (R_L = 10 k varsayımıyla) | hesap ([MQ2] R_S aralığı) |

> ⚠️ **Kritik:** "R_L = 10 kΩ" bir **varsayımdır**. Modül üzerindeki gerçek R_L ölçülmeden tüm bölücü/ölçek hesapları kesinleşmez. Bu, raporun **1 numaralı belirsizliğidir**.

### 2.3 10k:10k bölücü + ESP32 ADC — elektriksel sakınca analizi

**Neden bölücü var?** MQ-2 AOUT 5 V'a kadar çıkabilir; ESP32-S3 ADC'si ~2.9–3.15 V'ta doygunluğa ulaşır (§1.5). 10k:10k doğru fikirdir.

**Sorun 1 — bölme oranı 0.5 değil (sistematik hata).** Sensör çıkışı ideal gerilim kaynağı değil; seri empedansı `Z_s = R_S‖R_L`. Bölücü bu empedansı yükler:

```
V_A0 = V_out · R2 / (Z_s + R1 + R2)      (R1 = R2 = 10 kΩ)
```

| R_S (gaz durumu) | Z_s = R_S‖R_L | Gerçek oran | İdeal 0.5'e göre hata | Gerekli çarpan |
|---|---|---|---|---|
| 2 kΩ (yoğun gaz) | 1.67 kΩ | **0.462** | **−8 %** | 2.17 |
| 5 kΩ | 3.33 kΩ | **0.429** | **−14 %** | 2.33 |
| 10 kΩ | 5.00 kΩ | **0.400** | **−20 %** | 2.50 |
| 20 kΩ (temiz hava) | 6.67 kΩ | **0.375** | **−25 %** | 2.67 |

Sonuç: firmware'in sabit `×2` telafisi (`asset_node_ble.ino:244`) **gerçek oranı %8–25 eksik telafi eder** ve hata **gaz konsantrasyonuna bağlı olarak değişir**. Yani:
- Temiz havada baseline ~%25 düşük görünür → eşik 1500 ampirik olarak buna göre kalibre edilmiş (bu yüzden "çalışıyor").
- Gaz yoğunlaştıkça hata azalır → **yanıt eğrisi sıkışır (non-lineer bozulma)**. Eşik davranışı gaz seviyesine göre değişir.
- Bu bir "kalibrasyon" değil, **çalışma noktasına bağlı bir hata**dır.

**Sorun 2 — kaynak empedansı / ADC örnekleme.** A0 pinindeki Thevenin direnci:

| R_S | Z_s | R_th = (Z_s+10k)‖10k |
|---|---|---|
| 2 kΩ | 1.7 kΩ | **5.4 kΩ** |
| 10 kΩ | 5.0 kΩ | **6.0 kΩ** |
| 20 kΩ | 6.7 kΩ | **6.2 kΩ** |

ESP32 ADC'si anahtarlamalı kapasitör girişlidir; Espressif ölçümleri **harici 100 nF kapasitör** ile yapıyor (DS §5.5). 5–6 kΩ kaynak empedansı + kapasitörsüz giriş → **örnekleme oturma hatası** ve örnekten örneğe sapma. Firmware'in 200 örnek ortalaması bunu **azaltır ama ortadan kaldırmaz**; ayrıca örnekler arasındaki 200 µs bekleme, S3 ADC'sinin 100 kSPS tavanına göre gereğinden uzundur (döngü süresini boşa harcar).
**Öneri:** A0 ile GND arasına **100 nF** (X7R) eklemek; bölücüyü 2.2k:2.2k'ya düşürmek yerine (sensörü daha çok yükler) **op-amp buffer** (ör. MCP6001, tek besleme 3.3 V, rail-to-rail) kullanmak; ya da en azından `×2` yerine **ampirik, R_S'e bağlı olmayan** tek noktalı kalibrasyonu kabul etmek.

**Sorun 3 — gürültü.** Proje dokümanı MQ-2 hattında **~340 mV pp** gürültü (~380 ADC sayısı) ölçmüş (`PINOUT.md:167`). Bu, ısıtıcının PWM'siz DC sürülmesine rağmen görülen tipik bir durumdur; 100 nF + kısa kablo + ortak GND yıldız bağlantı önerilir. 340 mV pp, 0.71 mV/LSB ile ~480 LSB'ye denk gelir — 200 örnek ortalaması bunu ~34 LSB'ye indirir (√200 ≈ 14 kat).

### 2.4 MQ-2 modülü — pin dizilimi

```
      +---------------------+
      |  MQ-2 MODULE (mavi) |
      +---------------------+
        |    |    |    |
       VCC  AOUT GND  D0
       5V   →A0  0V   (NC)
```
Kaynak: `docs/ASSET_2.0_PINOUT.md:36-41`. Modül üzerindeki baskı sırası **fiziksel olarak teyit edilmeli** (bazı modüllerde sıra `VCC/D0/GND/AOUT`'tur) — **DOĞRULANAMADI**.

---

## 3. DHT11 sıcaklık/nem sensörü (4 pinli)

### 3.1 Doğrulanmış teknik özellikler

| Parametre | Değer | Kaynak |
|---|---|---|
| Besleme | **DC 3.3 – 5.5 V** → **3.3 V'ta çalışır** ✔ | [DHT11] §5 |
| Akım (ölçüm) | **0.3 mA** | [DHT11] |
| Akım (bekleme) | **60 µA** | [DHT11] |
| **Örnekleme periyodu** | **> 2 s** (bu veri sayfası sürümü); "> 5 s önerilir" | [DHT11] §5, §6 |
| Nem doğruluğu | **±%5 RH** (25 °C) | [DHT11] |
| Nem tekrarlanabilirlik | ±%1 RH | [DHT11] |
| Sıcaklık doğruluğu | **±2 °C** (25 °C) | [DHT11] |
| Sıcaklık tekrarlanabilirlik | ±1 °C | [DHT11] |
| Çözünürlük (gerçek) | Nem 1 %RH, sıcaklık 1 °C — *"the fractional portion … of 0"* | [DHT11] §7 |
| Tepki süresi | Nem 6 s (1/e), sıcaklık 10 s | [DHT11] |
| Histerezis | < ±0.3 %RH | [DHT11] |
| Uzun dönem kararlılık | < ±0.5 %RH/yıl | [DHT11] |
| Pull-up | **~5.1 kΩ** (tipik); 10 kΩ kabul edilebilir | [DHT11] §6 |
| 3.3 V'ta kablo sınırı | **< 100 cm** (gerilim düşümü ölçüm hatası yapar) | [DHT11] §6 |

### 3.2 Pin dizilimi — doğrulandı

| Pin | İşlev | Projede |
|---|---|---|
| 1 | **VDD** (3.3–5.5 V) | 3.3 V ✔ |
| 2 | **DATA** (tek kablo, open-drain) | **D4 = GPIO42** + 10 kΩ pull-up ✔ |
| 3 | **NC** (bağlanmaz) | boş ✔ |
| 4 | **GND** | ortak GND ✔ |

Kaynak: [DHT11] §5 "Pin Description" + `PINOUT.md:44-51`. Proje bağlantısı **veri sayfasıyla birebir uyumlu**.

### 3.3 Uyumluluk değerlendirmesi
- **3.3 V besleme:** uygun (min 3.3 V). Sınırda; kabloyu < 1 m tutmak şart.
- **Pull-up:** 10 kΩ kullanılıyor; veri sayfası 5.1 kΩ öneriyor. 10 kΩ, 100 cm altı kablo ve 3.3 V'ta **yükselme süresini uzatır** → bit hataları. Proje dokümanı zaten "DHT11 3–5 °C sıçrıyor → pull-up zayıf" sorununu not etmiş (`PINOUT_V2.md:96`). **Öneri: 4.7–5.1 kΩ'a düşür.**
- **Örnekleme:** firmware 5 s'de bir okuyor (`asset_node_ble.ino:322`) → veri sayfasının ">2 s / >5 s" koşulunu **karşılar** ✔
- **Çözünürlük uyuşmazlığı:** firmware `temp_c_x10` (0.1 °C) ve `humidity_pct` yayınlıyor, ama DHT11 ondalık kısmı **her zaman 0** gönderir ([DHT11] §7). Yani 0.1 °C'lik alan **yanlış bir hassasiyet izlenimi** verir; gerçek adım 1 °C. Ayrıca firmware `DHT_MAX_TEMP_STEP 1.0 °C` ile sınırlıyor (`:99`) — bu, sensörün kendi adımıyla aynı; ani gerçek değişimleri de bastırır.
- **Nem ölçüm aralığı:** veri sayfası bu sürümde 20–90 %RH tipik; proje %0–100 kabul ediyor (`asset_node_ble.ino:255`) → alt/üst uçlarda **doğruluk garantisi yok**.

---

## 4. Aktif buzzer (3.3 V) ve 5 mm kırmızı LED

### 4.1 Bağlantı topolojisi — doğru mu?

```
3.3V ──[ R 220–330Ω ]── LED anot ▸ LED katot ──┐
                                               ├── D1 (GPIO2)
3.3V ────────────── buzzer (+) ▸ buzzer (−) ───┘
```

| Kontrol | Sonuç |
|---|---|
| Topoloji | **Low-side / sink (active-LOW)** — doğru ve yaygın bir yöntem ✔ |
| `D1 = HIGH` | Her iki yükün iki ucu da 3.3 V → potansiyel farkı 0 → **kapalı** ✔ |
| `D1 = LOW` | 3.3 V yük üzerinden pine akar → **açık** ✔ |
| Mantık | `digitalWrite(LOW)` = alarm ✔ (firmware ile tutarlı) |
| Başlatma sırası | `INPUT_PULLUP → HIGH → OUTPUT` — iyi pratik ✔ (`asset_node_ble.ino:204-207`) |

**Topoloji doğru, ancak 4 risk var:**

1. **Akım bütçesi (§1.4):** 25 mA, varsayılan 20 mA sürüş gücünün üzerinde, `IOL` 28 mA'nin %89'unda.
2. **Endüktif geri tepme:** Aktif buzzer (özellikle **manyetik/elektromanyetik** tip) bir bobin içerir. Pin HIGH'a çekildiğinde `V = L·di/dt` ile D1 üzerinde **3.3 V'un üzerine** sıçrama oluşur → GPIO ESD diyotlarına akım. **Önlem: buzzer'a paralel ters diyot (1N4148; katot 3.3 V'a, anot D1'e) + 100 nF.** Projede **yok**.
3. **Koruma yok:** D1 doğrudan yüke bağlı; yük tarafında kısa devre → pin akım limiti aşılır. Seri direnç / transistör yok.
4. **Buzzer tipi bilinmiyor:** 3.3 V'ta çalışan **aktif** buzzer mı, 5 V'luk mu, piezo mu? 5 V'luk bir aktif buzzer 3.3 V'ta **çok zayıf** ses verir. Fotoğrafta siyah silindirik, üstünde `+` işaretli bir aktif buzzer görülüyor (`crop_topdown_detail.jpg`) — **tip/etiket okunamadı → DOĞRULANAMADI**.

### 4.2 LED akımı — 220 Ω / 330 Ω hesabı

Kırmızı 5 mm LED için tipik `V_F = 1.8–2.2 V`. Sink durumunda `I = (3.3 − V_F − V_OL) / R`.

| R | V_F | V_OL = 0.10 V | V_OL = 0.45 V |
|---|---|---|---|
| **220 Ω** | 1.8 V | 6.4 mA | 4.8 mA |
| 220 Ω | 2.0 V | 5.5 mA | 3.9 mA |
| 220 Ω | 2.2 V | 4.5 mA | 3.0 mA |
| **330 Ω** | 1.8 V | 4.2 mA | 3.2 mA |
| 330 Ω | 2.0 V | 3.6 mA | 2.6 mA |
| 330 Ω | 2.2 V | 3.0 mA | 2.0 mA |

Fotoğraftaki direnç bantları **kırmızı-kırmızı-kahverengi-altın = 220 Ω ±%5** olarak okunuyor (`crop_topdown_detail.jpg`, `crop_deneyap_board.jpg`). Yani LED akımı **~4–6 mA** — 20 mA'lik tipik bir 5 mm LED için **oldukça düşük** (loş). 330 Ω ile daha da düşük (2–4 mA).

> **Not:** `V_OL` 25 mA yükte 0.45 V'a kadar çıkabilir; LED tek başına 5 mA çektiğinde `V_OL` ~0.15 V olur. Tablo her iki uç için verildi.

### 4.3 "Toplam ~25 mA" iddiasının denetimi

| Yük | Hesap | Akım |
|---|---|---|
| LED (220 Ω) | bkz. §4.2 | **~5 mA** |
| Buzzer | tipik 3.3 V aktif buzzer | **~10–25 mA** (parça no. yok → DOĞRULANAMADI) |
| **Toplam** | | **~15–30 mA** |

Dokümanın "≈25 mA" değeri **makul bir üst tahmin**, ancak LED payı (~5 mA) belgede olduğundan büyük gösterilmiş. Gerçek değer **ölçülmeli** (multimetre ile D1 akımı).

---

## 5. IRF5210 neden çalışmadı — veri sayfası kanıtı

### 5.1 Doğrulanmış parametreler

| Parametre | Değer | Koşul | Kaynak |
|---|---|---|---|
| Tip | P-channel HEXFET, TO-220 | — | [IRF5210] |
| `V_(BR)DSS` | −100 V | V_GS=0, I_D=−250 µA | [IRF5210] |
| `I_D` (sürekli) | −40 A | T_C=25 °C, **V_GS = −10 V** | [IRF5210] |
| **`R_DS(on)`** | **0.06 Ω max** | **V_GS = −10 V**, I_D = −24 A | [IRF5210] Tablo |
| **`V_GS(th)`** | **−2.0 V … −4.0 V** | V_DS=V_GS, I_D=−250 µA | [IRF5210] Tablo |
| `Q_g` (toplam gate yükü) | 180 nC | I_D=−21 A | [IRF5210] |
| `R_DS(on)` @ −4.5 V | **veri sayfasında YOK** | — | — |
| `R_DS(on)` @ −3.3 V | **veri sayfasında YOK** | — | — |

### 5.2 Kanıt zinciri — 3.3 V gate ile neden uygun değil

1. **Eşik gerilimi 3.3 V'a çok yakın.** `V_GS(th)` üst sınırı **−4.0 V**. `V_GS = −3.3 V` uygulandığında, üst sınırda bir parça **eşiğin altında** kalır → kanal neredeyse hiç açılmaz.
2. **`R_DS(on)` yalnızca −10 V için garanti ediliyor.** −4.5 V veya −3.3 V için **hiçbir garanti yok**. Üretici bu parçayı "logic-level" olarak **sınıflandırmıyor**.
3. **3.3 V'ta beklenen davranış:** Eşiğin hemen üzerinde MOSFET **doyma (saturation) bölgesinde** çalışır; `R_DS(on)` onlarca ohm–yüzlerce ohm mertebesine çıkar. 25 mA'lik yükte bile `V_DS` 1–3 V'a ulaşabilir → yüke kalan gerilim **1.5–2 V**.
4. **Gözlenen semptom birebir uyuyor:** "LED sönük, buzzer zayıf" (`PINOUT.md:6`). Yani MOSFET tam iletime geçmedi, yük üzerinde gerilim düştü.
5. **Ek dezavantaj:** `Q_g = 180 nC` ve büyük `C_iss` → GPIO'nun 20 mA sürüş gücüyle anahtarlama yavaş; PWM uygulansaydı ısınma olurdu. (Bu projede DC kullanıldığı için ikincil.)

**Sonuç:** IRF5210'ın devreden çıkarılması **teknik olarak doğru karardır**. Parça, −10 V gate sürüşü gerektiren bir "standard-level" P-MOSFET'tir.

### 5.3 Alternatif öneriler (3.3 V gate ile gerçekten çalışan parçalar)

Tasarım **low-side sink** olduğu için doğru seçim **N-kanal logic-level** MOSFET'tir.

| Parça | Tip | `V_GS(th)` | `R_DS(on)` @ 2.5 V | `R_DS(on)` @ 4.5 V | `I_D` | Kılıf | Kaynak |
|---|---|---|---|---|---|---|---|
| **AO3400A** ⭐ | N-ch | 0.65 / 1.05 / **1.45 V** | **< 48 mΩ** | < 32 mΩ | 5.7 A | SOT-23 | [AO3400A] |
| **AO3401A** | P-ch (high-side ist.) | −0.5 / −0.9 / **−1.3 V** | **< 85 mΩ** | < 60 mΩ | −4 A | SOT-23 | [AO3401A] |
| IRLZ44N | N-ch | 1.0–2.0 V | — | ~25 mΩ @5 V | 47 A | TO-220 | (3.3 V'ta garanti yok → **önerilmez**) |
| 2N7002 | N-ch | 0.8–3.0 V | — | — | 0.3 A | SOT-23 | 3.3 V'ta `R_DS(on)` yüksek → küçük yükler için sınırda |

**Önerilen devre (tek parça, 3 kuruş):**
```
3.3V ──[220Ω]── LED ──┐
3.3V ────────── buzzer ─┤
                        ├── AO3400A Drain (SOT-23 pin 3)
                        │   AO3400A Source (pin 2) ── GND
D1 (GPIO2) ──[100Ω]─────┘   AO3400A Gate (pin 1)
                              + 100 kΩ gate–GND (pull-down, boot'ta kapalı kalsın)
```
- `R_DS(on)` @ 3.3 V ≈ 40–50 mΩ → 25 mA'de düşüm **~1 mV**. GPIO yalnızca gate kapasitansını sürer (< 1 mA).
- Gate'e seri 100 Ω + 100 kΩ pull-down: boot sırasında pin yüzerken yük **kesin kapalı**.
- Buzzer'a paralel 1N4148 + 100 nF (§4.1).
- **P-kanal high-side tercih edilirse:** AO3401A, `V_GS(th) = −1.3 V max`, `R_DS(on) < 85 mΩ @ −2.5 V` → 3.3 V gate ile **doğrudan** çalışır. (IRF5210'ın tam tersi.)

---

## 6. Enerji bütçesi

### 6.1 Varsayımlar
- VIN = USB 5 V − D1 düşümü ≈ **4.6 V**; DC-DC verimi **%88** (buck), **%85** (boost) varsayıldı.
- 3V3 yükleri: ESP32-S3 (BLE advertising, 5 s'de bir kısa TX), DHT11, LED, buzzer.
- 5V yükü: yalnızca MQ-2 ısıtıcısı (161 mA @ 5.0 V = 0.81 W).
- ESP32-S3 akım değerleri: modem-sleep aktif **32 mA** [PC]; TX tepe **310 mA** (Wi-Fi 802.11b, %100 duty) [PC]. **BLE TX tepe akımı resmî tabloda ayrı verilmemiş** → 130 mA varsayıldı (DOĞRULANAMADI; Wi-Fi 310 mA üst sınır olarak alındı).

### 6.2 5 V rayı

| Yük | Gerilim | Akım | Güç | Ray payı (0.5 A) |
|---|---|---|---|---|
| MQ-2 ısıtıcı | 5.0 V | **161 mA** | 0.81 W | **%32** |
| **Toplam 5 V** | | **161 mA** | **0.81 W** | **%32** |

→ 5 V rayı **kapasite olarak yeterli** (0.5 A'nın %32'si). **Ancak** U4 boost IC'sinin gerçek akım limiti bilinmiyor; 161 mA sürekli yük küçük bir SOT-23-5 boost için **ısınma** yaratabilir. Fiziksel olarak U4 üzerindeki sıcaklık ölçülmeli (parmak/termal).

### 6.3 3.3 V rayı

| Yük | Nominal | Tepe | Not |
|---|---|---|---|
| ESP32-S3 (modem-sleep, CPU aktif) | 32 mA | — | [PC] |
| ESP32-S3 BLE TX (burst) | — | ~130 mA (vars.) | [PC]'de BLE ayrı yok |
| DHT11 | 0.3 mA | 0.3 mA | [DHT11] |
| LED (220 Ω) | 0 / 5 mA | 5 mA | §4.2 |
| Buzzer | 0 / 15 mA (vars.) | 25 mA | DOĞRULANAMADI |
| **Toplam 3.3 V** | **~33 mA** | **~190 mA** | 1 A'nın **%19**'u |

**En kötü durum (Wi-Fi TX senaryosu, BLE yerine):** 32 + 310 + 0.3 + 5 + 25 = **~372 mA** → 1 A'nın **%37**'si. Yine güvenli.

### 6.4 USB 5 V beslemesi bu yükü kaldırır mı?

VIN üzerinden çekilen akım (`P/(VIN·η)`):

| Senaryo | P(5V) | P(3V3) | **I(VIN)** | 500 mA USB portunun kullanımı |
|---|---|---|---|---|
| Nominal (alarm yok, BLE idle) | 0.81 W | 0.11 W | **226 mA** | %45 |
| Tepe (BLE TX + alarm açık) | 0.81 W | 0.63 W | **354 mA** | %71 |
| En kötü (Wi-Fi TX + alarm) | 0.81 W | 1.11 W | **472 mA** | **%94** |

**Değerlendirme:**
- **Standart bir USB 2.0 portu (500 mA)** nominal ve tepe senaryolarda **yeterli**, en kötü senaryoda **%94 doluluk** ile çok dar marj bırakır.
- **USB 3.x (900 mA)** veya **şarj adaptörü (≥1 A)** ile rahat.
- **USB-C → USB-C kablo kullanılıyorsa §1.7'deki CC sorunu nedeniyle VBUS hiç gelmeyebilir** → A→C kablo kullanılmalı.
- F1 sigortasının değeri bilinmiyor; 500 mA'lik bir PTC ise **açma riski** var (DOĞRULANAMADI).
- **Gerçek tüketim ölçülmelidir** — bu tablo veri sayfası + hesap tabanlıdır, ölçüm değildir.

### 6.5 Pil (18650 / Li-ion) senaryosu — neden sorunlu

VIN = VBAT ≈ 3.7 V, verim %85 varsayımı:

| Senaryo | Toplam güç | Batarya akımı | 2000 mAh 18650 ömrü |
|---|---|---|---|
| **Yalnızca MQ-2 ısıtıcısı** | 0.81 W | ~256 mA | **~7.8 saat** |
| Tüm sistem (3V3 ~100 mA ort.) | 1.14 W | ~361 mA | **~5.5 saat** |

**Sorunlar:**
1. **Isıtıcı sürekli açık** → batarya ömrü saat mertebesinde. 5 düğümlü bir orman ağında **pratik değil**.
2. **MQ-2 ısıtıcısı duty-cycle edilemez** — sensörün doğru okuma vermesi için sürekli 5 V gerekiyor ([MQ2] V_H 5.0±0.2 V). Kısık gerilimde Rs kayar, kalibrasyon bozulur.
3. **Düşük bataryada 3V3 regülasyonu düşer** (§1.3): AP3428 buck olduğu için VBAT < 3.4 V civarında 3V3 rayı hedefin altına iner → ESP32-S3 brown-out.
4. **Boost kaybı:** 3.7 V → 5.0 V dönüşümü ek kayıp; 0.81 W için bataryadan ~0.95 W çekilir.
5. **Öneri:** (a) güneş paneli + şarj (MCP73831 zaten kart üzerinde), (b) MQ-2 yerine **düşük güçlü** sensör (ör. sensör ısıtıcısını yalnızca ölçüm pencerelerinde açmak — ancak MQ-2 için bu doğru çalışmaz), veya (c) düğümleri **kablolu 5 V** ile beslemek.

---

## 7. Risk listesi

| # | Risk | Etki | Olasılık | Önlem |
|---|---|---|---|---|
| R1 | **Ortak GND yok / yıldız değil** | ADC okumaları kayar, DHT bit hatası, alarm titremesi | Orta | Tüm GND'ler tek noktada birleşsin; MQ-2 ısıtıcı akımı (161 mA) sensör GND'sinden geçmesin |
| R2 | **Ters polarite** (MQ-2 VCC/GND, DHT11 pin 1/4, buzzer +/−, LED anot/katot) | Sensör/modül kalıcı hasarı | Orta | Modül üzerindeki baskıyı teyit et; ters polarite diyodu ekle (5 V hattı) |
| R3 | **D1 kısa devre / aşırı akım** | GPIO kalıcı hasarı (mutlak max 1500 mA kümülatif; tek pin için garanti yok) | Düşük | Seri 100 Ω veya MOSFET; sigorta |
| R4 | **5 V rayı aşırı yük** (MQ-2 + başka yük) | U4 boost ısınması / çökmesi → MQ-2 ısıtıcı gerilimi düşer → yanlış okuma | Orta | 5 V rayına **başka yük ekleme**; U4 sıcaklığını ölç |
| R5 | **A0'a 3.3 V üzeri kaçak** (bölücü kopması) | ADC/GPIO hasarı (pin 5 V toleranslı değil, [PD]) | Düşük | A0'a seri 1 kΩ + 3.3 V zener/Schottky klemp |
| R6 | **Buzzer endüktif tepmesi** | GPIO ESD diyodu zorlanması, uzun vadede arıza | Orta | Paralel 1N4148 + 100 nF |
| R7 | **DHT11 10 kΩ pull-up + 3.3 V** | Bit hataları, sıçrayan sıcaklık | **Yüksek** (belgelenmiş) | 4.7 kΩ'a düşür, kabloyu < 1 m tut |
| R8 | **MQ-2 48 saat preheat yapılmaması** | Baseline kayması, yanlış eşik | **Yüksek** | En az 48 saat (tercihen 7 gün) sürekli enerjili burn-in |
| R9 | **Sıcaklık/nem etkisi** (±%30–40 Rs kayması) | Mevsimsel yanlış alarm / kaçırma | **Yüksek** | DHT11 ile sıcaklık/nem kompanzasyonu (backend'de) |
| R10 | **USB-C CC yok** | C→C kabloda hiç çalışmama | Orta | A→C kablo; PCBA'da 5.1k teyidi |
| R11 | **Batarya düşükken 3V3 çökmesi** | Reset döngüsü, veri kaybı | Orta | Brown-out eşiği + düşük batarya uyarısı (BAT = A8 = GPIO9 mevcut, kullanılmıyor) |
| R12 | **F1 sigorta değeri bilinmiyor** | Yanlış boyutlandırma → açma veya korumasızlık | Bilinmiyor | Fiziksel teyit |

---

## 8. DOĞRULANAMAYAN / BELİRSİZ maddeler (fiziksel kontrol gerekli)

> Aşağıdaki maddeler **doğrulanmadı**. Raporda bunlara dayanan hiçbir sayısal sonuç **kesin** sayılmamalıdır.

| # | Belirsizlik | Neden önemli | Nasıl doğrulanır |
|---|---|---|---|
| **B1** | **MQ-2 modülünün onboard `R_L` değeri** | Tüm bölücü/ölçek hesabı buna bağlı; `Rs‖RL` kaynak empedansını ve bölme oranını belirler | Modüldeki direnç/trimpot omajı multimetre ile ölçülür |
| **B2** | **U4 boost IC'sinin parça numarası ve gerçek akım limiti** | 161 mA ısıtıcı akımını kaldırabilir mi? Sıcaklık? | Kart üzerindeki SOT-23-5 kodunu oku (`crop_deneyap_board.jpg`'da görünmüyor — kartın **üst yüzü** fotoğraflanmalı) |
| **B3** | **F1 sigorta/PTC akım değeri** | USB 500 mA sınırında açma riski | Kart üzerindeki F1 markalaması |
| **B4** | **Buzzer tipi ve etiket değerleri** (aktif mi, 3.3 V mu 5 V mu, manyetik mi piezo mu) | Ses seviyesi + endüktif tepme riski + enerji bütçesi | Buzzer'ı söküp etiket/ölçüm; D1 akımını multimetre ile ölç |
| **B5** | **LED `V_F` ve gerçek akım** | §4.2 tablosu 1.8–2.2 V aralığına dayanıyor | 3.3 V + 220 Ω ile seri akım ölçümü |
| **B6** | **Kartın gerçekten 1A v2 olup olmadığı** | Doküman "ESP32-D0WD-V3" diyor; pin haritası tamamen değişir | Kart üstündeki model baskısı + `esptool chip_id` |
| **B7** | **MQ-2 modül pin sırası** (VCC/AOUT/GND/D0 mı?) | Ters bağlantı modülü yakar | Modül üzerindeki baskı |
| **B8** | **A0 hattında 100 nF var mı?** | ADC örnekleme hatası | Breadboard'da yok; nihai PCB'de eklenmeli |
| **B9** | **D1 (GPIO2) reset anındaki gerçek seviyesi / "kısa bip" nedeni** | Boot'ta yanlış alarm | Osiloskop ile D1 reset davranışı |
| **B10** | **PCBA'da USB-C CC1/CC2 5.1 kΩ var mı?** | C→C kablo ile beslenmeme | Kart alt yüzü + süreklilik ölçümü |
| **B11** | **ESP32-S3 `EFUSE_DIS_PAD_JTAG` değeri** | D4 (GPIO42/MTMS) reset'te pull-up'lı mı? | `espefuse.py summary` |
| **B12** | **Gerçek sistem akımı (5 V ve 3.3 V rayları)** | §6 tablosu hesap; ölçüm değil |USB güç ölçer + seri ampermetre |
| **B13** | **MQ-2 `V_H` gerçek değeri** (5 V pini gerçekten 5.0 V mu?) | 4.8 V altına düşerse Rs kayar ([MQ2] 5.0±0.2 V) | 5 V pini multimetre |
| **B14** | **Ortam sıcaklığı/nem kompanzasyonu yapılıyor mu?** | ±%30–40 Rs kayması | Backend `fusionEngine.js` incelenmeli (bu raporun kapsamı dışı) |

---

## 9. Kaynakça

### Birincil — üretici (Deneyap / T3 Vakfı)
- **[ŞEMA]** `DY1Av2_Sematik.pdf` — Deneyap Kart 1A v2 resmî şeması (Altium, 01.09.2022), "GÜÇ BLOĞU" / "ŞARJ ÜNİTESİ" blokları. `https://raw.githubusercontent.com/deneyapkart/deneyapkart-arduino-core/master/docs/DY1Av2_Sematik.pdf`
- **[PT]** `DY1Av2_DetaylıPinÖzellikleriTablosu.pdf` — pin ↔ GPIO ↔ özel işlev tablosu. `https://raw.githubusercontent.com/deneyapkart/deneyapkart-arduino-core/master/docs/DY1Av2_Detayl%C4%B1Pin%C3%96zellikleriTablosu.pdf`
- **[PD]** *Pin Tanımlamaları (DY1Av2)* — 5V = DC-DC **boost, 0.5 A**; 3V3 = DC-DC **buck, 1 A**; pinler **5 V toleranslı değil**. `https://docs.deneyapkart.org/tr/Cards/Deneyap-Kart-1A-v2/Pin-Definitions-dy1Av2.md`
- **[TS]** *Teknik Özellikler (1A v2)* — ESP32-S3, 12-bit ADC, 3.3 V ve 5 V çıkış, 3.3–5.5 V giriş. `https://docs.deneyapkart.org/tr/Cards/Deneyap-Kart-1A-v2/Technical-Specifications.md`
- **[ES]** *Elektriksel Özellikler (ESP32-S3)* — IOH 40 mA / IOL 28 mA, V_IH/V_IL. `https://docs.deneyapkart.org/tr/Cards/Deneyap-Kart-1A-v2/Electrical-Specifications-esp32-s3.md`
- **[PC]** *Güç Tüketimi (ESP32-S3)* — modem-sleep 32 mA, Wi-Fi TX tepe 310 mA. `https://docs.deneyapkart.org/tr/Cards/Deneyap-Kart-1A-v2/Power-Consumption-esp32-s3.md`
- **[W]** *Uyarılar (DY1Av2)* — analog pinler ~3.15 V'ta 4095; D9/D2/D3/D10/D11 çakışma uyarıları. `https://docs.deneyapkart.org/tr/Cards/Deneyap-Kart-1A-v2/Warnings-dy1Av2.md`

### Birincil — çip veri sayfaları
- **[ESP32-S3]** Espressif *ESP32-S3 Series Datasheet* v2.2 — §2 pin listesi, §3 strapping, §5.1 abs. max, §5.2 rec. op., §5.4 DC karakteristikleri, §5.5 ADC. `https://www.espressif.com/sites/default/files/documentation/esp32-s3_datasheet_en.pdf`
- **[AP3428]** Diodes Inc. *AP3428/A — 1.5 MHz, 1 A Step-Down DC-DC Buck Converter*. `https://www.diodes.com/datasheet/download/AP3428.pdf`
- **[MQ2]** Winsen *MQ-2 Semiconductor Sensor for Combustible Gas* (Pololu aynası). `https://www.pololu.com/file/0J309/MQ2.pdf`
- **[DHT11]** Aosong *DHT11 Product Manual* (Components101 aynası). `https://components101.com/sites/default/files/component_datasheet/DHT11-Temperature-Sensor.pdf`
- **[IRF5210]** Infineon *IRF5210PbF HEXFET Power MOSFET*. `https://www.infineon.com/dgdl/irf5210pbf.pdf?fileId=5546d462533600a4015355e355ea1e5b`
- **[AO3400A]** Alpha & Omega *AO3400A N-Channel Enhancement Mode FET*. `https://www.aosmd.com/res/data_sheets/AO3400A.pdf`
- **[AO3401A]** Alpha & Omega *AO3401A P-Channel Enhancement Mode FET*. `https://www.aosmd.com/res/data_sheets/AO3401A.pdf`

### Yerel dosyalar
- `~/.arduino15/packages/deneyap/hardware/esp32/2.0.1/variants/deneyapkart1Av2/pins_arduino.h` — `A0:37`, `A8:45`, `D1:58`, `D4:61`, `D9:66`, `BAT:104`, `SDA:29`, `SCL:30`, `GPKEY:20`
- `~/.arduino15/packages/deneyap/hardware/esp32/2.0.1/boards.txt` — `650-651` (esp32s3), `656-657` (usb_mode/cdc), `661-665` (flash)
- `~/.arduino15/packages/deneyap/hardware/esp32/2.0.1/cores/esp32/esp32-hal-gpio.c:92-130` — `__pinMode()` sürüş gücü ayarlamıyor
- `~/.arduino15/packages/deneyap/hardware/esp32/2.0.1/cores/esp32/esp32-hal-adc.c:60-62, 226-232` — global attenuation + kalibrasyon
- `iot/asset_node_ble/asset_node_ble.ino:3,12,13,47,214,244,255,322`
- `docs/ASSET_2.0_PINOUT.md:6-8,17,36-41,44-51,71,77,150,167,211-212`
- `docs/ASSET_2.0_PINOUT_V2.md:15,43,57,96,141`
- `docs/fotolar/crop_deneyap_board.jpg`, `crop_topdown_detail.jpg`, `crop_mosfet_front.jpg`, `crop_mosfet_wide.jpg` — IRF5210 markalaması, 220 Ω direnç bantları, aktif buzzer, mavi MQ-2 modülü

### Erişilemeyen kaynaklar
- **`websearch` aracı: HTTP 402** — hiçbir arama yapılamadı.
- `mouser.com`, `olimex.com` DHT11/MQ-2 doğrudan bağlantıları bot koruması nedeniyle HTML döndürdü; **aynı üreticinin** (Aosong / Winsen) alternatif aynaları kullanıldı.
- Deneyap Kart 1A v2 **kullanıcı kılavuzu/3B STEP** indirilmedi (18 MB, gerek görülmedi).

---

*Bu rapor salt-okuma araştırmasıdır. Hiçbir devre elemanı sökülmedi/takılmadı, hiçbir ölçüm yapılmadı. "Doğrulandı" etiketi üretici belgesine dayanan bilgiyi, "DOĞRULANAMADI" etiketi fiziksel teyit gerektiren bilgiyi gösterir.*
