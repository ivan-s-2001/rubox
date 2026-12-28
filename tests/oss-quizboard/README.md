# Quizboard browser regression

Run from the repo root after installing Playwright for Python and Chromium (`python -m pip install playwright` then `python -m playwright install chromium`), plus Node.js. `python tests/oss-quizboard/qa.py` starts the local Party hub on 8787 and RuBox server on 8960; run sequentially with other Party tests. Optional `PLAYWRIGHT_CHROMIUM_EXECUTABLE` specifies an existing browser. `RUBOX_QUIZBOARD_SHOTS` selects screenshot output; default `test-results/quizboard`.

Uses the actual RuBox launcher, shared editor, private phone browser contexts, scoring, final wagers, typed answers, TV judging, ranking, and room close. `common.py` is the MIT upstream quizboard test helper; see game vendor LICENSE.
