# Independent integration gate, exact candidate 0b7ca0b8

Candidate `0b7ca0b840e6a76dbf39c7f984cefdea5df1e8f8`, tree `5b7fe3f97adcd11e868af8091fb4f347966dca7e` (downloaded from the exact commit archive). Ordinary headless Chromium and local Node + Python Party Hub, 5 distinct mobile browser contexts per game; 320/360 px width and 1920×1080 display. Loopback-only environment; physical Wi-Fi / Windows portable executable checks separate. QR SVG path checked against selected local URL, not claimed camera decode.

## Observed gates

| Game | Editor bank count | Actual action | Mobile/rejoin | Explicit collection return |
|---|---:|---|---|---|
| Quizboard | 309 | phone selected normal question; answer hidden | pass | pass |
| Doodle | 1157 | live stroke, word private, 4 distinct correct guesses → reveal | pass | pass |
| Baloney | 55 | five submitted their own lies → vote | pass | pass |
| Whoami | 715 | real deal sequence, five secret cards hidden on TV during play | pass | pass |
| Timeline | 60 | 5 separate order submissions → correct years reveal | pass | pass |

Five game editors: malformed JSON, wrong-game schema, null items rejected without changing bank. Valid JSON export/import/title roundtrip and form save/reload actual. Same browser profile stored and re-exported all five distinct packs after visiting other games. 25 distinct actual phone sessions, every tested reload restored same player ID, no horizontal overflow on sampled mobile states, 1920×1080 stage bounds exactly contained. Zero JS/console errors or attempted external HTTP in observed routes. All five explicit collection buttons verified, including intentional exit confirmations where present. Doodle prior visual clipping fixed: four full score lines visible; automatic line-height assertion and manual image verification.

No P0/P1 found in sampled integration routes. This is not a full five-game finale duration/playtest certificate; complete owner tests and exact CI/Windows results are separate. Turn structure: Doodle one artist + four guessers; Baloney every player writes/votes; Timeline all independently order; Whoami one asks while others can respond; Quizboard all compete via buzzer while TV host arbitrates. Fun remains subjective.

Test-only branch `qa-oss-integration`; executed smoke blob `d8a5765b58cf7dcd91759f56f8a2c343556b4b82`, executed isolation blob `0b4b496884769c2c07121fa684dcd5b5c7b3c5d5`. Commands: `python qa/oss_smoke.py --hub http://<LAN_IP>:8787 --base http://127.0.0.1:8765`; `python qa/oss_isolation.py --hub http://<LAN_IP>:8787`. Use `--chromium` with installed executable if needed. Both scripts exited 0 after a test-only navigation wait correction.
