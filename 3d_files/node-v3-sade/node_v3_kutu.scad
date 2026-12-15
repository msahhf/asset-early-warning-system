// AssetAydem Node — kutu v3 (baskı sürümü)
// İçi boş taban + vidalı kapak.
// İç yapı sadece: 4 köşe vida kulesi + USB-C geçme yuvası (yapıştırma değil).
// Ayak, breadboard tutucu, WAGO yuvası, kablo kanalı YOK.
//
// Delikler:
//   • MQ-2 hava delikleri (kapakta Ø26 + 4 kanal, ön duvarda 5 dikey yarık)
//   • DHT11 hava delikleri (kapakta 5 paralel kanal)
//   • LED deliği (Ø6,2)
//   • Buzzer delikleri (3×3 ızgara)
//   • USB-C duvar açıklığı (14 × 10) + kartın USB ucu için 26,6 mm geçme yuvası
//   • M3 vida delikleri (4 köşe)
//
// Tüm dış ölçüler tam sayı mm. Deneyap kart yatay (pimler yukarı) monte edilir.

part = "assembly"; // "base" | "lid" | "assembly" | "exploded"

// ── Dış ölçüler — tam sayı mm ───────────────────────────────────────────────
outer_x  = 186;   // uzunluk
outer_y  = 126;   // genişlik / derinlik
outer_z  = 62;    // taban + kapak toplam yükseklik
wall     = 3;     // yan duvar kalınlığı
floor_t  = 3;     // taban kalınlığı
lid_t    = 3;     // kapak kalınlığı
corner_r = 6;     // dış köşe yarıçapı

inner_x = outer_x - 2*wall;           // 180
inner_y = outer_y - 2*wall;           // 120
inner_z = outer_z - floor_t - lid_t;  // 56
z_lid   = floor_t + inner_z;          // 59 — kapağın oturduğu düzlem

// ── M3 vidalar (4 köşe) ─────────────────────────────────────────────────────
boss_d      = 8;      // vida kulesi çapı
pilot_d     = 2.6;    // M3 kendinden kılavuz pilot
pilot_depth = 12;
lid_clear_d = 3.3;    // kapak geçiş deliği
cbore_d     = 6.6;    // vida başı havşası
cbore_depth = 2.0;

// ── USB-C geçme yuvası (x=0 duvarı, orta) ───────────────────────────────────
usb_cy       = 63;    // duvar ortası
usb_slot_w   = 26.6;  // kart genişliği 25,4 + 1,2 boşluk
usb_slot_h   = 3.0;   // kart kalınlığı 1,6 + kablolar/boşluk
usb_slot_d   = 4.0;   // kartın ucu duvara ne kadar giriyor
usb_op_w     = 14.0;  // kablo/konnektör açıklığı (genişlik)
usb_op_h     = 10.0;  // kablo/konnektör açıklığı (yükseklik)
usb_boss_w   = 34;    // duvar içi takviye genişliği

// ── Delik merkezleri — kapak üst yüzeyi, mm ─────────────────────────────────
// Önerilen iç yerleşim (README'de tablo var):
//   Deneyap kart: x 3..66,5  y 50,3..75,7 (USB ucu x=3 duvarına girer)
//   Küçük breadboard 82×55: x 90..172  y 4..59
//   MQ-2 modülü breadboard üstünde: sensör merkezi (112, 30)
//   DHT11 breadboard üstünde: merkez (150, 30)
//   LED (140, 50), buzzer (160, 50)
//   4×AA pil yuvası (65×60): x 88..153  y 63..123
//   3× WAGO klemens: x 14..74  y 80..110
mq2_x = 112;  mq2_y = 30;
dht_x = 150;  dht_y = 30;
led_x = 140;  led_y = 50;
buz_x = 160;  buz_y = 50;

// ── Delik ölçüleri ──────────────────────────────────────────────────────────
mq2_hole_d = 26;
mq2_slot_l = 11;
mq2_slot_w = 2.8;
dht_slot_l = 13;
dht_slot_w = 2.4;
led_hole_d = 6.2;
buz_hole_d = 2.2;

$fn = 64;

// ── Yardımcı modüller ───────────────────────────────────────────────────────
module rounded_box(x, y, z, r) {
    linear_extrude(height=z)
        offset(r=r) offset(delta=-r) square([x,y]);
}

module slot_x(length, width, height) {
    hull() {
        translate([-(length-width)/2,0,0]) cylinder(d=width,h=height);
        translate([ (length-width)/2,0,0]) cylinder(d=width,h=height);
    }
}

module boss_positions() {
    for (p=[[8,8],[outer_x-8,8],[8,outer_y-8],[outer_x-8,outer_y-8]])
        translate([p[0],p[1],0]) children();
}

// ── Taban ───────────────────────────────────────────────────────────────────
module base() {
    difference() {
        union() {
            // Dış kabuk
            rounded_box(outer_x, outer_y, floor_t + inner_z, corner_r);

            // 4 köşe vida kulesi (tepe noktası kapak düzlemine tam oturur)
            boss_positions() translate([0,0,floor_t-0.5]) cylinder(d=boss_d, h=inner_z+0.5);

            // USB-C takviye bloğu (duvarın iç yüzünde, ortada)
            translate([wall, usb_cy - usb_boss_w/2, 0])
                cube([usb_slot_d, usb_boss_w, 16]);
        }

        // İç hacim — boş
        translate([wall, wall, floor_t])
            rounded_box(inner_x, inner_y, inner_z + 1, corner_r - wall);

        // Vida pilot delikleri (kör, tabana kadar inmez)
        boss_positions() translate([0,0,z_lid - pilot_depth])
            cylinder(d=pilot_d, h=pilot_depth + 1);

        // USB-C: kartın USB ucu için geçme yuvası (iç taraftan 4 mm)
        translate([wall, usb_cy - usb_slot_w/2, -0.1])
            cube([usb_slot_d + 1.2, usb_slot_w, usb_slot_h]);

        // USB-C: duvar + takviye boyunca kablo açıklığı
        translate([-1, usb_cy - usb_op_w/2, -0.1])
            cube([wall + usb_slot_d + 1.2, usb_op_w, usb_op_h]);

        // MQ-2 yan havalandırma — ön duvarda 5 dikey yarık
        for (s=[-2:2])
            translate([mq2_x + s*6 - 1.5, -1, 10])
                cube([3, wall + 2, 24]);
    }
}

// ── Kapak ───────────────────────────────────────────────────────────────────
module lid() {
    difference() {
        translate([0, 0, z_lid])
            rounded_box(outer_x, outer_y, lid_t, corner_r);

        // Vida geçiş delikleri + havşalar
        boss_positions() {
            translate([0,0,z_lid - 1]) cylinder(d=lid_clear_d, h=lid_t + 2);
            translate([0,0,z_lid + lid_t - cbore_depth])
                cylinder(d=cbore_d, h=cbore_depth + 1);
        }

        vent_cuts();
    }
}

// ── Delikler ────────────────────────────────────────────────────────────────
module vent_cuts() {
    z0 = z_lid - 1;
    h  = lid_t + 2;

    // MQ-2: geniş merkez deliği + dört yönde kanal
    translate([mq2_x, mq2_y, z0]) cylinder(d=mq2_hole_d, h=h);
    for (a=[-1,1]) for (b=[-1,1])
        translate([mq2_x + a*15, mq2_y + b*12, z0])
            rotate([0,0,90]) slot_x(mq2_slot_l, mq2_slot_w, h);

    // DHT11: beş paralel kanal
    for (i=[-2:2])
        translate([dht_x + i*5, dht_y, z0])
            rotate([0,0,90]) slot_x(dht_slot_l, dht_slot_w, h);

    // LED deliği
    translate([led_x, led_y, z0]) cylinder(d=led_hole_d, h=h);

    // Buzzer ızgarası — 3×3
    for (ix=[-1:1]) for (iy=[-1:1])
        translate([buz_x + ix*4, buz_y + iy*4, z0])
            cylinder(d=buz_hole_d, h=h);
}

// ── Görseller ───────────────────────────────────────────────────────────────
module assembled() {
    color([0.24, 0.28, 0.32]) base();
    color([0.42, 0.50, 0.58, 0.55]) lid();
}

if (part == "base") base();
if (part == "lid") lid();
if (part == "assembly") assembled();
if (part == "exploded") {
    color([0.24, 0.28, 0.32]) base();
    color([0.42, 0.50, 0.58]) translate([0, 0, 35]) lid();
}
