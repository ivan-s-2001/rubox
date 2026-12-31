"""Real 16-player vote projected into browser; verify keyboard-focus safe area.
The vote is captured from a disposable local game, then replayed so the
30-second ballot deadline cannot race the three viewport checks.
"""
import json,os,subprocess,time,socket
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
repo=Path(os.environ.get('ROOT',Path(__file__).resolve().parents[1])).resolve();out=Path(os.environ.get('OUT',str(repo/'qa/focus-scroll')));out.mkdir(parents=True,exist_ok=True)
port=int(os.environ.get('QA_PORT','8905'));base=f'http://127.0.0.1:{port}';hdr={'X-Screen':'mobile','Origin':base};cmd=f'import {{startServer}} from "./bunker-party/runtime.mjs";const s=await startServer({{port:{port},root:{json.dumps(str(repo/"bunker-party/public"))},ip:"127.0.0.1",voiceConfig:null,narratorSelector:null}});process.stdin.resume();'

def spawn():
 with socket.socket() as sock:
  sock.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1);sock.bind(('127.0.0.1',port))
 p=subprocess.Popen(['node','--input-type=module','-e',cmd],cwd=repo,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT,stdin=subprocess.PIPE)
 try:
  for _ in range(120):
   assert p.poll() is None,'test child failed'
   try:
    if urlopen(base+'/',timeout=.5).status==200:return p
   except OSError:time.sleep(.1)
  raise AssertionError('test child unavailable')
 except BaseException:
  if p.poll() is None:p.kill();p.wait(timeout=5)
  raise

def vote_fixture(pw,open_vote):
 cs=[pw.request.new_context(extra_http_headers=hdr) for _ in range(16)]
 try:
  def get(i=0):return cs[i].get(base+'/api').json()
  def act(i,t,**kw):
   r=cs[i].post(base+'/api',data={'type':t,'phaseId':get(i)['phaseId'],**kw});assert r.status==200,(t,r.status,r.text());return r.json()
  ids=[act(i,'join',avatar=i+1,value=('МаксимальноДлинноеИмя15' if i==15 else f'Участник {i+1:02d}'))['mine'] for i in range(16)]
  act(0,'narration',value=False);act(0,'settings',value={'anonymousVote':not open_vote,'storyMode':False,'audience':'family','rulesGuide':False,'specialMode':'off','pace':'standard'})
  for i in range(16):act(i,'ready',value=True)
  act(0,'start',scenarioId='05')
  for _ in range(150):
   s=get();phase=s['phase']
   if phase=='vote':break
   if phase=='reveal':
    i=ids.index(s['activeId']);a=get(i)
    if s['speakerStage']=='choose':
     c=next(x for x in a['me']['cards'] if not x['revealed'] and (s['round']!=1 or x['categoryId']=='profession'));act(i,'reveal',cardId=c['id'])
    elif s['speakerStage']=='announcing':act(i,'begin-speech',skipNarration=True)
    else:act(i,'done')
   else:act(0,'advance',confirm=True,skipNarration=True)
  s=get();assert s['phase']=='vote' and s['me']['canVote'] and len(s['candidates'])==16
  return s
 finally:
  for c in cs:c.dispose()

with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']);results=[];errors=[]
 for open_vote in [False,True]:
  proc=spawn()
  try:
   payload=vote_fixture(pw,open_vote)
   for w,h,motion in [(320,568,'no-preference'),(375,667,'reduce'),(844,390,'reduce')]:
    ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion=motion);p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)))
    ctx.route('**/api*',lambda r:r.fulfill(status=204,body='') if '?' in r.request.url else r.fulfill(status=200,content_type='application/json',body=json.dumps(payload,ensure_ascii=False)))
    p.goto(base);p.wait_for_function('()=>v?.phase==="vote"');p.wait_for_timeout(500)
    buttons=p.locator('[data-key^="vote:"]:visible');bad=[];assert buttons.count()==15
    for i in range(buttons.count()):
     e=buttons.nth(i);e.focus();p.wait_for_timeout(75)
     q=e.evaluate('''e=>{let r=e.getBoundingClientRect();const test=(x,y)=>e.contains(document.elementFromPoint(x,y));let pts=[[r.x+r.width/2,r.y+2],[r.x+r.width/2,r.y+r.height-2],[r.x+r.width/2,r.y+r.height/2]];return {label:e.getAttribute('aria-label'),rect:{x:r.x,y:r.y,w:r.width,h:r.height},focus:e.matches(':focus'),visible:pts.map(([x,y])=>test(x,y)),outline:getComputedStyle(e).outlineStyle}}''')
     if not all(q['visible']) or not q['focus'] or q['outline']=='none':bad.append(q)
    state={'openVote':open_vote,'w':w,'h':h,'motion':motion,'count':buttons.count(),'obscured':bad,'overflow':p.evaluate('()=>document.documentElement.scrollWidth>innerWidth+1'),'runningAnimations':p.evaluate('()=>document.getAnimations().filter(x=>x.playState==="running").length')};results.append(state);print(json.dumps(state,ensure_ascii=False),flush=True);p.screenshot(path=str(out/f'{"open" if open_vote else "anonymous"}-{w}-last-focus.png'));ctx.close();assert not bad and not state['overflow'],state
    if motion=='reduce':assert state['runningAnimations']==0,state
  finally:
   if proc.poll() is None:proc.terminate();proc.wait(timeout=5)
 assert not errors,errors;(out/'report.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));b.close()
print('PASS: 90 actual browser-focus targets; anonymous and open, 320/375/landscape, reduced motion',flush=True)
