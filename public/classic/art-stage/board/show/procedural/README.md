# Procedural board art recipes
Only RuBox board (Своя игра). All original approved engraved textures preserved. Unique visual artwork (human, cat, hand/gavel, titles, table perspective, portraits, wax seal shapes) is not stretched or tiled; it is independently placed via normalized anchors. Structural surfaces are assembled at runtime from 3/9-slice textures and semantic live text. The 5×4 vs 6×5 diagnostic is assembled from shared pieces, not baked board photos. No gameplay changes.

## 3-slice horizontal components
Left and right cap include entire hinge or hardware and corners. Keep art at its native aspect. Set cap width = component CSS height × capPx / heightPx. Price/category 92/216; HUD controls 195/284; score head 104/246. The center is a mirrored repeat strip (left/right boundary pixels match) at the same scale; repeated X, not stretched to W. Use an absolutely positioned left/right cap at width cap, full height with no-repeat, middle clipped to x=cap..W−cap, background repeat-x sized auto 100%. Place semantic live text above. Min-width > 2*cap; compact narrow format reduce H/scale rather than crush hinges. Example (CSS sketch; actual class names in game):
```css
.surface-proc{position:relative;isolation:isolate;--cap:calc(var(--h)*92/216);height:var(--h)}
.surface-proc .art-l,.surface-proc .art-r,.surface-proc .art-m{position:absolute;inset-block:0;pointer-events:none;z-index:-1}
.surface-proc .art-l{left:0;width:var(--cap);background:var(--left) no-repeat center/100% 100%}
.surface-proc .art-r{right:0;width:var(--cap);background:var(--right) no-repeat center/100% 100%}
.surface-proc .art-m{inset-inline:var(--cap);background:var(--repeat) repeat-x center/auto 100%}
```
For score stand, head native 246px tall, full stand native 309px. Separate pedestal (322×71) center placed y=238*uniformScale under head (8px overlap), never horizontally repeated; same scheme active variant. Preserve name/value safe rows, do not duplicate name or shift active player's score. Baked turn label remains existing standalone graphic.

## 9-slice cabinet and question paper
The derived border atlas only has 8 edge/corner pieces, center is transparent. Original corners not scaled independently. Cabinet slice 96px all sides, paper slice 128px all sides, see manifest exact atlas dimensions. Apply border-image source, slice, repeat: round to preserve hardware and texture at arbitrary W/H; keep border width based on global stage scale, not aspect ratio. Center is a separate periodic mirror tile. Give center a clipping rectangle entirely inside border/corners or compatible rounded clip. Position behind 9-slice border. Do not assign both atlas and whole-image background-size:100% 100%.

## Auction
Use separate original table plate anchored normalized 1920×1080; hand 3 authored states, physical block coordinates from auction-v2 manifest. Calculate slots at runtime based on player count (one row <=5, two rows 6–10) and index, choose envelope orientation via deterministic pattern, wax overlay only on server-acknowledged bid. No dynamic content printed in art.

## Reproduction
`python derive.py` (Pillow required). It regenerates lossless WebP slice assets + diagnostic sizing proofs from original repo paths. Does not write core game files. The source art remains in sibling show/ and board-v2/hud/ paths. Proof text is live-like diagnostic rendering only, not part of assets.
