# Li-Po Pil Sistemi — Bağlantı ve Ölçüm Kılavuzu

> **Karar (17.12.2026):** Node ve hub güç sistemi **Li-Po**'dur. **4×AA / 1N4007 / alkalin pil YOKTUR.**
> Kullanılan gerçek sistem aşağıdaki üç üründen oluşur.

## 1. Satın alınan sistem

| Bileşen | Model | Adet | Link |
|---|---|---|---|
| Li-Po pil | **Micron 103450 3.7 V 2000 mAh** Li-Polymer | **3** | https://www.trendyol.com/micron/103450-3-7v-2000mah-li-polymer-li-po-sarj-edilebilir-pil-lityum-polimer-batarya-p-1165210138 |
| Konnektör | **JST-PH 2.0 2 pin kablolu dişi konnektör** | **4** | https://www.motorobit.com/jst-ph-20-2-pin-kablolu-disi-konnektor |
| Anahtar | **KCD1-B1 on/off anahtar** | **4** | https://www.motorobit.com/kcd1-b1-onoff-anahtar |

3 pil (2 node + 1 hub), 4 JST-PH ve 4 KCD1-B1 (1'er yedek) olarak alındı.

> **6 V / 4×AA / alkalin pil / 1N4007 kullanılmaz.** 6 V hiçbir Deneyap pinine doğrudan bağlanmaz.
> Geçerli güç girişleri yalnızca **USB-C** ve **Li-Po konnektörü (3.3–5.5 V)**'dir.
> 5V ve 3V3 pinleri **çıkıştır**; güç vermek için kullanılmaz.

## 2. Bağlantı

```
  Micron 103450 Li-Po          KCD1-B1 anahtar           Deneyap Kart 1A v2
  ┌────────────────┐          ┌──────────────┐          ┌────────────────────┐
  │ kırmızı (+) ───┼─────────►│  giriş  çıkış├─────────►│ JST-PH Pin 1 VBAT+ │
  │ siyah (−) ─────┼───────────────────────────────────►│ JST-PH Pin 2 GND−  │
  └────────────────┘          └──────────────┘          │  (MCP73831 şarj)   │
                                                         └────────────────────┘
```

1. Pil kabloları (kırmızı/siyah) **tek tek** kesilip JST-PH 2.0 dişi pigtail'e lehimlenir; ek noktaları makaronla kapatılır.
2. **Kırmızı (+)** → **KCD1-B1 anahtarın** bir ayağı; anahtarın diğer ayağı → **JST-PH Pin 1 (VBAT)**.
3. **Siyah (−)** → **JST-PH Pin 2 (GND)**. Anahtar iki pili/ucu değil, yalnızca (+) hattını keser.
4. Anahtar **kapalı (ON)** + USB-C takılı: kart çalışır ve **MCP73831** pili şarj eder. Anahtar **açık (OFF)**: pil tamamen ayrıdır; USB-C kartı yine besler ama pil şarj olmaz.

### Polarite kontrolü (ilk takıştan önce zorunlu)

- Multimetre süreklilik: Li-Po soketinin hangi pini kartın GND'sine (USB-C gövdesi) bağlı → o pin **−**.
- Pil fişinde DC voltaj: kırmızı prob **+** pini gösteriyorsa doğru.
- JST-PH Pin 1 = VBAT (+), Pin 2 = GND (−). Ters polarite MCP73831'i ve kartı bozabilir.
- **JST-PH 2.0 dışındaki konnektörleri kullanmayın** (X5C/Molex 51005 aynı değildir, ters takılabilir).

### Notlar

> **Kritik (20–21.12.2026 teşhisi):** R5 (100 kΩ) üst bacağı **mutlaka anahtar sonrası VBAT / pil (+) / JST-PH Pin 1** noktasına bağlı olmalı. Eski kablolamada R5 anahtarın pil tarafına bağlı kalmış; yeni direkt konnektörlü pil takılınca bu nokta boşta kaldı ve `A1 ≈ 0.14 V → VBAT ≈ 284 mV → batteryPct = 0` okundu. Ayrıca pil reset döngüsünün (BROWNOUT) nedeni yazılım değil, eski lehim/krimp/JST/anahtar/breadboard hattındaki temas direncidir; sağlam konnektörlü pilde kart stabil çalıştı. Ayrıntı: [`KALAN_ISLER.md`](KALAN_ISLER.md).

- TP4056 ayrı şarj modülü **gerekmez**; şarj kart üzerindeki **MCP73831** ile USB-C'den yapılır.
- Pil 50 × 34 × 10 mm; 2000 mAh, MQ-2 + ESP32-S3 + DHT11'in ~0,3–0,4 A ortalamasıyla tahminen **3,5–4,5 saat** dayanır.
- Pil düşükken (≈3.3 V) AP3428 buck girişi düştüğü için 3V3 rayı da düşer; erken uyarı eşiği ~3.4–3.5 V.

## 3. Pil yüzdesi — Seçenek A (gerilim bölücü + ADC)

Firmware'de uygulanan yöntem (her iki node sketch'i):

| Öğe | Değer |
|---|---|
| Bölücü | **VBAT (anahtardan sonra) → 100 kΩ → A1 (GPIO5, ADC1_CH4) → 100 kΩ → GND** |
| Filtre | **100 nF** A1 ile GND arası |
| Oran | 1:2 → 4.2 V pil = **2.1 V** ADC (3.3 V güvenli) |
| ADC | ESP32-S3 ADC1_CH4, 11 dB zayıflatma |
| Yazılım | 16 örnek ortalaması, `analogReadMilliVolts()` × 2, 1S Li-Po eğrisi (4.20 V=%100 … 3.30 V=%0) |

- **Şarj sırasında ölçmeyin:** USB-C takılıyken terminal gerilimi ~4.2 V'a yükselir, yüzde yanlış yüksek çıkar. Ölçüm pil deşarjdayken anlamlıdır.
- **Anahtar kapalıyken** (USB-C yalnızca kartı beslerken) A1 ≈ 0 V → %0 okunur.
- Kalibrasyon: Multimetreyle VBAT'ta (pil + / anahtar sonrası) ölçülen gerilimi firmware okumasıyla karşılaştırın; gerekirse katsayıyı ayarlayın.

## 4. İlgili dosyalar

- [`CIRCUIT_DESIGN.md`](CIRCUIT_DESIGN.md) — devre blokları, netler, hesaplar
- [`WIRING_GUIDE.md`](WIRING_GUIDE.md) — breadboard bağlantıları
- [`PRE_POWER_CHECKLIST.md`](PRE_POWER_CHECKLIST.md) — güç öncesi kontrol listesi
- [`HARDWARE_INVENTORY.md`](HARDWARE_INVENTORY.md) — malzeme listesi
- [`PIN_HARITASI.md`](PIN_HARITASI.md) — pin haritası
- `3d_files/node-v3-sade/README.md` ve `3d_files/node-v3-deneysel/README.md` — kutu içi pil/anahtar yerleşimi
