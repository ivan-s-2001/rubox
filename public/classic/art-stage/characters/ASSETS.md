# Original character sprites

Five original RuBox character models from `public/classic/hosts` were used as the sole visual input for new identity-preserving animation sprites. Original game character art only; no third-party game assets, images, logos or audio. New art produced for RuBox and distributed under the project MIT license.

Each `*-talk-sheet.png` is an 8-bit RGBA PNG of exactly 2172 × 724 pixels, comprising three registered 724 × 724 horizontal animation cells. All 5 logically use the same event-independent visual contract: 0=closed, 1=small articulation, 2=wide articulation. Render all cells with fixed crop/size and fixed bottom anchor; switch background position at 0/50/100/50% in a 460ms loop (115ms each). The voice-active state must reflect actual HTML media `playing`/TTS `start`, not merely a queued cue; stop on pause/mute/end/cancel and show frame 0 or the appropriate existing body pose. This is expressive limited-animation, not phoneme-accurate lip sync. The original idle/happy/think stills remain separate, not repeated in these sheets. No transform bounce or scale changes are necessary.

All 5 sprites were visually inspected against existing original hosts. The shared anchor is a layout contract, not per-pixel full registration; AI redrawing can create minor edge differences. Use the actual 0/1/2 cel switching, not interpolation. Prefer reduced-motion static frame 0, and do not play procedural animation while voice is silent.

- board — Arcady owl, pointer stays locked, speaking beak.
- word — Lexa fox, card and scarf stay locked, speaking muzzle.
- popular — Mila raven, microphone stays locked, articulate lower beak.
- closest — Professor Merny robot, screen mouth, no moving body.
- quiz — Rita squirrel, microphone and tail locked, speaking mouth.
