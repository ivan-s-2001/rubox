# Original character sprites

Five original RuBox character models from `public/classic/hosts` were used as the sole visual input for new identity-preserving animation sprites. Original game character art only; no third-party game assets, images, logos or audio. New art produced for RuBox and distributed under the project MIT license.

Each `*-talk-sheet.png` and `*-gesture-sheet.png` is an 8-bit RGBA PNG of exactly 2172 × 724 pixels, comprising three registered 724 × 724 horizontal animation cells. All 5 logically use the same event-independent visual contract: 0=closed, 1=small articulation, 2=wide articulation. Render all cells with fixed crop/size and fixed bottom anchor; switch background position at 0/50/100/50% in a 460ms loop (115ms each). The voice-active state must reflect actual HTML media `playing`/TTS `start`, not merely a queued cue; stop on pause/mute/end/cancel and show frame 0 or the appropriate existing body pose. This is expressive limited-animation, not phoneme-accurate lip sync. Use the widest mouth sparingly, not on every syllable. The original idle/happy/think stills remain separate, not repeated in these sheets. No transform bounce or scale changes are necessary.

Gesture sheets are not continuous cycles. They show three action stages at fixed scale inside each strip; play once per genuinely new matching event, `0→1→2→1→0`, duration 720ms; static final expressive frame 2 for reduced motion. A different body pose is intentional only as part of the one-shot scene event, not repeated as speaking motion. Gesture strips can precede/follow dialogue; don't layer two full bodies simultaneously. Since each sheet is full-body art, do not feather between them or crossfade through duplicate limbs. If using the gesture while speech is playing, give the voice-active talk strip priority unless the one-shot gesture is explicitly staged as a quick cut. No ghost replay on focus/undo/restore.

All 10 sprites were visually inspected against existing original hosts. The shared anchor is a layout contract, not per-pixel full registration; AI redrawing can create minor edge differences. Use the actual 0/1/2 cel switching, not interpolation. Prefer reduced-motion static frame 0 for speech and frame 2 for an event; no procedural animation while voice is silent. The gesture sheets preserve the within-sheet face, clothing and physical prop; small differences between talk and gesture packs should be treated as intentional shot changes, not continuous animation.

Gestures:
- board — Arcady owl raises his brass pointer (question focus/answer introduction).
- word — Lexa fox lifts/tilts the letter card (word reveal).
- popular — Mila raven raises/tilts radio microphone (presenting a new row/handing over).
- closest — Professor Merny robot taps own chest panel (number reveal).
- quiz — Rita squirrel opens palm to present the answer (reveal).
