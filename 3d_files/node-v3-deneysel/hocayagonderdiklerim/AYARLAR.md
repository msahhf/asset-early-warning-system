# Prusa MK4 — PLA Baskı Ayarları (Node v3 Deneysel)

## Dosyalar
- `node_v3_base_prusa-mk4_02mm_pla.gcode` — Taban (186×140×59,5 mm) — 5 sa 19 dk 59 sn · 175,9 g · 297 katman
- `node_v3_lid_prusa-mk4_02mm_pla.gcode` — Kapak (186×140×5,5 mm) — 1 sa 57 dk 26 sn · 63,4 g · 27 katman

Toplam: **≈7 sa 17 dk · 239,3 g PLA**

## Dilimleyici / Yazıcı
- OrcaSlicer 2.5.4
- Yazıcı: **Prusa MK4, 0,4 mm nozul**
- Proses: **0.20mm Standard @MK4**
- Filament: **Generic PLA @Prusa MK4** (1,75 mm, yoğunluk 1,24 g/cm³)

## Ayarlar
- Katman yüksekliği: **0,20 mm** (ilk katman 0,20 mm)
- Duvar: **3**
- Üst / alt katman: **4 / 4**
- Dolgu: **%15, grid**
- Destek: **yok**
- Brim: **5 mm, outer_only**
- Nozul sıcaklığı: **220 °C**
- Yatak sıcaklığı: **60 °C**
- Bitişte: `M140 S0` (yatak kapanır)
- Ölçek: **%100**

## Baskı yönü
- **Taban:** dış tabanı yatağa, içi yukarı.
- **Kapak:** yüzüstü — düz plaka yatağa, içe giren dudak yukarı. Destek gerekmez.

## Notlar
- G-code Prusa MK4 (0,4 mm nozul) içindir; farklı yazıcı/nozulde doğrudan kullanılmaz.
- Yazıcıda PLA yüklü ve yatak temiz olmalı.
- Hoca kendi dilimlemek isterse STL'ler + bu ayarlar gönderilir.
