# Node v1 enclosure — print guide

> **Tarihsel sürüm.** Güncel baskı için `../node-v3-sade/` klasöründeki sade kutu + kapak dosyalarını kullanın (`node_v3_base.stl`, `node_v3_lid.stl`). Bu klasördeki v1 iç yapılı tasarımdır.

Print `node_v1_base.stl` and `node_v1_lid.stl` once for each of the two identical Node units. Confirm both meshes in the slicer and check the actual build plate dimensions before starting.

## Suggested starting profile

- Material: PETG is preferred around the MQ-2 heater; avoid placing the sensor can in contact with plastic. Do not assume the box itself is flame-safe.
- Nozzle: 0.4 mm; layer height: 0.20 mm.
- Perimeters: 3; top/bottom: 4–5 layers; infill: 15–20% gyroid or grid.
- Base orientation: outside bottom face on the build plate, cavity upward. No support should be needed for the walls, bosses, trays, or slots; inspect the USB opening bridge in preview and add localized support only if the printer cannot bridge its approximately 17 mm span cleanly.
- Lid orientation: invert the lid so its outside face is on the bed and the skirt/light pipe point upward. This keeps the shallow skirt and vertical light pipe printable without support. Inspect the lid openings for bridging/stringing.
- Adhesion: use a skirt; the 215.8 mm base length leaves little margin on a 220 mm bed, so a full brim may exceed the usable area.
- Print two bases and two lids. The single enclosure design is identical for both Nodes.

## Quantity and estimates

The STL models contain approximately 222.5 cm³ total CAD solid volume per enclosure (base ~152.5 cm³ and lid ~70.0 cm³). At 1.27 g/cm³ PETG density, that is a fully solid upper-bound mass of about 282 g per enclosure. Actual slicer consumption depends on shell/infill settings. A planning estimate for two units is **about 450–550 g of filament** and **roughly 30–45 print hours total** at the profile above; these are coarse estimates, not a slicer result. Use your printer's slicer with its nozzle, speed, infill, and material profile to get the final time and filament amount before Sunday.

## Assembly checks

1. Test-fit the empty base and cover before installing electronics; adjust `lid_gap` if the cover is too tight or loose.
2. Fit the exact breadboard and cable-tie it without trapping wires below its edges.
3. Check that the card's micro-USB connector aligns with the wall opening and that the antenna area remains clear.
4. Ensure the MQ-2 hot can has free air around it and cannot touch the cover or vent edge; keep the sensor head clear of plastic and wiring.
5. Confirm DHT airflow, LED visibility through the light pipe, buzzer grille clearance, and access to all three WAGO levers.
6. Place the battery without squeezing its pouch; preserve lead slack and ensure no cable can be pinched at the lid seam.
7. Use the first enclosure as the physical fit check before printing the second if the purchased sensor/buzzer/breadboard variants have not been measured.
