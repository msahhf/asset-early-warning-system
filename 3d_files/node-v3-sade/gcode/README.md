# G-code — Prusa MK4 / PETG

Son STL'lerden, **Prusa MK4 (0,4 mm nozul)** profili ile OrcaSlicer 2.5.4 CLI (`--slice --export-statistics`) kullanılarak üretilmiştir.

| Dosya | Parça | Süre | Filament |
|---|---|---|---|
| `node_v3_base_prusa-mk4_02mm_petg.gcode` | Taban (186×126×59) | **5 sa 14 dk** | ~163 g |
| `node_v3_lid_prusa-mk4_02mm_petg.gcode` | Kapak (186×126×3) | **1 sa 47 dk** | ~55 g |

Yanında `.statistics.json` dosyaları Orca'nın katman/özellik dökümleridir (kanıt).

## Ayarlar (istenenlerle aynı)

- Katman 0,20 mm · 3 duvar · 4 üst / 4 alt katman · %15 grid dolgu · destek YOK · ölçek %100
- Nozul **245 °C** (ilk katman dahil; MBL öncesi 170 °C ile yataylama) · Yatak **85 °C**
  - Orca'nın Prusa profili yatak sıcaklığını 35 °C'de bırakıyor; PETG için gcode içinde `M140/M190 S35 → S85` olarak düzeltildi.
- Fan: prusa profili varsayılanları (PETG için uygun).

## Baskı sırası (2 takım)

1. `node_v3_base` ×2 (süre 2×5 sa 14 dk) — taban: dış tabanı yatağa, içi yukarı.
2. `node_v3_lid` ×2 (2×1 sa 47 dk) — kapak: düz yüzü yatağa, yazı yukarı.
Toplam **≈ 14 sa 3 dk**, **≈ 438 g**.

## Yeniden üretme

```bash
cd /home/sah/Belgeler/githubprojelerim/assetaydem/3d_files/node-v3-sade
flatpak run com.orcaslicer.OrcaSlicer \
  --load-settings "<profil>/machine.json;<profil>/process.json" \
  --load-filaments "<profil>/filament.json" \
  --slice 0 --outputdir <out> --export-statistics --ensure-on-bed node_v3_base.stl
```

Profil JSON'ları: `/home/sah/Belgeler/temp/assetaydem-dilimleme/prusa_mk4/` (Prusa MK4 0.4 nozzle + 0.20mm Standard @MK4 + Generic PETG @Prusa MK4, birleştirilmiş).
