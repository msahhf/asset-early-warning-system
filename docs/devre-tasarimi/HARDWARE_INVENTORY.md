# HARDWARE INVENTORY — Bileşen Listesi ve Envanter
## ASSET 2.1 sensör düğümü (node #1 / #2)
> Tek düğüm (node #1 veya #2) için malzeme listesi. Hub için Deneyap Kart 1A v2 + USB kablo gerekir.
> **Güç sistemi (17.12.2026 satın alındı):** 3× Micron 103450 3.7 V 2000 mAh Li-Po · 4× JST-PH 2.0 2-pin dişi konnektör · 4× KCD1-B1 on/off anahtar. **4×AA / 1N4007 / alkalin pil yoktur.**

| # | Bileşen | Değer / Model | Adet | Not |
|---|---------|---------------|------|-----|
| 1 | Deneyap Kart 1A v2 | ESP32-S3, 4 MB flash | 1 | `pins_arduino.h` → esp32s3 |
| 2 | MQ-2 gaz sensör modülü | 4 pinli (VCC/AOUT/GND/D0), analog çıkışlı | 1 | **Modül** (direnç + karşılaştırıcı onboard). Isıtıcı 5 V. |
| 3 | DHT11 sıcaklık/nem sensörü | 4 pinli (VCC/DATA/NC/GND) veya 3 pinli modül | 1 | 3.3 V beslenir |
| 4 | Direnç | 10 kΩ, 1/4 W, %1 | 3 | R1, R2 (bölücü) + R4 (DHT pull-up) |
| 5 | Direnç | 330 Ω, 1/4 W | 1 | R3 — LED sınırlama |
| 6 | Kapasitör | 100 nF seramik | 2 | C1 — A0 girişine; C2 — A1 pil bölücü girişine (GND'ye) |
| 7 | LED | Kırmızı, 5 mm, 2 V / 20 mA | 1 | Uzun bacak = anot (+) |
| 8 | Aktif buzzer | 3.3 V aktif, ≤ 15 mA | 1 | Kendi osilatörlü (pasif buzzer olmaz) |
| 9 | Breadboard | 830 delik | 1 | |
| 10 | Jumper kablo | Erkek-erkek | ~25 | Farklı renklerde kullanın |
| 11 | USB kablo | USB-A → USB-C (veri) | 1 | A→C önerilir (aşağıdaki nota bakın) |
| 12 | WAGO 221-415 klemens | 5 iletkenli, 0.14–4 mm² | 6 | Güç dağıtımı (5 V / 3.3 V / GND) — hesap aşağıda |
| 13 | Li-Po pil | **Micron 103450 3.7 V 2000 mAh** | 3 (sistem) | 50×34×10 mm; JST-PH 2.0 dişi pigtail lehimlenir |
| 14 | JST-PH 2.0 konnektör | 2 pin, kablolu dişi | 4 (sistem) | Pin 1 VBAT (+), Pin 2 GND (−) |
| 15 | KCD1-B1 anahtar | SPST rocker, ON/OFF | 4 (sistem) | Pil (+) hattına seri; 19,2×13 mm panel kesimi |
| 16 | Direnç | **100 kΩ, 1/4 W, %1** | 2 | Pil bölücüsü (VBAT → A1 → GND) |

### WAGO 221-415 sayısı

| Hat | Klemense girecek iletken | Gerekli |
|-----|--------------------------|---------|
| +5 V | Deneyap 5V, MQ-2 VCC | 1 (3 delik boş) |
| +3.3 V | Deneyap 3.3V, DHT11 VCC, R4, R3, buzzer (+) = **tam 5** | 2 (biri yedek/3+2 bölme) |
| GND | Deneyap GND, MQ-2 GND, DHT11 GND, R2 alt bacak, (2. GND pini) | 2 (6 iletkene çıkabilir) |
| **Toplam** | | **6 adet alın** (en az 4) |

- 5 V ile 3.3 V **asla aynı klemense girmez**.
- 3.3 V hattı tam 5 iletkenle dolar; bir tel sökülünce dağılmaması için 2 klemense bölün.
- 3'lü (221-413) alırsanız: 1 + 2 + 2 = 5 adet yeter, kablo kalabalığı artar.

## Zorunlu olmayan / opsiyonel

| Bileşen | Ne zaman gerekli |
|---------|------------------|
| NPN transistör (2N2222 / BC547) + 1 kΩ baz direnci | Buzzer akımı **> 15 mA** ölçülürse (D1 toplamının 20 mA'yı aşmaması için) |
| 5.1 kΩ / 4.7 kΩ direnç | R4 yerine — DHT11 datasheet pull-up aralığı 4.7–10 kΩ, 5.1 kΩ ideal |
| Harici 5 V adaptör (≥ 1 A, USB) | Sistem USB 500 mA portundan beslenemiyorsa (en kötü durum 472 mA) |
| 100 µF elektrolitik | 5 V rayına, MQ-2 ısıtıcısının açılış dalgalanmasını yumuşatmak için |

## Kaldırılan bileşen

| Bileşen | Durum |
|---------|-------|
| IRF5210 P-MOSFET + 10 kΩ gate pull-up | **Kaldırıldı.** V_GS(th) = −2.0…−4.0 V; 3.3 V gate ile tam iletime geçmiyor. Firmware'de ve V2 pinout'ta yok. `PROJECT_HANDOVER.md` ve `3d_files/.../asset_node_enclosure_v2.scad` hâlâ eski referans içeriyor. |
| Pil bölücüsü (batarya ölçümü) | **Artık gerekli (Seçenek A):** 2×100 kΩ + 100 nF, VBAT → A1 (GPIO5) → GND. Firmware `readBatteryPct()` bu girişi okur. |

## Ek pil envanteri (24.12.2026)

Atölyede ölçülen ek piller ve notlar: [`PIL_ENVANTERI.md`](PIL_ENVANTERI.md).

- Micron 103450 2000 mAh (`a512`) — 3.87 V (boşta), yedek
- Orijinal Micron 103450 2000 mAh — yükte 2.7–2.9 V, derin deşarj, reset; şarjda
- RC 180 mAh 5C — 3.87 V (kart üstünde şarj etme)
- Power Extra PX 103450 1800 mAh — 3.46 V (şarj edilmeli)

## Ölçülmesi gerekenler (satın alma sonrası, lehim/breadboard öncesi)

- [ ] MQ-2 modülünün **onboard yük direnci R_L** (multimetre; AOUT–GND arası, modül sıcakken). Bölücü hesabı buna bağlı.
- [ ] Buzzer'ın **çalışma akımı** (3.3 V'ta seri multimetre ile).
- [ ] Kart üst yüzü fotoğrafı → gerçekten 1A v2 mi? (`esptool chip_id` ile de ESP32-S3 doğrulanabilir)
- [ ] Pil polaritesi ve JST-PH Pin 1/2 yönü (multimetre; kart bağlı değilken).
- [ ] Pil bölücü dirençleri 100 kΩ ve A1-GND 100 nF lehimli mi?