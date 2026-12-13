# ASSETAYDEM — KAPSAMLI TEKNİK DENETİM RAPORU (READ-ONLY DEEP AUDIT)

- **Tarih:** 2026-11-26
- **Kapsam:** `iot/`, `backend/`, `docs/`, `backend/public/`, `asset-control.sh`
- **Yöntem:** Salt-okunur kod incelemesi, `node -c` sözdizimi denetimi ve `arduino-cli` (`deneyap:esp32 2.0.1`) derleme kontrolleri. Hiçbir kaynak dosya değiştirilmemiş ve donanıma müdahale edilmemiştir.

---

## 1. Executive Summary

**Assetaydem (ASSET 2.0 / 2.1)**; ESP32 tabanlı Deneyap Kart düğümleri (MQ-2 duman/gaz + DHT11 sıcaklık/nem + active-LOW LED/buzzer), BLE Advertising tabanlı bir merkezi Hub, Node.js seri port köprüsü (`bridge.js`), Express + Socket.IO + MongoDB tabanlı Backend API, çok-sensörlü füzyon/konsensüs motoru (`fusionEngine.js`) ve taktik NOC web arayüzünden (`admin.html` / `index.html`) oluşan bir yangın/gaz algılama prototipidir.

Denetim sonucunda sistemin **henüz saha/üretim olgunluğuna ulaşmadığı**, uçtan uca çalışmasını ve güvenilirliğini doğrudan etkileyen **derleme, algoritmik mantık, veri bütünlüğü ve dayanıklılık açıkları** barındırdığı tespit edilmiştir:

* **Hub firmware'i derlenemiyor:** `iot/asset_hub_ble/asset_hub_ble.ino` dosyası kurulu Deneyap ESP32 çekirdeğinde (`2.0.1`) `std::string` → `String` dönüşüm hatası nedeniyle build almıyor.
* **Füzyon algoritmasında kritik matematiksel hata:** `fusionEngine.js` içindeki ısı artış hızı (`ΔT/Δt`) ve ani nem düşüşü (`ΔH`) hesabı, son pencere yerine 10 örneklik tüm tamponun başı ile sonunu (`buffer[0]` vs `buffer[n-1]`) karşılaştırıyor. Uzun süre kararlı çalışan bir düğümde ani başlayan yangında `ΔT`, ~45 saniyeye bölündüğü için eşik (`0.15 °C/s`) altında kalıp **yanlış negatif** üretebiliyor.
* **Çevrimdışı tespiti ve bildirim servisi devre dışı:** `RedisService` ve `NotificationService` sınıfları tanımlı olmalarına rağmen aktif akışta hiç çağrılmıyor; düğüm kapandığında `offline` işaretleyen bir mekanizma yok.
* **Test altyapısı yok:** `backend/package.json` içinde otomatik birim/entegrasyon testi bulunmuyor (`exit 1`).

> **Güvenlik Uyarısı:** Bu sistem bir **prototip** niteliğindedir; donanım izleme, sensör füzyonu ve alarm mekanizmaları **sertifikalı bir yangın/gaz algılama sistemi veya can güvenliği garantisi olarak değerlendirilmemelidir**.

---

## 2. System Architecture Analysis

### 2.1 Gerçek Sistem Mimarisi ve Veri Akışı

```text
[Sensor Node(s) #1..#5]
  MQ-2 (A0, 10k:10k bölücü, 200x oversample + EMA α=0.30)
  DHT11 (D4, ±1°C / ±5% step clamp)
  Alarm (D1 active-LOW LED+Buzzer, lokal eşik=1500, %10 histerezis)
        │
        ├──(1) BLE Advertising (5s aralık, 0xFFFF + 13B AssetPacket + CRC-8)
        │         │
        │         ▼
        │   [Central Hub: asset_hub_ble.ino]  <-- (Şu an DERLENMİYOR)
        │     BLE Scan -> CRC-8 -> seqNo dedup -> USB Serial JSON (115200)
        │         │
        └──(2) Doğrudan USB Serial JSON/Text (Node PC'ye bağlıysa)
                  │
                  ▼
        [PC Bridge: backend/bridge/bridge.js]
          SerialPort Readline -> JSON / 26-hex / Türkçe metin fallback
          -> CRC-8 (yalnızca hex/mock) -> seqNo dedup -> HTTP POST /api/sensors/ingest
          <- Socket.IO (config:updated) / HTTP GET /api/config/thresholds
          -> Serial write "THRESHOLD:<N>\n"
                  │
                  ▼
        [Backend API: server.js + app.js]
          verifyApiKey (x-api-key) -> sensorController.ingestPacket
                  │
                  ▼
        [Sensor Fusion: fusionEngine.js]
          Device self-register -> 10-örnek window -> Node fusion (WARNING)
          -> Zone consensus (minNodesForFire=2, window=45s, cooldown=180s) -> FIRE
          -> MongoDB (Device, SensorLog, Alert)
                  │
                  ▼
        [Socket.IO + REST]
          ADMIN_ROOM: sensor:update, node:warning, alert:fire, alert:resolved, config:updated
          PUBLIC_ROOM: public:fire (yalnızca özet)
                  │
                  ▼
        [Dashboard / Client: admin.html & index.html]
```

### 2.2 Bileşen Bağımlılıkları ve Kritik İletişim Noktaları

| Bileşen | Protokol / Format | Bağımlılıklar | Kritik Nokta |
|---|---|---|---|
| **Node Firmware** (`asset_node_ble.ino`, `asset_node2_ble.ino`) | BLE Adv (`15B`: `0xFFFF` + `13B` packed struct), USB Serial (`115200` baud) | `BLEDevice`, `DHT`, `Arduino.h` | `delay(5000)` bloklaması, `NODE_DEVICE_ID` manuel derleme |
| **Hub Firmware** (`asset_hub_ble.ino`) | BLE Scan → USB Serial JSON | `BLEDevice`, `BLEScan` | **Derlenmiyor**, `lastSeq[16]` sabit boyutlu |
| **Bridge** (`bridge.js`) | `serialport` ↔ HTTP + Socket.IO (`x-api-key`, `x-admin-key`) | `serialport`, `socket.io-client`, `.env` | Lokal bellek tamponu yok; backend kapalıysa veri düşer |
| **Backend API** (`app.js`, `server.js`) | Express 5, Socket.IO 4, Mongoose 9 | MongoDB (zorunlu), Redis (opsiyonel in-memory fallback), Firebase (opsiyonel) | Tek Node.js süreci; state `FusionEngine` RAM'inde |
| **Dashboard** (`admin.html`, `index.html`) | HTTP Fetch + Socket.IO | Leaflet/Chart CDN (harici), `x-admin-key` | CDN erişimi yoksa harita/grafik bağımlılığı etkilenir |

### 2.3 Tek Hata Noktaları (SPOF)

1. **Merkezi BLE Hub (`asset_hub_ble.ino`):** Tüm düğümler tek bir Hub'a BLE ile bağlıdır; Hub çökerse veya güç kesilirse tüm düğümlerin telemetrisi kesilir.
2. **PC Bridge (`bridge.js`):** Hub ile Backend arasında tek köprüdür; yerel kuyruk/disk tamponu yoktur, bağlantı koparsa paketler kalıcı olarak kaybolur.
3. **MongoDB:** `connectDB()` hata durumunda `process.exit(1)` çağırır (`db.js:22`); `rehydrateWithRetry()` başarısız olursa sunucu hiç açılmaz (`server.js:93-96`).
4. **Tek Backend Süreci (In-Memory `FusionEngine`):** `deviceWindows`, `activeNodeWarnings`, `zoneCooldowns`, `activeZoneFireAlerts` haritaları tek sürecin RAM'indedir (`fusionEngine.js:12-18`); yatay ölçekleme (multi-instance) desteklenmez.

### 2.4 Mimari Tutarsızlıklar

* **Kullanılmayan Servisler:** `RedisService` (`sensorController.js:6`'da import edilmiş ama hiç çağrılmamış) ve `NotificationService` (`backend/src/` içinde hiçbir yerde import edilmemiş) mimaride tanımlı ama devre dışıdır. `fusionEngine.js:220` bildirim gönderilmeden `notificationStatus: "sent"` yazar.
* **Kullanıcı Cihazı vs Füzyon Cihazı Ayrışması:** `deviceController.js:29` rastgele UUID `deviceId` ile cihaz oluştururken, `fusionEngine.js` ve `nodePositions.js` `"1".."5"` sabit kimliklerini kullanır. `Alert` dokümanlarına `device` ObjectId yazılmadığı için (`fusionEngine.js:213-222`) kullanıcıya yönelik `GET /api/alerts` (`alertController.js:14`) konsensüs yangın alarmlarını döndüremez.

---

## 3. Firmware Audit

İncelenen dosyalar:
- `iot/asset_node_ble/asset_node_ble.ino` (329 satır)
- `iot/asset_node2_ble/asset_node2_ble.ino` (329 satır)
- `iot/asset_hub_ble/asset_hub_ble.ino` (109 satır)
- `iot/test_led_buzzer/test_led_buzzer.ino` (47 satır)

### 3.1 Gerçek Zamanlı Davranış ve Tepki Süresi Hesabı

* **Bloklayıcı Döngü (`asset_node_ble.ino:325`):** `loop()` sonunda `delay(BLE_BEACON_INTERVAL_MS)` (`5000 ms`) bulunur.
* **Ölçüm Süreleri:**
  * `readSmokeRaw()` (`L143-153`): `200 * 200 µs = 40 ms` (+ `analogRead` süresi ≈ ~45–50 ms).
  * `dht.readTemperature()` + `dht.readHumidity()` (`L255-256`): Normalde ~250 ms; DHT11 yanıt vermezse kütüphane zaman aşımı nedeniyle ~500–1000 ms sürebilir.
* **En Kötü Durum Lokal Alarm Tepki Süresi (Varsayımlara Dayalı Hesap):**
  * **Varsayım:** Temiz hava tabanı `rawA0 = 546` (`1092` telafili), eşik `1500`, ani gazda sensör `rawA0 = 900` (`1800` telafili) okuyor, döngü süresi `~5.3 s`.
  * Gaz tam `delay(5000)` başlangıcında gelirse ilk okuma **5.3 s** sonra yapılır.
  * EMA (`α = 0.30`):
    - Çevrim 1 (~5.3 s): `0.7*546 + 0.3*900 = 652.2` → `1304 < 1500` (Alarm KAPALI)
    - Çevrim 2 (~10.6 s): `0.7*652.2 + 0.3*900 = 726.5` → `1453 < 1500` (Alarm KAPALI)
    - Çevrim 3 (~15.9 s): `0.7*726.5 + 0.3*900 = 778.6` → `1557 > 1500` (**Alarm AÇIK**)
  * **Sonuç:** Ani duman/gaz durumunda lokal LED/buzzer tepkisi bu varsayım altında **~11–16 saniye** gecikir.
* **Watchdog:** Ayrı bir donanım WDT (`esp_task_wdt`) yapılandırması yok; `delay(5000)` FreeRTOS idle task'a izin verdiği için TWDT tetiklenmez ancak tepkiselliği düşürür.

### 3.2 Bellek, Heap ve 24+ Saatlik Kararlılık Riskleri

* **Node Firmware (`asset_node_ble.ino:63, 171-190, 294`):**
  * `String serialCmdBuffer` ve `processSerialCommand` içindeki `String` operasyonları karakter başına dinamik bellek tahsisi/yeniden boyutlandırma yapabilir (uzun süreli seri gürültüsünde heap parçalanması riski; ancak `SERIAL_CMD_MAX_LEN = 48` ile sınırlandırılmış olması riski azaltır).
  * `std::string mfgData` her 5 saniyede bir yeniden oluşturulup yok ediliyor (`L294`). 24 saatte 17.280 kez tahsis/serbest bırakma yapar; sabit `uint8_t[15]` tamponu kullanmak daha güvenlidir.
* **Hub Firmware (`asset_hub_ble.ino:50, 97, 107`):**
  * `new MyAdvertisedDeviceCallbacks()` (`L97`) serbest bırakılmaz (setup'ta bir kez olduğu için tek seferlik).
  * `pBLEScan->start(0, nullptr, false)` (`L107`) `loop()` içinde her 5 saniyede bir çağrılıyor ve `clearResults()` yapılmıyor; uzun süreli (24+ saat) çalışmada `BLEScanResults` belleği tüketme riski vardır.
* **24 Saatlik Kararlılık Notu:** Gerçek donanım üzerinde 24 saatlik soak testi yapılmadığı için uzun süreli kararlılık **garanti edilemez**.

---

## 4. BLE Communication Audit

* **Advertising ve Format:** Node `BLEDevice::init("ASSET-NODE-<ID>")` sonrası `setup()` içinde `pAdvertising->start()` başlatır (`asset_node_ble.ino:238`). `loop()` içinde `pAdvertising->setAdvertisementData(advData)` ile `15` baytlık Manufacturer Specific Data güncellenir (`0xFF 0xFF` + `13` bayt `AssetPacket`).
* **Struct Tutarlılığı:** `AssetPacket` hem node (`L71-80`) hem hub (`L17-26`) tarafında `__attribute__((packed))` ve `13` bayt olarak birebir eşleşir:
  `schema_version (1) + device_id (1) + temp_c_x10 (2) + humidity_pct (1) + smoke_raw (2) + seq_no (4) + battery_pct (1) + crc8 (1) = 13 bayt`.
* **CRC-8 Doğrulaması:** Dallas/Maxim CRC-8 (polinom `0x07`, init `0x00`) ilk 12 bayt üzerinden hesaplanıp 13. bayta yazılır; Hub (`L62-66`) ve Bridge (`L66-70`) aynı algoritmayla doğrular.
* **Paket Tekrarı (Duplicate):** Hub `static uint32_t lastSeq[16]` dizisiyle aynı `seq_no` tekrarlarını eler (`asset_hub_ble.ino:69-75`).
* **Kritik BLE Zafiyetleri:**
  1. **Node Yeniden Başlaması (Reboot):** Node yeniden başlatıldığında `packetSeqNo` `0`'dan başlar ve ilk pakette `seq_no = 1` gönderir. Eğer Hub daha önce `lastSeq[1] == 1` gördüyse (ör. Node ardışık iki kez 1. paketteyken resetlenirse) paket atlanır; aksi halde kabul edilir. Ancak `device_id >= 16` olursa Hub'daki `lastSeq` dedup'ı atlanır (`L70`).
  2. **Eski Paket / Replay Koruması Yok:** `seq_no` yalnızca *birebir eşitlik* (`packet->seq_no == lastSeq[packet->device_id]`) ile kontrol edilir (`L71`). Eski bir `seq_no` (ör. `5`, mevcut `100` iken) gelirse Hub tarafından **kabul edilir**.
  3. **Test Company ID (`0xFFFF`):** Çevrede `0xFFFF` Company ID ve `mfg[2] == 0x01` ile yayın yapan herhangi bir BLE cihazı Hub'a sahte paket enjekte edebilir.
  4. **GATT Bağlantısı Yok:** Bağlantısız advertising kullanıldığı için bağlantı kopması/yeniden bağlanma durumu yoktur; ancak Hub yeniden başlarsa `lastSeq` sıfırlanır ve o anki paketleri tekrar işler.

---

## 5. Sensor Reliability Audit

* **Okuma Sıklığı:** Her ~5.3 saniyede bir 200x MQ-2 örneği + 1x DHT11 okuması (`asset_node_ble.ino:252-256`).
* **NaN ve Geçersiz DHT11 Ölçümleri:**
  * `temp` (`-10..60°C`) veya `hum` (`0..100%`) aralık dışındaysa veya `NaN` ise son geçerli `lastTemp` / `lastHum` değeri korunur (`L260-276`).
  * **Hata 1 — Başlangıç Varsayılanları Gerçek Veri Gibi Yayınlanıyor (`L87-88`):** DHT11 hiç bağlı olmasa veya baştan itibaren bozuk olsa bile Node ilk paketten itibaren `23.5°C` ve `%50` nem yayınlamaya başlar. Backend ve Hub bunun sensör arızası olduğunu anlayamaz.
  * **Hata 2 — `dhtValid` Bayrağı Mantık Hatası (`L277`):** `if (!isnan(temp) || !isnan(hum)) dhtValid = true;` kontrolü OR (`||`) kullandığı için yalnızca nem okunup sıcaklık `NaN` gelse bile `dhtValid` `true` olur; sonraki gerçek sıcaklık okuması `lastTemp` (`23.5°C`) üzerinden ±1°C adım sınırına (`DHT_MAX_TEMP_STEP`) takılır.
  * **Hata 3 — Negatif Sıcaklıkta `uint16_t` Taşması (`L261, L284`):** `temp > -10.0f` kabul edilip `packet.temp_c_x10 = (uint16_t)(temp * 10.0f)` ile gönderilir. Negatif sıcaklıkta `uint16_t` taşması (UB) oluşur.
* **MQ-2 Arıza / Kablo Kopması Tespiti Yok:** `A0` pini yüzer durumda (floating) kalırsa veya sensör ısıtıcısı bozulursa bunu tespit eden bir arıza kontrolü yoktur; düşük değer okunursa sistem sürekli "güvenli" görünür.
* **Kalibrasyon:** Gerilim bölücü (`10k:10k`) x2 katsayısı ile telafi edilir (`L253`). Direnç toleransı veya 3.3V/ADC lineerlik sapması yazılımsal olarak kalibre edilmez.

---

## 6. Backend Security Audit

| Alan | Durum | Bulgu ve Kanıt |
|---|---|---|
| **JWT Sırrı** | **Zayıf (P1)** | `authController.js:5` ve `authMiddleware.js:24` içinde `process.env.JWT_SECRET \|\| "default_secret"` kullanılıyor. `.env` eksikse herkes geçerli JWT üretebilir. |
| **Admin Yetkilendirmesi** | **İyi** | `adminAuth.js` `crypto.timingSafeEqual` (`safeEqual`) kullanıyor; `ADMIN_API_KEY` yoksa tüm ortamlarda `503` dönüyor (`L47-56`). |
| **Socket.IO Auth** | **İyi** | `socketAuth.js` `ADMIN_ROOM` ve `PUBLIC_ROOM` ayrımı yapıyor; anahtarsız bağlantılar yalnızca `public:fire` özetini alabiliyor. |
| **CORS** | **Tutarsız (P2)** | `app.js:27` varsayılanı `["http://localhost:3000", "http://localhost:5173"]`, `server.js:24` varsayılanı `["http://localhost:3000"]` ve `NODE_ENV === "development"` ise tüm origin'lere izin veriyor (`L25`). |
| **Rate Limiting** | **Kısmi (P2)** | `app.js:43-53` genel `/api` için 15 dk / 500 istek limiti var ama `/api/sensors/ingest` ve `/api/sensors/heartbeat` muaf tutulmuş. `INGEST_API_KEY` sızarsa sınırsız DB yazma (DoS) yapılabilir. `/api/auth/login` için sıkı brute-force limiti yok. |
| **Input Validation** | **Eksik (P1)** | `sensorController.js:218-251` (`PUT /api/config/thresholds`) hiçbir tip/aralık doğrulaması yapmıyor. `authController.js:12` şifre uzunluğu/karmaşıklığı kontrol etmiyor. |
| **Body Limiti & Helmet** | **İyi / Orta** | `express.json({ limit: "10kb" })` (`app.js:56`). `helmet({ contentSecurityPolicy: false })` (`app.js:18-21`) — CSP kapalı. |
| **DOM XSS Riski** | **Orta (P2)** | `admin.html:1686-1718` içinde `e.zone`, `e.message`, `e.deviceIds` alanları HTML escape edilmeden `innerHTML` ile DOM'a basılıyor. |
| **Hata Mesajları** | **İyi / Orta** | `errorHandler.js:16` `production` dışında stack trace döner; `deviceController.js` ve `authController.js` `error.message` döndürür (`L19, L34`). |
| **Replay Saldırısı** | **Zayıf (P1)** | `ingestPacket` ve `fusionEngine.js` içinde paket timestamp'i veya artan `seqNo` zorunluluğu yok; eski/tekrarlı paketler yeniden füzyon tamponuna girer. |

---

## 7. Data Integrity Audit

1. **Sıfır (`0`) Değerinin Ezilmesi (`sensorController.js:170-174, 194-198`):**
   `packet.temperature || 24.0`, `packet.humidity || 50.0`, `packet.mq2Value || 350` ifadelerinde `||` operatörü nedeniyle `0` değeri falsy kabul edilip sahte varsayılan değerle değiştiriliyor.
2. **NaN / Infinity / Tip Kontrolsüzlüğü (`fusionEngine.js:345-351`):**
   `Number(tempC)`, `Number(humidityPct)`, `Number(smokeRaw)` dönüşümleri `NaN` veya `Infinity` üretebilir; `smokeRaw` negatif veya `NaN` olduğunda `SensorLog.create()` (`smokeRaw: { min: 0 }`) 500 hatası fırlatır.
3. **Mock Bridge Ortak `seq` Sayacı (`bridge.js:283-294`):**
   `--mock` modunda tek `seq` değişkeni 5 node için art arda artırıldığından her node'un `seqNo` değeri her turda 5 atlar; `fusionEngine.js:340-342` her 5 saniyede node başına **4 paket kaybı** yazar.
4. **Sıralama / Eski Veri Kabulü:** `fusionEngine.js` paket zamanını sunucu saati (`new Date()`) olarak atar (`L312`) ve `seqNo <= device.lastSeq` kontrolü yapmaz; eski veya tekrarlı paket yeni veri gibi işlenir.
5. **Birim / Şema Çiftliği (`SensorLog.js:17-41`):** Hem `tempC`/`temperature`, `humidityPct`/`humidity`, `smokeRaw`/`mq2Value` alanları tutuluyor; `SensorLog.calculateGasStatus` (`<300` safe, `<800` warning) eski bölücüsüz ölçeği kullanırken `ThresholdConfig` (`1500`) x2 telafili ölçeği kullanıyor (tutarsız statik yardımcı).

---

## 8. Sensor Fusion & Alert Audit

İncelenen dosyalar: `backend/src/services/fusionEngine.js` (468 satır), `backend/src/models/ThresholdConfig.js` (72 satır).

### 8.1 Algoritmik ve Matematiksel İnceleme

1. **Pencere Uyumsuzluğu — Kritik Matematiksel Hata (`fusionEngine.js:109-142`):**
   * `movingAvgSmoke` son `windowSize` (`3`) örnek üzerinden hesaplanıyor (`L109-112`).
   * Ancak `heatRateFlag` (`L120-131`) ve `humidityDropFlag` (`L135-142`) **`buffer[0]` ile `buffer[n - 1]`** arasında (yani `maxSamples = 10` örneklik **tüm tampon** boyunca, ~45–50 saniyelik aralıkta) hesaplanıyor.
   * **Sonuç (Yanlış Negatif):** Düğüm 50 saniyedir sabit `24°C` çalışırken ani bir yangınla son 5 saniyede sıcaklık `+2.0°C` artarsa (`0.40 °C/s`), algoritma `2.0°C / 45s = 0.044 °C/s` hesaplar ve `0.15 °C/s` eşiğinin altında kalarak **`heatRateFlag = false`** üretir.
   * **Sonuç (Yanlış Pozitif / Yapışkan Bayrak):** Sıcaklık 40 saniye önce yükselip durmuş olsa bile, o ilk örnek 10'luk tampondan düşene kadar `buffer[0]` eski değerde kalır ve yapay yüksek `ΔT/Δt` üretebilir.
2. **Duman + (Isı VEYA Nem) Koşulunun Riski (`L146`):**
   `isWarning = smokeFlag && (heatRateFlag || humidityDropFlag)`
   Sadece yüksek duman/gaz (`smokeFlag = true`) oluştuğunda — örneğin gaz kaçağı veya soğuk duman durumunda sıcaklık hızla artmazsa ve nem düşmezse — sistem **hiç `WARNING` veya `FIRE` üretmez** (yalnızca düğümün kendi lokal buzzer'ı çalar).
3. **Node Çevrimdışı Olduğunda Sistem Davranışı:**
   * Bir node kapandığında `activeNodeWarnings` içindeki kaydı yalnızca `windowSeconds` (`45s`) geçtikten sonra temizlenir (`L172-175`), ancak `Device.isOnline` ve `Device.status` hiçbir zaman `"offline"` olarak güncellenmez.
   * Bir bölgede `minNodesForFire = 2` iken bölgedeki 2. node bozulur/kapanırsa tek kalan node ile **hiçbir zaman konsensüs (`FIRE`) oluşamaz**.
4. **Cooldown Bitişinde Durum Çelişkisi (`L259-276`):**
   Cooldown (`180s`) bittiğinde `Device.updateMany({ zoneId }, { status: "online", hasActiveAlert: false })` tüm bölgedeki cihazları `"online"` yapar; o sırada bölgede 1 node hâlâ `warning` durumundaysa geçici olarak `"online"` görünür.
5. **Rehydration (`L51-73`):** Sunucu yeniden başladığında `Alert.find({ resolved: false })` ile `activeZoneFireAlerts` ve `zoneCooldowns` geri yüklenir; ancak `deviceWindows` ve `activeNodeWarnings` RAM'de olduğu için sıfırlanır.

---

## 9. End-to-End Scenario Analysis

| Senaryo | Mevcut Kod Davranışı | Beklenen Davranış | Fark / Etkilenen Bileşen | Tür |
|---|---|---|---|---|
| **Normal çalışma** | Node 5s'de bir BLE yayınlar, Hub→Bridge→Backend→MongoDB/Socket.IO akar. | Temiz havada yeşil durum, veri kaydı. | Hub derlenemediği için canlı BLE akışı şu an çalışmaz. | **Gerçek Hata** (Hub) |
| **Ani sıcaklık yükselmesi** | Node `DHT_MAX_TEMP_STEP = 1.0°C` ile sınırlar; Backend `buffer[0]` vs `buffer[n-1]` (~45s) böler. | Son penceredeki gerçek `ΔT/Δt` ile hızlı `heatRateFlag`. | Ani artış 45s'ye bölündüğü için `heatRateFlag` kaçırılabilir. | **Gerçek Hata** |
| **Ani duman yükselmesi** | Node: `delay(5000)` + EMA `α=0.30` (~10–15s gecikme). Backend: `movingAverageSize=3` (~15s). | Hızlı lokal ve merkezi duman tespiti. | Lokal alarm 10–15s gecikir; ısı/nem değişmezse `WARNING` oluşmaz. | **Tasarım Riski** |
| **Gaz sensörü (MQ-2) arızası** | Kopuk/soğuk sensör düşük ADC okur; arıza tespiti yok. | Sensör arızası/kopukluk uyarısı. | Sessiz yanlış negatif (sistem güvenli sanır). | **Potansiyel Risk** |
| **DHT11 sensörü arızası** | Başlangıç `23.5°C / %50` değerini basar; `dhtValid` tek kanalla `true` olur. | Geçersiz ölçüm bayrağı, sahte veri basmamak. | Sahte sabit sıcaklık/nem verisi yayınlanır. | **Gerçek Hata** |
| **Node kapanması** | `activeNodeWarnings` 45s sonra silinir; `Device.isOnline` sonsuza kadar `true` kalır. | Belirli TTL (ör. 30–60s) sonra `offline` uyarısı. | Ölü düğüm dashboard'da "online" görünür. | **Gerçek Hata** |
| **Hub kapanması** | Tüm BLE akışı durur, Hub veya Node kaybı ayrımı yapılmaz. | Hub heartbeat/offline tespiti. | Tüm bölge sessizce kör kalır. | **Potansiyel Risk** |
| **BLE paket kaybı** | `seqNo` farkı `totalPacketsLost`'a eklenir, füzyon mevcut örneklerle sürer. | Kayıp takibi ve zaman damgalı pencere. | Zaman penceresi (`45s`) dışında kayıp kritik değil, ancak mock modda hatalı sayaç var. | **Düşük Risk / Mock Hatası** |
| **Tekrarlanan paket** | Hub aynı `seq_no`'yu eler; Bridge aynı `seqNo`'yu eler. | Tüm katmanlarda tekrar reddi. | Doğrudan `/api/sensors/ingest` çağrılarında dedup yok. | **Potansiyel Risk** |
| **Bozuk CRC** | Hub sessizce atar; Bridge reddeder; Backend `422` döner. | Bozuk paketin füzyona girmemesi. | Doğru çalışıyor (`crcOk === false` kontrolü). | **Sorun Yok** |
| **Backend kapanması** | `bridge.js` hata basar, paketleri düşürür; yerel kuyruk yok. | Geçici tamponlama veya yeniden gönderim. | Kesinti süresince tüm telemetri kaybolur. | **Potansiyel Risk** |
| **Backend yeniden başlaması** | `rehydrateOnStartup` açık alarmları ve cooldown'ı DB'den geri yükler. | Açık alarmların korunması. | `deviceWindows` ve `activeNodeWarnings` sıfırlanır. | **Kısmi (Kabul Edilebilir)** |
| **Ağ bağlantısı kesilmesi** | Bridge-Backend aynı makinedeyse etkilenmez; ayrıysa paket düşer; dashboard haritası CDN'e bağlı. | Lokal fallback ve reconnect. | Socket.IO otomatik bağlanır; harici CDN yoksa harita yüklenmez. | **Potansiyel Risk** |
| **Çoklu alarm** | Her bölge (`zoneId`) bağımsız değerlendirilir; `public:fire` toplam aktif bölge sayısını yollar. | Bölgeler arası izolasyon. | `admin.html` ve `fusionEngine` bölge bazlı çalışıyor. | **Sorun Yok** |
| **Threshold değişikliği** | `PUT /api/config/thresholds` -> `config:updated` -> Bridge -> `THRESHOLD:<N>\n` -> Node. | Doğrulanmış eşik güncellemesi. | Input validation yok; geçersiz değerler DB'ye yazılabilir. | **Gerçek Hata** |

---

## 10. Previous Findings Verification

Önceki denetimdeki 13 bulgunun bağımsız yeniden doğrulama sonuçları:

| # | Önceki Bulgu | Durum | Dosya & Satır | Teknik Açıklama ve Etki | Öncelik |
|---|---|---|---|---|---|
| 1 | `asset_hub_ble.ino` `std::string` → `String` hatası | **Doğrulandı** | `iot/asset_hub_ble/asset_hub_ble.ino:50` | `arduino-cli` ile yeniden doğrulandı; `deneyapkart1A` ve `1Av2` için derlenmiyor. | **P0** |
| 2 | BLE scan sürekli yeniden başlatma ve `clearResults()` eksikliği | **Doğrulandı** | `iot/asset_hub_ble/asset_hub_ble.ino:107` | `loop()` her 5s'de `start(0, nullptr, false)` çağırıyor; sonuçlar temizlenmiyor. | **P1** |
| 3 | Node 5 saniyelik bloklayıcı `delay()` | **Doğrulandı** | `iot/asset_node_ble/asset_node_ble.ino:325` | `delay(5000)` sensör okumayı ve seri komutları 5s blokluyor. | **P1** |
| 4 | EMA filtresinin alarm gecikmesine etkisi | **Doğrulandı** | `iot/asset_node_ble/asset_node_ble.ino:48, 150-151` | `α = 0.30` + `delay(5000)` ani gazda 2–3 çevrim (~11–16s) gecikme yaratıyor. | **P1** |
| 5 | `DHT_MAX_TEMP_STEP` ve `heatRateThresholdCPerSec` uyuşmazlığı | **Kısmen Doğrulandı** | `asset_node_ble.ino:94`, `ThresholdConfig.js:24` | `1.0°C / 5s = 0.20 °C/s >= 0.15` normalde geçer ama döngü `6.67s` üzerine çıkarsa altında kalır. | **P2** |
| 6 | Deneyap 1A vs 1A v2 pin dokümantasyonu uyumsuzluğu | **Doğrulandı** | `asset_node_ble.ino:12`, `PIN_HARITASI.md:33-37` | Firmware yorumu `GPIO22` (1A v1), `PIN_HARITASI.md` `GPIO2` (1A v2) diyor; bağlı kart `1A v1`. | **P3** |
| 7 | `sensorController.js` `||` nedeniyle `0` değerinin kaybolması | **Doğrulandı** | `backend/src/controllers/sensorController.js:170-174, 194-198` | `temperature || 24.0`, `mq2Value || 350` vb. `0` geldiğinde varsayılana düşüyor. | **P1** |
| 8 | Mock bridge ortak `seq` sayacı | **Doğrulandı** | `backend/bridge/bridge.js:283-294` | `seq++` 5 node arasında paylaşılıyor; her node'da her tur 4 kayıp paket sayılıyor. | **P2** |
| 9 | JWT için `"default_secret"` fallback | **Doğrulandı** | `authController.js:5`, `authMiddleware.js:24` | `JWT_SECRET` tanımlı değilse zayıf sabit anahtar kullanılıyor. | **P1** |
| 10 | Backend test altyapısının bulunmaması | **Doğrulandı** | `backend/package.json:9` | `"test": "echo \"Error: no test specified\" && exit 1"`. | **P2** |
| 11 | Negatif sıcaklıkta `uint16_t` taşması | **Doğrulandı** | `asset_node_ble.ino:261, 284` | `-10.0°C` kabul edilip `(uint16_t)(temp * 10.0f)` ile gönderiliyor (C++ UB / ~6548°C). | **P1** |
| 12 | `dhtValid` bayrağının hatalı oluşturulması | **Doğrulandı** | `asset_node_ble.ino:277` | `if (!isnan(temp) || !isnan(hum)) dhtValid = true;` tek kanal geçerliyken diğerini de geçerli sayıyor. | **P2** |
| 13 | Dinamik `String` kaynaklı heap parçalanması | **Doğrulandı** | `asset_node_ble.ino:63, 171-190` | `serialCmdBuffer` dinamik `String` kullanıyor; `48` karakter sınırı riski azaltsa da uzun vadede riskli. | **P3** |

---

## 11. New Findings

Önceki raporda yer almayan, bu derin denetimde yeni tespit edilen bulgular:

1. **[NEW-01 | P0] `fusionEngine.js` Sıcaklık Artış Hızı ve Nem Düşüşü Pencere Hatası (`fusionEngine.js:120-142`):** `movingAvgSmoke` son `3` örneği kullanırken, `heatRateFlag` ve `humidityDropFlag` 10 örneklik tüm tamponun başı ile sonunu (`buffer[0]` vs `buffer[n-1]`, ~45s) kullanıyor; ani başlayan yangında yanlış negatif üretiyor.
2. **[NEW-02 | P1] `GET /api/alerts` Konsensüs Alarmlarını Döndürmüyor (`alertController.js:14` vs `fusionEngine.js:213-222`):** `fusionEngine` `Alert.create()` içinde `device` alanını doldurmuyor; `alertController` ise yalnızca `device: { $in: deviceIds }` ile sorguluyor.
3. **[NEW-03 | P1] Çevrimdışı (Offline) Düğüm Tespiti Yok:** `RedisService` (`sensorController.js:6`) hiç çağrılmıyor ve arka planda `lastSeen` / TTL kontrolü yapan hiçbir zamanlayıcı yok; kapanan düğümler sonsuza kadar `online` kalıyor.
4. **[NEW-04 | P1] `NotificationService` Tamamen Devre Dışı:** `notificationService.js` hiçbir yerde çağrılmıyor; `fusionEngine.js:220` bildirim atmadan `notificationStatus: "sent"` kaydediyor.
5. **[NEW-05 | P1] `PUT /api/config/thresholds` Input Validation Eksikliği (`sensorController.js:218-251`):** Negatif, `0` veya `NaN` eşikler doğrulanmadan DB'ye yazılabiliyor.
6. **[NEW-06 | P1] `ingestPacket` Replay / NaN / Negatif Değer Korumasızlığı (`sensorController.js:168-177`, `fusionEngine.js:345-351`):** Tekrarlı `seqNo` engellenmiyor; `NaN`/negatif değerler füzyona veya 500 hatasına yol açıyor.
7. **[NEW-07 | P2] `admin.html` DOM XSS Riski (`backend/public/admin.html:1686-1718`):** `e.zone`, `e.message`, `e.deviceIds` alanları kaçış (escape) yapılmadan `innerHTML` içine yazılıyor.
8. **[NEW-08 | P2] DHT11 Varsayılan Değerlerinin Gerçek Ölçüm Gibi Yayınlanması (`asset_node_ble.ino:87-88`):** Sensör hiç bağlı olmasa bile `23.5°C / %50` yayınlanıyor; arıza bayrağı yok.
9. **[NEW-09 | P2] `device_id >= 16` ve `0xFFFF` BLE Güvenlik Sınırı (`asset_hub_ble.ino:56, 70`):** Test Company ID filtrelemesi zayıf; `device_id >= 16` için dedup çalışmıyor.
10. **[NEW-10 | P2] `/api/sensors/ingest` Rate Limit Muafiyeti ve CORS Tutarsızlığı (`app.js:27, 48`, `server.js:24-25`):** Ingest endpoint'i rate-limit dışı; `server.js` development modunda tüm origin'lere açık.

---

## 12. Build & Test Results

Tüm kontroller salt-okunur olarak çalıştırılmıştır:

| Hedef / Araç | Komut / Ortam | Sonuç | Detay |
|---|---|---|---|
| **Backend JS Syntax** | `find backend -name "*.js" -exec node -c {} +` | **BAŞARILI** | Tüm `.js` dosyaları hatasız |
| **Backend Test Suite** | `backend/package.json` (`npm test`) | **YOK** | `"Error: no test specified" && exit 1` |
| **Node #1 Firmware** (`asset_node_ble.ino`) | `arduino-cli compile --fqbn deneyap:esp32:deneyapkart1A` (`deneyap:esp32 2.0.1`) | **BAŞARILI** | `1.142.501 B` (%87 flash), `39.764 B` (%12 RAM) |
| **Node #2 Firmware** (`asset_node2_ble.ino`) | `arduino-cli compile --fqbn deneyap:esp32:deneyapkart1A` (`deneyap:esp32 2.0.1`) | **BAŞARILI** | `1.142.505 B` (%87 flash), `39.764 B` (%12 RAM) |
| **Test Sketch** (`test_led_buzzer.ino`) | `arduino-cli compile --fqbn deneyap:esp32:deneyapkart1A` (`deneyap:esp32 2.0.1`) | **BAŞARILI** | `294.957 B` (%22 flash), `22.064 B` (%6 RAM) |
| **Hub Firmware** (`asset_hub_ble.ino`) | `arduino-cli compile --fqbn deneyap:esp32:deneyapkart1A` ve `deneyapkart1Av2` (`ESP32 BLE Arduino 2.0.0`) | **BAŞARISIZ** | Satır 50: `conversion from 'std::__cxx11::string' to non-scalar type 'String' requested` |

---

## 13. Missing Test Coverage

| Kategori | Önerilen Test Senaryosu | Girdi | Beklenen Sonuç |
|---|---|---|---|
| **Unit (Fusion)** | Ani sıcaklık artışı sonrası uzun kararlı dönem | 8 örnek `24°C`, son 2 örnek `24°C → 26°C` (5s) | `heatRateFlag === true` olmalı |
| **Unit (CRC-8)** | Node/Hub/Bridge CRC uyumu | `AssetPacket` 12 bayt + CRC | 3 katmanda da aynı CRC üretilmeli; 1 bit bozulmada reddedilmeli |
| **Input Validation** | `0` değeri ve `NaN` gönderimi | `{ deviceId: "1", tempC: 0, smokeRaw: 0 }` ve `smokeRaw: -5` | `0` korunmalı; negatif/`NaN` `400` dönmeli |
| **Input Validation** | Geçersiz eşik güncellemesi | `PUT /api/config/thresholds` `{ smokeThreshold: -10, movingAverageSize: 0 }` | `400 Bad Request` dönmeli |
| **API Security** | Eksik `JWT_SECRET`, yetkisiz admin/ingest çağrısı | `JWT_SECRET=""`, geçersiz `x-admin-key` / `x-api-key` | Sunucu açılmamalı veya `401/503` dönmeli |
| **Failure Recovery** | Node sessiz kalması (offline) | 2 dakika boyunca paket yok | `Device.isOnline === false`, `status === "offline"` |
| **BLE Protocol** | Hub'da `seq_no` taşması, reboot ve replay | `seq=10` sonrası `seq=5` ve `seq=1` | Eski `seq=5` reddedilmeli; reboot sonrası `seq=1` kabul edilmeli |
| **Multi-Node Sim** | Tek bölge 2/3 node konsensüsü + cooldown | Node 1+2 WARNING, Node 3 normal; 180s sonra normal | Tek `FIRE` alert; cooldown sonrası `alert:resolved` |
| **Long-Running** | 24 saatlik Hub + Node + Bridge soak testi | Sürekli 5s paket yayını | Heap serbest bellekte düşüş olmamalı, bağlantı kopmamalı |

---

## 14. Prioritized Remediation Roadmap

| ID | Başlık | Öncelik | Bileşen & Konum | Çözüm Yaklaşımı & Yan Etkiler | Doğrulama |
|---|---|---|---|---|---|
| **AUD-01** | Hub `std::string` derleme hatası ve scan bellek temizliği | **P0** | `asset_hub_ble.ino:50, 107` | `std::string mfg = ...;` kullan; `setup()`'ta `start(0)` başlat veya `loop()`'ta `start(5, false)` + `clearResults()` yap. Yan etki: BLE scan zamanlaması değişebilir. | `arduino-cli compile` (1A ve 1Av2) |
| **AUD-02** | `fusionEngine` `ΔT/Δt` ve `ΔH` pencere hatası | **P0** | `fusionEngine.js:120-142` | `buffer[0]` yerine `recentSamples` (veya zaman tabanlı son `N` saniye) üzerinden `ΔT/Δt` ve `ΔH` hesapla. Yan etki: Ani değişimlere duyarlılık artar. | Birim testi (10 örnekli senaryo) |
| **AUD-03** | Node `uint16_t` negatif sıcaklık taşması & `dhtValid` | **P1** | `asset_node_ble.ino:87, 261, 277, 284` | `temp` alt sınırını `0.0f` yap (veya `int16_t` kullan), `dhtValid`'i `tempValid`/`humValid` olarak ayır. Yan etki: Hub ile struct uyumu korunmalı. | `arduino-cli` + birim testi |
| **AUD-04** | Node `delay(5000)` + EMA tepki gecikmesi | **P1** | `asset_node_ble.ino:48, 325` | `millis()` tabanlı döngü ile her `250-500 ms`'de MQ-2 ve seri port oku, BLE verisini `5000 ms`'de güncelle. Yan etki: Güç tüketimi hafif artar. | Donanım kronometre testi |
| **AUD-05** | `sensorController.js` `0` değeri, validation ve replay | **P1** | `sensorController.js:170-198, 218-251` | `??` kullan, `NaN`/negatif/`minNodesForFire` kontrolü ekle, `ingestPacket` için `seqNo` tekrar kontrolü koy. Yan etki: Hatalı istemciler `400` alır. | API entegrasyon testi |
| **AUD-06** | JWT fallback sırrı kaldırılması | **P1** | `authController.js:5`, `authMiddleware.js:24` | `JWT_SECRET` yoksa `adminAuth.js` gibi `503` veya startup hatası ver. Yan etki: `.env` zorunlu olur. | Auth birim testi |
| **AUD-07** | Offline düğüm tespiti, `NotificationService` ve `GET /api/alerts` | **P1** | `fusionEngine.js`, `alertController.js:14`, `redisService.js` | Periyodik offline kontrolü ekle; `NotificationService`'i `alert:fire` akışına bağla; `getMyAlerts`'ı `zoneId`/`triggeringDeviceIds` ile genişlet. | Entegrasyon testi |
| **AUD-08** | Bridge `--mock` ortak `seq` sayacı | **P2** | `bridge.js:283-294` | Node başına ayrı `seq` (`seqMap[id]++`) tut. Yan etki: Yok. | Mock çalıştırıp `packetsLost === 0` doğrulama |
| **AUD-09** | `admin.html` DOM XSS ve CORS tutarlılığı | **P2** | `admin.html:1686-1718`, `server.js:24-25` | `escapeHtml()` yardımcısı ekle; `server.js` ve `app.js` CORS ayarlarını birleştir. | Manuel XSS payload testi |
| **AUD-10** | Otomatik test altyapısı ve doküman hizalaması | **P3** | `backend/package.json`, `docs/` | `node:test` veya `jest` kur; `1A v1` / `1A v2` GPIO farkını firmware yorumlarıyla hizala. | `npm test` |

---

## 15. Overall System Risk Assessment

* **Mevcut Teknik Olgunluk:** **Erken Prototip / Alpha.** Temel veri akışı ve güvenlik katmanlarından bazıları (`adminAuth`, `socketAuth`, `rehydrateOnStartup`, CRC-8) iyi düşünülmüş olsa da, Hub derlenemediği, füzyon penceresi matematiksel hata içerdiği ve otomatik test bulunmadığı için saha kullanımına hazır değildir.
* **En Kritik 5 Problem:**
  1. `asset_hub_ble.ino` derleme hatası (**AUD-01** — BLE ağı çalışamaz).
  2. `fusionEngine.js` `ΔT/Δt` tam tampon bölme hatası (**AUD-02** — ani yangında yanlış negatif).
  3. Node `delay(5000)` + EMA `0.30` gecikmesi (**AUD-04** — ~11–16s tepki gecikmesi).
  4. Offline düğüm tespiti ve bildirim servisinin devre dışı olması (**AUD-07**).
  5. `sensorController.js` `0` değeri ezilmesi, replay/validation eksikliği ve `JWT_SECRET` fallback (**AUD-05, AUD-06**).
* **Gerçek Donanım Testinden Önce Düzeltilmesi Gerekenler:** **AUD-01** (Hub derleme), **AUD-02** (Füzyon matematiği), **AUD-03** (Negatif sıcaklık/DHT bayrağı), **AUD-04** (Non-blocking node döngüsü) ve **AUD-08** (Mock/test doğrulaması).
* **Bağımsız Ele Alınabilecek Sorunlar:** **AUD-06** (JWT), **AUD-08** (Mock `seq`), **AUD-09** (DOM XSS/CORS), **AUD-10** (Doküman/test kurulumu) birbirinden ve firmware'den bağımsızdır.
* **Mimari Değişiklik Gerektirenler:**
  * Offline tespiti ve arka plan zamanlayıcısı + `RedisService` entegrasyonu (**AUD-07**).
  * Bridge üzerinde kesinti dayanıklılığı (yerel kuyruk) ve Hub SPOF yedekliliği.
  * `User`–`Device`–`Alert` sahiplik modelinin (`1..5` node ID'leri ile) birleştirilmesi.
* **Önerilen Düzeltme Sırası:**
  1. **AUD-01** (Hub'ın derlenip BLE paketini iletmesi)
  2. **AUD-02 + AUD-05** (Füzyon matematiği ve backend veri bütünlüğü/validation)
  3. **AUD-03 + AUD-04** (Node firmware non-blocking zamanlama ve DHT/sıcaklık güvenliği)
  4. **AUD-06 + AUD-07 + AUD-09** (Güvenlik sıkılaştırma, offline tespiti ve bildirim)
  5. **AUD-08 + AUD-10** (Test paketi ve dokümantasyon)
