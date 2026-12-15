# 4×AA (6 V) Güç Kaynağı — Bağlantı Kılavuzu

> **Karar:** Node'lar artık 1S Li-Po yerine **4×AA (1.5 V) pil yuvası** ile besleniyor.
> 6 V **hiçbir pine doğrudan bağlanmaz**; tek geçerli giriş **USB-C**'dir ve araya
> **1N4007** seri diyot girer.

**Şema:** [`guc-4aa-semasi.svg`](guc-4aa-semasi.svg) · [`guc-4aa-semasi.png`](guc-4aa-semasi.png)

---

## 1. Neden doğrudan bağlanmıyor?

Deneyap Kart 1A v2'nin güç pinleri **çıkıştır**, giriş değil
(kaynak: [resmî pin tanımları](https://docs.deneyapkart.org/tr/Cards/Deneyap-Kart-1A-v2/Pin-Definitions-dy1Av2.md)).

| Pin | Ne işe yarar | 6 V verilirse |
|---|---|---|
| **5V** | DC-DC **boost çıkışı** (5 V / 0.5 A), D3 Schottky üzerinden | Kart **açılmaz** (D3 ters yönlü, akım geçmez); MQ-2 ısıtıcısı 6 V alır |
| **3V3** | DC-DC **buck çıkışı** (3.3 V / 1 A) | 6 V doğrudan 3.3 V rayına girer → **ESP32-S3 anında hasar** |
| **VBAT** | Li-Po gerilimini **çıkış** olarak verir | — |
| **Li-Po konnektörü** | 1S Li-Po girişi + MCP73831 şarj | Buck girişi (max 5.5 V) aşılır; şarj entegresi **alkalin pilleri şarj etmeye** çalışır |

Kartın **giriş gerilimi 3.3–5.5 V** ve giriş yolları yalnızca **USB-C** ile **Li-Po konnektörü**.
4×AA taze hâlde 6.4 V olduğu için ikisi de doğrudan kullanılamaz.

> Bu yüzden jumper uçlarını 5V/GND veya 3V3/GND pinlerine **takmayın**.

---

## 2. Doğru bağlantı

### Malzeme
- 4×AA pil yuvası (kırmızı = +, siyah = −)
- **1N4007** diyot (ters polarite koruması + ~0.8 V düşüm)
- USB-A → USB-C kablo (şarj kablosu yeterli; C→C kablo kullanılmaz)
- Lehim, makaron/bant, multimetre

### Adım adım

```
 4×AA yuvası           1N4007                USB-A→C kablo          Kart
 ┌──────────┐      ┌──────────────┐        ┌──────────────┐     ┌────────┐
 │  + kırmızı├─────►│ anot  katot  ├───────►│ kırmızı VBUS ├────►│ USB-C  │
 │  − siyah  ├─────────────────────────────►│ siyah   GND  ├────►│  port  │
 └──────────┘      └──────────────┘        └──────────────┘     └────────┘
```

1. USB-A → USB-C kabloyu ortadan kes; içinden **kırmızı (VBUS)** ve **siyah (GND)** damarları çıkar.
2. Pil yuvasının **+ (kırmızı)** ucunu **1N4007'nin anoduna** (bantsız/çizgisiz uç) lehimle.
3. Diyotun **katodunu** (gövdede çizgi olan uç) kablonun **kırmızı** damarına lehimle.
4. Pil yuvasının **− (siyah)** ucunu kablonun **siyah** damarına lehimle.
5. Ek yerlerini makaronla kapat; **kırmızı ile siyahın birbirine değmediğini** gör.
6. USB-C ucunu karta tak.

> Diyot ters bağlanırsa devre **açılmaz** (zarar vermez) — bu aynı zamanda ters polarite korumasıdır.

### Alternatifler (aynı sonuç)

| Yöntem | Artı | Eksi |
|---|---|---|
| 4×AA → 1N4007 → USB-C | Ek parça yok, ters polarite korumalı | ~0.8 V kayıp, taze pilde 5.6 V sınırda |
| 4×AA → **5 V buck modül** → USB-C | Tam 5.0 V, pil ömrü daha iyi | Modül gerekir |
| **3×AA** (bir gözü tel/dummy) → USB-C | 4.5 V, her zaman aralık içinde | %25 kapasite kaybı, koruma yok |
| **USB power bank** → USB-C | En güvenli, lehim yok | Sunum için ek parça |

---

## 3. Bağlamadan önce ölçüm (zorunlu)

Multimetre DC voltaj, kart **bağlı değilken**, diyot çıkışında:

| Ölçüm | Beklenen | Yorum |
|---|---|---|
| Diyot çıkışı (yüksüz) | **5.4 – 5.6 V** | Taze pil; kart takılınca ~5.2 V'a iner |
| Yükte (kart açık) | **4.8 – 5.3 V** | Normal çalışma |
| 4.4 V altı | — | Piller bitiyor; 3V3 rayı düşer, brown-out riski |
| 5.5 V üzeri | — | 2. diyodu seri ekle veya pilleri birkaç dakika yükte beklet |

Ek kontroller:
- [ ] Polarite: kırmızı → VBUS, siyah → GND (ters çevirme).
- [ ] Kart açıkken 3V3 pini: **3.25 – 3.35 V**.
- [ ] Kart açıkken 5V pini: **4.85 – 5.15 V** (MQ-2 ısıtıcısı için kritik).
- [ ] USB'den beslerken **pilleri sök** (iki kaynak çakışmasın).

---

## 4. Pil ömrü (hesap, ölçülmedi)

| Yük | Güç | 5.2 V girişte akım |
|---|---|---|
| MQ-2 ısıtıcısı (sürekli) | 0.81 W | ~180 mA |
| ESP32-S3 + BLE ort. | ~0.33 W | ~75 mA |
| **Toplam (regülatör kayıplarıyla)** | ~1.3 W | **~250–300 mA** |

Alkalin AA (~1800 mAh @ 250 mA) → **yaklaşık 6–7 saat**. BLE tepe anlarında 350–400 mA'ya çıkar.
Sunum için fazlasıyla yeterli; saha için MQ-2'nin sürekli ısıtıcısı hâlâ en büyük tüketici.

---

## 5. Bilinen sınırlar

1. **`batteryPct` sahte:** firmware `readBatteryPct()` sabit **95** döner. AA paketi ölçülmüyor,
   panelde görünen yüzde gerçek değil. Gerçek ölçüm için AA paketine 2:1 bölücü + boş bir ADC pini
   (ör. A1) gerekir — firmware değişikliği ister.
2. **Şarj yok:** AA piller kart üzerinden şarj edilmez (zaten alkalin şarj edilmez); piller elle değiştirilir.
3. **Düşük pilde brown-out:** 4×AA 4.4 V'un altına inince 3V3 rayı hedefin altına düşer (AP3428 buck).
   Pil değişim eşiği olarak ~4.6 V (yükte) alınmalı.
4. **MQ-2 ısıtıcısı sürekli 5 V ister** (V_H = 5.0 ± 0.2 V); giriş gerilimi düşse bile kartın boost'u
   5 V üretmeye devam ettiği sürece sorun yok.

---

## 6. İlgili dosyalar

- `docs/devre-tasarimi/CIRCUIT_DESIGN.md` — devre blokları ve net listesi
- `docs/devre-tasarimi/PRE_POWER_CHECKLIST.md` — ilk güç verme kontrol listesi
- `docs/devre-tasarimi/arastirma/ek-A-hardware-research.md` — kartın güç topolojisi (şemadan çözüldü)
- `docs/ASSET_2.0_PINOUT_V2.md` — pin bağlantı tablosu
