# Independent QA: classic LAN phone controller

Scope: five TV games, individual players, 4–10 devices, first connected phone controls start/advance/reveal/judge. TV engine retains private pack and calculates scoring; authenticated bridge accepts commands and distributes only sanitized snapshots.

## Run
- Full HTTP transport: `node --test test/classic-phone-contract.cjs` (once phone engineer's server integration is merged into the tested branch).
- Read-only fallback: `RUBOX_CLASSIC_HANDLER_TEST=/absolute/path/src/classic-room.cjs node --test test/classic-phone-contract.cjs`. Runs actual handler with Node Readable request bodies + simulated response/socket; tests bridge logic, not real TCP/browser. Use absolute target module. No dependency or temp writes in this mode.
- Test file is standalone (not included in npm's *.test.cjs wildcard). Add explicit CI command.

First actual handler run before P1 fixes: 4 pass, 2 fail. Both reproduce lock starvation: numeric `1e-99999` and popular `!!!` accepted into pending queue and reserve one-shot lock, though TV engine rejects underlying value. Server must validate exactly before queuing. Once fixed, all six tests should pass. Remote TV token GET must also require loopback; included in read-only handler tests. Full socket test requires writable temp/session storage, unavailable to read-only reviewer.

## Six black-box cases
1. individual identities, first host only, min4/max10, no duplicate names, stable token reconnect, wrong room token, unauthorized TV publish.
2. four concurrent private numeric inputs, invalid/underflow reject without lock, one-shot persists through ack in same epoch, auth, cumulative ack, secrecy, stale input and stale rollback.
3. five-player quiz option range, parallel double-tap once, no correct answer or raw choices in player projection.
4. word turn, valid letter, turn epoch and host-only reveal; rejected value does not consume player.
5. popular one turn, individual players, hidden row text/score not leaked, punctuation rejection.
6. board select/first-buzz race, only buzzer answers, only host judges, submitted text visible only to TV/host/author.

## Real integration matrix (not claimed until actual TV + multiple Chromium pages)
- Connect 4, 5, and 10 separate browser contexts with unique storage; one shared TV viewport. Reopen controller with same context/session token, same ID and score, no duplicate player.
- From host start each of 5 formats, progress intro, answer from phones, assert TV score and per-phone score consistent after ack, finish and show individual ranks. Test all default rounds where possible. No team naming UI.
- Board: choose using current player, concurrent buzz yields exactly first sequenced winner, correct/wrong host judgment, penalty then new buzzer or specified fail flow, close used tile once. No one can send client-defined points.
- Word: correct letter leaves turn but opens next input epoch, duplicate letter can't consume points, wrong letter rotates, whole-word correct bonus, stale locks cleared only on valid window.
- Popular: alias hit and duplicate replay produce correct individual points, no score on duplicate, turn advances after miss; repeated answer that doesn't change turn opens fresh input window. TV bars count only revealed answers.
- Closest + quiz: all valid phone inputs share epoch; individual submits don't erase pending peer commands; correct reveal only on host action or all answers if designed. Compare against engine exact decimal and quiz correctness. Lost/disconnected phone cannot hold game forever (host reveal/skip, explicit confirmation if needed).
- Simulate LAN disconnect during POST, request abort timeout and reconnect; do not retry an uncertain accepted action silently. Draft text survives peer revisions while phase unchanged.
- TV polling unchanged rev/same phase must not replay old cue/gesture or start duplicated sound. Actual voice state follows audio events; mute immediate.
- At 1920×1080/1280×720 and compact 800×600: no score/control overlaps, 10 names max, readable status and QR, phone portrait at 390×844, 320×568, landscape, touch target size. Verify hidden answers not in phone **DOM** or network projection pre-reveal; open-source default pack can still be found by a malicious internet reader, do not claim absolute anti-cheat. Custom packs remain in TV's private local editor/storage.
- TV and player tokens only in Authorization/session storage, never URLs. Public room code alone is not authorization. Remote TV action/publish/state denied. Origin mismatch rejected and input size bounded. TV close invalidates room and all player tokens.

## Authority clarification
A passing protocol suite only proves the bridge does not accept unauthorized actions / leak raw values and queues in-order. It does NOT prove game scores because the local trusted TV engine still owns authoritative effects. Browser end-to-end + 14 prior classic engine regressions remain release gate.

## Recheck after bridge fixes
Actual handler (direct mocked HTTP transport) now passes **6/6**, including underflow/punctuation rejection and LAN TV-token GET/publish denial. Board judgment contract revised by implementation to `revealed` + `canJudge:true`, validated author/host access and outsider privacy in that state.

## Real HTTP transport without persistent filesystem
`RUBOX_CLASSIC_HANDLER_HTTP_TEST=/absolute/path/src/classic-room.cjs node --test test/classic-phone-contract.cjs` wraps the actual handler in an ephemeral loopback HTTP server, uses real fetch/JSON/Authorization, and needs no disk writes. All 6/6 cases passed independently in this mode too. RemoteAddress denial remains tested via direct handler simulation. Full integrated server/browser still separate.

## Real integrated server routing (read-only)
`RUBOX_CLASSIC_SERVER_HTTP_TEST=/absolute/path/src/server.cjs node --test test/classic-phone-contract.cjs` uses actual integrated server/engine and calls `app.server.listen` directly to avoid only the old-game disk snapshot performed by `.start()`. Classic room flows do not touch filesystem. Independently **6/6 PASS** over real HTTP, including /classic-play.html 200 with CSP script-src and /classic/classic-phone.js 200 with JS MIME for every test server. This verifies integrated HTTP routing but not execution of client JS in browser. Default test mode still calls .start() and also validates both static assets.

## Added individual avatar ownership and TV-side scoring tests
- Protocol case 7 (latest actual server and direct handler both **7/7 PASS**): explicit avatar choice on join; claimed and foreign game avatars rejected; each default unique; own authenticated selection only; injected foreign playerId cannot change another identity; TV credentials cannot select player avatar; selection locked as soon as start queued and after intro; reconnect preserves avatar and UUID.
- `node --test test/classic-phone-game-qa.cjs` (or RUBOX_CLASSIC_GAME_DIR=/path/to/public/classic) tests actual TV-side phone-game.js and classic engine. **2/2 PASS** on provisional integration: all default packs across 4/5/10 players (15 complete sessions, 198 rounds, 1306 phone actions, 858 stale epoch replay rejects), independent point ledger, public snapshots no answer/guesses; partial host reveal of nearest/quiz scores only submitted correct/closest players, rejects unauthorized reveal and duplicate. These are pure state-machine simulations, not Chromium.
- CI should run both commands explicitly (file names do not match test/*.test.cjs).
