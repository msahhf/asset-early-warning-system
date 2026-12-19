# Hocaya Gönderilenler — PLA G-code (Prusa MK4)

`node_v3_base.stl` ve `node_v3_lid.stl` için OrcaSlicer 2.5.4 (Prusa MK4 0.4 mm nozul) ile üretilmiş PLA G-code dosyaları.

| Dosya | Parça | Süre | Filament | Katman |
|---|---|---:|---:|---:|
| `node_v3_base_prusa-mk4_02mm_pla.gcode` | Taban (186×140×59,5) | 5 sa 19 dk 59 sn | 175,9 g | 297 |
| `node_v3_lid_prusa-mk4_02mm_pla.gcode` | Kapak (186×140×5,5) | 1 sa 57 dk 26 sn | 63,4 g | 27 |

Toplam: **≈7 sa 17 dk / 239,3 g PLA**.

## Ayarlar
- Prusa MK4, 0,4 mm nozul, 0,20 mm katman
- 3 duvar, 4 üst / 4 alt katman, %15 grid dolgu
- Destek yok, 5 mm brim (`outer_only`)
- PLA: nozul **220 °C**, yatak **60 °C**, `filament_density=1.24 g/cm³`
- Bitişte `M140 S0`

## Baskı yönü
- Taban: dış tabanı yatağa, içi yukarı.
- Kapak: yüzüstü (düz plaka yatağa, içe giren dudak yukarı); desteksiz.

## Profiller
`/home/sah/Belgeler/temp/assetaydem-dilimleme/prusa_mk4_pla_v1/` kopyalanıp yalnızca yatak sıcaklığı 60 °C'ye sablendi (`prusa_mk4_pla_v1_bed60`). Diğer tüm ayarlar mevcut PLA profiliyle aynıdır.
