# Windows LAN gate — preliminary candidate, 28 December 2026

**Scope:** candidate with earlier camera art, not final release. Tested commit `b60f83a33a85e2bd951829c3f6e567c9dc0c2f51`.
GitHub run [52292696811](https://github.com/ivan-s-2001/rubox/actions/runs/52292696811), job 161719885342. Actual Windows runner, fresh per-user NSIS install.

- Build and 14/14 automated tests passed, including 1,000-item UTF-8 bank import and byte-split regression.
- Installed RuBox.exe PID owned listening socket 0.0.0.0:8787; no external executable required.
- Selected non-loopback LAN IPv4 was the real assigned Windows address 10.1.0.108; decoded QR matched the advertised URL, actual HTTP health endpoint returned success.
- Remote host/ editor creation denied; five independent 320 px browser contexts used the real advertised non-loopback address rather than localhost. Ready, reload, first round answer/reveal, room close passed.
- Normal packaged application restart created a new room; previous room invalid.
- **Not tested:** physical phone scan, actual user's router, Windows firewall profile on user's machine or real Wi-Fi ingress from different hardware. These remain release acceptance criteria.

Actual log:
```
PACKAGED_LISTENER_OK REAL_ASSIGNED_IPV4 QR_DECODE_MATCH REMOTE_HOST_DENIED 10.1.0.108
PASS 5 independent 320px browser clients on advertised non-loopback LAN URL; ready/reload/answer/reveal/close
PASS packaged application restart, new room, old room invalid; physical Wi-Fi phone not tested
```

Artifacts (download may require GitHub sign-in):
- [Installer candidate #18049221438](https://github.com/ivan-s-2001/rubox/actions/runs/52292696811/artifacts/18049221438), ZIP SHA256 `3ddd71940bcfd86d43f3c62d86b187973b68255498d278304a1a0d728aba724a`
- Actual extracted installer: 115646236 bytes, SHA256 `5005e61092a74bd1da7ef582b6f1413421f6cf753e07ce6cf90a71d9276e4441`.
- [Screenshots #18049760967](https://github.com/ivan-s-2001/rubox/actions/runs/52292696811/artifacts/18049760967), SHA256 `dd06f890be066ef3ade1bfbaffc08bbdbe8f78a0c73c3b3a131480f67c36d2cc`.
- [Dependency lock #18049716103](https://github.com/ivan-s-2001/rubox/actions/runs/52292696811/artifacts/18049716103), SHA256 `64843e5fbdfaa51218d0abc311faafa7b1dccb75d7dd614715504ec87032b7a4`. Exact lock committed as `8cbc3fa6c4815b198ae5c70e7af884003d56a5b1`.

No GitHub release or merge to main was performed. Re-run the gate on the exact final integrated commit before publication.
