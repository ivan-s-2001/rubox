# Карта файлов «Шлюза»

Генерируется командой `npm run docs:files`. Из файлов, добавленных в Git. Медиа и временные артефакты скрыты; файлы, создаваемые сборкой/компилятором, помечены.

```text
bunker-party/
├── approved-source/
│   ├── assets/
│   │   ├── avatars/
│   │   │   ├── silhouettes/
│   │   │   │   ├── band.js
│   │   │   │   ├── cap.js
│   │   │   │   ├── crown.js
│   │   │   │   ├── goggles.js
│   │   │   │   ├── helmet.js
│   │   │   │   ├── medic.js
│   │   │   │   ├── top-hat.js
│   │   │   │   └── tuft.js
│   │   │   ├── slots/
│   │   │   │   ├── head-01.js
│   │   │   │   ├── head-02.js
│   │   │   │   ├── head-03.js
│   │   │   │   ├── head-04.js
│   │   │   │   ├── head-05.js
│   │   │   │   ├── head-06.js
│   │   │   │   ├── head-07.js
│   │   │   │   ├── head-08.js
│   │   │   │   ├── head-09.js
│   │   │   │   ├── head-10.js
│   │   │   │   ├── head-11.js
│   │   │   │   ├── head-12.js
│   │   │   │   ├── head-13.js
│   │   │   │   ├── head-14.js
│   │   │   │   ├── head-15.js
│   │   │   │   └── head-16.js
│   │   │   ├── dispatcher.js
│   │   │   ├── nameplate.js
│   │   │   └── portraits.js
│   │   ├── catastrophes/
│   │   │   ├── climate.js
│   │   │   ├── ecosystem.js
│   │   │   ├── oil.js
│   │   │   ├── scene.js
│   │   │   ├── solar.js
│   │   │   ├── theme-registry.js
│   │   │   └── tsunami.js
│   │   ├── core/
│   │   │   ├── authored-art.js
│   │   │   ├── primitives.js
│   │   │   └── story-typeset.js
│   │   ├── props/
│   │   │   ├── alarm.js
│   │   │   ├── body-scale.js
│   │   │   ├── card-back.js
│   │   │   ├── card-drawing.js
│   │   │   ├── category-map.js
│   │   │   ├── dossier.js
│   │   │   ├── fan.js
│   │   │   ├── fear-eyes.js
│   │   │   ├── height-tape.js
│   │   │   ├── icons.js
│   │   │   ├── ink-care.js
│   │   │   ├── ink-field.js
│   │   │   ├── ink-kit.js
│   │   │   ├── ink-leisure.js
│   │   │   ├── ink-routes.js
│   │   │   ├── ink-shelter.js
│   │   │   ├── ink-work.js
│   │   │   ├── microphone.js
│   │   │   ├── plunger.js
│   │   │   ├── skill-tools.js
│   │   │   ├── spider-fear.js
│   │   │   ├── spray.js
│   │   │   ├── supplies.js
│   │   │   ├── temper-masks.js
│   │   │   ├── valve.js
│   │   │   └── welding-mask.js
│   │   ├── rooms/
│   │   │   ├── archive.js
│   │   │   ├── battery.js
│   │   │   ├── beacon.js
│   │   │   ├── cable.js
│   │   │   ├── cold.js
│   │   │   ├── filter.js
│   │   │   ├── generator.js
│   │   │   ├── light-rack.js
│   │   │   ├── lock.js
│   │   │   ├── plants.js
│   │   │   ├── power.js
│   │   │   ├── press.js
│   │   │   ├── pump.js
│   │   │   ├── radio.js
│   │   │   ├── room-drawing.js
│   │   │   ├── store.js
│   │   │   ├── tank.js
│   │   │   ├── trolley.js
│   │   │   ├── tunnel.js
│   │   │   ├── ventilation.js
│   │   │   └── workshop.js
│   │   └── world/
│   │       ├── interior.js
│   │       ├── skyline.js
│   │       └── vault.js
│   ├── scenes/
│   │   ├── narrator.js
│   │   ├── special-result.js
│   │   └── story.js
│   ├── styles/
│   │   ├── animations/
│   │   │   ├── category-props.css
│   │   │   ├── entrance.css
│   │   │   ├── facial.css
│   │   │   ├── idle-world.css
│   │   │   └── staging.css
│   │   ├── catastrophes/
│   │   │   ├── base.css
│   │   │   ├── city-detail.css
│   │   │   ├── city.css
│   │   │   ├── climate.css
│   │   │   ├── ecosystem-detail.css
│   │   │   ├── ecosystem.css
│   │   │   ├── oil-detail.css
│   │   │   ├── oil.css
│   │   │   ├── reduced-motion.css
│   │   │   ├── solar-darkout.css
│   │   │   ├── solar-detail.css
│   │   │   ├── solar.css
│   │   │   ├── theme-colors.css
│   │   │   ├── title-copy.css
│   │   │   ├── tsunami-crest.css
│   │   │   ├── tsunami.css
│   │   │   └── water.css
│   │   ├── captions-reactions.css
│   │   ├── fonts.css
│   │   ├── narrator.css
│   │   ├── primitives.css
│   │   ├── stage.css
│   │   ├── surfaces.css
│   │   └── transition-layer.css
│   ├── approved-opening-part.js
│   ├── approved-play-part.js
│   ├── assets-manifest.json
│   ├── bridge.js
│   ├── build.mjs
│   ├── README.md
│   ├── source-manifest.mjs
│   └── transition.js
├── audio-source/
│   ├── physical-v3/
│   │   ├── foley-v3/
│   │   │   ├── audio/
│   │   │   ├── generate_v3.py
│   │   │   └── object-v3-manifest.json
│   │   └── hybrid/
│   │       ├── sources/
│   │       ├── generate_hybrid.py
│   │       └── source-manifest.json
│   ├── current-audio-audit.json
│   ├── effects-manifest.json
│   ├── foley-validation.json
│   ├── foley-variants.json
│   ├── generate_foley.py
│   ├── hybrid-D-manifest.json
│   ├── manifest.json
│   ├── mix-demo-timeline.json
│   ├── mix-original-score-timeline.json
│   ├── prepare_cc0.py
│   ├── README-foley.md
│   ├── README-score.md
│   ├── render_original_score.py
│   ├── score-manifest.json
│   ├── score-qa-report.json
│   └── validate_foley.py
├── content/
│   ├── catalog/
│   │   ├── art/
│   │   │   ├── alarm.json
│   │   │   ├── arrow.json
│   │   │   ├── biology-f.json
│   │   │   ├── biology-m.json
│   │   │   ├── body.json
│   │   │   ├── card-back.json
│   │   │   ├── catastrophe-05.json
│   │   │   ├── catastrophe-13.json
│   │   │   ├── catastrophe-23.json
│   │   │   ├── catastrophe-26.json
│   │   │   ├── catastrophe-28.json
│   │   │   ├── clock.json
│   │   │   ├── cross.json
│   │   │   ├── dispatcher.json
│   │   │   ├── dossier.json
│   │   │   ├── fan.json
│   │   │   ├── head-01.json
│   │   │   ├── head-02.json
│   │   │   ├── head-03.json
│   │   │   ├── head-04.json
│   │   │   ├── head-05.json
│   │   │   ├── head-06.json
│   │   │   ├── head-07.json
│   │   │   ├── head-08.json
│   │   │   ├── head-09.json
│   │   │   ├── head-10.json
│   │   │   ├── head-11.json
│   │   │   ├── head-12.json
│   │   │   ├── head-13.json
│   │   │   ├── head-14.json
│   │   │   ├── head-15.json
│   │   │   ├── head-16.json
│   │   │   ├── height-tape.json
│   │   │   ├── index.json
│   │   │   ├── lock.json
│   │   │   ├── microphone.json
│   │   │   ├── mute.json
│   │   │   ├── personality.json
│   │   │   ├── phobia.json
│   │   │   ├── plunger.json
│   │   │   ├── prop-bunk.json
│   │   │   ├── prop-food.json
│   │   │   ├── prop-med.json
│   │   │   ├── reaction.json
│   │   │   ├── ready.json
│   │   │   ├── room-plants.json
│   │   │   ├── room-power.json
│   │   │   ├── room-radio.json
│   │   │   ├── room-seed-store.json
│   │   │   ├── room-service.json
│   │   │   ├── room-store.json
│   │   │   ├── room-tank.json
│   │   │   ├── room-terrarium.json
│   │   │   ├── room.json
│   │   │   ├── skill.json
│   │   │   ├── skyline.json
│   │   │   ├── sound.json
│   │   │   ├── spider-fear.json
│   │   │   ├── spray.json
│   │   │   ├── star.json
│   │   │   ├── unlock.json
│   │   │   ├── valve.json
│   │   │   ├── vault.json
│   │   │   ├── wait.json
│   │   │   └── welding.json
│   │   ├── audio/
│   │   │   └── manifest.json
│   │   ├── avatars/
│   │   │   ├── avatar-01.json
│   │   │   ├── avatar-02.json
│   │   │   ├── avatar-03.json
│   │   │   ├── avatar-04.json
│   │   │   ├── avatar-05.json
│   │   │   ├── avatar-06.json
│   │   │   ├── avatar-07.json
│   │   │   ├── avatar-08.json
│   │   │   ├── avatar-09.json
│   │   │   ├── avatar-10.json
│   │   │   ├── avatar-11.json
│   │   │   ├── avatar-12.json
│   │   │   ├── avatar-13.json
│   │   │   ├── avatar-14.json
│   │   │   ├── avatar-15.json
│   │   │   ├── avatar-16.json
│   │   │   └── index.json
│   │   ├── cards/
│   │   │   ├── biology.json
│   │   │   ├── body.json
│   │   │   ├── fact.json
│   │   │   ├── health.json
│   │   │   ├── hobby.json
│   │   │   ├── inventory.json
│   │   │   ├── personality.json
│   │   │   ├── phobia.json
│   │   │   ├── profession.json
│   │   │   └── skill.json
│   │   ├── catastrophes/
│   │   │   ├── 05/
│   │   │   │   ├── shelters/
│   │   │   │   │   ├── climate-collector.json
│   │   │   │   │   ├── climate-greenhouse.json
│   │   │   │   │   └── climate-wind.json
│   │   │   │   ├── events.json
│   │   │   │   ├── finales.json
│   │   │   │   ├── scenario.json
│   │   │   │   └── topology.json
│   │   │   ├── 13/
│   │   │   │   ├── shelters/
│   │   │   │   │   ├── tsunami-beacon.json
│   │   │   │   │   ├── tsunami-harbour.json
│   │   │   │   │   └── tsunami-slope.json
│   │   │   │   ├── events.json
│   │   │   │   ├── finales.json
│   │   │   │   ├── scenario.json
│   │   │   │   └── topology.json
│   │   │   ├── 23/
│   │   │   │   ├── shelters/
│   │   │   │   │   ├── botanic-archive.json
│   │   │   │   │   ├── vegetable-depot.json
│   │   │   │   │   └── weather-station.json
│   │   │   │   ├── events.json
│   │   │   │   ├── finales.json
│   │   │   │   ├── scenario.json
│   │   │   │   └── topology.json
│   │   │   ├── 26/
│   │   │   │   ├── shelters/
│   │   │   │   │   ├── civil-radio.json
│   │   │   │   │   ├── old-metro.json
│   │   │   │   │   └── printing-archive.json
│   │   │   │   ├── events.json
│   │   │   │   ├── finales.json
│   │   │   │   ├── scenario.json
│   │   │   │   └── topology.json
│   │   │   └── 28/
│   │   │       ├── shelters/
│   │   │       │   ├── depot.json
│   │   │       │   ├── greenhouse.json
│   │   │       │   └── relay.json
│   │   │       ├── events.json
│   │   │       ├── finales.json
│   │   │       ├── scenario.json
│   │   │       └── topology.json
│   │   ├── narrator/
│   │   │   ├── abilities/
│   │   │   │   ├── cancel-special.adult.json
│   │   │   │   ├── cancel-special.family.json
│   │   │   │   ├── discover-secret.adult.json
│   │   │   │   ├── discover-secret.family.json
│   │   │   │   ├── discover.adult.json
│   │   │   │   ├── discover.family.json
│   │   │   │   ├── grant-special.adult.json
│   │   │   │   ├── grant-special.family.json
│   │   │   │   ├── heal.adult.json
│   │   │   │   ├── heal.family.json
│   │   │   │   ├── peek.adult.json
│   │   │   │   ├── peek.family.json
│   │   │   │   ├── private-change.adult.json
│   │   │   │   ├── private-change.family.json
│   │   │   │   ├── remove-phobia.adult.json
│   │   │   │   ├── remove-phobia.family.json
│   │   │   │   ├── reroll.adult.json
│   │   │   │   ├── reroll.family.json
│   │   │   │   ├── reserve.adult.json
│   │   │   │   ├── reserve.family.json
│   │   │   │   ├── reveal.adult.json
│   │   │   │   ├── reveal.family.json
│   │   │   │   ├── room-break.adult.json
│   │   │   │   ├── room-break.family.json
│   │   │   │   ├── room-repair.adult.json
│   │   │   │   ├── room-repair.family.json
│   │   │   │   ├── steal-inventory.adult.json
│   │   │   │   ├── steal-inventory.family.json
│   │   │   │   ├── supplies.adult.json
│   │   │   │   ├── supplies.family.json
│   │   │   │   ├── swap.adult.json
│   │   │   │   ├── swap.family.json
│   │   │   │   ├── vote-ban-boost.adult.json
│   │   │   │   ├── vote-ban-boost.family.json
│   │   │   │   ├── vote-ban.adult.json
│   │   │   │   ├── vote-ban.family.json
│   │   │   │   ├── vote-boost.adult.json
│   │   │   │   ├── vote-boost.family.json
│   │   │   │   ├── vote-cancel-boost.adult.json
│   │   │   │   ├── vote-cancel-boost.family.json
│   │   │   │   ├── vote-deflect.adult.json
│   │   │   │   ├── vote-deflect.family.json
│   │   │   │   ├── vote-shield.adult.json
│   │   │   │   └── vote-shield.family.json
│   │   │   ├── categories/
│   │   │   │   ├── biology.adult.json
│   │   │   │   ├── biology.family.json
│   │   │   │   ├── body.adult.json
│   │   │   │   ├── body.family.json
│   │   │   │   ├── fact.adult.json
│   │   │   │   ├── fact.family.json
│   │   │   │   ├── health.adult.json
│   │   │   │   ├── health.family.json
│   │   │   │   ├── hobby.adult.json
│   │   │   │   ├── hobby.family.json
│   │   │   │   ├── inventory.adult.json
│   │   │   │   ├── inventory.family.json
│   │   │   │   ├── personality.adult.json
│   │   │   │   ├── personality.family.json
│   │   │   │   ├── phobia.adult.json
│   │   │   │   ├── phobia.family.json
│   │   │   │   ├── profession.adult.json
│   │   │   │   ├── profession.family.json
│   │   │   │   ├── skill.adult.json
│   │   │   │   └── skill.family.json
│   │   │   └── phases/
│   │   │       ├── ability-used.adult.json
│   │   │       ├── ability-used.family.json
│   │   │       ├── discussion-open.adult.json
│   │   │       ├── discussion-open.family.json
│   │   │       ├── discussion-ready.adult.json
│   │   │       ├── discussion-ready.family.json
│   │   │       ├── final-result.adult.json
│   │   │       ├── final-result.family.json
│   │   │       ├── final-threat.adult.json
│   │   │       ├── final-threat.family.json
│   │   │       ├── intro-briefing.adult.json
│   │   │       ├── intro-briefing.family.json
│   │   │       ├── intro-catastrophe.adult.json
│   │   │       ├── intro-catastrophe.family.json
│   │   │       ├── intro-shelter.adult.json
│   │   │       ├── intro-shelter.family.json
│   │   │       ├── lobby.adult.json
│   │   │       ├── lobby.family.json
│   │   │       ├── paused.adult.json
│   │   │       ├── paused.family.json
│   │   │       ├── reveal-reaction.adult.json
│   │   │       ├── reveal-reaction.family.json
│   │   │       ├── reveal-speaking.adult.json
│   │   │       ├── reveal-speaking.family.json
│   │   │       ├── reveal-turn.adult.json
│   │   │       ├── reveal-turn.family.json
│   │   │       ├── round-open.adult.json
│   │   │       ├── round-open.family.json
│   │   │       ├── rules-cards.adult.json
│   │   │       ├── rules-cards.family.json
│   │   │       ├── rules-discussion.adult.json
│   │   │       ├── rules-discussion.family.json
│   │   │       ├── rules-shelter.adult.json
│   │   │       ├── rules-shelter.family.json
│   │   │       ├── rules-survival.adult.json
│   │   │       ├── rules-survival.family.json
│   │   │       ├── rules-vote.adult.json
│   │   │       ├── rules-vote.family.json
│   │   │       ├── story-choice.adult.json
│   │   │       ├── story-choice.family.json
│   │   │       ├── story-consequence.adult.json
│   │   │       ├── story-consequence.family.json
│   │   │       ├── story-discovery.adult.json
│   │   │       ├── story-discovery.family.json
│   │   │       ├── story-prepare.adult.json
│   │   │       ├── story-prepare.family.json
│   │   │       ├── story-secret.adult.json
│   │   │       ├── story-secret.family.json
│   │   │       ├── vote-close.adult.json
│   │   │       ├── vote-close.family.json
│   │   │       ├── vote-defense.adult.json
│   │   │       ├── vote-defense.family.json
│   │   │       ├── vote-elimination.adult.json
│   │   │       ├── vote-elimination.family.json
│   │   │       ├── vote-open.adult.json
│   │   │       ├── vote-open.family.json
│   │   │       ├── vote-tie.adult.json
│   │   │       └── vote-tie.family.json
│   │   ├── rules/
│   │   │   └── guide.json
│   │   ├── special-cards/
│   │   │   ├── abilities.json
│   │   │   ├── goals.json
│   │   │   └── templates.json
│   │   ├── universal/
│   │   │   ├── events.json
│   │   │   └── finales.json
│   │   └── manifest.json
│   ├── studio/
│   │   ├── active-record.mjs
│   │   ├── active.json
│   │   ├── approved-art-baseline.json
│   │   ├── ART-CATALOG.md
│   │   ├── art-validator.mjs
│   │   ├── art-validator.test.mjs
│   │   ├── audio-disk-validator.mjs
│   │   ├── audio-provenance-baseline.json
│   │   ├── AVATAR-CATALOG.md
│   │   ├── baseline-review.json
│   │   ├── build-editor.mjs
│   │   ├── catalog.mjs
│   │   ├── catalog.test.mjs
│   │   ├── compiled.json [generated]
│   │   ├── editor-data.js [generated]
│   │   ├── editor.css
│   │   ├── editor.html
│   │   ├── editor.js
│   │   ├── EDITOR.md
│   │   ├── editor.test.py
│   │   ├── generated-specials.test.mjs
│   │   ├── migrate-baseline.mjs
│   │   ├── narrative-events.test.mjs
│   │   ├── narrator-contract.json
│   │   ├── NARRATOR-SPECIAL.md
│   │   ├── narrator-validator.mjs
│   │   ├── narrator-validator.test.mjs
│   │   ├── README.md
│   │   ├── runtime-art.mjs
│   │   ├── runtime-art.test.mjs
│   │   ├── runtime-catalog.mjs
│   │   ├── runtime-catalog.test.mjs
│   │   ├── runtime-http.test.mjs
│   │   ├── runtime-narrative.mjs
│   │   ├── runtime-narrative.test.mjs
│   │   ├── special-template-contract.json
│   │   ├── special-template-validator.mjs
│   │   ├── test-fixture.mjs
│   │   ├── validator.mjs
│   │   └── VOICE-BANK.md
│   ├── voice-reference/
│   │   ├── profile.json
│   │   └── README.md
│   ├── active-catalog.mjs
│   ├── active-catalog.test.mjs
│   ├── active-extension.json
│   ├── air-questions.json
│   ├── build-editor.mjs
│   ├── card-definitions.json
│   ├── card-definitions.mjs
│   ├── card-definitions.test.mjs
│   ├── catalog-validator.mjs
│   ├── catalog.mjs
│   ├── catalog.test.mjs
│   ├── editor-data.js [generated]
│   ├── editor.css
│   ├── editor.html
│   ├── editor.js
│   ├── EDITOR.md
│   ├── editor.test.py
│   ├── extension.example.json
│   ├── extension.schema.json
│   ├── extra-categories.json
│   ├── extra-category-family-allowlist.json
│   └── family-text.mjs
├── docs/
│   └── CONTENT-AUTHORING.md
├── public/
│   ├── audio/
│   ├── approved-catastrophe-intro.css [generated]
│   ├── approved-font-caveat.txt
│   ├── approved-font-ibm-plex-sans.txt
│   ├── approved-font-manrope.txt
│   ├── approved-font-oswald.txt
│   ├── approved-layout.css [generated]
│   ├── approved-phone.css
│   ├── approved-phone.js
│   ├── approved-prototype.css
│   ├── approved-prototype.js [generated]
│   ├── art.js
│   ├── audio-manifest.js
│   ├── audio-mixer.js
│   ├── font.css
│   ├── index.html
│   ├── local-tts-tv.js
│   ├── motion-mode.js
│   ├── phone.js
│   ├── titles.js
│   ├── ui.js
│   └── voice-energetic.js
├── qr/
│   ├── index.js
│   ├── LICENSE
│   ├── package.json
│   ├── QR8bitByte.js
│   ├── QRBitBuffer.js
│   ├── QRErrorCorrectLevel.js
│   ├── QRMaskPattern.js
│   ├── QRMath.js
│   ├── QRMode.js
│   ├── QRPolynomial.js
│   ├── QRRSBlock.js
│   └── QRUtil.js
├── runtime/
│   ├── network.mjs
│   ├── network.test.mjs
│   ├── seat-return.mjs
│   ├── seat-return.test.mjs
│   ├── static-http.mjs
│   └── static-http.test.mjs
├── story-design/
│   ├── adult-narrator-bank.json
│   ├── card-capabilities.json
│   ├── catastrophe-intros.html
│   ├── climate-intro.html
│   ├── engine.mjs
│   ├── engine.test.mjs
│   ├── live-special.test.mjs
│   ├── live.mjs
│   ├── live.test.mjs
│   ├── phone-browser.test.py
│   ├── playtest-personas-conflicts.test.mjs
│   ├── playtest-personas-http.mjs
│   ├── playtest-personas.mjs
│   ├── README.md
│   ├── shelter-map.html
│   ├── special-effects.mjs
│   ├── special-effects.test.mjs
│   ├── story-05.json
│   ├── story-13.json
│   ├── story-23.json
│   ├── story-26.json
│   ├── story-28.json
│   ├── story-narrator.test.mjs
│   ├── story-universal.json
│   ├── topology.json
│   └── tv-browser.test.py
├── ABILITIES.md
├── abilities.test.mjs
├── ability-catalog.ts
├── ability-http.test.mjs
├── adult-content.json
├── adult-content.mjs
├── adult-content.test.mjs
├── ai-director-profile.example.json
├── ai-director.mjs
├── ai-director.test.mjs
├── AI-HOST.md
├── ai-host.mjs
├── ai-host.test.mjs
├── ai-readout.test.mjs
├── ai-screen.test.mjs
├── announced-beat.test.mjs
├── append-voice-bank.mjs
├── append-voice-bank.test.mjs
├── approved-avatar.test.mjs
├── approved-browser.test.py
├── approved-catastrophe-intro.test.mjs
├── approved-css-art.test.mjs
├── approved-css-only.test.py
├── APPROVED-CSS.md
├── approved-font-http.test.mjs
├── approved-live.test.py
├── approved-narrator-render.test.mjs
├── approved-package.test.mjs
├── approved-profile.test.mjs
├── approved-render.test.mjs
├── approved-special-render.test.mjs
├── approved-story.test.mjs
├── ART-NEXT.md
├── asset-perf-fixtures.mjs
├── asset-perf.test.py
├── asset-render-perf.mjs
├── assets-refactor.test.mjs
├── audience-http.test.mjs
├── audience.mjs
├── audience.test.mjs
├── audio-assets.test.mjs
├── audio-http.test.mjs
├── audio-mixer-direction.test.mjs
├── audio-mixer-tail.test.mjs
├── AUDIO-MIXER-V2.md
├── audio-mixer.test.mjs
├── audio-music-cinematic.test.mjs
├── audio-preview-browser.test.py
├── audio-routing-browser.test.py
├── biology-icon-map.json
├── bot-browser.test.py
├── bot-clear.test.mjs
├── bot-controller.mjs
├── bot-controller.test.mjs
├── bot-http.test.mjs
├── builtin-voice-http.test.mjs
├── camp.mjs
├── camp.test.mjs
├── caption.test.mjs
├── category-narrator.test.mjs
├── classic.json
├── crash-recovery.test.py
├── custom-css-art.test.mjs
├── cycle.test.mjs
├── deck-baseline.json
├── deck-expansion.test.mjs
├── demo.mjs
├── DESIGN-QA.md
├── desktop-launch.test.mjs
├── DIRECTOR-CONTRACT.md
├── dispatcher.json
├── dispatcher.mjs
├── download-qwen-duty.py
├── duty-bank-loader.mjs
├── duty-bank-loader.test.mjs
├── duty-bank-reuse.mjs
├── duty-bank-reuse.test.mjs
├── duty-pools.mjs
├── duty-preview-http.test.mjs
├── duty-preview-text.mjs
├── ENGINE.md
├── extra-categories.test.mjs
├── family-card-allowlist.json
├── family-scenarios.json
├── finale.test.mjs
├── fixture-worker.mjs
├── focus-regression.test.py
├── generated-special-live.test.mjs
├── generated-special-phone-live.test.py
├── guest-session-cap.test.mjs
├── hybrid-tts.mjs
├── hybrid-tts.test.mjs
├── local-tts-tv.test.mjs
├── local-tts.mjs
├── local-tts.test.mjs
├── loudness.test.mjs
├── motion-mode.test.mjs
├── narration-http.test.mjs
├── narrator-tv-browser.test.py
├── natural.test.mjs
├── network-qr-browser.test.py
├── network-refresh.test.mjs
├── new-cards-manifest.json
├── onboard-browser.test.py
├── open-vote.test.mjs
├── openbunker.mjs
├── pack-voice-bank.mjs
├── package.json
├── phone-actions.test.py
├── phone-direction.test.py
├── phone-phase-layout.test.py
├── phone-return.test.py
├── phone-special-target.test.py
├── prepare-duty-stress.py
├── prepare-duty-stress.test.py
├── presentation-hold.test.mjs
├── qwen-duty-smoke-plan.py
├── qwen-duty-worker.py
├── qwen-duty-worker.test.py
├── README.md
├── rebrand-fixtures.mjs
├── reconnect-stamp.test.mjs
├── release-rules-audit.test.mjs
├── render-duty-bank.py
├── render-duty-bank.test.py
├── reveal-ui.test.mjs
├── room-icons.test.mjs
├── RU-STRESS-REVIEW.md
├── rules-guide.mjs
├── rules-guide.test.mjs
├── rules-voice-gate.test.mjs
├── rules.ts
├── runtime.mjs
├── sc.json
├── scenario-catalog-http.test.mjs
├── scenario.mjs
├── scene-ballot-fixtures.mjs
├── server.mjs
├── session.mjs
├── sfx-routing.test.mjs
├── silero-worker.py
├── START.cmd
├── studio-voice-plan.mjs
├── studio-voice-plan.test.mjs
├── transport-adversarial.test.mjs
├── transport.test.mjs
├── tv-ability-fixtures.mjs
├── tv-direction-audit.test.py
├── UX.md
├── verify-duty-bank.mjs
├── verify-duty-desktop.mjs
├── voice-ability-order-http.test.mjs
├── voice-accent.py
├── voice-accent.test.py
├── voice-bank-coverage.test.mjs
├── voice-bank-plan.mjs
├── voice-bank.mjs
├── voice-bank.test.mjs
├── voice-category-intros.mjs
├── voice-energetic-browser.test.py
├── voice-gate-http.test.mjs
├── voice-gate.mjs
├── voice-gate.test.mjs
├── voice-lifecycle-browser.test.py
├── voice-natural.mjs
├── voice-phrases.mjs
├── voice-reload.test.mjs
├── voice-room.test.mjs
├── voice-speed-http.test.mjs
└── voice-variety.test.mjs
desktop/
├── build/
│   ├── asset-manifest.json
│   ├── generate-app-icon.py
│   ├── INSTALLER-ART.md
│   ├── installer.nsh
│   ├── installer.nsi
│   ├── package.ps1
│   └── verify-branding.ps1
├── approved-web.mjs
├── host.cjs
├── launch-port.cjs
├── LocalServer.cs
├── nsis-wizard.test.ps1
├── package-lock.json
├── package.json
├── prepare.mjs
├── Shlyuz.csproj
├── voice-runtime.lock.json
└── Window.cs
scripts/
├── site-qa.cjs
└── update-file-map.mjs
site/
├── art/
│   ├── alarm.js
│   ├── card-back.js
│   ├── demo.js
│   ├── entrance.css
│   ├── facial.css
│   ├── game.css
│   ├── game.js
│   ├── hero.js
│   ├── idle-world.css
│   ├── narrator.js
│   ├── primitives.css
│   ├── primitives.js
│   ├── room.js
│   ├── valve.js
│   └── vault.js
├── approved-font-caveat.txt
├── approved-font-ibm-plex-sans.txt
├── approved-font-manrope.txt
├── approved-font-oswald.txt
├── favicon.svg
├── index.html
├── releases.js
└── robots.txt
```
