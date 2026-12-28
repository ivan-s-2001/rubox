# «Ближе всех» — независимая 3D-проба, НЕ полноценная игра

From the repository root:

```sh
cd lab/closest-3d && npm ci --ignore-scripts && cd ../..
python -m http.server 8788 --bind 127.0.0.1
# open http://127.0.0.1:8788/lab/closest-3d/
```

Run the actual browser proof with Python Playwright and a Chromium binary:

```sh
CHROMIUM_PATH=/path/to/chromium CLOSEST_3D_PROOF=/tmp/closest-proof python lab/closest-3d/qa.py
```

Locally pinned official Three.js 0.180.0 + lock integrity, MIT license `THREE-LICENSE.txt`, no remote runtime asset calls. Golos reads the repository's existing OFL font files (`public/fonts/licenses/GolosText-OFL.txt`). No recordings or music. No production networking/rules altered. `setPublicState({phase:'collect',prompt,unit,players:[{name,ready}]})` intentionally rejects `answer` or player `value` pre-reveal; reveal receives answer and values only from authoritative public state. The scripted fixture contains synthetic sample answers for the demonstration, not secret real game data. Actual game must not send secrets to the TV browser until reveal.

Visual direction: single physical measuring object under orthographic camera (x=0, no x parallax). Beveled rounded shell/metal plate, separate brass caps, instanced engraved major/minor ticks, real mesh markers with distinct silhouettes, key/fill/rim lighting, PBR rough materials and small grounded geometric contact shadows; no post-processing, no texture downloads. Exact value-to-position mapping independent of lane depth. DOM overlay labels remain readable, no baked text or camera distortion. Event-triggered staggered drop only, static after that. Reduced-motion supported. Forced 2D fallback `?fallback` or automatic if renderer fails/context lost.

Evidence: actual Chromium SwiftShader FHD and 800×600 browser passes plus forced fallback; test verifies answer absent before reveal and after reset, actual value displayed at reveal, no page JS exceptions, idle renderer count after animation. Screenshots are actual sample visualization, not a finished production title. Physical GPU/TV performance, clustered 10-way labels and full game integration remain unverified. In future share one renderer and adapt this material/mesh kit to native game rather than duplicating the demo UI. Test on real low-end hardware before release.

References, reviewed read-only (no scripts installed/run): [Three.js official docs](https://threejs.org/docs/), [Three.js game skills commit def2d5b](https://github.com/majidmanzarpour/threejs-game-skills/tree/def2d5b2525bde4cfc1a4f4be33049f7a09c60c9). The latter recommends an authored physical object before effects, measured render budgets, one shared material kit and explicit WebGL fallback; implemented only applicable principles, not copied external scripts or assets.
