# Asset lab — Sculta 0.5.1

Independent original retro terminal; **not a runtime dependency or an integrated game prop**.

## Pinned tool and safety
- Official [Sculta source](https://github.com/wrong-nebula/sculta/tree/6b63c23) / [v0.5.1](https://github.com/wrong-nebula/sculta/releases/tag/v0.5.1).
- Official npm tarball https://registry.npmjs.org/sculta-3d/-/sculta-3d-0.5.1.tgz, package GPL-3.0-or-later.
- Verified tarball digest: sha512-ud03eDaYiVI3yuR0RHlCXDKaMzAHvAyg0gmbmPpnw/Nio4KRyXskFm5zpueK8ox/IC/yoA7J4IGtn43dh/p5Kw==.
- Read-only package and skill inspection. No global installation, scripts, hooks or external MCP. The package WASM had zero host imports; a small original local harness executed only its strict modeling/rendering functions in an isolated directory. No package runtime is redistributed here.
- Related [BoneDry](https://github.com/wrong-nebula/bonedry) is MIT-licensed rigging/animation tooling; not executed or integrated. Use selectively later for animation proof, keep Three.js game runtime.
- The model script is original; this branch includes generated geometry, not Sculta library source/WASM. Before distributing additional external assets, independently review their terms.

## Design and verification
Beveled 336×180×228 mm enamel cabinet, physically cut screen recess, separate dark inner liner/glass/bezel, 3 buttons, dial+mark, light, stand+neck and four real side vent cutouts. Sixteen named mesh objects, group hierarchy. First preview exposed excessive bevel clamping and pale inner recess; targeted geometry pass fixed both and added ventilation.

Strict Sculta run: all 16 parts WT=ok, NM=0, boundary=0; no warnings after refinement. GLB 353360 bytes, 21 nodes, 13 mesh definitions, 12 materials, 2540 file triangles, actual Y-up in metres. SHA256 e40ec40b14c5a11368e72161b5606c3564ea742c75b2115f713051e244e41a56. No approximation flag reported.

Actual independent Three.js GLTFLoader render via local Chromium WebGL: 16 mesh objects, bounds 0.336×0.295×0.188 m, base minY=0; 2578 render triangles/17 calls including floor, no page JS errors. See terminal-three.png and three-proof.json. Front faces positive Z.

Use this workflow for authored static game props: 1) concise functional art brief; 2) original parametrized .sculta geometry; 3) strict model/refine preview; 4) verify exported GLB in Three under production-like lighting; 5) only then integrate into actual scene respecting size/material/pivot and art direction. No need to ship the generator with the game, and no claim it generates complex organic art or replacement for artist judgment.
