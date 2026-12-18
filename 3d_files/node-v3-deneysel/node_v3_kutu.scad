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
//       2) DHT11 + buzzer için tek dikdörtgen havalandırma ızgarası
//          (30×5 mm dış zarf, 3×2 mm dikey bar, 4 slot)
//   • Kapakta sensör/havalandırma deliği YOK (yalnızca 4 M3 vida deliği)
//
// Delikler:
//   • Ön duvar (y=0): MQ-2 Ø24 (x=112) + DHT11/buzzer için tek ızgara
//     (x=126…156, z=19,5…24,5; 4 slot, 3 dikey bar); merkez z=22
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
inner_y = outer_y - 2*wall;           // 134
inner_z = outer_z - floor_t - lid_t;  // 56
z_lid   = floor_t + inner_z;          // 59 — kapağın oturduğu düzlem

// ── M3 vidalar (4 köşe) ─────────────────────────────────────────────────────
boss_d      = 8;      // vida kulesi çapı
pilot_d     = 2.6;    // M3 kendinden kılavuz pilot
pilot_depth = 12;
lid_clear_d = 3.3;    // kapak geçiş deliği
csk_d       = 6.9;    // M3 90° havşa
csk_depth   = (csk_d - lid_clear_d)/2;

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
notch_w      = 2.0;   // V1 STL yan oyuk ağız genişliği (2,5…4,5 mm)
notch_r      = 1.0;   // V1 yan oyuk yuvarlak dip yarıçapı
notch_x0     = 1.175; // USB ucu kenarından oyuk başlangıcı
key_clear    = 0.4;   // tırnak/oyuk boşluğu (esnek; kullanıcı zımpara yapmasın)
key_w        = notch_w - 2*key_clear;  // 1,2
key_r        = notch_r - key_clear;    // 0,6
key_cx       = notch_x0 + notch_w/2;   // 2,175 (duvar iç yüzünden)
notch_depth  = 2.27;
key_y_off    = pcb_w/2 - notch_depth/2;      // 11,572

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
//   DHT11 + buzzer ızgarası: x 126..156, z 19,5..24,5
//   (4 slot, 3×2 mm dikey bar; DHT11 x=133 ve buzzer x=147 arkada)

// ── Ön yüz açıklıkları ──────────────────────────────────────────────────────
front_z       = 22;    // üç açıklığın ortak merkez yüksekliği
mq2_front_x   = 112;
mq2_front_d   = 24;    // MQ-2 sensör başı geçiş açıklığı (baş Ø~19,5)
// DHT11 + buzzer için tek dikdörtgen ızgara: 30×5 mm dış zarf,
// 3 adet 2 mm dikey bar, 4 adet yuvarlak uçlu slot.
front_slots   = [[128,4],[136,8],[146,8],[154,4]]; // [merkez_x, slot_genişliği]
front_slot_h  = 6;
logo_text     = "Boli Bolingoli Mbombo";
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

// Ön duvarda (y=0) x-z düzleminde yuvarlak uçlu dikdörtgen açıklık.
module front_slot(cx, w, h, r=1.5) {
    translate([cx, wall + 1, front_z])
        rotate([90,0,0])
            linear_extrude(height=wall + 2)
                offset(r=r) offset(delta=-r) square([w, h], center=true);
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

            board_supports();

            // Micro-B takviye bloğu + oyuk kılavuz tırnakları
            usb_dock();
        }

        // Vida pilot delikleri (kör, tabana kadar inmez)
        boss_positions() translate([0,0,z_lid - pilot_depth])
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

        // Ön yüz (y=0): yalnızca üç açıklık, yan yana hafif aralıklarla
        // MQ-2 sensör başı — Ø24
        translate([mq2_front_x, wall + 1, front_z])
            rotate([90,0,0]) cylinder(d=mq2_front_d, h=wall + 2);
        // DHT11 + buzzer havalandırma ızgarası — tek büyük dikdörtgen çerçeve
        // (1 mm derinlik) + 4 slot / 3 dikey bar; "mapushane kapısı" görünümü.
        translate([126, -0.1, 19])
            cube([30, 1.1, 6]);
        for (s=front_slots) front_slot(s[0], s[1], front_slot_h);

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
            translate([0,0,z_lid + lid_t - csk_depth])
                cylinder(d1=lid_clear_d, d2=csk_d, h=csk_depth + 0.05);
        }

        // Kapakta sensör/havalandırma açıklığı yok; yalnızca gömme takım adı.

        // Gömme "Boli Bolingoli Mbombo" yazısı (dış ölçü 62 mm'de kalır)
        translate([logo_x, logo_y, z_lid + lid_t - logo_depth])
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
    translate([0, 0, -z_lid]) lid();  // baskı için z = 0…3
if (part == "assembly") assembled();
if (part == "exploded") {
    color([0.16, 0.18, 0.20]) base();
    color([0.74, 0.77, 0.80]) translate([0, 0, 35]) lid();
}
