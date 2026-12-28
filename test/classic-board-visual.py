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
        tv.wait_for_function("()=>[...document.querySelectorAll('.board-turn-token img,.board-console img')].every(i=>i.complete&&i.naturalWidth>0)")
        assert tv.locator('.board-rows[data-procedural=true]').count()==1
        assert tv.locator('.board-row:not(.board-head) .board-cell .board-material').count()==20
        assert tv.locator('.board-stand-art .material-center').count()==count
        assert tv.evaluate("()=>[...document.querySelectorAll('.score-name')].every(e=>e.scrollWidth<=e.clientWidth+1)")
        assert len(set(tv.locator('.score-name').all_inner_texts()))==count
        assert tv.evaluate("()=>[...document.querySelectorAll('.board-row .material-center,.board-stand-art .material-center')].every(e=>{let b=e.getBoundingClientRect();return b.width>0&&b.height>0&&getComputedStyle(e).backgroundRepeat.includes('repeat-x')})")
        if count==10:assert len(set(tv.evaluate("()=>[...document.querySelectorAll('.board-score-rail .score-card')].map(e=>Math.round(e.getBoundingClientRect().top))")))==2
        print("Aligned all medallions",size,alignment,flush=True)
        select(phones[0],code,"Новый год",300);phase(phones[0],code,"transfer");tv.wait_for_timeout(600);tv.screenshot(path=str(OUT/f"final-{count}-cat.png"))
        target=state(phones[1],code)["me"]["id"];action(phones[0],"board-transfer",f'[data-value="{target}"]');phase(phones[1],code,"cat-open");tv.wait_for_timeout(350);tv.screenshot(path=str(OUT/f"final-{count}-cat-open.png"))
        phase(phones[1],code,"answer");form(phones[1],"board-answer","январь и февраль");phase(phones[0],code,"result");tv.wait_for_timeout(700);tv.screenshot(path=str(OUT/f"final-{count}-reveal.png"));finish_round(phones[0],code)
        select(phones[1],code,"Кино и сказки",400);phase(phones[0],code,"bid");tv.wait_for_function("()=>[...document.querySelectorAll('.auction-canvas img')].every(i=>i.complete&&i.naturalWidth>0)");tv.wait_for_timeout(450);assert tv.locator('.auction-envelope-array[data-procedural=true]').count()==1
        env_rects=tv.evaluate("()=>[...document.querySelectorAll('.auction-envelope')].map(e=>{let b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom,b.width]})")
        assert all(b[4]>0 and b[0]>=0 and b[2]<=size[0]+1 and b[1]>=0 and b[3]<=size[1]+1 for b in env_rects),env_rects
        tv.screenshot(path=str(OUT/f"final-{count}-auction.png"))
        for i,p in enumerate(phones):form(p,"board-bid",400) if i==0 else action(p,"board-bid",'[data-value="0"]')
        tv.locator(".auction-register.winner-register").wait_for(timeout=10000)
        contact=tv.evaluate("""()=>{const a=document.querySelector('.auction-hand').getBoundingClientRect(),b=document.querySelector('.auction-contact-block').getBoundingClientRect(),c=document.querySelector('.auction-canvas').getBoundingClientRect();const x=a.x+a.width*(1390-1227.3646)/692.6354,y=a.y+a.height*(530+97.5812)/692.6354;return {dx:Math.abs(x-(b.x+b.width*.5)),dy:Math.abs(y-(b.y+b.height*(80/280))),ratio:a.width/a.height,canvas:c.width/c.height}}""")
        assert contact["dx"]<3 and contact["dy"]<3 and abs(contact["ratio"]-1)<.01 and abs(contact["canvas"]-16/9)<.02,contact
        print("Actual gavel strike contact",size,contact,flush=True)
        tv.wait_for_function("()=>{const p=document.querySelector('.auction-register.winner-register');return !!p&&getComputedStyle(p).opacity==='1'}",timeout=1200)
        reg=tv.evaluate("""()=>{const p=document.querySelector('.auction-register'),r=p.getBoundingClientRect();return {outer:[r.left,r.top,r.right,r.bottom,r.width,r.height],small:[...p.querySelectorAll('div>small')].map(e=>{let b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]}),strong:[...p.querySelectorAll('div>strong')].map(e=>{let b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]}),opacity:getComputedStyle(p).opacity}}""")
        assert reg['opacity']=='1' and all(b[0]>=reg['outer'][0]+.04*reg['outer'][4]-1 and b[2]<=reg['outer'][2]-.04*reg['outer'][4]+1 and b[1]>=reg['outer'][1]+.10*reg['outer'][5]-1 and b[3]<=reg['outer'][1]+.78*reg['outer'][5]+1 for b in reg['small']+reg['strong']),reg
        tv.screenshot(path=str(OUT/f"final-{count}-auction-strike.png"))
        phase(phones[0],code,"answer");form(phones[0],"board-answer","Иван царевич");phase(phones[0],code,"result")
        action(phones[0],"finish");tv.locator(".phase-final").wait_for();tv.wait_for_timeout(450);tv.screenshot(path=str(OUT/f"final-{count}-final.png"))
        assert tv.evaluate("()=>[...document.querySelectorAll('.board-final-ranking>div,.board-show-caption')].every(e=>{let r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1})")
        for ctx in contexts:ctx.close()
        tc.close();print(f"PASS {count} board visual geometry, actual 5x4, cat/auction, compact finale",flush=True)
    # Largest permitted board with ten 24-character names on compact TV.
    themes=["Очень длинное название темы "+str(i) for i in range(1,7)]
    pack={"title":"Максимальная доска","items":[{"category":theme,"points":(j+1)*100,"question":f"Проверочный вопрос {i+1}-{j+1}?","answer":f"Ответ {i+1}-{j+1}","type":"auction" if j==0 else "normal"} for i,theme in enumerate(themes) for j in range(6)],"settings":{"categoryCount":6,"rows":6}}
    tc=browser.new_context(viewport={"width":800,"height":600});tv=tc.new_page();tv.on("pageerror",lambda e:errors.append(str(e)));tv.goto(URL+"/classic.html")
    tv.evaluate("async pack=>{localStorage.setItem('rubox-classic-voice-enabled','false');const m=await import('/classic/catalog.js');await m.saveCatalog('board',pack)}",pack);tv.reload();tv.locator('[data-action=choose][data-kind=board]').click();tv.locator(".phone-join strong").wait_for();code=tv.locator(".phone-join strong").inner_text()
    contexts=[];phones=[]
    for i in range(10):
        ctx=browser.new_context(viewport={"width":320,"height":568},is_mobile=True,has_touch=True);p=ctx.new_page();p.goto(URL+"/classic-play.html?room="+code);p.locator('[data-form=join] input[name=name]').fill(f"ДЛИННОЕИМЯВАНЯ{i+1:02d}ХВОСТИК");p.locator('[data-form=join] button').click();p.locator(".phone-head").wait_for();phones.append(p);contexts.append(ctx)
    expect(tv.locator(".phone-roster>div>span")).to_have_count(10,timeout=10000);action(phones[0],"start");tv.locator(".board-live-intro").wait_for();action(phones[0],"intro-skip");phase(phones[0],code,"select");tv.wait_for_timeout(500)
    for w,h in [(800,600),(1920,1080),(1280,720)]:
        tv.set_viewport_size({"width":w,"height":h});tv.wait_for_timeout(250)
        geom=tv.evaluate("""()=>{const r=e=>{let b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom,b.width,b.height]};return {board:r(document.querySelector('.board-rows')),rail:r(document.querySelector('.board-score-rail')),cells:[...document.querySelectorAll('.board-row:not(.board-head)>.board-cell')].map(r),names:[...document.querySelectorAll('.score-name')].map(e=>[e.textContent,e.title,e.scrollWidth,e.clientWidth]),labels:[...document.querySelectorAll('.board-row:not(.board-head)>h2>.material-label')].map(e=>[r(e),r(e.parentElement),e.scrollHeight,e.clientHeight])}}""")
        assert len(geom["cells"])==36 and len(geom["names"])==10,geom
        assert geom["board"][3]<=geom["rail"][1]+1 and geom["rail"][3]<=h+1,geom
        assert all(c[0]>=geom["board"][0] and c[2]<=geom["board"][2]+1 and c[1]>=geom["board"][1] and c[3]<=geom["board"][3]+1 and c[4]>10 and c[5]>10 for c in geom["cells"]),geom
        assert all(x[2]<=x[3]+1 for x in geom["names"]),geom
        assert tv.locator(".board-seat-number").all_inner_texts()==[f"{i+1:02d}" for i in range(10)]
        assert all(l[0][1]>=l[1][1]-1 and l[0][3]<=l[1][3]+1 and l[2]<=l[3]+1 for l in geom["labels"]),geom
        assert all(geom["cells"][i*6][3]<=geom["cells"][(i+1)*6][1]+1 for i in range(5)),geom
        tv.screenshot(path=str(OUT/f"procedural-max-{w}x{h}.png"));print(f"PASS maximum 6x6 board, 10 long names, {w}x{h}",flush=True)
    for i,p in enumerate(phones):expect(p.locator('.phone-seat-number')).to_have_text(f"{i+1:02d}")
    tv.set_viewport_size({"width":800,"height":600});select(phones[0],code,themes[0],100);phase(phones[0],code,"bid");tv.wait_for_timeout(200)
    form(phones[-1],"board-bid",100);expect(tv.locator('.auction-envelope.sealed .envelope-seat')).to_have_text("10");assert tv.locator('.auction-envelope.sealed').count()==1;assert tv.locator('.envelope-seat').all_inner_texts()==[f"{i+1:02d}" for i in range(10)];tv.wait_for_timeout(350);tv.screenshot(path=str(OUT/"procedural-long-names-one-sealed.png"));print("PASS exact unique seats and one acknowledged sealed envelope",flush=True)
    for p in phones[:-1]:action(p,"board-bid",'[data-value="0"]')
    tv.locator(".auction-register.winner-register").wait_for(timeout=10000);tv.wait_for_function("()=>{const p=document.querySelector('.auction-register.winner-register');return !!p&&getComputedStyle(p).opacity==='1'}",timeout=1200);expect(tv.locator('.register-person strong')).to_have_text("ДЛИННОЕИМЯВАНЯ10ХВОСТИК");assert tv.evaluate("()=>{const p=document.querySelector('.auction-register').getBoundingClientRect(),n=document.querySelector('.register-person strong').getBoundingClientRect(),v=document.querySelector('.register-stake strong').getBoundingClientRect();return n.right<=v.left+1&&n.top>=p.top+.1*p.height-1&&n.bottom<=p.top+.8*p.height+1&&v.bottom<=p.top+.8*p.height+1}");tv.screenshot(path=str(OUT/"procedural-long-names-auction-winner.png"));print("PASS long-name winner register safe at 800x600",flush=True)
    for ctx in contexts:ctx.close()
    tc.close();browser.close()
assert not errors,errors
assert not asset_errors,asset_errors
