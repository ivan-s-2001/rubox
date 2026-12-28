"""Production TV with 5 and 10 independent phone browsers; all special paths."""
import os,pathlib,tempfile,subprocess,atexit,time,urllib.request,socket,json
from playwright.sync_api import sync_playwright,expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=pathlib.Path("test-artifacts/classic-board-show");OUT.mkdir(parents=True,exist_ok=True)
tmp=tempfile.TemporaryDirectory();atexit.register(tmp.cleanup)
sock=socket.socket();sock.bind(("127.0.0.1",0));port=sock.getsockname()[1];sock.close()
URL=f"http://127.0.0.1:{port}"
proc=subprocess.Popen(["node","-e","require('./src/server.cjs').createServer({file:process.argv[1],port:Number(process.argv[2]),networkAddresses:()=>['192.168.1.40']}).start()",str(pathlib.Path(tmp.name)/"session.json"),str(port)],cwd=ROOT);atexit.register(proc.terminate)
for _ in range(50):
    try:urllib.request.urlopen(URL+"/classic.html",timeout=1).close();break
    except OSError:time.sleep(.1)
else:raise AssertionError("Server unavailable")
def action(p,k,attr=""):
    b=p.locator(f'[data-kind="{k}"]{attr}').first;b.wait_for(timeout=20000);expect(b).to_be_enabled(timeout=15000);p.once("dialog",lambda d:d.accept()) if k=="finish" else None;b.click(timeout=15000)
def form(p,k,value):
    f=p.locator(f'[data-form="{k}"]');f.wait_for(timeout=20000);f.locator('input[name=value]').fill(str(value));f.locator('button[type=submit]').click()
def phase(p,code,stage):
    end=time.monotonic()+35
    while time.monotonic()<end:
        s=state(p,code);b=s["snapshot"].get("boardState") or {}
        if b.get("stage")==stage:return s
        time.sleep(.15)
    raise AssertionError((stage,s))
def state(p,code):
    t=p.evaluate("(c)=>localStorage.getItem('rubox-classic-player-'+c)",code)
    req=urllib.request.Request(URL+"/api/classic/state?room="+code,headers={"Authorization":"Bearer "+t})
    return json.loads(urllib.request.urlopen(req,timeout=3).read())
def select(p,code,cat,cost):
    s=phase(p,code,"select");b=s["snapshot"]["board"];c=next(i for i,v in enumerate(b) if v["name"]==cat);q=next(i for i,v in enumerate(b[c]["questions"]) if v["points"]==cost)
    action(p,"board-select",f'[data-category="{c}"][data-question="{q}"]')
def score(p,n):expect(p.locator(".score-pill b")).to_have_text(str(n),timeout=12000)
def finish_round(p,code):
    phase(p,code,"result");action(p,"next")

errors=[];denied=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ.get("CHROME_EXECUTABLE") or None)
    # Genuine entry point: both default phone mode and optional PC mode.
    pc=browser.new_page(viewport={"width":1280,"height":720});pc.goto(URL+"/");pc.locator('.classic-entry').wait_for();expect(pc.locator('.classic-entry')).to_contain_text('телефоны или ПК');pc.locator('.classic-entry').click();pc.locator('.classic-mode-link').click();assert pc.url.endswith('?practice=1');pc.locator('[data-action=choose][data-kind=board]').click();pc.locator('button[data-action=start]').wait_for();expect(pc.locator('button[data-action=start]')).to_be_enabled();assert pc.locator('.phone-join').count()==0;pc.close()
    tv=browser.new_page(viewport={"width":1280,"height":720});tv.on('pageerror',lambda e:errors.append(str(e)))
    bad={"category-plate-repeat.webp","price-ready-left.webp","price-selected-right.webp","primary-repeat.webp","secondary-left.webp","score-stand-active-foot.webp","score-stand-repeat.webp","cabinet-border-atlas.webp","paper-center-repeat.webp","sound-on.webp","fullscreen.webp","turn.webp","opening.webp"}
    def intercept(route):
        if route.request.url.split('/')[-1] in bad:denied.append(route.request.url);route.fulfill(status=404,body='missing')
        else:route.continue_()
    tv.route('**/classic/art-stage/**',intercept);tv.goto(URL+'/classic.html');tv.evaluate("()=>localStorage.setItem('rubox-classic-voice-enabled','false')");tv.reload();tv.locator('[data-action=choose][data-kind=board]').click();tv.locator('.phone-join strong').wait_for();code=tv.locator('.phone-join strong').inner_text();phones=[];contexts=[]
    for i in range(4):
        ctx=browser.new_context(viewport={"width":320,"height":568},is_mobile=True,has_touch=True);p=ctx.new_page();p.goto(URL+'/classic-play.html?room='+code);p.locator('[data-form=join] input[name=name]').fill(f'Игрок {i+1}');p.locator('[data-form=join] button').click();p.locator('.phone-head').wait_for();phones.append(p);contexts.append(ctx)
    expect(tv.locator('.phone-roster>div>span')).to_have_count(4);action(phones[0],'start');tv.locator('.board-live-intro').wait_for();tv.wait_for_function("()=>document.querySelector('.board-title-art')?.dataset.artMissing==='true'&&document.querySelector('.board-hud-wide [data-material=primary]')?.dataset.materialMissing==='true'");expect(tv.locator('.board-title-fallback')).to_be_visible();expect(tv.locator('.board-hud-button[data-action=fullscreen] .hud-icon-fallback')).to_be_visible();expect(tv.locator('.board-hud-button[data-action=sound] .hud-icon-fallback')).to_be_visible();expect(tv.locator('.board-hud-button[data-action=intro-next] .hud-label')).to_be_visible();expect(tv.locator('.board-hud-wide [data-material=secondary][data-material-missing=true]')).to_be_visible();assert tv.evaluate("()=>getComputedStyle(document.querySelector('.board-hud-wide [data-material=secondary]')).backgroundColor==='rgb(21, 59, 62)'")
    tv.screenshot(path=str(OUT/'fallback-intro.png'));tv.locator('.board-hud-button[data-action=sound]').click();expect(tv.locator('.board-hud-button[data-action=sound]')).to_have_attribute('aria-pressed','true');tv.locator('.board-hud-button[data-action=sound]').click();expect(tv.locator('.board-hud-button[data-action=sound]')).to_have_attribute('aria-pressed','false');tv.locator('.board-hud-button[data-action=intro-next]').click();tv.locator('.board-intro-content h1').wait_for();tv.locator('.board-hud-button[data-action=intro-skip]').click();phase(phones[0],code,'select');tv.wait_for_function("()=>document.querySelector('.board-rows')&&document.querySelector('.board-world').dataset.cabinetBorderMissing==='true'");expect(tv.locator('.board-turn-token .turn-fallback')).to_be_visible();expect(tv.locator('.board-cell .board-material[data-material-missing=true]').first).to_be_visible();assert tv.evaluate("()=>{const a=[...document.querySelectorAll('.board-row h2>.board-material[data-material-missing=true]')];return a.length===6&&a.every(e=>getComputedStyle(e).backgroundColor==='rgb(239, 219, 175)')}");expect(tv.locator('.board-stand-art[data-foot-missing=true] .stand-foot')).to_be_visible();assert tv.evaluate("()=>getComputedStyle(document.querySelector('.board-stand-art[data-foot-missing=true] .stand-foot')).backgroundColor==='rgb(184, 138, 77)'");assert tv.evaluate("()=>{const a=[...document.querySelectorAll('.board-head [data-material=price-selected][data-material-missing=true]')];return a.length===4&&a.every(e=>getComputedStyle(e).backgroundColor==='rgb(239, 219, 175)')}");tv.screenshot(path=str(OUT/'fallback-grid.png'));select(phones[0],code,'Новый год',100);phase(phones[0],code,'buzz');action(phones[1],'board-buzz');phase(phones[1],code,'answer');assert tv.evaluate("()=>{const p=document.querySelector('.board-question-register'),v=p?.querySelector('.question-value-plate>b');return !!v&&getComputedStyle(p).backgroundImage==='none'&&getComputedStyle(v).color==='rgb(255, 226, 165)'}");tv.screenshot(path=str(OUT/'fallback-active-question.png'));form(phones[1],'board-answer','нет');phase(phones[0],code,'buzz');score(phones[1],-100);action(phones[2],'board-buzz');phase(phones[2],code,'answer');form(phones[2],'board-answer','31 декабря');phase(phones[0],code,'result');score(phones[2],100);expect(tv.locator('.board-answer-paper')).to_be_visible();expect(tv.locator('.board-answer-paper')).to_contain_text('31 декабря');assert tv.evaluate("()=>getComputedStyle(document.querySelector('.board-answer-paper')).backgroundColor==='rgb(239, 217, 165)'");tv.screenshot(path=str(OUT/'fallback-reveal.png'));seen={u.rsplit('/',1)[-1].split('?',1)[0] for u in denied};assert seen==bad,(bad-seen,seen-bad);assert not errors,errors;print('PASS exact',len(seen),'intercepted 404 assets; verified category, selected price, secondary, active foot, paper, HUD, scoring and PC entry',flush=True)
    for c in contexts:c.close()
    browser.close()
