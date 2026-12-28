# Independent UX review: television stage (RuBox 0.1.3)
Baseline: stable main 580fae3889cc17b2798392c324c9cd20603f6443, exact original screenshot artifact build 551c393. The browser outputs from classic-browser.py were inspected at FHD and 800×600, including 10-player max-custom states, not mockups.

## Integrating the expert CSS
Link `/classic/classic-ux-expert.css` AFTER `/classic/classic.css` in classic.html, or concatenate the new file last. Keep the existing OFL bundle (Golos, Oswald, Podkova); this is not a request for more remote fonts. The new file is isolated to ease integration and rollback. It is not executed by the application before linking. It does not change DOM/state or narration.

### Problems verified in actual frames
* Closest FHD: presenter displays "Профессо" on line 1, "р Мерный" on line 2. Existing parent max-width of 12ch is evaluated in a different font than the child; inherited overflow-wrap:anywhere breaks a word. New CSS handles actual child's ch size with normal whitespace.
* Quiz FHD: Golos 900 + negative tracking squeeze Cyrillic counters almost together. Heavy display text is effective for 1–2 words, not 4–5 lines. The expert file uses 750 and neutral tracking for question text; answers 700. Previously long reveal at 10 players had 5-line incorrect-option boxes.
* Popular board and Closest: rank numbers and dynamic score must continue to be real text; use tabular numbers to reduce jitter.
* Utilities rendered at .28 opacity even on a static screen; explicit ellipsis trigger at 1 opacity, utilities group at .56, all focusable controls have clear on-keyboard focus. Do not remove essential reveal/next/score controls or make them hover-only.
* Board accepted full grid unchanged. Word retains letterpress style and stable row. No game-specific CSS layout rearrangement in this typography patch.

## Engineering handoff (semantic/phase work, not CSS-hacks)
1. Use explicit `label` on utility control, e.g. visible "Управление" with the ellipsis icon and `title="Управление (H)"`; add visually restrained visible action help only if enough stage space. Incompact width keep ellipsis and clear title/ARIA; keyboard focus must stay visible. Do not hide primary host controls in the utility menu.
2. Current closest duplicated participant status and scoreboard. Use stable IDs/colors for markers (numeric axis from engineer; not a CSS concern) and one cohesive per-player status row; preserve score selection semantic action while eliminating duplicate display. In waiting state show `Записано {X}/{N}` and next expected participant. Never present unsubmitted numbers until reveal. Equal/close values need distinct markers/lanes or count groups.
3. For long quiz alternatives, don't shrink all three incorrect options into a narrow 3-col row; if a custom option is >35–45 chars, add class `long-options` on quiz-stage and keep 2×2 or show correct answer + concise other options on review (all answers still accessible).
4. Word alphabet is a host tool, not same-level focus as the mystery word. Keep visible and usable in current single-screen mode, reduce hierarchy/bring below scene, use actual hit/miss status classes instead of naked opacity. Keyboard shortcuts must be discoverable and never conflict with a host text field.
5. Popular rank labels show game weighting, not a real survey. Keep existing scale math, explain editor assumptions clearly. Earned hits and merely revealed answers need distinct icon/label in addition to colors/dotted borders.
6. Intro and finale are overly similar compositional templates between games. Art/motion experts own differentiated narrative and scene blocking by mechanic. Winner ranking tie policies preserved for classic games; no unilateral rule changes.

## Acceptance checks for integration
Run `npm test`, ordinary `python test/classic-browser.py`, strict voice smoke, and max-custom stress. Specifically inspect all 5 FHD prompt/reveal stages + 800×600 10-player and 1920×1200 tall.
* Full presenter name remains in two lines at word boundaries or one; no horizontal clipping, no accidental wrap within "Профессор". Use Range.getClientRects for the first word (must return one nonzero rect) and confirm .presenter-name doesn't exceed host bounds.
* Headline computed weight 750 in rose/gold/violet; no less than 16px in compact custom long questions. All glyphs distinct at 100% render; normal FHD questions 48–72px, max custom may be smaller and up to 5 lines.
* All 10 player names/score rows fit and are readable (small-score 12–14px compact is allowable); no scroll/overlap during focus and reveal; actual player status text >=16px in compact when space permits.
* FHD main host actions and utility triggers target 44×44px; compact target >=32px, never all hidden. Press Tab and H; contrast-visible focus. Utility baseline opacity >=.56; hovered/focused group 1.
* Existing color text contrast aim >=4.5:1 for ordinary text and >=3:1 for large headlines, avoid using colors alone for outcomes.
* Stable numeric alignment (tabular figures). No text rasterization; translations/editor remain full.
* Re-check on all existing short and stress scenarios, including 6 long survey answers, 6×6 board, 24-char words, 10 equal numeric estimates, 4 long quiz choices; do NOT weaken geometry assertions or canonical voices.

Visual references (principles only, no copied assets):
- Jackbox PP10 art process: https://www.jackboxgames.com/blog/behind-the-scenes-of-pp10-art
- Timejinx reveal as comparison/number timeline: https://www.jackboxgames.com/games/timejinx
- Blather Round visual text as actual play object: https://www.jackboxgames.com/games/blather-round
- Trivia Murder Party, prompt-focused game staging: https://www.jackboxgames.com/games/the-jackbox-party-pack-3/trivia-murder-party
- Existing local OFL families: https://github.com/google/fonts/tree/main/ofl/golostext, https://github.com/google/fonts/tree/main/ofl/oswald, https://github.com/google/fonts/tree/main/ofl/podkova.
