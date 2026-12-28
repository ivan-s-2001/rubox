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

errors=[];asset_errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ.get("CHROME_EXECUTABLE") or None)
    for count,size in [(4,(1920,1200)),(5,(1920,1080)),(10,(800,600))]:
        tc=browser.new_context(viewport={"width":size[0],"height":size[1]});tv=tc.new_page();tv.on("pageerror",lambda e:errors.append(str(e)));tv.on("response",lambda r:asset_errors.append((r.status,r.url)) if r.status>=400 and "/classic/art-stage/" in r.url else None)
        tv.goto(URL+"/classic.html");tv.evaluate("()=>localStorage.setItem('rubox-classic-voice-enabled','false')");tv.reload()
        tv.locator('[data-action=choose][data-kind=board]').click();tv.locator(".phone-join strong").wait_for();code=tv.locator(".phone-join strong").inner_text()
        phones=[];contexts=[]
        for i in range(count):
            ctx=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True);p=ctx.new_page();p.goto(URL+"/classic-play.html?room="+code);p.locator('[data-form=join] input[name=name]').fill(f"Участник {i+1}");p.locator('[data-form=join] button').click();p.locator(".phone-head").wait_for();phones.append(p);contexts.append(ctx)
        expect(tv.locator(".phone-roster>div>span")).to_have_count(count,timeout=10000);action(phones[0],"start");tv.locator(".board-live-intro").wait_for();tv.wait_for_function("()=>[...document.querySelectorAll('.board-live-intro img')].every(i=>i.complete&&i.naturalWidth>0)");tv.wait_for_timeout(1000);tv.screenshot(path=str(OUT/f"final-{count}-intro.png"))
        action(phones[0],"intro-skip");phase(phones[0],code,"select");tv.wait_for_function("()=>[...document.querySelectorAll('.board-score-rail img')].every(i=>i.complete&&i.naturalWidth>0)");tv.wait_for_timeout(500);tv.screenshot(path=str(OUT/f"final-{count}-grid.png"))
        rects=tv.evaluate("""()=>[...document.querySelectorAll('.board-row:not(.board-head)')].map(r=>[...r.children].map(c=>{let b=c.getBoundingClientRect();return [b.x,b.y,b.right,b.bottom,b.width,b.height]}))""")
        assert len(rects)==5 and all(len(row)==5 for row in rects),rects
        assert all(max(x[1] for x in row)-min(x[1] for x in row)<=1 and all(row[i][0]>row[i-1][0] for i in range(1,len(row))) for row in rects),rects
        assert all(x[0]>=0 and x[2]<=size[0]+1 and x[1]>=0 and x[3]<=size[1]+1 for row in rects for x in row),rects
        assert tv.evaluate("()=>[...document.querySelectorAll('.board-score-rail .score-card')].every(e=>{let r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1})")
        alignment=tv.evaluate("""()=>[...document.querySelectorAll('.board-score-rail .score-card')].map(e=>{const r=e.getBoundingClientRect(),c=e.querySelector('.coin-rim').getBoundingClientRect(),n=e.querySelector('.score-name').getBoundingClientRect(),s=e.querySelector(':scope>strong').getBoundingClientRect();return {active:e.classList.contains('active'),offset:Math.abs((s.left+s.right-r.left-r.right)/2),ordered:c.bottom<=n.top+2&&n.bottom<=s.top+2}})""")
        assert all(x["offset"]<3 and x["ordered"] for x in alignment),alignment
        assert tv.locator(".board-turn-token img").count()==1
        tv.wait_for_function("()=>[...document.querySelectorAll('.board-turn-token img,.board-stand-art,.board-console img')].every(i=>i.complete&&i.naturalWidth>0)")
        print("Aligned all medallions",size,alignment,flush=True)
        select(phones[0],code,"Новый год",300);phase(phones[0],code,"transfer");tv.wait_for_timeout(600);tv.screenshot(path=str(OUT/f"final-{count}-cat.png"))
        target=state(phones[1],code)["me"]["id"];action(phones[0],"board-transfer",f'[data-value="{target}"]');phase(phones[1],code,"cat-open");tv.wait_for_timeout(350);tv.screenshot(path=str(OUT/f"final-{count}-cat-open.png"))
        phase(phones[1],code,"answer");form(phones[1],"board-answer","январь и февраль");phase(phones[0],code,"result");tv.wait_for_timeout(700);tv.screenshot(path=str(OUT/f"final-{count}-reveal.png"));finish_round(phones[0],code)
        select(phones[1],code,"Кино и сказки",400);phase(phones[0],code,"bid");tv.wait_for_function("()=>[...document.querySelectorAll('.auction-canvas img')].every(i=>i.complete&&i.naturalWidth>0)");tv.wait_for_timeout(450);tv.screenshot(path=str(OUT/f"final-{count}-auction.png"))
        for i,p in enumerate(phones):form(p,"board-bid",400) if i==0 else action(p,"board-bid",'[data-value="0"]')
        phase(phones[0],code,"auction-resolve");tv.wait_for_timeout(200)
        contact=tv.evaluate("""()=>{const a=document.querySelector('.auction-hand').getBoundingClientRect(),b=document.querySelector('.auction-contact-block').getBoundingClientRect(),c=document.querySelector('.auction-canvas').getBoundingClientRect();const x=a.x+a.width*(1390-1227.3646)/692.6354,y=a.y+a.height*(530+97.5812)/692.6354;return {dx:Math.abs(x-(b.x+b.width*.5)),dy:Math.abs(y-(b.y+b.height*(80/280))),ratio:a.width/a.height,canvas:c.width/c.height}}""")
        assert contact["dx"]<3 and contact["dy"]<3 and abs(contact["ratio"]-1)<.01 and abs(contact["canvas"]-16/9)<.02,contact
        print("Actual gavel strike contact",size,contact,flush=True)
        tv.screenshot(path=str(OUT/f"final-{count}-auction-strike.png"))
        phase(phones[0],code,"answer");form(phones[0],"board-answer","Иван царевич");phase(phones[0],code,"result")
        action(phones[0],"finish");tv.locator(".phase-final").wait_for();tv.wait_for_timeout(450);tv.screenshot(path=str(OUT/f"final-{count}-final.png"))
        assert tv.evaluate("()=>[...document.querySelectorAll('.board-final-ranking>div,.board-show-caption')].every(e=>{let r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1})")
        for ctx in contexts:ctx.close()
        tc.close();print(f"PASS {count} board visual geometry, actual 5x4, cat/auction, compact finale",flush=True)
    browser.close()
assert not errors,errors
assert not asset_errors,asset_errors
