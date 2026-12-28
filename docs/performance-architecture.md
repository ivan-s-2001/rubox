# RuBox: Na Glaz rendering optimization

Base: `d560653800eb054a813a3db8ec9e8dae536315de` (original locked art). Performance work is separate; no changes to game protocol or rules.

## Observed bottleneck
At 960×540 on cloud Chromium SwiftShader (software WebGL), without screenshot or video capture during the measured actor burst, baseline actual render intervals were 5/low 2.17 rendered frames/s (p50 383 ms, p95 685 ms), 10/low 3.31 (p50 262 ms, p95 633 ms), 5/auto 1.95 (p95 1198 ms). CPU render submission was roughly 5–9 ms: software raster/compositor is the bottleneck, not an alleged hardware frame rate. There is no hardware FPS evidence here. V2 draw-call/pixel-budget experiment reached 13.16 fps for one ten-player software burst but was unstable across five-player runs and too blurry at small framebuffer size. Do not equate capture rate with interactive hardware performance.

## Architecture
* Rigid skin batches preserve exact approved meshes at weight 1 on each existing joint. Hardware groups by actual original PBR material identity, not a texture/color approximation. Software untextured nonemissive pieces use vertex-color diffuse shader. Unsupported pieces stay as original meshes.
* 10 original approved characters: 588 input meshes, 78 hardware material batches or 20 software batches. Geometry unchanged. CPU verification tests every vertex and normal in rest and articulated pose, after actor root translation/rotation/scale; max position delta below 6.7e-8, max normal delta below 4.5e-8 world units. Exact triangle count preserved. This demonstrates geometry equivalence, not a GPU FPS claim.
* Dynamic resolution budget: normal GPU retains PBR; software detects SwiftShader/llvmpipe etc, uses cheap shadows/contact textures, reduced wide monitor upload and lower render resolution. Close monitor returns higher resolution for readable text. Actor motion and camera use monotonic elapsed time, not clamped frame accumulation. Route arrays and DOM updates are cached. Shadow map cached on camera-only frames. Real server deadline untouched.

Official references: https://threejs.org/manual/pages/optimize-lots-of-objects.html ; https://threejs.org/manual/pages/shadows.html ; https://threejs.org/manual/pages/rendering-on-demand.html ; https://threejs.org/manual/pages/responsive.html ; https://threejs.org/docs/pages/Bone.html .

Independent actual WebGL/frame measurements remain necessary before release, including a real accelerated GPU. No claim of 30/60 fps on untested hardware.
