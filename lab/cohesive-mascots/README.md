# Asset lab — cohesive complementary five for approved factory mascots

These are **new** 01–05 models, not the rejected prior chunky Sculta set. They use the successful second artist's established original Blender profile, trim, enamel, joint and shoe helpers and the same Workbench documentation/visual proof setup. Their head and torso geometry, proportions, optical panels and appendages are separately authored; no external model or recoloring of one mesh. Intended to sit beside the approved exact 06–10 lineup, not alter it.

| Model | Distinct construction | Triangles | GLB bytes |
|---|---|---:|---:|
| 01-binokl | horizontal capsule double optic, narrow instrument rack with pointer, axle pelvis | 2942 |147300|
| 02-metronom | blunt triangular instrument head, tapered chest, claw hands, press waist | 2920 |150992|
| 03-stoyka | tall thin rectangle, stacked drawer chest, antenna, narrow hips/feet | 2946 |150216|
| 04-radio | flat-bottom arch, grille expression and radiator chest, spool articulations | 2944 |144420|
| 05-kaska | industrial helmet with physical projecting brow, twin chest compartments, split toes | 2956 |152656|

Source build_mascots.py, actual exported GLB, pivots.json and poses.json. Metadata matches established project mascot format: Y-up glTF, front +Z, ground Y=0, nominal rest height .348m, normalize to 1.95 world. All required articulated nodes head, torso, upper_l/r, elbow_l/r, fore_l/r, hand_l/r, thigh_l/r, shin_l/r, foot_l/r exist, actual hierarchy rather than flat projection. Each model has its own measured pivot locations. The source derives from internally shared original generator helper functions; the five designs are authored anew.

Actual Three/WebGL proof: 5/5 models loaded in the approved warm terminal lighting (ACES exposure 1, sRGB, warm directional key/cool fill plus neutral ground); all five 16/16 required nodes and actual nominal height, ground within floating point zero; no page JS errors. Rest and pose screenshots are real Three geometry, not mockups. 14,710 rendered triangles incl floor, 298 calls for 5 models. At runtime, if necessary, merge only static sub-meshes sharing identical material and **same pivot parent**, never merge moving limbs across bones. Optimize shadows selectively and verify 10-player profile before claiming performance. This lab does not alter current game or replace approved 06–10 assets.

Reproduce Three proof with the project's pinned Three/Vite by serving this directory as its own Vite root; preview.mjs reads local GLB files. Blender source may be run independently through Blender background mode with RUBOX_MASCOT_OUT pointing to an isolated output directory.
