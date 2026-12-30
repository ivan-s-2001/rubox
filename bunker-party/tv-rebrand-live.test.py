"""Actual LAN server with real generated Duty bank, five authenticated players,
and real Chromium media playback. No intercepted game state or sound."""
import json, os, pathlib, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
PORT=int(os.environ.get("QA_PORT","8963"))
URL=f"http://127.0.0.1:{PORT}"
OUT=pathlib.Path(os.environ.get("QA_OUT","/tmp/shlyuz-rebrand-live"))
OUT.mkdir(parents=True,exist_ok=True)
code=f'import {{startServer}} from "./bunker-party/runtime.mjs";await startServer({{port:{PORT},recordedOnly:true,root:{json.dumps(str(ROOT/"bunker-party/public"))}}});process.stdin.resume()'
proc=subprocess.Popen(["node","--input-type=module","-e",code],cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
rows=[]
try:
 for _ in range(120):
  try:
   urllib.request.urlopen(URL+"/tv",timeout=.4);break
  except OSError:time.sleep(.12)
 else:raise RuntimeError("Server startup")
 with sync_playwright() as w:
  b=w.chromium.launch(executable_path=os.environ.get("QA_CHROME"),args=["--no-sandbox","--disable-dev-shm-usage","--autoplay-policy=no-user-gesture-required"])
  tvc=b.new_context(viewport={"width":1280,"height":720})
  tv=tvc.new_page(); errors=[];starts=[]
  tv.on("pageerror",lambda e:errors.append(str(e)))
  tv.add_init_script("""(()=>{window.__roundVoice=[];const OA=window.Audio;window.Audio=function(...args){const el=new OA(...args);el.addEventListener('playing',()=>window.__roundVoice.push({cue:v?.narrator?.cue?.id,key:v?.narrator?.cue?.cueKey,kind:document.querySelector('.broadcast-cinematic')?.dataset.cinematicKind||null,at:performance.now()}));return el};window.Audio.prototype=OA.prototype})()""")
  tv.goto(URL+"/tv")
  tv.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='lobby'")
  actors=[b.new_context() for _ in range(5)]
  H={"X-Screen":"mobile","Origin":URL}
  def get(a=actors[0]):return a.request.get(URL+"/api",headers=H).json()
  def send(a,t,**kw):
   q=a.request.post(URL+"/api",headers=H,data={"type":t,"phaseId":get(a)["phaseId"],**kw});assert q.ok,(t,q.status,q.text());return q.json()
  names=["Александр","Полина","Иван","Наталья","Сергей"]
  for i,a in enumerate(actors):send(a,"join",value=names[i],avatar=i+1)
  send(actors[0],"settings",value={"rulesGuide":False,"newYear":True,"specialMode":"abilities"})
  for a in actors:send(a,"ready",value=True)
  def shot(kind):
   tv.wait_for_function("k=>document.querySelector('.broadcast-cinematic')?.dataset.cinematicKind===k",arg=kind,timeout=12000)
   tv.wait_for_timeout(650)
   node=tv.locator(".broadcast-cinematic")
   assert node.count()==1,kind
   m=node.evaluate("e=>({title:e.innerText,rect:e.getBoundingClientRect().toJSON(),pointer:getComputedStyle(e).pointerEvents,background:getComputedStyle(e).backgroundImage,asset:e.style.getPropertyValue('--cinematic-image')})")
   assert m["rect"]["width"]>=1279 and m["rect"]["height"]>=719 and m["pointer"]=="none",(kind,m)
   assert m["asset"].startswith('url("'+URL+'/new/'),(kind,m)
   assert tv.evaluate("""u=>new Promise(resolve=>{let i=new Image();i.onload=()=>resolve(i.naturalWidth>0);i.onerror=()=>resolve(false);i.src=u.slice(5,-2)})""",m["asset"]),(kind,m)
   tv.screenshot(path=str(OUT/(kind+".jpg")),type="jpeg",quality=90)
   rows.append({"kind":kind,**m})
  send(actors[0],"start",scenarioId="ny01")
  for kind in ["catastrophe","shelter","briefing"]:
   shot(kind)
   tv.wait_for_function("()=>!document.querySelector('.broadcast-cinematic')",timeout=6000)
   send(actors[0],"advance",skipNarration=True)
  shot("round")
  tv.wait_for_function("()=>__roundVoice.some(e=>e.key==='bunker.round.open')",timeout=10000)
  voice=tv.evaluate("()=>__roundVoice.find(e=>e.key==='bunker.round.open')")
  assert voice["kind"]=="round",voice
  tv.wait_for_function("()=>!document.querySelector('.broadcast-cinematic')",timeout=6000)
  tv.wait_for_timeout(850)
  assert tv.locator(".round-directive").count()==1
  tv.screenshot(path=str(OUT/"round-details.jpg"),type="jpeg",quality=90)
  rows.append({"roundVoice":voice,"detail":tv.locator(".round-directive").inner_text()})
  send(actors[0],"advance",skipNarration=True)
  tv.wait_for_function("()=>v?.phase==='reveal'")
  assert not tv.locator(".broadcast-cinematic").count()
  def identity(stage,expected,selector):
   tv.wait_for_function("([sel,id])=>document.querySelector(sel)?.dataset.actorId===id",arg=[selector,expected['id']],timeout=8000)
   el=tv.locator(selector);m=el.evaluate("e=>({id:e.dataset.actorId,name:e.querySelector('.actor-name')?.textContent?.trim(),src:e.querySelector('.actor-portrait img')?.getAttribute('src'),status:e.querySelector('.actor-status')?.textContent,loaded:e.querySelector('.actor-portrait img')?.complete&&e.querySelector('.actor-portrait img')?.naturalWidth>0})")
   assert m['id']==expected['id'] and m['name']==expected['name'] and m['src'].lstrip('/')==f'new/a/{expected["avatar"]:02d}.png' and m['loaded'],(stage,m,expected)
   rows.append({'actorStage':stage,**m});return m
  work='.rebrand-reveal .actor-identity';slate='.broadcast-cinematic .rebrand-actor.actor-identity'
  # A genuinely opened public profession, not a card from another hand.
  active=get()["activeId"];a=next(a for a in actors if get(a)["mine"]==active)
  expected=next(x for x in get()['roster'] if x['id']==active)
  identity('choose',expected,work);assert tv.locator('.broadcast-card.sealed').count()==1 and not tv.locator('.broadcast-card.unsealed .dossier-value').count()
  tv.screenshot(path=str(OUT/'actor-choose.jpg'),type='jpeg',quality=90)
  card=next(x for x in get(a)["me"]["cards"] if x["categoryId"]=="profession" and not x["revealed"])
  send(a,"reveal",cardId=card["id"])
  tv.wait_for_function("()=>v?.speakerStage==='announcing'&&document.querySelector('.broadcast-cinematic')?.dataset.cinematicKind==='card-open'",timeout=8000)
  tv.wait_for_timeout(480)
  identity('announce',expected,slate)
  plate=tv.locator(".broadcast-cinematic")
  assert card["text"].casefold() in plate.inner_text().casefold(),card["text"]
  tv.screenshot(path=str(OUT/"card-open.jpg"),type="jpeg",quality=90)
  rows.append({"kind":"card-open","public":card["text"],"plate":plate.inner_text()})
  tv.wait_for_function("()=>__roundVoice.some(e=>e.key==='bunker.reveal.card-open')",timeout=10000)
  card_voice=tv.evaluate("()=>__roundVoice.find(e=>e.key==='bunker.reveal.card-open')")
  assert card_voice["kind"]=="card-open",card_voice
  rows.append({"cardVoice":card_voice})
  tv.wait_for_function("()=>v?.speakerStage==='speaking'&&!document.querySelector('.broadcast-cinematic')",timeout=35000)
  identity('speech',expected,work);assert card['text'].casefold() in tv.locator('.broadcast-card.unsealed .dossier-value').inner_text().casefold()
  tv.screenshot(path=str(OUT/'actor-speech.jpg'),type='jpeg',quality=90)
  send(a,'done');next_id=get()['activeId'];assert next_id!=active;next_actor=next(x for x in get()['roster'] if x['id']==next_id)
  tv.wait_for_function("x=>v?.speakerStage==='choose'&&v?.activeId===x",arg=next_id,timeout=8000)
  identity('handoff',next_actor,work);assert tv.locator('.broadcast-card.sealed').count()==1 and not tv.locator('.broadcast-cinematic,.broadcast-morph-layer').count()
  tv.screenshot(path=str(OUT/'actor-handoff.jpg'),type='jpeg',quality=90)
  assert not errors,errors
  b.close()
finally:
 proc.terminate();proc.wait(timeout=10)
 (OUT/"report.json").write_text(json.dumps(rows,ensure_ascii=False,indent=2))
print("Verified live Duty playback with full-screen round:",rows[-1])
