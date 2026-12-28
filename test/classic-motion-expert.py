"""Isolated CSS contract smoke; no server or game-state mutation.

Run: python test/classic-motion-expert.py
The integration must separately verify real before/after event markers.
"""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

PUBLIC = Path(__file__).resolve().parents[1] / "public" / "classic"
STYLES = "\n".join((PUBLIC / name).read_text(encoding="utf-8")
                   for name in ("classic.css", "classic-motion-expert.css"))

# Intentionally include old cue/scene classes, to prove opting in suppresses
# replaying the baseline animations when our event is neutral.
BOARD = """
<header class="game-header"><aside class="screen-host mood-cheer"
 data-motion-target="presenter"><div class="host-light"><i id="voice-lamp"></i></div>
 <div class="host-portrait" id="host"><i></i></div></aside></header>
<div class="stage-layout"><section class="stage phase-revealed" id="stage">
<section class="question-stage question-center">
<div class="stage-label" id="plaque" data-motion-target="plaque"><b>100 очков</b></div>
<h1 class="question-text" id="question" data-motion-target="question">Вопрос</h1>
<div class="answer-card reveal" id="answer" data-motion-target="answer">Ответ</div>
<button class="board-cell used" id="spent" data-motion-target="return-cell">✓</button>
</section></section></div>
<section class="scores n-2"><button class="score-card active impact" id="actor"
 data-motion-target="score"><span class="score-name">Ваня</span><strong>100</strong></button>
<button class="score-card" id="other"><span class="score-name">Саша</span><strong>0</strong></button></section>
"""
WORD = """
<div class="stage-layout"><section class="stage phase-prompt"><section class="word-stage">
<h1 class="question-text">Слово</h1>
<div class="word-tiles">
<span class="letter-tile open" id="old">А</span>
<span class="letter-tile open recent" id="tile" data-motion-target="tile">Б</span>
<span class="letter-tile open recent" id="tile2" data-motion-target="tile" data-motion-order="1">Б</span>
</div><div class="word-note" id="note" data-motion-target="note">Нет буквы</div>
</section></section></div>
<section class="scores n-2"><button class="score-card impact" id="wordscore" data-motion-target="score">200</button>
<button class="score-card active" id="nextturn" data-motion-target="turn">Ход</button></section>
"""
POPULAR = """
<div class="stage-layout"><section class="stage phase-prompt"><section class="popular-stage">
<div class="stage-label popular-heading"><div class="popular-note">Популярность</div>
<div class="popular-status"><span class="popular-misses" id="miss" data-motion-target="miss">Промахи: 1</span></div>
<div class="popular-bank" data-motion-target="bank"><strong id="bank">30</strong></div></div>
<h1 class="question-text">Вопрос</h1><div class="popular-board answers-3">
<div class="popular-row open" id="old"><span>1</span><strong>Первый</strong><div class="popular-weight-track"><svg class="popular-weight-fill" viewBox="0 0 100 1" preserveAspectRatio="none"><rect width="50" height="1"/></svg></div><b>50</b></div>
<div class="popular-row open latest" id="row" data-motion-target="row"><span>2</span><strong>Новый</strong><div class="popular-weight-track" id="track"><svg class="popular-weight-fill" viewBox="0 0 100 1" preserveAspectRatio="none"><rect id="weight" width="30" height="1"/></svg></div><b>30</b></div>
<div class="popular-row" id="hidden"><span>3</span><strong>• • • • •</strong><div class="popular-weight-track" aria-hidden="true"></div><b>?</b></div>
</div><div class="word-note" id="repeat" data-motion-target="repeat">Уже открыт</div>
</section></section></div>
<section class="scores n-2"><button class="score-card impact" id="popscore" data-motion-target="score">30</button></section>
"""
QUIZ = """
<div class="stage-layout"><section class="stage phase-prompt"><section class="quiz-stage">
<h1 class="question-text">Вопрос</h1><div class="quiz-options">
<div class="quiz-option correct" id="correct" data-motion-target="option correct"><span>А</span><strong>Верно</strong><b class="option-mark"><svg viewBox="0 0 24 24" class="game-icon" id="mark"><path d="M1 12l8 8L24 0"/></svg></b></div>
<div class="quiz-option incorrect" id="incorrect" data-motion-target="option incorrect" data-motion-order="1"><span>Б</span><strong>Неверно</strong></div>
</div></section></section></div>
"""
FINAL = """
<section class="stage phase-final"><section class="winner-stage">
<div class="winner-title" id="winner" data-motion-target="winner">Ничья!</div>
<div class="rank-table"><div id="rank" data-motion-target="ranking"><span>1</span><b>Игрок</b><strong>−100</strong></div></div>
</section></section>
"""
TALK = """
<header class="game-header"><aside class="screen-host mood-talk"><div class="host-light">
<i id="voice-lamp"></i></div><div class="host-portrait mood-talk"><div
class="motion-talk-strip" id="mouth"> </div></div></aside></header>
"""
CASES = [
    ("blue", "board-select", "question", BOARD,
     {"plaque":"mx-blue-plaque", "question":"mx-blue-question", "answer":"none", "actor":"none"}),
    ("blue", "board-reveal", "reveal", BOARD,
     {"answer":"mx-blue-answer", "plaque":"none", "actor":"none"}),
    ("blue", "board-return", "next", BOARD,
     {"spent":"mx-blue-lock", "question":"none"}),
    ("blue", "score-award", "award", BOARD,
     {"actor":"mx-positive-score", "other":"none", "stage":"none"}),
    ("blue", "score-penalty", "penalty", BOARD,
     {"actor":"mx-negative-score", "other":"none"}),
    ("green", "word-start", "prompt", WORD, {"tile":"mx-green-slate", "old":"none"}),
    ("green", "word-hit", "letter-hit", WORD,
     {"tile":"mx-green-flip", "tile2":"mx-green-flip", "old":"none", "wordscore":"mx-positive-score"}),
    ("green", "word-reveal", "reveal", WORD,
     {"tile":"mx-green-flip", "old":"none", "wordscore":"none"}),
    ("green", "word-miss", "letter-miss", WORD,
     {"note":"mx-green-miss", "nextturn":"mx-turn-settle", "old":"none"}),
    ("rose", "popular-start", "prompt", POPULAR, {"row":"mx-rose-ready", "old":"none"}),
    ("rose", "popular-hit", "answer-hit", POPULAR,
     {"row":"mx-rose-shutter", "old":"none", "weight":"mx-rose-weight", "bank":"mx-bank-delta", "hidden":"none"}),
    ("rose", "popular-reveal", "reveal", POPULAR,
     {"row":"mx-rose-shutter", "weight":"mx-rose-weight", "bank":"none", "popscore":"none"}),
    ("rose", "popular-miss", "answer-miss", POPULAR, {"miss":"mx-rose-miss", "row":"none"}),
    ("rose", "popular-repeat", "answer-repeat", POPULAR, {"repeat":"mx-repeat-note", "bank":"none"}),
    ("violet", "quiz-start", "prompt", QUIZ, {"correct":"mx-violet-card", "incorrect":"mx-violet-card"}),
    ("violet", "quiz-reveal", "reveal", QUIZ,
     {"correct":"mx-violet-correct", "incorrect":"mx-violet-incorrect", "mark":"mx-mark-stamp"}),
    ("violet", "final", "final", FINAL, {"winner":"mx-final-title", "rank":"mx-final-row"}),
]

def fixture(theme, event, oldcue, body, voice=False):
    return (
        '<meta charset="utf-8"><style>' + STYLES + '</style>'
        '<body class="game-mode"><div class="game-shell broadcast directed scene-changed theme-' +
        theme + ' cue-' + oldcue + '" data-motion="expert" data-event-kind="' +
        event + '" data-event-epoch="1" data-voice-active="' +
        ("true" if voice else "false") + '">' + body + '</div></body>'
    )

def computed(page, selector):
    return page.locator(selector).evaluate("e => getComputedStyle(e).animationName")

def neutral(page):
    page.locator(".broadcast").evaluate("""e => {
      e.dataset.eventKind = 'neutral';
      for (const t of e.querySelectorAll('[data-motion-target]')) {
        t.removeAttribute('data-motion-target'); t.removeAttribute('data-motion-order');
      }
    }""")

def run():
    checks = 0
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=os.environ.get("CHROMIUM_PATH") or None,
            args=["--no-sandbox"])
        for width, height in ((1920,1080),(800,600)):
            for motion in ("no-preference", "reduce"):
                page = browser.new_page(viewport={"width":width,"height":height},
                                        reduced_motion=motion)
                for theme, event, oldcue, body, expected in CASES:
                    page.set_content(fixture(theme,event,oldcue,body))
                    for target, name in expected.items():
                        want = name if motion == "no-preference" else "none"
                        actual = computed(page, "#" + target)
                        assert actual == want, (width,height,motion,event,target,actual,want)
                        checks += 1
                    live = {}
                    for target, name in expected.items():
                        if name != "none":
                            box = page.locator("#" + target).evaluate("""e => {
                                const r=e.getBoundingClientRect();
                                return {width:r.width,height:r.height};
                            }""")
                            live[target] = box
                    # A stale legacy cue/scene remains on purpose. Neutral events
                    # may retain public status text, but cannot replay movement.
                    neutral(page)
                    for target in expected:
                        actual = computed(page, "#" + target)
                        assert actual == "none", (width,height,motion,event,target,actual,"neutral")
                        checks += 1
                    for target, animated in live.items():
                        final = page.locator("#" + target).evaluate("""e => {
                          const r=e.getBoundingClientRect();
                          return {width:r.width,height:r.height};
                        }""")
                        assert animated["width"] <= final["width"] + 2, (event,target,animated,final)
                        assert animated["height"] <= final["height"] + 2, (event,target,animated,final)
                        checks += 2
                page.set_content(fixture("rose","popular-hit","answer-hit",POPULAR))
                assert page.locator("#weight").get_attribute("width") == "30"
                assert page.locator("#weight").evaluate("r => r.getBBox().width") == 30
                assert page.locator("#hidden rect").count() == 0
                page.wait_for_timeout(650)
                # Actual SVG width remains exactly 30% of its local SVG viewport.
                actual_share = page.locator("#weight").evaluate("""r => {
                    const a=r.getBoundingClientRect(), b=r.ownerSVGElement.getBoundingClientRect();
                    return a.width / b.width;
                }""")
                assert abs(actual_share-.30) < .02, (width,height,motion,actual_share)
                checks += 4
                page.set_content(fixture("blue","neutral","question",TALK,voice=True))
                expected_voice = "mx-voice-indicator" if motion == "no-preference" else "none"
                expected_mouth = "mx-mouth-cels" if motion == "no-preference" else "none"
                assert computed(page,"#voice-lamp") == expected_voice
                assert computed(page,"#mouth") == expected_mouth
                page.locator(".broadcast").evaluate("e => e.dataset.voiceActive='false'")
                assert computed(page,"#voice-lamp") == "none"
                assert computed(page,"#mouth") == "none"
                checks += 4
                page.close()
        browser.close()
    print(f"classic motion-expert isolated CSS contract: {checks} checks PASS")

if __name__ == "__main__":
    run()
