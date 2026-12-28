# Independent P1 targeted retest — exact runtime 767275

Candidate **767275c62e35c962a4cf2f30a91cfdb4b688a140**, tree **23f0796aab56b3b66a3f79cab7cf64acf473f2fb**. The previously audited e31 baseline was recovered separately after cloud reset. GitHub compare showed five modified runtime files, two added docs. Copied baseline into independent test path and overlaid all seven exact blobs. Verified each by git hash-object against GitHub response:
- public/app.js d73a08a046a995b382bb633c24fcd1f4c162144f
- public/classic/app.js 63b06b7c33fc53e096575faaba62477ad4359036
- public/classic/board-show.css a5d6ba54089904f6f0ee7ddd45d5d5070071d5b7
- public/classic/classic-phone.css 78a6bf479fab45a836c4442e657d160a78373f59
- public/classic/classic-phone.js 9b4389929e1ee8ffc288acc531db1b8b16b622e6
- docs/ai-game-production-pipeline-dec28.md d57bfd3ee2a30685158cb95619ee14233d858786
- docs/game-ai-production-pipeline-2026-12-28.md ea65531bce3d2ebe5acba953bec65bb31f6bdf3b

Actual local Node server and headless Chromium, separate TV/phone browser contexts. Source production files unchanged. This is a targeted regression run, not full physical-device/EXE validation.

## Result: PASS, process exit 0

| Prior defect / regression | Actual verification |
|---|---|
| P1 score names collapse | 800×600, 10 unique names only differ suffix `ДЛИННЫЙНИКОДИНАКОВЫЙ01…10`. Every TV seat number 01–10 matched original player order, visible and unoccluded by elementFromPoint, within viewport. Names retained distinguishing suffix. Matching phone seats 01–10 independently checked on 320/360-width contexts with no horizontal overflow. |
| P1 partial auction identity | 800×600/10, tenths player submits 100; waited until actual TV sealed count1, label number 10 and wax, front right. First player submits 100; actual sealed count2, numbers01 and10 on opposite rows. Both visible and unoccluded, no bid values in sealed envelope text. Completed remaining passes, actual winning actor answers, score100. |
| P1 no-phone route | Main tile now “телефоны или ПК”; default enters normal phones lobby, start disabled without players. Explicit “Тренировка без телефонов” links to practice; actual practice name fields, enabled start, question selected, reveal, next visible. Reverse mode link points to default phones. |
| Closed-room state 404 | After successful answer, host finish→next to menu, all phone contexts transition to join with “Игра завершена. Введите новый код комнаты.” Exactly 10 old-room 404 responses total, count unchanged after 3s; all phones stop polling expired room. Rejoined new room in same tab with seat01. Repeated four-player variant: 4→4 after 3s, rejoin succeeds. |
| Controlled missing assets | Four real phone contexts+800×600 TV. Local browser route returned 404 for price-ready repeat tile, cabinet border atlas, fullscreen icon, auction title, envelope-right artwork (seal-purple pattern requested but not active for four seats). Actual DOM fallback attributes verified and screenshots inspected. Selection remains legible with plain tiles/solid border; fullscreen icon fallback and title text visible; missing envelope-right replaced with cream paper, correct wax seal visible. Same accepted partial bid identities, actual answer and +100 score, room close/rejoin remain functional. |

### Evidence
Actual screenshot files were reviewed independently:
- 10-score-seat-normal.png; 10-partial-one.png; 10-partial-two.png; 10-phone-last-seat.png
- main-default-phones.png; explicit-practice.png; pc-practice-reveal.png
- 4-score-seat-fault.png; 4-partial-one.png; 4-closed-room.png; 10-closed-room.png

No page JS errors. No new P0/P1 in targeted cases; all three earlier P1 are closed. Deliberate 404 fallback is visually simpler than healthy art by design. Only browser emulation; physical network and Windows packaged execution remain separate acceptance.
