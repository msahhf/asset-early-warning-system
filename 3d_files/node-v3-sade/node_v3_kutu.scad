// AssetAydem Node — kutu v3 (baskı sürümü, q-hub esintili sade tasarım)
// İçi boş taban + vidalı kapak.
// İç yapı sadece: 4 köşe vida kulesi + USB-C tırnağı (yapıştırma değil).
// Ayak, breadboard tutucu, WAGO yuvası, kablo kanalı YOK.
//
// Sade tasarım vurguları (baskı süresini artırmayan, malzemeyi azaltan detaylar):
//   • Tabanda dış çevre boyunca 45° V gölge kanalı (1,2 mm derinlik, 2,4 mm yükseklik;
//     katman katman 0,2 mm basamaklarla kendinden destekli, z 55,3…57,7)
//   • Kapakta 1 mm basamaklı üst çerçeve (katmanlı, temiz görünüm)
//   • Kapak üstünde 0,4 mm gömme "ASSET" yazısı
//   • Ön duvarda 5 teknik yarık yerine tek büyük yuvarlak MQ-2 açıklığı (Ø32)
//     + içinde 2 dikey ince çubuk (ızgaramsı, desteksiz basılır)
//   • Kapakta MQ-2 için sade Ø26 delik (modül ölçüsü korunur)
//   • DHT11 için 3 temiz yuvarlak delik (Ø5), buzzer için 8 delikli halka
//   • LED çevresinde Ø9 × 1 mm sade çerçeve girintisi
//
// Delikler:
//   • MQ-2: ön duvarda Ø32 yuvarlak açıklık + 2 dikey çubuk; kapakta Ø26
//   • DHT11: kapakta 3 × Ø5 yuvarlak delik
//   • LED deliği (Ø6,2 + Ø9 çerçeve)
//   • Buzzer: 8 × Ø2,4 delik halkası
//   • USB-C duvar açıklığı (14 × 10) + üstten açık 26,6 mm kanal
//     + Deneyap Kart 1A v2'nin USB ucundaki iki yan oyuğa oturan kılavuz tırnaklar
//   • M3 vida delikleri (4 köşe)
//
// Tüm dış ölçüler tam sayı mm. Deneyap kart yatay (pimler yukarı) monte edilir.
// Kart, kapak açıkken yukarıdan kanala indirilir; kılavuz tırnaklar kartın
// USB-C ucundaki oyuklara girer (STEP'ten ölçüldü, bkz. USB bölümü).
// Önerilen baskı: PETG, 0,4 mm nozul, 0,20 mm katman, 3 duvar, %15–20 dolgu.

part = "assembly"; // "base" | "lid" | "assembly" | "exploded"

// ── Dış ölçüler — tam sayı mm ───────────────────────────────────────────────
outer_x  = 186;   // uzunluk
outer_y  = 126;   // genişlik / derinlik
outer_z  = 62;    // taban + kapak toplam yükseklik
wall     = 3;     // yan duvar kalınlığı
floor_t  = 3;     // taban kalınlığı
lid_t    = 3;     // kapak kalınlığı
corner_r = 6;     // dış köşe yarıçapı

// ── Sade tasarım rötuşları (dış ölçüyü değiştirmez) ─────────────────────────
lid_lower_t = 1.5;   // kapağın tam boy alt basamağı
lid_inset   = 1.0;   // üst basamağın kenardan içeri girintisi (basamak = 1 mm)
groove_d    = 1.2;   // tabandaki dış çevre V gölge kanalı derinliği
groove_z    = 55.3;  // kanal alt kotu
groove_h    = 2.4;   // kanal yüksekliği (45° V: 1,2 mm iner + 1,2 mm çıkar)
groove_step = 0.2;   // katman adımı — V profil katmanlarla kendinden destekli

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

// ── USB-C kanalı + kılavuz tırnaklar (x=0 duvarı, orta) ──────────────────────
// Deneyap Kart 1A v2 resmî STEP ölçüsü (mm):
//   Kart 25,4 × 63,5 × 1,6; köşe R1.
//   USB ucundan 1,80…4,20 mm aralıkta, her iki yan kenardan 2,4 mm derinlikte
//   R1,2 yuvarlak dipli iki oyuk var (aynı oyuklar arka uçta da var; kutu
//   yalnızca USB ucundakileri tutar). Tırnaklar oyuğa 0,2 mm boşlukla girer.
usb_cy       = 63;    // duvar ortası
usb_slot_w   = 26.6;  // kanal genişliği (kart 25,4 + 0,6 boşluk/yan)
usb_slot_d   = 5.0;   // kanal derinliği (oyuk 4,2 mm'de bitiyor + pay)
usb_boss_w   = 34;    // duvar içi takviye bloğu genişliği
usb_boss_h   = 16;    // takviye yüksekliği (tabandan itibaren)
usb_op_w     = 14.0;  // kablo/konnektör duvar açıklığı (genişlik)
usb_op_h     = 10.0;  // kablo/konnektör duvar açıklığı (yükseklik)
pcb_w        = 25.4;  // Deneyap Kart 1A v2 genişlik
pcb_t        = 1.6;   // PCB kalınlığı (kart tabana oturur: z = floor_t)
notch_w      = 2.4;   // yan oyuk ağız genişliği (kart uzunluğu boyunca)
notch_r      = 1.2;   // yan oyuk yuvarlak dip yarıçapı
notch_x0     = 1.8;   // USB ucu kenarından oyuk başlangıcı
key_clear    = 0.2;   // tırnak/oyuk boşluğu
key_w        = notch_w - 2*key_clear;  // 2,0
key_r        = notch_r - key_clear;    // 1,0
key_cx       = notch_x0 + notch_w/2;   // 3,0 (duvar iç yüzünden)
key_y_off    = pcb_w/2 - notch_r;      // 11,5 (merkez hattından yay merkezi)
key_h        = 4.0;   // tabandan tırnak yüksekliği (PCB 1,6 + 2,4 tutuş)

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
mq2_hole_d    = 26;    // kapak üstü MQ-2 açıklığı (modül ölçüsü — değiştirme)
mq2_front_d   = 32;    // ön duvar yuvarlak MQ-2 açıklığı
mq2_front_z   = 22;    // ön açıklık merkez yüksekliği
mq2_bar_w     = 2.5;   // ön açıklıktaki dikey çubuk genişliği
mq2_bar_gap   = 5.0;   // çubuk merkezlerinin orta hattan uzaklığı
dht_hole_d    = 5.0;   // DHT11 yuvarlak delik çapı
dht_hole_gap  = 8.0;   // DHT11 delik merkezleri arası
led_hole_d    = 6.2;
led_ring_d    = 9.0;   // LED çevresi sade girinti çapı
led_ring_dep  = 1.0;
buz_hole_d    = 2.4;
buz_ring_r    = 6.0;   // buzzer delik halkası yarıçapı
logo_text     = "ASSET";
logo_size     = 9.0;
logo_depth    = 0.4;   // 0,20 mm katmanda 2 katman
logo_x        = 93;    // kapak ortası
logo_y        = 63;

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

// ── USB-C takviye bloğu + kılavuz tırnaklar ─────────────────────────────────
// Tırnak 2D profili = kart oyuğuyla eşleşen, her yönden 0,2 mm küçültülmüş
// "dil" (dikdörtgen gövde + R1,0 yuvarlak uç). +y tarafı:
module usb_key(side) {
    x0     = wall + notch_x0 + key_clear;        // kartın oyuk başlangıcı + boşluk
    y_wall = usb_cy + side * usb_slot_w/2;       // kanal yan duvarı (13,3)
    y_arc  = usb_cy + side * key_y_off;          // yay merkezi (11,5)
    y_ov   = y_wall + side * 0.3;                // bloğa 0,3 mm gömülür
    y0     = min(y_arc, y_ov);
    h      = abs(y_ov - y_arc);

    translate([x0, y0, floor_t])
        cube([key_w, h, key_h]);
    translate([wall + key_cx, y_arc, floor_t])
        cylinder(r=key_r, h=key_h);
}

module usb_dock() {
    // Blok + üstten açık kanal, ardından tırnaklar (kanal kesiminden sonra)
    difference() {
        translate([wall, usb_cy - usb_boss_w/2, floor_t])
            cube([usb_slot_d, usb_boss_w, usb_boss_h]);

        // Kanal — üstten tamamen açık (kart yukarıdan indirilir), içi boş
        translate([wall, usb_cy - usb_slot_w/2, floor_t - 0.05])
            cube([usb_slot_d + 1.0, usb_slot_w, usb_boss_h + 1.05]);
    }
    usb_key(1);
    usb_key(-1);
}

// ── Taban ───────────────────────────────────────────────────────────────────
module base() {
    difference() {
        union() {
            // Dış kabuk — içi oyulmuş
            difference() {
                rounded_box(outer_x, outer_y, floor_t + inner_z, corner_r);
                translate([wall, wall, floor_t])
                    rounded_box(inner_x, inner_y, inner_z + 1, corner_r - wall);
            }

            // 4 köşe vida kulesi (tepe noktası kapak düzlemine tam oturur)
            boss_positions() translate([0, 0, floor_t])
                cylinder(d=boss_d, h=inner_z);

            // USB-C takviye bloğu + oyuk kılavuz tırnakları
            usb_dock();
        }

        // Vida pilot delikleri (kör, tabana kadar inmez)
        boss_positions() translate([0,0,z_lid - pilot_depth])
            cylinder(d=pilot_d, h=pilot_depth + 1);

        // USB-C: duvar + takviye boyunca kablo/konnektör açıklığı
        translate([-1, usb_cy - usb_op_w/2, floor_t - 0.05])
            cube([wall + usb_slot_d + 1.2, usb_op_w, usb_op_h + 0.05]);

        // MQ-2 ön havalandırma — tek büyük yuvarlak açıklık + 2 dikey ince çubuk
        translate([mq2_x, wall + 1, mq2_front_z])
            rotate([90,0,0]) linear_extrude(height=wall + 2)
                difference() {
                    circle(d=mq2_front_d);
                    for (b=[-1,1])
                        translate([b*mq2_bar_gap - mq2_bar_w/2, -mq2_front_d])
                            square([mq2_bar_w, 2*mq2_front_d]);
                }

        // Dış çevre V gölge kanalı — 0,2 mm katman basamaklarıyla 45° profil
        // (her katmanda en fazla 0,2 mm içeri girinti → desteksiz, takılma yok)
        n_groove = round(groove_h / groove_step);
        for (i=[0:n_groove-1]) {
            t = (i + 0.5) / n_groove;
            d = groove_d * (1 - abs(2*t - 1));
            translate([-1, -1, groove_z + i*groove_step])
                difference() {
                    rounded_box(outer_x + 2, outer_y + 2, groove_step + 0.02, corner_r + 1);
                    translate([d + 1, d + 1, -0.05])
                        rounded_box(outer_x - 2*d, outer_y - 2*d,
                                    groove_step + 0.12, corner_r - d);
                }
        }
    }
}

// ── Kapak ───────────────────────────────────────────────────────────────────
module lid_solid() {
    // Alt basamak: tam boy (kapak oturma yüzeyi düz kalır)
    translate([0, 0, z_lid])
        rounded_box(outer_x, outer_y, lid_lower_t, corner_r);
    // Üst basamak: 1 mm içeriden girintili, sade çerçeve görünümü
    translate([lid_inset, lid_inset, z_lid + lid_lower_t])
        rounded_box(outer_x - 2*lid_inset, outer_y - 2*lid_inset,
                    lid_t - lid_lower_t, corner_r - lid_inset);
}

module lid() {
    difference() {
        lid_solid();

        // Vida geçiş delikleri + havşalar
        boss_positions() {
            translate([0,0,z_lid - 1]) cylinder(d=lid_clear_d, h=lid_t + 2);
            translate([0,0,z_lid + lid_t - cbore_depth])
                cylinder(d=cbore_d, h=cbore_depth + 1);
        }

        vent_cuts();

        // Gömme "ASSET" yazısı (dış ölçü 62 mm'de kalır)
        translate([logo_x, logo_y, z_lid + lid_t - logo_depth])
            linear_extrude(height=logo_depth + 0.5)
                text(logo_text, size=logo_size,
                     font="Liberation Sans:style=Bold",
                     halign="center", valign="center");
    }
}

// ── Delikler ────────────────────────────────────────────────────────────────
module vent_cuts() {
    z0 = z_lid - 1;
    h  = lid_t + 2;

    // MQ-2: sade geniş merkez deliği (modül ölçüsü Ø26 korunur)
    translate([mq2_x, mq2_y, z0]) cylinder(d=mq2_hole_d, h=h);

    // DHT11: üç temiz yuvarlak delik
    for (i=[-1:1])
        translate([dht_x + i*dht_hole_gap, dht_y, z0])
            cylinder(d=dht_hole_d, h=h);

    // LED deliği + sade çerçeve girintisi
    translate([led_x, led_y, z0]) cylinder(d=led_hole_d, h=h);
    translate([led_x, led_y, z_lid + lid_t - led_ring_dep])
        cylinder(d=led_ring_d, h=led_ring_dep + 1);

    // Buzzer: 8 delikli sade halka
    for (a=[0:45:315])
        translate([buz_x + buz_ring_r*cos(a), buz_y + buz_ring_r*sin(a), z0])
            cylinder(d=buz_hole_d, h=h);
}

// ── Görseller ───────────────────────────────────────────────────────────────
module assembled() {
    color([0.16, 0.18, 0.20]) base();   // antrasit
    color([0.74, 0.77, 0.80]) lid();    // açık gri
}

if (part == "base") color([0.16, 0.18, 0.20]) base();
if (part == "lid") color([0.74, 0.77, 0.80])
    translate([0, 0, -z_lid]) lid();  // baskı için z = 0…3
if (part == "assembly") assembled();
if (part == "exploded") {
    color([0.16, 0.18, 0.20]) base();
    color([0.74, 0.77, 0.80]) translate([0, 0, 35]) lid();
}
