# Independent browser QA — board procedural candidate

Candidate SHA **e31fb3bb5cdf1d44d354cd6e7af428f95e602666**, exact tree **f58e2c7100c476234f757450fab9c6954e8ab02e**. Isolated checkout made with local equivalent b0d8763 after verifying hash; no source mutation. Tested actual Node server + independent Chromium/headless browser contexts, not physical phones. Screenshots generated from actual runtime, synthetic QA names. This is a defect report, not release approval.

## Results

- 28/28 isolated Node tests PASS (24 layout + 4 board engine).
- 4, 5 and 10 personal browser sessions complete full gameplay: 19 separate phone contexts. Normal wrong answer and successful retry, individual scores, cat transfer and hidden theme, auction private bid 197, final personal bids and answers, sequential outcome disclosure, host returns to main. Reloaded phone mid-answer and verified restored unsent draft, same player ID; reloaded TV before final transition. All flow assertions passed. No page JavaScript errors. General HTTP observer caught five state API 404 responses across the closed room IDs, no missing asset requests. Their temporal provenance was not captured in full script; do not treat them as in-game failure without isolation.
- Long-name max 6×6 board fits at 800×600, 1280×800 and 1920×1080 with all 36 value tiles, no board/rail collision or row overlap; category label rectangles stay inside their plates. At 800×600 the value tiles are about 74×30 px; all names visible **as truncations only**, see P1.
- 320/360-width mobile controllers have no horizontal overflow in tested phases. Max board phone tiles in 320px context are 62.5×48 CSS px, no horizontal overflow; actual last 6×6 row/column choice reached the expected question, not just DOM click. 0 observed small-target/horizontal-overflow findings in the full flow probes. Emulated phone, not native keyboard/real device test.
- Secret auction: after submitting sentinel 197 for one player, checked every other authenticated phone state: no exact numeric/string 197 and question still hidden. TV public display did not show 197. Final outcome list stays empty during answers; review exposes sequentially and all outcomes count matches players at end.
- Direct hidden single-PC path `/classic.html?practice=1` actual practice Start enabled, chose question, Reveal and Next available. Documented main entry path is broken, see P1 below.

## P0
No P0 reproduced in tested flows. This does not certify every device/theme or Windows package.

## P1 — player identification lost in procedural score rail on compact TV

**Repro:** 10 names `ДЛИННОЕИМЯВАНЯ01ХВОСТИК` … `ДЛИННОЕИМЯВАНЯ10ХВОСТИК`, 6 categories×6 prices; 800×600 TV. At 1280×800 repeat too.

- 800×600: DOM visible text all 10 become identical `ДЛИННОЕИ…ХВОСТИК`, scrollWidth109 vs clientWidth105. Actual screenshot renders further clipping. Full unique names only in title and aria-label, unusable on shared TV without hover.
- 1280×800: all 10 become identical `ДЛИННО…ОСТИК`, scroll84 vs client82.
- FHD: DOM names distinguish digits but scrollWidth114–115 vs clientWidth112, slight overflow.
- Main issue is not engine state; it is loss of player identity during reveal/score. Different avatars help but cannot substitute for stable, visible player ID or distinguishing nickname.
- Suggested repair: stable numbered seat/portrait badge on every stand (also on auction and final), preserve unique middle/end token when shortening, better use real DOM font measure including letterSpacing / actual client width or wrap. Keep full title and raw name. Test adversarial same prefix/suffix.

## P1 — player identification lost when wagers seal, opposite auction rows

**Repro:** 10 names `ДЛИННЫЙНИКОДИНАКОВЫЙ01` … `ДЛИННЫЙНИКОДИНАКОВЫЙ10`, compact TV 800×600. Start auction. Submit only tenth player's 100-point bid (front right) and capture actual TV after one sealed node. Then submit first player's 100 (back left) and capture after two sealed nodes.

- Server and TV counts/seal states correct, values private. All displayed names are CSS end-ellipsized to same visible prefix within each row. Back labels width~99, front~113; full actual text scroll166–167px. Differentiating suffix hidden. At 1/10 viewers cannot tell which participant sealed without hover; at 2/10 opposite-row identities stay ambiguous. No participant portrait/visible unique seat number on envelopes.
- Suggested repair: stable seat number matching score stand and controller, or portrait badge; retain distinguishing suffix when ellipsizing; keep seal and labels outside other objects. Do not expose stakes to solve it.

## P1 — README and main menu promise single-PC mode, but route requires phones

**Repro:** visit main page, click "Классические телеигры", subtitle "5 игр · без телефонов". Actual href `/classic.html`; choose "Своя игра". Actual QR room appears with 0/10 players and Start disabled; requires minimum four phones. This contradicts README (mouse/keyboard, 2–10 players, no phones). There is no visible practice toggle on that setup.
- Direct `/classic.html?practice=1` works: 5 default name fields, Start enabled, choose question, Reveal→Next. Thus it's navigation/documentation, not missing gameplay engine.
- Suggested repair: explicitly distinguish "с телефонами" and "на одном ПК" from menu/setup or route the existing advertised no-phone link to practice URL; ensure all links and README match. No new game state necessary.

## P2 / caveats
- HTTP state 404 responses observed while the test ultimately closes all rooms; separate close-only probe pending. No asset 404 or JS page errors, no actual full flow interruption.
- Desktop browser emulation does not prove physical Android/iOS keyboard, external LAN/Wi-Fi or released EXE. AV timing was not independently repeated in this pass.
- Small stand typography at 800×600 and very long names may legitimately require 2-line or stable ID treatment; visual no-overflow assertions should test both geometry and identity, not merely title text.
