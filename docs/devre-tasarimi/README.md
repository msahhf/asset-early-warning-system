# ASSET 2.1 — Sensör Düğümü Devre Tasarımı

Bu klasör, düğüm devresini **sıfırdan kurmak** için gereken her şeyi içerir. Sırayla okuyun.

| # | Belge | Ne için |
|---|-------|---------|
| 1 | [`PROJECT_STATUS.md`](PROJECT_STATUS.md) | Projenin durumu, doğrulanmış pinler, açık belirsizlikler |
| 2 | [`HARDWARE_INVENTORY.md`](HARDWARE_INVENTORY.md) | Ne satın alınacak (BOM), ne ölçülecek |
| 3 | [`CIRCUIT_DESIGN.md`](CIRCUIT_DESIGN.md) | Devre nasıl çalışıyor, hesaplar, kararlar |
| 4 | [`sema/`](sema/) | KiCad şeması + PDF + PNG |
| 5 | [`BREADBOARD_LAYOUT.md`](BREADBOARD_LAYOUT.md) | Hangi bileşen hangi deliğe |
| 6 | [`breadboard/`](breadboard/) | Yerleşim görseli |
| 7 | [`WIRING_GUIDE.md`](WIRING_GUIDE.md) | **Bağlantı tablosu + montaj sırası + ilk testler** |
| 8 | [`PRE_POWER_CHECKLIST.md`](PRE_POWER_CHECKLIST.md) | **Güç vermeden önce 36 kontrol** |
| 8b | [`GUC_KAYNAGI_LIPO.md`](GUC_KAYNAGI_LIPO.md) | **Li-Po + JST-PH + KCD1-B1 anahtar + MCP73831 şarj + pil ölçümü** |
| 9 | [`PIN_HARITASI.md`](PIN_HARITASI.md) | GPIO referansı, düzeltilen hatalar |
| 10 | [`arastirma/`](arastirma/) | Donanım ve firmware araştırma raporları (kaynak) |

## Hızlı başlangıç

```
1. Malzemeyi al            → HARDWARE_INVENTORY.md
2. Şemayı incele           → sema/asset-node-schematic.pdf
3. Breadboard'a yerleştir  → BREADBOARD_LAYOUT.md + breadboard/*.png
4. Kablola                 → WIRING_GUIDE.md §1–§2
5. Kontrol et              → PRE_POWER_CHECKLIST.md A–B
6. Güç ver ve test et      → WIRING_GUIDE.md §3 + CHECKLIST C–D
7. Kalibre et              → CIRCUIT_DESIGN.md §5 + CHECKLIST E
```

## Devre tek bakışta

```
MQ-2 (5 V) ──AOUT──▶ 10k:10k ──▶ A0 (GPIO4)
VBAT (anahtar sonrası) ──100k:100k──▶ A1 (GPIO5)   pil %
DHT11 (3.3 V) ──DATA──▶ 10k pull-up ──▶ D4 (GPIO42)
3.3 V ── 330 Ω ── LED ──┐
3.3 V ── buzzer(+) ─────┴──▶ D1 (GPIO2)   active-LOW
Li-Po 3.7 V ── KCD1-B1 ──▶ JST-PH Pin 1 VBAT   (siyah − ──▶ Pin 2 GND)
USB-C ──▶ MCP73831 şarj                         (6 V hiçbir pine doğrudan girmez)
```

**Malzeme:** Deneyap Kart 1A v2 · MQ-2 modülü · DHT11 · 3×10 kΩ · 1×330 Ω · 2×100 kΩ (pil bölücü) · 2×100 nF · kırmızı LED · aktif buzzer · breadboard · ~22 jumper · **6× WAGO 221-415** · **3× Micron 103450 2000 mAh Li-Po** · **4× JST-PH 2.0 dişi konnektör** · **4× KCD1-B1 anahtar**

## Görselleri yeniden üretmek

```bash
python3 gen_kicad.py            # sema/asset-node-schematic.kicad_sch
kicad-cli sch export pdf -o sema/out sema/asset-node-schematic.kicad_sch

python3 gen_breadboard.py       # breadboard/asset-node-breadboard.svg
rsvg-convert -w 1720 breadboard/asset-node-breadboard.svg \
             -o breadboard/asset-node-breadboard.png
```

Gereksinimler: `kicad-cli` (10.x), `python3`, `rsvg-convert`.

> Bu paket **hiçbir kaynak kodu değiştirmez**. Firmware pin tanımları (`A0`, `D4`, `D1`) olduğu gibi kullanıldı.