# PROJECT_STATUS — ASSET 2.1

**Tarih:** 23 Kasım 2026 · **Revizyon:** 21 Aralık 2026
**Kapsam:** Depo analizi + sensör düğümü devre tasarımı, Li-Po güç sistemi, pil ölçümü ve breadboard kurulum paketi
**Kod durumu:** 17.12.2026'da `readBatteryPct()` her iki node sketch'inde Seçenek A (A1 / 100k:100k) olarak güncellendi; 20.12.2026'da pil reset teşhisi (`[PWR]` reset nedeni + min VBAT + NVS kalıcı kayıt) eklendi.
**Güncel durum ve kalan işler:** [`KALAN_ISLER.md`](KALAN_ISLER.md) — 21.12.2026 itibarıyla R5 pil ölçüm bağlantısı ve diğer açık işler.

---

## 1. Özet

ASSET 2.1, orman yangını erken uyarı prototipidir. Sahadaki düğümler MQ-2 (duman), DHT11 (sıcaklık/nem) okur; BLE ile hub'a, hub USB seri ile PC'deki köprüye, köprü HTTP ile Express backend'e gönderir. Backend sensör füzyonu yapar, admin paneline ve halka açık portala Socket.IO ile yayınlar.

**Bu çalışmada yapılan:** düğüm devresinin elektriksel olarak doğrulanması, KiCad şeması, breadboard yerleşimi, kablolama kılavuzu, malzeme listesi ve güç öncesi kontrol listesi. Donanım **henüz fiziksel olarak kurulmadı**; aşağıdaki belirsizlikler ölçümle kapatılmalı.

**Genel değerlendirme:** Devre kurulabilir ve firmware ile uyumlu. Üç önemli açık var: MQ-2 modülünün yük direnci (R_L) bilinmiyor, 5 V boost regülatörünün parça numarası/akım limiti doğrulanmadı, ve eşik değeri (1500 vs ~3000) çelişkili. **Güç sistemi artık Li-Po'dur; 4×AA/1N4007 yoktur.**

---

## 2. Sistem mimarisi (koddan doğrulanmış)

```
 Düğüm #1 ─┐
 Düğüm #2 ─┼─ BLE ─▶ Hub (asset_hub_ble) ── USB seri ──▶ bridge.js ── HTTP ──▶ Express
           │             (central, GPIO yok)   115200       CRC-8 doğrular      │
           │                                                                     ├─ MongoDB
           └─ MQ-2/A0, DHT11/D4, alarm/D1                                         ├─ Redis (ops.)
                                                                                  ├─ Socket.IO → admin
                                                                                  └─ public portal
```

**Paket yapısı (doğrulandı):** 13 bayt packed `AssetPacket`; BLE manufacturer data içinde `0xFFFF` öneki ile 15 bayt; CRC-8 (poly `0x07`, init `0x00`) ilk 12 bayt üzerinde.

**Yapılandırma kanalı:** USB seri `THRESHOLD:<N>` → düğüm `THRESHOLD_ACK:<N>` döner; köprü ACK'i yalnızca loglar, backend'e yazmaz.

---

## 3. Doğrulanmış pin haritası

Kaynak: `~/.arduino15/packages/deneyap/hardware/esp32/2.0.1/variants/deneyapkart1Av2/pins_arduino.h`

| Firmware sabiti | Etiket | GPIO | Not |
|-----------------|--------|------|-----|
| `MQ2_ANALOG_PIN` | A0 | **GPIO4** | ADC1_CH3 (Wi-Fi ile çakışmaz) |
| `DHT_PIN` | D4 | **GPIO42** | MTMS/JTAG; dokümanda `SS` olarak da geçiyor |
| `ALARM_PIN` | D1 | **GPIO2** | Active-LOW |

Detay: [`PIN_HARITASI.md`](PIN_HARITASI.md)

---

## 4. Donanım tasarımı

| Belge | İçerik |
|-------|--------|
| [`CIRCUIT_DESIGN.md`](CIRCUIT_DESIGN.md) | Blok yapısı, net listesi, hesaplar, tasarım kararları |
| [`sema/`](sema/) | KiCad şeması (`.kicad_sch`), PDF, PNG |
| [`BREADBOARD_LAYOUT.md`](BREADBOARD_LAYOUT.md) | Yerleşim, sütun haritası, gerekçeler |
| [`breadboard/`](breadboard/) | Yerleşim görseli (PNG + SVG) |
| [`WIRING_GUIDE.md`](WIRING_GUIDE.md) | Bağlantı tablosu, montaj sırası, ilk testler |
| [`HARDWARE_INVENTORY.md`](HARDWARE_INVENTORY.md) | BOM, ölçülmesi gerekenler |
| [`PRE_POWER_CHECKLIST.md`](PRE_POWER_CHECKLIST.md) | 35 maddelik güç öncesi kontrol |

**Devre özeti:** MQ-2 (5 V) → 10k:10k bölücü → A0. DHT11 (3.3 V) → 10 kΩ pull-up → D4. 3.3 V → 330 Ω → LED → D1; 3.3 V → buzzer(+) , buzzer(−) → D1. MOSFET yok.

**Final 3D muhafaza (19.12.2026):** `3d_files/node-v3-deneysel/` — V1 Micro-B, 186×140×62 mm; MQ-2 Ø21 (x=103, z=22) + 4 q-hub tutma pimi; 26×22 mm ızgara (4×5 mm bölme); q-hub tarzı içe geçmeli kapak (186×140×2,5 üst plaka + 179×133×3 dudak); güncel PLA G-code `3d_files/node-v3-deneysel/hocayagonderdiklerim/` altında (Prusa MK4 0,4 mm, 0,20 mm, PLA 220/60 °C).

---

## 5. Bilinen sorunlar ve düzeltilen hatalar

| # | Konu | Durum |
|---|------|-------|
| 1 | `ASSET_2.0_PINOUT.md` "D1 = GPIO22" yazıyor | **Yanlış.** 1A v2'de D1 = GPIO2; ESP32-S3'te GPIO22 yok. Düzeltildi (bu pakette). |
| 2 | IRF5210 MOSFET referansları | Kaldırıldı; `PROJECT_HANDOVER.md` ve `3d_files/.../asset_node_enclosure_v2.scad` içinde **hâlâ eski referans var**. |
| 3 | Eski SVG/şemalarda bölücü yok | Bu paketteki şema bölücüyü içeriyor; eski görseller geçersiz. |
| 4 | `readBatteryPct()` sabit 95 | **Düzeltildi (17.12.2026):** her iki node sketch'inde A1 / 100k:100k bölücü + Li-Po eğrisi. **21.12.2026 notu:** fiziksel R5 üst bacağı boşta kalınca `A1 ≈ 0.14 V → VBAT ≈ 284 mV → batteryPct = 0`; R5 üst ucu pil (+) / JST-PH Pin 1'e bağlanmalı (bkz. `KALAN_ISLER.md` §1). |
| 5 | MQ-2 ısınma beklemesi yok | Firmware'de yok; ilk 30–90 dk yanlış alarm riski. |
| 6 | 100 nF A0 kapasitörü projede yok | Ölçümler bu kapasitörle alınmış; BOM'a eklendi (C1). |
| 7 | "40 mA/pin" varsayımı | Geçerli sınır **sink 28 mA**, varsayılan sürüş 20 mA. D1 yükü ≤ 20 mA tutulmalı. |
| 8 | USB-C CC1/CC2 bağlantısız | C→C kablo ile VBUS gelmeyebilir; **A→C kablo** kullanın. |
| 9 | Buzzer aktif mi pasif mi belirsiz | Firmware pini sadece LOW yapıyor → **aktif** buzzer şart. |
| 10 | Pilde sürekli reset (BROWNOUT) | **Teşhis edildi (20.12.2026):** yazılım değil; eski lehim/krimp/JST/anahtar/breadboard pil hattı yük altında gerilimi çökertiyor. Sağlam konnektörlü pil direkt takılınca kart stabil. Kök neden: hattaki temas direnci. |

---

## 6. Açık belirsizlikler (ölçülmeden kapatılamaz)

| # | Belirsizlik | Neden önemli | Nasıl kapatılır |
|---|-------------|--------------|------------------|
| **B1** | MQ-2 modülünün onboard **R_L** değeri | Tüm bölücü/ölçek hesabı buna bağlı; ×2 telafisi %75–92 arasında değişiyor | Multimetre: AOUT–GND, modül sıcakken |
| **B2** | 5 V boost IC'sinin parça no ve akım limiti | 161 mA sürekli ısıtıcı yükünü kaldırabilir mi? | Kartın üst yüzü fotoğrafı + ısınma testi |
| **B3** | Eşik: 1500 (backend varsayılanı) vs ~3000 (saha notu) | Yanlış eşik = yanlış alarm veya sessiz kalma | Temiz hava + gaz ölçümü, `THRESHOLD:` ile ayar |
| **B4** | Buzzer çalışma akımı | D1 toplamı 20 mA'yı aşabilir | Seri multimetre ile ölç |
| **B5** | A0 okunabilir üst sınır (~3.1 V) | Yoğun gazda ADC doyar | Gaz testinde tepe değeri izle |
| **B6** | Kart gerçekten **1A v2** mi? | Pin haritası tamamen değişir | Kart baskısı + `esptool chip_id` |

---

## 7. Güç bütçesi

| Ray | Nominal | En kötü |
|-----|---------|---------|
| +5 V | 161 mA | 161 mA |
| +3.3 V | ~33 mA | ~190 mA |
| USB girişi | ~226 mA | **~472 mA (500 mA portun %94'ü)** |

**Sonuç:** uzun süreli kullanımda harici 5 V / ≥1 A adaptör önerilir. **Micron 103450 2000 mAh Li-Po** ile sistem tahminen **3,5–4,5 saat** dayanır (MQ-2 ısıtıcısı sürekli).

---

## 8. Sıradaki adımlar

1. `HARDWARE_INVENTORY.md`'deki listeyi satın al; **6 × WAGO 221-415** dahil.
2. `PRE_POWER_CHECKLIST.md` A–B bölümlerini uygula (güç vermeden).
3. `WIRING_GUIDE.md` sırasıyla kur; C–D bölümlerini uygula.
4. B1, B4, B6'yı ölç ve bu dosyaya işle.
5. Kalibrasyon yap; `smokeThreshold` değerini backend ile eşitle.
6. `PROJECT_HANDOVER.md` ve SCAD dosyasındaki eski MOSFET referanslarını temizle.
7. Kart üst yüzü fotoğrafını `docs/fotolar/` altına ekle.
8. **Li-Po sistemi:** 3× Micron 103450 + 4× JST-PH + 4× KCD1-B1; pil polaritesini ölç, A1 bölücüsünü (2×100 kΩ + 100 nF) kur, `batteryPct`'i multimetreyle kalibre et.

---

## 9. Güncelleme — 21.12.2026

- **Pil reset teşhisi (20.12.2026):** Node USB'de stabil; pilde BROWNOUT reset döngüsü. Sebep **yazılım değil**, eski kendi yapılan pil hattındaki (lehim/krimp/JST/anahtar/breadboard) temas direnci. Sağlam konnektörlü pil doğrudan takılınca kart stabil çalıştı. Kanıt: `[PWR]` kalıcı NVS kaydında `9 = BROWNOUT (GERILIM COKTU!)`, en düşük VBAT `3441 mV`.
- **Firmware teşhisi:** `5295948`, `2f8b7ee` — `[PWR] Reset nedeni`, RTC_NOINIT oturum min VBAT / boot sayısı, NVS `asset_diag` kalıcı kaydı, 10 sn'de bir VBAT/A1 (V ve mV); JSON şema v3 değişmedi.
- **Kalan tek donanım sorunu:** R5 (100 kΩ) üst bacağı eski anahtarın pil tarafına bağlı kaldığı için direkt konnektörlü pilde boşta → `A1 ≈ 0.14 V`, `VBAT ≈ 284 mV`, `batteryPct = 0`. R5 üst ucu pil (+) / JST-PH Pin 1'e bağlanmalı.
- **Güncel durum ve kalan işler:** [`KALAN_ISLER.md`](KALAN_ISLER.md).

## 10. Değiştirilmeyenler

- Hiçbir `.ino` dosyası, backend kaynağı, `package.json` veya yapılandırma değiştirilmedi.
- `backend/.env` okunmadı.
- Mevcut `docs/ASSET_2.0_PINOUT*.md` ve `PROJECT_HANDOVER.md` dosyaları **silinmedi/yeniden yazılmadı**; çelişkiler bu pakette raporlandı.