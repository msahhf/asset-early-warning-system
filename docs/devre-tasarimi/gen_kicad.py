#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ASSET 2.1 sensor node -> KiCad 10 sematik (.kicad_sch) ureteci."""

import uuid, os

def U():
    return str(uuid.uuid4())

Q = '"'
def q(s):
    return Q + str(s) + Q

def f(v):
    if isinstance(v, float):
        s = "%.4f" % v
        s = s.rstrip("0").rstrip(".")
        return s if s not in ("", "-0") else "0"
    return str(v)

# ------------------------------------------------------------------ s-expr yardimcilari
def prop(name, value, x, y, hide=False, size=1.27, justify=None):
    s  = "  (property " + q(name) + " " + q(value) + "\n"
    s += "    (at " + f(x) + " " + f(y) + " 0)\n"
    s += "    (effects\n"
    s += "      (font\n        (size " + f(size) + " " + f(size) + ")\n      )\n"
    if justify:
        s += "      (justify " + justify + ")\n"
    if hide:
        s += "      (hide yes)\n"
    s += "    )\n"
    s += "  )\n"
    return s

def pin(kind, x, y, ang, length, name, num, nsize=1.27):
    s  = "  (pin " + kind + " line\n"
    s += "    (at " + f(x) + " " + f(y) + " " + f(ang) + ")\n"
    s += "    (length " + f(length) + ")\n"
    s += "    (name " + q(name) + "\n      (effects\n        (font\n          (size " + f(nsize) + " " + f(nsize) + ")\n        )\n      )\n    )\n"
    s += "    (number " + q(num) + "\n      (effects\n        (font\n          (size 1.016 1.016)\n        )\n      )\n    )\n"
    s += "  )\n"
    return s

def sym_head(libid, ref, value):
    s  = "  (symbol " + q(libid) + "\n"
    s += "    (pin_names\n      (offset 0.762)\n    )\n"
    s += "    (exclude_from_sim no)\n    (in_bom yes)\n    (on_board yes)\n"
    s += prop("Reference", ref, 0, 0, hide=True)
    s += prop("Value", value, 0, 0, hide=True)
    s += prop("Footprint", "", 0, 0, hide=True)
    s += prop("Datasheet", "~", 0, 0, hide=True)
    s += prop("Description", value, 0, 0, hide=True)
    return s

def rect(x1, y1, x2, y2, fill="background", w=0.254):
    return ("    (rectangle\n      (start " + f(x1) + " " + f(y1) + ")\n      (end " + f(x2) + " " + f(y2) + ")\n"
            "      (stroke\n        (width " + f(w) + ")\n        (type default)\n      )\n"
            "      (fill\n        (type " + fill + ")\n      )\n    )\n")

def poly(pts, w=0.254, fill="none"):
    p = " ".join("(xy " + f(a) + " " + f(b) + ")" for a, b in pts)
    return ("    (polyline\n      (pts\n        " + p + "\n      )\n"
            "      (stroke\n        (width " + f(w) + ")\n        (type default)\n      )\n"
            "      (fill\n        (type " + fill + ")\n      )\n    )\n")

def circle(cx, cy, r, fill="none", w=0.254):
    return ("    (circle\n      (center " + f(cx) + " " + f(cy) + ")\n      (radius " + f(r) + ")\n"
            "      (stroke\n        (width " + f(w) + ")\n        (type default)\n      )\n"
            "      (fill\n        (type " + fill + ")\n      )\n    )\n")

lib = []

# ------------------------------------------------------------------ guc sembolleri
def power_sym(name, up=True, label=None):
    v = label or name
    s  = "  (symbol " + q("power:" + name) + "\n"
    s += "    (power global)\n"
    s += "    (pin_numbers\n      (hide yes)\n    )\n"
    s += "    (pin_names\n      (offset 0)\n      (hide yes)\n    )\n"
    s += "    (exclude_from_sim no)\n    (in_bom yes)\n    (on_board yes)\n"
    s += prop("Reference", "#PWR", 0, 0, hide=True)
    s += prop("Value", v, 0, 0, hide=True)
    s += prop("Footprint", "", 0, 0, hide=True)
    s += prop("Datasheet", "", 0, 0, hide=True)
    s += prop("Description", "Power symbol " + v, 0, 0, hide=True)
    s += "    (symbol " + q(name + "_0_1") + "\n"
    if up:
        s += poly([(0, 0), (0, 2.54)])
        s += poly([(-0.762, 1.778), (0, 2.54)])
        s += poly([(0, 2.54), (0.762, 1.778)])
    else:
        s += poly([(0, 0), (0, -1.27)])
        s += poly([(-1.27, -1.27), (1.27, -1.27)])
        s += poly([(-0.889, -1.778), (0.889, -1.778)])
        s += poly([(-0.508, -2.286), (0.508, -2.286)])
    s += "    )\n"
    s += "    (symbol " + q(name + "_1_1") + "\n"
    s += pin("power_in", 0, 0, 90 if up else 270, 0, "", "1")
    s += "    )\n"
    s += "    (embedded_fonts no)\n  )\n"
    return s

lib.append(power_sym("+5V"))
lib.append(power_sym("+3V3"))
lib.append(power_sym("GND", up=False))

# ------------------------------------------------------------------ R (dikey)
s  = sym_head("ASSET:R", "R", "R")
s += "    (symbol " + q("R_0_1") + "\n" + rect(-1.016, -2.54, 1.016, 2.54, "none") + "    )\n"
s += "    (symbol " + q("R_1_1") + "\n"
s += pin("passive", 0, 3.81, 270, 1.27, "~", "1")
s += pin("passive", 0, -3.81, 90, 1.27, "~", "2")
s += "    )\n    (embedded_fonts no)\n  )\n"
lib.append(s)

# ------------------------------------------------------------------ R_H (yatay)
s  = sym_head("ASSET:R_H", "R", "R")
s += "    (symbol " + q("R_H_0_1") + "\n" + rect(-2.54, -1.016, 2.54, 1.016, "none") + "    )\n"
s += "    (symbol " + q("R_H_1_1") + "\n"
s += pin("passive", -3.81, 0, 0, 1.27, "~", "1")
s += pin("passive", 3.81, 0, 180, 1.27, "~", "2")
s += "    )\n    (embedded_fonts no)\n  )\n"
lib.append(s)

# ------------------------------------------------------------------ LED (anot ustte)
s  = sym_head("ASSET:LED", "D", "LED")
s += "    (symbol " + q("LED_0_1") + "\n"
s += poly([(-1.27, 1.27), (1.27, 1.27), (0, -1.27), (-1.27, 1.27)])
s += poly([(-1.27, -1.27), (1.27, -1.27)])
s += poly([(1.27, 0.508), (2.54, 1.778)])
s += poly([(1.27, 1.27), (2.54, 2.54)])
s += "    )\n"
s += "    (symbol " + q("LED_1_1") + "\n"
s += pin("passive", 0, 3.81, 270, 2.54, "A", "2")
s += pin("passive", 0, -3.81, 90, 2.54, "K", "1")
s += "    )\n    (embedded_fonts no)\n  )\n"
lib.append(s)

# ------------------------------------------------------------------ Buzzer
s  = sym_head("ASSET:Buzzer", "BZ", "Buzzer")
s += "    (symbol " + q("Buzzer_0_1") + "\n" + circle(0, 0, 2.54) + "    )\n"
s += "    (symbol " + q("Buzzer_1_1") + "\n"
s += pin("passive", 0, 3.81, 270, 1.27, "+", "1")
s += pin("passive", 0, -3.81, 90, 1.27, "-", "2")
s += "    )\n    (embedded_fonts no)\n  )\n"
lib.append(s)

# ------------------------------------------------------------------ MQ-2
s  = sym_head("ASSET:MQ2", "J", "MQ-2")
s += "    (symbol " + q("MQ2_0_1") + "\n" + rect(-12.7, 10.16, 12.7, -10.16) + "    )\n"
s += "    (symbol " + q("MQ2_1_1") + "\n"
for nm, yy in [("VCC", 7.62), ("AOUT", 2.54), ("GND", -2.54), ("D0", -7.62)]:
    s += pin("passive", 15.24, yy, 180, 2.54, nm, str(len(lib) * 0 + {"VCC": 1, "AOUT": 2, "GND": 3, "D0": 4}[nm]))
s += "    )\n    (embedded_fonts no)\n  )\n"
lib.append(s)

# ------------------------------------------------------------------ DHT11
s  = sym_head("ASSET:DHT11", "J", "DHT11")
s += "    (symbol " + q("DHT11_0_1") + "\n" + rect(-12.7, 10.16, 12.7, -10.16) + "    )\n"
s += "    (symbol " + q("DHT11_1_1") + "\n"
for nm, yy in [("VCC", 7.62), ("DATA", 2.54), ("NC", -2.54), ("GND", -7.62)]:
    s += pin("passive", 15.24, yy, 180, 2.54, nm, str({"VCC": 1, "DATA": 2, "NC": 3, "GND": 4}[nm]))
s += "    )\n    (embedded_fonts no)\n  )\n"
lib.append(s)

# ------------------------------------------------------------------ Deneyap Kart 1A v2
s  = sym_head("ASSET:Deneyap_Kart_1A_v2", "U", "Deneyap Kart 1A v2")
s += "    (symbol " + q("Deneyap_Kart_1A_v2_0_1") + "\n" + rect(-17.78, 22.86, 17.78, -22.86) + "    )\n"
s += "    (symbol " + q("Deneyap_Kart_1A_v2_1_1") + "\n"
s += pin("power_in",  -7.62,  27.94, 270, 5.08, "5V", "1")
s += pin("power_out",  7.62,  27.94, 270, 5.08, "3V3", "2")
s += pin("power_in",   0.0,  -27.94,  90, 5.08, "GND", "3")
s += pin("input",     -22.86,  10.16,   0, 5.08, "A0", "4")
s += pin("bidirectional", -22.86, -7.62, 0, 5.08, "D4", "5")
s += pin("output",     22.86,   0.0,  180, 5.08, "D1", "6")
s += "    )\n    (embedded_fonts no)\n  )\n"
lib.append(s)

# ================================================================== sema
ROOT = U()
out = []
out.append("(kicad_sch\n")
out.append("  (version 20250114)\n")
out.append("  (generator " + q("eeschema") + ")\n")
out.append("  (generator_version " + q("9.0") + ")\n")
out.append("  (uuid " + q(ROOT) + ")\n")
out.append("  (paper " + q("A3") + ")\n")
out.append("  (title_block\n")
out.append("    (title " + q("ASSET 2.1 - Sensor Node (Dugum) Devre Semasi") + ")\n")
out.append("    (date " + q("2026-11-23") + ")\n")
out.append("    (rev " + q("2.2") + ")\n")
out.append("    (company " + q("ASSET") + ")\n")
out.append("    (comment 1 " + q("Deneyap Kart 1A v2 (ESP32-S3) - MQ-2 - DHT11 - LED + aktif buzzer") + ")\n")
out.append("    (comment 2 " + q("MOSFET yok. D1 aktif-LOW. A0=GPIO4, D4=GPIO42, D1=GPIO2") + ")\n")
out.append("    (comment 3 " + q("MQ-2 AOUT -> 10k:10k bolucu -> A0 ; firmware degeri x2 telafi eder") + ")\n")
out.append("  )\n")
out.append("  (lib_symbols\n" + "".join(lib) + "  )\n")

body = []

def wire(x1, y1, x2, y2):
    body.append("  (wire\n    (pts\n      (xy " + f(x1) + " " + f(y1) + ") (xy " + f(x2) + " " + f(y2) + ")\n    )\n"
                "    (stroke\n      (width 0)\n      (type solid)\n    )\n    (uuid " + q(U()) + ")\n  )\n")

def junction(x, y):
    body.append("  (junction\n    (at " + f(x) + " " + f(y) + ")\n    (diameter 0)\n    (color 0 0 0 0)\n    (uuid " + q(U()) + ")\n  )\n")

def nc(x, y):
    body.append("  (no_connect\n    (at " + f(x) + " " + f(y) + ")\n    (uuid " + q(U()) + ")\n  )\n")

def text(s, x, y, size=1.6, bold=False, anchor="left"):
    b = "\n          (bold yes)" if bold else ""
    body.append("  (text " + q(s) + "\n    (at " + f(x) + " " + f(y) + " 0)\n"
                "    (effects\n      (font\n        (size " + f(size) + " " + f(size) + ")" + b + "\n      )\n"
                "      (justify " + anchor + " bottom)\n    )\n    (uuid " + q(U()) + ")\n  )\n")

def inst(libid, ref, value, x, y, pins, rx, ry, vx, vy, size=1.27, hide_value=False, just=None):
    s  = "  (symbol\n    (lib_id " + q(libid) + ")\n    (at " + f(x) + " " + f(y) + " 0)\n"
    s += "    (unit 1)\n    (exclude_from_sim no)\n    (in_bom yes)\n    (on_board yes)\n    (dnp no)\n"
    s += "    (uuid " + q(U()) + ")\n"
    s += prop("Reference", ref, rx, ry, size=size, justify=just)
    s += prop("Value", value, vx, vy, size=size, justify=just, hide=hide_value)
    s += prop("Footprint", "", x, y, hide=True)
    s += prop("Datasheet", "~", x, y, hide=True)
    s += prop("Description", value, x, y, hide=True)
    for p in pins:
        s += "    (pin " + q(p) + "\n      (uuid " + q(U()) + ")\n    )\n"
    s += ("    (instances\n      (project " + q("asset-node") + "\n        (path " + q("/" + ROOT) + "\n"
          "          (reference " + q(ref) + ")\n          (unit 1)\n        )\n      )\n    )\n  )\n")
    body.append(s)

def pwr(libid, label, x, y, up=True, tx=None, ty=None):
    s  = "  (symbol\n    (lib_id " + q(libid) + ")\n    (at " + f(x) + " " + f(y) + " 0)\n"
    s += "    (unit 1)\n    (exclude_from_sim no)\n    (in_bom yes)\n    (on_board yes)\n    (dnp no)\n"
    s += "    (uuid " + q(U()) + ")\n"
    s += prop("Reference", "#PWR", x, y, hide=True)
    s += prop("Value", label, tx if tx is not None else x, ty if ty is not None else (y - 4.2 if up else y + 5.2))
    s += prop("Footprint", "", x, y, hide=True)
    s += prop("Datasheet", "", x, y, hide=True)
    s += prop("Description", "Power symbol", x, y, hide=True)
    s += "    (pin " + q("1") + "\n      (uuid " + q(U()) + ")\n    )\n"
    s += ("    (instances\n      (project " + q("asset-node") + "\n        (path " + q("/" + ROOT) + "\n"
          "          (reference " + q("#PWR") + ")\n          (unit 1)\n        )\n      )\n    )\n  )\n")
    body.append(s)

# ------------------------------------------------------------------ yerlesim
# --- MQ-2 (J1)
J1X, J1Y = 60.96, 96.52
inst("ASSET:MQ2", "J1", "MQ-2", J1X, J1Y, ["1", "2", "3", "4"],
     rx=J1X, ry=J1Y - 15.24, vx=J1X, vy=J1Y + 15.24, size=1.6)

# --- DHT11 (J2)
J2X, J2Y = 60.96, 190.5
inst("ASSET:DHT11", "J2", "DHT11", J2X, J2Y, ["1", "2", "3", "4"],
     rx=J2X, ry=J2Y - 15.24, vx=J2X, vy=J2Y + 15.24, size=1.6)

# --- bolucu
R1X, R1Y = 115.57, 93.98
inst("ASSET:R_H", "R1", "10k", R1X, R1Y, ["1", "2"], rx=R1X, ry=R1Y - 3.302, vx=R1X, vy=R1Y + 3.302)
R2X, R2Y = 127.0, 97.79
inst("ASSET:R", "R2", "10k", R2X, R2Y, ["1", "2"], rx=R2X + 2.794, ry=R2Y - 1.397, vx=R2X + 2.794, vy=R2Y + 1.397, just="left")

# --- DHT pull-up
R4X, R4Y = 149.86, 184.15
inst("ASSET:R", "R4", "10k", R4X, R4Y, ["1", "2"], rx=R4X + 2.794, ry=R4Y - 1.397, vx=R4X + 2.794, vy=R4Y + 1.397, just="left")

# --- Deneyap Kart (U1)
U1X, U1Y = 213.36, 152.4
inst("ASSET:Deneyap_Kart_1A_v2", "U1", "Deneyap Kart 1A v2", U1X, U1Y, ["1", "2", "3", "4", "5", "6"],
     rx=U1X - 17.78, ry=U1Y - 27.94, vx=U1X, vy=U1Y - 13.97, size=1.5)

# --- alarm kolu
R3X, R3Y = 256.54, 109.22
inst("ASSET:R", "R3", "330R", R3X, R3Y, ["1", "2"], rx=R3X + 2.794, ry=R3Y - 1.397, vx=R3X + 2.794, vy=R3Y + 1.397, just="left")
LDX, LDY = 256.54, 119.38
inst("ASSET:LED", "LED1", "kirmizi LED", LDX, LDY, ["1", "2"], rx=LDX + 3.302, ry=LDY - 2.286, vx=LDX + 3.302, vy=LDY + 2.794, just="left")
BZX, BZY = 281.94, 119.38
inst("ASSET:Buzzer", "BZ1", "aktif buzzer", BZX, BZY, ["1", "2"], rx=BZX + 3.048, ry=BZY - 2.286, vx=BZX + 3.048, vy=BZY + 2.794, just="left")

# ------------------------------------------------------------------ guc sembolleri
pwr("power:+5V", "+5V", 88.9, 83.82)
pwr("power:GND", "GND", 86.36, 104.14, up=False)
pwr("power:+3V3", "+3V3", 88.9, 177.8)
pwr("power:GND", "GND", 86.36, 203.2, up=False)
pwr("power:GND", "GND", 127.0, 106.68, up=False)
pwr("power:+3V3", "+3V3", 149.86, 175.26)
pwr("power:+5V", "+5V", 205.74, 121.92)
pwr("power:+3V3", "+3V3", 220.98, 121.92)
pwr("power:GND", "GND", 213.36, 185.42, up=False)
pwr("power:+3V3", "+3V3", 256.54, 99.06)
pwr("power:+3V3", "+3V3", 281.94, 99.06)

# ------------------------------------------------------------------ kablolar
# MQ-2 besleme
wire(76.2, 88.9, 88.9, 88.9)
wire(88.9, 88.9, 88.9, 83.82)
wire(76.2, 99.06, 86.36, 99.06)
wire(86.36, 99.06, 86.36, 104.14)
# MQ-2 AOUT -> R1 -> dugum -> R2 -> GND  ve  dugum -> A0
wire(76.2, 93.98, 111.76, 93.98)
wire(119.38, 93.98, 127.0, 93.98)
wire(127.0, 101.6, 127.0, 106.68)
wire(127.0, 93.98, 137.16, 93.98)
wire(137.16, 93.98, 137.16, 142.24)
wire(137.16, 142.24, 190.5, 142.24)
# DHT11 besleme
wire(76.2, 182.88, 88.9, 182.88)
wire(88.9, 182.88, 88.9, 177.8)
wire(76.2, 198.12, 86.36, 198.12)
wire(86.36, 198.12, 86.36, 203.2)
# DHT11 DATA -> D4
wire(76.2, 187.96, 170.18, 187.96)
wire(170.18, 187.96, 170.18, 160.02)
wire(170.18, 160.02, 190.5, 160.02)
# R4 pull-up
wire(149.86, 180.34, 149.86, 175.26)
# U1 besleme
wire(205.74, 124.46, 205.74, 121.92)
wire(220.98, 124.46, 220.98, 121.92)
wire(213.36, 180.34, 213.36, 185.42)
# LED kolu
wire(256.54, 99.06, 256.54, 105.41)
wire(256.54, 113.03, 256.54, 115.57)
wire(256.54, 123.19, 256.54, 152.4)
# Buzzer kolu
wire(281.94, 99.06, 281.94, 115.57)
wire(281.94, 123.19, 281.94, 152.4)
# D1 ortak hatti
wire(236.22, 152.4, 281.94, 152.4)

# ------------------------------------------------------------------ dugumler
junction(127.0, 93.98)
junction(149.86, 187.96)
junction(256.54, 152.4)

# ------------------------------------------------------------------ baglanmayan pinler
nc(76.2, 104.14)
nc(76.2, 193.04)

# ------------------------------------------------------------------ notlar
text("ASSET 2.1 - SENSOR DUGUMU (NODE)", 25.4, 27.94, 2.6, bold=True)
text("Deneyap Kart 1A v2 (ESP32-S3) + MQ-2 + DHT11 + kirmizi LED + aktif buzzer", 25.4, 33.02, 1.7)
text("MOSFET yok (IRF5210 kaldirildi). D1 AKTIF-LOW: LOW = alarm, HIGH = sessiz.", 25.4, 37.6, 1.5)

text("MQ-2 AOUT = 0...5 V", 101.6, 74.93, 1.5, bold=True)
text("10k:10k bolucu -> V(A0) = V(AOUT) / 2", 101.6, 79.38, 1.4)
text("Firmware: smoke = raw x 2", 101.6, 83.19, 1.4)

text("DHT11 DATA hattina 3.3 V 10k pull-up (R4) zorunlu.", 25.4, 217.17, 1.5)
text("DHT11 pin 3 (NC) ve MQ-2 D0 baglanmaz (x isareti).", 25.4, 221.62, 1.4)

text("D1 (GPIO2) - AKTIF LOW", 238.76, 149.86, 1.3, bold=True)
text("Alarm kolu: D1 (GPIO2) toplam <= 20 mA olmali", 240.03, 173.99, 1.5, bold=True)
text("LED : +3V3 -> R3 330R -> anot (4 mA), katot -> D1", 240.03, 179.07, 1.4)
text("Buzzer : +3V3 -> (+), (-) -> D1", 240.03, 183.52, 1.4)
text("Buzzer akimini olcun; >15 mA ise transistörle surun.", 240.03, 187.97, 1.4)

text("MALZEME LISTESI", 25.4, 238.76, 1.7, bold=True)
text("U1  Deneyap Kart 1A v2 (ESP32-S3, USB-C)     J1  MQ-2 gaz sensor modulu (5 V)     J2  DHT11 sicaklik/nem", 25.4, 245.11, 1.45)
text("R1, R2, R4  10k 1/4 W (R1/R2 = bolucu, R4 = DHT11 pull-up)     R3  330R 1/4 W (LED sinirlama)", 25.4, 250.19, 1.45)
text("LED1  5 mm kirmizi LED     BZ1  aktif buzzer (dahili osilator, 3-5 V)     Kart uzeri pinler: A0, D4, D1, 5V, 3V3, GND", 25.4, 255.27, 1.45)

out.extend(body)
out.append("  (sheet_instances\n    (path " + q("/") + "\n      (page " + q("1") + ")\n    )\n  )\n")
out.append("  (embedded_fonts no)\n)\n")

fn = "asset-node-schematic.kicad_sch"
with open(fn, "w", encoding="utf-8") as fh:
    fh.write("".join(out))
print("yazildi:", fn, os.path.getsize(fn), "bayt")