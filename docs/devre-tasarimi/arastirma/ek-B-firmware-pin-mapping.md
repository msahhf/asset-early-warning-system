# EK-B — ASSET 2.1 Firmware / Donanım Gereksinim Analizi (Pin · Haberleşme · Güç · Zamanlama)

**Proje kökü:** `/home/sah/Belgeler/githubprojelerim/assetaydem`
**Analiz tarihi:** 23.11.2026
**Kapsam:** `iot/*.ino`, `backend/bridge/bridge.js`, `backend/src/models/{ThresholdConfig,SensorLog,Device}.js`,
`backend/src/services/fusionEngine.js`, `backend/src/controllers/sensorController.js`,
`docs/ASSET_2.0_PINOUT.md`, `docs/ASSET_2.0_PINOUT_V2.md`, `docs/PROJECT_HANDOVER.md`,
`backend/.env.example`. Ek kanıt olarak: `3d_files/**`, `backend/public/admin.html`, `asset-control.sh`,
Deneyap kart varyant başlıkları (`pins_arduino.h`, `boards.txt`) ve arşivdeki firmware dump'ı.

**Yöntem / sınırlar**
- Yalnızca okuma yapıldı. Hiçbir kaynak dosya değiştirilmedi, derleme/çalıştırma yapılmadı, `sudo` kullanılmadı.
- `backend/.env` **okunmadı**; sadece `backend/.env.example` okundu.
- Arşivdeki `asset_node_4417_4MB_2026-11-08.bin` yalnızca `strings` ile (salt-okuma) incelendi.
- Her bulguya `dosya:satır` kanıtı verildi. Kanıtlanamayan her şey **DOĞRULANAMADI** olarak işaretlendi.
- `asset_node_ble.ino` (Node #1) ile `asset_node2_ble.ino` (Node #2) **satır satır aynıdır**;
  tek fark `NODE_DEVICE_ID` değeridir (diff: yalnızca satır 38, `1` → `2`). Bu nedenle verilen
  `asset_node_ble.ino` satır numaraları Node #2 için de birebir geçerlidir.

---

## 0. Yönetici özeti (donanım iskeleti)

| Katman | Donanım | Arayüz | Kanıt |
|---|---|---|---|
| Sensör düğümü (×5) | Deneyap Kart + MQ-2 + DHT11 + kırmızı LED + aktif buzzer | BLE Advertising (tek yön) + USB seri (tezgâh) | `asset_node_ble.ino:1-29` |
| Merkez hub | Deneyap Kart (tek kart, sensör yok) | BLE Central tarama → USB seri JSON | `asset_hub_ble.ino:1-5` |
| PC köprüsü | PC (Node.js) | USB seri → HTTP ingest | `bridge.js:1-15` |
| Karar | Backend (MongoDB) | HTTP + Socket.IO | `sensorController.js:138-184` |

Kritik ön kabul: **Düğüm firmware'inde kullanılan pin sayısı 3'tür** (A0, D4, D1). Başka hiçbir
GPIO kullanılmaz; buton, röle, durum LED'i, pil ölçüm hattı **yoktur**. Hub firmware'inde ise
**hiç GPIO yoktur** — sadece USB seri + BLE radyo.

---

## 1. Firmware'deki TÜM pin tanımları

### 1.1 Makro → Arduino adı → GPIO eşlemesi

| Makro | Arduino pin adı | hedef kart: **1A v2** (ESP32-S3) | eski kart: **1A** (ESP32) | Amaç | Mod | Başlangıç seviyesi | Aktif mantık | Kanıt |
|---|---|---|---|---|---|---|---|---|
| `MQ2_ANALOG_PIN` | `A0` | **GPIO4** (`pins_arduino.h:37`) | GPIO36 (`:32`) | MQ-2 AOUT (10k:10k bölücü sonrası) | `pinMode(INPUT)` + `analogRead()` | — | Analog (mantık yok) | `asset_node_ble.ino:39`, `:215`, `:214`, `:137` |
| `DHT_PIN` | `D4` | **GPIO42** (`pins_arduino.h:61`) | GPIO21 (`:50`) | DHT11 DATA | DHT kütüphanesi yönetir (open-drain + 10k pull-up) | — | Tek kablo dijital | `asset_node_ble.ino:40`, `:82`, `:217` |
| `ALARM_PIN` | `D1` | **GPIO2** (`pins_arduino.h:58`) | GPIO22 (`:47`) | LED katodu + buzzer (−) ortak sürme | Önce `INPUT_PULLUP`, sonra `OUTPUT` | **HIGH (yük kapalı)** | **Aktif-LOW: LOW = LED yanar + buzzer çalar** | `asset_node_ble.ino:42`, `:204-207`, `:126` |
| — (sabit yok) | `5V` | — | — | MQ-2 VCC (ısıtıcı) | — | — | — | `docs/ASSET_2.0_PINOUT.md:87` |
| — (sabit yok) | `3.3V` | — | — | DHT11 VCC, LED anodu (R üzerinden), buzzer (+) | — | — | — | `ASSET_2.0_PINOUT.md:91,95,97` |
| — (sabit yok) | `GND` | — | — | Ortak şase | — | — | — | `ASSET_2.0_PINOUT.md:88,94,98` |

> **Not:** 1A v2 `pins_arduino.h` satır referansları
> `~/.arduino15/packages/deneyap/hardware/esp32/2.0.1/variants/deneyapkart1Av2/pins_arduino.h`
> dosyasına aittir (A0=4, D1=2, D4=42, D9=48, BAT=9). Eski kart referansları aynı paketteki
> `variants/deneyapkart1A/pins_arduino.h` dosyasına aittir (A0=36, D1=22, D4=21, D9=2).

### 1.2 Alarm çıkışının başlatma sırası (kod)

```
asset_node_ble.ino:204  pinMode(ALARM_PIN, INPUT_PULLUP);   // pin önce HIGH'a çekilir
asset_node_ble.ino:205  digitalWrite(ALARM_PIN, HIGH);
asset_node_ble.ino:206  pinMode(ALARM_PIN, OUTPUT);         // sonra çıkış
asset_node_ble.ino:207  digitalWrite(ALARM_PIN, HIGH);      // yük kapalı
```

Amaç: boot sırasında LED/buzzer'ın kazara sürülmemesi. Ancak `setup()` çalışmadan önce pin
yüzer durumdadır; dokümanlar bunun "kısa bir bip" ile normal olduğunu kabul eder
(`ASSET_2.0_PINOUT.md:78-79`, `ASSET_2.0_PINOUT_V2.md:58`).

### 1.3 Sürme mantığı (yazılım tarafı)

```
asset_node_ble.ino:122-127  setAlarm(bool on)  →  sadece değişimde yazar, digitalWrite(on?LOW:HIGH)
asset_node_ble.ino:307-311  histerezis + dwell kontrollü çağrı
```

- LOW = akım akar = **LED yanar + buzzer çalar** (`:126`, `:5`, `:42`).
- HIGH = iki uç da 3.3 V = **sessiz** (`ASSET_2.0_PINOUT.md:146-151`).

### 1.4 Kullanılmayan / okunmayan pinler (kritik eksik listesi)

| Pin / kaynak | Durum | Kanıt |
|---|---|---|
| MQ-2 `D0` (dijital eşik çıkışı) | **Bağlanmıyor**, yazılımda okunmuyor | `ASSET_2.0_PINOUT.md:90`, `:42` |
| DHT11 pin 3 (NC) | **Bağlanmıyor** | `ASSET_2.0_PINOUT.md:93` |
| Pil gerilim bölücüsü | **Yok** — `readBatteryPct()` sabit 95 döner | `asset_node_ble.ino:113-116` |
| `A1` / `BAT` (GPIO9) / `A8` | Kodda **hiç geçmiyor** | `grep A1/BAT` → firmware'de eşleşme yok |
| `LED_BUILTIN` / `D9` (GPIO48) | Kodda **hiç geçmiyor** | `grep LED_BUILTIN` → firmware'de eşleşme yok |
| Buton (D2/D3) | v2'de **yok** (v1 kalıntısı) | `PROJECT_HANDOVER.md:235-236` |

---

## 2. Haberleşme protokolleri ve parametreleri

### 2.1 BLE Advertising — paket yapısı

Düğüm GATT bağlantısı **kurmaz**; yalnızca reklam (advertising) yayını yapar
(`asset_node_ble.ino:6`). Veri, Manufacturer Specific Data (AD type **0xFF**) içine gömülür.

Yayınlanan toplam yük: **2 bayt Company ID + 13 bayt `AssetPacket` = 15 bayt**
(`asset_node_ble.ino:283-287`). Hub bunu `mfg.length() < 15` ile doğrular (`asset_hub_ble.ino:52`).

#### AssetPacket alan haritası (offset tablosu)

`struct __attribute__((packed)) AssetPacket` — `asset_node_ble.ino:71-80`, `asset_hub_ble.ino:17-26`

| BLE yük offset | Struct offset | Alan | Tip | Uzunluk | Endian | Açıklama | Kanıt |
|---|---|---|---|---|---|---|---|
| 0–1 | — | Company ID | — | 2 | — | `0xFF 0xFF` (test ID) | `ino:285-286`, `hub:56` |
| 2 | 0 | `schema_version` | uint8 | 1 | — | Sabit `0x01` | `ino:72`, `:272` |
| 3 | 1 | `device_id` | uint8 | 1 | — | 1–5 | `ino:73`, `:38` |
| 4–5 | 2 | `temp_c_x10` | uint16 | 2 | **little-endian** | Sıcaklık ×10 (245 = 24.5 °C) | `ino:74`, `bridge.js:74` |
| 6 | 4 | `humidity_pct` | uint8 | 1 | — | %0–100 | `ino:75`, `bridge.js:76` |
| 7–8 | 5 | `smoke_raw` | uint16 | 2 | **little-endian** | Telafili ADC değeri 0–4095 | `ino:76`, `bridge.js:77` |
| 9–12 | 7 | `seq_no` | uint32 | 4 | **little-endian** | Paket sıra no | `ino:77`, `bridge.js:78` |
| 13 | 11 | `battery_pct` | uint8 | 1 | — | %0–100 (şu an hep 95) | `ino:78`, `bridge.js:79` |
| 14 | 12 | `crc8` | uint8 | 1 | — | İlk 12 baytın CRC-8'i | `ino:79`, `:281` |

**Struct boyutu:** 1+1+2+1+2+4+1+1 = **13 bayt** (`packed` sayesinde dolgu yok).

#### CRC-8 parametreleri

| Parametre | Değer | Kanıt |
|---|---|---|
| Polinom | `0x07` (Dallas/Maxim, x⁸+x²+x+1) | `ino:104`, `hub:35`, `bridge.js:49` |
| Başlangıç (init) | `0x00` | `ino:99`, `hub:30`, `bridge.js:44` |
| RefIn / RefOut | yok (bit yönü MSB-first) | `ino:103-107` |
| Final XOR | yok | `ino:110` |
| Kapsam | ilk **12** bayt (crc8 hariç) | `ino:281`, `hub:62`, `bridge.js:64` |
| Doğrulama yeri | Hub (`hub:63-66`) + Bridge (`bridge.js:68-70`, `:102-107`) + Backend (`sensorController.js:44-46`, `:153-161`) | — |

#### Yayın periyodu (önemli ayrım)

| Büyüklük | Değer | Kanıt |
|---|---|---|
| Veri yenileme periyodu | **5000 ms** (`BLE_BEACON_INTERVAL_MS`) | `ino:44`, `:315` |
| Reklamın radyo tekrarı | 5 sn'den **çok daha sık** (controller varsayılanı, ~100 ms mertebesi) | `hub:68` yorumu: "BLE reklamı saniyede birden çok kez tekrarlanır" |
| `setMinPreferred(0x06)` / `setMaxPreferred(0x12)` | 7.5 ms / 30 ms — bunlar **bağlantı aralığı** tercihi, reklam aralığı değil | `ino:226-227` |
| `setScanResponse(false)` | Scan response kapalı (tek paket) | `ino:225` |

> **Yorum:** Kod yorumu "5 saniyede bir yayın" dese de (`ino:44`, `:230`), gerçekte **reklam
> süreklidir; 5 saniyede bir yalnızca yük (payload) güncellenir**. Hub bu yüzden `seq_no`
> tekrarını süzmek zorundadır (`hub:68-75`).

#### Hub tarama parametreleri

| Parametre | Değer | Kanıt |
|---|---|---|
| Aktif tarama | `setActiveScan(true)` | `hub:98` |
| Interval | **100 ms** | `hub:13`, `:99` |
| Window | **90 ms** (duty ≈ %90) | `hub:14`, `:100` |
| Duplicate callback | `setAdvertisedDeviceCallbacks(cb, true)` → `wantDuplicates = true` | `hub:97` |
| Tarama başlatma | `pBLEScan->start(0, nullptr, false)` + `delay(5000)` döngüde | `hub:107-108` |
| Hub BLE adı | `ASSET-HUB-CENTRAL` | `hub:95` |
| Düğüm BLE adı | `ASSET-NODE-<id>` | `ino:221-222` |

Hub tarafındaki filtre zinciri: manufacturer data var mı → uzunluk ≥15 → Company ID `0xFFFF`
→ `schema_version == 0x01` → CRC-8 → `seq_no` tekrarı (`hub:48-75`).

Çıktı (yalnızca JSON, insan-okur satır yok):

```
asset_hub_ble.ino:79-86
{"deviceId":%d,"tempC":%.1f,"humidityPct":%d,"smokeRaw":%d,"seqNo":%u,"batteryPct":%d,"rssi":%d}
```

### 2.2 USB seri (düğüm ve hub)

| Parametre | Değer | Kanıt |
|---|---|---|
| Baud | **115200** | `ino:200`, `hub:91`, `bridge.js:39` (varsayılan) |
| Çerçeve | 8N1 (Arduino varsayılanı; kodda değiştirilmiyor) | `Serial.begin(115200)` |
| Satır sonu (TX) | `\n` (LF) | `ino:295`, `:299`, `hub:79` |
| Satır sonu (RX kabul) | `\n` **veya** `\r` | `ino:167` |
| Bridge ayracı | `ReadlineParser({ delimiter: "\n" })` | `bridge.js:346` |
| Düğüm çıktısı | **2 satır/çevrim**: (1) insan-okur, (2) JSON | `ino:295-300` |
| Hub çıktısı | **1 satır/çevrim**: JSON (+rssi) | `hub:79` |

Düğümün ürettiği iki satır:

```
asset_node_ble.ino:295-297
[Seq #%u] A0 Ham: %d | Telafili Duman: %d | Sıcaklık: %.1f°C | Nem: %.0f%% | CRC: 0x%02X | Eşik: %d | Alarm: %s

asset_node_ble.ino:299-300
{"deviceId":%d,"tempC":%.1f,"humidityPct":%d,"smokeRaw":%d,"seqNo":%u,"batteryPct":%d}
```

#### THRESHOLD komut protokolü

| Yön | Biçim | Kural | Kanıt |
|---|---|---|---|
| PC → kart | `THRESHOLD:<N>\n` | `0 < N <= 4095` | `ino:184-188`, `bridge.js:195` |
| kart → PC | `THRESHOLD_ACK:<N>\n` | Yalnızca geçerli değerde | `ino:191` |
| kart → PC | `[CONFIG] ...\n` | Bilgi/uyarı satırı | `ino:189`, `:193` |
| Tampon sınırı | 48 karakter / poll başına 64 karakter | Taşmada satır atılır | `ino:157-158`, `:164`, `:172-176` |
| Komut tamponu | `String serialCmdBuffer` | RAM'de; **kalıcı değil** (NVS yok) | `ino:63` |
| Bridge tarafı | `THRESHOLD_ACK:` ve `[CONFIG]` satırlarını **sadece loglar**, doğrulamaz | Onay döngüsü yok | `bridge.js:364-367` |

> **Not:** `substring(10)` çağrısı `"THRESHOLD:"` uzunluğu 10 olduğu için doğrudur (`ino:185`).
> `toInt()` geçersiz metinde `0` döndürür → `newVal > 0` kontrolü bunu yakalar.

#### DTR / RTS notu

Doküman iki yerde, portu `DTR=0/RTS=0` ile açan araçların **ilk yazmadan sonra takıldığını**
söyler; `DTR=1/RTS=1` (pyserial varsayılanı) ile açılması gerekir
(`ASSET_2.0_PINOUT_V2.md:115-117`, `:165`). Kart tarafında DTR/RTS devre dışı bırakılmamıştır:
`boards.txt` → `deneyapkart1Av2.serial.disableDTR=false`, `serial.disableRTS=false`.

### 2.3 Bridge → Backend HTTP ingest

| Öğe | Değer | Kanıt |
|---|---|---|
| Yöntem / yol | `POST /api/sensors/ingest` | `bridge.js:28`, `:122` |
| Host / port | `BACKEND_HOST` (vars. `localhost`) : `BACKEND_PORT` (vars. `5000`) | `bridge.js:26-27` |
| Kimlik doğrulama | **`x-api-key: <INGEST_API_KEY>`** başlığı | `bridge.js:127` |
| Gövde | `JSON.stringify(packet)` — ayrıştırılmış paketin tamamı | `bridge.js:116` |
| `Content-Type` | `application/json` | `bridge.js:125` |
| Sunucu tarafı doğrulama | `verifyApiKey` → yalnız `x-api-key` başlığı (query yasak) | `sensorRoutes.js:16`, `sensorController.js:70-102` |
| Gövde boyut sınırı | `express.json({ limit: "10kb" })` | `app.js:56` |
| CRC reddi | `crcOk === false` → 422 / forward edilmez | `sensorController.js:153-161`, `bridge.js:102-107` |

Gövde alanları (binary yoldan gelen paket için): `schemaVersion`, `deviceId` (String),
`tempC`, `humidityPct`, `smokeRaw`, `seqNo`, `batteryPct`, `crcOk`, `source`
(`bridge.js:81-90`, `:395`). Hub JSON yolu kullanılırsa gövde doğrudan firmware JSON'udur +
`source:"hardware"` (`bridge.js:378-385`) → `rssi` de taşınır ama backend'de **kullanılmaz**
(`fusionEngine.js:301-310` alanları; `SensorLog` şemasında `rssi` yok).

#### Eşik senkronizasyonu (bridge ↔ backend)

| Adım | Mekanizma | Kanıt |
|---|---|---|
| İlk çekme | Port açıldıktan **800 ms** sonra `GET /api/config/thresholds` | `bridge.js:351-357` |
| Yetki | `x-admin-key: <ADMIN_API_KEY>` | `bridge.js:163`, `adminAuth.js:59` |
| Yanıt alanı | `data.data.smokeThreshold` | `bridge.js:172` |
| Yazma | `THRESHOLD:<N>\n` → tüm açık portlar | `bridge.js:194-214` |
| Canlı güncelleme | Socket.IO `config:updated` (auth: `{key: ADMIN_API_KEY}`) | `bridge.js:235-253` |
| Backend yayını | `PUT /api/config/thresholds` → `emitAdmin(io,"config:updated",config)` | `sensorController.js:239-244` |
| ADMIN yoksa | Uyarı + canlı senkron kapalı; sadece HTTP denemesi; endpoint 503 | `bridge.js:33-35`, `:225-227`, `adminAuth.js:47-53` |
| INGEST yoksa | Bridge **başlamaz** (`exit(1)`) | `bridge.js:21-24` |---

## 3. Güç ve zamanlama gereksinimleri

### 3.1 Zamanlama sabitleri (tamamı)

| Sabit | Değer | Anlamı | Kanıt |
|---|---|---|---|
| `BLE_BEACON_INTERVAL_MS` | **5000 ms** | Çevrim/yayın periyodu; `loop()` sonunda `delay()` | `ino:44`, `:315` |
| `SMOKE_OVERSAMPLE` | **200** | Çevrim başına ADC örneği (ortalama) | `ino:47`, `:136` |
| Örnekleme aralığı | **200 µs** (`delayMicroseconds(200)`) | Ardışık ADC okumaları arası | `ino:138` |
| `SMOKE_EMA_ALPHA` | **0.30** | Yeni ölçümün ağırlığı | `ino:48`, `:142` |
| `ALARM_HYST_PCT` | **%10** | Kapanış eşiği = eşik × 0.90 | `ino:49`, `:307` |
| `ALARM_MIN_DWELL_MS` | **1000 ms** | Durum değişimleri arası minimum süre | `ino:50`, `:310` |
| `DHT_MAX_TEMP_STEP` | **1.0 °C/çevrim** | Yayınlanan sıcaklık sıçraması sınırı | `ino:94`, `:254-255` |
| `DHT_MAX_HUM_STEP` | **5.0 %/çevrim** | Yayınlanan nem sıçraması sınırı | `ino:95`, `:262-263` |
| `SERIAL_MAX_CHARS_PER_POLL` | 64 | Poll başına en fazla okunan karakter | `ino:157` |
| `SERIAL_CMD_MAX_LEN` | 48 | Komut tamponu sınırı | `ino:158` |
| Boot gecikmesi | **1000 ms** | `setup()` içi | `ino:209` |
| Hub boot gecikmesi | **1000 ms** | `setup()` içi | `hub:92` |
| Hub loop gecikmesi | **5000 ms** | `start(0,...)` sonrası | `hub:108` |

### 3.2 MQ-2 ısınma (warm-up) beklemesi — **KODDA YOK**

- Firmware'de ısınma beklemesi **yoktur**. `setup()` içindeki tek bekleme `delay(1000)`
  genel amaçlı başlangıç gecikmesidir (`ino:209`); MQ-2 ısıtıcısı için özel bir bekleme,
  "sensor ready" bayrağı veya ilk N çevrimi yayınlama yoktur.
- İlk paket boot'tan ~1 s sonra yayınlanır (`loop()` → `:233+`).
- Dokümanlar **20–30 s** ısınma önerir (`ASSET_2.0_PINOUT.md:201-202`,
  `ASSET_2.0_PINOUT_V2.md:148`), kalibrasyon için ise **~90 dk burn-in** referansı verir
  (`ThresholdConfig.js:11-15`, `ASSET_2.0_PINOUT.md:181-182`).
- **Sonuç (kanıta dayalı):** Isınma süresince (ilk 20–30 s, hatta ilk 30 dk) `smokeRaw`
  oturmamış olabilir; yazılım bunu **engellemez**. Eşik 1500 iken ilk dakikalardaki yüksek
  okumalar yanlış alarm üretebilir. Bu bir **kod–doküman boşluğudur** (Bkz. §7.4).

### 3.3 Oversampling ve örnekleme süresi

```
asset_node_ble.ino:134-144
for (i=0; i<200; i++) { sum += analogRead(A0); delayMicroseconds(200); }
raw = sum/200;  →  EMA  →  int
```

- Toplam ölçüm süresi ≈ 200 × (analogRead + 200 µs). ESP32'de tek `analogRead` tipik
  onlarca µs olduğundan çevrim başına **~40–60 ms** ek yük. (Süre, çekirdek sürümüne göre
  değişir → **DOĞRULANAMADI**, ölçülmedi.)
- Ortalama, gürültüyü √200 ≈ 14 kat azaltır (istatistiksel beklenti).
- Kod yorumu gürültüyü "~340 mV pp ≈ 380 ADC sayı" olarak verir (`ino:17`, `:131`).

### 3.4 EMA davranışı ve alarm gecikmesi (türetilmiş)

`smokeFiltered = 0.70·eski + 0.30·yeni` (`ino:142`).

| Büyüklük | Değer | Hesap |
|---|---|---|
| Zaman sabiti τ | **≈ 14 s** | τ = T / (−ln(1−α)) = 5 / 0.3567 |
| %63 oturma | ≈ 14 s (~3 çevrim) | 1τ |
| %90 oturma | **≈ 32 s** (~6.4 çevrim) | 2.3τ |
| %95 oturma | ≈ 42 s | 3τ |

**Donanım/zamanlama sonucu:** Basamak şeklindeki bir duman artışında alarm, gerçek olaydan
**~15–30 s sonra** tetiklenir. Bu, BLE yayın periyodunun (5 s) çok üzerinde bir gecikmedir ve
backend'in 3 örnekli hareketli ortalamasıyla (`fusionEngine.js:109-115`) birleşince toplam
algılama gecikmesi daha da büyür.

### 3.5 Histerezis ve dwell

```
asset_node_ble.ino:307  offThreshold = smokeThresholdLocal * (100-10)/100   // 1500 → 1350
asset_node_ble.ino:308  want = alarmOn ? (smoke > offThreshold) : (smoke > smokeThresholdLocal)
asset_node_ble.ino:310  if (want != alarmOn && (millis()-lastAlarmChange) >= 1000) setAlarm(want)
```

| Durum | Koşul | 1500 için |
|---|---|---|
| Alarm AÇ | `smokeCompensated > 1500` | > 1500 |
| Alarm KAPAT | `smokeCompensated <= 1350` | ≤ 1350 |
| Dead-band | 1350–1500 | Titreşim yok |

`ALARM_MIN_DWELL_MS = 1000`, çevrim süresi 5000 ms olduğu için pratikte **her zaman sağlanır**;
yani dwell kontrolü fiilen etkisizdir (en fazla bir çevrim geciktirir). Kanıt: `ino:50`, `:310`, `:315`.

### 3.6 DHT11 okuma periyodu ve sınırları

| Öğe | Değer | Kanıt |
|---|---|---|
| Okuma sıklığı | Her çevrim = **~5 s** (Datasheet üst sınırı ~1 Hz → uyumlu) | `ino:246-247` |
| Tip | `DHT11` | `ino:41`, `:82` |
| Geçerlilik aralığı (sıcaklık) | −10 … +60 °C dışındaysa yok say | `ino:251` |
| Geçerlilik aralığı (nem) | 0 … 100 % dışındaysa yok say | `ino:259` |
| Slew limiti | 1.0 °C/çevrim, 5.0 %/çevrim | `ino:254-255`, `:262-263` |
| Yedek değerler | 23.5 °C / %50 (ilk okuma öncesi) | `ino:87-88` |
| İlk geçerli okuma | `dhtValid` bayrağı | `ino:89`, `:252`, `:267` |
| Pull-up | 10 kΩ (DATA ↔ VCC) **donanımsal zorunlu** | `ASSET_2.0_PINOUT.md:207-208` |

> DHT11'in gerçek ölçüm çözünürlüğü 1 °C / %1 RH'dir; firmware `%.1f` yazdırsa da
> (bkz. JSON `tempC:%.1f`) alt ondalık anlamlı değildir → **DOĞRULANAMADI** değil, bilinen
> sensör özelliği; kodda çözünürlük düzeltmesi yok.

### 3.7 `loop()` içindeki tüm gecikmeler

| Yer | Süre | Kanıt |
|---|---|---|
| `readSmokeRaw()` içi | 200 × 200 µs = **40 ms** (+ analogRead süreleri) | `ino:136-139` |
| `loop()` sonu | **5000 ms** | `ino:315` |
| `setup()` başı | 1000 ms | `ino:209` |
| `delayMicroseconds(200)` | 200 µs × 200 | `ino:138` |

`loop()` sonundaki ikinci `pollSerialCommands()` (`ino:318`) 5 s'lik `delay()`'den **sonra**
çağrılır; yani komutlar bloklu bekleme sırasında değil, bekleme bittikten sonra işlenir.
Pratik etki: eşik komutu en kötü durumda ~5 s gecikmeyle uygulanır. (Bkz. §8.6)

---

## 4. Ölçüm / ölçek bilgisi

| Parametre | Değer | Kanıt |
|---|---|---|
| ADC zayıflatma | `analogSetAttenuation(ADC_11db)` → 0…~3.1 V | `ino:214` |
| ADC çözünürlüğü | 12 bit → **0…4095** (kodun varsayımı) | `ino:76`, `:187`, `:244` |
| Bölücü telafisi | `smokeCompensated = constrain(rawA0 * 2, 0, 4095)` | `ino:244` |
| Yayınlanan alan | `packet.smoke_raw = smokeCompensated` | `ino:276` |
| Birim | **ppm DEĞİL** — bölücü öncesi ölçeğe taşınmış **bağıl ADC sayısı** | `ino:242` |
| Eşik kaynağı | Backend `ThresholdConfig.smokeThreshold` (tek doğruluk kaynağı) | `ThresholdConfig.js:16-20`, `ino:27-28` |
| Firmware başlangıç değeri | `smokeThresholdLocal = 1500` (yalnızca önbellek) | `ino:60`, `:53-57` |
| Firmware kabul aralığı | 1…4095 | `ino:187` |
| Backend varsayılanı | **1500** | `ThresholdConfig.js:18` |
| Dashboard varsayılanı / sınırları | 1500; input `min=300 max=3000 step=25` | `admin.html:743-744`, `:877` |
| Eski değerler (doküman) | 850 (eski varsayılan), 1275 (çok sıkı) | `ASSET_2.0_PINOUT_V2.md:87-89` |
| Eski değer (handover, stale) | 1000 | `PROJECT_HANDOVER.md:487` |

### 4.1 `x2` telafisinin ölçüm aralığını kısıtlaması (kod türevi, kritik)

`constrain(rawA0 * 2, 0, 4095)` nedeniyle:

| Durum | Hesap | Sonuç |
|---|---|---|
| Doyma noktası | raw ≥ 2048 → 2·raw ≥ 4096 | `smoke_raw = 4095` (kırpılır) |
| Doymaya karşılık gelen A0 gerilimi | 2048/4095 × 3.1 V ≈ **1.55 V** | — |
| Doymaya karşılık gelen MQ-2 AOUT | 2 × 1.55 V ≈ **3.10 V** | — |

> **Donanım sonucu:** 10k:10k bölücü + ×2 telafi ile ölçülebilir MQ-2 AOUT aralığı
> **0…~3.1 V**'tur; 3.1–5.0 V arası **ayırt edilemez** (hepsi 4095 okunur). Yani
> `struct` yorumundaki "MQ-2 0–4095" ifadesi (`ino:76`) tam ölçek için geçerli değildir.
> Bu, `ADC_11db` tam ölçeğinin ~3.1 V olduğu kabulüne dayanır (`ino:214` yorumu);
> gerçek tam ölçek ve ADC doğrusallığı **DOĞRULANAMADI**.

### 4.2 Ölçüm tutarlılığı (doküman sayıları arasındaki fiziksel çelişki)

| Kaynak | Ham A0 | Telafili | Yorum | Kanıt |
|---|---|---|---|---|
| Firmware + PINOUT dokümanı | ≈ 546 | ≈ 1092 (σ ≈ 11) | temiz hava, 90 dk burn-in | `ino:54-55`, `ASSET_2.0_PINOUT.md:181-183` |
| Bağlantı doğrulama föyü | (verilmiyor) | **≈ 2000–2300** → önerilen eşik ≈ 3000 | "şu anki donanım" | `baglanti-dogrulama-foyu.md:91`, `:102` |
| Föy, beklenen AOUT | — | 1.2–2.2 V (10 dk sonra) | ölçüm noktası tablosu | `baglanti-dogrulama-foyu.md:75` |

Türetilmiş tutarlılık kontrolü (3.1 V tam ölçek kabulüyle):

- 546 ham → A0 ≈ 0.41 V → (bölücü varsa) AOUT ≈ **0.83 V**. Bu, föyün beklediği 1.2–2.2 V
  bandının **altında**.
- 2000–2300 telafili → ham 1000–1150 → A0 ≈ 0.76–0.87 V → AOUT ≈ **1.52–1.74 V**. Bu, föyün
  1.2–2.2 V bandıyla **uyumlu**.

> **Kanıta dayalı çıkarım:** Föyün 2000–2300 ölçümü, bölücünün **fiziksel olarak takılı
> olduğu** ve MQ-2'nin 5 V'ta beslendiği bir kurulumla tutarlıdır. Dokümanların 546/1092
> değeri ise aynı koşullarda beklenenden düşüktür (farklı modül/kalibrasyon/ısınma durumu
> veya ADC doğrusalsızlığı olabilir). **Hangisinin güncel olduğu DOĞRULANAMADI**; bu ancak
> sahadaki `A0 Ham` ve `AOUT` gerilimleri aynı anda ölçülerek kesinleşir.

---

## 5. `readBatteryPct()` ve pil ölçümünün donanımsal eksikliği

```
asset_node_ble.ino:113-116
uint8_t readBatteryPct() {
  // Basit voltaj bölücü veya varsayılan %95
  return 95;
}
```

| Bulgu | Kanıt |
|---|---|
| Fonksiyon **sabit 95** döndürür; hiçbir `analogRead` yapmaz | `ino:113-116` |
| Yorumdaki "basit voltaj bölücü" **mevcut değil**; yalnızca niyet | `ino:114` |
| Değer pakete yazılır ve yayınlanır | `ino:278`, `:299-300` |
| Köprü metin yolu da `batteryPct: 95` sabitini kullanır | `bridge.js:421` |
| Backend bu değeri `Device.batteryPct/batteryLevel` olarak kaydeder | `fusionEngine.js:328-329`, `:400-401` |
| Doküman: "gerçek pil ölçümü yok" | `README.md:121`, `PROJECT_HANDOVER.md:237`, `:509-510`, `:593` |
| Gelecek planı: A1'e 10k:10k bölücü, 3.0 V=%0 / 4.2 V=%100 | `PROJECT_HANDOVER.md:543` |

**Neden donanımsal olarak eksik?**
1. Kart üzerinde pil gerilimini ölçen bir **bölücü devre kurulmamıştır** (BOM'da yok:
   `ASSET_2.0_PINOUT.md:15-24`).
2. Firmware'de pil için ayrılmış bir ADC kanalı **yoktur**; `A1`/`BAT`/`A8` hiç kullanılmaz
   (bkz. §1.4).
3. Dolayısıyla yazılım "ölçemiyorum" yerine sabit bir değer döndürmeyi seçmiştir; dashboard'da
   pil **hiçbir zaman değişmez** (`Device.js:93-96` varsayılanı da 100).

> **Uyarı (pin çelişkisi):** Handover "A1" pinini önerir (`PROJECT_HANDOVER.md:543`), ancak
> hedef kart 1A v2'de `A1 = GPIO5` iken kart üzerinde ayrıca `BAT = GPIO9` (= `A8`) tanımı
> vardır (`pins_arduino.h:45`, `:104`). "A1" önerisi eski 1A kartından (A1=GPIO39) mirastır.
> Hangi pinin kullanılacağı **DOĞRULANAMADI**.---

## 6. KOD ↔ DOKÜMAN ÇELİŞKİLERİ (kanıtlı, önem sırasına göre)

### Ç-1 — `D1 = GPIO22` iddiası yanlış (hedef kart 1A v2 / ESP32-S3)

| Taraf | İfade | Kanıt |
|---|---|---|
| Firmware yorumu | `D1 = GPIO22` | `asset_node_ble.ino:12` |
| PINOUT dokümanı | `D1 (GPIO22)` | `ASSET_2.0_PINOUT.md:71` |
| Gerçek 1A v2 haritası | **`D1 = GPIO2`** | `variants/deneyapkart1Av2/pins_arduino.h:58` |
| Ek kanıt | 1A v2 hedefi `esp32s3` | `boards.txt:650-651` |

- ESP32-S3'te **GPIO22 yoktur** (S3 GPIO numaralandırması 0–21 ve 26–48 aralığındadır;
  22–25 ayrılmamıştır). Dolayısıyla `GPIO22` ifadesi hedef kartta **fiziksel olarak imkânsızdır**.
- `GPIO22`, **eski** Deneyap Kart 1A (klasik ESP32) haritasında `D1`'e karşılık gelir:
  `variants/deneyapkart1A/pins_arduino.h:47` → `D1 = 22`.
- **Kaynak:** Yorum, klasik 1A döneminden kalmıştır; `D1` makro adı doğru olduğu için kod
  derlenir ve çalışır, ama **GPIO numarası iddiası bayattır**.

> **Ek kanıt (arşiv dump):** `firmware-yedek/asset_node_4417_4MB_2026-11-08.bin` içinde derleme
> FQBN'i `esp32:esp32:deneyapkart1A:...PSRAM=enabled...` ve board kimliği `DYDK1A` olarak
> geçmektedir (`DYDK1Av2` **yok**). Yani en az bir düğüm kartı **klasik 1A** için derlenmiştir —
> `GPIO22` iddiasının kaynağı budur. Aynı dump `THRESHOLD`/`[CONFIG]`/`DONANIM` dizgilerini
> içermez → **eski bir sürüm** (eşik senkronu öncesi).
> **Hangi fiziksel kart (1A mı, 1A v2 mi) şu an kullanılıyor: DOĞRULANAMADI.**
> Ayrım basit: 1A v2 = USB-C, 1A = micro-USB. Pin etiketleri (A0/D4/D1) iki kartta da aynı
> işlevi görür, ancak **GPIO numaraları farklıdır** (A0: 4 ↔ 36, D4: 42 ↔ 21, D1: 2 ↔ 22).

### Ç-2 — Kart kimliği: "1A (ESP32-D0WD-V3)" mi, "1A v2 (ESP32-S3)" mi?

| Kaynak | İddia | Kanıt |
|---|---|---|
| Firmware başlığı | "Deneyap Kart 1A (ESP32-D0WD-V3)" | `ino:3` |
| PINOUT (2 doküman) | "Deneyap Kart 1A (ESP32-D0WD-V3)" | `ASSET_2.0_PINOUT.md:17`, `_V2.md:15` |
| README | "Deneyap Kart 1A **v2 (ESP32-S3)**" | `README.md:32`, `:21` |
| HANDOVER (§4.1) | "Doğru donanım: **1A v2**, ESP32-S3" | `PROJECT_HANDOVER.md:219-225` |
| V2 kurulum kılavuzu | Board seçimi: **Deneyap Kart 1A v2** | `ASSET_2.0_PINOUT_V2.md:110` |
| 3D kaynak | "1A v2 (ESP32-S3, Type-C)" | `asset_node_enclosure_v2.scad:31` |
| Hub firmware | "1A v2 (ESP32-S3 / ESP32)" — belirsiz | `hub:3` |
| Hub kartı | 1A v2 | `asset_hub_enclosure_v2.scad:5-6` |

**6 kaynak 1A v2 / ESP32-S3 derken 3 kaynak (firmware + 2 PINOUT dokümanı) 1A / ESP32 diyor.**
Bu, Ç-1'in kök nedenidir. Arduino IDE'de yanlış board seçilirse kod derlenir ama
**pin haritası değişir** (ör. D1 → farklı GPIO).

### Ç-3 — Gerilim bölücü: "var" mı "yok" mu?

| Kaynak | İfade | Kanıt |
|---|---|---|
| Firmware (4 yerde) | 10k:10k bölücü **var**; `raw*2` telafisi | `ino:4`, `:53`, `:241-244` |
| PINOUT dokümanı | BOM'da "divider pair (10k:10k)", AOUT → bölücü → A0 | `ASSET_2.0_PINOUT.md:22`, `:40`, `:44-47`, `:89`, `:135` |
| PINOUT_V2 | "Via 10k:10k divider" | `ASSET_2.0_PINOUT_V2.md:30`, `:60-65` |
| HANDOVER | "AOUT 10k:10k bölücüden geçer, firmware ×2 ile geri alır" | `PROJECT_HANDOVER.md:248`, `:317` |
| 3D kaynak | "A0, 10k:10k divider (×2 compensation)" | `asset_node_enclosure_v2.scad:11` |
| 3D README | aynı | `asset-aydem-v2/README.md:34` |
| **Bağlantı föyü §3** | "**Dokümanlar: bölücü YOK, AOUT doğrudan A0'da**" | `baglanti-dogrulama-foyu.md:64` |

> **Tespit:** Föyün §3'teki iddiası **hatalıdır**. PINOUT dokümanları bölücünün **var olduğunu**
> açıkça yazar (`ASSET_2.0_PINOUT.md:40,89,135`). Föy, dokümanları yanlış okumuş ve hayali bir
> "bölücü yok" çelişkisi yaratmıştır.
>
> **Güncel durum (kanıta göre):** Kod + tüm dokümanlar + 3D kaynakları **bölücü VAR** diyor.
> Föyün kendi ölçüm verisi de bölücüyü doğrular (bkz. §4.2: 2000–2300 telafili değer, ÷2'li
> AOUT 1.5–1.7 V ile uyumlu). **Fiziksel kartta bölücünün lehimli olup olmadığı DOĞRULANAMADI**;
> föyün §4/3 numaralı ölçüm noktası ("Kart A0 = AOUT'un tam yarısı") bunu 30 saniyede doğrular.

### Ç-4 — Eşik değeri: 1500 mü, 850/1000 mi, 3000 mi?

| Değer | Nerede | Durum | Kanıt |
|---|---|---|---|
| **1500** | `ThresholdConfig` default | **GÜNCEL / doğruluk kaynağı** | `ThresholdConfig.js:18` |
| **1500** | Firmware başlangıç önbelleği | GÜNCEL | `ino:60` |
| **1500** | Dashboard input default | GÜNCEL | `admin.html:743-744`, `:877` |
| 850 | "eski varsayılan", sürekli alarm veriyordu | **ESKİ** | `ASSET_2.0_PINOUT_V2.md:87`, `:166` |
| 1000 | Handover durum tablosu "node 1000'de kalır" | **BAYAT / kodla uyuşmuyor** | `PROJECT_HANDOVER.md:487` |
| 1275 | "çok sıkı, %5 marj" | ESKİ deneme | `ASSET_2.0_PINOUT_V2.md:88-89` |
| ≈3000 | Bağlantı föyü önerisi (baseline ≈2000–2300 ×1.4–1.5) | **ÇELİŞKİLİ** | `baglanti-dogrulama-foyu.md:91` |
| 300/800 | `SensorLog.calculateGasStatus` (kullanılmayan statik yardımcı) | **ÖLÜ KOD + farklı ölçek** | `SensorLog.js:95-99` |

- `PROJECT_HANDOVER.md:487` "varsayılan 1000" der; oysa kod ve diğer tüm dokümanlar **1500**
  der. Tek bir bayat satırdır.
- Föyün **3000** önerisi, dashboard'un `max=3000` sınırına **tam olarak dayanır**
  (`admin.html:744`): daha yüksek bir değer panelden girilemez. Baseline gerçekten 2000–2300
  ise, 3000 eşiği panelin tavanında kalır ve marj ≈%30'a düşer.
- Föyün baseline'ı (2000–2300) ile dokümanların baseline'ı (1092) **birbirini tutmaz**;
  nedenleri ve hangi ölçümün güncel olduğu §4.2'de tartışıldı → **DOĞRULANAMADI**.

### Ç-5 — Buzzer/LED "MOSFET'siz" denirken hâlâ IRF5210 anlatan dosyalar

| Dosya | İfade | Durum | Kanıt |
|---|---|---|---|
| `3d_files/asset-aydem-v2/asset_node_enclosure_v2.scad` | "**IRF5210 (TO-220) gate: D1**, active-low" | **BAYAT — MOSFET kaldırıldı** | `:12` |
| aynı dosya | `mcu_note = "... IRF5210 D1 active-low"` | **BAYAT** | `:32` |
| `PROJECT_HANDOVER.md` §9.2 / durum tablosu | "active-low **MOSFET** alarm are operational" | **BAYAT ifade** | `:479` |
| `PROJECT_HANDOVER.md` §3 ağacı | "PINOUT.md — **MOSFET** and sensor wiring diagram" | **BAYAT** | `:196` |
| PINOUT / PINOUT_V2 / README / HANDOVER §4.3 | "IRF5210 **kaldırıldı**, doğrudan sürme" | GÜNCEL | `PINOUT.md:5-9,24`, `_V2.md:5-7,22`, `README.md:124`, `HANDOVER:26,239-247` |

> **Sonuç:** Devre tasarımı MOSFET'sizdir ve bu 5 ayrı yerde doğrulanmıştır. Ancak
> **3D muhafaza kaynağı (`asset_node_enclosure_v2.scad:12,32`) hâlâ IRF5210'i "doğrulanmış
> donanım" olarak listeliyor** — üretim öncesi düzeltilmesi gereken bir kalıntı. Ayrıca
> HANDOVER'da 2 bayat "MOSFET" ifadesi var. `grep IRF5210` toplam 13 eşleşme veriyor;
> bunlardan 2'si SCAD, 2'si bayat handover satırı.

### Ç-6 — "Pin ~25 mA çeker" ve ESP32 sınırı

- Kod/doküman: D1 üzerinden ~25 mA, ESP32 sınırı 40 mA (`ino:13-14`, `ASSET_2.0_PINOUT.md:77`,
  `:211-212`).
- **Risk (kanıta dayalı):** LED + buzzer **paralel** olarak tek pinden çekilir; 25 mA toplam
  kabulü, kullanılan buzzer'ın akımına bağlıdır. Buzzer modeli/akımı hiçbir yerde
  belirtilmemiştir → **DOĞRULANAMADI** (ölçülmesi gerekir). 40 mA, ESP32-S3'ün *tavsiye edilen*
  değil **mutlak maksimum**udur; sürekli 25–35 mA'da çalıştırmak marj bırakmaz.

### Ç-7 — 3D muhafazada pil/batarya ve buton izleri

| İfade | Gerçek | Kanıt |
|---|---|---|
| SCAD: 18650 pil yuvası, "10k:10k divider to **A1**" | Kodda pil ölçümü yok | `scad:46-51`, `ino:113-116` |
| SCAD lid: "Test and mute buttons (DRAFT positions)" | v2'de buton yok, firmware okumuyor | `scad:149-151`, `PROJECT_HANDOVER.md:235-236` |
| SCAD: `mcu_note` IRF5210 | MOSFET yok | `scad:32` |

---

## 7. KOD İÇİ TUTARSIZLIKLAR

### 7.1 Düğüm ile backend farklı karar kuralları kullanıyor

| Katman | Kural | Kanıt |
|---|---|---|
| Düğüm (yerel buzzer/LED) | **Anlık** EMA değeri > eşik (histerezisli) | `ino:307-311` |
| Backend (dashboard/uyarı) | **3 örneklik hareketli ortalama** ≥ eşik **VE** (ΔT/s ∨ ΔH) | `fusionEngine.js:109-115`, `:146` |

**Sonuç:** Sadece duman yükselirse düğüm **buzzer'ı çalar** ama backend **uyarı üretmez**
(`isWarning = smokeFlag && (heatRate || humidityDrop)` — `fusionEngine.js:146`). Tersine,
histerezis nedeniyle düğüm susarken backend uyarıda kalabilir. Bu, saha testlerinde
"cihaz ötüyor ama panel yeşil" türü şikâyetlere yol açar. (Handover bunu kısmen belgeler:
`PROJECT_HANDOVER.md:334-336`.)

### 7.2 JSON satırı ile insan-okur satırın yarışı (köprüde sıra etkisi)

- Düğüm **önce** insan-okur satırı, **sonra** JSON'u basar (`ino:295` → `ino:299`).
- Köprü, insan-okur satırı `[Seq #` fallback'i ile ayrıştırır (`bridge.js:406-429`) ve
  `lastSeenSeq`'e yazar (`bridge.js:109-114`).
- Hemen ardından gelen JSON aynı `seqNo`'yu taşıdığı için **tekrar sayılıp atılır**.
- Pratik sonuç: düğüm doğrudan USB'ye bağlıyken, backend'e giden paket **JSON değil, metin
  fallback** yolundan gider; `batteryPct` bu yolda **sabit 95**'tir (`bridge.js:421`),
  `rssi`/`schemaVersion`/`crcOk` alanları yoktur.
- Not: Gerçek ASSET 2.1 mimarisinde düğüm USB'ye bağlı değildir (hub üzerinden BLE), bu yüzden
  saha kurulumunda yol **hub JSON**'udur (`hub:79`). Sorun yalnızca tezgâh/test senaryosunda
  ortaya çıkar.

### 7.3 `26 karakter hex` binary yolu fiilen ölü kod

- Köprü `^[0-9a-fA-F]{26}$` desenini arar (`bridge.js:391`) ve 13 baytlık binary paketi
  ayrıştırır (`bridge.js:59-91`).
- Ancak **hiçbir firmware hex satırı basmaz**: düğüm JSON (`ino:299`), hub JSON (`hub:79`).
- Ayrıca seri okuma `ReadlineParser` ile **metin** modundadır (`bridge.js:346`); gerçek binary
  akış bu parser'dan sağlıklı geçmez.
- Backend'de de `rawHex` desteği var (`sensorController.js:145-147`) ama onu üreten bir kaynak yok.
- **Sonuç:** CRC doğrulaması pratikte yalnızca **hub tarafında** çalışır (`hub:62-66`); köprü
  `crcOk` alanını yalnızca ölü hex yolunda üretir → JSON yolu CRC'siz geçer.

### 7.4 Düğüm firmware'inde MQ-2 ısınma beklemesi yok (doküman 20–30 s istiyor)

`ino:209` yalnızca 1 s bekler; ısınma/ilk-ölçüm kapısı yok. Dokümanlar 20–30 s ister
(`ASSET_2.0_PINOUT.md:201-202`). **Kod bu gereksinimi karşılamıyor.**

### 7.5 ADC_11db zayıflatma + ×2 → üst aralık kaybı

`ino:214` + `ino:244` → 3.1 V üzeri AOUT ayırt edilemez (bkz. §4.1). Yapısal bir ölçüm
kısıtıdır; kodda uyarı yoktur, aksine `struct` yorumu "0–4095" der (`ino:76`).

### 7.6 `pollSerialCommands()` 5 s blokajdan sonra çağrılıyor

`ino:315` → `delay(5000)` → `ino:318` ikinci çağrı. Yorum "bekleme sırasında da bak" der
(`ino:317`), ama `delay()` bloklayıcıdır; çağrı bekleme **bittikten sonra** çalışır. Yani
yorum yanıltıcıdır ve eşik komutu gecikebilir. Komut kaybı olmaz (UART RX tamponu ~256 B),
ama tepki süresi ~5 s'ye çıkar.

### 7.7 `setAdvertisementData()` reklam sürerken güncelleniyor — risk

- `setup()`'ta `pAdvertising->start()` bir kez çağrılır (`ino:228`); `loop()` içinde yalnızca
  `setAdvertisementData()` yapılır (`ino:293`). `stop()/start()` yok.
- Arduino-ESP32 sürümüne göre, reklam sürerken veri güncellemesi **bir sonraki reklam
  başlatmasında** etkili olabilir veya hiç uygulanmayabilir.
- **DOĞRULANAMADI** (sürüm bağımlı, derleme/ölçüm yapılmadı). Saha belirtisi: panelde veri
  donması ama `seqNo`'nun artması.

### 7.8 Hub tarama döngüsü: `start(0,...)` + `delay(5000)` tekrarı

`hub:107-108` her 5 s'de bir `start(0, nullptr, false)` çağırır. `duration=0` "süresiz tarama"
anlamına gelir; döngüde tekrar çağrılması taramayı **yeniden başlatma** riski taşır (paket
kaybı penceresi). **DOĞRULANAMADI**; ancak kod kokusu olarak işaretlenmelidir.

### 7.9 `seq_no` sıfırlanması ve dedupe etkileşimi

- Köprü/düğüm yeniden başlarsa `packetSeqNo` 0'dan başlar (`ino:84`, `:238`), ilk paket `seq_no=1`.
- Hub `lastSeq[]` yalnızca **eşitliği** kontrol eder (`hub:71-74`); reboot sonrası ilk paket
  (1) önceki değerle aynıysa **düşürülür**. Ayrıca `seq_no == 0` hiç dedupe edilmez (`hub:71`).
- Backend paket kaybını `seqNo` farkından hesaplar (`fusionEngine.js:340-342`); reboot
  `lastSeq`'i büyük değerden 1'e düşürdüğü için **kayıp sayacı bozulabilir** (`packetsLostIncrement`
  yalnızca `seqNo > lastSeq+1` iken artar, geri sarma sayılmaz).

### 7.10 `batteryPct` üç yerde farklı varsayılan

| Yer | Değer | Kanıt |
|---|---|---|
| Firmware | 95 | `ino:115` |
| Köprü metin fallback | 95 | `bridge.js:421` |
| Backend ingest varsayılanı | 100 | `sensorController.js:174` |
| `Device` şeması | 100 | `Device.js:89-96` |
| Simülasyon | 95 | `bridge.js:294` |

Şu an firmware hep 95 gönderdiği için pratikte fark görünmez; pil ölçümü eklendiğinde
köprü metin yolu **95'te kalır** (bkz. §7.2).

### 7.11 `SensorLog.calculateGasStatus` kullanılmıyor ve farklı eşik kullanıyor

`SensorLog.js:95-99` → 300/800 sınırları. Hiçbir yerden çağrılmıyor (`grep` → tek eşleşme).
Ayrıca gerçek eşik 1500 iken 800'de "danger" demesi **ölçek çelişkisi**dir. Ölü kod.

### 7.12 DHT11 sıcaklık adımı `uint16_t` taşması (negatif sıcaklık)

`packet.temp_c_x10 = (uint16_t)(temp * 10.0f)` (`ino:274`). Firmware −10 °C'ye kadar kabul
ediyor (`ino:251`), ancak negatif değer `uint16_t`'ye dönüşünce **65535 civarı** olur ve
köprü `readUInt16LE/10` ile **6553.5 °C** okur. Yani **0 °C altında sıcaklık raporu bozulur**.
(Aynı durum `bridge.js:74` ve `sensorController.js:50` için de geçerli.)

### 7.13 `smokeFiltered` `float` + `int` dönüşü

`readSmokeRaw()` `(int)(smokeFiltered + 0.5f)` döner (`ino:143`); EMA iç durumu `float` kalır.
Yuvarlama kaybı küçüktür, ancak `rawA0` (int) hem yayınlanan değer hem EMA çıkışı olarak
kullanıldığı için "ham" etiketi (`A0 Ham`) aslında **EMA'lı** değerdir (`ino:295`). Etiket
yanıltıcıdır: `[Seq] A0 Ham:` alanı 200 örnek ortalaması + EMA'dan geçmiştir.---

## 8. Her düğümde değişmesi gerekenler + Hub pin kullanımı (Soru 7)

### 8.1 Node #1 ↔ Node #2 farkı

`diff` çıktısı **yalnızca tek satır** fark verir:

```
-#define NODE_DEVICE_ID 1   (asset_node_ble.ino:38)
+#define NODE_DEVICE_ID 2   (asset_node2_ble.ino:38)
```

| Değişmesi gereken | Gerekli mi? | Kanıt |
|---|---|---|
| `NODE_DEVICE_ID` (1…5) | **Evet — tek zorunlu değişiklik** | `ino:38`, `ASSET_2.0_PINOUT_V2.md:135-137` |
| Pin tanımları (A0/D4/D1) | Hayır (tüm düğümler aynı kablolanırsa) | `ASSET_2.0_PINOUT_V2.md:140` |
| BLE adı | Hayır — `NODE_DEVICE_ID`'den otomatik türetilir (`ASSET-NODE-%d`) | `ino:220-222` |
| CRC-8 fonksiyonu | Hayır | `ASSET_2.0_PINOUT_V2.md:141` |
| Eşik değeri | Hayır — elle değiştirilmemeli (backend'den senkron) | `ino:56-59`, `_V2.md:142` |
| `zoneId` | Hayır — firmware'de **yok**, backend'de atanır | `PROJECT_HANDOVER.md:144`, `Device.js:36-41` |

> Dikkat: `NODE_DEVICE_ID` değiştirilmezse iki düğüm aynı `device_id` ile yayın yapar ve hub
> `lastSeq[device_id]` tablosunda çakışır (`hub:69-75`) → veri karışır.

### 8.2 Hub firmware'inde GPIO var mı?

**Yok.** `asset_hub_ble.ino` içinde tek bir `pinMode`/`digitalWrite`/`analogRead` çağrısı
geçmez (grep: hub dosyasında 0 eşleşme; yalnızca `Serial.begin` ve `delay`).

| Hub kaynağı | Kullanım | Kanıt |
|---|---|---|
| USB Seri | `Serial.begin(115200)` | `hub:91` |
| BLE Central | tarama + callback | `hub:95-100` |
| GPIO | **hiçbiri** | — |
| LED/buton/sensör | yok | 3D README: "no sensors or additional hardware" (`asset_hub_enclosure_v2.scad:5-7`) |

Hub donanım gereksinimi: **tek Deneyap Kart + USB kablosu + (muhafaza içinse) harici güç**.
`asset_hub_enclosure_v2.scad:19-20` muhafaza kontrol listesinde "harici powerbank/adaptör
tutucusu gerekli mi?" sorusunu açık bırakır.

---

## 9. Bağlantı tablosu — zorunlu / opsiyonel (her düğüm için)

### 9.1 Zorunlu bağlantılar

| # | Bileşen | Bileşen pini | Kart pini | Inline | Zorunlu? | Kanıt (firmware/doküman) | Not |
|---|---|---|---|---|---|---|---|
| 1 | MQ-2 | VCC | **5V** | — | **Zorunlu** | `PINOUT.md:87`; föy:40 | 5 V (ısıtıcı ~150 mA); 3.3 V'ta yarı güç, okuma kayar (föy:12) |
| 2 | MQ-2 | GND | **GND** | — | **Zorunlu** | `PINOUT.md:88` | Ortak şase |
| 3 | MQ-2 | AOUT | **A0** | **R1 10k → düğüm → R2 10k → GND** | **Zorunlu** | `PINOUT.md:89,135`; `ino:241-244` | Bölücü olmadan AOUT 5 V'a çıkabilir → MCU riski. Firmware ×2 telafi bekler |
| 4 | DHT11 | Pin 1 (VCC) | **3.3V** | — | **Zorunlu** | `PINOUT.md:91` | — |
| 5 | DHT11 | Pin 2 (DATA) | **D4** | **+ 10k pull-up → 3.3V** | **Zorunlu** | `PINOUT.md:92,207-208`; `ino:40` | Pull-up yoksa 3–5 °C bit hatası (`_V2.md:169`) |
| 6 | DHT11 | Pin 4 (GND) | **GND** | — | **Zorunlu** | `PINOUT.md:94` | — |
| 7 | Kırmızı LED | Anot (+) | **3.3V** | **220–330 Ω seri** | Zorunlu (LED isteniyorsa) | `PINOUT.md:95` | R yoksa LED yanar; pin akımı artar |
| 8 | Kırmızı LED | Katot (−) | **D1** | — | Zorunlu (LED isteniyorsa) | `PINOUT.md:96`; `ino:42` | Aktif-LOW sink |
| 9 | Aktif buzzer | (+) | **3.3V** | — | Zorunlu (ses isteniyorsa) | `PINOUT.md:97` | Polarite ters → çalmaz (`_V2.md:53`) |
| 10 | Aktif buzzer | (−) | **D1** | — | Zorunlu (ses isteniyorsa) | `PINOUT.md:98`; `ino:42` | LED ile **aynı** pin |
| 11 | Ortak şase | tüm GND'ler | **GND** | — | **Zorunlu** | `PINOUT.md:203-204` | Kart + MQ-2 + DHT11 + R2 alt ucu |

### 9.2 Opsiyonel / bağlanmayan

| # | Bileşen | Pini | Durum | Kanıt |
|---|---|---|---|---|
| 1 | MQ-2 | D0 (dijital eşik çıkışı) | **Bağlanmaz** — yazılım kullanmıyor | `PINOUT.md:90`, `:42` |
| 2 | DHT11 | Pin 3 (NC) | **Bağlanmaz** | `PINOUT.md:93` |
| 3 | LED | — | **Opsiyonel**: buzzer yalnız başına alarm verebilir | `ino:42` (tek pin) |
| 4 | Buzzer | — | **Opsiyonel**: LED yalnız başına alarm verebilir | aynı |
| 5 | Pil bölücüsü (A1/BAT) | — | **Yok** — ölçüm uygulanmamış | `ino:113-116` |
| 6 | Buton (test/mute) | — | v2'de **yok** (3D'de DRAFT delikleri var) | `PROJECT_HANDOVER.md:235-236`; `scad:149-151` |
| 7 | Harici güç (18650/powerbank) | — | Saha kullanımı için gerekli; firmware ile ilgisi yok | `README.md:36`; `scad:46-51` |
| 8 | UART/USB | — | Tezgâh/test için; sahada hub'da | `_V2.md:113-117` |

### 9.3 Hub bağlantı tablosu

| Bileşen | Pini | Karşı taraf | Zorunlu? | Kanıt |
|---|---|---|---|---|
| Deneyap Kart (Hub) | USB-C | PC USB portu | **Zorunlu** | `_V2.md:122`; `bridge.js:345` |
| — | GPIO | — | **Yok** | `hub` dosyasında pin çağrısı yok |
| — | BLE anten | (dahili) | — | `hub:95-100` |

### 9.4 Düğüm ↔ Hub ↔ PC veri yolu (özet)

```
Node #1 (BLE adv, 0xFFFF, 13B)  ─┐
Node #2 (BLE adv)               ─┼→ Hub (BLE scan 100/90ms, aktif, CRC) ─USB 115200→ Bridge ─HTTP x-api-key→ Backend
... Node #5                     ─┘                                   (JSON)          (POST /api/sensors/ingest)
Eşik geri yönü:  Backend ThresholdConfig ──(GET/x-admin-key + config:updated)──→ Bridge ──"THRESHOLD:<N>\n" seri──→ Node
```

---

## 10. DOĞRULANAMADI listesi

| # | Konu | Neden | Nasıl doğrulanır |
|---|---|---|---|
| 1 | Kullanılan fiziksel kart: 1A (klasik) mi, 1A v2 (S3) mi? | Firmware/dokümanlar çelişiyor; dump `deneyapkart1A` diyor | USB konnektörüne bak (USB-C=1A v2, micro-USB=1A) ve kart silkscreen'i |
| 2 | Bölücü fiilen lehimli mi? | Föy "dokümanlar bölücü yok diyor" (hatalı) iddiası; kod var diyor | AOUT–GND ve A0–GND gerilimlerini ölç; A0 = AOUT/2 olmalı (föy:76) |
| 3 | Güncel baseline: 1092 mi, 2000–2300 mü? | İki farklı ölçüm; modül/ısınma/besleme farkı | Temiz havada 90 dk sonra `A0 Ham` ve `Telafili Duman` oku (ikisi aynı ölçekte) |
| 4 | ADC tam ölçek ve doğrusallık (3.1 V kabulü) | Core sürümüne bağlı; ölçülmedi | Bilinen gerilimle ADC okuması kalibre et |
| 5 | Buzzer'ın gerçek akımı (25 mA kabulü) | Buzzer modeli belirtilmemiş | Multimetre ile D1 akımını ölç |
| 6 | `setAdvertisementData()` reklam sürerken uygulanıyor mu? | Arduino-ESP32 sürüm bağımlı | Hub'da `seqNo` artışını izle / logic analyzer |
| 7 | Hub `start(0)+delay(5000)` taramayı yeniden başlatıyor mu? | Kütüphane davranışı | Uzun süreli paket kaybı ölçümü |
| 8 | Pil ölçümü için doğru pin (A1 mi, BAT/A8 mi?) | Handover "A1" (eski kart mirası) | Kart şeması + ölçüm |
| 9 | DHT11 besleme rayı kararlılığı | Doküman "3.3 V rayı" riski | Osiloskop |
| 10 | Eşik 3000 gerekli mi? | Föy önerisi dashboard max'ına dayanıyor | Kalibrasyon sonrası karar |

---

## 11. Kanıt dizini (dosya → okunan aralık)

| Dosya | Okunan | Kilit kanıt satırları |
|---|---|---|
| `iot/asset_node_ble/asset_node_ble.ino` | 1–319 (tam) | 3,12,38-50,53-60,71-80,98-116,122-144,157-158,162-197,200-231,233-319 |
| `iot/asset_node2_ble/asset_node2_ble.ino` | 1–319 (tam) | yalnız 38 farklı (`NODE_DEVICE_ID 2`) |
| `iot/asset_hub_ble/asset_hub_ble.ino` | 1–109 (tam) | 13-14,17-26,29-42,47-88,91-100,105-109 |
| `backend/bridge/bridge.js` | 1–453 (tam) | 21-39,42-91,97-149,155-215,218-270,273-306,311-333,345-430 |
| `backend/src/models/ThresholdConfig.js` | 1–72 (tam) | 10-20,22-26,29-56,64-70 |
| `backend/src/models/SensorLog.js` | 1–104 (tam) | 33-37,64-76,95-102 |
| `backend/src/models/Device.js` | 1–114 (tam) | 36-41,51-59,68-79,89-96 |
| `backend/src/services/fusionEngine.js` | 1–468 (tam) | 109-115,120-131,135-146,163-181,188-193,301-313,340-342,411-428 |
| `backend/src/controllers/sensorController.js` | 1–449 (tam) | 17-30,33-67,70-102,138-184,208-251,332-446 |
| `backend/src/routes/sensorRoutes.js` | tam | 16-23 |
| `backend/src/middleware/adminAuth.js` | 1–94 | 43,46-53,59 |
| `backend/app.js` | 50–60 | 56 (`json limit 10kb`) |
| `backend/public/admin.html` | grep | 743-744,877,1764,1787 |
| `backend/.env.example` | 1–21 (tam) | 7-9,14-20 |
| `docs/ASSET_2.0_PINOUT.md` | 1–214 (tam) | 5-9,17-24,40-47,65-79,85-98,134-137,142-183,201-214 |
| `docs/ASSET_2.0_PINOUT_V2.md` | 1–170 (tam) | 5-7,22,30-43,60-89,107-117,135-144,148-157,165-167 |
| `docs/PROJECT_HANDOVER.md` | 1–593 (seçmeli) | 26,219-248,250-281,317,479,487,500,509-510,543,593 |
| `3d_files/asset-aydem-v2/asset_node_enclosure_v2.scad` | 1–166 (tam) | 11-13,32,46-51,149-157 |
| `3d_files/asset-aydem-v2/README.md` | 1–52 (tam) | 33-35,39-43 |
| `3d_files/asset-aydem-v2/asset_hub_enclosure_v2.scad` | 1–60 | 5-7,9,19-20 |
| `~/.arduino15/.../variants/deneyapkart1Av2/pins_arduino.h` | 1–106 (tam) | 13,37-45,57-76,104 |
| `~/.arduino15/.../variants/deneyapkart1A/pins_arduino.h` | tam | 32-33,47,50,55 |
| `~/.arduino15/.../boards.txt` | seçmeli | 467-471,650-654 |
| `~/Belgeler/temp/assetaydem-devre-semasi/baglanti-dogrulama-foyu.md` | 1–105 (tam) | 12-19,31-32,40-55,61-66,74-81,91-93,101-102 |
| `~/Belgeler/temp/assetaydem-devre-semasi/firmware-yedek/asset_node_4417_4MB_2026-11-08.bin` | `strings` (salt-okuma) | FQBN `esp32:esp32:deneyapkart1A...PSRAM=enabled`, `DYDK1A` |

---

## 12. Hızlı referans kartı (saha için)

| Soru | Cevap | Kanıt |
|---|---|---|
| Kaç pin kablolanacak? | 3 sinyal (A0, D4, D1) + 3 güç (5V, 3.3V, GND) | §9 |
| A0 hangi GPIO? | 1A v2: **GPIO4**; (eski) 1A: GPIO36 | `pins_arduino.h:37` / `:32` |
| D4 hangi GPIO? | 1A v2: **GPIO42**; (eski) 1A: GPIO21 | `pins_arduino.h:61` / `:50` |
| D1 hangi GPIO? | 1A v2: **GPIO2**; (eski) 1A: GPIO22 | `pins_arduino.h:58` / `:47` |
| Alarm mantığı? | **Aktif-LOW** (LOW = LED + buzzer) | `ino:42,126` |
| Baud? | 115200 | `ino:200`, `hub:91` |
| Satır sonu? | `\n` (RX: `\n` veya `\r`) | `ino:167,295`, `bridge.js:346` |
| Yayın periyodu? | Veri: 5 s; reklam radyo: sürekli | `ino:44,315` |
| CRC? | CRC-8, poly 0x07, init 0x00, ilk 12 bayt | `ino:98-111` |
| Varsayılan eşik? | **1500** (backend) | `ThresholdConfig.js:18` |
| Eşik nereden değişir? | Dashboard / `PUT /api/config/thresholds` | `sensorController.js:218-251` |
| Pil ölçümü? | **Yok**, sabit %95 | `ino:113-116` |
| MQ-2 ısınma beklemesi? | **Kodda yok** (doküman 20–30 s) | `ino:209` vs `PINOUT.md:201` |

---

*Rapor sonu. Bu analiz yalnızca dosya okuma üzerine kurulmuştur; hiçbir kod derlenmemiş,
çalıştırılmamış ve hiçbir proje dosyası değiştirilmemiştir. `backend/.env` okunmamıştır.*