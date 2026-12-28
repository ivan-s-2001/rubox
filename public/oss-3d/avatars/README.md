# RuBox actors: licensed rigged KayKit Adventurers

Source: Kay Lousberg, official repository https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/tree/672074b73ba276876a19e8816ecdc5241817ab47
License: CC0 1.0, exact upstream LICENSE-KayKit.txt included. Free public release assets only; no EXTRA/SOURCE paid assets, no weapons, shields or items are distributed in derived GLBs.

The original 5 skinned characters have genuine modeled faces/outfits, separate body meshes, rigs, and native animations. Derived files retain seven benign clips: Idle, Interact, PickUp, Walking_A, Running_A, Unarmed_Idle, Cheer; `derive.py` reproduces the GLB pruning from the upstream Characters/gltf directory. Buffers repacked without altering geometry/animation keyframes; original texture included. Alternate costume palette PNGs (seats 6–10) derived from CC0 original textures using selective saturated-hue changes, avoiding skin/leather colors. Each actor has its assigned color base. Full original pack author credit maintained.

Local Three.js loader/helpers sourced from exact Three@0.180.0 (MIT, see vendor/LICENSE.txt), import adjusted only for shared local renderer; font/art assets are not required. No runtime network outside app origin.

Contract:
```js
import {createAvatar,preloadAvatars} from '/oss-3d/avatars.js';
const a=createAvatar({id:publicPlayerId,seat:0,color:'#d88969',scale:1});
scene.add(a.group);
a.group.position.set(x,0,z);
a.ready.then(ok=>{if(ok)stage.invalidate(); /* keep fallback if false */});
a.setPose('think'); // idle/think/ready/active/celebrate/wrong
a.approach([x2,0,z2],.6); // actual run clip and root translation
// call from native stage:onFrame; no hidden game data.
stage.onFrame(dt=>a.update(dt));
// dispose per actor before disposing scene 
a.dispose();
```
Seat 0–4 chooses shape, 5–9 chooses alternate outfit colors. Use stable public seating mapping. Actor feet normalized local y=0, standing 1.95 units, +Z faces, width budget 1.55; reaction icons reserve above 2.45. Need staggered positions for 10, not same-plane rows behind each other. Hand anchor only once ready; native GLB hand slot, so props may attach using world-to-local transforms. Dispose removes actors before scene disposal, shared source assets cached for subsequent clones. Each action plays bounded one shot, run loops only during approach, idle settles, reduced motion freezes. No model selection or gameplay privacy implementation in adapter itself.
