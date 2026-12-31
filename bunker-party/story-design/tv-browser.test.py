"""Authenticated loopback playtest of actual TV UI, 5/16 players. No mock routes.
Optional QA_SCREENSHOTS and QA_VIDEO_FRAME_DIR capture actual rendered browser frames.
TV uses 1280x720 and 1920x1080. All votes/actions use real HTTP actor cookies.
"""
import json,os,subprocess,time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
SCRIPT="import {startServer} from './runtime.mjs';const s=await startServer({port:0,root:process.cwd()+'/public',voiceConfig:null,narratorSelector:null});console.log('URL='+s.port);process.on('SIGTERM',()=>s.close());"
SHOTDIR=Path(os.environ.get('QA_SCREENSHOTS','/tmp/shlyuz-live-tv-shots'));SHOTDIR.mkdir(parents=True,exist_ok=True)
FRAMEDIR=Path(os.environ['QA_VIDEO_FRAME_DIR']) if 'QA_VIDEO_FRAME_DIR' in os.environ else None
if FRAMEDIR:FRAMEDIR.mkdir(parents=True,exist_ok=True)
REPORT=[]; frame_count=0
CAPS=json.loads((ROOT/'story-design/card-capabilities.json').read_text())['cards']
def run(n,w,h,pw):
 global frame_count
 proc=subprocess.Popen(['node','--input-type=module','-e',SCRIPT],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
 browser=None
 try:
  while True:
   line=proc.stdout.readline()
   if not line:raise RuntimeError('runtime unavailable')
   if line.startswith('URL='):url='http://127.0.0.1:'+line.strip().split('=')[1];break
  H={'X-Screen':'mobile','Origin':url};TV={'X-Screen':'tv'}
  browser=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
  actors=[browser.new_context() for _ in range(n)]
  tv=browser.new_context(viewport={'width':w,'height':h})
  page=tv.new_page();errors=[];raster=[];qr=[];phases=[];prepares=0;ballots=0;stable=0;choice_sizes=set()
  page.on('pageerror',lambda e: errors.append(str(e)))
  def image_request(r):
   if r.resource_type!='image' or r.url.endswith('data:,'):return
   if '/qr' in r.url:qr.append(r.url)
   else:raster.append(r.url)
  page.on('request',image_request)
  page.goto(url+'/tv');page.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='lobby'")
  def st(i=0):return actors[i].request.get(url+'/api',headers=H).json()
  def tvst():return tv.request.get(url+'/api',headers=TV).json()
  def act(i,t,**kwargs):
   phase=st(i)['phaseId'];r=actors[i].request.post(url+'/api',headers=H,data={'type':t,'phaseId':phase,**kwargs});data=r.json()
   assert r.status==200 and 'error' not in data,(i,t,r.status,data)
   return data
  def sync(data=None):
   d=data or tvst()
   try:
    page.wait_for_function("""d=>typeof v!=='undefined'&&v.phaseId===d.phaseId&&v.phase===d.phase&&(v.introBeat??null)===(d.introBeat??null)&&v.story?.ballot?.submitted===d.story?.ballot?.submitted&&v.story?.pending?.contribution?.cardId===d.story?.pending?.contribution?.cardId""",arg=d,timeout=5000)
   except Exception:
    print("SYNC expected",d.get("phase"),d.get("phaseId"),d.get("story",{}).get("ballot"),"browser",page.evaluate("typeof v!==\'undefined\'?{phase:v.phase,phaseId:v.phaseId,introBeat:v.introBeat,ballot:v.story?.ballot}:null"),"errors",errors,flush=True)
    raise
   assert page.locator('.approved-stage').count()==1
   return d
  def geometry(tag,story=False):
   page.wait_for_timeout(950) # theatrical transition may intentionally move beyond the clipped stage
   result=page.evaluate("""story=>{const stage=document.querySelector('.approved-stage');const s=stage.getBoundingClientRect();const room=[...stage.querySelectorAll('.story-room-node')],option=[...stage.querySelectorAll('.story-option')],voters=[...stage.querySelectorAll('.story-voter')],rs=e=>e.getBoundingClientRect(), bad=[];
   let all=[...room,...option,...voters];
   for(const e of all){const r=rs(e);if(r.left<s.left-2||r.right>s.right+2||r.top<s.top-2||r.bottom>s.bottom+2)bad.push('out:'+e.className);}
   const overlap=(a,b)=>{let r=rs(a),t=rs(b);return Math.min(r.right,t.right)-Math.max(r.left,t.left)>2&&Math.min(r.bottom,t.bottom)-Math.max(r.top,t.top)>2}
   for(const group of [room,option,voters]) for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++)if(overlap(group[i],group[j]))bad.push('overlap:'+group[i].className);
   for(const a of room)for(const b of option)if(overlap(a,b))bad.push('room-option overlap');
   for(const node of room){const title=node.querySelector('.story-room-title')||node.firstElementChild, span=title?.querySelector('span');if(!span)continue;const a=rs(title),b=rs(span);if(b.top<a.top-2||b.bottom>a.bottom+2||b.left<a.left-2||b.right>a.right+2)bad.push('room-title-clips:'+node.dataset.storyRoom)}
   return {bad,room:room.length,option:option.length,voters:voters.length,x:s.x,y:s.y,w:s.width,h:s.height,scroll:document.documentElement.scrollWidth,story}}""",story)
   assert not result['bad'],(n,tag,result)
   assert result['scroll']<=w+2,(n,tag,result)
   phases.append(dict(tag=tag,geometry=result))
  def shot(tag,wait=700):
   if wait:page.wait_for_timeout(wait)
   page.screenshot(path=str(SHOTDIR/f'shlyuz-tv-{n}-{tag}.jpg'),quality=88)
  def frames(seconds=1.5):
   global frame_count
   if not FRAMEDIR or n!=5:return
   for _ in range(round(seconds*8)):
    page.screenshot(path=str(FRAMEDIR/f'{frame_count:04d}.jpg'),quality=86)
    frame_count+=1
    page.wait_for_timeout(125)
  def map_assert(state):
   story=state['story'];expected={r['id']:('locked' if r.get('status')=='locked' else 'disabled' if r.get('status')=='disabled' or r.get('available') is False else r.get('status','available')) for r in story['rooms']}
   actual=dict(page.locator('[data-story-room]').evaluate_all('els=>els.map(x=>[x.dataset.storyRoom,x.dataset.storyStatus])'))
   assert expected==actual,(expected,actual)
   assert page.locator('[data-story-field]').count()==1
   if story.get('topology') and page.locator('[data-story-link]').count():
    expected_links=sorted((kind,l['from'],l['to'],str(l['available']).lower()) for kind,key in [('passage','passages'),('dependency','dependencies')] for l in story['topology'][key])
    actual_links=sorted(tuple(x) for x in page.locator('[data-story-link]').evaluate_all('els=>els.map(e=>[e.dataset.storyLink,e.dataset.from,e.dataset.to,e.dataset.available])'))
    assert expected_links==actual_links,(expected_links,actual_links)
   # Only public node ids/statuses; a sealed room has no real secret ID or title in the stage.
   closed=[r for r in story['rooms'] if r['status']=='locked']
   assert page.locator('[data-story-status="locked"]').count()==len(closed)
   for locked in closed:assert "ЗАКРЫТЫЙ СЕКТОР" in page.locator('[data-story-room="'+locked['id']+'"]').inner_text().upper()
   return actual
  def no_secrets(state):
   sc=state['story'];src=json.loads((ROOT/'story-design'/('story-'+sc['storyId']+'.json')).read_text())
   shelter=next(s for s in src['shelters'] if s['id']==sc['shelterId'])
   revealed={r['id'] for r in sc['rooms'] if r.get('secret')}
   text=page.locator('.approved-stage').inner_text().lower()
   api=json.dumps(sc,ensure_ascii=False)
   for r in shelter['secretRooms']:
    if r['id'] not in revealed:
     assert r['title'].lower() not in text,(r['title'],'TV leaked')
     assert r['title'] not in api,(r['title'],'API leaked')
  for i in range(n):act(i,'join',avatar=i+1,value='Участник '+str(i+1))
  assert st()['config']['storyMode'] is True
  act(0,'settings',value={'rulesGuide':False,'specialMode':'off','campVotes':n==16,'anonymousVote':False})
  for i in range(n):act(i,'ready',value=True)
  ids=[st(i)['mine'] for i in range(n)]
  act(0,'start',scenarioId=os.environ.get('QA_SCENARIO','23' if n==5 else '26'))
  state=sync();assert state['phase']=='intro' and state['introBeat']=='catastrophe';shot('catastrophe',500)
  act(0,'advance');state=sync();assert state['introBeat']=='shelter'
  map_assert(state);no_secrets(state);geometry('shelter',True);frames(1.0);shot('shelter')
  for _ in range(3):act(0,'advance')
  for tick in range(1000):
   state=tvst();ph=state['phase']
   if ph=='final':break
   if ph=='reveal':
    i=ids.index(state['activeId']);own=st(i)
    if state['speakerStage']=='choose':
     cards=[x for x in own['me']['cards'] if not x['revealed'] and (state['round']!=1 or x['categoryId']=='profession')]
     wanted={'climate-collector':{'water','repair'},'climate-greenhouse':{'cultivation'},'climate-wind':{'power'}}.get(state['story']['shelterId'],set())
     def score(c):
      entry=CAPS.get(c['id'].split(':')[-1],{});tags=set(entry.get('tags',[])) if entry.get('text')==c['text'] else set(c.get('relatedTags') or [])
      return (bool(wanted&tags),len(tags),c['categoryId'] in ('skill','hobby','inventory','profession'))
     card=max(cards,key=score)
     act(i,'reveal',cardId=card['id'])
    else:act(i,'done')
   elif ph=='story-prepare':
    prepares+=1;sync(state);map_assert(state);no_secrets(state)
    assert page.locator('#timer').count()==0
    geometry('prepare-'+str(prepares),True);shot('prepare-'+str(prepares))
    offer=next(((i,o) for i in range(n) for o in st(i)['me'].get('storyContributionOptions',[])),None)
    if offer:
     i,o=offer;act(i,'story-contribute',targetId=o['optionId'],cardId=o['cardId'])
     updated=sync();assert updated['story']['pending']['contribution']
     assert updated['story']['pending']['contribution']['text'] in page.locator('.approved-stage').inner_text()
     shot('prepare-pledged-'+str(prepares))
    act(0,'advance',confirm=True)
   elif ph=='story-vote':
    ballots+=1;sync(state);map_assert(state);no_secrets(state)
    b=state['story']['ballot'];choices=[o for o in b['options'] if o['enabled']];assert choices
    choice_sizes.add(len(b['options']));assert page.locator('[data-story-option]').count()==len(b['options'])
    assert page.locator('[data-story-voter]').count()==n
    assert page.locator('#timer').count()==1 and int(page.locator('#timer').inner_text())>=0
    assert 'choices' not in b and 'counts' not in b
    geometry('ballot-'+str(ballots),True);shot('ballot-'+str(ballots));frames(1.0)
    # Preserve exact map/option/voter DOM identities across actual poll, not injected render.
    page.evaluate("""()=>{window.savedStoryDom=[document.querySelector('[data-story-room]'),document.querySelector('[data-story-option]'),document.querySelector('[data-story-voter]'),document.querySelector('.approved-shot')]}""")
    eligible=[i for i in range(n) if st(i)['me'].get('canStoryVote')]
    first=eligible[0];act(first,'story-vote',targetId=choices[0]['id'])
    partial=sync();assert partial['story']['ballot']['submitted']==1
    assert page.evaluate("""()=>savedStoryDom.every((x,i)=>x===[document.querySelector('[data-story-room]'),document.querySelector('[data-story-option]'),document.querySelector('[data-story-voter]'),document.querySelector('.approved-shot')][i])"""),'same phase replaced live nodes'
    assert page.locator('[data-story-voter="'+ids[first]+'"]').get_attribute('data-submitted')=='true'
    assert page.locator('[data-story-voter][data-submitted=true]').count()==1
    stable+=1;frames(.75)
    for i in eligible[1:]:
     if tvst()['phase']!='story-vote':break
     # Tie/varied aggregate is publicly rendered only after phase resolves.
     target=choices[(i+ballots)%len(choices)]['id'];act(i,'story-vote',targetId=target)
    state=sync();assert state['phase']=='story-result'
    map_assert(state);no_secrets(state);assert page.locator('#timer').count()==0
    out=state['story']['result'];assert sum(out['counts'].values())==len(eligible)
    for o in out['options']:
     assert o['label']+' — '+str(out['counts'][o['id']]) in page.locator('.approved-stage').inner_text()
    geometry('result-'+str(ballots),True);frames(1.5);shot('result-'+str(ballots))
    act(0,'advance',confirm=True)
   elif ph in ('vote','runoff'):
    for i in range(n):
     now=st(i)
     if now['phase']!=ph:break
     if now['me'].get('canVote'):act(i,'vote',targetId=next(x for x in now['candidates'] if x!=now['mine']))
    if st()['phase']==ph:act(0,'advance',confirm=True)
   else:act(0,'advance',confirm=True)
  state=sync();assert state['phase']=='final';shot('final')
  assert ballots==3 and stable==3 and len(state['story']['decisions'])==2
  assert not errors,errors;assert not raster,raster
  meta=dict(n=n,width=w,height=h,ballots=ballots,prepare=prepares,stableUpdates=stable,choiceSizes=sorted(choice_sizes),errors=errors,raster=raster,generatedJoinQR=len(set(qr)),phases=phases)
  REPORT.append(meta);print('PASS',json.dumps({k:v for k,v in meta.items() if k!='phases'},ensure_ascii=False),flush=True)
 finally:
  if browser:browser.close()
  proc.terminate();proc.wait(timeout=10)
with sync_playwright() as pw:
 for n,w,h in [(5,1280,720),(16,1920,1080)]:
  if str(n) in os.environ.get('QA_PARTIES','5,16').split(','):run(n,w,h,pw)
Path(os.environ.get('QA_REPORT','/tmp/shlyuz-live-tv-report.json')).write_text(json.dumps(REPORT,ensure_ascii=False,indent=2))
