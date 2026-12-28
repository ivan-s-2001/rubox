# Who Am I? browser regression
Run against a compatible native Party Hub (Python 3 standard library), with Chromium and Python Playwright:
```sh
WHOAMI_HUB_SCRIPT=/path/to/party/server.py CHROMIUM_PATH=/path/to/chromium python public/oss-games/whoami/qa/browser-test.py
```
Uses two local loopback services on 8963/8964, five independent phone browser contexts, anonymous names, real pointer interactions and real state transitions. Browser must support modern desktop CSS (overflow:clip). Screenshots go to WHOAMI_PROOF_DIR or /tmp/rubox-whoami-proof. No external data or music.
Checks: room + 5 joins, pointer controls, unique secret cards, TV DOM secrecy before and during voting, withdrawal of card from phone DOM, yes/no turn action, reload without duplicate seat, majority claim and reveal, remaining-secret withholding, result screen, zero JS errors, 715 CC0 defaults valid, malformed row rejected. Geometry asserts no scroll drift in four TV phases. These are emulated phones, not a physical LAN device test.

Composition v2 also tested at 800×600 with ten players: `WHOAMI_PLAYER_COUNT=10 WHOAMI_WIDTH=800 WHOAMI_HEIGHT=600 WHOAMI_PROOF_DIR=/tmp/whoami-10`. Card reveal bounds verified inside scaled stage. Five seats single rail, seven to twelve use two rows.
