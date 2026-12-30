"""Actual LAN room: real 5/16 authenticated players, public portrait handoff.
Motion is only presentation. No intercepted game state; no hidden card data on TV.
QA_CHROME=/path/to/chromium python bunker-party/tv-scene-handoff.test.py
"""
import json,os,pathlib,subprocess,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=pathlib.Path(os.environ.get("QA_OUT","/tmp/scene-handoff-test"));OUT.mkdir(parents=True,exist_ok=True)
reports=[]
for n in ((int(os.environ["QA_PLAYERS"]),) if os.environ.get("QA_PLAYERS") else (5,16)):
 for reduce in ((False,) if os.environ.get("QA_NORMAL_ONLY") else (False,True)):
  PORT=int(os.environ.get("QA_PORT","9010"))+n+int(reduce);URL=f"http://127.0.0.1:{PORT}"
  code=f'import {{startServer}} from "./bunker-party/runtime.mjs";await startServer({{port:{PORT},recordedOnly:true,root:{json.dumps(str(ROOT/"bunker-party/public"))}}});process.stdin.resume()'
  proc=subprocess.Popen(["node","--input-type=module","-e",code],cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
  try:
   for _ in range(120):
    try:urllib.request.urlopen(URL+"/tv",timeout=.4);break
    except OSError:time.sleep(.12)
   else:raise RuntimeError("Server startup")
   with sync_playwright() as pw:
    w,h=(1280,720) if n==5 else (1920,1080)
    browser=pw.chromium.launch(executable_path=os.environ.get("QA_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage","--autoplay-policy=no-user-gesture-required"])
    tv=browser.new_context(viewport={"width":w,"height":h},reduced_motion="reduce" if reduce else "no-preference").new_page()
    errors=[];tv.on("pageerror",lambda e:errors.append(str(e)))
    tv.goto(URL+"/tv");tv.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='lobby'")
    actors=[browser.new_context() for _ in range(n)];H={"X-Screen":"mobile","Origin":URL}
    def get(a=actors[0]):return a.request.get(URL+"/api",headers=H).json()
    def send(a,t,**kw):
     res=a.request.post(URL+"/api",headers=H,data={"type":t,"phaseId":get(a)["phaseId"],**kw});assert res.ok,(t,res.status,res.text());return res.json()
    for i,a in enumerate(actors):send(a,"join",value=("Северный Лис" if i==0 else "Участник "+str(i+1)),avatar=i+1)
    send(actors[0],"settings",value={"rulesGuide":False,"newYear":True,"specialMode":"abilities"})
    for a in actors:send(a,"ready",value=True)
    send(actors[0],"start",scenarioId="ny01")
    for beat in ("catastrophe","shelter","briefing","round"):
     tv.wait_for_function("b=>v?.introBeat===b||v?.phase===b",arg=beat);send(actors[0],"advance",skipNarration=True)
    tv.wait_for_function("()=>v?.phase==='reveal'&&v?.speakerStage==='choose'")
    tv.wait_for_timeout(700)
    assert tv.locator(".rebrand-queue>div.on img").evaluate("e=>!e.checkVisibility({checkVisibilityCSS:true})")
    state=get();active=state["activeId"];nextid=state["order"][state["order"].index(active)+1]
    a=next(a for a in actors if get(a)["mine"]==active)
    card=next(x for x in get(a)["me"]["cards"] if x["categoryId"]=="profession" and not x["revealed"])
    send(a,"reveal",cardId=card["id"])
    tv.wait_for_function("()=>v?.speakerStage==='speaking'&&!document.querySelector('.broadcast-cinematic')",timeout=35000)
    burst=[]
    if n==16:
     # Real players, all 12 reaction kinds and three extra of same kind.
     rx=["👏","👎","❓","❗","😱","😂","🔥","💀","❤️","💡","🤨","💬","👏","👏","👏"]
     for actor,emoji in zip((x for x in actors if x!=a),rx):send(actor,"react",value=emoji)
     tv.wait_for_function("()=>document.querySelectorAll('#emoji .broadcast-reaction-group').length>=10")
     tv.wait_for_timeout(340)
     burst=tv.evaluate("""()=>[...document.querySelectorAll('#emoji .broadcast-reaction-group')].map(e=>{let b=e.getBoundingClientRect(),i=e.querySelector('img');return {r:[b.x,b.y,b.right,b.bottom],kind:e.dataset.reaction,count:Number(e.dataset.count),size:i?.getBoundingClientRect().width??0}})""")
     assert len(burst)>=10 and sum(x["count"] for x in burst)==15 and all(0<=x["r"][0] and x["r"][2]<=w+1 and 0<=x["r"][1] and x["r"][3]<=h+1 and (x["kind"]=="__more" or x["size"]>=45) for x in burst),burst
     assert any(x["count"]>=4 for x in burst),burst
     tv.screenshot(path=str(OUT/f"{n}-{reduce}-reaction-burst.jpg"),type="jpeg",quality=90)
     tv.set_viewport_size({"width":1280,"height":720});tv.wait_for_timeout(160)
     hd=tv.evaluate("""()=>[...document.querySelectorAll('#emoji .broadcast-reaction-group')].map(e=>{let b=e.getBoundingClientRect();return {r:[b.x,b.y,b.right,b.bottom],kind:e.dataset.reaction,count:Number(e.dataset.count)}})""")
     assert len(hd)>=10 and sum(x["count"] for x in hd)==15 and all(0<=x["r"][0] and x["r"][2]<=1281 and 0<=x["r"][1] and x["r"][3]<=721 for x in hd),hd
     tv.screenshot(path=str(OUT/f"{n}-{reduce}-reaction-HD.jpg"),type="jpeg",quality=90)
     tv.set_viewport_size({"width":w,"height":h});tv.wait_for_timeout(100)
    tv.evaluate("""([out,next])=>{window.__out=document.querySelector('.rebrand-frame .actor-portrait img');window.__in=[...document.querySelectorAll('.rebrand-queue>div[data-order-player]')].find(x=>x.dataset.orderPlayer===next).querySelector('img');}""",[active,nextid])
    send(a,"done")
    tv.wait_for_function("id=>v?.phase==='reveal'&&v?.speakerStage==='choose'&&v?.activeId===id",arg=nextid)
    def sample():
     return tv.evaluate("""([out,next])=>{let find=id=>[...document.querySelectorAll('.scene-flying-portrait')].find(x=>x.dataset.flightPlayer===id),q=id=>[...document.querySelectorAll('.rebrand-queue>div[data-order-player]')].find(x=>x.dataset.orderPlayer===id)?.querySelector('img'),t=document.querySelector('.rebrand-frame .actor-portrait img');let r=e=>{if(!e)return null;let b=e.getBoundingClientRect();return[b.x,b.y,b.width,b.height]},vis=e=>!!e&&e.checkVisibility({checkVisibilityCSS:true,checkOpacity:true});let a=find(out),b=find(next);return {out:r(a),incoming:r(b),outTarget:r(q(out)),inTarget:r(t),outIdentity:a===window.__out,inIdentity:b===window.__in,targetsVisible:[vis(q(out)),vis(q(next)),vis(t)],layer:!!document.querySelector('.scene-actor-flight'),actor:document.querySelector('.rebrand-reveal>.rebrand-frame')?.dataset.frameActor,locked:!!document.querySelector('.rebrand-reveal .rebrand-feature.sealed'),rowCount:document.querySelectorAll('.rebrand-queue>div[data-order-player]').length}}""",[active,nextid])
    samples=[]
    if not reduce:
     tv.wait_for_function("()=>document.querySelector('.scene-actor-flight')",timeout=2000)
     for i in range(10):
      q=sample()
      if not q["layer"]:break
      samples.append(q)
      if i in (0,4,8):tv.screenshot(path=str(OUT/f"{n}-flight-{i}.jpg"),type="jpeg",quality=90)
      tv.wait_for_timeout(70)
     assert len(samples)>=3 and all(q["outIdentity"] and q["inIdentity"] and q["locked"] and q["actor"]==nextid and q["rowCount"]==n and not any(q["targetsVisible"]) for q in samples),samples
     assert samples[0]["out"][2]>samples[-1]["out"][2] and samples[0]["incoming"][2]<samples[-1]["incoming"][2],samples
     tv.wait_for_function("()=>!document.querySelector('.scene-actor-flight')",timeout=3000)
    q=sample();assert not q["layer"] and q["targetsVisible"]==[True,False,True] and q["actor"]==nextid and q["rowCount"]==n and q["locked"],q
    assert not errors,errors
    tv.screenshot(path=str(OUT/f"{n}-{reduce}-next.jpg"),type="jpeg",quality=90)
    nxt=next(actor for actor in actors if get(actor)["mine"]==nextid)
    nxt_card=next(x for x in get(nxt)["me"]["cards"] if x["categoryId"]=="profession" and not x["revealed"])
    assert nxt_card["text"] not in tv.locator(".rebrand-reveal .rebrand-feature").inner_text(), "unopened card text leaked to TV"
    focus_burst=[]
    if n==16 and not reduce:
     # The engine clears reactions at speaker handoff; old opinions must
     # not attach to a new speaker. Announcing accepts no reactions. The
     # reserved lane remains above focus for any public reactions it has.
     send(nxt,"reveal",cardId=nxt_card["id"])
     tv.wait_for_function("()=>document.querySelector('.broadcast-cinematic.rebrand-focus')",timeout=6000)
     tv.wait_for_timeout(200)
     focus_burst=tv.evaluate("""()=>{let e=document.querySelector('#emoji');return {count:document.querySelectorAll('#emoji').length,items:[...e.querySelectorAll('.broadcast-reaction-group')].map(x=>{let b=x.getBoundingClientRect();return[b.x,b.y,b.right,b.bottom]}),z:getComputedStyle(e).zIndex}}""")
     assert focus_burst["count"]==1 and not focus_burst["items"] and int(focus_burst["z"])>80,focus_burst
     tv.screenshot(path=str(OUT/f"{n}-focus-reactions.jpg"),type="jpeg",quality=90)
    reports.append({"n":n,"reduced":reduce,"samples":samples,"final":q,"reactionBurst":burst,"focusBurst":focus_burst});print("PASS",n,reduce,len(samples),flush=True)
    browser.close()
  finally:
   proc.terminate();proc.wait(timeout=10)
(OUT/"report.json").write_text(json.dumps(reports,ensure_ascii=False,indent=2))
