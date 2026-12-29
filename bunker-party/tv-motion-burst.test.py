"""Real TV/burst timing and DOM test, no synthetic frames; optional CDP recording."""
import asyncio, json, os, subprocess, time, urllib.request, pathlib, hashlib, sys
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
PORT=int(os.environ.get('QA_PORT','8844'));URL=f'http://127.0.0.1:{PORT}'
OUT=pathlib.Path(os.environ.get('OUT','qa/tv-motion-burst')).resolve();OUT.mkdir(parents=True,exist_ok=True)
H={'X-Screen':'mobile','Origin':URL};HT={'X-Screen':'tv'}
OBSERVE=r'''(()=>{const qa=window.__tvMotion={animations:[],overlaps:[],samples:[],long:[],frames:[],phaseChanges:[],serial:0};const unique=new WeakMap();const id=e=>e?(unique.get(e)||(()=>{let x=++qa.serial;unique.set(e,x);return x})()):0;let a=Element.prototype.animate;Element.prototype.animate=function(frames,options){let at=performance.now(),existing=this.getAnimations().filter(x=>x.playState==='running'||x.playState==='pending');const props=Object.keys(Array.isArray(frames)?Object.assign({},...frames):frames).filter(x=>['opacity','transform','backgroundColor','boxShadow'].includes(x));for(const e of existing){const old=e.effect?.getKeyframes?.()||[];const common=Object.keys(Object.assign({},...old)).filter(x=>props.includes(x));if(common.length)qa.overlaps.push({at,target:this.className?.toString(),uid:id(this),phase:typeof v==='undefined'?null:v?.phase,beat:typeof v==='undefined'?null:v?.introBeat,common,oldState:e.playState})}qa.animations.push({at,target:this.className?.toString(),uid:id(this),phase:typeof v==='undefined'?null:v?.phase,beat:typeof v==='undefined'?null:v?.introBeat,stage:typeof v==='undefined'?null:v?.speakerStage,options});return a.call(this,frames,options)};try{new PerformanceObserver(l=>l.getEntries().forEach(x=>qa.long.push({at:x.startTime,duration:x.duration}))).observe({type:'longtask',buffered:true})}catch{};let prev=0,last='',lastPhase='';const loop=now=>{if(prev)qa.frames.push(now-prev);prev=now;let shot=document.querySelector('.broadcast-stage,.broadcast-lobby'),card=document.querySelector('.broadcast-card'),ability=document.querySelector('.broadcast-ability'),key=typeof v==='undefined'?'':`${v?.phaseId}:${v?.speakerStage||''}`,sig=[key,id(shot),id(card),ability?.dataset?.abilityId||'',document.querySelector('#connection')?.textContent].join('|');if(sig!==last){qa.samples.push({at:now,wall:Date.now()/1000,key,shot:id(shot),card:id(card),ability:ability?.dataset?.abilityId||'',abilityText:ability?.textContent||'',connection:document.querySelector('#connection')?.textContent||''});last=sig}requestAnimationFrame(loop)};requestAnimationFrame(loop)})();'''
async def main():
 proc=subprocess.Popen(['node','--input-type=module','-e',f'import {{startServer}} from "./bunker-party/runtime.mjs";await startServer({{port:{PORT},root:"{ROOT}/bunker-party/public",voiceConfig:null,narratorSelector:null}});'],cwd=ROOT)
 report={'success':False,'errors':[], 'bursts':[], 'checks':[], 'frames':[]}
 try:
  for _ in range(100):
   try:urllib.request.urlopen(URL+'/tv',timeout=.25);break
   except OSError:await asyncio.sleep(.15)
  async with async_playwright() as pw:
   b=await pw.chromium.launch(executable_path=os.environ.get('QA_CHROME') or None,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
   tvctx=await b.new_context(viewport={'width':1280,'height':720});tv=await tvctx.new_page();await tv.add_init_script(OBSERVE)
   redctx=await b.new_context(viewport={'width':1280,'height':720},reduced_motion='reduce');red=await redctx.new_page();await red.add_init_script(OBSERVE)
   for p in (tv,red):p.on('pageerror',lambda e:report['errors'].append(str(e)));await p.goto(URL+'/tv');await p.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='lobby'")
   contexts=[await b.new_context(viewport={'width':320+i%2*70,'height':568+i%2*276}) for i in range(5)]
   async def get(i):return await (await contexts[i].request.get(URL+'/api',headers=H)).json()
   async def public():return await (await tvctx.request.get(URL+'/api',headers=HT)).json()
   async def act(i,k,strict=True,**kw):
    g=await get(i);r=await contexts[i].request.post(URL+'/api',headers=H,data={'type':k,'phaseId':g['phaseId'],**({'skipNarration':True} if k in ('advance','rule-next') else {}),**kw});x=await r.json();
    if strict:assert r.ok and not x.get('error'),(i,k,r.status,x)
    return {'status':r.status,'data':x}
   for i in range(5):await act(i,'join',avatar=i+1,value=['Вера','Аркадий','Лидия','Михаил','Никита'][i])
   phones=[]
   for c in contexts:
    p=await c.new_page();p.on('pageerror',lambda e:report['errors'].append(str(e)));await p.goto(URL+'/');await p.wait_for_function("()=>typeof v!=='undefined'&&!!v?.mine");phones.append(p)
   ids=[(await get(i))['mine'] for i in range(5)]
   await act(0,'settings',value={'audience':'adult','rulesGuide':False,'specialMode':'abilities'})
   for i in range(5):await act(i,'ready',value=True)
   await act(0,'start',scenarioId='05');
   async def sync(p,data):
    await p.wait_for_function("x=>typeof v!=='undefined'&&v?.phaseId===x.phaseId&&(v?.stamp===x.stamp||+String(v?.stamp).split('-').at(-1)>=+String(x.stamp).split('-').at(-1))",arg={k:data[k] for k in ('phaseId','stamp')},timeout=9000)
   async def wait(data,ms=800):
    await sync(tv,data);await sync(red,data);await tv.wait_for_timeout(ms)
    assert await red.evaluate('()=>window.__tvMotion.animations.length===0&&document.getAnimations().length===0'),'reduced-motion leak'
    assert await tv.evaluate('()=>document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+2'),'TV overflow'
   for _ in range(3):d=await public();await wait(d,1000);await act(0,'advance')
   d=await public();await wait(d,1000);await act(0,'advance')
   d=await public();assert d['phase']=='reveal';await wait(d,700)
   cdp=await tvctx.new_cdp_session(tv);fdir=OUT/'frames';fdir.mkdir(exist_ok=True)
   import base64
   async def frame(e):
    path=fdir/f'{len(report["frames"]):06d}.jpg';ts=e['metadata'].get('timestamp',time.time());raw=base64.b64decode(e['data']);path.write_bytes(raw);report['frames'].append({'time':ts,'file':str(path),'sha256':hashlib.sha256(raw).hexdigest()});await cdp.send('Page.screencastFrameAck',{'sessionId':e['sessionId']})
   cdp.on('Page.screencastFrame',frame)
   if os.environ.get('QA_VIDEO','0')!='0':await cdp.send('Page.startScreencast',{'format':'jpeg','quality':76,'maxWidth':960,'maxHeight':540,'everyNthFrame':1})
   recording_start=time.time();report['recording_start']=recording_start
   i=ids.index(d['activeId']);card=next(c for c in (await get(i))['me']['cards'] if c['categoryId']=='profession' and not c['revealed'])
   await act(i,'reveal',cardId=card['id']);d=await public();await wait(d,900)
   await tv.evaluate("()=>{window.__sameCard=document.querySelector('.broadcast-card');window.__sameStage=document.querySelector('.broadcast-stage');window.__beforeAnim=window.__tvMotion.animations.length}")
   if (await get(i))['speakerStage']=='announcing':await act(i,'begin-speech')
   d=await public();await wait(d,120)
   await asyncio.gather(*(act(j,'react',value='👏') for j in range(5) if j!=i));d=await public();await wait(d,600)
   same=await tv.evaluate("()=>window.__sameCard===document.querySelector('.broadcast-card')&&window.__sameStage===document.querySelector('.broadcast-stage')&&window.__tvMotion.animations.slice(window.__beforeAnim).every(x=>!String(x.target).includes('broadcast-card')&&!String(x.target).includes('broadcast-stage'))")
   assert same,'same-shot card/stage replaced or replayed on reaction'
   report['checks'].append('same-shot reveal → speech + simultaneous reactions preserves DOM/animation')
   # Send one valid card per client at the same instant. Any engine conflict is
   # recorded as a conflict, not counted as an accepted event.
   commands=[]
   for j in range(5):
    h=await get(j);a=next((x for x in h['me']['abilities'] if x['canUse'] and x['options']),None)
    if a:
     # Prefer powers safe to actually apply now when card metadata exposes it.
     o=a['options'][0];commands.append((j,{'abilityId':a['id'],'confirm':True,**{k:o[k] for k in ('targetId','categoryId') if k in o and o[k] is not None}}))
   old=d.get('abilityEvents',[]);t0=time.time();results=await asyncio.gather(*(act(j,'ability',False,**kw) for j,kw in commands));d=await public();new=d.get('abilityEvents',[])[len(old):];report['bursts'].append({'phase':d['phase'],'requested':len(commands),'statuses':[x['status'] for x in results],'errors':[x['data'].get('error') for x in results if x['status']!=200],'events':[x['id'] for x in new],'elapsedMs':round((time.time()-t0)*1000)})
   # The game runs immediately; the sequential TV cue rail gets ~820 ms each.
   await wait(d,max(1500,len(new)*820+700));seen=await tv.evaluate('()=>window.__tvMotion.samples');wanted=[x['id'] for x in new];visual=[]
   for x in seen:
    if x['ability'] and x['ability'] in wanted and (not visual or visual[-1]!=x['ability']):visual.append(x['ability'])
   assert visual==wanted,('ability queue order/missing',wanted,visual)
   report['bursts'][-1]['visualOrder']=visual
   report['checks'].append('visual queue follows accepted concurrent journal order without duplicates')
   # Finish first round at a real paced interval. Some ability cards may reveal
   # a profession before its owner's turn; handle actual refreshed legal cards.
   for _ in range(20):
    d=await public()
    if d['phase']!='reveal':break
    k=ids.index(d['activeId']);a=await get(k)
    if d['speakerStage']=='choose':
     legal=[c for c in a['me']['cards'] if c['categoryId']=='profession' and not c['revealed']]
     if legal:await act(k,'reveal',cardId=legal[0]['id'])
     else:await act(0,'advance',confirm=True)
     await wait(await public(),650)
    elif d['speakerStage']=='announcing':await act(k,'begin-speech');await wait(await public(),400)
    else:await act(k,'done');await wait(await public(),450)
   d=await public();assert d['phase']=='discussion';await wait(d,1200)
   # More concurrent special cards in the discussion if the first burst merely
   # queued powers. Exact journal delta, then visual order and same tile identity.
   await tv.evaluate("()=>{window.__stageBefore=document.querySelector('.broadcast-stage');window.__firstTile=document.querySelector('.broadcast-player')}")
   before=await public();cmd=[]
   for j in range(5):
    a=next((a for a in (await get(j))['me']['abilities'] if a['canUse'] and a['options']),None)
    if a:
     o=a['options'][0];cmd.append((j,{'abilityId':a['id'],'confirm':True,**{k:o[k] for k in ('targetId','categoryId') if o.get(k) is not None}}))
   res=await asyncio.gather(*(act(j,'ability',False,**kw) for j,kw in cmd));after=await public();delta=after['abilityEvents'][len(before['abilityEvents']):];await wait(after,max(1500,len(delta)*820+700));samples=await tv.evaluate('()=>window.__tvMotion.samples');wanted=[x['id'] for x in delta];seen=[]
   for x in samples:
    if x['ability'] in wanted and (not seen or seen[-1]!=x['ability']):seen.append(x['ability'])
   assert seen==wanted,('discussion queue',wanted,seen)
   assert await tv.evaluate("()=>window.__stageBefore===document.querySelector('.broadcast-stage')&&window.__firstTile===document.querySelector('.broadcast-player')"),'ability burst replaced same discussion shot'
   report['bursts'].append({'phase':'discussion','requested':len(cmd),'statuses':[x['status'] for x in res],'errors':[x['data'].get('error') for x in res if x['status']!=200],'events':wanted,'visualOrder':seen})
   if os.environ.get('QA_VIDEO','0')!='0':await cdp.send('Page.stopScreencast')
   report['recording_end']=time.time()
   # TV connection loss at a public stage: no invented advancing phase. After
   # restored network, same match catches up and previously visible facts remain.
   before=await public();await tvctx.set_offline(True);await tv.wait_for_function("()=>!!document.querySelector('#connection')?.textContent",timeout=12000);await tv.wait_for_timeout(600);await tvctx.set_offline(False);await sync(tv,await public());await tv.wait_for_function("()=>!document.querySelector('#connection')?.textContent",timeout=12000)
   assert await tv.evaluate("()=>window.__stageBefore===document.querySelector('.broadcast-stage')"),'TV reconnect replaced same shot'
   report['checks'].append('TV disconnect/reconnect same shot recovers without DOM replacement')
   # Reach vote in an actual game with 5 independent controllers, respecting
   # all current alive/ready and server ability constraints without forcing state.
   for _ in range(130):
    d=await public();ph=d['phase']
    if ph in ('vote','runoff'):break
    if ph=='discussion':
     for j in range(5):
      if (await get(j))['me']['canReady']:await act(j,'ready',value=True)
     if (await public())['phase']=='discussion':await act(0,'advance',confirm=True)
    elif ph in ('round','intro','elimination'):await act(0,'advance',confirm=True)
    elif ph=='reveal':
     j=ids.index(d['activeId']);h=await get(j)
     if d['speakerStage']=='choose':
      legal=[c for c in h['me']['cards'] if not c['revealed'] and (d['round']!=1 or c['categoryId']=='profession')];
      if legal:await act(j,'reveal',cardId=legal[0]['id'])
      else:await act(0,'advance',confirm=True)
     elif d['speakerStage']=='announcing':await act(j,'begin-speech')
     else:await act(j,'done')
    else:raise RuntimeError(('unexpected',ph,d.get('round')))
   d=await public();assert d['phase'] in ('vote','runoff');await wait(d,700);await act(0,'pause');paused=await public();assert paused['paused'] and paused['deadline'] is None;await wait(paused,700)
   before_reload=await tv.evaluate('()=>window.__tvMotion');report['beforeReload']=before_reload
   await tv.reload();await sync(tv,paused);await tv.wait_for_timeout(650);assert await tv.evaluate('()=>v.paused===true&&v.deadline===null'),'paused TV reload lost phase'
   await act(0,'resume');await wait(await public(),800);report['checks'].append('pause / actual TV reload / resume preserves authoritative vote state')
   # Complete match with legal actions. No fixed synthetic vote outcomes.
   for _ in range(280):
    d=await public();ph=d['phase']
    if ph=='final':await wait(d,1100);break
    if ph=='discussion':
     for j in range(5):
      if (await get(j))['me']['canReady']:await act(j,'ready',value=True)
     if (await public())['phase']=='discussion':await act(0,'advance',confirm=True)
    elif ph in ('round','intro','elimination','defense'):await act(0,'advance',confirm=True)
    elif ph=='reveal':
     j=ids.index(d['activeId']);h=await get(j)
     if d['speakerStage']=='choose':
      legal=[c for c in h['me']['cards'] if not c['revealed'] and (d['round']!=1 or c['categoryId']=='profession')]
      if legal:await act(j,'reveal',cardId=legal[0]['id'])
      else:await act(0,'advance',confirm=True)
     elif d['speakerStage']=='announcing':await act(j,'begin-speech')
     else:await act(j,'done')
    elif ph in ('vote','runoff'):
     for j in range(5):
      h=await get(j)
      if h['phase'] not in ('vote','runoff'):break
      if h['me']['canVote']:
       target=next((x for x in h['candidates'] if x!=ids[j]),None)
       if target:await act(j,'vote',targetId=target)
    elif ph=='threat':
     for j in range(5):
      if (await get(j))['me']['canAdvise']:await act(j,'advice',value='Сохранить воду и проверить вентиляцию')
    else:raise RuntimeError(('unexpected final path',ph))
   d=await public();assert d['phase']=='final' and len(d['survivors'])==2 and len(d['results'])==3;report['checks'].append('complete 5-round game, two survivors')
   report['afterReload']=await tv.evaluate('()=>window.__tvMotion');report['reduced']=await red.evaluate('()=>window.__tvMotion');
   assert not report['beforeReload']['overlaps'] and not report['afterReload']['overlaps'], 'simultaneous same-element transform/opacity animations';report['success']=not report['errors']
   await b.close()
 finally:
  proc.terminate();proc.wait();(OUT/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print(json.dumps({k:v for k,v in report.items() if k not in ('frames','beforeReload','afterReload','reduced')},ensure_ascii=False),flush=True)
asyncio.run(main())
