# Смена сцен ведущего: TV blocking
Отдельный optional CSS `public/classic/classic-host-blocking-expert.css`,
основан на снимке 6c169a8. Не надо использовать постоянный sideHost:
он сейчас включён весь prompt/reveal у board/popular/quiz.

## Минимальный DOM

Вместо постоянного бокового блока разделить его на существующий один
текстовый статус в header и декоративный актёр в `.stage-layout`.
Сохранить действующий voiceSequence, кнопки, очки, phase и aria-live поля.

```html
<div class="game-shell broadcast theme-blue directed"
 data-motion="expert" data-event-kind="board-select" data-event-epoch="42"
 data-host-direction="expert" data-host-shot="announce"
 data-host-beat="enter" data-host-space="open" data-voice-active="true">
 <header class="game-header">
  <div class="event-host-caption">
   <strong class="presenter-name">Аркадий</strong>
   <div class="host-caption" role="status"><p>Тема за 300 очков. Слушаем!</p></div>
  </div>
  <!-- existing game meta and host-only utilities -->
 </header>
 <div class="stage-layout">
  <section class="stage phase-prompt"><!-- existing actual question --></section>
  <div class="scene-actor screen-host mood-talk" aria-hidden="true"
       data-motion-target="presenter">
   <!-- existing portrait(k,mood,"cameo-portrait"), including original
        3-cel mouth and gesture strips when appropriate, no duplicate text -->
  </div>
 </div>
 <!-- existing scores and host-toolbar -->
</div>
```

Link new CSS after `classic.css`, `classic-motion-expert.css` and
`classic-scenes.css`. Disable legacy `side-host-layout` for this opt-in.
If styling references to this legacy class remain desirable, port only the
art styles (not side column sizing) after validation.

## Fresh visual beat

Use existing `stageMotion(previous)` event kind, not a second rules engine.
Immediately after building the shell choose a visual shot. Stage contents and
host controls never wait; they are already true and accessible.

| Event | Visual shot |
| --- | --- |
| board-select | announce, <=650ms |
| board-reveal | reaction, <=500ms |
| board-return | focus: only spent tile closure; no actor |
| word-start | announce, <=700ms |
| word-hit | focus + stamp and actual row; portrait only for exceptional reveal |
| word-miss / word-reveal | reaction, <=450ms |
| popular-start | announce, <=700ms |
| popular-hit / popular-repeat | focus with actual row/medal/bank cue |
| popular-miss / popular-reveal | short reaction, <=450ms, only if safe |
| closest-start | announce, <=700ms |
| closest-in | focus; never bounce actor for every submitted number |
| closest-reveal | short reaction after correctness, <=450ms, only if safe |
| quiz-start | announce, <=700ms |
| quiz-reveal | reaction, <=500ms |
| score-award / score-penalty | optional reaction <=450ms, score immediately true |
| final | final shot <=950ms, rank remains readable |
| neutral/undo/restore/focus | focus; cancel old shot |

For each shot, set `data-host-beat="enter"`. On visual dwell expiry set
`"exit"` (120ms), then `data-host-shot="focus"`,
`data-host-beat="rest"`. If reduced-motion, skip transitional animation and
use a static brief shot/focus (same content). No render, voice requeue,
score mutation, phase advancement or disabled control in these callbacks.
Never wait for full question audio: long audio can continue from offstage,
caption stays visible. If actual clip ends early, optionally cut after a
minimum 350ms visual beat so it does not flash. With mute the same short
caption remains after portrait recesses.

Cancel every deferred visual callback on any render incl undo/reload/skip;
check both actual shell identity and `data-event-epoch` before dataset edits.
Do **not** create a new gameplay delay. Existing `n.playing` still drives
`data-voice-active` only. If actor present, choose talking sprite while actual
speech plays, otherwise fresh one-shot gesture; do not layer both.

## Space contract

`data-host-space="dense"` is the safe default. Only assign `open` when
wide/short content has a measured reserved lane. CSS itself limits it to
>=1200×780. On 800×600/1280×720 and dense cases keep captain/caption-only;
all actual field elements and controls retain screen. No large overlays.

Candidate heuristics (always test exact dimensions):
- board: short prompt/reveal only, not the entire tabular board.
- word: short word, few players and short prompt. Long 24-letter custom
  pack stays dense, as does alphabet with little height.
- popular: safe only 3–4 rows in open phase; 6 rows => dense, no actor over board.
- closest: short prompt and <=5 inputs; crowded numeric ruler always dense.
- quiz: short question/short options, not a long correct answer.
- final: short ranking only, 10 players => dense.

After activation measure actual stage child scrollHeight/Width, stage/score/
toolbar bounding boxes and actor box; if any overflow, revoke open instantly
and fall back to focus/caption-only. This is a visual optimization; it never
changes data, score or controls. Use the existing geometry harness rather than
dropping text or reducing all fonts. Re-check on resize.

This layer doesn't promise full screen cinematics without safety checks.
Its point is: a different actor blocking at real events, no perpetual
portrait, distinct game framing. Open shot can be interrupted instantly;
scene remains valid after rapid events, skip, undo, mute or restore.

## Visual blocking (wide / open)

- Board: host under question at central physical podium, reaction lower-left.
- Word: lexical workshop actor LEFT of composing machine for question, then
  the stamp/ink does the revealing; brief compact reaction away from tiles.
- Popular: microphone and host central ABOVE question+ranking; after the ask
  full one-column board, short reaction top-left only if open; no permanent wing.
- Closest: robot RIGHT of instrument on prompt, then ruler and numbers own
  entire screen; optional result reaction lower-right without covering data.
- Quiz: Rита near the clapper lower-left on ask, then full options; optional
  reaction below/right after result. Dynamic text remains DOM.
- Final: actual ranking remains primary; one short actor celebratory lane.

This CSS/docs are isolated and unintegrated, no browser/engine test claim.
Use existing actual voice, rank, geometry and browser tests plus new checks:
fresh shot -> focus after <1.2s, actor no bounding area in focus/neutral/dense,
old epoch visual timer cannot change new shell, caption retained with mute,
actor never overlaps stage/scores/toolbar, all custom longest prompts still
fully visible. Compare computed screenshots at phase entrance and after 1s.
