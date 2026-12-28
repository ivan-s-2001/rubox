"""Actual Chromium phones against local RuBox classic HTTP bridge.
TV is simulated by the authenticated protocol driver in this focused test;
the application integration separately runs the real TV renderer/reducer.
"""
import json, os, subprocess, tempfile, time
from pathlib import Path
from urllib.request import Request, urlopen
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
def api(base, path, body=None, token=None):
    req=Request(base+path,data=None if body is None else json.dumps(body).encode(),headers={"Content-Type":"application/json",**({"Authorization":"Bearer "+token} if token else {})})
    with urlopen(req, timeout=5) as r: return json.load(r)
def run():
  with tempfile.TemporaryDirectory() as td:
    srv=subprocess.Popen(["node","-e","require('./src/server.cjs').createServer({port:0,file:process.argv[1]}).start().then(a=>console.log(a.port))",str(Path(td)/"session.json")],cwd=root,stdout=subprocess.PIPE,text=True)
    try:
      base="http://127.0.0.1:"+srv.stdout.readline().strip()
      with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or os.environ.get("CHROME_EXECUTABLE"),headless=True,args=["--no-sandbox"])
        for kind in ["board","word","popular","closest","quiz"]:
          new=api(base,"/api/classic/action",{"action":"create","kind":kind})
          code,tv=new["code"],new["token"]; contexts=[]; pages=[]; errors=[]
          def TV(): return api(base,"/api/classic/state?room="+code,token=tv)
          snap={"kind":kind,"phase":"lobby","epoch":0}
          ack=0
          def publish(**change):
            nonlocal ack,snap
            snap={**snap,**change}
            actions=TV()["actions"]
            if actions: ack=max(a["seq"] for a in actions)
            api(base,"/api/classic/action",{"action":"publish","code":code,"snapshot":snap,"ackThrough":ack},tv)
          def expect_action(k, count=1):
            start=time.monotonic()
            while time.monotonic()-start<5:
              acts=[a for a in TV()["actions"] if a["kind"]==k]
              if len(acts)>=count: return acts
              time.sleep(.05)
            raise AssertionError(f"{kind}: {k} not received")
          for i in range(4):
            c=browser.new_context(viewport={"width":320 if i==0 else 390,"height":568 if i==0 else 844},is_mobile=True,has_touch=True)
            page=c.new_page();page.on("pageerror",lambda e: errors.append(str(e)))
            page.goto(base+"/classic-play.html?room="+code);page.locator(".avatar-picker").wait_for();page.locator('input[name=name]').fill(f"Игрок {i+1}");page.locator(f'.avatar-choice:has(input[name=avatarId][value="{kind}-{i+1:02d}"])').click();page.locator('form[data-form=join] button[type=submit]').click()
            page.locator(".player-name").wait_for();contexts.append(c);pages.append(page)
          roster=TV()["players"];ids=[p["id"] for p in roster];assert len(ids)==4 and roster[0]["host"]
          assert len({p["avatarId"] for p in roster})==4
          pages[0].locator(f'button[data-avatar="{kind}-10"]').click()
          pages[0].locator(f'button[data-avatar="{kind}-10"][aria-pressed=true]').wait_for()
          assert TV()["players"][0]["avatarId"]==kind+"-10"
          pages[1].locator(f'button[data-avatar="{kind}-10"]:disabled').wait_for()
          pages[0].reload();pages[0].locator(f'button[data-avatar="{kind}-10"][aria-pressed=true]').wait_for()
          def capture(name,page):
            if os.environ.get("CLASSIC_PHONE_SCREENSHOTS"):
              out=Path(os.environ["CLASSIC_PHONE_SCREENSHOTS"]);out.mkdir(parents=True,exist_ok=True);page.screenshot(path=str(out/f"{kind}-{name}.png"),full_page=True)
          capture("avatars",pages[0])
          pages[0].locator('button[data-kind=start]').click();assert expect_action("start")[0]["playerId"]==ids[0]
          publish(phase="intro",epoch=1,turn=ids[0]);pages[0].locator('button[data-kind=intro-next]').click();expect_action("intro-next")
          if kind=="board":
            publish(phase="board",epoch=2,board=[{"name":"Категория","questions":[{"points":100,"used":False}]}])
            pages[0].locator('button[data-kind=board-select]').wait_for();capture("grid",pages[0]);pages[0].locator('button[data-kind=board-select]').click();expect_action("board-select")
            publish(phase="prompt",epoch=3,question="Вопрос?",board=[])
            pages[1].locator('button[data-kind=board-buzz]').wait_for();capture("control",pages[1]);pages[1].locator('button[data-kind=board-buzz]').click();assert expect_action("board-buzz")[0]["playerId"]==ids[1]
            publish(epoch=4,buzzPlayer=ids[1]);pages[1].locator('form[data-form=board-answer] input').fill("Ответ игрока");pages[1].locator('form[data-form=board-answer] button').click();expect_action("board-answer")
            publish(epoch=5,phase="revealed",canJudge=True,boardAnswer="Ответ игрока",result="Верный ответ")
            pages[0].locator('button[data-kind=board-judge][data-correct=true]').click();expect_action("board-judge")
          elif kind=="word":
            publish(phase="prompt",epoch=2,question="Вопрос?",wordMask="___",guessed=[])
            pages[0].locator('button[data-kind=letter][data-value=А]').wait_for();capture("control",pages[0]);pages[0].locator('button[data-kind=letter][data-value=А]').click();expect_action("letter")
            publish(epoch=3,guessed=["А"],wordMask="А__",turn=ids[0]);pages[0].locator(".word-mask .inked").wait_for();pages[0].locator('form[data-form=solve] input').fill("АКТ");pages[0].locator('form[data-form=solve] button').click();expect_action("solve")
          elif kind=="popular":
            publish(phase="prompt",epoch=2,question="Назовите животное",popularRows=[{"revealed":False,"text":"Скрытый ответ","points":100},{"revealed":True,"text":"Кот","points":30}])
            pages[0].locator('form[data-form=popular] input').wait_for();capture("control",pages[0]);pages[0].locator('form[data-form=popular] input').fill("Собака");assert "Скрытый ответ" not in pages[0].locator("body").inner_text();pages[0].locator('form[data-form=popular] button').click();expect_action("popular")
          elif kind=="closest":
            publish(phase="prompt",epoch=2,question="Сколько?",unit="км",numericSubmitted=[])
            pages[0].locator('form[data-form=numeric] input').wait_for();capture("control",pages[0]);
            for i,page in enumerate(pages):
              page.locator('form[data-form=numeric] input').fill(str(10+i));page.locator('form[data-form=numeric] button').click()
            acts=expect_action("numeric",4);assert [a["value"] for a in acts]==["10","11","12","13"]
          else:
            publish(phase="prompt",epoch=2,question="Выберите:",options=["Первый","Второй","Третий","Четвёртый"],quizSubmitted=[])
            pages[0].locator('button[data-kind=quiz-choice]').first.wait_for();capture("control",pages[0]);
            for i,page in enumerate(pages):page.locator(f'button[data-kind=quiz-choice][data-value="{i}"]').click()
            assert len(expect_action("quiz-choice",4))==4
          if os.environ.get("CLASSIC_PHONE_SCREENSHOTS"):
            out=Path(os.environ["CLASSIC_PHONE_SCREENSHOTS"]);out.mkdir(parents=True,exist_ok=True);pages[0].screenshot(path=str(out/f"{kind}-active.png"),full_page=True)
          publish(phase="revealed",epoch=10,canJudge=False,canNext=True,players=[{"id":ids[0],"score":100}])
          pages[0].locator('button[data-kind=next]').click();expect_action("next")
          publish(phase="final",epoch=11,canNext=True)
          for page in pages:
            page.locator(".ranking").wait_for();assert not page.locator("body").inner_text().lower().find("команда")>=0
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"),kind+" phone horizontal overflow"
          assert not errors,errors
          # same phone reload rehydrates the same token, not another player.
          pages[1].reload();pages[1].locator(".ranking").wait_for();assert len(TV()["players"])==4
          if os.environ.get("CLASSIC_PHONE_SCREENSHOTS"):
            out=Path(os.environ["CLASSIC_PHONE_SCREENSHOTS"]);out.mkdir(parents=True,exist_ok=True);pages[0].screenshot(path=str(out/f"{kind}-final.png"),full_page=True)
          api(base,"/api/classic/action",{"action":"close","code":code},tv)
          for c in contexts:c.close()
          print(kind,"four actual Chromium phone sessions PASS",flush=True)
        browser.close()
    finally: srv.terminate();srv.wait(timeout=5)
if __name__=="__main__":run()
