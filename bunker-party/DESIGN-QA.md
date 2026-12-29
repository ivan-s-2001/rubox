# Шлюз — visual craft and acceptance

The game is a shared-room cinematic Russian card game, not a generic dashboard. Keep the approved tactical dossier identity: worn paper, cold illustrated steel, warm amber guidance, explicit red/green game outcomes, readable Oswald display and Manrope body type. Preserve the existing HTML/CSS and authoritative game state.

## Design layers

1. **Focal hierarchy.** TV shows the current phase and its one most important fact, actor, card or result. A phone shows the currently available action before administrative/testing controls. Do not make a secondary action look more important than a legal primary action.
2. **Composition.** TV dossiers must retain every player and accurate public-card overflow counts, even at 1280×720 with 16 long Cyrillic names. Sparse dossiers may use more space; dense ones must not hide a participant, public opening or voting status. Phone screens require no horizontal scroll at 320px and must respect fixed navigation when focusing a control.
3. **Typography.** Keep the established Russian typefaces. Apply optical spacing and suitable weight/line-height per role. Increase important labels rather than increasing every label; do not cast dark shadows onto dark text printed on light paper. Keep numerical data stable.
4. **Imagery.** Original approved visual source paths, dimensions, format and alpha are immutable. Winter assets use the same relative path under `public/new/`. True new semantic content has new stable asset IDs. Never imply a copied original has been redrawn, nor assign a generic unrelated illustration to new story/card content. Seasonal catalog art is accepted only when the reviewed asset's `contentId` matches the real item. Scenario incident symbols describe the actual story, not its soundtrack.
5. **Materials and lighting.** Use the approved raster assets, atlas paper, metallic frames and subtle frosted highlights. Keep one consistent light source and a restrained accent; avoid random glass, gradients, or generic vector substitutions. Light paper needs crisp dark text; dark technical controls need readable text against the actual composited texture.
6. **Interaction.** A destructive vote uses the existing red material; settings that cycle an enumerated value remain buttons, while true binary switches expose the actual checked state. Touch controls remain at least 44 CSS px. Do not use color as the only state indicator. Focus must remain outside fixed bars, even when scrolling automatically.
7. **Motion.** Purposeful scene changes, restrained card opening and event feedback, no animation reset on polling. Respect reduced motion. Keep voice/audio and gameplay timing independent from decorative visual motion.

## Acceptance

- Use actual game entry points, not a static mockup: 5 and 16 participants, 320/390px phone and landscape, 720p/FHD TV, family/adult, winter and neutral, real view/projection and vote/ability flows.
- Compare same-state data before/after for a targeted change, including long titles/names, dense lists, prior public card counts, focus/keyboard, disabled/error/loading and reduced motion. Inspect the complete composition after each change.
- Test real packaged HTTP resources against the manifest and verify every original and seasonal path separately; keep original neutral assets byte-identical. `winter-assets-http.test.mjs` verifies all declared roots, `winter-scenario-art.test.py` verifies real scenario scenes, `winter-incident-art.test.py` verifies correct semantic symbols on both surfaces.
- Never infer physical-device performance from cloud rendering. Distinguish software browser/Windows CI from the user's own TV, phone and home network.

This policy documents the existing approved identity and acceptance standards, not a mandate to replace the application framework or redraw every asset indiscriminately.
