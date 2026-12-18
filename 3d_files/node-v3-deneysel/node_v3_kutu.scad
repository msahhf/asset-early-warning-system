// AssetAydem Node — kutu v3 DENEYSEL v3 (USB-C ve anahtar yeri değiştirildi)
// İçi boş taban + vidalı kapak. USB-C kanalı öne (y=32), anahtar arkaya (y=88) alındı;
// anahtar USB-C açıklık seviyesine indirildi (z=12).
// İç yapı: 4 vida kulesi + USB-C tırnakları + kart destekleri ve köşe gussetleri.
// Ayak, breadboard tutucu, WAGO yuvası, kablo kanalı YOK.
//
// Sade tasarım vurguları (baskı süresini artırmayan, malzemeyi azaltan detaylar):
//   • Tabanda dış çevre boyunca 45° V gölge kanalı (1,2 mm derinlik, 2,4 mm yükseklik;
//     katman katman 0,2 mm basamaklarla kendinden destekli, z 55,3…57,7)
//   • Kapakta 1 mm basamaklı üst çerçeve (katmanlı, temiz görünüm)
//   • Kapak üstünde 0,4 mm gömme "Boli Bolingoli Mbombo" yazısı
//   • Ön duvarda yalnızca üç açıklık, yan yana hafif aralıklarla (aynı hizada):
//       1) MQ-2 sensör başı Ø24 (sensör başı dışarı çıkabilir)
//       2) DHT11 hava girişi — 12×4 mm yuvarlak uçlu dikdörtgen slot
//       3) Buzzer ses/hava çıkışı — 10×5 mm yuvarlak uçlu dikdörtgen slot
//   • Kapakta sensör/havalandırma deliği YOK (yalnızca 4 M3 vida deliği)
//
// Delikler:
//   • Ön duvar (y=0): MQ-2 Ø24 (x=112), DHT11 Ø8 (x=133), buzzer Ø10 (x=147),
//     hepsi z=22 merkezli; kenar aralıkları 5 mm
//   • USB-C duvar açıklığı (16 × 11, DENEYSEL kablo payı) + üstten açık 26,6 mm kanal (y=32)
//     + Deneyap Kart 1A v2'nin USB ucundaki iki yan oyuğa oturan kılavuz tırnaklar
//   • Güç anahtarı KCD1-B1 (19,2 × 13 mm) x=0 duvarında, y=88, z=12 (USB-C seviyesine indirildi)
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
csk_d       = 6.9;    // M3 90° havşa
csk_depth   = (csk_d - lid_clear_d)/2;

// ── USB-C kanalı + kılavuz tırnaklar (x=0 duvarı, DENEYSEL v3: y=32) ───────────
// Deneyap Kart 1A v2 resmî STEP ölçüsü (mm):
//   Kart 25,4 × 63,5 × 1,6; köşe R1.
//   USB ucundan 1,80…4,20 mm aralıkta, her iki yan kenardan 2,4 mm derinlikte
//   R1,2 yuvarlak dipli iki oyuk var (aynı oyuklar arka uçta da var; kutu
//   yalnızca USB ucundakileri tutar). Tırnaklar oyuğa 0,2 mm boşlukla girer.
usb_cy       = 32;    // DENEYSEL v3: öne alındı (sade 63; v2 88)
usb_slot_w   = 26.6;  // kanal genişliği (kart 25,4 + 0,6 boşluk/yan)
usb_slot_d   = 5.0;   // kanal derinliği (oyuk 4,2 mm'de bitiyor + pay)
usb_boss_w   = 34;    // duvar içi takviye bloğu genişliği
usb_boss_h   = 16;    // takviye yüksekliği (tabandan itibaren)
usb_op_w     = 16.0;  // DENEYSEL: kablo fişi payı (14 → 16 mm)
usb_op_h     = 11.0;  // DENEYSEL: kablo fişi payı (10 → 11 mm)
pcb_w        = 25.4;  // Deneyap Kart 1A v2 genişlik
pcb_t        = 1.6;   // PCB kalınlığı (alt yüz z=8.9, üst yüz z=10.5)
notch_w      = 2.4;   // yan oyuk ağız genişliği (kart uzunluğu boyunca)
notch_r      = 1.2;   // yan oyuk yuvarlak dip yarıçapı
notch_x0     = 1.8;   // USB ucu kenarından oyuk başlangıcı
key_clear    = 0.2;   // tırnak/oyuk boşluğu
key_w        = notch_w - 2*key_clear;  // 2,0
key_r        = notch_r - key_clear;    // 1,0
key_cx       = notch_x0 + notch_w/2;   // 3,0 (duvar iç yüzünden)
key_y_off    = pcb_w/2 - notch_r;      // 11,5 (merkez hattından yay merkezi)

// ── Güç anahtarı (KCD1-B1) — x=0 duvarı, arkada ve alçak ─────────────────────
// SPST rocker; gövde 19×13, dış bezel 21×15, panel kesimi 19×13 (bizde 19,2×13,2).
// DENEYSEL v3: anahtar y=88'e (arka tarafa), z=12'ye indirildi; dış geçiş
// z 5,4…18,6, iç yuva z 4,25…19,75 (tabanda ~1,25 mm duvar kalır; USB-C
// açıklığı z 3…14 ile aynı seviyede).
// USB-C kanalı y=32'ye alındı; kesimler arası ~56 mm boşluk var.
switch_w       = 19.2; // dış geçiş genişliği (gövde 19×13 + 0,2 mm tolerans)
switch_h       = 13.2; // dış geçiş yüksekliği
switch_lip     = 1.2;  // dış duvar dudak kalınlığı (snap tırnakları burada kilitlenir)
switch_recess_w = 21.5; // iç yuva genişliği (21×15 bezel/snap payı)
switch_recess_h = 15.5; // iç yuva yüksekliği
switch_y       = 88;   // kesim merkezi y (DENEYSEL v3: arkaya alındı)
switch_z       = 12;   // kesim merkezi z (USB-C seviyesine indirildi)
key_h        = 7.5;   // z=3..10.5; kart PCB üstüne kadar iner, pinler yukarı bakar

// ── Açıklık merkezleri — ön duvar (y=0), mm ─────────────────────────────────
// Önerilen iç yerleşim (README'de tablo var):
//   Deneyap kart: x 3..66,5  y 19,3..44,7 (USB ucu x=3 duvarına girer; DENEYSEL v3)
//   Küçük breadboard 82×55: x 90..172  y 4..59
//   MQ-2 modülü breadboard üstünde: sensör merkezi (112, 30)
//   DHT11 breadboard üstünde: merkez (150, 30)
//   Buzzer (160, 50)
//   Pil (Micron 103450 50×34): x 28..78  y 75..109 (anahtar gövdesinden 5 mm uzak)
//   3× WAGO klemens: x 83..143  y 88..118 (kartın sağında, çakışmaz)
// Ön yüzdeki üç açıklık yan yana ve aynı z hizasında; kenar aralıkları 5 mm:
//   MQ-2  Ø24, x 100..124 (merkez 112)
//   DHT11 12×4 slot, x 127..139 (merkez 133)
//   Buzzer 10×5 slot, x 142..152 (merkez 147)

// ── Ön yüz açıklıkları ──────────────────────────────────────────────────────
front_z       = 22;    // üç açıklığın ortak merkez yüksekliği
mq2_front_x   = 112;
mq2_front_d   = 24;    // MQ-2 sensör başı geçiş açıklığı (baş Ø~19,5)
dht_front_x   = 133;
dht_front_w   = 12;    // DHT11 hava girişi — yuvarlak uçlu dikdörtgen slot
dht_front_h   = 4;
buz_front_x   = 147;
buz_front_w   = 10;    // buzzer ses/hava çıkışı — yuvarlak uçlu dikdörtgen slot
buz_front_h   = 5;
logo_text     = "Boli Bolingoli Mbombo";
logo_size     = 8.0;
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

// Ön duvarda (y=0) x-z düzleminde yuvarlak uçlu dikdörtgen açıklık.
module front_slot(cx, w, h) {
    translate([cx, wall + 1, front_z])
        rotate([90,0,0])
            linear_extrude(height=wall + 2)
                hull() {
                    translate([-(w-h)/2, 0]) circle(d=h);
                    translate([ (w-h)/2, 0]) circle(d=h);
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

// Kart destekleri: yalnızca iki ön raf; PCB altı z=8.9.
// Orta alan boş bırakılır (kullanıcı isteği); kart arkası serbest cantilever.
module board_supports() {
    translate([3,18.5,6.9]) cube([5,3.8,2]);
    translate([3,41.7,6.9]) cube([5,3.8,2]);
}

// İç tarafa bakan, 2 mm kalınlıklı dikey gussetler.
// Boss yüzeyinde 10 mm yüksek; boss yüzeyinden 8 mm dışarıda sıfıra iner.
// İlk 4 mm boss silindirinin içinde kalır (birleşme için), dışarıda görünen
// kısım 10 mm yüksekliğinde üçgen bir takviyedir.
module rib_x(len, h=10, t=2) {
    sign = len < 0 ? -1 : 1;
    L = abs(len);
    br = boss_d/2;
    rotate([90,0,0])
        linear_extrude(height=t, center=true)
            polygon([[0,0],[0,h],[sign*br,h],[sign*(br+L),0]]);
}

module boss_gussets() {
    // [x, y, dx, dy, x_rib_len, y_rib_len]
    // (8,8) köşesinin +y rib'i kartın sol kenarına (y=19,3) çarpmaması için
    // 8 mm yerine 6 mm dışa uzatılır; uç y=18'de kalır (1,3 mm boşluk).
    for (p=[[8,8,1,1,8,6],[178,8,-1,1,8,8],
            [8,118,1,-1,8,8],[178,118,-1,-1,8,8]]) {
        // X yönündeki rib (gusset düzlemi XZ, kalınlık Y).
        translate([p[0],p[1],floor_t]) rib_x(p[2]*p[4]);
        // Y yönündeki rib (aynı kesit 90° döndürülmüş).
        translate([p[0],p[1],floor_t]) rotate([0,0,90]) rib_x(p[3]*p[5]);
    }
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
            boss_gussets();

            // USB-C takviye bloğu + oyuk kılavuz tırnakları
            usb_dock();
        }

        // Vida pilot delikleri (kör, tabana kadar inmez)
        boss_positions() translate([0,0,z_lid - pilot_depth])
            cylinder(d=pilot_d, h=pilot_depth + 1);

        // USB-C: duvar + takviye boyunca kablo/konnektör açıklığı
        translate([-1, usb_cy - usb_op_w/2, floor_t - 0.05])
            cube([wall + usb_slot_d + 1.2, usb_op_w, usb_op_h + 0.05]);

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
        // DHT11 hava girişi — 12×4 mm yuvarlak uçlu slot
        front_slot(dht_front_x, dht_front_w, dht_front_h);
        // Buzzer ses/hava çıkışı — 10×5 mm yuvarlak uçlu slot
        front_slot(buz_front_x, buz_front_w, buz_front_h);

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
