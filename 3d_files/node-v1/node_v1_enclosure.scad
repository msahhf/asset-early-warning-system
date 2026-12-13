// AssetAydem Node v1 enclosure — parametric OpenSCAD source
// Units: mm. Target: Deneyap Kart 1A v1 (ESP32-D0WD-V3), one design for two nodes.
// Component positions follow docs/devre-tasarimi/BREADBOARD_LAYOUT.md; uncertain
// component envelopes are deliberately clearance-biased and listed in DESIGN_NOTES.md.

part = "assembly"; // "base", "lid", "inside", "assembly", "exploded"

// ── Case and print clearances ────────────────────────────────────────────────
inner_x = 211;
inner_y = 124;
inner_z = 45;
wall = 2.4;
floor_t = 2.4;
lid_t = 2.4;
lid_skirt_h = 5.0;
lid_gap = 0.35;            // per-side skirt clearance
lid_skirt_t = 1.4;
corner_r = 5;
pilot_d = 2.6;             // M3 self-tapping screw pilot
lid_clear_d = 3.3;
boss_d = 8.0;

// ── Board / verified supplier model envelope ────────────────────────────────
board_l = 63.50;           // Deneyap official v1 drawing/STEP
board_w = 25.40;
board_h = 15.70;
board_x = 2.5;             // Micro-USB end faces the left wall opening
board_y = 81.5;
board_z = 11.2;             // STEP datum: lowest header tails end near z=-10 mm
board_rail_w = 1.6;
board_rest_z = board_z-1.6; // official PCB slab is ~1.6 mm thick
antenna_clear_x = 15;        // Keep non-metallic void past ESP32 PCB antenna end

// ── Breadboard (classic 830-point reference model + fit allowance) ──────────
bb_l = 165.1;               // BusBoard BB830 data-sheet example
bb_w = 54.6;
bb_h = 8.5;
bb_clear = 2.5;
bb_x = 13;
bb_y = 11.5;
bb_bay_l = 170.5;            // accommodates common 163–170 mm variants
bb_bay_w = 60.0;
bb_bay_z = 1.0;
bb_tie_x1 = 38;
bb_tie_x2 = 154;

// Layout-local component centers (derived from the repository's hole map).
mq2_x = bb_x + 21;
mq2_y = bb_y + 20;
dht_x = bb_x + 71;
dht_y = bb_y + 28;
led_x = bb_x + 123;
led_y = bb_y + 33;
buzzer_x = bb_x + 138;
buzzer_y = bb_y + 35;

// ── Other hardware ──────────────────────────────────────────────────────────
mq2_l = 45;                  // 40×21 mm Waveshare board + clearance; variant unverified
mq2_w = 27;
mq2_total_h = 35;            // conservative head / pin envelope; variant unverified
dht_l = 16;                  // bare DHT11 body envelope with clearance
dht_w = 20;
dht_total_h = 12;
active_buzzer_d = 16;        // adjustable bay for common 12 mm 2-pin active buzzer
active_buzzer_h = 14;        // actual buzzer model remains unverified
px_l = 56;                   // PX103450 pouch + PCM/cable slack allowance
px_w = 38;
px_h = 14;
px_x = 88;
px_y = 78;
wago_body_x = 18.3;          // WAGO 221-415 official CAD: 29.8×18.3×8.15
wago_body_y = 29.8;
wago_body_z = 8.15;
wago_pocket_x = 19.6;
wago_pocket_y = 31.2;
wago_x0 = 149;
wago_pitch = 20.7;
wago_y = 77.5;
led_hole_d = 6.2;            // 5 mm LED + print clearance
led_tube_id = 7.2;
led_tube_od = 10;
led_tube_h = 21;

$fn = 48;

case_l = inner_x + 2*wall;
case_w = inner_y + 2*wall;
bb_tray_l = bb_bay_l;
bb_tray_w = bb_bay_w;

module rounded_box(x,y,z,r) {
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
    for (p=[[6,6],[inner_x-6,6],[6,inner_y-6],[inner_x-6,inner_y-6]])
        translate([p[0],p[1],0]) children();
}

module screw_bosses() {
    boss_positions() cylinder(d=boss_d,h=inner_z-2);
}

module breadboard_supports() {
    // Low perimeter guides leave the breadboard holes and wiring accessible.
    translate([bb_x,bb_y,0]) {
        cube([bb_tray_l,1.4,2.2]);
        translate([0,bb_tray_w-1.4,0]) cube([bb_tray_l,1.4,2.2]);
        cube([1.4,bb_tray_w,2.2]);
        translate([bb_tray_l-1.4,0,0]) cube([1.4,bb_tray_w,2.2]);
    }
    // Two reusable cable-tie slots secure different 830-point board variants.
    for (x=[bb_tie_x1,bb_tie_x2]) for (y=[bb_y-0.8,bb_y+bb_tray_w-1.2])
        translate([x,y,-0.1]) cube([3.2,2.0,floor_t+0.4]);
}

module card_cradle() {
    // Edge rails hold the v1 board without relying on undocumented screw holes.
    // Rails have narrow contact surfaces and keep the soldered-pin area open.
    for (y=[board_y+3.8, board_y+board_w-5.4]) {
        translate([board_x+5,y,0]) cube([board_l-10,board_rail_w,board_rest_z-0.2]);
        translate([board_x+5,y-0.2,board_rest_z-0.2]) cube([board_l-10,board_rail_w+0.4,0.4]);
    }
    // Side guides sit just outside the PCB edges and keep it from sliding laterally.
    for (y=[board_y-1.2,board_y+board_w+0.1])
        translate([board_x+4,y,0]) cube([board_l-8,1.1,board_rest_z+1.5]);
    // Keep non-metallic space beyond the antenna end; no WAGO or battery is there.
}

module battery_cradle() {
    // Non-compressing tray for the 52×34×10.2 mm PX103450 pack envelope.
    // Low end/side guides prevent sliding; no clip presses the pouch cell.
    translate([px_x,px_y,0]) {
        cube([px_l,1.6,2.0]);
        translate([0,px_w-1.6,0]) cube([px_l,1.6,2.0]);
        cube([1.6,px_w,2.0]);
        translate([px_l-1.6,0,0]) cube([1.6,px_w,2.0]);
        // Cable exit scallop, rounded to avoid a sharp bend at the pack leads.
        translate([px_l-1,px_w/2,0]) rotate([0,0,90]) slot_x(14,4,2.0);
    }
}

module wago_wells() {
    for (i=[0:2]) {
        x=wago_x0+i*wago_pitch;
        translate([x,wago_y,0]) {
            // Open-top shallow retaining frame: levers and wire ports stay reachable.
            cube([wago_pocket_x,1.2,2.4]);
            translate([0,wago_pocket_y-1.2,0]) cube([wago_pocket_x,1.2,2.4]);
            cube([1.2,wago_pocket_y,2.4]);
            translate([wago_pocket_x-1.2,0,0]) cube([1.2,wago_pocket_y,2.4]);
        }
    }
}

module wire_guides() {
    // Rounded, low guides around the six-millimetre cross-bay jumper corridor.
    for (x=[28,48,68,87])
        translate([x,73.3,0]) cube([2.0,5.5,2.0]);
    // Battery-to-WAGO lead channel, with no sharp corners.
    translate([145.5,px_y+10,0]) cube([2.0,14,2.0]);
}

module vent_cuts() {
    // MQ-2 top opening: wide air path around the hot metal head.
    translate([mq2_x,mq2_y,-1]) cylinder(d=25,h=lid_t+2);
    for (a=[-1,1]) for (b=[-1,1])
        translate([mq2_x+a*15,mq2_y+b*12,-1]) rotate([0,0,90]) slot_x(11,2.6,lid_t+2);

    // Separate DHT intake/outlet slots, away from the MQ-2 heater.
    for (i=[-2:2])
        translate([dht_x+i*4,dht_y,-1]) rotate([0,0,90]) slot_x(13,2.2,lid_t+2);

    // Acoustic grille above the active buzzer position on the breadboard.
    for (ix=[-2:2]) for (iy=[-1:1])
        translate([buzzer_x+ix*3.2,buzzer_y+iy*3.2,-1]) cylinder(d=2.1,h=lid_t+2);

    // LED light outlet.
    translate([led_x,led_y,-1]) cylinder(d=led_hole_d,h=lid_t+2);
}

module base() {
    difference() {
        union() {
            difference() {
                translate([-wall,-wall,-floor_t]) rounded_box(case_l,case_w,inner_z+floor_t,corner_r);
                translate([0,0,0]) cube([inner_x,inner_y,inner_z+1]);
            }
            screw_bosses();
            breadboard_supports();
            card_cradle();
            battery_cradle();
            wago_wells();
            wire_guides();
        }
        // Blind M3 self-tapping pilots begin under the lid and do not pierce the floor.
        boss_positions() translate([0,0,inner_z-11]) cylinder(d=pilot_d,h=13);

        // Deneyap Kart 1A v1 micro-USB wall access (opening is intentionally generous).
        translate([-wall-0.1,board_y+board_w/2-8.5,board_z+1.0])
            cube([wall+0.3,17,9.5]);

        // MQ-2 receives side airflow as well as the top opening.
        for (i=[0:5])
            translate([mq2_x-12+i*5,-wall-0.1,14]) cube([2.8,wall+0.3,18]);
    }
}

module lid() {
    difference() {
        union() {
            translate([-wall,-wall,0]) rounded_box(case_l,case_w,lid_t,corner_r);
            // Continuous shallow alignment skirt; clearance is parameterized.
            translate([lid_gap,lid_gap,-lid_skirt_h])
                difference() {
                    cube([inner_x-2*lid_gap,inner_y-2*lid_gap,lid_skirt_h]);
                    translate([lid_skirt_t,lid_skirt_t,-0.1])
                        cube([inner_x-2*lid_gap-2*lid_skirt_t,
                              inner_y-2*lid_gap-2*lid_skirt_t,lid_skirt_h+0.2]);
                }
            // LED light pipe keeps the 5 mm indicator visible from the cover.
            translate([led_x,led_y,-led_tube_h])
                difference() {
                    cylinder(d=led_tube_od,h=led_tube_h+lid_t);
                    translate([0,0,-0.1]) cylinder(d=led_tube_id,h=led_tube_h+lid_t+0.2);
                }
        }
        boss_positions() translate([0,0,-0.1]) cylinder(d=lid_clear_d,h=lid_t+0.2);
        vent_cuts();
    }
}

// ── Simplified visual components for layout renders only (not exported as STLs) ──
module breadboard_proxy() {
    color([0.87,0.88,0.84]) translate([bb_x,bb_y,bb_bay_z]) cube([bb_l,bb_w,bb_h]);
}

module board_proxy() {
    // Official STEP is included beside this source; this envelope is used in OpenSCAD renders.
    color([0.05,0.42,0.25])
        translate([board_x,board_y+board_w,board_z-1.6]) rotate([0,0,-90])
            cube([board_w,board_l,1.6]);
    color([0.05,0.17,0.12])
        translate([board_x+28.5,board_y+2.7,board_z]) cube([31.4,18,3.3]);
    // USB body shown at the left wall; antenna keep-out remains empty at the far end.
    color([0.68,0.70,0.72]) translate([board_x-1.8,board_y+8.2,board_z+2]) cube([4,9,3.5]);
}

module electronics_proxy() {
    breadboard_proxy();

    // MQ-2 module and sensor can at the layout's left end.
    color([0.10,0.42,0.20]) translate([mq2_x-18,mq2_y-8,bb_bay_z+bb_h]) cube([mq2_l,mq2_w,2]);
    color([0.67,0.69,0.71]) translate([mq2_x,mq2_y,bb_bay_z+bb_h+2]) cylinder(d=17,h=18);
    color([0.24,0.25,0.26]) translate([mq2_x,mq2_y,bb_bay_z+bb_h+20]) cylinder(d=15,h=4);

    // Bare DHT11 body is a conservative visual placeholder; module variant can be parameterized.
    color([0.88,0.90,0.92]) translate([dht_x-dht_l/2,dht_y-dht_w/2,bb_bay_z+bb_h]) cube([dht_l,dht_w,6]);
    for (i=[-1.5,-0.5,0.5,1.5])
        color([0.72,0.72,0.70]) translate([dht_x+i*2.54, dht_y+10, bb_bay_z+bb_h]) cylinder(d=0.65,h=7);

    // Representative axial resistors shown on the existing board map.
    for (p=[[bb_x+30,bb_y+12],[bb_x+43,bb_y+19],[bb_x+70,bb_y+44]]) {
        color([0.72,0.48,0.21]) translate([p[0],p[1],bb_bay_z+bb_h+1.5]) rotate([0,90,0]) cylinder(d=2.2,h=10,center=true);
    }

    // LED body and legs.
    color([0.88,0.08,0.10]) translate([led_x,led_y,bb_bay_z+bb_h]) cylinder(d=5,h=7);

    // Active buzzer placeholder (actual diameter/height are adjustable above).
    color([0.18,0.19,0.21]) translate([buzzer_x,buzzer_y,bb_bay_z+bb_h]) cylinder(d=12,h=10);

    board_proxy();

    // PX103450 battery envelope with cable end facing its WAGO bay.
    color([0.67,0.68,0.72]) translate([px_x+1,px_y+1,1.2]) cube([52,34,10.2]);
    color([0.82,0.18,0.17]) translate([px_x+52,px_y+17,5]) cube([9,2,1.5]);

    // Three WAGO 221-415 placeholders, vertical lever access left open.
    for (i=[0:2]) {
        x=wago_x0+i*wago_pitch;
        color([0.94,0.94,0.86]) translate([x,wago_y,2.4]) cube([wago_body_x,wago_body_y,wago_body_z]);
        for (j=[0:4])
            color([0.86,0.57,0.08]) translate([x+2+j*3.5,wago_y+3,2.4+wago_body_z]) cube([2.4,5,1.5]);
    }
}

module assembled_inside() {
    color([0.17,0.20,0.23]) base();
    electronics_proxy();
}

module assembled() {
    assembled_inside();
    color([0.38,0.46,0.54,0.30]) translate([0,0,inner_z]) lid();
}

if (part == "base") base();
if (part == "lid") lid();
if (part == "inside") assembled_inside();
if (part == "assembly") assembled();
if (part == "exploded") {
    assembled_inside();
    color([0.38,0.46,0.54,0.45]) translate([0,0,inner_z+12]) lid();
}
