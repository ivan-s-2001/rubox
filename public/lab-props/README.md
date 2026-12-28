# Original RuBox laboratory props

Four authored Blender hard-surface models, no imported meshes or textures. No
external runtime dependencies. Source: `art/lab-props/build_props.py`.
Original RuBox artwork for the project; no third-party mesh/texture license.
Digit outlines use original IBM Plex Mono glyphs (SIL OFL 1.1, IBM Corp.;
see the existing `public/fonts/LICENSE.txt`). The font is not embedded in GLB.
The original artwork follows the repository's eventual distribution terms.

All GLB use meters, +Y up, +Z front, y=0 desk/floor contact. Materials: satin
cream enamel, muted blue, dark teal, oxide coral, steel, brass, paper/rubber.
Static meshes have been joined by material to reduce draws, while physical
moving elements remain independent. Actual exported totals: 18,248 triangles,
38 mesh primitives, 905,068 bytes, zero embedded textures.

| File | Dimensions W×H×D m | Tris / primitives |
|---|---:|---:|
| analog-calibrator.glb | .768 × .544 × .520 | 7,968 / 12 |
| calibration-rule.glb | .860 × .095 × .290 | 2,378 / 8 |
| calibration-clipboard.glb | .310 × .085 × .430 | 1,978 / 10 |
| indicator-junction.glb | .603 × .213 × .432 | 5,924 / 8 |

## Named animation nodes

* Gauge `needle` (0,.302,.205), origin on axle, local rotation.z initially −38°;
  `needle_hub` fixed (0,.302,.209). `pilot_lamp` (.176,.096,.173).
  Rear cord ends local (.43,.019,−.218), rear connection (.18,.13,−.167).
* Ruler `calibration_slider` (.093,.080,−.093) and `slider_index`
  (.093,.094,−.066): translate both x together along fixed track.
* Junction `pilot_cap` green (-.112,.151,.138), `pilot_cap.001` amber
  (0,.151,.138), `pilot_cap.002` coral (.112,.151,.138). Plug in left port
  (-.112,.088,.151); cable end (-.32,.017,.17).

Placement recommendations: gauge x−4.6,z−2.1, approximately ×1.9 to reach
height 1.03 world; ground/bench y must match actual prop contact. Ruler and
clipboard on right bench top, not floating or in walking corridor; optional
junction right rear. Do not copy all props to every scene or obscure text.
Emissive pilot material can be cloned per scene, no change to authoritative game data.

Preview: real Blender Cycles renders; contact sheet
`RuBox-lab-props-contact.png` in the QA delivery. No claim of integrated game visual.
