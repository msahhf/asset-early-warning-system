# KALAN İŞLER VE GÜNCEL DURUM — ASSET 2.1

**Tarih:** 21.12.2026
**Depo durumu:** `main` temiz; tüm düzeltmeler push edildi (son firmware commiti `2f8b7ee`).
**Kısa durum:** Sistem (Node 1 + Node 2 + Hub + backend + dashboard) çalışır ve sunuma hazır. Kalan tek donanım işi pil ölçüm hattındaki **R5 bağlantısı** ve eski pil hattının bırakılması.

---

## 1. Acil / öncelikli atölye işi — R5 bağlantısı (pil yüzdesi)

**Sorun:** R5 (100 kΩ) üst bacağı eski anahtarın **pil tarafına** bağlıydı. Yeni direkt konnektörlü pil takılınca bu nokta **boşta** kalıyor.

**Kanıt (20.12.2026):**
- A1 ≈ **0.14 V** → firmware `VBAT ≈ 284 mV` → `batteryPct = 0`.
- `[PWR]` teşhis çıktısı: `Onceki kayitli reset nedeni: 9 = BROWNOUT (GERILIM COKTU!)`, en düşük VBAT `3441 mV`.
- Sağlam konnektörlü pil direkt takılınca kart stabil; eski lehim/krimp/JST/anahtar/breadboard hattı yük altında gerilimi çökertip **BROWNOUT** resetliyor.

**Yapılacak:**
1. R5 üst ucunu **pil (+) / anahtar sonrası VBAT / kart JST-PH Pin 1**'e bağla.
   Bölücü: `VBAT → 100 kΩ (R5) → A1 (GPIO5) → 100 kΩ (R6) → GND`, A1–GND arası `100 nF`.
2. Multimetre: A1–GND arası ~50 kΩ; anahtar ON + USB çekili iken A1 ≈ VBAT/2.
3. Seri porttan doğrula:
   - `[PWR] VBAT≈4.x V` (ör. 3.9–4.2 V)
   - `A1≈VBAT/2`
   - `batteryPct > 0` ve makul
4. Not: Şarj sırasında (USB-C takılı) ölçüm yanıltıcıdır; yüzde **deşarjda** okunmalı. Anahtar OFF + yalnız USB'de `batteryPct ≈ 0` beklenen davranıştır.
5. Birkaç dakika pilde çalıştırıp reset (BROWNOUT) tekrarını izle.

**İlgili dosyalar:** `docs/devre-tasarimi/WIRING_GUIDE.md`, `docs/devre-tasarimi/GUC_KAYNAGI_LIPO.md`, `docs/devre-tasarimi/CIRCUIT_DESIGN.md`, `docs/devre-tasarimi/PRE_POWER_CHECKLIST.md`.

---

## 2. Pil hattı / anahtar / krimp tamiri

- Eski kendi yapılan pil hattı (lehim/krimp/JST/anahtar/breadboard) yük altında gerilim çökertiyor; **kullanılmamalı**.
- Seçenekler: hattı sağlam lehim/krimple yenile veya **yeni direkt konnektörlü pile** geç (sağlam konnektörlü pilde kart stabil doğrulandı).
- Alternatif ölçüm noktası (USB 3V3 = 3.33 V, hocanın pili 3.33 V): bizim pil 3V3 **2.97–3.05 V** (maks 3.20 V); kart konnektörü metal çubuklarından **3.15–3.20 V**. Bu düşüş temas direncini gösterir.
- Pil/şarj: onboard MCP73831 ~500 mA; 2000 mAh Li-Po 2–2.5 saatte şarj olur; anahtar OFF iken pil şarj olmaz.

---

## 3. Diğer kalan işler

- [ ] **Çakmak gazıyla manuel gaz testi:** LED/buzzer ile web WARNING'in aynı anda başladığını; gaz çekilince uyarının birkaç saniye içinde kapandığını doğrula.
- [ ] **Bridge `/dev/ttyUSB0` hot-plug sınırlaması:** USB sökülüp takılınca bridge portu yeniden açmıyor; düzeltilmedi.
- [ ] **GeoClue konum doğruluğu:** Doğrulanmış AP/GPS/telefon verisi olmadan düzeltilemiyor. Sabit koordinat dosyası yazılmayacak; sunum haritası baz konumu `SiteConfig` (40.9770, 29.0894).
- [ ] **3D baskı filament türü:** PLA/PETG kesin teyit edilmedi (yüzey pürüzlü). Güncel 5.5 mm lid için PLA G-code kullanılıyor; eski `gcode/*_petg.gcode` legacy.
- [ ] **Eşik ince ayarı:** Sunum öncesi temiz hava okumasına göre Node 1 / Node 2 eşikleri ayrı ayrı 100–200 puan oynatılabilir (mevcut: 1200 / 1100).
- [ ] **Sunum öncesi servis kontrolü:** `asset-aydem-backend`, `asset-aydem-tunnel`, `mongodb`, `valkey` active; `./asset-control.sh status`.
- [ ] **Arduino IDE `serial-monitor` notu:** `/dev/ttyUSB0`'u kilitleyebiliyor; yükleme öncesi gerekirse kapatılmalı (kullanıcı izni verildi).

---

## 4. Güncel kararlar (21.12.2026)

- **WARNING:** Yalnızca MQ-2 duman eşiği tetikler; DHT11 sıcaklık/nem gerekmez. Backend karşılaştırması firmware ile aynı (`>`).
- **FIRE:** Pencere içinde aynı bölgede **2 node WARNING** gerekir.
- **Eşikler:** Node 1 = **1200**, Node 2 = **1100**.
- **Offline:** `OFFLINE_THRESHOLD_MS` varsayılan **5000 ms**, kontrol **2 sn**. Offline node çevrimiçi görünmemeli; hızlı uyarı; son marker **gri/kesikli**.
- **Canlı grafik aralıkları:** Son 5 dk (varsayılan), 30 dk, 1 saat, 5 saat, 1 gün, 3 gün, 7 gün, Seçili gün, Tüm zamanlar. API `2m`–`7d` + `all` destekler.
- **Olaylar görünümü:** "Bugün" butonu **yok**; gün seçici yalnız veri olan günlerle dolu.
- **Hub pill durumu:** Socket kapalı → kırmızı `BAĞLANTI KESİLDİ`; socket açık + henüz rapor yok → sarı `KONTROL EDİLİYOR`; Hub bağlı → yeşil `BAĞLI`; Hub yok → kırmızı `HUB BAĞLI DEĞİL`. Hub zaman aşımı `HUB_STATUS_TIMEOUT_MS` = **12 sn**; bridge heartbeat **5 sn**.
- **Pil yüzdesi:** Gerilim tabanlı/kantitatif; şarjdayken güvenilmez.
- **3D kapak G-code (PLA):** `Generic PLA @Prusa MK4`, 220 °C nozzle, 60 °C bed, 0.20 mm, 27 katman, ~1 sa 57 dk, 63.4 g. Dosya: `3d_files/node-v3-deneysel/hocayagonderdiklerim/node_v3_lid_prusa-mk4_02mm_pla.gcode`.

---

## 5. Çalışan sistem — hızlı referans

- **Backend:** `127.0.0.1:5000`; tunnel `api.airdusremote.com` → 5000. Admin API key `backend/.env` içinde `ADMIN_API_KEY` (yazdırma).
- **Seri portlar:** `/dev/ttyUSB0` CP2102N node USB; `/dev/ttyACM0` Espressif ESP32-S3 Hub.
- **Bridge:** `autoDetect=false`; Hub `--port=/dev/ttyACM0` ile bağlı; node verisi Hub BLE üzerinden geliyor. `asset-control.sh` içinde port `/dev/ttyACM0`.
- **Firmware derleme/yükleme:**
  ```bash
  arduino-cli compile --fqbn deneyap:esp32:deneyapkart1A iot/asset_node_ble
  arduino-cli upload -p /dev/ttyUSB0 --fqbn deneyap:esp32:deneyapkart1A iot/asset_node_ble
  ```
- **Node teşhis çıktıları:** Açılışta `[PWR] Reset nedeni: ...`, önceki kalıcı kayıt (`NVS asset_diag: last_rst`, `min_mv`), 10 sn'de bir `[PWR] VBAT=... V (... mV) | A1=... V | en dusugu=... mV | boot=#...`.
  - Kodlar: `1 = POWERON`, `9 = BROWNOUT (GERILIM COKTU!)`, PANIC/WDT = yazılım kaynaklı.
- **Panel:** `https://airdusremote.com/admin` (Vercel `asset-web`; kaynak `~/Belgeler/Servisler/asset-aydem/vercel-web/build.py`).
- **Firmware sabitleri:** `NODE_DEVICE_ID 1`; PSK dev default `a7f3c91e4b2d8056f1a2c3d4e5f60718` (`NODE_ENV` `.env` içinde, production değil görünüyor).

---

## 6. İlgili belgeler

- `docs/devre-tasarimi/PROJECT_STATUS.md` — genel donanım/devre durumu
- `docs/devre-tasarimi/GUC_KAYNAGI_LIPO.md` — Li-Po/JST/anahtar güç kılavuzu
- `docs/devre-tasarimi/WIRING_GUIDE.md` — pin ve kablolama kılavuzu
- `docs/devre-tasarimi/PRE_POWER_CHECKLIST.md` — güç öncesi kontrol listesi
- `docs/PROJECT_HANDOVER.md` — kapsamlı teslim belgesi
- Ayrıntılı çalışma raporu: `~/Belgeler/Agents/19-12-2026/asset-sistem-duzeltmeleri/rapor.md` (§15 ve sonrası)
