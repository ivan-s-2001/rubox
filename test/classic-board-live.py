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
    b=p.locator(f'[data-kind="{k}"]{attr}').first;b.wait_for(timeout=20000);expect(b).to_be_enabled(timeout=15000);b.click(timeout=15000)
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
FINAL_ANSWER="Зимнее солнце освещает замёрзшую реку, старинные дома и заснеженные улицы, где друзья встречают Новый год и вместе вспоминают добрые истории своего родного города."
WRONG_LONG=("Очень длинный ответ участника: " + "сказочное новогоднее приключение продолжается "*6)[:250].rstrip()
assert len(FINAL_ANSWER)>=150 and len(WRONG_LONG)>=240
PACK={"title":"QA board full","items":[{"category":"Тема А","points":100,"question":"Обычный секрет А?","answer":"Один","aliases":["1"]},{"category":"Тема А","points":200,"question":"Тайна кота","answer":"Кот","type":"cat","catCategory":"Скрытая тема"},{"category":"Тема Б","points":100,"question":"Секрет аукциона","answer":"Ставка","type":"auction"},{"category":"Тема Б","points":200,"question":"Еще один вопрос","answer":"Два","aliases":["2"]}],"settings":{"categoryCount":2,"rows":2},"finalQuestion":{"category":"Финал тайна","question":"Финальное задание","answer":FINAL_ANSWER}}
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ.get("CHROME_EXECUTABLE") or None)
    for count,size in [(5,(1920,1080)),(10,(800,600))]:
        tc=browser.new_context(viewport={"width":size[0],"height":size[1]});tv=tc.new_page();tv.on("pageerror",lambda e:errors.append(str(e)))
        tv.goto(URL+"/classic.html");tv.evaluate("async pack=>{localStorage.setItem('rubox-classic-voice-enabled','false');const m=await import('/classic/catalog.js');await m.saveCatalog('board',pack)}",PACK)
        tv.reload();tv.locator('[data-action=choose][data-kind=board]').click();tv.locator(".phone-join strong").wait_for(timeout=15000);code=tv.locator(".phone-join strong").inner_text()
        phones=[];contexts=[];closed404=[]
        for i in range(count):
            ctx=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True);p=ctx.new_page();p.on("pageerror",lambda e:errors.append(str(e)));p.on("response",lambda r:closed404.append(r.url) if r.status==404 and "/api/classic/state" in r.url else None);p.goto(URL+"/classic-play.html?room="+code);p.locator('[data-form=join] input[name=name]').fill(f"Участник {i+1}");p.locator('[data-form=join] button').click();p.locator(".phone-head").wait_for(timeout=10000);phones.append(p);contexts.append(ctx)
        expect(tv.locator(".phone-roster>div>span")).to_have_count(count,timeout=10000);action(phones[0],"start");tv.locator(".intro-shell").wait_for();action(phones[0],"intro-skip");phase(phones[0],code,"select");tv.screenshot(path=str(OUT/f"{count}-grid.png"))
        select(phones[0],code,"Тема А",100);phase(phones[0],code,"buzz");action(phones[1],"board-buzz");phase(phones[0],code,"answer");assert tv.evaluate("()=>{const p=document.querySelector('.board-question-register'),v=p?.querySelector('.question-value-plate>b');return !!v&&getComputedStyle(p).backgroundImage==='none'&&getComputedStyle(v).color==='rgb(255, 226, 165)'}");tv.screenshot(path=str(OUT/f"{count}-active-question.png"));form(phones[1],"board-answer","нет");phase(phones[0],code,"buzz");score(phones[1],-100);assert not state(phones[0],code)["snapshot"]["result"]
        action(phones[2],"board-buzz");phase(phones[0],code,"answer");form(phones[2],"board-answer","1");phase(phones[0],code,"result");score(phones[2],100);tv.screenshot(path=str(OUT/f"{count}-normal-reveal.png"));finish_round(phones[0],code)
        select(phones[2],code,"Тема А",200);s=phase(phones[2],code,"transfer");assert s["snapshot"]["question"]=="" and s["snapshot"]["boardState"]["category"]=="";tv.screenshot(path=str(OUT/f"{count}-cat.png"))
        target=state(phones[3],code)["me"]["id"];action(phones[2],"board-transfer",f'[data-value="{target}"]');phase(phones[3],code,"answer");form(phones[3],"board-answer","Кот");phase(phones[0],code,"result");score(phones[3],200);finish_round(phones[0],code)
        select(phones[3],code,"Тема Б",100);s=phase(phones[0],code,"bid");assert not s["snapshot"]["question"];tv.screenshot(path=str(OUT/f"{count}-auction.png"))
        for i,p in enumerate(phones):
            form(p,"board-bid",200) if i==3 else action(p,"board-bid",'[data-value="0"]')
        phase(phones[3],code,"answer");form(phones[3],"board-answer","Ставка");phase(phones[0],code,"result");score(phones[3],400);finish_round(phones[0],code)
        select(phones[3],code,"Тема Б",200);phase(phones[0],code,"buzz");action(phones[0],"board-buzz");phase(phones[0],code,"answer");form(phones[0],"board-answer","2");phase(phones[0],code,"result");score(phones[0],200);finish_round(phones[0],code)
        s=phase(phones[0],code,"final-bid");assert s["snapshot"]["question"]=="" and s["snapshot"]["boardState"]["category"]=="Финал тайна";tv.locator('.final-wager-v2 .auction-canvas').wait_for();tv.wait_for_timeout(200)
        assert tv.locator('.final-wager-v2 .auction-envelope').count()==count and tv.locator('.final-wager-v2 .envelope-seat').all_inner_texts()==[f"{i+1:02d}" for i in range(count)]
        plane=tv.evaluate("""()=>{const p=document.querySelector('.final-wager-v2 .auction-canvas').getBoundingClientRect();return [...document.querySelectorAll('.final-wager-v2 .auction-envelope')].map(e=>{let b=e.getBoundingClientRect();return [(b.left-p.left)/p.width,(b.top-p.top)/p.height,(b.right-p.left)/p.width,(b.bottom-p.top)/p.height]})}""")
        assert all(0<=a[0]<a[2]<=1.001 and .54<=a[1]<a[3]<=.985 for a in plane),plane
        tv.screenshot(path=str(OUT/f"{count}-final-wager.png"))
        for i,p in enumerate(phones):
            form(p,"board-bid",100 if i<2 else 0)
        phase(phones[0],code,"final-answer");old=state(phones[1],code)["me"]["id"];phones[1].reload();phones[1].locator(".phone-head").wait_for();assert state(phones[1],code)["me"]["id"]==old
        for i,p in enumerate(phones):
            form(p,"board-answer",FINAL_ANSWER if i%2==0 else WRONG_LONG)
            if i<count-1:assert not state(phones[-1],code)["snapshot"]["result"]
        phase(phones[0],code,"final-review")
        def safe_review():
            v=tv.evaluate("""()=>{const p=document.querySelector('.board-review-player'),q=document.querySelector('.board-answer-paper');if(!p||!q)return null;const r=p.getBoundingClientRect(),a=q.getBoundingClientRect(),style=getComputedStyle(q),bounds=e=>{let b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom,b.width,b.height,e.scrollHeight,e.clientHeight]};return {plate:[r.left,r.top,r.right,r.bottom,r.width,r.height],paper:[a.left,a.top,a.right,a.bottom],border:parseFloat(style.borderTopWidth)||0,txt:[...p.querySelectorAll('.review-person h2,.review-person p,:scope>strong')].map(bounds),answer:[...q.querySelectorAll('small,strong,p')].map(bounds)}}""")
            assert v,v
            x,y,r,b,w,h=v['plate'];assert all(t[0]>=x+.06*w-1 and t[2]<=r-.06*w+1 and t[1]>=y+.10*h-1 and t[3]<=b-.10*h+1 and t[6]<=t[7]+3 for t in v['txt']),v
            a=v['paper'];edge=v['border'];assert all(t[1]>=a[1]+edge-1 and t[3]<=a[3]-edge+1 for t in v['answer']),v
        expect(tv.locator('.review-person h2')).to_contain_text('01 ·');expect(tv.locator('.review-person p')).to_have_text(FINAL_ANSWER);safe_review();tv.screenshot(path=str(OUT/f"final-{count}-sequential.png"))
        expect(tv.locator('.review-person h2')).to_contain_text('02 ·',timeout=8000);expect(tv.locator('.review-person p')).to_have_text(WRONG_LONG);safe_review();tv.screenshot(path=str(OUT/f"final-{count}-sequential-long-wrong.png"));phase(phones[0],code,"result");score(phones[0],300);score(phones[1],-200);assert len(state(phones[0],code)["snapshot"]["boardState"]["outcomes"])==count;tv.screenshot(path=str(OUT/f"{count}-final-reveal.png"))
        tv.reload();tv.locator(".phase-revealed").wait_for();action(phones[0],"next");tv.locator(".phase-final").wait_for(timeout=10000);tv.screenshot(path=str(OUT/f"{count}-ranking.png"));action(phones[0],"next");tv.locator(".home-shell").wait_for()
        for p in phones:expect(p.locator("form[data-form=join]")).to_be_visible(timeout=12000);expect(p.locator(".error")).to_contain_text("Игра завершена")
        n=len(closed404);tv.wait_for_timeout(1600);assert len(closed404)==n,(n,closed404);assert n<=count,(count,n)
        for ctx in contexts:ctx.close()
        tc.close();print(f"PASS {count} personal phone sessions: retry/cat/auction/final privacy + score/rejoin",flush=True)
    browser.close()
assert not errors,errors
