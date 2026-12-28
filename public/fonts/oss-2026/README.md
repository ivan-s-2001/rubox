# RuBox typography kit (optional)

This is the actual offline WOFF2 specimen, not a game screenshot or a release modification.

Six distinct headings: Russo One (Своя игра), Rubik Bubbles (Рисовалка logo only), Podkova (Брехня), Balsamiq Sans Bold (Кто я?), Unbounded (Хронология), Tektur (Ближе к числу). Golos Text is the readable shared body/functional UI, particularly timers and scores with actual tabular numbers. Use only a single display family per game, with font-synthesis:none; long question and answer text stays Golos. The decorative Bubbles face is NOT suitable for dense question text. Russo One misses ₽ and mathematical minus in the verified subsets; Balsamiq Sans lacks № and ₽. Preserve explicit Golos fallback. All seven have full Russian alphabet including Ёё, 0–9, basic punctuation; the missing symbols are separately reported in coverage.json.

Actual font binaries are official Google Fonts web exports; source.css retains original CDN URLs and ranges (for provenance, do NOT load this remote stylesheet at runtime). specimen.css uses local relative paths. For Russian-only production load only cyrillic, latin and, where needed, latin-ext for punctuation/symbols. Original OFL files and METADATA.pb for every family are included. Keep OFL notice when bundling. No font files were modified. No package install. The source.html is an optional browser preview; actual PNG is rendered by FreeType from the WOFF2 data and measured at 1920×1080. The installed Chromium wrapper lacked the binary so this is not browser proof. Test actual page loading and long-string/overflow/fallback before integrating.

Sources:
- https://github.com/google/fonts/tree/main/ofl/russoone
- https://github.com/google/fonts/tree/main/ofl/rubikbubbles
- https://github.com/google/fonts/tree/main/ofl/balsamiqsans
- https://github.com/google/fonts/tree/main/ofl/podkova
- https://github.com/google/fonts/tree/main/ofl/unbounded
- https://github.com/google/fonts/tree/main/ofl/tektur
- https://github.com/google/fonts/tree/main/ofl/golostext
- https://www.fontfabric.com/blog/rizo-when-a-reverse-contrast-is-the-right-design-decision/ (2026 example, expression + legibility)
- https://www.oneclub.org/awards/tdcawards/-award/65117/dual-casual/ (2026 expressive structured variable handlettering)
- https://type.today/en/journal/display (Dela Gothic One Cyrillic critique: glyph count alone is not adequate)

Acceptance: 1920×1080 TV, text uses proper weight, line height 1.15–1.28, essential question ≥34 px, answer ≥32 px, 320px phone text ≥16 px, visible focus, no important overflow, font fallback forced once, no external traffic. Rubik Bubbles at 70+ px and only one or two title words. No forced capitalization in long copy.
