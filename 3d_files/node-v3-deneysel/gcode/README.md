# G-code — Prusa MK4 (DENEYSEL v3, V1 Micro-B, 186×140)

> **LEGACY:** Bu klasördeki G-code'lar önceki geometriye (eski MQ-2/ızgara/kapak) aittir; güncel STL'lerle kullanılmaz. Güncel final PLA G-code: [`../hocayagonderdiklerim/`](../hocayagonderdiklerim/).

V1 Micro-B kutusunun yeni STL’lerinden, **Prusa MK4 (0,4 mm nozul)** profiliyle OrcaSlicer CLI kullanılarak üretilmiştir.

| Dosya | Parça | Süre | Filament |
|---|---|---:|---:|
| `node_v3_base_prusa-mk4_02mm_petg.gcode` | Taban (186×140×59) | **5 sa 40 dk 37 sn** | 173,5 g PETG |
| `node_v3_lid_prusa-mk4_02mm_petg.gcode` | Kapak (186×140×3) | **2 sa 00 dk 32 sn** | 61,5 g PETG |
| `node_v3_base_prusa-mk4_02mm_pla.gcode` | Taban | **5 sa 19 dk 47 sn** | 174,7 g PLA |
| `node_v3_lid_prusa-mk4_02mm_pla.gcode` | Kapak | **1 sa 53 dk 59 sn** | 62,0 g PLA |

Yanında `.statistics.json` dosyaları Orca’nın katman/özellik dökümleridir.

## Ayarlar

- Katman 0,20 mm · 3 duvar · 4 üst / 4 alt katman · %15 grid dolgu · destek YOK · **5 mm brim** · ölçek %100
- **PETG:** Nozul **245 °C** · Yatak **85 °C** — `*_petg.gcode`
- **PLA:** Nozul **220 °C** · Yatak **60 °C** — `*_pla.gcode`
- PLA profilinde `filament_density=1.24 g/cm³`; G-code `total filament used [g]` ve `.statistics.json` ağırlıkları tutarlıdır.
- Brim: `brim_type=outer_only`, `brim_width=5`; G-code’da brim bölümü vardır.
- PLA bitişte `M140 S0`.

## Baskı sırası (2 takım)

1. `node_v3_base` ×2 — taban: dış tabanı yatağa, içi yukarı.
2. `node_v3_lid` ×2 — kapak: düz yüzü yatağa, yazı yukarı.

Toplam: **PETG ≈15 sa 22 dk / 470,0 g**; **PLA ≈14 sa 28 dk / 473,4 g**.

## Yeniden üretme

```bash
cd /home/sah/Belgeler/githubprojelerim/assetaydem/3d_files/node-v3-deneysel
flatpak run com.orcaslicer.OrcaSlicer \
  --load-settings "<profil>/machine.json;<profil>/process.json" \
  --load-filaments "<profil>/filament.json" \
  --slice 0 --outputdir <out> --export-statistics --ensure-on-bed node_v3_base.stl
```

Profiller: `/home/sah/Belgeler/temp/assetaydem-dilimleme/prusa_mk4_v1/` (PETG) ve `prusa_mk4_pla_v1/` (PLA).
