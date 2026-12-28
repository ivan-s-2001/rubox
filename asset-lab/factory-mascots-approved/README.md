# Owner-approved original factory mascots (five)

**Do not substitute the later lower-limb/optimized variation.** This is the exact
owner-approved five-model rest geometry and rendering direction: restored preview
has the same 1,384,395-byte PNG size and same original triangle counts as the
approved proof. The five characters differ in silhouettes and construction:
round gauge/cycloptic barrel, trapezoid slit scanner/claws, octagon/reel body,
pear/waisted body, hex/asymmetric eyes/exposed spring.

All geometry, material design and optional poses are original, generated in
Blender 4.3 by `build_mascots.py`; CC0-1.0. No external textures or meshes.
Rebuild: `RUBOX_MASCOT_OUT="$PWD/out" blender -b --factory-startup -t 2 -P build_mascots.py`.
The script creates editable .blend, five rest .glb, pivots/poses JSON and proofs.

## Runtime contract
- glTF Y-up, +Z front, floor minY≈0, exact nominal height 0.348m; uniform scale
  1.95 / 0.348 for normalized standing actors. Widths at normalized height
  .7711/.7765/.8033/.6746/.7838, within .88 world-unit layout budget.
- Roots named by asset IDs, articulated empty nodes `torso`, `head`, `pelvis`,
  `upper_l/r`, `elbow_l/r`, `fore_l/r`, `hand_l/r`, `thigh_l/r`, `shin_l/r`,
  `foot_l/r`. Mesh children retain local transforms. Never reparent the head
  or elbow without preserving correct rest transforms. Pivots are world-space
  glTF meters in `pivots.json`; `poses.json` describes optional Blender pose axes.
- Exact approved triangles: 3288, 2892, 3744, 3340, 3402. If batching is necessary,
  combine material-identical meshes **within each pivot**, preserving geometry,
  local transforms, normals and material colors. Do not decimate approved shape.
- Preserve body enamel, ivory details, brass and muted graphite materials.
  The approved Blender Workbench proof uses MATERIAL colors, studio paint.sl,
  cavity both ridge 1.3/valley 1.05, orthographic camera [3,-14.5,4] targeting
  [0,0,.93] Blender coordinates, scale 7.15. The real game should preserve the
  shape/materials even as its own camera and lighting differ.

The preview is evidence only; never use the PNG instead of interactive GLBs.
