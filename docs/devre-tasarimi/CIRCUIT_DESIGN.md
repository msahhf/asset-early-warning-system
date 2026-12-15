# CIRCUIT DESIGN — ASSET 2.1 Sensör Düğümü

**Şema (düzenlenebilir KiCad):** [`sema/asset-node-schematic.kicad_sch`](sema/asset-node-schematic.kicad_sch)
**PDF:** [`sema/asset-node-schematic.pdf`](sema/asset-node-schematic.pdf) · **PNG:** [`sema/asset-node-schematic.png`](sema/asset-node-schematic.png)

---

## 1. Blok yapısı

```
   ┌──────────┐  0–5 V   ┌───────────┐  0–3.3 V  ┌─────────────────┐
   │  MQ-2    │─ AOUT ──▶│ 10k:10k   │──────────▶│  A0  (GPIO4)    │
   │  modülü  │          │  bölücü   │           │                 │
   │  (5 V)   │          └───────────┘           │  Deneyap Kart   │
   └──────────┘                                  │  1A v2          │
                                                │  (ESP32-S3)     │
   ┌──────────┐   DATA   ┌───────────┐          │                 │
   │  DHT11   │─────────▶│ 10k pull- │─────────▶│  D4  (GPIO42)   │
   │  (3.3 V) │          │   up      │           │                 │
   └──────────┘          └───────────┘           │                 │
                                                │  D1  (GPIO2)    │
   ┌────────────────────────────────────┐       │  active-LOW     │
   │ +3V3 ─ 330 Ω ─ LED ─┐              │◀──────┤                 │
   │ +3V3 ─ buzzer(+) ───┴─ buzzer(−) ──┼───────┤                 │
   └────────────────────────────────────┘       └─────────────────┘
                                                        │
                                             5 V / 3.3 V / GND
                                             (kartın regülatörleri)
```

Tek yönlü, geri beslemesiz bir ölçüm düğümü. Aktüatör yok; sadece LED + buzzer.

---

### 1.1 Güç kaynağı — 4×AA (6 V) + 1N4007 → USB-C

> Ayrıntılı kılavuz: [`GUC_KAYNAGI_4AA.md`](GUC_KAYNAGI_4AA.md) · şema: [`guc-4aa-semasi.png`](guc-4aa-semasi.png)

```
4×AA (6.0 V) ──► 1N4007 (≈0.8 V düşüm, ters polarite koruması) ──► USB-C VBUS
4×AA GND     ──────────────────────────────────────────────────────► USB-C GND
```

- **Kartın 5V ve 3V3 pinleri çıkıştır**; 6 V oraya verilmez (5V pini boost çıkışı, 3V3 pini buck çıkışı).
- **Li-Po konnektörü kullanılmaz:** AP3428 buck girişi en fazla 5.5 V ve MCP73831 şarj entegresi alkalin pilleri şarj etmeye çalışır.
- Tek geçerli giriş **USB-C** (giriş aralığı 3.3–5.5 V). Yükte hedef: **4.8–5.3 V**.
- USB'den beslerken piller sökülür.

## 2. Net listesi

| Net | Nereden | Nereye | Not |
|-----|---------|--------|-----|
| `+5V` | Deneyap 5V pini | MQ-2 VCC | Kartın boost çıkışı (5 V / 0.5 A) |
| `GND` | Deneyap GND | Tüm GND noktaları | Ortak |
| `+3V3` | Deneyap 3.3V pini | DHT11 VCC, R4, R3, buzzer(+) | Kartın buck çıkışı (3.3 V / 1 A) |
| `MQ_AOUT` | MQ-2 AOUT | R1 ucu | 0–5 V aralığında olabilir |
| `ADC_MID` | R1/R2 orta noktası | Deneyap A0, (C1) | 0–~3.1 V |
| `DHT_DATA` | DHT11 DATA + R4 | Deneyap D4 | 3.3 V lojik, pull-up'lı |
| `ALARM` | LED katodu + buzzer(−) | Deneyap D1 | LOW = alarm |
| `VBAT_4AA` | 4×AA (+) kırmızı uç | 1N4007 anot | 6.0 V (taze 6.4 V) |
| `VUSB_EXT` | 1N4007 katot | USB-C VBUS (kablo kırmızı) | ≈5.2 V, kart girişi |
| `GND` | 4×AA (−) siyah uç | USB-C GND (kablo siyah) | Ortak toprak |

---

## 3. Tasarım hesapları

### 3.1 Gerilim bölücü (R1 = R2 = 10 kΩ)

MQ-2 AOUT, modülün kendi `Rs/R_L` bölücüsünden gelir ve çıkış empedansı **`Rs‖R_L` ≈ 1.7–6.7 kΩ**'dur. Bu yüzden ideal 0.5 oranı **yüklenir**:

```
oran = R2 / (R1 + R2 + Rs‖RL) = 10k / (20k + Rs‖RL)

Rs‖RL = 1.7 kΩ → 10 / 21.7 = 0.461
Rs‖RL = 6.7 kΩ → 10 / 26.7 = 0.375
```

Firmware `smokeRaw` değerini sabit **×2** ile çarpar:

```
telafi edilen = 2 × 0.375 … 2 × 0.461 = 0.75 … 0.92
```

**Sonuç:** `smokeRaw` gerçek AOUT değerinin **%75–92'si** kadar okunur; hata gaz seviyesine göre değişir (doğrusal değil). Bu bir kalibrasyon kaymasıdır, ölçümü imkânsız kılmaz — eşik değeri ampirik olarak ayarlanmalıdır (bkz. §5).

**A0 kaynak empedansı:** `R2 ‖ (R1 + Rs‖RL)` ≈ **5.4–6.2 kΩ**. ESP32-S3 ADC'si için sınırda kabul edilebilir; **100 nF (C1)** örnekleme sırasında oluşan yük etkisini dengeler. **C1 bu yüzden opsiyonel değil, önerilir.**

### 3.2 LED akımı

```
I = (V_3V3 − V_f) / R3 = (3.3 − 2.0) / 330 ≈ 3.9 mA
```
220 Ω ile 5.9 mA olur; 330 Ω, D1'in toplam çekme akımını düşük tutmak için seçildi.

### 3.3 D1 (GPIO2) akım bütçesi

| Yük | Akım |
|-----|------|
| LED (330 Ω) | 3.9 mA |
| Aktif buzzer (tipik) | 10–15 mA |
| **Toplam** | **14–19 mA** |

ESP32-S3 pininin **varsayılan sürüş gücü 20 mA**, mutlak **I_OL = 28 mA**. Arduino `pinMode()` sürüş gücünü artırmaz. Bu yüzden buzzer seçimi kritiktir: **ölçün**, > 15 mA ise NPN (2N2222/BC547) + 1 kΩ ile sürün.

> Not: "40 mA/pin" yalnızca **kaynak** (I_OH) değeridir; bu devrede pin **emiyor** (sink), geçerli sınır 28 mA ve pratikte 20 mA'dır.

### 3.4 Güç bütçesi

| Ray | Nominal | En kötü |
|-----|---------|---------|
| +5 V (MQ-2 ısıtıcı) | 161 mA | 161 mA |
| +3.3 V (kart + DHT + LED + buzzer) | ~33 mA | ~190 mA |
| **USB girişi (toplam)** | **~226 mA** | **~472 mA** |

500 mA'lik bir USB portunda en kötü durum **%94** doluluk → çok dar. Uzun süreli kullanımda **harici 5 V adaptör (≥1 A)** önerilir.
Batarya ile: 18650 2000 mAh → ısıtıcı tek başına ~7.8 saat, tüm sistem ~5.5 saat. **Pil ile saha kullanımı pratik değil.**

### 3.5 ADC ölçek

Varsayılan 11 dB zayıflatma ile okunabilir aralık **0 … ~3.1 V** (4095 @ ~3.1 V). MQ-2 AOUT 3.1 V'un üzerine çıktığında (yoğun gaz) okuma **doyar** ve artık ayırt edilemez — 3.1–5 V bandı ölçülemez. Bölücü oranı 0.5 olduğu için AOUT 6.2 V'a kadar temsil edilebilir; pratik sınır AOUT ≈ 6.2 V → sorun yok.

---

## 4. Tasarım kararları ve gerekçeleri

| Karar | Gerekçe |
|-------|---------|
| **10k:10k bölücü** | MQ-2 AOUT 5 V'a kadar çıkabilir; ESP32-S3 GPIO mutlak maksimumu 3.6 V. Bölücü zorunlu. |
| **Bölücü A0'a (ADC1_CH3)** | ADC1, Wi-Fi açıkken de kararlı; ADC2 çakışır. |
| **DHT11 3.3 V'ta** | DATA hattı 3.3 V lojik kalır; 5 V besleme GPIO'yu zorlar. |
| **10 kΩ pull-up (R4)** | Datasheet 4.7–10 kΩ. 5.1 kΩ daha iyi olur (BOM notu). |
| **IRF5210 yok** | V_GS(th) = −2.0…−4.0 V; 3.3 V gate ile tam iletime geçmiyordu. Aktif-LOW doğrudan sürüş yeterli. |
| **Aktif buzzer** | Firmware sadece pini LOW yapıyor; osilatörsüz (pasif) buzzer ses çıkarmaz. |
| **330 Ω LED direnci** | 4 mA'da yeterince parlak, D1 yükü düşük. |
| **Batarya ölçümü yok** | Firmware `readBatteryPct()` sabit 95 döndürüyor; donanım gereksiz. |
| **C1 100 nF** | A0 kaynak empedansı ~6 kΩ; örnekleme hatasını azaltır. Ölçümler bu kapasitörle alınmış. |

---

## 5. Kalibrasyon (kurulumdan sonra yapılmalı)

1. **Temiz hava, 30+ dakika ısınma** sonrası `smokeRaw` değerini not edin → `baseline`.
2. Çakmak gazı püskürtün, tepe değeri not edin → `peak`.
3. Eşik: `threshold ≈ baseline + 0.35 × (peak − baseline)` (başlangıç değeri).
4. USB seri üzerinden gönderin: `THRESHOLD:<değer>` → yanıt `THRESHOLD_ACK:<değer>`.
5. Backend `ThresholdConfig.smokeThreshold` değerini de aynı sayıya çekin (varsayılan **1500**).

> **Mevcut çelişki:** Backend varsayılanı **1500**; sahadaki notlar baseline ~2000–2300 olduğunu ve eşiğin **3000** civarında tutulduğunu söylüyor. Bu, bölücü/×2 telafisinin modül tipine göre değişmesinden kaynaklanıyor olabilir. **Kendi donanımınızda ölçmeden bir sayıyı doğru kabul etmeyin.**