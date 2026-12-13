# BREADBOARD LAYOUT — Yerleşim Planı

**Görsel:** [`breadboard/asset-node-breadboard.png`](breadboard/asset-node-breadboard.png) · **SVG:** [`breadboard/asset-node-breadboard.svg`](breadboard/asset-node-breadboard.svg)

---

## 1. Breadboard anatomisi (bu projede kullanılan)

```
 üst ray:  +5V ═════════════════════╗   (sütun 3–63)
           GND ═════════════════════╣
                                    ║
  A  ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ║   ┐
  B  ○ ○ ○ ○ ● ● ● ● ○ ○ ○ ○ ○ ○ ○ ║   │  üst yarı
  C  ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ║   │  (sütun içinde A–E bağlı)
  D  ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ║   │
  E  ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ║   ┘
  ══════════ orta kanal (izolasyon) ══════
  F  ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ║   ┐
  G  ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ║   │  alt yarı
  H  ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ║   │  (sütun içinde F–J bağlı)
  I  ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ║   │
  J  ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ║   ┘
                                    ║
 alt ray:  +3.3V ══════════════════╝   (sütun 3–63)
           GND ═══════════════════════
```

**Kritik kurallar:**
1. Bir sütunda **A–E birbirine bağlıdır**; **F–J ayrı bir gruptur**. Orta kanal iki yarıyı ayırır.
2. Sağ ve sol ray çiftleri çoğu breadboard'da **ikiye bölünmüştür** (ortada kesik). Uzun telin her iki yarıya da temas ettiğini gözle doğrulayın; etmiyorsa köprü atın.
3. Üst GND rayı ile alt GND rayı **bağlı değildir** → sütun 60'tan köprü şart.
4. Bileşen bacağı ile aynı deliğe ikinci bir tel sokulamaz; bağlantı **aynı sütunun başka deliğinden** alınır.

---

## 2. Yerleşim tablosu

| Bileşen | Konum (delik) | Yön |
|---------|---------------|-----|
| MQ-2 modülü | **E6 – E9** | Isıtıcı gövdesi yukarı; pinler E sırasında |
| DHT11 | **F26 – F29** | Izgara yüzü size bakar; pin 1 (VCC) = F26 |
| R1 — 10 kΩ | **12B ↔ 15B** | Yatay |
| R2 — 10 kΩ | **15C ↔ 18C** | Yatay, R1'in bir sıra altı |
| R4 — 10 kΩ | **H27 ↔ H30** | Yatay |
| R3 — 330 Ω | **42F ↔ 45F** | Yatay |
| LED1 | **48F** (anot) / **49F** (katot) | Uzun bacak = 48F |
| Buzzer BZ1 | **G53** (−) / **G55** (+) | 5 mm bacak aralığı |
| Deneyap Kart | Breadboard **dışında**, sağ tarafta | Jumper ile |

### Sütun haritası (özet)

```
sütun:  3  4   6  7  8  9   12 15 18   26 27 28 29   30   42 45 48 49   53 55 60
         │  │   │  │  │  │   │  │  │    │  │  │  │    │    │  │  │  │    │  │  │
        GND 5V  MQ-2 gaz modülü  R1 R2  DHT11 modülü  R4   R3    LED     BZ1 GND
             ↑                    └─bölücü─┘  └─pull-up─┘
```

---

## 3. Neden bu yerleşim?

| Karar | Neden |
|-------|-------|
| MQ-2 en solda (6–9) | Isıtıcı 5 V'a en kısa yol; ısı kaynağı diğer bileşenlerden uzak. |
| Bölücü hemen yanında (12–18) | AOUT teli kısa; gürültü az. |
| DHT11 ortada (26–29) | DATA hattı tek taraflı çıkabilsin; gövde üst yarıyı kapatmıyor. |
| R4, DATA sütununun altında (H27) | Pull-up doğrudan aynı sütuna oturur, fazladan tel gerekmez. |
| Alarm bloğu sağda (42–55) | D1 hattı tek yönde toplanır; LED ve buzzer birbirine yakın. |
| **D4 ve D1 hatları board'un altından** | İki sinyal, besleme telleriyle hiç kesişmez → hata ayıklaması kolay. |

---

## 4. Kablo sayısı

| Grup | Adet | Renk önerisi |
|------|------|--------------|
| 5 V / GND | 4 | kırmızı / siyah |
| 3.3 V / GND | 5 | turuncu / siyah |
| Bölücü + A0 | 5 | yeşil |
| DHT11 + pull-up | 3 | mavi |
| Alarm (D1, LED, buzzer) | 4 | mor |
| GND köprüsü (sütun 60) | 1 | siyah |
| **Toplam** | **~22** | |

Renk koduna uymak, ileride hata ararken zaman kazandırır.

---

## 5. Çizimi yeniden üretmek

```bash
cd docs/devre-tasarimi
python3 gen_breadboard.py                                  # SVG üretir
rsvg-convert -w 1720 breadboard/asset-node-breadboard.svg \
             -o breadboard/asset-node-breadboard.png       # PNG'ye çevirir
```

Şema için:

```bash
python3 gen_kicad.py
kicad-cli sch export svg -o sema/out sema/asset-node-schematic.kicad_sch
kicad-cli sch export pdf -o sema/out sema/asset-node-schematic.kicad_sch
```

> `gen_kicad.py` ve `gen_breadboard.py` şemayı **kod olarak** üretir; elle KiCad'de düzenleme yaparsanız script'i güncellemeyin, `.kicad_sch` dosyasını doğrudan düzenleyin ve script'i arşiv olarak bırakın.