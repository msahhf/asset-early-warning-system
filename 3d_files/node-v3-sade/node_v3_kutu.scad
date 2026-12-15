// AssetAydem Node — sade kutu (v3, baskı sürümü)
// Amaç: içi tamamen boş tek parça taban + tek parça kapak.
// İç yapı YOK: ayak, tutucu, kanal, vida kulesi, kablo bağı yuvası yok.
// Elektronik parçaları kullanıcı kendi yapıştırır.
//
// Delikler yalnızca şunlar:
//   • MQ-2 hava delikleri (kapakta geniş delik + 4 kanal, iki yan duvarda dikey yarıklar)
//   • DHT11 hava delikleri (kapakta 5 paralel kanal)
//   • LED deliği (kapakta Ø6,2)
//   • Buzzer delikleri (kapakta 3×3 ızgara)
//
// Tüm dış ölçüler tam sayı mm. Eski v1 kutusu 215,8 × 128,8 × 49,8 mm idi;
// bu sürüm her eksende 2–3 cm daha geniş ve içi boş olduğu için yerleşim serbest.

part = "assembly"; // "base" | "lid" | "assembly" | "exploded"

// ── Dış ölçüler — tam sayı mm ───────────────────────────────────────────────
outer_x  = 240;   // uzunluk
outer_y  = 152;   // genişlik
outer_z  = 70;    // taban + kapak toplam yükseklik
wall     = 3;     // yan duvar kalınlığı
floor_t  = 3;     // taban kalınlığı
lid_t    = 3;     // kapak kalınlığı
corner_r = 6;     // dış köşe yarıçapı

inner_x = outer_x - 2*wall;           // 234
inner_y = outer_y - 2*wall;           // 146
inner_z = outer_z - floor_t - lid_t;  // 64
z_lid   = floor_t + inner_z;          // 67 — kapağın oturduğu düzlem

// ── Kapak geçmesi: sıkı geçme, vidasız ──────────────────────────────────────
lid_gap = 0.3;    // yan başına boşluk (baskı kalibrasyonuna göre 0,2–0,5 arası)
skirt_t = 2.5;    // etek kalınlığı
skirt_h = 8;      // eteğin içeri giren yüksekliği

// ── Delik merkezleri — kapak üst yüzeyi, mm ─────────────────────────────────
mq2_x = 52;   mq2_y = 76;
dht_x = 100;  dht_y = 76;
led_x = 152;  led_y = 76;
buz_x = 198;  buz_y = 76;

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

// ── Taban ───────────────────────────────────────────────────────────────────
module base() {
    difference() {
        // Dış kabuk: 0…outer_z-floor_t
        rounded_box(outer_x, outer_y, floor_t + inner_z, corner_r);

        // İç hacim: tamamen boş
        translate([wall, wall, floor_t])
            rounded_box(inner_x, inner_y, inner_z + 1, corner_r - wall);

        // MQ-2 yan havalandırma — iki uzun duvarda 5 dikey yarık
        for (s=[-2:2]) {
            translate([mq2_x + s*6 - 1.5, -1, 18]) cube([3, wall + 2, 22]);
            translate([mq2_x + s*6 - 1.5, inner_y + wall - 1, 18]) cube([3, wall + 2, 22]);
        }
    }
}

// ── Kapak ───────────────────────────────────────────────────────────────────
module lid() {
    difference() {
        union() {
            // Kapak plakası
            translate([0, 0, z_lid])
                rounded_box(outer_x, outer_y, lid_t, corner_r);

            // Sıkı geçme eteği (içeri doğru)
            translate([wall + lid_gap, wall + lid_gap, z_lid - skirt_h])
                difference() {
                    rounded_box(inner_x - 2*lid_gap,
                                inner_y - 2*lid_gap,
                                skirt_h, corner_r - wall);
                    translate([skirt_t, skirt_t, -0.1])
                        rounded_box(inner_x - 2*lid_gap - 2*skirt_t,
                                    inner_y - 2*lid_gap - 2*skirt_t,
                                    skirt_h + 0.2,
                                    max(0.5, corner_r - wall - skirt_t));
                }
        }
        vent_cuts();
    }
}

// ── Delikler ────────────────────────────────────────────────────────────────
module vent_cuts() {
    z0 = z_lid - 1;
    h  = lid_t + 2;

    // MQ-2: geniş merkez deliği + dört yönde kanal (sıcak başlığın çevresi açık kalsın)
    translate([mq2_x, mq2_y, z0]) cylinder(d=mq2_hole_d, h=h);
    for (a=[-1,1]) for (b=[-1,1])
        translate([mq2_x + a*15, mq2_y + b*12, z0])
            rotate([0,0,90]) slot_x(mq2_slot_l, mq2_slot_w, h);

    // DHT11: beş paralel kanal (MQ-2 ısısından uzakta)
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
    color([0.42, 0.50, 0.58]) translate([0, 0, 40]) lid();
}
