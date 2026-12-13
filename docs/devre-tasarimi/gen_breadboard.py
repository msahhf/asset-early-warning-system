#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ASSET 2.1 sensor node - breadboard layout -> asset-node-breadboard.svg

Kablolama mantigi:
  * Sinyal hatlari (D4, D1) breadboard'un ALTINDA kalan iki "kanal"dan gecer,
    boylece bilesen besleme telleriyle kesis mez.
  * Ray uzerinden gecen dikey tel, ray ile baglanti YAPMAZ -> yarim daire (hop).
  * Gercek temas noktalarina dolu nokta (junction) konur.
"""

C5, C33, CG = "#c0392b", "#d97706", "#334155"
CA0, CD4, CD1 = "#15803d", "#1d4ed8", "#7e22ce"
INK, MUT = "#1e293b", "#64748b"
W, H = 1720, 760
P = 20
o = []


def t(x, y, s, sz=13, w=400, f=INK, a="start"):
    s = s.replace("&", "&amp;").replace("<", "&lt;")
    o.append('<text x="%s" y="%s" font-family="DejaVu Sans" font-size="%s" '
             'font-weight="%s" fill="%s" text-anchor="%s">%s</text>'
             % (x, y, sz, w, f, a, s))


def rect(x, y, w, h, fill, stroke, sw=1.6, r=6, dash=None, op=None):
    d = ' stroke-dasharray="%s"' % dash if dash else ""
    p = ' fill-opacity="%s"' % op if op else ""
    o.append('<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s" '
             'stroke="%s" stroke-width="%s"%s%s/>'
             % (x, y, w, h, r, fill, stroke, sw, d, p))


def ln(x1, y1, x2, y2, c, w=3):
    o.append('<line x1="%s" y1="%s" x2="%s" y2="%s" stroke="%s" '
             'stroke-width="%s" stroke-linecap="round"/>' % (x1, y1, x2, y2, c, w))


def path(d, c, w=3.2):
    o.append('<path d="%s" fill="none" stroke="#ffffff" stroke-width="%s" '
             'stroke-linecap="round" stroke-linejoin="round" opacity="0.92"/>' % (d, w + 3.2))
    o.append('<path d="%s" fill="none" stroke="%s" stroke-width="%s" '
             'stroke-linecap="round" stroke-linejoin="round"/>' % (d, c, w))


def poly(pts, c, w=3.2):
    d = "M %s,%s" % pts[0] + "".join(" L %s,%s" % p for p in pts[1:])
    path(d, c, w)


def vhop(x, y1, y2, hys, c, w=3.2):
    """Dikey tel; hys listesindeki her y'de yarim daire ile atlar."""
    sgn = 1 if y2 > y1 else -1
    d = "M %s,%s" % (x, y1)
    cur = y1
    for hy in sorted(hys, key=lambda v: sgn * v):
        d += " L %s,%s" % (x, hy - sgn * 9)
        d += " A 9 9 0 0 %d %s,%s" % (1 if sgn > 0 else 0, x, hy + sgn * 9)
        cur = hy + sgn * 9
    d += " L %s,%s" % (x, y2)
    path(d, c, w)


def dot(x, y, c, r=4.6):
    o.append('<circle cx="%s" cy="%s" r="%s" fill="%s"/>' % (x, y, r, c))


def vpin(x, y, s, c):
    o.append('<text x="%s" y="%s" font-family="DejaVu Sans" font-size="8.5" '
             'font-weight="700" fill="%s" text-anchor="start" '
             'transform="rotate(-90 %s %s)">%s</text>' % (x + 3, y, c, x + 3, y, s))


def flag(x, y, w, h, label, c, left=False):
    rect(x, y, w, h, "#ffffff", c, 2, 6)
    t(x + w / 2, y + h / 2 + 4.2, label, 11, 700, c, "middle")


def cx(c):
    return 140 + (c - 1) * P


RT = {"A": 248, "B": 270, "C": 292, "D": 314, "E": 336}
RB = {"F": 380, "G": 402, "H": 424, "I": 446, "J": 468}
R5, RGT, R33, RGB = 158, 192, 500, 536
LANE_D4, LANE_D1 = 588, 606

o.append('<?xml version="1.0" encoding="UTF-8"?>')
o.append('<svg xmlns="http://www.w3.org/2000/svg" width="%s" height="%s" '
         'viewBox="0 0 %s %s">' % (W, H, W, H))
o.append('<rect width="%s" height="%s" fill="#ffffff"/>' % (W, H))

# ------------------------------------------------ baslik
t(50, 44, "ASSET 2.1 · SENSÖR DÜĞÜMÜ — BREADBOARD YERLEŞİMİ", 25, 700)
t(50, 68, "830 delikli breadboard · üst raylar 5 V / GND · alt raylar 3.3 V / GND · "
          "Deneyap Kart breadboard dışında durur", 12.5, 400, MUT)

# ------------------------------------------------ breadboard govdesi
rect(108, 100, 1312, 470, "#f6f6f4", "#b8bcc2", 2.4, 14)
o.append('<rect x="120" y="340" width="1288" height="36" rx="4" fill="#ececea"/>')

for yy, c, lab in ((R5, C5, "+  5 V"), (RGT, CG, "−  GND"),
                   (R33, C33, "+  3.3 V"), (RGB, CG, "−  GND")):
    ln(130, yy, 1400, yy, c, 3)
    t(136, yy - 9, lab, 11, 700, c)

# ray delikleri
for c in range(3, 64, 2):
    for yy in (R5, RGT, R33, RGB):
        o.append('<circle cx="%s" cy="%s" r="3.2" fill="#c3c8ce"/>' % (cx(c), yy))

# govde delikleri
for c in range(1, 64):
    for yy in list(RT.values()) + list(RB.values()):
        o.append('<circle cx="%s" cy="%s" r="4.2" fill="#9aa3ad"/>' % (cx(c), yy))
    if c % 5 == 0 or c == 1:
        t(cx(c), 236, str(c), 9, 400, "#8b949e", "middle")
        t(cx(c), 492, str(c), 9, 400, "#8b949e", "middle")
for r, yy in list(RT.items()) + list(RB.items()):
    t(120, yy + 4, r, 9.5, 700, "#8b949e", "end")

# ================================================ BILESENLER
# --- MQ-2 : pinler E6..E9
rect(cx(6) - 14, 236, 3 * P + 28, 94, "#fee2e2", "#b91c1c", 2.2, 8, op=0.75)
t(cx(7.5), 266, "MQ-2", 15, 700, "#7f1d1d", "middle")
for c, n in ((6, "VCC"), (7, "AOUT"), (8, "GND"), (9, "D0")):
    ln(cx(c), 322, cx(c), 332, "#d9a3a3", 1.4)
    vpin(cx(c), 320, n, "#7f1d1d")

# --- DHT11 : pinler F26..F29
rect(cx(26) - 14, 292, 3 * P + 28, 78, "#dbeafe", "#1d4ed8", 2.2, 8, op=0.75)
t(cx(27.5), 322, "DHT11", 13, 700, "#1e3a8a", "middle")

for c, n in ((26, "VCC"), (27, "DATA"), (28, "NC"), (29, "GND")):
    ln(cx(c), 364, cx(c), 376, "#a3bfe0", 1.4)
    vpin(cx(c), 362, n, "#1e3a8a")


def res(c1, c2, y, lab, above=True, right=False):
    x1, x2 = cx(c1), cx(c2)
    rect(x1 + 4, y - 8, x2 - x1 - 8, 16, "#fffbeb", "#b45309", 1.5, 4)
    ln(x1, y, x1 + 4, y, "#b45309", 2.4)
    ln(x2 - 4, y, x2, y, "#b45309", 2.4)
    lw = len(lab) * 6.0 + 6
    if right:
        rect(x2 + 6, y - 6, lw, 14, "#ffffff", "#ffffff", 0, 3)
        t(x2 + 10, y + 4, lab, 9.5, 700, "#92400e")
    else:
        ly = y - 15 if above else y + 21
        rect((x1 + x2) / 2 - lw / 2, ly - 11, lw, 14, "#ffffff", "#ffffff", 0, 3)
        t((x1 + x2) / 2, ly, lab, 9.5, 700, "#92400e", "middle")


res(12, 15, RT["B"], "R1  10 kΩ")
res(15, 18, RT["C"], "R2  10 kΩ", above=False)
res(27, 30, RB["H"], "R4  10 kΩ")
res(42, 45, RB["F"], "R3  330 Ω")

# --- LED : F48 anot / F49 katot
o.append('<circle cx="%s" cy="354" r="11" fill="#fff5f6" stroke="#be123c" stroke-width="2"/>'
         % cx(48.5))
o.append('<path d="M %s,349 L %s,361 L %s,349 Z" fill="#be123c"/>'
         % (cx(48.5) - 5, cx(48.5), cx(48.5) + 5))
ln(cx(48), 363, cx(48), RB["F"], "#be123c", 2.4)
ln(cx(49), 363, cx(49), RB["F"], "#be123c", 2.4)
t(cx(48) - 15, 356, "LED1", 9, 700, "#9f1239", "end")

# --- Buzzer : G53 (-) / G55 (+)
o.append('<circle cx="%s" cy="384" r="12" fill="#f8f5ff" stroke="#7e22ce" stroke-width="2"/>'
         % cx(54))
ln(cx(53), 392, cx(53), RB["G"], "#7e22ce", 2.4)
ln(cx(55), 392, cx(55), RB["G"], "#7e22ce", 2.4)
t(cx(54), 388, "BZ1", 8.5, 700, "#5b21b6", "middle")
t(cx(55) + 7, 412, "+", 12, 700, "#5b21b6")
t(cx(53) - 7, 412, "−", 12, 700, "#5b21b6", "end")

# ================================================ TELLER
# 1) MQ-2 VCC -> 5 V raili
poly([(cx(6), RT["E"]), (cx(4), RT["E"])], C5)
vhop(cx(4), RT["E"], R5, [RGT], C5)
dot(cx(4), R5, C5)

# 2) MQ-2 GND -> ust GND raili
poly([(cx(8), RT["E"]), (cx(8), 354), (cx(3), 354)], CG)
path("M %s,354 L %s,%s" % (cx(3), cx(3), RGT), CG)
dot(cx(3), RGT, CG)

# 3) MQ-2 AOUT -> R1 sol bacak (12B)
poly([(cx(7), RT["E"]), (cx(7), 346), (cx(12), 346), (cx(12), RT["B"])], CA0)

# 4) R2 sag bacak (18C) -> ust GND raili
path("M %s,%s L %s,%s" % (cx(18), RT["C"], cx(18), RGT), CG)
dot(cx(18), RGT, CG)

# 5) Bolucu orta noktasi (15E) -> sol kenar (A0)
poly([(cx(15), RT["E"]), (cx(15), 362), (106, 362)], CA0)
dot(cx(15), 362, CA0)

# 6) DHT11 VCC (F26) -> 3.3 V raili
path("M %s,%s L %s,%s" % (cx(26), RB["F"], cx(26), R33), C33)
dot(cx(26), R33, C33)

# 7) DHT11 GND (F29) -> saga dolanip alt GND raili
poly([(cx(29), RB["F"]), (cx(29), RB["G"]), (cx(31), RB["G"])], CG)
vhop(cx(31), RB["G"], RGB, [R33], CG)
dot(cx(31), RGB, CG)

# 8) DHT11 DATA (F27) -> alt kanal -> sag kenar (D4)
vhop(cx(27), RB["F"], LANE_D4, [R33, RGB], CD4)
path("M %s,%s L 1444,%s" % (cx(27), LANE_D4, LANE_D4), CD4)

# 9) R4 sol bacak (27H) -> DATA dugumu (ayni sutun, gorsel kopru)
path("M %s,%s L %s,%s" % (cx(27), RB["H"], cx(27), RB["F"]), CD4)
dot(cx(27), RB["F"], CD4)

# 10) R4 sag bacak (30H) -> 3.3 V raili
path("M %s,%s L %s,%s" % (cx(30), RB["H"], cx(30), R33), C33)
dot(cx(30), R33, C33)

# R4 govdesi DATA telinin uzerine (tel direncin altindan gecer)
rect(cx(27) + 4, RB["H"] - 8, 3 * P - 8, 16, "#fffbeb", "#b45309", 1.5, 4)

# 11) R3 sol bacak (42F) -> 3.3 V raili
path("M %s,%s L %s,%s" % (cx(42), RB["F"], cx(42), R33), C33)
dot(cx(42), R33, C33)

# 12) R3 sag bacak (45F) -> LED anot (48F)
path("M %s,%s L %s,%s" % (cx(45), RB["F"], cx(48), RB["F"]), CA0)

# 13) LED katot (49F) -> D1 dugumu -> alt kanal -> sag kenar
poly([(cx(49), RB["F"]), (cx(49), 420), (1444, 420)], CD1)
vhop(cx(49), 420, LANE_D1, [R33, RGB], CD1)
path("M 1444,420 L 1444,%s" % LANE_D1, CD1)
dot(cx(49), 420, CD1)

# 14) Buzzer (-) G53 -> D1 dugumu
poly([(cx(53), RB["G"]), (cx(53), 420), (cx(49), 420)], CD1)

# 15) Buzzer (+) G55 -> 3.3 V raili
path("M %s,%s L %s,%s" % (cx(55), RB["G"], cx(55), R33), C33)
dot(cx(55), R33, C33)

# 16) ust GND raili <-> alt GND raili
vhop(cx(60), RGT, RGB, [R33], CG)
dot(cx(60), RGT, CG)
dot(cx(60), RGB, CG)

# 17) ray cikislari (sag kenar)
for yy, c in ((R5, C5), (RGT, CG), (R33, C33), (RGB, CG)):
    path("M 1400,%s L 1444,%s" % (yy, yy), c)

# ================================================ BAYRAKLAR
flag(1444, 143, 152, 30, "→ Kart 5 V", C5)
flag(1444, 177, 152, 30, "→ Kart GND", CG)
flag(1444, 485, 152, 30, "→ Kart 3.3 V", C33)
flag(1444, 521, 152, 30, "→ Kart GND", CG)
flag(1444, 405, 152, 30, "→ Kart D1", CD1)
flag(1444, 573, 152, 30, "→ Kart D4", CD4)
flag(44, 347, 118, 30, "→ Kart A0", CA0)

t(124, LANE_D4 + 4, "D4 kanalı", 9.5, 700, CD4)
t(124, LANE_D1 + 4, "D1 kanalı", 9.5, 700, CD1)

# yerinde etiketler
t(cx(24) - 7, 494, "3.3 V", 8.5, 700, C33, "end")
t(cx(31) + 6, 494, "3.3 V", 8.5, 700, C33)
t(cx(43) + 6, 494, "3.3 V", 8.5, 700, C33)
t(cx(56) + 6, 494, "3.3 V", 8.5, 700, C33)

# ================================================ LEJANT
rect(50, 632, 800, 106, "#f8fafc", "#cbd5e1", 1.4, 10)
t(68, 656, "BAĞLANTI KURALLARI", 11.5, 700, INK)
for i, s in enumerate([
    "Bir sütunda A–E (ve ayrı olarak F–J) delikleri birbirine bağlıdır; direnç bacakları ayrı sütunlara girer.",
    "Üst ve alt GND rayları birbirinden ayrıdır → 60. sütundaki tel ile köprülenir.",
    "Raydan geçen dikey tel raya bağlanmaz (yarım daire). Dolu nokta = gerçek temas.",
    "Gerçek breadboard'da her ray iki parçalıdır (sol/sağ); tel her iki yarıya da bağlanmalı.",
]):
    t(68, 676 + i * 17, s, 9.6, 400, "#334155")

rect(866, 632, 470, 106, "#fffdf5", "#d6c68a", 1.4, 10)
t(884, 656, "RENKLER", 11.5, 700, "#7c5e00")
for i, (c, s) in enumerate([(C5, "5 V"), (C33, "3.3 V"), (CG, "GND"),
                            (CA0, "A0 / ölçüm"), (CD4, "D4 / DATA"), (CD1, "D1 / alarm")]):
    x = 884 + (i % 3) * 150
    y = 680 + (i // 3) * 20
    ln(x, y - 4, x + 20, y - 4, c, 3.4)
    t(x + 26, y, s, 9.6, 400, "#4a3c00")

rect(1352, 632, 318, 106, "#f1f5f9", "#94a3b8", 1.4, 10)
t(1370, 656, "UZUN JUMPER'LAR", 11, 700, INK)
for i, s in enumerate(["D4 ve D1 hatları", "breadboard'un altındaki", "iki kanaldan geçer;",
                       "bileşen besleme", "telleriyle kesişmez."]):
    t(1370, 676 + i * 15, s, 9.3, 400, "#334155")

o.append('</svg>')
open("breadboard/asset-node-breadboard.svg", "w", encoding="utf-8").write("\n".join(o))
print("ok")