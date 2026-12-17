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

### 1.1 Güç kaynağı — 1S Li-Po + KCD1-B1 + MCP73831

> Ayrıntılı kılavuz: [`GUC_KAYNAGI_LIPO.md`](GUC_KAYNAGI_LIPO.md) · şema: [`guc-lipo-semasi.png`](guc-lipo-semasi.png)

```
Micron 103450 3.7 V 2000 mAh Li-Po
  kırmızı (+) ──► KCD1-B1 ON/OFF ──► JST-PH Pin 1 (VBAT)
  siyah (−)   ─────────────────────► JST-PH Pin 2 (GND)
USB-C ──► MCP73831 (kart üzeri Li-Po şarj)
```

- **4×AA / 1N4007 / alkalin pil kullanılmaz.** Kartın 5V ve 3V3 pinleri **çıkıştır**; güç vermek için kullanılmaz.
- Tek geçerli girişler: **USB-C** ve **Li-Po konnektörü (3.3–5.5 V)**. 6 V hiçbir pine doğrudan bağlanmaz.
- Anahtar **ON** + USB-C: kart çalışır, MCP73831 pili şarj eder. Anahtar **OFF**: pil tamamen ayrılır; USB-C kartı yine besler, pil şarj olmaz.
- Pil: 3× Micron 103450 2000 mAh, 4× JST-PH 2.0, 4× KCD1-B1 (2 node + hub + 1 yedek).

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
| `VBAT_PACK` | Li-Po (+) kırmızı uç | KCD1-B1 giriş | 3.0–4.2 V |
| `VBAT_SW` | KCD1-B1 çıkış | JST-PH Pin 1 (VBAT) | Anahtar ON'da pil gerilimi |
| `GND` | Li-Po (−) siyah uç | JST-PH Pin 2 (GND) | Ortak toprak |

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
Batarya ile: **Micron 103450 2000 mAh** → MQ-2 + ESP32-S3 + DHT11'in ~0,3–0,4 A ortalamasıyla tahminen **3,5–4,5 saat**. MQ-2 ısıtıcısı sürekli çalıştığı için saha süresi sınırlıdır; demo için yeterlidir.

### 3.5 ADC ölçek

Varsayılan 11 dB zayıflatma ile okunabilir aralık **0 … ~3.1 V** (4095 @ ~3.1 V). MQ-2 AOUT 3.1 V'un üzerine çıktığında (yoğun gaz) okuma **doyar** ve artık ayırt edilemez — 3.1–5 V bandı ölçülemez. Bölücü oranı 0.5 olduğu için AOUT 6.2 V'a kadar temsil edilebilir; pratik sınır AOUT ≈ 6.2 V → sorun yok.

### 3.6 Pil gerilim bölücüsü (Seçenek A — uygulandı)

```
VBAT (anahtardan sonra) ── 100 kΩ ──┬── A1 (GPIO5, ADC1_CH4)
                                    ├── 100 kΩ ── GND
                                    └── 100 nF ── GND
```

- `V_A1 = VBAT × 100k / (100k + 100k) = VBAT / 2` → 4.2 V pil = **2.1 V** (3.3 V ADC için güvenli).
- Bölücü akımı: 4.2 V / 200 kΩ ≈ **21 µA** (pili anlamlı boşaltmaz).
- Firmware 16 örnek ortalar, `analogReadMilliVolts()` × 2 ve 1S Li-Po eğrisiyle yüzdeye çevirir.
- **Ölçüm deşarjdayken** yapılır; USB-C şarjı terminal gerilimini ~4.2 V'a çıkarır. Anahtar OFF / yalnız USB'de A1 ≈ 0 V → %0.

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
| **Batarya ölçümü (Seçenek A)** | `readBatteryPct()` A1'deki 100k/100k bölücüyü okur; 4.2 V → 2.1 V, ADC1 Wi-Fi ile çakışmaz. |
| **C1 100 nF** | A0 kaynak empedansı ~6 kΩ; örnekleme hatasını azaltır. Ölçümler bu kapasitörle alınmış. |

---

## 5. Kalibrasyon (kurulumdan sonra yapılmalı)

1. **Temiz hava, 30+ dakika ısınma** sonrası `smokeRaw` değerini not edin → `baseline`.
2. Çakmak gazı püskürtün, tepe değeri not edin → `peak`.
3. Eşik: `threshold ≈ baseline + 0.35 × (peak − baseline)` (başlangıç değeri).
4. USB seri üzerinden gönderin: `THRESHOLD:<değer>` → yanıt `THRESHOLD_ACK:<değer>`.
5. Backend `ThresholdConfig.smokeThreshold` değerini de aynı sayıya çekin (varsayılan **1500**).

> **Mevcut çelişki:** Backend varsayılanı **1500**; sahadaki notlar baseline ~2000–2300 olduğunu ve eşiğin **3000** civarında tutulduğunu söylüyor. Bu, bölücü/×2 telafisinin modül tipine göre değişmesinden kaynaklanıyor olabilir. **Kendi donanımınızda ölçmeden bir sayıyı doğru kabul etmeyin.**