# Doodle Party / Рисовалка

Original project by duntik: https://github.com/duntik/tizen_game_doodle
Pinned upstream `e6b02f00a4c5e905e208ae71095073e5981c781f`, source under `risovalka/src/`, MIT license retained in LICENSE.txt. Embedded QR encoder is qrcode-generator by Kazuhiko Arase (MIT notice within party.js). Original words, UI and procedural sound effects are part of the licensed project. No music, Tizen binaries, screenshots or external content included. 

RuBox adaptation: boot.js chooses the local Party hub (default port 8787) and Russian language; index.html loads it and content-pack.js. The editor uses a versioned localStorage JSON pack; absent/invalid packs use bundled words. Empty categories retain original words. No changes to native game engine or state machine. Existing Guess Drawing and Telephone modes, 2–12 and 3–12 respectively; RuBox's typical 4–10 supported. Launch `/oss-games/doodle/index.html?hub=http://<LAN_IP>:8787&lang=ru` and connect phones via QR. `editor.html` edits the word/phrase sets; save then launch/reload game at same RuBox origin. Current game captures words at startup, so do not edit during live round.
