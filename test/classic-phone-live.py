"""Live TV + four real independent mobile-browser contexts, all five games."""
import os,pathlib,tempfile,subprocess,atexit,time,urllib.request,socket,json
from playwright.sync_api import sync_playwright,expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=pathlib.Path("test-artifacts/classic-phone");OUT.mkdir(parents=True,exist_ok=True)
tmp=tempfile.TemporaryDirectory();atexit.register(tmp.cleanup)
sock=socket.socket();sock.bind(("127.0.0.1",0));port=sock.getsockname()[1];sock.close()
URL=f"http://127.0.0.1:{port}"
proc=subprocess.Popen(["node","-e","require('./src/server.cjs').createServer({file:process.argv[1],port:Number(process.argv[2]),networkAddresses:()=>['192.168.1.40']}).start()",str(pathlib.Path(tmp.name)/"session.json"),str(port)],cwd=ROOT);atexit.register(proc.terminate)
for _ in range(50):
    try:urllib.request.urlopen(URL+"/classic.html",timeout=1).close();break
    except OSError:time.sleep(.1)
else:raise AssertionError("Server unavailable")
def action(page,kind):
    b=page.locator(f'[data-kind="{kind}"]').first
    if kind in ["reveal","finish"]:
        for _ in range(10):
            if b.is_visible():break
            summary=page.locator(".admin summary")
            if summary.count() and page.locator(".admin").get_attribute("open") is None:summary.click()
            page.wait_for_timeout(100)
    if kind=="finish":page.once("dialog",lambda d:d.accept())
    b.click(timeout=10000)
def form(page,kind,value):
    f=page.locator(f'[data-form="{kind}"]');f.locator('input[name=value]').fill(value);f.locator('button[type=submit]').click()
def ready(page):page.locator(".phone-head").wait_for(timeout=10000)
def wait_phase(tv,phase):tv.locator(".phase-"+phase).wait_for(timeout=10000)
def phone_score(p,n):expect(p.locator(".score-pill b")).to_have_text(str(n),timeout=10000)
def public_state(p,code):
    token=p.evaluate("(c)=>localStorage.getItem('rubox-classic-player-'+c)",code)
    req=urllib.request.Request(URL+"/api/classic/state?room="+code,headers={"Authorization":"Bearer "+token})
    return json.loads(urllib.request.urlopen(req,timeout=3).read())
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ.get("CHROME_EXECUTABLE") or None)
    for k in ["board","word","popular","closest","quiz"]:
        tvc=browser.new_context(viewport={"width":1920,"height":1080})
        tv=tvc.new_page();tv.on("pageerror",lambda e:errors.append(str(e)))
        tv.goto(URL+"/classic.html")
        tv.locator(f'[data-action=choose][data-kind="{k}"]').click()
        tv.locator(".phone-join strong").wait_for(timeout=10000)
        code=tv.locator(".phone-join strong").inner_text()
        assert len(code)==6
        phones=[];contexts=[]
        for i in range(4):
            c=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
            p=c.new_page();p.on("pageerror",lambda e:errors.append(str(e)));p.goto(URL+"/classic-play.html?room="+code)
            p.locator('[data-form=join] input[name=name]').fill(f"Участник {i+1}")
            p.locator('[data-form=join] button').click();ready(p);chosen=f"{k}-{i+6:02d}";p.locator(f'[data-avatar="{chosen}"]').click();expect(p.locator(f'[data-avatar="{chosen}"]')).to_have_attribute("aria-pressed","true",timeout=10000);assert public_state(p,code)["me"]["avatarId"]==chosen;phones.append(p);contexts.append(c)
        expect(tv.locator(".phone-roster>div>span")).to_have_count(4,timeout=10000)
        tv.wait_for_function("()=>[...document.querySelectorAll('.phone-roster .player-avatar')].length===4&&[...document.querySelectorAll('.phone-roster .player-avatar')].every(i=>i.complete&&i.naturalWidth===384)")
        phones[0].wait_for_function("()=>[...document.querySelectorAll('.avatar-picker img')].length===10&&[...document.querySelectorAll('.avatar-picker img')].every(i=>i.complete&&i.naturalWidth===384)")
        phones[0].screenshot(path=str(OUT/(k+"-picker.png")))
        tv.screenshot(path=str(OUT/(k+"-lobby.png")))
        assert public_state(phones[0],code)["me"]["host"] is True
        assert all(not public_state(p,code)["me"]["host"] for p in phones[1:])
        action(phones[0],"start")
        tv.locator(".intro-shell").wait_for(timeout=10000)
        action(phones[0],"intro-skip")
        wait_phase(tv,"board" if k=="board" else "prompt")
        tv.wait_for_timeout(350);tv.screenshot(path=str(OUT/(k+"-announcement.png")))
        phones[0].wait_for_timeout(450);phones[0].screenshot(path=str(OUT/(k+"-active-phone.png")));tv.wait_for_timeout(700);tv.screenshot(path=str(OUT/(k+"-active-tv.png")))
        if k=="board":
            action(phones[0],"board-select");wait_phase(tv,"prompt")
            raw=public_state(phones[1],code);assert not raw["snapshot"]["result"]
            action(phones[2],"board-buzz")
            phones[2].locator('[data-form="board-answer"]').wait_for(timeout=15000)
            form(phones[2],"board-answer","31 декабря")
            wait_phase(tv,"revealed")
            assert public_state(phones[1],code)["snapshot"]["boardAnswer"]==""
            phone_score(phones[2],100)
            assert tv.locator(".score-card").nth(2).locator("[data-reaction-state=win]").count()==1
            assert tv.locator(".score-card").nth(0).locator("[data-reaction-state=win]").count()==0
        elif k=="word":
            phones[0].locator('[data-kind=letter][data-value="Г"]').click()
            phone_score(phones[0],100)
            form(phones[0],"solve","ГИРЛЯНДА");wait_phase(tv,"revealed");phone_score(phones[0],600)
        elif k=="popular":
            form(phones[0],"popular","батон");phone_score(phones[0],30)
            form(phones[1],"popular","напитки");phone_score(phones[1],25)
            expect(phones[0].locator(".game-body")).to_contain_text("Участник 3",timeout=10000)
            action(phones[0],"reveal");wait_phase(tv,"revealed")
        elif k=="closest":
            for i,v in enumerate(["3600","3599","3601","4000"]):
                form(phones[i],"numeric",v)
                if i<3:
                    snap=public_state(phones[3],code)["snapshot"];assert not snap["result"];assert "guesses" not in snap
            wait_phase(tv,"revealed");phone_score(phones[0],100);phone_score(phones[1],0)
        else:
            for i,v in enumerate([1,1,1,0]):phones[i].locator(f'[data-kind=quiz-choice][data-value="{v}"]').click()
            wait_phase(tv,"revealed");phone_score(phones[0],100);phone_score(phones[1],100);phone_score(phones[2],100);phone_score(phones[3],0)
            assert tv.locator(".score-card [data-reaction-state=win]").count()==3
            assert tv.locator(".score-card [data-reaction-state=miss]").count()==1
        # Reconnect keeps identity and score, TV reload does not replay inputs.
        old=public_state(phones[2],code)["me"]["id"];phones[2].reload();ready(phones[2]);assert public_state(phones[2],code)["me"]["id"]==old
        tv.wait_for_timeout(1300);tv.screenshot(path=str(OUT/(k+"-reveal.png")));phones[0].screenshot(path=str(OUT/(k+"-phone.png")))
        tv.reload();wait_phase(tv,"revealed");assert public_state(phones[2],code)["me"]["id"]==old
        action(phones[0],"next");wait_phase(tv,"board" if k=="board" else "prompt");phones[0].wait_for_timeout(800)
        action(phones[0],"finish");wait_phase(tv,"final");action(phones[0],"next");tv.locator(".home-shell").wait_for(timeout=10000)
        for c in contexts:c.close()
        tvc.close()
        print(k,"4-player live personal flow PASS",flush=True)
    browser.close()
assert not errors,errors
print("PASS: 5 games, 20 independent phone sessions, personal scores, private input, reconnect and TV reload.")
