# Independent RuBox OSS QA — initial checkpoints

This is the actual observed preliminary result, not a release certificate. Source checkpoints: `3eacdeabf7e2b5c2eedd277eec35defad33b9221` (four games) and `1249dbd57ddd5691d787edd982f59589e4cab47b` (five games and same-context storage/return). HTTP Node and shared Python hub, ordinary Chromium, separate browser contexts with mobile 320/360px viewports, 1920×1080 display. Only loopback available, so real phone Wi-Fi and Windows launcher remain unverified here. QR SVG compared to expected deterministic local URL; not camera-decode.

| Game | Editor records | Integrated action | Rejoin | Return from home (1249) |
|---|---:|---|---|---|
| Quizboard | 309 | phone selected normal question; answer hidden | pass | **fail** |
| Doodle | 1157 | live stroke, word hidden, four correct guesses→reveal | pass | **fail** |
| Baloney | 55 | five submitted different lies→vote | pass | **fail** |
| Whoami | 715 | real deal stage and private phone views | pass | pass explicit |
| Timeline | 60 | five independent orders→reveal, years hidden while open | pass | pass Escape |

All 5 editors rejected malformed JSON, wrong-game schema, and null items without losing old bank; valid export/import/form-save/reload succeeded. Same browser profile stores five separate keys and independently re-exports each bank and title. 25 distinct actual browser controller contexts across the five preliminary games, no phone horizontal overflow and no stage outer overflow. No browser errors or attempted external HTTP in observed routes. Full natural finale and complete state coverage belong to adapter-specific tests; this smoke does not claim them.

P1 visual Doodle: after four guessers the feed renders multiple vertically cropped text slivers (screenshot, not a mere computed-box claim). Sent to vendor for fix. P1 navigation quizboard/doodle/baloney: keyboard Escape + «Выйти» confirms but leaves browser in game, due upstream window.close; sent to owners. Retest exact final integrated SHA after fixes.

## Reproduction

Start candidate's Node and shared Python Hub locally. Run `python qa/oss_smoke.py --hub http://<LAN_IP>:8787 --base http://127.0.0.1:8765`; `python qa/oss_isolation.py --hub http://<LAN_IP>:8787`. Use `--chromium` when Playwright browser is not installed. Both produce independent JSON evidence. The test scripts are on QA-only branch, not production edits. The updated smoke includes extra reveal bounds checks and correct Baloney selectors; those extra checks are not yet executed on a final integrated visual candidate.
