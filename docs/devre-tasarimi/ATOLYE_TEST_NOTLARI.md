# Atölye Test Notları — ASSET 2.1

## 24.12.2026 12:33 — Şarj devresi (şu an bağlı olan cihaz)

**Cihaz kimliği:** Node 1 (`deviceId = 1`)

### Donanım / yazılım
- **Kart:** Deneyap Kart 1A (ESP32-D0WD-V3), FQBN `deneyap:esp32:deneyapkart1A`
- **Firmware:** `iot/asset_node_ble` (commit `2f8b7ee`), `NODE_DEVICE_ID = 1`, schema v3, HMAC `authOk = true`
- **Seri port:** `/dev/ttyUSB0` — CP2102N USB-UART (`10c4:ea60`); Arduino IDE `serial-monitor` portu tutuyor
- **Hub / köprü:** `/dev/ttyACM0` (Espressif USB JTAG/serial), `bridge.js --port=/dev/ttyACM0` çalışıyor
- **Pin haritası:**
  - MQ-2: `A0` (10k:10k bölücü, firmware ×2 telafi)
  - DHT11: `D4`
  - LED + buzzer: `D1`, active-LOW (LOW = LED yanar + buzzer çalar)
  - Pil ölçümü: `A1` (GPIO5 / ADC1_CH4), VBAT → 100 kΩ → A1 → 100 kΩ → GND + 100 nF
- **Güç:** Li-Po pil şarjda (kart USB'ye bağlı, onboard MCP73831 şarj ediyor)

### Son telemetri (12:33:47 yerel / 09:33:47 UTC)
- `deviceId`: 1
- `tempC`: **20.0–20.7 °C**
- `humidityPct`: **35–36 %**
- `smokeRaw`: **386–418** (telafili)
- `batteryPct`: **100** — şarj sırasında terminal gerilimi tabanlı olduğundan güvenilir değil
- `rssi`: **−52…−57 dBm**
- `bootCounter`: **193** (gün içinde 165 → 193)
- `seqNo`: ~1904–1922 akıyor
- Toplam bugünkü telemetri satırı: 6123 (10:45–12:33 yerel arası)

### Not
- Bu cihaz, pilini şarj ettiğimiz ve şu an USB'ye takılı duran devre. Yeni devre takıldığında ayrı port/cihaz olarak tespit edilecek; test sırası: LED → buzzer → MQ-2 → DHT11.

## 24.12.2026 12:37 — Kutulu yeni devre (Node 2) ilk inceleme

**Cihaz kimliği:** Node 2 (`deviceId = 2`)

- **Seri port:** `/dev/ttyUSB0` — CP2102N (`10c4:ea60`), Arduino IDE `serial-monitor` (PID 82234) portu tutuyor
- **Firmware:** `iot/asset_node2_ble`, `NODE_DEVICE_ID = 2`, schema v3, HMAC `authOk = true`
- **Pil:** `batteryPct = 0` — anahtar kapalı veya pil bağlı değil (USB'den besleniyor)
- **İlk telemetri (12:36:54–12:37:43):**
  - `bootCounter`: **22**, `seqNo`: 8 → 58
  - `tempC`: **20.8–21.0 °C**, `humidityPct`: **%35** → DHT11 çalışıyor
  - `smokeRaw`: **2214 → 518** (~45 sn içinde düştü) → MQ-2 ısınıyor ve temiz havada oturuyor (eşik 1100 altında)
  - `rssi`: −51…−56 dBm
- **LED/buzzer:** D1 üzerinden paralel, active-LOW; alarm eşiği 1100. Test için seri porttan `THRESHOLD:300` (veya alarm tetikleme) gerekiyor; port Arduino serial-monitor tarafından tutulduğu için komut gönderilemedi.
- **İlk not:** Boot anında firmware 2×120 ms LED+buzzer açılış testi yapar (kart 12:36:44'te boot etti).

### Node 2 test sonuçları (12:41–12:44)

| Test | Sonuç | Kanıt / not |
|---|---|---|
| **DHT11** | ✅ Geçti | 21.0–21.4 °C, %35–44 nem (`OK`) |
| **MQ-2** | ✅ Geçti | Isınma sonrası temiz hava `smokeRaw` 2214 → ~190–200 (eşik 1100 altında) |
| **Buzzer** | ✅ Geçti | `THRESHOLD:100` → `Alarm: ACIK` → D1 LOW → sürekli çalıyor |
| **LED** | ✅ Geçti (düzeltme sonrası) | İlk denemede yanmadı; **LED ters takılıymış**, çevrilince yandı |

- LED + buzzer D1'e paralel/active-LOW; birlikte sürülür. Testler seri porttan `THRESHOLD:<N>` komutuyla yapıldı (firmware'e yeni kod yüklenmedi).
- Test sonrası eşik `THRESHOLD:1100`'e döndürüldü → `Alarm: kapali`.
- Not: MQ-2 temiz havada ~200'e kadar düştüğü için alarm testinde eşik 100 seçildi; 300 yetersiz kaldı.
- `batteryPct = 0` (anahtar kapalı veya pil bağlı değil) — pil ölçüm testi henüz yapılmadı.

### 24.12.2026 14:30 — Kutulu Node 2 yayında (final durum)

- Node 2 kutulu ürün olarak tekrar yayında: `deviceId 2`, `bootCounter 32`, `tempC 24.4`, `humidityPct 37`, `smokeRaw 72`, `batteryPct 40`, `authOk true`, RSSI −81 dBm (kutu içinden, zayıf sayılabilir — takip edilmeli). Node 1 aynı anda `/dev/ttyUSB1` üzerinden şarjda (`VBAT 4.27 V`, `deviceId 1`, `bootCounter 195`).
- Pil ölçümü: anahtar aç-kapa testinden sonra stabil (60–73 aralığı; 16 örnek ortalaması + basamaklı eğri). Silikon/sıcak silikon sabitleme için: pil torbalı olduğundan doğrudan sıcak silikon önerilmedi; kutu tabanına küçük noktalar + soğutup bastırma veya çift taraflı bant.
- Kalan opsiyonel test: MQ-2 gaz tepkisi (çakmak gazı, ateşsiz).

### 24.12.2026 15:22 — Node 2 final kabul

- Node 2 `/dev/ttyUSB0` üzerinden PC'ye bağlı, switch OFF (sadece USB): `deviceId 2`, `bootCounter 38`, `seqNo 109`, `tempC 24.5`, `humidityPct 38`, `smokeRaw 30–48`, `batteryPct 0` (switch off → beklenen), `authOk true`, RSSI −53…−60 dBm.
- MQ-2 düşük taban sensörün kendi temiz hava drifti/burn-in; geçmiş loglarda gaz tepkisi 1500–3044'e çıkmış (13:50–14:02). Arıza değil.
- Final alarm testi: `THRESHOLD:20` → `Alarm: ACIK` → `THRESHOLD:1100` → `Alarm: kapali`; LED+buzzer tekrar doğrulandı.
- Backend: Node 2 `online`, `hasActiveAlert false`, `sensorDegraded false`; latest log `24.5 °C / %39 / smokeRaw 48 / batteryPct 0`.
- **Node 2 kutulu ürün TAMAM.**

### 24.12.2026 16:02 — Node 1 final kabul (kutuya giriş öncesi)

- **Kök neden bulundu:** Node 1'de **MQ-2 VCC/GND ters bağlanmış**. Bu, kart BLE başlarken 5V/3.3V rayını çökertip sürekli **BROWNOUT** reset döngüsüne sokuyordu (`Reset nedeni: 9`, VBAT ~0.32 V, boot 253→288). VCC/GND düzeltilince sorun bitti.
- **Süreklilik / reset:** Düzeltme sonrası 110+ paket kesintisiz, `bootCounter` sabit **288**, `seqNo 1→110`, BROWNOUT yok.
- **Seri telemetri:** `deviceId 1`, `tempC 25.0 °C`, `humidityPct 35–37`, `smokeRaw` temiz havada 752→**184** (stabil ~184–188), `VBAT 4.15 V`, `A1 2.08 V`, `batteryPct ~93–100` (şarjda).
- **Alarm testi:** `THRESHOLD:20` → `THRESHOLD_ACK:20` → `Alarm: ACIK` (LED+buzzer boot testi çalışıyor) → `THRESHOLD:1200` → `Alarm: kapali`. Eşik 1200'e geri alındı.
- **BLE / kimlik:** `authOk true`, RSSI −52…−57 dBm, bridge `/dev/ttyACM0` üzerinden Node 1 paketleri forwarded.
- **Backend:** Node 1 `online`, `hasActiveAlert false`, `sensorDegraded false`, `lastBootCounter 288`, son log 25 °C / %36 / smokeRaw 212; `activeAlerts: 0`.
- **Not:** Kutuyu kapatmadan önce LED+buzzer'ın fiziksel olarak yandığı/çaldığı gözle/kulakla teyit edilmeli (alarm yolu seri çıktıda doğrulandı). USB çekilince pilde de BLE'nin devam ettiği (deviceId 1 online) ayrıca izlenmeli. MQ-2 ters bağlantıdan sonra kalibrasyon/gaz tepkisi gerekirse çakmak gazıyla kısa test edilebilir.

### 24.12.2026 16:54 — Node 1 kutuda USB-only son kontrol

- Node 1 kutuda, `deviceId 1`, USB ile bağlı, anahtar OFF (`batteryPct 0` beklenen).
- `bootCounter 317` sabit, 29+ paket kesintisiz, reset yok; `authOk true`, RSSI −51…−60 dBm.
- DHT11: 24.9 °C / %39; MQ-2 temiz hava `smokeRaw` 466→380 (düşüşte, eşik 1200 altında).
- Backend: Node 1 `online`, `hasActiveAlert false`, `sensorDegraded false`, `activeAlerts 0`.
- Alarm yolu daha önce aynı donanım/firmware ile doğrulandı (16:01 `THRESHOLD:20` → `Alarm: ACIK` → `1200` → `kapali`); 16:53 boot'ta LED+buzzer boot testi çalıştı. Arduino `serial-monitor` `/dev/ttyUSB1`'i kilitlediği için bu turda komutla tekrar tetiklenemedi.
- **Pil uyarısı:** Pil bitik (~3.2–3.3 V, `batteryPct 7–13` pildeyken). USB+anahtar ON ile 4–5 saat şarj edilmeli; pil moduna geçmeden önce doldurulmalı. USB-only besleme sınırda, anahtar ON (pil takılı) bırakmak daha güvenli.
- **16:58 — Alarm testi tekrar (kutuda, USB):** `THRESHOLD:20` → `THRESHOLD_ACK:20` → `Alarm: ACIK` (seq 263–267) → `THRESHOLD:1200` → `THRESHOLD_ACK:1200` → `Alarm: kapali` (seq 268–269); `bootCounter 317` sabit, reset yok; backend `activeAlerts 0`, `gas_warning` kaydı `resolved:true`. **Node 1 final kabul PASS; proje tamam.**
