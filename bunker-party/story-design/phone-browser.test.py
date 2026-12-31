"""Real LAN API + handset clicks, 5 and 16 participants, 320/390.
Other players are authenticated HTTP clients, not fake projected fixtures.
QA_CHROME=/path/to/browser python story-design/phone-browser.test.py
"""
import json,os,subprocess,time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
SCRIPT="import {startServer} from './runtime.mjs';const s=await startServer({port:0,root:process.cwd()+'/public',voiceConfig:null,narratorSelector:null});console.log('URL='+s.port);process.on('SIGTERM',()=>s.close());"
def run(n,w,h,pw):
 proc=subprocess.Popen(['node','--input-type=module','-e',SCRIPT],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
 browser=None
 try:
  while True:
   line=proc.stdout.readline()
   if not line:raise RuntimeError('runtime unavailable')
   if line.startswith('URL='):url='http://127.0.0.1:'+line.strip().split('=')[1];break
  H={'X-Screen':'mobile','Origin':url}
  browser=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
  actors=[browser.new_context(viewport={'width':w,'height':h},reduced_motion='reduce') for _ in range(n)]
  errors=[];blocked=[]
  pages=[actors[i].new_page() for i in [0,1,2]]
  for p in pages:
   p.on('pageerror',lambda e: errors.append(str(e)))
   p.on('request',lambda r:blocked.append(r.url) if r.resource_type=='image' and not r.url.endswith('data:,') else None)
   p.goto(url+'/')
   p.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='lobby'")
  def st(i=0):return actors[i].request.get(url+'/api',headers=H).json()
  def act(i,t,**kwargs):
   phase=st(i)['phaseId'];r=actors[i].request.post(url+'/api',headers=H,data={'type':t,'phaseId':phase,**kwargs});data=r.json()
   assert r.status==200 and 'error' not in data,(i,t,r.status,data)
   return data
  def sync(p,data):
   p.wait_for_function("d=>typeof v!=='undefined'&&v?.phaseId===d.phaseId&&v?.mine===d.mine&&v?.story?.ballot?.submitted===d.story?.ballot?.submitted",arg=data,timeout=5000)
  def shot(p,tag):
   assert p.evaluate('document.documentElement.scrollWidth')<=w
   if os.environ.get('QA_SCREENSHOTS'):
    if p.locator('#toast').inner_text():p.wait_for_function("()=>!document.querySelector('#toast').textContent",timeout=4500)
    p.screenshot(path=str(Path(os.environ['QA_SCREENSHOTS'])/f'shl-phones-{n}-{tag}.jpg'),quality=85)
  def assert_timer(p,isballot):
   value=p.locator('#timer').inner_text() if p.locator('#timer').count() else ''
   assert ('сек' in value)==isballot,(isballot,value)
  for i in range(n):act(i,'join',avatar=i+1,value='Участник '+str(i+1))
  act(0,'settings',value={'rulesGuide':False,'specialMode':'off','storyMode':True,'campVotes':n==16,'anonymousVote':False})
  for i in range(n):act(i,'ready',value=True)
  ids=[st(i)['mine'] for i in range(n)]
  act(0,'start',scenarioId='23' if n==5 else '26')
  act(0,'advance')
  assert st()['introBeat']=='shelter'
  sync(pages[1],st(1));assert pages[1].locator('.phone-story-map-diagram').count()==1
  assert pages[1].locator('.phone-story-rooms>li').count()==len(st(1)['story']['rooms'])
  for stock in st(1)['story'].get('supplies',[]):
   item=pages[1].locator('.phone-story-stock').filter(has_text=stock['title']);assert item.get_by_text(f"{stock['amount']} из {stock['max']}",exact=True).count()
   assert item.locator('[role=meter]').get_attribute('aria-valuenow')==str(stock['amount'])
  assert pages[1].locator('.phone-story-rooms>li').count()>=5
  assert_timer(pages[1],False);shot(pages[1],'shelter')
  for _ in range(3):act(0,'advance')
  stories=0;event_costs=0;clicks=0;checked_fold=False
  for tick in range(1000):
   state=st()
   if state['phase']=='final':break
   ph=state['phase']
   if ph=='reveal':
    i=ids.index(state['activeId']);own=st(i)
    if state['speakerStage']=='choose':
     card=next(x for x in own['me']['cards'] if not x['revealed'] and (state['round']!=1 or x['categoryId']=='profession'))
     act(i,'reveal',cardId=card['id'])
    else:act(i,'done')
   elif ph=='discussion' and not checked_fold:
    p=pages[1];sync(p,st(1));fold=p.locator('details[data-phone-summary-fold]')
    assert fold.count()==1 and not fold.evaluate('e=>e.open')
    assert not p.locator('.phone-summary-list').count(), 'Closed dossier should not allocate hidden DOM'
    fold.locator('summary').click();p.locator('.phone-summary-list').wait_for()
    expected=sum(x['alive'] for x in st(1)['players'])
    assert p.locator('.phone-summary-entry').count()==expected
    act(2,'ready',value=True)
    p.wait_for_function("id=>v.players.some(p=>p.id===id&&p.ready)",arg=ids[2])
    assert p.locator('details[data-phone-summary-fold]').evaluate('e=>e.open')
    assert p.locator('.phone-summary-entry').count()==expected
    assert p.locator('.phone-summary-entry').filter(has_text='Участник 3').first.get_by_text('Готов',exact=False).count()
    checked_fold=True;act(0,'advance',confirm=True)
   elif ph=='story-prepare':
    prepared=st(1);sync(pages[1],prepared);assert_timer(pages[1],False)
    assert not pages[1].locator('[data-key^="story-vote:"]').count()
    own_options=[(i,o) for i in range(n) for o in st(i)['me'].get('storyContributionOptions',[])]
    if own_options:
     i,o=next(((i,o) for i,o in own_options if i<3),own_options[0])
     if i<3:
      p=pages[i];sync(p,st(i));control=p.locator('[data-key^="story-contribute:'+o['optionId']+':"]').first
      control.click();assert p.locator('dialog[open]').count();p.locator('dialog [data-key=action-confirm]').click()
      p.wait_for_function("()=>!!v.story?.pending?.contribution")
     else:act(i,'story-contribute',targetId=o['optionId'],cardId=o['cardId'])
     assert st()['story']['pending']['contribution']
    act(0,'advance',confirm=True)
   elif ph=='story-vote':
    stories+=1;b=state['story']['ballot'];choices=[o for o in b['options'] if o['enabled']];assert choices
    eligible=[i for i in range(n) if st(i)['me'].get('canStoryVote')]
    clickable=next(i for i in [1,2,0] if i in eligible)
    receiver=pages[clickable];sync(receiver,st(clickable));assert_timer(receiver,True)
    assert receiver.get_by_text('Тайное голосование',exact=False).count()
    assert receiver.locator('.phone-story-option').count()==len(b['options'])
    # Show public option costs exactly and keep disabled reason visible.
    for o in b['options']:
     assert receiver.locator('.phone-story-option').filter(has_text=o['label']).count()
     if o.get('cost'):assert receiver.get_by_text(o['cost'],exact=False).count();event_costs+=1
     if not o['enabled']:assert receiver.locator('[data-key="story-vote:'+o['id']+'"]').is_disabled()
    for x in receiver.locator('.phone-story-options').all():
     assert x.evaluate('e=>e.scrollWidth<=e.clientWidth+3')
    assert not receiver.locator('.phone-story-map-diagram').count(), 'Closed map should not allocate hidden DOM'
    receiver.locator('details[data-story-fold]').locator('summary').click()
    receiver.locator('.phone-story-map-diagram').wait_for()
    assert receiver.locator('details[data-story-fold]').evaluate('e=>e.open')
    assert receiver.locator('.phone-story-rooms>li').count()==len(st(clickable)['story']['rooms'])
    receiver.locator('details[data-story-fold]').locator('summary').click()
    # Actual keyboard selection and native in-page confirmation.
    chosen=choices[0];control=receiver.locator('[data-key="story-vote:'+chosen['id']+'"]')
    control.focus();control.press('Enter')
    assert receiver.locator('dialog[open]').count(),receiver.locator('#toast').inner_text()
    assert receiver.locator('dialog').get_by_text(chosen['label'],exact=True).count()
    assert receiver.locator('dialog').get_by_text('Голосование тайное',exact=False).count()
    receiver.locator('dialog [data-key=action-confirm]').click();clicks+=1
    receiver.wait_for_function("()=>!!v.me?.storyChoiceId")
    assert receiver.get_by_text('Твой голос принят',exact=True).count()
    # Reconnect reload restores exact private choice, never leaks to others.
    receiver.reload();sync(receiver,st(clickable))
    assert receiver.get_by_text('Твой голос принят',exact=True).count()
    assert receiver.locator('.phone-story-receipt').get_by_text(chosen['label'],exact=False).count()
    observer=next(i for i in [1,2,0] if i!=clickable)
    sync(pages[observer],st(observer))
    assert pages[observer].locator('.phone-story-receipt').count()==0
    assert st(observer)['me'].get('storyChoiceId') is None
    # Deliberately retry the real endpoint through the handset's request path:
    # deny only this phone, not a peer.
    receiver.evaluate("id=>request({type:'story-vote',phaseId:v.phaseId,targetId:id})",chosen['id'])
    receiver.wait_for_function("()=>document.querySelector('#toast').textContent.includes('голос')||document.querySelector('#toast').textContent.includes('решение')")
    assert pages[observer].locator('#toast').inner_text()==''
    shot(receiver,f'{stories}-receipt')
    for i in eligible:
     if i==clickable or st()['phase']!='story-vote':continue
     act(i,'story-vote',targetId=choices[-1]['id'])
    assert st()['phase']=='story-result'
    sync(receiver,st(clickable));assert receiver.locator('.phone-story-result-card').count()
    assert receiver.get_by_text(st()['story']['result']['consequence'],exact=True).count()
    if st()['story']['result']['kind']=='secret':
     result=st()['story']['result'];slot=int(result['optionId'].split('-')[-1])-1
     selected=next(r for r in st()['story']['rooms'] if r.get('secret') and r.get('slot')==slot)
     assert receiver.locator('.phone-story-result-card h3').text_content()==selected['title']
    for stock in st()['story'].get('supplies',[]):
     if receiver.locator('.phone-story-map-diagram').count():
      assert receiver.locator('.phone-story-stock').filter(has_text=stock['title']).locator('[role=meter]').get_attribute('aria-valuenow')==str(stock['amount'])
    assert_timer(receiver,False);shot(receiver,f'{stories}-result')
    act(0,'advance',confirm=True)
   elif ph in ('vote','runoff'):
    for i in range(n):
     now=st(i)
     if now['phase']!=ph:break
     if now['me'].get('canVote'):
      act(i,'vote',targetId=next(x for x in now['candidates'] if x!=now['mine']))
    if st()['phase']==ph:act(0,'advance',confirm=True)
   else:act(0,'advance',confirm=True)
  assert st()['phase']=='final'
  assert stories==3 and clicks==3 and event_costs>=4 and checked_fold
  assert len(st()['story']['decisions'])==2
  assert not errors,errors
  assert not blocked,blocked
  print(f'PASS {n} players {w}x{h}: {stories} story ballots, {clicks} browser actions, rejoin/private receipts, real deny, actual timer/map/costs, 0 JS/raster/overflow',flush=True)
 finally:
  if browser:browser.close()
  proc.terminate();proc.wait(timeout=10)
with sync_playwright() as pw:
 for n,w,h in [(5,320,568),(16,390,844)]:run(n,w,h,pw)
