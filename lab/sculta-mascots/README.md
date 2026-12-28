# Asset lab — five distinct original factory mascots

Independent proof, not integrated in RuBox. All geometry authored in Sculta 0.5.1 using the pinned, SHA512-verified zero-host-import WASM described in the terminal lab. Sculta library/WASM not shipped. No external character art. Each source file deliberately changes shell, torso, face, optics and silhouette, not merely material color. Common arm/leg joint arrangement permits a shared runtime pose controller.

| Model | Actual silhouette | Unique GLB triangles | Rest height | Asset bytes |
|---|---|---:|---:|---:|
| 01-shurup | rounded box head, oval torso, offset radio antenna | 2024 | .348m | 240584 |
| 02-linza | horizontal capsule head with circular eyes, belly | 2036 | .335m | 238204 |
| 03-vertik | tall narrow face and tapered shoulder/torso, side horn | 1988 | .385m | 246016 |
| 04-kolpak | broad tapered torso, helmet cap, narrow eye slots | 2168 | .351m | 258956 |
| 05-klyuch | squat rectangular casing, asymmetrical eyes, carry handle | 2080 | .336m | 274228 |

All 33 named parts in each model: strict Sculta evaluation WT=ok, NM=0, boundary=0. Three variants produced a non-blocking bevel-width clamp at generation; the geometry passed strict manifold checks, no approximate Boolean warnings. GLB up axis Y, forward +Z, all feet ground Y=0, units metres. No skeletal skinning required: these are hard-surface articulated robots with separate rotating components.

`pivots.json` contains shared rest joints and contact points; `rig.mjs` is the actual tested Three adapter. The head assembly/mesh have the same source name, so attach the non-mesh whole assembly to the head pivot. Arm hierarchy shoulder→elbow→wrist, leg hierarchy hip→knee→ankle; `attach` preserves world transform. Normalize rest height to 1.95 world if needed, not glTF baked mesh positions. Head and eyes/brows/mouth can rotate independently around real anchor groups.

Actual local Chromium WebGL proof: all five GLTFLoader models, 33 meshes each, line-up 14,040 model triangles incl shared mesh instances (14,042 with floor), 166 calls; first model 2,764 actual render triangles excluding floor, no page JS errors. Think/type/ready are genuine node transforms, not swapped PNGs. In typing proof, desk keys top .128m and hand bottom .12776m, 0.24mm difference; feet ground Y=0 in every pose. See `pose-proof.json` and actual screenshots. Lighting matches approved Sculta terminal preview (same ACES/sRGB, warm key + cool fill, neutral floor).

Performance note: prototype has 33 mesh instances each; for 10 players do not enable every mesh to cast a high-resolution shadow unnecessarily. Instance/shared materials, selective casters, idle rendering and low render profile should be checked in real scene. Do not replace currently accepted scene or game rules without art director sign-off.
