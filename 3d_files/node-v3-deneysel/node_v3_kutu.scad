// AssetAydem Node — kutu v3 DENEYSEL v3 (Micro-B ve anahtar yeri değiştirildi)
// İçi boş taban + vidalı kapak. Micro-B kanalı öne (y=38), anahtar arkaya (y=88) alındı;
// anahtar Micro-B açıklık seviyesine indirildi (z=12).
// İç yapı: 4 vida kulesi + Micro-B tırnakları + iki ön kart desteği.
// Ayak, breadboard tutucu, WAGO yuvası, kablo kanalı YOK.
//
// Sade tasarım vurguları (baskı süresini artırmayan, malzemeyi azaltan detaylar):
//   • Tabanda dış çevre boyunca 45° V gölge kanalı (1,2 mm derinlik, 2,4 mm yükseklik;
//     katman katman 0,2 mm basamaklarla kendinden destekli, z 55,3…57,7)
//   • Kapakta 1 mm basamaklı üst çerçeve (katmanlı, temiz görünüm)
//   • Kapak üstünde 0,4 mm gömme "Boli Bolingoli Mbombo" yazısı
//   • Ön duvarda yalnızca üç açıklık, yan yana hafif aralıklarla (aynı hizada):
//       1) MQ-2 sensör başı Ø24 (sensör başı dışarı çıkabilir)
//       2) DHT11 + buzzer için tek büyük dikdörtgen havalandırma ızgarası
//          (32×22 mm, 3 adet 2 mm dikey bar)
//   • Kapakta sensör/havalandırma deliği YOK (yalnızca 4 M3 vida deliği)
//
// Delikler:
//   • Ön duvar (y=0): MQ-2 Ø24 (x=112) + DHT11/buzzer için tek büyük
//     dikdörtgen ızgara (x=128…160, z=13…35; 3 dikey bar)
//   • Micro-B duvar açıklığı (16 × 11, DENEYSEL kablo payı) + üstten açık 26,6 mm kanal (y=38)
//     + Deneyap Kart 1A V1'nin USB ucundaki iki yan oyuğa oturan kılavuz tırnaklar
//   • Güç anahtarı KCD1-B1 (19,2 × 13 mm) x=0 duvarında, y=88, z=12 (Micro-B seviyesine indirildi)
//   • M3 vida delikleri (4 köşe)
//
// Tüm dış ölçüler tam sayı mm. Deneyap kart yatay (pimler yukarı) monte edilir.
// Kart, kapak açıkken yukarıdan kanala indirilir; kılavuz tırnaklar kartın
// Micro-B ucundaki oyuklara girer (STEP'ten ölçüldü, bkz. USB bölümü).
// Önerilen baskı: PETG, 0,4 mm nozul, 0,20 mm katman, 3 duvar, %15–20 dolgu.

part = "assembly"; // "base" | "lid" | "assembly" | "exploded"

// ── Dış ölçüler — tam sayı mm ───────────────────────────────────────────────
outer_x  = 186;   // uzunluk
outer_y  = 140;   // genişlik / derinlik
outer_z  = 62;    // toplam yükseklik
wall     = 3;     // yan duvar kalınlığı
floor_t  = 3;     // taban kalınlığı
lid_plate_t = 2.5; // q-hub gibi kapak üst plakası (tam dış ölçü)
lid_lip_h   = 3.0; // içe giren dudak yüksekliği
lid_gap     = 0.5; // dudak–iç duvar boşluğu
lid_lip_wall= 2.0; // dudak et kalınlığı
corner_r = 6;     // dış köşe yarıçapı

// ── Sade tasarım rötuşları (dış ölçüyü değiştirmez) ─────────────────────────
groove_d    = 1.2;
groove_z    = 55.3;
groove_h    = 2.4;
groove_step = 0.2;

inner_x = outer_x - 2*wall;           // 180
inner_y = outer_y - 2*wall;           // 134
z_lid   = outer_z - lid_plate_t;      // 59.5 — taban üst kotu / plaka alt kotu
inner_z = z_lid - floor_t;            // 56.5
lid_lip_bottom = z_lid - lid_lip_h;   // 56.5 — dudak alt kotu
boss_top_z = lid_lip_bottom - 0.5;    // 56.0 — q-hub gibi dudak altından 0.5 mm aşağıda

// ── M3 vidalar (4 köşe) — q-hub tarzı içine göçmeli ──────────────────────────
boss_d      = 8;      // vida kulesi çapı
pilot_d     = 2.6;    // M3 kendinden kılavuz pilot
pilot_depth = 12;
lid_clear_d = 3.3;    // kapak geçiş deliği
cbore_d     = 6.9;    // vida başı gömme cebi (q-hub: Ø6.94)
cbore_depth = 1.87;   // gömme derinliği (q-hub: 1.87 mm)

// ── Micro-B kanalı + kılavuz tırnaklar (x=0 duvarı, DENEYSEL v3: y=38) ───────────
// Deneyap Kart 1A V1 resmî STEP ölçüsü (mm):
//   Kart 25,414 × 63,5 × 1,6; köşe R1.
//   USB ucundan 1,05…3,30 mm aralıkta, her iki yan kenardan 2,27 mm derinlikte
//   R1,125 yuvarlak dipli iki oyuk var (aynı oyuklar arka uçta da var; kutu
//   yalnızca USB ucundakileri tutar). Tırnaklar oyuğa 0,4 mm/yan boşlukla girer.
usb_cy       = 38;    // DENEYSEL v3: ön köşe vidasından uzaklaştırıldı (32 → 38)
usb_slot_w   = 26.6;  // kanal genişliği (kart 25,4 + 0,6 boşluk/yan)
usb_slot_d   = 5.0;   // kanal derinliği (oyuk 4,2 mm'de bitiyor + pay)
usb_boss_w   = 34;    // duvar içi takviye bloğu genişliği
usb_boss_h   = 21;    // takviye yüksekliği (tabandan itibaren)
usb_op_w     = 13.0;  // Micro-B fiş/overmold payı
usb_op_h     = 7.5;   // Micro-B fiş/overmold payı
usb_recess_w = 18.0;  // dış çevre cebi (duvarı 1.5 mm'ye inceltir)
usb_recess_h = 13.0;
usb_recess_d = 1.5;
pcb_w        = 25.414;  // Deneyap Kart 1A V1 genişlik
pcb_t        = 1.6;   // PCB kalınlığı (alt yüz z=12.9, üst yüz z=14.5)
notch_w      = 2.25;  // V1 resmi ölçü: USB ucundan 1.05..3.30 mm aralık
notch_r      = 1.125; // V1 resmi ölçü: R1.125 yuvarlak dip
notch_x0     = 1.05;  // USB ucu kenarından oyuk başlangıcı
key_clear    = 0.4;   // tırnak/oyuk boşluğu (0.4 mm/yan)
key_w        = notch_w - 2*key_clear;  // 1,45
key_r        = notch_r - key_clear;    // 0,725
key_cx       = notch_x0 + notch_w/2;   // 2,175 (duvar iç yüzünden; merkez aynı)
notch_depth  = 2.27;
key_y_off    = pcb_w/2 - notch_depth + notch_r; // 11,562 (yay merkezi)

// ── Güç anahtarı (KCD1-B1) — x=0 duvarı, arkada ve alçak ─────────────────────
// SPST rocker; gövde 19×13, dış bezel 21×15, panel kesimi 19×13 (bizde 19,2×13,2).
// DENEYSEL v3: anahtar y=88'e (arka tarafa), z=12'ye indirildi; dış geçiş
// z 5,4…18,6, iç yuva z 4,25…19,75 (tabanda ~1,25 mm duvar kalır; Micro-B
// açıklığı z 3…14 ile aynı seviyede).
// Micro-B kanalı y=38'e alındı; anahtar kesimi ile arasında ~23 mm boşluk var.
switch_w       = 19.6; // dış geçiş genişliği (gövde 19×13 + 0,2 mm tolerans)
switch_h       = 13.6; // dış geçiş yüksekliği
switch_lip     = 1.2;  // dış duvar dudak kalınlığı (snap tırnakları burada kilitlenir)
switch_recess_w = 21.5; // iç yuva genişliği (21×15 bezel/snap payı)
switch_recess_h = 15.5; // iç yuva yüksekliği
switch_y       = 88;   // kesim merkezi y (DENEYSEL v3: arkaya alındı)
switch_z       = 12;   // kesim merkezi z (Micro-B seviyesine indirildi)
key_h        = 11.5;   // z=3..14.5; kart PCB üstüne kadar iner, pinler yukarı bakar

// ── Açıklık merkezleri — ön duvar (y=0), mm ─────────────────────────────────
// Önerilen iç yerleşim (README'de tablo var):
//   Deneyap kart: x 3..66,5  y 25,3..50,7 (USB ucu x=3 duvarına girer; DENEYSEL v3)
//   Küçük breadboard 82×55: x 90..172  y 4..59
//   MQ-2 modülü breadboard üstünde: sensör merkezi (112, 30)
//   DHT11 breadboard üstünde: merkez (150, 30)
//   Buzzer (160, 50)
//   Pil (Micron 103450 50×34): x 28..78  y 75..109 (anahtar gövdesinden 5 mm uzak)
//   3× WAGO klemens: x 83..143  y 98..128 (arka servis payı ~9 mm)
// Ön yüzdeki üç açıklık yan yana ve aynı z hizasında; kenar aralıkları 5 mm:
//   MQ-2  Ø24, x 100..124 (merkez 112)
//   DHT11 + buzzer ızgarası: x 128..160, z 13..35
//   (3×2 mm dikey bar; DHT11 x=133 ve buzzer x=147 arkada)

// ── Ön yüz açıklıkları ──────────────────────────────────────────────────────
// Breadboard (830 delik) kutu tabanı üzerinde duruyor:
//   taban üstü z = floor_t = 3 mm
//   breadboard üstü z = 3 + bb_t = 11.5 mm (bb_t = 8,5 mm; ölçülürse düzelt)
// MQ-2 bacakları breadboard dayanığında, sensör başı merkezi breadboard üstünden
// mq2_head_center_above_bb mm yüksekteyse (TAHMİN = 10,5 mm, kalibre et):
//   mq2_front_z = floor_t + bb_t + mq2_head_center_above_bb ≈ 22 mm
bb_t                          = 8.5;       // breadboard kalınlığı (mm)
mq2_head_center_above_bb      = 10.5;      // TAHMİNI: MQ-2 baş merkezi / breadboard üstü (mm)
mq2_front_z                   = floor_t + bb_t + mq2_head_center_above_bb; // ≈22
front_z                       = mq2_front_z; // DHT11/ızgara yüksekliği ayrı
mq2_front_x                   = 103;       // ızgara genişleyince 1 mm sola alındı; boşluk yine 16 mm
mq2_front_d                   = 21;        // Ø22'de alt pim delik kenarına 0.3 mm kalıyordu; Ø21 ile boşluk ~0.8 mm (qhub görünümü)
// MQ-2 tutma pimleri — q-hub gerçek ölçüsü (q-hub_1.STL'den):
// Ø2.8 mm, içe doğru 4.59 mm; açıklık merkezine göre dx=±7.65,
// dikey ofset: alt -10.15, üst +17.15 (q-hub'da desen merkezi +3.5 mm yukarıda)
mq2_post_d     = 2.8;
mq2_post_len   = 4.59;
mq2_post_dx    = 7.65;
mq2_post_dz_low= 10.15;  // alt çift yuvarlak başa yakın (headerlar yukarıda)
mq2_post_dz_up = 17.15;  // üst çift başlıktan uzak
logo_text                     = "Boli Bolingoli Mbombo";
logo_size     = 8.0;
logo_depth    = 0.4;   // 0,20 mm katmanda 2 katman
logo_x        = 93;    // kapak ortası
logo_y        = 70;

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

// ── Micro-B takviye bloğu + kılavuz tırnaklar ─────────────────────────────────
// Tırnak 2D profili = V1 oyuğuyla eşleşen, her yönden 0,4 mm küçültülmüş
// "dil" (dikdörtgen gövde + R0,6 yuvarlak uç). +y tarafı:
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

// Kart destekleri: yalnızca iki ön raf; PCB altı z=12.9.
// Orta alan boş bırakılır (kullanıcı isteği); kart arkası serbest cantilever.
module board_supports() {
    translate([3,24.5,10.9]) cube([5,3.8,2]);
    translate([3,47.7,10.9]) cube([5,3.8,2]);
}

// MQ-2 tutma pimleri: ön iç duvardan (y=wall) içe doğru, q-hub ölçüsünde.
module mq2_posts() {
    for (sx=[-1,1]) {
        translate([mq2_front_x + sx*mq2_post_dx, wall, mq2_front_z - mq2_post_dz_low])
            rotate([-90,0,0]) cylinder(d=mq2_post_d, h=mq2_post_len);
        translate([mq2_front_x + sx*mq2_post_dx, wall, mq2_front_z + mq2_post_dz_up])
            rotate([-90,0,0]) cylinder(d=mq2_post_d, h=mq2_post_len);
    }
}

// Izgara barları: 3 adet 2 mm dikey bar, z=12..36; 4 eşit bölme (her biri 5 mm).
// x=130..156: 4×5 + 3×2 = 26 mm; bar merkezleri 136 / 143 / 150.
module front_grille_bars() {
    for (x=[136.0, 143.0, 150.0])
        translate([x, 0, 12]) cube([2, wall, 24]);
}

// ── Taban ───────────────────────────────────────────────────────────────────
module base() {
    difference() {
        union() {
            // Dış kabuk — üstte açık; kapak plakası üstüne oturur, dudak içine girer
            difference() {
                rounded_box(outer_x, outer_y, z_lid, corner_r);
                translate([wall, wall, floor_t])
                    rounded_box(inner_x, inner_y, inner_z + 1, corner_r - wall);
            }

            // 4 köşe vida kulesi — dudak altından 0.5 mm aşağıda
            boss_positions() translate([0, 0, floor_t])
                cylinder(d=boss_d, h=boss_top_z - floor_t);

            board_supports();

            // Micro-B takviye bloğu + oyuk kılavuz tırnakları
            usb_dock();

            // MQ-2 tutma pimleri (iç ön duvar)
            mq2_posts();
        }

        // Vida pilot delikleri (kör, tabana kadar inmez)
        boss_positions() translate([0,0,boss_top_z - pilot_depth])
            cylinder(d=pilot_d, h=pilot_depth + 1);

        // Micro-B: duvar + takviye boyunca kablo/konnektör açıklığı
        translate([-1, usb_cy - usb_op_w/2, 8.125])
            cube([wall + usb_slot_d + 1.2, usb_op_w, usb_op_h + 0.05]);
        // Micro-B dış çevre cebi: duvarı 1.5 mm'ye inceltir; fiş ucu
        // konnektöre rahat yetişir (q-hub'daki manuel inceltme sorunu).
        translate([-0.1, usb_cy - usb_recess_w/2, 11.925 - usb_recess_h/2])
            cube([usb_recess_d + 0.1, usb_recess_w, usb_recess_h]);

        // Güç anahtarı (KCD1-B1): x=0 duvarında, arkada (y=88), alçak (z=12).
        // Dış geçiş 19,2×13,2 mm; 1,2 mm dış dudak. 21×15 mm bezel dış yüzeye
        // oturur; içerideki 21,5×15,5×1,8 mm yuva snap tırnaklarının kilitlemesini
        // sağlar. Böylece anahtar dışarıdan sokulur, dış yüzeyde durur.
        translate([-0.5, switch_y - switch_w/2, switch_z - switch_h/2])
            cube([switch_lip + 0.5, switch_w, switch_h]);
        translate([switch_lip, switch_y - switch_recess_w/2, switch_z - switch_recess_h/2])
            cube([wall - switch_lip + 0.5, switch_recess_w, switch_recess_h]);

        // Ön yüz (y=0): MQ-2 Ø22 + kısaltılmış ızgara
        // MQ-2 sensör başı — Ø22 (x=112, z=22); 4 tutma pimi iç duvarda (mq2_posts)
        translate([mq2_front_x, wall + 1, front_z])
            rotate([90,0,0]) cylinder(d=mq2_front_d, h=wall + 2);
        // DHT11 + buzzer ızgarası — yükseklik 22 mm, x 26 mm; 4 eşit bölme (5 mm)
        // 3 adet 2 mm dikey bar z 12…36 (bar merkezleri 136/143/150).
        translate([130, -1, 13])
            cube([26, wall + 2, 22]);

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
    front_grille_bars();
}

// ── Kapak (q-hub tarzı: tam boy üst plaka + içe giren dudak) ───────────────
module lid_solid() {
    // Üst plaka: tam dış ölçü (186×140), z=59.5…62 — dışarıda boşluk/taşma yok
    translate([0, 0, z_lid])
        rounded_box(outer_x, outer_y, lid_plate_t, corner_r);
    // İçe giren dudak çerçevesi: 179×133, z=56.5…59.5
    lip_x = inner_x - 2*lid_gap;
    lip_y = inner_y - 2*lid_gap;
    lip_r = corner_r - wall - lid_gap;
    lip_in_x = lip_x - 2*lid_lip_wall;
    lip_in_y = lip_y - 2*lid_lip_wall;
    lip_in_r = max(1, lip_r - lid_lip_wall);
    translate([(outer_x - lip_x)/2, (outer_y - lip_y)/2, lid_lip_bottom])
        difference() {
            rounded_box(lip_x, lip_y, lid_lip_h, lip_r);
            translate([lid_lip_wall, lid_lip_wall, -0.01])
                rounded_box(lip_in_x, lip_in_y, lid_lip_h + 0.02, lip_in_r);
        }
}

module lid() {
    difference() {
        lid_solid();

        // Vida geçiş delikleri + q-hub tarzı gömme cebi
        boss_positions() {
            translate([0,0,z_lid - 0.1])
                cylinder(d=lid_clear_d, h=lid_plate_t + 0.2);
            translate([0,0,outer_z - cbore_depth])
                cylinder(d=cbore_d, h=cbore_depth + 0.1);
        }

        // Gömme "Boli Bolingoli Mbombo" yazısı
        translate([logo_x, logo_y, outer_z - logo_depth])
            linear_extrude(height=logo_depth + 0.5)
                text(logo_text, size=logo_size,
                     font="Liberation Sans:style=Bold",
                     halign="center", valign="center");
    }
}

// ── Görseller ───────────────────────────────────────────────────────────────
module assembled() {
    color([0.16, 0.18, 0.20]) base();   // antrasit
    color([0.74, 0.77, 0.80]) lid();    // açık gri
}

if (part == "base") color([0.16, 0.18, 0.20]) base();
if (part == "lid") color([0.74, 0.77, 0.80])
    // Desteksiz, yüzüstü baskı: üst plaka yatağa, dudak yukarı bakar (z=0…5,5)
    translate([0, outer_y, outer_z]) rotate([180,0,0]) lid();
if (part == "assembly") assembled();
if (part == "exploded") {
    color([0.16, 0.18, 0.20]) base();
    color([0.74, 0.77, 0.80]) translate([0, 0, 35]) lid();
}
