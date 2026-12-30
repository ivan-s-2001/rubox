"""Actual local game: same authoritative public states observed by exact TV and candidate TV.
No simulated game-state or fabricated video. Narration disabled for visual-only comparisons.
Use capture=0 for geometry/DOM regression, or capture=1 for timestamped CDP screencasts.
"""
import asyncio, json, os, subprocess, time, urllib.request, pathlib, hashlib, sys, base64, statistics
from playwright.async_api import async_playwright
W=pathlib.Path(__file__).resolve().parent
ROOT=pathlib.Path(os.environ.get('ROOT',str(W.parent))).resolve();PORT=int(os.environ.get('QA_PORT','8931'));URL=f'http://127.0.0.1:{PORT}'
OUT=pathlib.Path(os.environ.get('OUT',str(W.parent/"qa/director"))).resolve();OUT.mkdir(parents=True,exist_ok=True)
N=int(os.environ.get('N','5'));MODE=os.environ.get('MODE','integrated');CAP=os.environ.get('CAPTURE','0')=='1';WIDE=os.environ.get('WIDE','0')=='1';MOTION=os.environ.get('MOTION','normal')
H={'X-Screen':'mobile','Origin':URL};HT={'X-Screen':'tv'}
OBS=r'''(()=>{const q=window.__director={origin:performance.timeOrigin/1000,samples:[],shots:[],anims:[],overlaps:[],long:[],frames:[]};let last='',started=0,prev=0,tickAt=0;const ids=new WeakMap();let serial=0;const id=e=>!e?null:(ids.get(e)||(()=>{let n=++serial;ids.set(e,n);return n})());let animate=Element.prototype.animate;Element.prototype.animate=function(frames,o){let props=Object.keys(Object.assign({},...frames)).filter(x=>['opacity','transform','backgroundColor','boxShadow'].includes(x));for(const active of this.getAnimations().filter(x=>['running','pending'].includes(x.playState))){let other=Object.keys(Object.assign({},...active.effect.getKeyframes()));let common=props.filter(p=>other.includes(p));if(common.length)q.overlaps.push({at:performance.now(),node:this.className?.toString(),id:id(this),common,shot:last});}q.anims.push({at:performance.now(),node:this.className?.toString(),id:id(this),o,shot:typeof v==='undefined'?null:tvShotKey()});return animate.call(this,frames,o)};try{new PerformanceObserver(l=>l.getEntries().forEach(x=>q.long.push({at:x.startTime,duration:x.duration}))).observe({type:'longtask',buffered:true})}catch{};const op=e=>{if(!e)return null;let z=1;for(let p=e;p&&p!==document.body;p=p.parentElement)z*=Number(getComputedStyle(p).opacity);return Math.round(z*1000)/1000};const rect=e=>{if(!e)return null;let r=e.getBoundingClientRect();return [Math.round(r.left*10)/10,Math.round(r.top*10)/10,Math.round(r.right*10)/10,Math.round(r.bottom*10)/10]};function beat(now){if(prev)q.frames.push(now-prev);prev=now;if(typeof v!=='undefined'&&v?.tv&&document.querySelector('.broadcast-stage,.broadcast-lobby')){let key=tvShotKey(),s=document.querySelector('.broadcast-stage,.broadcast-lobby'),speaker=document.querySelector('.broadcast-speaker'),card=document.querySelector('.broadcast-card'),queue=document.querySelector('.broadcast-order'),head=document.querySelector('.broadcast-head'),footer=document.querySelector('.broadcast-footer');if(key!==last){last=key;started=now;tickAt=0;q.shots.push({key,at:now,phase:v.phase,beat:v.introBeat,round:v.round,stage:v.speakerStage,active:v.activeId,stageId:id(s),speakerId:id(speaker),cardId:id(card),queueId:id(queue),headId:id(head),footerId:id(footer)});}if(now-started<1050&&now-tickAt>=32){tickAt=now;let sels={stage:'.broadcast-stage,.broadcast-lobby',speaker:'.broadcast-speaker',portrait:'.broadcast-hero-face',name:'.broadcast-speaker .broadcast-title',card:'.broadcast-card',art:'.broadcast-card .broadcast-art',queue:'.broadcast-order',logo:'.broadcast-wordmark',desc:'.broadcast-catastrophe p',shelter:'.broadcast-shelter > div:first-child',metric:'.broadcast-metrics article',poll:'.broadcast-poll',victim:'.broadcast-expelled .broadcast-title',stamp:'.broadcast-verdictstamp',survivor:'.broadcast-survivors .broadcast-player',camp:'.broadcast-camp'};let opacity={};for(const [k,q] of Object.entries(sels))opacity[k]=op(document.querySelector(q));q.samples.push({key,t:Math.round(now-started),opacity,stage:rect(s),footer:rect(footer),queue:rect(queue),card:rect(card),scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight]});}}requestAnimationFrame(beat)}requestAnimationFrame(beat)})()'''
class Recorder:
 def __init__(self,name,ctx,page):self.name=name;self.ctx=ctx;self.page=page;self.active=None;self.frames={};self.cdp=None
 async def setup(self):
  self.cdp=await self.ctx.new_cdp_session(self.page)
  async def frame(e):
   # Ack before disk write to minimize backpressure. Every saved frame is a real CDP image.
   try:await self.cdp.send('Page.screencastFrameAck',{'sessionId':e['sessionId']})
   except Exception:return
   if self.active is None:return
   seg=self.active;items=self.frames.setdefault(seg,[]);d=OUT/'frames'/self.name/seg;d.mkdir(parents=True,exist_ok=True);p=d/f'{len(items):06d}.jpg';raw=base64.b64decode(e['data']);p.write_bytes(raw);items.append({'file':str(p),'time':e['metadata'].get('timestamp',time.time()),'sha256':hashlib.sha256(raw).hexdigest()})
  self.cdp.on('Page.screencastFrame',frame)
 async def start(self,label):
  if not CAP:return
  self.active=label;self.frames[label]=[];await self.cdp.send('Page.startScreencast',{'format':'jpeg','quality':86,'maxWidth':960,'maxHeight':540,'everyNthFrame':1})
 async def stop(self):
  if not CAP:return
  await self.cdp.send('Page.stopScreencast');self.active=None
async def main():
 proc=subprocess.Popen(['node','--input-type=module','-e',f'import {{startServer}} from "./bunker-party/runtime.mjs";await startServer({{port:{PORT},root:"{ROOT}/bunker-party/public",ip:"127.0.0.1",voiceConfig:null,narratorSelector:null}});process.stdin.resume();'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT,stdin=subprocess.PIPE)
 report={'mode':MODE,'n':N,'motion':MOTION,'errors':[],'actions':[],'states':{},'segments':{},'checks':[],'success':False}
 try:
  for _ in range(100):
   try:urllib.request.urlopen(URL+'/tv',timeout=.25);break
   except OSError:await asyncio.sleep(.15)
  async with async_playwright() as pw:
   b=await pw.chromium.launch(executable_path=os.environ.get('QA_CHROME') or None,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']);tvs=[];recs=[];contexts=[]
   variants=['baseline'] if MODE=='baseline' else ['baseline','candidate'] if MODE=='compare' else ['candidate']
   if os.environ.get('REDUCED','1')=='1':variants+=['reduced']
   width=int(os.environ.get('WIDTH','1280'));height=int(os.environ.get('HEIGHT','720'))
   for name in variants:
    c=await b.new_context(viewport={'width':width,'height':height},reduced_motion='reduce' if name=='reduced' else 'no-preference',locale='ru-RU');p=await c.new_page();p.on('pageerror',lambda e:report['errors'].append(str(e)))
    if name in ('candidate','reduced') and MODE=='compare':
     candidate=(W/'candidate-ui.js').read_text();await c.route('**/ui.js',lambda r:r.fulfill(status=200,content_type='application/javascript',body=candidate));style=(W/'candidate-style.css').read_text();await c.route('**/style.css',lambda r:r.fulfill(status=200,content_type='text/css',body=style))
    await p.add_init_script(OBS);await p.goto(URL+'/tv');await p.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='lobby'");contexts.append(c);tvs.append((name,p));r=Recorder(name,c,p);recs.append(r)
    if CAP and name!='reduced':await r.setup()
   clients=[await pw.request.new_context(extra_http_headers=H) for _ in range(N)];player_names=['Вера','Аркадий','Лидия','Михаил','Никита','Светлана','Даниил','Мария','Илья','Ксения','Павел','Татьяна','Ольга','Виктор','Анна','Алексей'];names=['Ш'*16+f' {i+1:02d}' if WIDE else player_names[i] for i in range(N)]
   async def get(i):return await (await clients[i].get(URL+'/api')).json()
   async def public():return await (await contexts[0].request.get(URL+'/api',headers=HT)).json()
   async def act(i,k,**kw):
    g=await get(i);t=time.time();r=await clients[i].post(URL+'/api',data={'type':k,'phaseId':g['phaseId'],**kw});x=await r.json();assert r.ok and not x.get('error'),(i,k,r.status,x.get('error'));report['actions'].append({'action':k,'at':t,'end':time.time(),'phase':x.get('phase'),'round':x.get('round'),'speakerStage':x.get('speakerStage')});return x
   async def sync(state,delay=0):
    async def one(p):await p.wait_for_function("s=>v?.phaseId===s.phaseId&&(v?.stamp===s.stamp||+String(v?.stamp).split('-').at(-1)>=+String(s.stamp).split('-').at(-1))",arg={k:state[k] for k in ('phaseId','stamp')},timeout=12000)
    await asyncio.gather(*(one(p) for _,p in tvs));
    if delay:await asyncio.sleep(delay)
   async def capture(label,save=True):
    d=await public();await sync(d,.75 if CAP else .70);report['states'][label]=d
    for name,p in tvs:
     q=await p.evaluate('''()=>{let stage=document.querySelector('.broadcast-stage,.broadcast-lobby'),footer=document.querySelector('footer'),bottom=Math.min(stage?.getBoundingClientRect().bottom??Infinity,footer?.getBoundingClientRect().height>0?footer.getBoundingClientRect().top:innerHeight);let bad=[];for(let e of document.querySelectorAll('.broadcast-stage article,.broadcast-card,.broadcast-order,.broadcast-open,.broadcast-more,.broadcast-card .broadcast-title,.broadcast-order b,.broadcast-goal,.broadcast-bar strong,.broadcast-camp li')){let r=e.getBoundingClientRect();if(r.width&&r.height&&(r.bottom>bottom+2||r.left<0||r.right>innerWidth+2))bad.push([e.className,e.textContent.slice(0,40),Math.round(r.bottom-bottom)])}return {w:innerWidth,h:innerHeight,bad,scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],timer:document.querySelector('#timer')?.textContent?.trim()||'',animations:document.getAnimations().length}}''');assert not q['bad'] and q['scroll'][0]<=width+1 and q['scroll'][1]<=height+2,(name,label,q);assert not q['timer'] or d['phase'] in ['vote','runoff'],(label,q['timer'])
     if name=='reduced':assert q['animations']==0,(label,q)
     if label=='final':
      final=await p.evaluate('''()=>({survivors:[...document.querySelectorAll('.broadcast-survivors .broadcast-grid .broadcast-player-info strong')].map(e=>e.textContent),camp:[...document.querySelectorAll('.broadcast-camp li')].map(e=>e.textContent),goals:document.querySelectorAll('.broadcast-goal').length,note:document.querySelector('.broadcast-goals > p')?.textContent||null})''');expected=[x['name'] for x in d['players'] if x['alive']];outdoor=[x['name'] for x in d['players'] if not x['alive']];assert sorted(final['survivors'])==sorted(expected) and sorted(final['camp'])==sorted(outdoor) and final['goals']==len(d['goalResults']),(name,final,expected,outdoor);report['checks'].append({'finalView':name,'inside':len(expected),'outside':len(outdoor),'goals':final['goals'],'allNames':True})
     if save and os.environ.get('SHOTS','0')=='1':await p.screenshot(path=str(OUT/f'{label}-{name}.jpg'),type='jpeg',quality=90)
    print('SHOT',N,label,d['phase'],d.get('round'),flush=True)
   async def start_rec(label):
    report['segments'][label]={'start':time.time()};await asyncio.gather(*(r.start(label) for r in recs if r.name!='reduced'));await asyncio.sleep(.35)
   async def end_rec(label):
    await asyncio.gather(*(r.stop() for r in recs if r.name!='reduced'));report['segments'][label]['end']=time.time()
   for i in range(N):await act(i,'join',avatar=i+1,value=names[i])
   ids=[(await get(i))['mine'] for i in range(N)];await act(0,'narration',value=False);await act(0,'settings',value={'audience':'family','newYear':True,'rulesGuide':False,'specialMode':os.environ.get('SPECIAL_MODE','abilities')});[await act(i,'ready',value=True) for i in range(N)];await sync(await public(),.5)
   await start_rec('intro');await act(0,'start',scenarioId='ny01');await capture('catastrophe');await asyncio.sleep(1.0);await act(0,'advance',skipNarration=True);await capture('shelter');await asyncio.sleep(1.0);await act(0,'advance',skipNarration=True);await capture('briefing');await asyncio.sleep(.4);await end_rec('intro')
   await act(0,'advance',skipNarration=True);await capture('round1');await act(0,'advance',skipNarration=True);await capture('choose1');await start_rec('reveal');
   async def reveal_one(label,check=False):
    d=await public();assert d['phase']=='reveal' and d['speakerStage']=='choose';i=ids.index(d['activeId']);a=await get(i);cards=[x for x in a['me']['cards'] if not x['revealed'] and (d['round']!=1 or x['categoryId']=='profession')];c=max(cards,key=lambda x:len(x['text']));await act(i,'reveal',cardId=c['id']);await sync(await public(),.78);s=await public()
    if s['speakerStage']=='announcing':await act(i,'begin-speech',skipNarration=True);await sync(await public(),.08)
    await capture(label)
    if check:
     for name,p in tvs:await p.evaluate("()=>{window.__sameCard=document.querySelector('.broadcast-card');window.__sameStage=document.querySelector('.broadcast-stage');window.__beforeAnim=window.__director.anims.length}")
     for j in [x for x in range(N) if x!=i][:4]:await act(j,'react',value='👏')
     await sync(await public(),.35)
     for name,p in tvs:assert await p.evaluate("()=>window.__sameCard===document.querySelector('.broadcast-card')&&window.__sameStage===document.querySelector('.broadcast-stage')&&window.__director.anims.slice(window.__beforeAnim).every(x=>!String(x.node).includes('broadcast-card')&&!String(x.node).includes('broadcast-stage'))"),(name,'same-shot replay')
     report['checks'].append('reveal/speech/reactions preserve current card and stage without replay')
    await asyncio.sleep(.3);await act(i,'done');await sync(await public(),.15)
   await reveal_one('open1',True);await capture('choose2');await asyncio.sleep(.15);await reveal_one('open2');await asyncio.sleep(.3);await end_rec('reveal')
   # Real game to first ballot and final. No synthetic results.
   verdict_recorded=False;final_recorded=False;first_discussion=False;second_discussion=False;vote_seen=False
   for step in range(540):
    d=await public();ph=d['phase'];round_=d.get('round',0)
    if ph=='final':
     if final_recorded:await capture('final');await asyncio.sleep(1.1);await end_rec('final')
     else:await capture('final')
     break
    if ph=='round':await act(0,'advance',confirm=True,skipNarration=True)
    elif ph=='reveal':
     i=ids.index(d['activeId']);a=await get(i)
     if d['speakerStage']=='choose':cards=[x for x in a['me']['cards'] if not x['revealed'] and (round_!=1 or x['categoryId']=='profession')];await act(i,'reveal',cardId=max(cards,key=lambda x:len(x['text']))['id']) if cards else await act(0,'advance',confirm=True,skipNarration=True)
     elif d['speakerStage']=='announcing':await act(i,'begin-speech',skipNarration=True)
     else:await act(i,'done')
    elif ph=='discussion':
     if round_==1 and not first_discussion:await capture('discussion1');first_discussion=True
     if round_==2 and not second_discussion:await capture('discussion2');second_discussion=True
     await act(0,'advance',confirm=True,skipNarration=True)
    elif ph in ('vote','runoff'):
     if not verdict_recorded and not vote_seen:await capture('vote');await start_rec('verdict');vote_seen=True;await asyncio.sleep(.5)
     for i in range(N):
      a=await get(i)
      if a['phase'] not in ('vote','runoff'):break
      if a['me']['canVote']:
       target=next((x for x in a['candidates'] if x!=ids[i]),None)
       if target:await act(i,'vote',targetId=target)
     if (await public())['phase'] in ('vote','runoff'):await act(0,'advance',confirm=True,skipNarration=True)
    elif ph=='elimination':
     if not verdict_recorded:await capture('elimination');await asyncio.sleep(1.1);await end_rec('verdict');verdict_recorded=True
     await act(0,'advance',confirm=True,skipNarration=True)
    elif ph=='threat':
     if not final_recorded:await capture('threat');await start_rec('final');final_recorded=True;await asyncio.sleep(.4)
     for i in range(N):
      a=await get(i)
      if a['me']['canAdvise']:await act(i,'advice',value='Сохранить тепло и распределить запасы.')
     if (await public())['phase']=='threat':await act(0,'advance',confirm=True,skipNarration=True)
    elif ph=='defense':await act(0,'advance',confirm=True,skipNarration=True)
    else:raise RuntimeError(('unexpected',ph,round_))
   assert (await public())['phase']=='final';assert not report['errors'],report['errors'];assert verdict_recorded
   report['metrics']={name:await p.evaluate('()=>window.__director') for name,p in tvs};report['frames']={r.name:r.frames for r in recs if r.name!='reduced'}
   for name,p in tvs:
    m=report['metrics'][name]
    if name=='reduced':assert not m['anims']
    if MODE in ('compare','integrated') and name=='candidate':
     assert not m['overlaps'],m['overlaps'][:6]
     openings=[]
     for old,new in zip(m['shots'],m['shots'][1:]):
      if old['phase']==new['phase']=='reveal' and old['active']==new['active'] and old['round']==new['round'] and old['stage']=='choose' and new['stage']!='choose':
       assert all(old[k]==new[k] for k in ('stageId','speakerId','cardId','queueId','headId','footerId')),(old,new);openings.append(new['key'])
     assert len(openings)>=2;report['checks'].append({'sameSpeakerOpenings':len(openings),'retainedStageSpeakerCardQueueHeaderFooter':True})
     # The removed blanket stage fade is not allowed to return to the focused cuts.
     focused={x['key'] for x in m['shots'] if x['phase'] in ('reveal','elimination','final') or x['phase']=='intro' and x['beat'] in ('catastrophe','shelter')}
     samples=[x for x in m['samples'] if x['key'] in focused and x['opacity']['stage'] is not None];assert samples and min(x['opacity']['stage'] for x in samples)>=.995;report['checks'].append({'focusedStageNeverBlanked':True,'samples':len(samples)})
   report['success']=True;print('PASS',MODE,N,'states',len(report['states']),'actions',len(report['actions']),'errors',report['errors'],flush=True)
   await b.close()
 finally:
  (OUT/'report.json').write_text(json.dumps(report,ensure_ascii=False));proc.terminate();proc.wait(timeout=5)
if __name__=='__main__':asyncio.run(main())
