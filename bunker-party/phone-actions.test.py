"""Actual browser confirms irreversible controls, including interrupted/offline selection."""
import os,sys,subprocess,json,time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
root=Path(os.environ.get('ROOT',Path(__file__).resolve().parents[1])).resolve(); out=Path(os.environ.get('OUT',str(root/'qa/phone-actions')));out.mkdir(parents=True,exist_ok=True)
port=int(os.environ.get('QA_PORT','8794'));url=f'http://127.0.0.1:{port}';headers={'X-Screen':'mobile','Origin':url}
cmd=f'import {{startServer}} from "./bunker-party/runtime.mjs";const s=await startServer({{port:{port},root:{json.dumps(str(root/"bunker-party/public"))},voiceConfig:null,narratorSelector:null}});process.stdin.resume();process.stdin.once("data",()=>s.close().then(()=>process.exit(0)));'
def run(n,pw):
 proc=subprocess.Popen(['node','--input-type=module','-e',cmd],cwd=root,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
 try:
  for _ in range(100):
   try:
    if urlopen(url+'/tv',timeout=.5).status==200:break
   except OSError:time.sleep(.15)
  b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
  clients=[b.new_context(viewport={'width':320,'height':568},has_touch=True,is_mobile=True,locale='ru-RU') for _ in range(n)]
  p=clients[0].new_page();native=[];errors=[];p.on('dialog',lambda d:(native.append(d.message),d.dismiss()));p.on('pageerror',lambda e:errors.append(str(e)))
  def get(i=0):return clients[i].request.get(url+'/api',headers=headers).json()
  def act(i,t,**kwargs):
   r=clients[i].request.post(url+'/api',headers=headers,data={'type':t,'phaseId':get(i)['phaseId'],**kwargs});assert r.status==200,(t,r.text());return r.json()
  def sync(i=0):
   s=get(i);p.wait_for_function('(x)=>v?.stamp===x',arg=s['stamp'],timeout=8000);return s
  def click(key):p.locator(f'[data-key="{key}"]:visible').first.click(timeout=5000)
  def show_confirm(key,screen):
   click(key);p.locator('[data-key=action-confirm]:visible').wait_for(timeout=5000);p.screenshot(path=str(out/f'{n}-{screen}.png'));assert p.locator('[data-key=action-cancel]:visible').count()==1
  def accept():
   with p.expect_response(lambda r:r.url.endswith('/api') and r.request.method=='POST') as ev:click('action-confirm')
   assert ev.value.status==200,ev.value.text();return ev.value.json()
  for i in range(n):act(i,'join',avatar=i+1,value=('ДлинноеИмяБезПробела' if i==n-1 else f'Участник {i+1:02d}'))
  p.goto(url);s=sync();ids=[get(i)['mine'] for i in range(n)];mine=ids[0];target=ids[-1]
  # Transfer cancel keeps owner; accepted transfer restores it with second player's session.
  click('settings');show_confirm('transfer:'+target,'transfer');click('action-cancel');assert get()['leader']==mine
  show_confirm('transfer:'+target,'transfer');assert accept()['leader']==target
  act(n-1,'transfer',targetId=mine);sync();click('settings');show_confirm('kick:'+target,'kick');click('action-cancel');assert len(get()['roster'])==n
  show_confirm('kick:'+target,'kick');assert len(accept()['roster'])==n-1
  act(n-1,'join',avatar=n,value='ДлинноеИмяБезПробела');ids[-1]=get(n-1)['mine'];target=ids[-1];sync()
  # No native confirm: host advance, private card, and definitive vote.
  act(0,'narration',value=False);act(0,'settings',value={'rulesGuide':False,'specialMode':'abilities'});[act(i,'ready',value=True) for i in range(n)];act(0,'start',scenarioId='05');sync()
  while get()['phase']!='reveal':act(0,'advance',skipNarration=True,confirm=True)
  while get()['phase']=='reveal':
   s=get();i=ids.index(s['activeId']);a=get(i)
   if s['speakerStage']=='choose':act(i,'reveal',cardId=next(c['id'] for c in a['me']['cards'] if c['categoryId']=='profession' and not c['revealed']))
   elif s['speakerStage']=='announcing':act(i,'begin-speech',skipNarration=True)
   else:act(i,'done')
  s=sync();assert s['phase']=='discussion'
  # Real shuffled deals: use any currently legal card, not a presumed host card.
  # Prefer a non-host and a read-only effect to exercise ordinary player controls.
  options=[(i,x) for i in range(n) for x in get(i)['me']['abilities'] if x['canUse'] and x['options']]
  assert options, 'No legal special card at first discussion across the complete dealt roster'
  actor,a=min(options,key=lambda pair:(pair[1]['timing']!='now',not pair[1]['kind'].startswith(('peek','reserve')),pair[0]==0))
  host_page=p
  if actor!=0:
   p=clients[actor].new_page();p.on('dialog',lambda d:(native.append(d.message),d.dismiss()));p.on('pageerror',lambda e:errors.append(str(e)));p.goto(url);sync(actor)
  click('hand');key='ability:'+a['id'];show_confirm(key,'ability');click('action-cancel');assert not next(x for x in get(actor)['me']['abilities'] if x['id']==a['id'])['used'];assert p.locator('[data-key="'+key+'"]').count()==1
  show_confirm(key,'ability');accept();sync(actor);assert any(x['id']==a['id'] and (x['used'] or x.get('pending')) for x in get(actor)['me']['abilities'])
  if p.locator('dialog[open]').count():click('close')
  print(f'Ability confirmation {n}: actor={actor+1}, host={actor==0}, kind={a["kind"]}, timing={a["timing"]}',flush=True)
  if actor!=0:p.close();p=host_page;sync()
  # First forced discussion transition has its own confirmation.
  if get()['phase']=='discussion':
   click('host');show_confirm('advance','advance');click('action-cancel');assert get()['phase']=='discussion';show_confirm('advance','advance');accept();sync()
  # Some configurations have no first-round vote. Advance real engine to next vote.
  for _ in range(100):
   s=get();phase=s['phase']
   if phase in ('vote','runoff'):break
   if phase=='reveal':
    i=ids.index(s['activeId']);a=get(i)
    if s['speakerStage']=='choose':act(i,'reveal',cardId=next(c['id'] for c in a['me']['cards'] if not c['revealed']))
    elif s['speakerStage']=='announcing':act(i,'begin-speech',skipNarration=True)
    else:act(i,'done')
   else:act(0,'advance',confirm=True,skipNarration=True)
  s=sync();assert s['phase'] in ('vote','runoff');target=next(x for x in reversed(s['candidates']) if x!=mine)
  show_confirm('vote:'+target,'vote');click('action-cancel');assert not get()['me']['voteTargetId'] if 'voteTargetId' in get()['me'] else True
  show_confirm('vote:'+target,'vote');act(0,'pause');sync();p.locator('[data-key=action-confirm]:visible').wait_for(state='hidden');assert get()['paused'];act(0,'resume');sync()
  # Reload while pending does not submit. Same identity can safely repeat intent.
  show_confirm('vote:'+target,'vote');p.reload();sync();assert p.locator('[data-key=action-confirm]:visible').count()==0;assert get()['mine']==mine and get()['me']['canVote']
  show_confirm('vote:'+target,'vote');p.set_viewport_size({'width':844,'height':390});p.screenshot(path=str(out/f'{n}-vote-landscape.png'));p.set_viewport_size({'width':390,'height':844});p.screenshot(path=str(out/f'{n}-vote-390.png'));assert accept()['me']['voteTargetId']==target
  assert not native,native;assert not errors,errors;print(f'PASS {n}: transfer/kick/ability/advance/vote confirmation, cancel, paused stale, reload, no native dialogs',flush=True)
  b.close()
 finally:
  proc.stdin.write(b'\n');proc.stdin.flush();proc.wait(timeout=10)
with sync_playwright() as pw:
 for n in map(int,sys.argv[1:] or ['5','16']):run(n,pw)
