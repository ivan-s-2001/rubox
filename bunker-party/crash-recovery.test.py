"""Linux browser regression: only terminate the disposable child server created here.
No existing installation, profile, or room data is accessed.
ROOT is repository root; QA_PORT, QA_CHROME and OUT are optional.
"""
import os,subprocess,time,json,socket
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
repo=Path(os.environ.get('ROOT',Path(__file__).resolve().parents[1])).resolve()
root=repo/'bunker-party'
out=Path(os.environ.get('OUT',str(repo/'qa/crash-recovery')));out.mkdir(parents=True,exist_ok=True)
port=int(os.environ.get('QA_PORT','8898'))
assert 1024<=port<=65535, 'QA_PORT must be an unprivileged TCP port'
base=f'http://127.0.0.1:{port}';proc=None
cmd=f'import {{startServer}} from "./bunker-party/runtime.mjs";const s=await startServer({{port:{port},root:{json.dumps(str(root/"public"))},ip:"127.0.0.1",voiceConfig:null,narratorSelector:null}});process.stdin.resume();'
def spawn():
 # Never attach to a pre-existing server if the requested test port is occupied.
 with socket.socket() as sock:
  sock.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1)
  sock.bind(('127.0.0.1',port))
 p=subprocess.Popen(['node','--input-type=module','-e',cmd],cwd=repo,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT,stdin=subprocess.PIPE)
 try:
  for _ in range(150):
   assert p.poll() is None, f'Test child exited with {p.returncode}'
   try:
    if urlopen(base+'/',timeout=.5).status==200 and p.poll() is None:return p
   except OSError:time.sleep(.1)
  raise AssertionError('test child unavailable')
 except BaseException:
  if p.poll() is None:p.kill();p.wait(timeout=5)
  raise
try:
 proc=spawn()
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
  tvc=b.new_context(viewport={'width':1280,'height':720});tv=tvc.new_page();phonecs=[b.new_context(viewport={'width':320,'height':568},has_touch=True,is_mobile=True) for _ in range(5)];p=phonecs[0].new_page();second=phonecs[1].new_page()
  errs=[]
  for page in [p,second,tv]:
   page.on('pageerror',lambda e:errs.append(str(e)))
   # Keep observed notices even if a loaded CI runner misses the transient 3.2s toast.
   page.add_init_script("""document.addEventListener('DOMContentLoaded',()=>{window.__qaNotices=[];const e=document.querySelector('#toast');new MutationObserver(()=>{if(e.textContent)window.__qaNotices.push(e.textContent)}).observe(e,{subtree:true,characterData:true,childList:true});});""")
  def notices(page):return page.evaluate('()=>window.__qaNotices||[]')
  hdr={'X-Screen':'mobile','Origin':base};th={'X-Screen':'tv'}
  def get(i=0):return phonecs[i].request.get(base+'/api',headers=hdr).json()
  def tvget():return tvc.request.get(base+'/api',headers=th).json()
  def act(i,t,**kw):
   s=get(i);r=phonecs[i].request.post(base+'/api',headers=hdr,data={'type':t,'phaseId':s['phaseId'],**kw});assert r.status==200,(t,r.status,r.text());return r.json()
  for i in range(5):act(i,'join',avatar=i+1,value='Участник '+str(i+1))
  ids=[get(i)['mine'] for i in range(5)]
  rid=get()['roomInstanceId'];tv.goto(base+'/tv');p.goto(base);second.goto(base)
  second.wait_for_function('(x)=>v?.mine===x',arg=ids[1])
  act(0,'kick',targetId=ids[1]);second.wait_for_function('()=>v?.mine===null')
  second.wait_for_function('()=>window.__qaNotices.includes("Ты вышел из комнаты. Можно войти снова.")')
  assert second.evaluate('()=>v.roomInstanceId')==rid
  act(1,'join',avatar=2,value='Участник 2');assert get(1)['mine']==ids[1]
  second.wait_for_function('(x)=>v?.mine===x',arg=ids[1])
  phonecs[1].set_offline(True)
  second.wait_for_function('()=>document.querySelector("#connection").textContent.includes("потеряна")',timeout=12000)
  phonecs[1].set_offline(False)
  second.wait_for_function('()=>document.querySelector("#connection").textContent===""')
  assert second.evaluate('()=>v.roomInstanceId')==rid and second.evaluate('()=>v.mine')==ids[1]
  assert not any('перезапущен' in x for x in notices(second))
  print('NORMAL KICK + RECONNECT PASS',flush=True)
  act(0,'narration',value=False);act(0,'settings',value={'rulesGuide':False,'specialMode':'off'})
  for i in range(5):act(i,'ready',value=True)
  act(0,'start',scenarioId='05');tv.goto(base+'/tv');p.goto(base);second.goto(base)
  for _ in range(12):
   if get()['phase']=='reveal':break
   act(0,'advance',confirm=True,skipNarration=True)
  assert get()['phase']=='reveal'
  old=get();tv.wait_for_function('(x)=>v?.phaseId===x',arg=old['phaseId']);p.wait_for_function('(x)=>v?.phaseId===x',arg=old['phaseId']);second.wait_for_function('(x)=>v?.phaseId===x',arg=old['phaseId'])
  assert old['mine']==ids[0] and len(old['me']['cards'])==6;oldtoken=next(c['value'] for c in phonecs[0].cookies() if c['name']=='rb');oldcards=[c['id'] for c in old['me']['cards']];oldqr=tvget()['urls'][0]
  print('BEFORE',json.dumps({'phase':old['phase'],'gameId':old['gameId'],'roster':len(old['roster']),'mine':old['mine'],'cardCount':len(oldcards),'oldQr':oldqr}),flush=True)
  proc.kill();proc.wait(timeout=5);proc=None
  for page in [p,second,tv]:page.wait_for_function('()=>document.querySelector("#connection").textContent.includes("потеряна")',timeout=12000)
  print('OFFLINE',p.locator('#connection').inner_text(),flush=True)
  proc=spawn()
  # Existing browsers poll with pre-crash cookie+stamp, no reload.
  for page in [p,second,tv]:page.wait_for_function('()=>v?.phase==="lobby"&&v.roster.length===0',timeout=12000)
  print('RECOVERY',json.dumps({'phoneToast':p.locator('#toast').inner_text(),'tvToast':tv.locator('#toast').inner_text(),'connection':p.locator('#connection').inner_text(),'phoneMine':get()['mine'],'roster':len(tvget()['roster']),'leader':tvget()['leader'],'newQr':tvget()['urls'][0]},ensure_ascii=False),flush=True)
  for page in [p,second,tv]:page.wait_for_function('()=>window.__qaNotices.includes("Сервер перезапущен. Начните новую партию.")')
  tv.screenshot(path=str(out/'restart-tv.png'));p.screenshot(path=str(out/'restart-phone.png'))
  assert tvget()['roomInstanceId']!=rid
  newrid=tvget()['roomInstanceId']
  newtoken=next(c['value'] for c in phonecs[0].cookies() if c['name']=='rb');assert newtoken!=oldtoken;assert not get().get('me');assert get()['mine'] is None;assert tvget()['leader'] is None;assert oldqr==tvget()['urls'][0]
  # Old phase and old cookie are rejected, cannot restart privileged action.
  stale=phonecs[0].request.post(base+'/api',headers={**hdr,'Cookie':'rb='+oldtoken},data={'type':'advance','phaseId':old['phaseId'],'confirm':True})
  assert stale.status==400,(stale.status,stale.text());print('STALE DENIED',stale.text(),flush=True)
  assert len(tvget()['roster'])==0;assert not tvget()['leader']
  # Enter from previous QR with fresh authentication. Each old cookie creates a new participant.
  for i in range(5):act(i,'join',avatar=i+1,value='Участник '+str(i+1))
  newids=[get(i)['mine'] for i in range(5)];assert set(ids).isdisjoint(newids);assert tvget()['leader']==newids[0]
  act(0,'narration',value=False);act(0,'settings',value={'rulesGuide':False,'specialMode':'off'})
  for i in range(5):act(i,'ready',value=True)
  act(0,'start',scenarioId='05');new=get();assert new['gameId']!=old['gameId'];assert not errs,errs
  print('PASS restarted QR, fresh cookie, safe new game, no stale host, no old cards or private projection; JS 0',flush=True)
  for _ in range(250):
   ss=get();phase=ss['phase']
   if phase=='final':break
   if phase=='reveal':
    i=newids.index(ss['activeId']);a=get(i)
    if a['speakerStage']=='choose':
     c=next(x for x in a['me']['cards'] if not x['revealed'] and (ss['round']!=1 or x['categoryId']=='profession'));act(i,'reveal',cardId=c['id'])
    elif a['speakerStage']=='announcing':act(i,'begin-speech',skipNarration=True)
    else:act(i,'done')
   elif phase in ('vote','runoff'):
    for i in range(5):
     q=get(i)
     if q['phase'] not in ('vote','runoff'):break
     if q['me']['canVote']:act(i,'vote',targetId=next(x for x in q['candidates'] if x!=newids[i]))
    if get()['phase'] in ('vote','runoff'):act(0,'advance',confirm=True,skipNarration=True)
   else:act(0,'advance',confirm=True,skipNarration=True)
  assert get()['phase']=='final',get()['phase']
  p.wait_for_function('()=>v?.phase==="final"')
  act(0,'lobby');p.wait_for_function('()=>v?.phase==="lobby"&&v.roster.length===5')
  assert get()['roomInstanceId']==newrid and get()['mine']==newids[0]
  for i in range(5):assert get(i)['mine']==newids[i] and get(i)['roomInstanceId']==newrid
  assert sum('перезапущен' in x for x in notices(p))==1,notices(p)
  assert not errs,errs
  print('NORMAL FINISH→LOBBY PASS same room ID, same authenticated players, no restart notice',flush=True)
  b.close()
finally:
 if proc and proc.poll() is None:proc.terminate();proc.wait(timeout=5)
