"""Real browser mixer regression with original shipped OGG/cache assets. Persisted lifecycle events are simulated if native back does not use BFCache. No hardware-device or dynamic TTS claim."""
import os,subprocess,time,json,urllib.request,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(os.environ.get('ROOT',str(Path(__file__).resolve().parents[1]))).resolve();PORT=int(os.environ.get('QA_PORT','8897'));URL=f'http://127.0.0.1:{PORT}'
code=f'import {{startServer}} from "./bunker-party/runtime.mjs";const srv=await startServer({{port:{PORT},root:"{ROOT}/bunker-party/public",narratorSelector:null}});process.stdin.resume();process.stdin.once("data",async()=>{{await srv.close();process.exit(0)}})'
p=subprocess.Popen(['node','--input-type=module','-e',code],cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
def wait(page,expression,arg=None,ms=12000):
 page.wait_for_function(expression,arg=arg,timeout=ms)
INIT="""(()=>{window.__audit=[];window.__contexts=[];window.__lastVoice=null;window.__life=[];const rawFetch=window.fetch,paths=new WeakMap(),bufs=new WeakMap();window.fetch=async(...a)=>{const r=await rawFetch(...a),path=String(a[0]);if(path.endsWith('.ogg')){const ab=r.arrayBuffer.bind(r);r.arrayBuffer=async()=>{const v=await ab();paths.set(v,path);return v}}return r};
 const C=window.AudioContext;window.AudioContext=class extends C{constructor(...a){super(...a);this.__gains=[];this.__analyser=this.createAnalyser();this.__analyser.fftSize=2048;window.__contexts.push(this);window.__audit.push({type:'context',at:Date.now()});}
 createGain(){const n=super.createGain();this.__gains.push(n);return n}
 createDynamicsCompressor(){const n=super.createDynamicsCompressor();n.connect(this.__analyser);return n}
 async decodeAudioData(b){const path=paths.get(b);const v=await super.decodeAudioData(b);if(path)bufs.set(v,path);return v}
 createBufferSource(){const n=super.createBufferSource(),st=n.start.bind(n),stop=n.stop.bind(n),id=window.__audit.length;n.start=(...a)=>{window.__audit.push({type:'start',id,path:bufs.get(n.buffer),loop:n.loop,at:Date.now(),audioAt:this.currentTime,duration:n.buffer.duration});n.addEventListener('ended',()=>window.__audit.push({type:'end',id,at:Date.now(),audioAt:this.currentTime}),{once:true});return st(...a)};n.stop=(...a)=>{window.__audit.push({type:'stop',id,at:Date.now(),audioAt:this.currentTime,scheduledAudioAt:a[0]??this.currentTime});return stop(...a)};return n}
 };
 const OA=window.Audio;window.Audio=function(...args){const el=new OA(...args);window.__lastVoice=el;el.addEventListener('playing',()=>window.__audit.push({type:'playing',at:Date.now(),cue:v?.narrator?.cue?.id}));el.addEventListener('ended',()=>window.__audit.push({type:'voice-ended',at:Date.now()}));return el};window.Audio.prototype=OA.prototype;
 for(let type of ['pagehide','pageshow'])window.addEventListener(type,e=>window.__life.push([type,e.persisted,Date.now()]));
 window.__levels=()=>{const c=window.__contexts.at(-1),samples=new Float32Array(2048);c?.__analyser?.getFloatTimeDomainData(samples);return {context:c?.state,master:c?.__gains[0]?.gain.value,music:c?.__gains[1]?.gain.value,ambience:c?.__gains[2]?.gain.value,sfx:c?.__gains[3]?.gain.value,voice:c?.__gains[4]?.gain.value,rms:Math.sqrt(samples.reduce((a,x)=>a+x*x,0)/samples.length),peak:Math.max(...samples.map(Math.abs)),playing:!!window.__lastVoice&&!window.__lastVoice.paused&&!window.__lastVoice.ended};};
})();"""
try:
 for i in range(100):
  try:
   urllib.request.urlopen(URL+'/tv',timeout=.4);break
  except:time.sleep(.1)
 with sync_playwright() as pw:
  br=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME') or None,args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'],ignore_default_args=['--disable-back-forward-cache'])
  ctx=br.new_context(viewport={'width':1280,'height':720});tv=ctx.new_page();tv.add_init_script(INIT);err=[];tv.on('pageerror',lambda e:err.append(str(e)));tv.goto(URL+'/tv');wait(tv,"()=>typeof v!=='undefined'&&v?.phase==='lobby'");wait(tv,"()=>window.__audit.some(e=>e.type==='start'&&e.loop)");tv.wait_for_timeout(800)
  lobby=tv.evaluate('()=>__levels()');assert lobby['context']=='running' and abs(lobby['music']-.4438910562)<.005 and lobby['rms']>0;print('LOBBY',lobby,flush=True)
  c=br.new_context();H={'X-Screen':'mobile','Origin':URL}
  def get():return c.request.get(URL+'/api',headers=H).json()
  def send(t,**kw):
   q=c.request.post(URL+'/api',headers=H,data={'type':t,'phaseId':get()['phaseId'],**kw});assert q.status==200,(t,q.status,q.text());return q.json()
  send('join',avatar=1,value='Север');send('audio-settings',value={'muted':True});wait(tv,"()=>v?.audioSettings?.muted");tv.wait_for_timeout(300);muted=tv.evaluate('()=>__levels()');assert muted['master']==0 and muted['rms']<.0001;print('MUTED',muted,flush=True)
  send('audio-settings',value={'muted':False});wait(tv,"()=>!v?.audioSettings?.muted");tv.wait_for_timeout(300);unmuted=tv.evaluate('()=>__levels()');assert unmuted['master']>.9 and unmuted['rms']>0;print('UNMUTED',unmuted,flush=True)
  tv.goto(URL+'/');tv.go_back();wait(tv,"()=>typeof v!=='undefined'&&v?.phase==='lobby'");wait(tv,"()=>window.__audit.some(e=>e.type==='start'&&e.loop)")
  native=tv.evaluate("()=>__life");print('Native back lifecycle:',native,flush=True)
  oldContexts=tv.evaluate("()=>__contexts.length")
  tv.evaluate("()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))");tv.wait_for_timeout(200)
  assert tv.evaluate("()=>__contexts.at(-1).state==='closed'")
  tv.evaluate("()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
  wait(tv,"n=>__contexts.length>n&&__contexts.at(-1).state==='running'",oldContexts)
  wait(tv,"n=>__audit.filter(e=>e.type==='start'&&e.loop).length>=2",None)
  print('Simulated persisted restore: prior context closed, new context running with real music',flush=True)
  send('settings',value={'rulesGuide':False,'specialMode':'abilities'});actors=[c]
  for i in range(2,6):
   a=br.new_context();d=a.request.get(URL+'/api',headers=H).json();res=a.request.post(URL+'/api',headers=H,data={'type':'join','phaseId':d['phaseId'],'avatar':i,'value':f'Тест {i}'});assert res.status==200;actors.append(a)
  for a in actors:
   d=a.request.get(URL+'/api',headers=H).json();assert a.request.post(URL+'/api',headers=H,data={'type':'ready','phaseId':d['phaseId'],'value':True}).status==200
  send('start',scenarioId='03');wait(tv,"()=>window.__lastVoice&&!__lastVoice.paused&&!__lastVoice.ended");tv.wait_for_timeout(250);voiced=tv.evaluate('()=>__levels()');assert min(abs(voiced['music']-.1052631579),abs(voiced['music']-.1102240577))<.005 and abs(voiced['sfx']-.156)<.005 and voiced['voice']>.94;print('VOICE',voiced,flush=True);print('EVENTS',tv.evaluate('()=>__audit'),flush=True)
  # Progress through real public engine; explicitly skip other narrated phases.
  def public():return ctx.request.get(URL+'/api',headers={'X-Screen':'tv'}).json()
  def action(a,t,**kw):
   d=a.request.get(URL+'/api',headers=H).json();res=a.request.post(URL+'/api',headers=H,data={'type':t,'phaseId':d['phaseId'],**kw});assert res.status==200,(t,res.status,res.text());return res.json()
  for i in range(10):
   d=public()
   if d['phase']=='reveal':break
   send('advance',skipNarration=True)
  mapping={a.request.get(URL+'/api',headers=H).json()['mine']:a for a in actors}
  for i in range(30):
   d=public()
   if d['phase']=='discussion':break
   assert d['phase']=='reveal',d['phase'];a=mapping[d['activeId']];private=a.request.get(URL+'/api',headers=H).json()
   if d['speakerStage']=='choose':
    card=next(x for x in private['me']['cards'] if x['categoryId']=='profession' and not x['revealed'])
    action(a,'reveal',cardId=card['id'])
   elif d['speakerStage']=='announcing':action(a,'begin-speech',skipNarration=True)
   else:action(a,'done')
  assert public()['phase']=='discussion'
  wait(tv,"()=>v?.phase==='discussion'&&window.__lastVoice&&!__lastVoice.paused&&!__lastVoice.ended",ms=20000)
  tv.evaluate("""()=>{window.__visual=[];window.__samples=[];let old=null;setInterval(()=>{let d=__levels();if(d.context==='running')__samples.push({...d,at:Date.now()})},30);setInterval(()=>{let id=document.querySelector('[data-ability-id]')?.dataset?.abilityId||null;if(id&&id!==old){window.__visual.push({id,at:Date.now()});old=id}},30)}""")
  before=public();requests=[];ops=set()
  for a in actors:
   h=a.request.get(URL+'/api',headers=H).json();legals=[x for x in h['me']['abilities'] if x['canUse'] and x['options']]
   if not legals:continue
   ability=next((x for x in legals if x['op'] not in ops),legals[0]) if 'op' in legals[0] else legals[0]
   ops.add(ability.get('op',ability['id']));o=ability['options'][0]
   cookie='; '.join(c['name']+'='+c['value'] for c in a.storage_state()['cookies']);requests.append((cookie,{'type':'ability','phaseId':before['phaseId'],'abilityId':ability['id'],'confirm':True,**{k:o[k] for k in ['targetId','categoryId'] if k in o}}))
  import concurrent.futures
  def post(item):
   cookie,q=item;request=urllib.request.Request(URL+'/api',data=json.dumps(q).encode(),headers={**H,'Cookie':cookie,'Content-Type':'application/json'},method='POST')
   try:
    with urllib.request.urlopen(request,timeout=10) as result:return result.status
   except urllib.error.HTTPError as e:return e.code
  assert requests,'No available special cards in initial discussion'
  cookie,q=requests[0];bad={**q,'targetId':'not-a-real-player'};assert post((cookie,bad))==400;assert public()['abilityEvents']==before['abilityEvents']
  with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:statuses=list(pool.map(post,requests))
  print('ABILITY STATUSES',statuses, 'EVENTS',[(e['id'],e['kind'],e.get('effectKind')) for e in public()['abilityEvents']],flush=True)
  committed=public()['abilityEvents'];assert committed, 'No committed first-round special card in this deal';wait(tv,'n=>__visual.length>=n',len(committed),ms=20000);tv.wait_for_timeout(2500)
  print('VISIBLE',tv.evaluate('()=>__visual'),flush=True)
  print('AUDIO_EVENTS',tv.evaluate('()=>__audit'),flush=True)
  visual=tv.evaluate('()=>__visual');events=tv.evaluate('()=>__audit');samples=tv.evaluate('()=>__samples')
  mapping={'reveal':'ability-reveal','discover':'ability-reveal','peek':'ability-private','reserve':'ability-private','reroll':'ability-change','swap':'ability-change','voteBoost':'ability-vote','voteShield':'ability-vote','voteDeflect':'ability-vote','voteCancelBoost':'ability-vote','voteBanBoost':'ability-vote'}
  sfx=[e for e in events if e['type']=='start' and '/sfx-ability-' in str(e.get('path'))]
  assert len(sfx)==len(committed),(len(sfx),len(committed),events)
  variants=json.loads((ROOT/'bunker-party/audio-source/foley-variants.json').read_text())['sfxVariants'];variants.update(json.loads((ROOT/'bunker-party/audio-source/hybrid-D-manifest.json').read_text())['sfxVariants'])
  for played,event in zip(sfx,committed):
   logical=mapping[event['effectKind']];assert played['path'].split('/')[-1] in variants[logical]+['sfx-'+logical+'.ogg']
  for e,seen in zip(sfx,visual):assert -50<=e['at']-seen['at']<=700,(e,seen)
  for a in sfx:
   ended=next(e for e in events if e['type']=='end' and e['id']==a['id']);
   # 'ended' after a forced source.stop is not a natural finish. The actual
   # Web Audio clock must cover the decoded asset duration, allowing one
   # short scheduling tolerance. This discussion test intentionally stays in phase.
   elapsed=ended['audioAt']-a['audioAt'];assert elapsed>=a['duration']-.075,(a,ended,elapsed)
   premature=[e for e in events if e['type']=='stop' and e['id']==a['id'] and e['scheduledAudioAt']<a['audioAt']+a['duration']-.075];assert not premature,(a,premature)
  for a,b in zip(sfx,sfx[1:]):
   ended=next(e for e in events if e['type']=='end' and e['id']==a['id']);assert ended['at']<=b['at']+35,(ended,b)
  peak=max(x['peak'] for x in samples);assert peak<=1.0001,peak
  print('Committed=%d visible=%d matching SFX=%d samples=%d peak=%.4f timing=%s'%(len(committed),len(visual),len(sfx),len(samples),peak,[e['at']-v['at'] for e,v in zip(sfx,visual)]),flush=True)
  print('AFTER ABILITIES',tv.evaluate('()=>__levels()'),flush=True)
  assert not err,err
  print('ERRORS',err,flush=True)
  br.close()
finally:
 try:p.communicate(input=b'x',timeout=5)
 except:p.terminate()
