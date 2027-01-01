"""Actual HTTP party, browser TV only: long names, full classic scenes, live votes."""
import json,os,subprocess,time
from pathlib import Path
from playwright.sync_api import sync_playwright,TimeoutError as BrowserTimeout
ROOT=Path(__file__).resolve().parent
OUT=Path(os.environ.get('QA_TV_OUT','/tmp/shlyuz-audit-tv-scenes'));OUT.mkdir(parents=True,exist_ok=True)
SCRIPT="import {startServer} from './runtime.mjs';const s=await startServer({port:0,root:process.cwd()+'/public',voiceConfig:null,narratorSelector:null});console.log('URL='+s.port);process.on('SIGTERM',()=>s.close());"
report=[]
def party(n,w,h,anonymous,pw):
 proc=subprocess.Popen(['node','--input-type=module','-e',SCRIPT],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True);browser=None
 try:
  while True:
   line=proc.stdout.readline()
   if not line:raise RuntimeError('No game port')
   if line.startswith('URL='):url='http://127.0.0.1:'+line.strip().split('=')[1];break
  H={'X-Screen':'mobile','Origin':url};TV={'X-Screen':'tv'}
  browser=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
  actors=[browser.new_context() for _ in range(n)];t=browser.new_context(viewport={'width':w,'height':h});page=t.new_page()
  errors=[];raster=[];checks=[];seen=set();page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('request',lambda r:raster.append(r.url) if r.resource_type=='image' and '/qr' not in r.url and not r.url.endswith('data:,') else None)
  page.goto(url+'/tv');page.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='lobby'")
  def st(i=0):return actors[i].request.get(url+'/api',headers=H).json()
  def tv():return t.request.get(url+'/api',headers=TV).json()
  def act(i,typ,**kw):
   a=st(i);r=actors[i].request.post(url+'/api',headers=H,data={'type':typ,'phaseId':a['phaseId'],**kw});d=r.json()
   assert r.status==200 and 'error' not in d,(typ,r.status,d)
   return d
  def sync():
   # A silent phone can go offline between the GET and the next TV poll.
   # Re-read the authoritative stamp, keeping the phase and total deadline fixed.
   d=tv();end=time.monotonic()+5
   while time.monotonic()<end:
    try:
     page.wait_for_function("d=>v.phaseId===d.phaseId&&v.phase===d.phase&&v.stamp===d.stamp",
                            arg=d,timeout=max(1,min(800,(end-time.monotonic())*1000)))
     return d
    except BrowserTimeout:
     latest=tv()
     assert (latest['phaseId'],latest['phase'])==(d['phaseId'],d['phase']),'phase changed during capture'
     if latest['stamp']!=d['stamp']:print('TV snapshot advanced during sync:',d['phase'],flush=True)
     d=latest
   raise AssertionError(('TV out of sync',d['phase'],page.evaluate('()=>[v.phase,v.phaseId===undefined]')))
  def capture(tag,repeat=False):
   if tag in seen and not repeat:return
   seen.add(tag);d=sync();page.wait_for_timeout(1900 if tag=='lobby' else 1150)
   info=page.evaluate("""()=>{const stage=document.querySelector('.approved-stage'),s=stage.getBoundingClientRect(),scene=stage.querySelector('.approved-narrator-scene')||stage.querySelector('.approved-shot'),bounds=scene.getBoundingClientRect(),issues=[];
   for(const e of scene.querySelectorAll('.approved-name-text,.approved-dossier-text,.approved-type span,.tape.label,.approved-open')){if(!e.textContent.trim())continue;const r=e.getBoundingClientRect();const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);while(walker.nextNode()){const range=document.createRange();range.selectNodeContents(walker.currentNode);for(const q of range.getClientRects()){if(q.width&&q.height&&(q.left<r.left-3||q.right>r.right+3||q.top<r.top-3||q.bottom>r.bottom+3))issues.push({kind:e.className,text:e.textContent,overflow:[Math.round(r.left-q.left),Math.round(q.right-r.right),Math.round(r.top-q.top),Math.round(q.bottom-r.bottom)]});}}}
   return {issues,stage:[s.x,s.y,s.width,s.height],scene:[bounds.x,bounds.y,bounds.width,bounds.height],scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],timer:!!scene.querySelector('#timer'),reactions:scene.querySelectorAll('#emoji .broadcast-reaction-group').length,slips:scene.querySelectorAll('.approved-slip').length}}""")
   if tag.startswith('elimination'):
    tally=page.evaluate("""()=>{const rows=[...document.querySelectorAll('[data-tally-player]')],names=rows.map(e=>e.querySelector('.approved-tally-name')),rect=e=>e.getBoundingClientRect();const bad=[];for(let i=0;i<names.length;i++){const a=names[i];const line=parseFloat(getComputedStyle(a).lineHeight);if(a.scrollHeight>a.clientHeight+line*.45)bad.push(a.textContent);for(let j=i+1;j<names.length;j++){let ar=rect(a),br=rect(names[j]);if(Math.min(ar.right,br.right)-Math.max(ar.left,br.left)>2&&Math.min(ar.bottom,br.bottom)-Math.max(ar.top,br.top)>2)bad.push(a.textContent+' overlaps '+names[j].textContent);}}return {n:rows.length,bad,players:rows.map(e=>e.dataset.tallyPlayer)}}""")
    assert set(tally['players'])==set(d['result']['counts']),(tag,tally)
    assert not tally['bad'],(tag,tally)
    info['tally']=tally
   checks.append({'tag':tag,**info});page.screenshot(path=str(OUT/f'{n}-{tag}.jpg'),quality=87)
   print(n,tag,'issues',len(info['issues']),flush=True)
   if info['issues']:
    print('TV bounds:',{kind:sum(i['kind']==kind for i in info['issues']) for kind in sorted({i['kind'] for i in info['issues']})},'sample:',info['issues'][0],flush=True)
   assert info['scroll'][0]<=w+2 and info['scroll'][1]<=h+2
  for i in range(n):act(i,'join',avatar=i+1,value=('Александр Александрович '+str(i+1) if i%2 else 'Сверхдлинноепрозвищеучастника'+str(i+1))[:32])
  act(0,'settings',value={'storyMode':False,'rulesGuide':True,'specialMode':'off','anonymousVote':anonymous,'campVotes':n==16})
  for i in range(n):act(i,'ready',value=True)
  ids=[st(i)['mine'] for i in range(n)];capture('lobby')
  act(0,'start',scenarioId='05');first=True
  for _ in range(500):
   d=tv();ph=d['phase'];round_=d.get('round',0)
   if ph=='rules':
    capture('rules-'+str(d['rulesGuide']['page']));act(0,'rule-next',skipNarration=True)
   elif ph=='intro':
    capture('intro-'+d['introBeat']);act(0,'advance',skipNarration=True)
   elif ph=='round':
    capture('round-'+str(round_));act(0,'advance',skipNarration=True)
   elif ph=='reveal':
    i=ids.index(d['activeId']);own=st(i)
    if d['speakerStage']=='choose':
     capture('choose');c=next(c for c in own['me']['cards'] if not c['revealed'] and (round_!=1 or c['categoryId']=='profession'));act(i,'reveal',cardId=c['id'])
    elif d['speakerStage']=='announcing':
     capture('announce');act(i,'begin-speech',skipNarration=True)
    else:
     if 'speaking' not in seen:
      sync();page.evaluate("()=>{window.savedCard=document.querySelector('[data-art=card-face]');window.savedShot=document.querySelector('.approved-shot')}")
      emojis=['😂','💀','❤️','🔥','👏','😱','🤡','🤮','👎','❓','❗','💡','🤨','💬']
      for j in range(n):
       if j!=i:act(j,'react',value=emojis[j%len(emojis)])
      capture('speaking')
      assert page.evaluate("()=>savedCard===document.querySelector('[data-art=card-face]')&&savedShot===document.querySelector('.approved-shot')")
     act(i,'done')
   elif ph=='discussion':
    capture('discussion-'+str(round_));act(0,'advance',confirm=True,skipNarration=True)
   elif ph in ('vote','runoff'):
    capture(ph+'-'+str(round_))
    eligible=[j for j in range(n) if st(j)['me'].get('canVote')]
    if first and ph=='vote':
     # Tie two candidates on even parties; odd parties retain pile stress.
     cand=d['candidates'];target=cand[0];other=cand[1]
     for j in eligible[:-1]:
      targetid=(other if n==4 and (j==ids.index(target) or j==eligible[-1]) else target if n==5 or j!=ids.index(target) else other)
      if targetid==ids[j]:targetid=other
      act(j,'vote',targetId=targetid)
     capture('vote-partial')
     if anonymous:assert page.locator('.approved-slip').count()==0
     else:assert page.locator('.approved-slip').count()>0
     first=False
     remaining=[eligible[-1]]
    else:remaining=eligible
    for j in remaining:
     now=st(j)
     if now['phase']!=ph:break
     if now['me'].get('canVote'):
      choice=other if n==4 and ph=='vote' and 'vote-partial' in seen and len(remaining)==1 and other!=ids[j] else next(c for c in now['candidates'] if c!=ids[j])
      act(j,'vote',targetId=choice)
    if tv()['phase']==ph:act(0,'advance',confirm=True,skipNarration=True)
   elif ph=='defense':
    capture('defense');act(0,'advance',confirm=True,skipNarration=True)
   elif ph=='elimination':
    capture('elimination-'+str(round_));act(0,'advance',confirm=True,skipNarration=True)
   elif ph=='threat':
    capture('threat')
    for j in range(n):
     if st(j)['me'].get('canAdvise'):act(j,'advice',value='Сохранить воду и восстановить связь.')
    act(0,'advance',confirm=True,skipNarration=True)
   elif ph=='final':
    capture('final');break
   else:raise AssertionError(ph)
  assert tv()['phase']=='final'
  assert not errors,errors;assert not raster,raster
  report.append({'n':n,'w':w,'h':h,'anonymous':anonymous,'checks':checks,'errors':errors,'raster':raster})
 finally:
  if browser:browser.close()
  proc.terminate();proc.wait(timeout=10)
with sync_playwright() as pw:
 for n,w,h,anon in [(4,1280,720,True),(5,1920,1080,False),(16,1920,1080,False)]:
  if str(n) in os.environ.get('QA_TV_PARTIES','4,5,16').split(','):party(n,w,h,anon,pw)
(OUT/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
