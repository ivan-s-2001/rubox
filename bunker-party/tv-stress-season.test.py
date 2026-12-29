import os,json,time,subprocess,urllib.request,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=str(Path(os.environ.get("ROOT",str(Path(__file__).resolve().parents[1]))).resolve());port=int(os.environ.get('QA_PORT','8843'));url=f'http://127.0.0.1:{port}';out=Path(os.environ.get('OUT','qa/tv-stress')).resolve();out.mkdir(parents=True,exist_ok=True)
H={'X-Screen':'mobile','Origin':url};HT={'X-Screen':'tv'}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME') or None,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for n in tuple(map(int,sys.argv[1:])) or (5,16):
  srv=subprocess.Popen(['node','--input-type=module','-e',f'import {{startServer}} from "./bunker-party/runtime.mjs";await startServer({{port:{port},root:"{root}/bunker-party/public",voiceConfig:null,narratorSelector:null}});'],cwd=root)
  try:
   for _ in range(80):
    try:urllib.request.urlopen(url+'/tv',timeout=.25);break
    except:time.sleep(.15)
   actors=[b.new_context() for _ in range(n)];ctx=b.new_context(viewport={'width':1280,'height':720});tv=ctx.new_page();redctx=b.new_context(viewport={'width':1280,'height':720},reduced_motion='reduce');red=redctx.new_page();errors=[];tv.on('pageerror',lambda e: errors.append(str(e)));red.on('pageerror',lambda e: errors.append(str(e)))
   red.add_init_script("(()=>{window.__motionCount=0;let a=Element.prototype.animate;Element.prototype.animate=function(...args){window.__motionCount++;return a.apply(this,args)}})()")
   for p in (tv,red):p.goto(url+'/tv');p.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='lobby'")
   def get(i):return actors[i].request.get(url+'/api',headers=H).json()
   def public():return ctx.request.get(url+'/api',headers=HT).json()
   def act(i,k,**kwargs):
    d=get(i); assert 'phaseId'in d,d; q=actors[i].request.post(url+'/api',headers=H,data={'type':k,'phaseId':d['phaseId'],**({'skipNarration':True} if k in ('advance','rule-next') else {}),**kwargs}); x=q.json();assert q.ok and 'error' not in x,(k,q.status,x);return x
   def shot(tag,d):
    for w,h in ((1280,720),(1920,1080)):
     tv.set_viewport_size({'width':w,'height':h});tv.wait_for_function("x=>typeof v!=='undefined'&&v?.phaseId===x.phaseId&&v?.stamp===x.stamp",arg={k:d[k] for k in ('phaseId','stamp')});tv.wait_for_timeout(650)
     q=tv.evaluate('''()=>{let card=document.querySelector('.broadcast-card'),title=card?.querySelector('.broadcast-title'),seal=card?.querySelector('.broadcast-cardseal'),b=title?.getBoundingClientRect(),s=seal?.getBoundingClientRect(),overlap=b&&s&&(Math.min(b.right,s.right)>Math.max(b.left,s.left)&&Math.min(b.bottom,s.bottom)>Math.max(b.top,s.top)),footer=document.querySelector('footer')?.getBoundingClientRect(),stage=document.querySelector('.broadcast-stage')?.getBoundingClientRect(),bottom=Math.min(footer?.top??Infinity,stage?.bottom??Infinity);let bad=[];for(const e of document.querySelectorAll('.broadcast-stage article,.broadcast-card,.broadcast-order,.broadcast-order > div > span,.broadcast-open,.broadcast-more,.broadcast-card .broadcast-title,.broadcast-order b,.broadcast-goal')){let r=e.getBoundingClientRect();if(r.width&&r.height&&(r.bottom>bottom+2||r.left<0||r.right>innerWidth))bad.push([e.className,e.textContent.slice(0,40),r.bottom-bottom]);}for(const e of document.querySelectorAll('.broadcast-order > div > span')){const r=document.createRange();r.selectNodeContents(e);if(r.getClientRects().length!==1)bad.push(['queue number wrapped',e.textContent]);}return {w:innerWidth,h:innerHeight,scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],bad,overlap:!!overlap,queue:document.querySelectorAll('.broadcast-order > div:not(.broadcast-kicker)').length,publicDossiers:[...document.querySelectorAll('.broadcast-grid.dossiers article')].map(e=>({player:e.dataset.player,ids:[...e.querySelectorAll('.broadcast-open')].map(c=>c.dataset.card),more:Number(e.querySelector('.broadcast-more')?.textContent.match(/[0-9]+/)?.[0]||0)}))}}''')
     assert not q['bad'] and not q['overlap'] and q['scroll'][0]<=w+1 and q['scroll'][1]<=h+2,(n,tag,q)
     if tag.startswith('ability'):
      assert tv.locator('.broadcast-ability').count()>0,('ability strip missing',d)
     if q['publicDossiers']:
      for x in q['publicDossiers']:
       ids={c['id'] for p in d['players'] if p['id']==x['player'] for c in p['revealed'] if c['revealed']}
       assert set(x['ids'])<=ids and len(x['ids'])+x['more']==len(ids),(n,tag,x,ids)
     if os.environ.get('QA_CAPTURE','0')!='0':tv.screenshot(path=str(out/f'{n}-{tag}-{w}.jpg'),type='jpeg',quality=84)
     print(n,tag,w,'queue',q['queue'],'dossiers',len(q['publicDossiers']),flush=True)
    red.wait_for_function("x=>typeof v!=='undefined'&&v?.phaseId===x.phaseId&&v?.stamp===x.stamp",arg={k:d[k] for k in ('phaseId','stamp')});assert red.evaluate('()=>window.__motionCount===0&&document.getAnimations().length===0')
   for i in range(n):act(i,'join',avatar=i+1,value='Ш'*16+f' {i+1:02d}')
   act(0,'settings',value={'audience':'adult','newYear':True,'rulesGuide':False,'specialMode':'abilities'}); ids=[get(i)['mine'] for i in range(n)]
   for i in range(n):act(i,'ready',value=True)
   act(0,'start',scenarioId='ny01');d=public();shot('catastrophe',d)
   # first full two rounds, choosing the longest legal trait on round 2
   seen_long=False;ability_used=False;round2_reveal=False;seen_note=False
   for step in range(150):
    d=public();phase=d['phase'];round_=d.get('round',0)
    if phase in ('intro','round'):act(0,'advance');continue
    if phase=='reveal':
     i=ids.index(d['activeId']);a=get(i)
     if d['speakerStage']=='choose':
      cards=[c for c in a['me']['cards'] if not c['revealed'] and (round_!=1 or c['categoryId']=='profession')];c=max(cards,key=lambda x:len(x['text']));act(i,'reveal',cardId=c['id']);d=public()
      if round_==1 and i==0:shot('queue',d)
      if round_==2:
       if not round2_reveal:shot('round2-trait',d);round2_reveal=True
       if len(c['text'])>35 and not seen_long:shot('long-trait',d);seen_long=True
      if str(c.get('id','')).split(':')[-1].startswith('ny-') and not seen_note:shot('winter-note',d);seen_note=True
     elif d['speakerStage']=='announcing':act(i,'begin-speech')
     else:act(i,'done')
    elif phase=='discussion':
     if round_==1:shot('single-trait-dossiers',d)
     if round_==2:
      shot('dossier',d)
      for i in range(n):
       for a in get(i)['me']['abilities']:
        if a['canUse'] and a['options'] and a.get('timing')=='now':
         o=a['options'][0];old=len(d['abilityEvents']);act(i,'ability',abilityId=a['id'],confirm=True,**{k:o[k] for k in ('targetId','categoryId') if k in o and o[k] is not None});d=public()
         if len(d['abilityEvents'])>old:shot('ability',d);ability_used=True;break
       if ability_used:break
      assert ability_used,(n,'no active special card applied')
      act(0,'advance',confirm=True);vote=public()
      if vote['phase']=='vote':shot('vote',vote)
      break
     for i in range(n):
      if get(i)['me']['canReady']:act(i,'ready',value=True)
     d=public()
     if d['phase']=='discussion':act(0,'advance',confirm=True)
    else:raise RuntimeError(('unexpected phase',phase,round_))
   assert round2_reveal and ability_used and not errors,(n,round2_reveal,ability_used,errors)
   print('actual long trait observed',seen_long,'winter note observed',seen_note,flush=True)
   print('PASS stress',n,'long trait, queue, public dossier, ability, reduced motion',flush=True)
   for c in actors+[ctx,redctx]:c.close()
  finally:srv.terminate();srv.wait()
 b.close()
