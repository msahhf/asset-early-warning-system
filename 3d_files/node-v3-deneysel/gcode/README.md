# G-code — Prusa MK4 (DENEYSEL varyant)

DENEYSEL v3 pins-up + q-hub screw güncellemesi (yeni STL’lerden yeniden dilimlenmiştir). DENEYSEL v3 varyant (USB-C kanalı y=38, anahtar y=88 z=12) STL'lerinden, **Prusa MK4 (0,4 mm nozul)** profili ile OrcaSlicer 2.5.4 CLI (`--slice --export-statistics`) kullanılarak üretilmiştir.

| Dosya | Parça | Süre | Filament |
|---|---|---|---|
| `node_v3_base_prusa-mk4_02mm_petg.gcode` | Taban (186×126×59) | **5 sa 19 dk 11 sn** | 163,8 g PETG |
| `node_v3_lid_prusa-mk4_02mm_petg.gcode` | Kapak (186×126×3) | **1 sa 47 dk** | 54,8 g PETG |
| `node_v3_base_prusa-mk4_02mm_pla.gcode` | Taban | **4 sa 58 dk 49 sn** | 165,6 g PLA |
| `node_v3_lid_prusa-mk4_02mm_pla.gcode` | Kapak | **1 sa 41 dk** | 55,4 g PLA |

Yanında `.statistics.json` dosyaları Orca'nın katman/özellik dökümleridir (kanıt).

## Ayarlar (istenenlerle aynı)

- Katman 0,20 mm · 3 duvar · 4 üst / 4 alt katman · %15 grid dolgu · destek YOK · ölçek %100
- **PETG:** Nozul **245 °C** · Yatak **85 °C** — `*_petg.gcode`
- **PLA:** Nozul **220 °C** · Yatak **60 °C** — `*_pla.gcode`
  - Orca'nın Prusa profili yatak sıcaklığını 35 °C'de bırakıyor; gcode içinde `M140/M190 S35 → S85` (PETG) / `S60` (PLA) olarak düzeltildi.
- Fan: prusa profili varsayılanları (PETG için uygun).

## Baskı sırası (2 takım)

1. `node_v3_base` ×2 (süre 2×5 sa 19 dk 11 sn PETG / 2×4 sa 58 dk 49 sn PLA) — taban: dış tabanı yatağa, içi yukarı.
2. `node_v3_lid` ×2 (2×1 sa 47 dk PETG / 2×1 sa 41 dk PLA) — kapak: düz yüzü yatağa, yazı yukarı.
Toplam **≈ 14 sa 12 dk 22 sn PETG** (**≈ 437,2 g**) / **≈ 13 sa 19 dk 38 sn PLA** (**≈ 442,0 g**).

## Yeniden üretme

```bash
cd /home/sah/Belgeler/githubprojelerim/assetaydem/3d_files/node-v3-deneysel
flatpak run com.orcaslicer.OrcaSlicer \
  --load-settings "<profil>/machine.json;<profil>/process.json" \
  --load-filaments "<profil>/filament.json" \
  --slice 0 --outputdir <out> --export-statistics --ensure-on-bed node_v3_base.stl
```

Profil JSON'ları: `/home/sah/Belgeler/temp/assetaydem-dilimleme/prusa_mk4/` (Prusa MK4 0.4 nozzle + 0.20mm Standard @MK4 + Generic PETG @Prusa MK4, birleştirilmiş).
