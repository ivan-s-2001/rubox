# Shlyuz: virtual foley + original sound layer

Source baseline: `ivan-s-2001/rubox@441cb4d5580952653f4377f6722f2dff688b123d`.

## Ready to integrate

- `audio/`: 66 newly authored stereo 48 kHz Vorbis effects (`sfx-<logical-event>-v[1-3].ogg`), ~1.10 MB total. Copy to `bunker-party/public/audio/` **without replacing** legacy effects.
- `foley-variants.json`: `sfxVariants` maps 22 logical event keys to three exact filenames each; `sfxDurationSec` maps file basename to measured decoded duration. `assets` includes design description, deterministic seed, hashes, decoded RMS and peaks. Integrate the two maps into runtime manifest, extend logical allowlist for `rules`, `round`, `discussion`, `shelter`.
- `generate_foley.py`: reproducible sample-free modal / shaped-grain synthesis. Source follows repository license; no new license grant is made. Original coherent material palette: paper/cardboard, cloth, wood, foot-thick steel, mechanism motor, latches, soft enclosure reflections. No third-party samples or imported melodies; no static hiss/noise bed.
- `validate_foley.py`: independent file-decoding integrity checks. `foley-validation.json` is actual run output.
- `audit_current.py` / `current-audio-audit.json`: baseline asset audit, only authorized repo files. Do not copy the temporary `original/` directory into the repository because originals already exist.
- The three variants differ in grains, modal response, timing, physical choreography; shuffle without immediate repetition. Do not equalize the designed event-to-event volume differences via per-file RMS normalization. Retain the original event-specific sounds as deterministic fallback if a variant is unavailable.

## Event palette, three variations each

| Event | Texture and meaning | Runtime target |
|---|---|---|
| profession | heavy dossier across desk, cover, stamp | salient but shorter than old musical sting |
| biology | swish/chart + soft body double resonance | neutral M/F, no distinct gender cue |
| health | medical note + metal tool slides into tray | distinct brighter material |
| hobby | wooden object / workbench + note | short playable detail |
| inventory | canvas zipper and buckle | object-specific action |
| fact | small paper tear and memo laid flat | lighter, more treble |
| dossier | thick folder lands and opens | fallback category |
| ability-reveal | special file retracts and resonant metal | dramatic, rare |
| ability-private | subdued fabric/document | local/private feedback only where already appropriate; never leak hidden action on TV |
| ability-change | paper swap / mechanical selector | transformation |
| ability-vote | override stamp into slot | weightier than ordinary vote |
| ready | discreet badge/latch | highly frequent, deliberately quiet |
| vote | pencil/paper fold, ballot slot | distinct player action |
| tally | tabulating counter wheels and stop | count/result trajectory |
| ballot-close | metal shutter slides to lock | cannot vote anymore |
| door | vault-pressure start, steel movement, locked door | phase impact |
| eliminated | descending pressure and closed hatch | rare result, low ominous tone |
| finale | final closure, soft ringing metal | rare long tail / resolution |
| rules | dossier pages settle | entry to instructions |
| round | counter mechanism advances one notch | distinct round transition |
| discussion | file quietly moves aside | background, low enough to speak |
| shelter | heavy observation hatch opens | distinct intro cue |

## Verified baseline and limits

Actual authorized baseline audio files: 18 TV SFX and seven CC0 music loops, all 25 hashes match existing repository manifests. The old 18 SFX are nearly uniformly −23.5 dBFS RMS regardless of importance; durations 0.567–2.20 seconds. Original new asset family has durations 0.44–2.14 sec, peaks −17.97…−7.83 dBFS, intentionally tiered RMS −31.30…−23.02 dBFS. Independent decoded checks: 66/66 valid unique files and exact SHA matching manifest, finite PCM, quiet 10ms tail, all peaks lower than −6 dBFS. Highest within-event normalized waveform cross-correlation 0.739, validating variants are not duplicates. This is technical QC only, not a human listening panel, not professional field recording.

The existing seven music loops retain their documented CC0 licences and bytes. RMS spread ~6.43 dB from anomaly (−16.20) to cosmic (−22.63); normalize/trim once per track at mixer input, preferably measured LUFS. Climate's endpoint sample discontinuity is 4.47 dB above its ordinary 95th-percentile step, so an appropriate short seam transition is worth testing (objective proxy, not perceptual claim). Crossfade only when phase music changes, do not restart on every reveal. Narrator stays intelligible, leave room for in-person voices. No permanent artificial noise bed.

## Audition

- `Shlyuz-SFX-audition.mp3` — 38s, one variant per event, grouped order; `-timestamps.json` lists names and time.
- `Shlyuz-SFX-all-variants.mp3` — 101.5s, all 66; grouped with short rests.
- `Shlyuz-Audio-Mix-Demo.mp3` — 52s offline mockup, seven exact Duty phrases from verified Git export, old CC0 score, original SFX. `mix-demo-timeline.json` includes each source and PCM equality proof. This is **not an engine recording**.
- `Shlyuz-Audio-Mix-Original-Score.mp3` — same 52s voice and SFX, new original scene music for lobby/rules, dossiers, discussion, votes; existing CC0 final track preserved. `mix-original-score-timeline.json` records sources and verification. This is **not an engine recording**.
