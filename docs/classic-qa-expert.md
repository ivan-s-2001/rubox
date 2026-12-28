# Independent QA — RuBox classic 0.1.3
Baseline source tree: 2bef21fff780b839685d1e75268cc2926f67b969.
Run `node --test test/classic-qa-expert.cjs`. Standalone, because the two precision regressions should intentionally fail on uncorrected 0.1.3.

## P1: incorrect winners in «Ближе всех»
`public/classic/engine.js:53–54`: tolerance max(1e-8,d*1e-12) compares mathematical distances incorrectly.
- Answer −1000000000000; A=1000000000000; B=999999999999. Both awarded +100; B alone is closer by 1.
- Answer 0.0000000001; A=0; B=0.0000000001. Both awarded +100 despite exact B.
The UI's 8 decimal digit limit (app.js:12) displays tiny distinct numbers as 0. Preserve exact decimal arithmetic or explicitly validate supported precision, never silently merge non-equal guesses. Existing correct decimal ties 10.3/10.7 around 10.5 must still tie. New numeric timeline must handle negative, large, identical and zero-spread values.

## Verified / coverage limits
- 13 original classic tests and 192 voice cue SHA checks passed independently.
- 3,500 full game sessions, 46,200 rounds, 49,700 cumulative state/ledger checkpoints across 4–10 players. Only actual core simulations, not visual/real users.
- Existing browser script runs 20 standard/20 max scenarios, but plays all 20 board questions only at 1920×1080; remaining games and viewport stress scenarios play one round then end manually. Do not call these 40 full games.
- Existing browser CI green. Independent browser was blocked by read-only sandbox denying temporary writes, so this report does not claim independent browser execution.
- Voice: new stale-load regression checks a queued obsolete cue never plays after a scene changes.
- P2 usability review: DOM rerender replaces controls, losing keyboard focus (app.js:71–94). Restore meaningful focus after button actions, particularly keyboard navigation and response entry; test keyboard-only workflows across all five. Existing browser geometry does not audit computed focus or contrast. 

## Follow-up against engineer's worktree, before remote candidate
BigInt exact scoring resolves both original precision failures; 9 original expert tests PASS. Two newly identified follow-ups:
- `displayDistance` converts exact string back to Number, flattening 1999999999999.9999 to 2000000000000. In UI this appears tied while B alone scores. Preserve exact decimal display strings, use locale grouping without Number round-trip.
- Scientific notation `1e-99999` and negative counterpart silently become 0; reject nonzero mantissa underflow. Legitimate 0 and valid representable tiny values should remain supported.
Added regression tests for both (axis/display tests skip baseline when features are absent) plus axis ratios/lanes for identical, extreme and absent values.

Compact display / visual checks: actual 800×600 10-way identical screenshot of the first new axis rendered marker numbers at ~4.6px and axis captions overlapped lower cards. Cluster same/close positions, retaining actual markers plus readable combined label, and assert relative geometry rather than merely overall shell. Exact distances may reach 328 characters with subnormal mixed magnitudes. Visible compact text must be ≤24 chars; exact text stays in title/accessibility, abbreviated values explicitly use approximation. Beware locale formatting expands tiny approximations (1e-100 vs 5e-324 yields >100 characters); use bounded exponential notation when necessary.
