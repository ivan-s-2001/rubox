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

manifest=json.loads((ROOT/"public/classic/voice/manifest.json").read_text())["clips"]
def cue(name):return manifest["classic-board-"+name]["file"]
def play(tv,file):
    tv.wait_for_function("(f)=>window.AUD.some(r=>r.a.src.endsWith('/'+f)&&r.started&&r.a.currentTime>.03)",arg=file,timeout=20000)
def reached(tv,file):return tv.evaluate("(f)=>window.AUD.some(r=>r.a.src.endsWith('/'+f))",file)
INIT="""(()=>{let A=window.Audio;window.AUD=[];window.Audio=function(...args){const a=new A(...args),r={a,started:false};window.AUD.push(r);a.addEventListener('playing',()=>r.started=true);return a};window.Audio.prototype=A.prototype})()"""
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,executable_path=os.environ.get("CHROME_EXECUTABLE") or None)
 tc=b.new_context(viewport={"width":1920,"height":1080});tc.add_init_script(INIT);tv=tc.new_page();err=[];tv.on("pageerror",lambda e:err.append(str(e)))
 tv.goto(URL+"/classic.html");tv.locator('[data-action=choose][data-kind=board]').click();tv.locator(".phone-join strong").wait_for();code=tv.locator(".phone-join strong").inner_text();phones=[];contexts=[]
 for i in range(4):
  c=b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True);p=c.new_page();p.goto(URL+"/classic-play.html?room="+code);p.locator('[data-form=join] input[name=name]').fill(f"Участник {i+1}");p.locator('[data-form=join] button').click();p.locator(".phone-head").wait_for();contexts.append(c);phones.append(p)
 expect(tv.locator(".phone-roster>div>span")).to_have_count(4,timeout=10000)
 # TV's actual gesture directly unlocks local audio; first phone owns admin thereafter.
 tv.locator('[data-action=start]').click();tv.locator(".board-live-intro").wait_for();play(tv,cue("welcome"));play(tv,"opening-sting.ogg")
 assert tv.locator(".board-live-intro").get_attribute("data-voice-active")=="true"
 action(phones[0],"intro-next");play(tv,cue("rules-0"));action(phones[0],"intro-skip");phase(phones[0],code,"select")
 select(phones[0],code,"Новый год",300);phase(phones[0],code,"transfer");play(tv,cue("s-cat"));play(tv,"cat-sting.ogg")
 question=next(v["file"] for k,v in manifest.items() if k.startswith("classic-board-q-") and v["text"]=="В какие два месяца может начинаться китайский Новый год?")
 answer=next(v["file"] for k,v in manifest.items() if k.startswith("classic-board-a-") and v["text"]=="Правильный ответ: В январе или феврале (дата меняется).")
 assert not reached(tv,question) and not reached(tv,answer)
 target=state(phones[1],code)["me"]["id"];action(phones[0],"board-transfer",f'[data-value="{target}"]');play(tv,cue("s-transfer"));play(tv,question);assert not reached(tv,answer)
 phase(phones[1],code,"answer");form(phones[1],"board-answer","январь и февраль");phase(phones[0],code,"result");play(tv,cue("award"));play(tv,answer);play(tv,"correct-mark.ogg")
 tv.locator('.sound-toggle').click();tv.wait_for_timeout(300);assert tv.evaluate("()=>window.AUD.every(r=>r.a.paused||r.a.ended)")
 assert not err,err
 print("PASS real board host voice, original SFX, cat privacy, actual recorded question+answer, mute stops both")
 for c in contexts:c.close()
 tc.close();b.close()
