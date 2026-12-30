"""Round shared-element morph: actual renderer + real engine public projections.
Tests browser geometry/identity (not multiplayer network or natural audio).
Run: QA_CHROME=/path/to/chromium python bunker-party/tv-round-morph.test.py
"""
import json,os,pathlib,subprocess,threading,time
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(os.environ.get('ROOT',str(pathlib.Path(__file__).resolve().parents[1]))).resolve()
GEN=r'''
import {table,step} from './bunker-party/demo.mjs';
let parties=[];for(const n of [5,16])for(const winter of [false,true]){
 const t=table(n,{newYear:winter,audience:'family',specialMode:'abilities'},42),states=[];
 for(let i=0;i<400;i++){const d=t.show();states.push({...d,tv:true,mine:null,leader:'p1',roomInstanceId:'morph-'+n+'-'+winter,stamp:'morph-'+n+'-'+winter+'-'+i,narrator:{enabled:false},narration:{enabled:false,state:'off'}});if(d.phase==='vote')break;if(t.g.phase==='reveal'&&t.g.speakerStage==='choose'){const p=t.g.players.find(p=>p.id===t.g.activeId),c=p.cards.find(c=>!c.revealed&&(t.g.round!==1||c.categoryId==='profession'));t.send(p.id,'reveal',{cardId:c.id,announceCard:true});}else step(t)}
 parties.push({n,winter,initial:states[0],round:states.find(x=>x.phase==='round'),vote:states.find(x=>x.phase==='vote'),choose:states.find(x=>x.phase==='reveal'&&x.speakerStage==='choose'),announce:states.find(x=>x.phase==='reveal'&&x.speakerStage==='announcing'),speak:states.find(x=>x.phase==='reveal'&&x.speakerStage==='speaking')});
}console.log(JSON.stringify(parties));
'''
parties=json.loads(subprocess.check_output(['node','--input-type=module','-e',GEN],cwd=ROOT,text=True))
class H(SimpleHTTPRequestHandler):
 def __init__(self,*x,**k):super().__init__(*x,directory=str(ROOT/'bunker-party/public'),**k)
 def do_GET(self):
  path=self.path.split('?')[0]
  if path=='/tv':self.path='/index.html'
  elif path in ('/new/style.css','/new/phone.css'):self.path=path[4:]
  return super().do_GET()
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start();URL=f'http://127.0.0.1:{srv.server_port}'
REPORT=pathlib.Path(os.environ.get('QA_REPORT','/tmp/shlyuz-round-morph-report.json'))
rows=[];fails=[]
# Wait for exact element identity, compute the target's layout rectangle even while hidden.
SAMPLER='''()=>{const r=e=>{if(!e)return null;let b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]},vis=e=>!!e&&getComputedStyle(e).visibility!=='hidden'&&Number(getComputedStyle(e).opacity)>0;const n=document.querySelector('[data-morph-part="number"]'),b=document.querySelector('[data-morph-part="badge"]'),nt=document.querySelector('.broadcast-roundno strong'),bt=document.querySelector('.broadcast-roundno .broadcast-insignia');return {number:r(n),badge:r(b),numberTarget:r(nt),badgeTarget:r(bt),numberIdentity:n===window.__morphNumber,badgeIdentity:b===window.__morphBadge,numberTargetVisible:vis(nt),badgeTargetVisible:vis(bt),numberVisible:vis(n),badgeVisible:vis(b),overlay:!!document.querySelector('.broadcast-cinematic'),layer:!!document.querySelector('.broadcast-morph-layer'),marker:document.body.dataset.cinematicMorph||'',sourceNumberPresent:vis(document.querySelector('.broadcast-cinematic .cinematic-round-number')),sourceBadgePresent:vis(document.querySelector('.broadcast-cinematic .cinematic-mark img'))}}'''
def center(rect):return [rect[0]+rect[2]/2,rect[1]+rect[3]/2]
def dist(a,b):return ((a[0]-b[0])**2+(a[1]-b[1])**2)**.5
def assertm(condition,msg):
 if not condition:raise AssertionError(msg)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
  for party in parties:
   for reduced in [False,True]:
    n,winter=party['n'],party['winter'];w,h=(1920,1080) if n==16 else (1280,720);context=browser.new_context(viewport={'width':w,'height':h},reduced_motion='reduce' if reduced else 'no-preference');p=context.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));state={}
    def feed(s):
     state.clear();state.update(s);now=int(time.time()*1000);state.update(urls=[URL],serverNow=now,clock=now,audioSettings={'muted':True,'master':95,'music':80,'ambience':0,'sfx':100,'voice':100});
     if state.get('deadline'):state['deadline']=now+20000
    def api(route):
     if route.request.method!='GET':route.fulfill(status=403);return
     route.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False))
    def apply(s,direct=False):
     feed(s)
     if direct:p.evaluate('d=>{v=d;render(false)}',state)
     p.wait_for_function("x=>typeof v!=='undefined'&&v?.stamp===x",arg=s['stamp'],timeout=6000)
     p.wait_for_function("()=>document.getElementById('theme-style')?.sheet!==null",timeout=6000)
    def fresh(tag):return {**party['round'],'phaseId':party['round']['phaseId']+tag,'stamp':'morph-'+tag}
    def clean():return p.evaluate(SAMPLER)
    try:
     p.route('**/api*',api);feed(party['initial']);p.goto(URL+'/tv');p.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp&&document.getElementById('theme-style')?.sheet!==null");p.evaluate('()=>document.fonts.ready')
     apply(party['round'])
     if reduced:
      p.wait_for_timeout(2000);q=clean();assertm(not q['overlay'] and not q['layer'] and not q['marker'] and q['numberTargetVisible'] and q['badgeTargetVisible'],('reduced mode',q));rows.append({'n':n,'winter':winter,'reduced':True,'final':q});continue
     p.wait_for_function("()=>document.querySelector('.cinematic-round-number')&&document.querySelector('.broadcast-cinematic .cinematic-mark img')");p.wait_for_timeout(650)
     source=p.evaluate('''()=>{window.__morphNumber=document.querySelector('.cinematic-round-number');window.__morphBadge=document.querySelector('.broadcast-cinematic .cinematic-mark img');let r=e=>{let b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]};return {number:r(__morphNumber),badge:r(__morphBadge)}}''')
     p.wait_for_function("()=>document.querySelector('[data-morph-part=number]')&&document.querySelector('[data-morph-part=badge]')",timeout=3500)
     samples=[]
     for _ in range(13):
      q=clean()
      if not q['layer']:break
      samples.append(q);p.wait_for_timeout(35)
     assertm(len(samples)>=3,('insufficient morph frame measurements',samples))
     for part in ('number','badge'):
      a=samples[0];z=samples[-1];target=part+'Target';ident=part+'Identity';vis=part+'Visible';tvis=part+'TargetVisible';present='source'+part.capitalize()+'Present';
      assertm(all(q[ident] and q[vis] and not q[tvis] and not q[present] for q in samples),('clone/duplicate/hidden shared element',part,samples))
      origin=center(source[part]);destination=center(z[target]);total=dist(origin,destination)
      assertm(total>35,('round shared object did not substantially change position',part,total));assertm(dist(center(a[part]),origin)<max(45,total*.30),('morph start jumps',part,a,source));assertm(dist(center(z[part]),destination)<dist(center(a[part]),destination)*.65,('morph does not approach target',part,a,z));
      # Both geometry movement and resizing are visual, not fade substitutions.
      assertm(dist(center(a[part]),center(z[part]))>20,('static shared object',part,a,z))
     p.wait_for_function("()=>!document.querySelector('.broadcast-morph-layer')&&!document.querySelector('.broadcast-cinematic')",timeout=3500);settled=clean();assertm(settled['numberTargetVisible'] and settled['badgeTargetVisible'] and not settled['marker'],('shared elements do not settle',settled))
     # A revealed profession image follows the same original-node geometry contract.
     apply(party['choose']);apply(party['announce']);p.wait_for_function("()=>document.querySelector('.broadcast-cinematic[data-cinematic-kind=card-open] .cinematic-mark img')");p.wait_for_timeout(500)
     card_source=p.evaluate('''()=>{let e=window.__morphCard=document.querySelector('.broadcast-cinematic .cinematic-mark img'),b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]}''')
     p.wait_for_function("()=>document.querySelector('[data-morph-part=card]')",timeout=3500)
     card_samples=[]
     for _ in range(8):
      q=p.evaluate('''()=>{const r=e=>{if(!e)return null;let b=e.getBoundingClientRect();return[b.x,b.y,b.width,b.height]},vis=e=>!!e&&getComputedStyle(e).visibility!=='hidden'&&Number(getComputedStyle(e).opacity)>0,a=document.querySelector('[data-morph-part=card]'),b=document.querySelector('.broadcast-card.unsealed .broadcast-art img');return {card:r(a),target:r(b),identity:a===window.__morphCard,visible:vis(a),targetVisible:vis(b),sameAsset:a?.src===b?.src}}''')
      if not q['card']:break
      card_samples.append(q);p.wait_for_timeout(35)
     assertm(len(card_samples)>=2 and all(q['identity'] and q['visible'] and not q['targetVisible'] and q['sameAsset'] for q in card_samples),('card morph identity/visibility',card_samples));assertm(dist(center(card_samples[0]['card']),center(card_source))<60,('card jumps',card_source,card_samples[0]));assertm(dist(center(card_samples[-1]['card']),center(card_samples[-1]['target']))<dist(center(card_samples[0]['card']),center(card_samples[0]['target']))*.75,('card does not approach target',card_samples));
     apply(party['speak'],direct=True);p.wait_for_timeout(80);assertm(not clean()['layer'] and not clean()['overlay'],('card morph blocks speech',clean()))
     # Rapid transition while morph nodes are active: the authoritative vote is visible immediately.
     for event in ('vote','pause'):
      f=fresh(event);apply(f,direct=True);p.wait_for_function("()=>document.querySelector('.broadcast-morph-layer')",timeout=3500)
      if event=='vote':apply({**party['vote'],'stamp':'morph-fast-vote'},direct=True)
      else:apply({**f,'paused':True,'stamp':'morph-fast-pause'},direct=True)
      p.wait_for_timeout(80);q=clean();assertm(not q['layer'] and not q['overlay'] and not q['marker'],('stale morph on '+event,q))
      if event=='vote':assertm(p.locator('#timer').inner_text().strip(),('vote timer missing',q))
      else:apply({**f,'stamp':'morph-resume'},direct=True);p.wait_for_timeout(80);q=clean();assertm(not q['layer'] and not q['overlay'],('resume replayed morph',q))
     rows.append({'n':n,'winter':winter,'reduced':False,'source':source,'samples':samples,'settled':settled,'cardSamples':card_samples})
    except Exception as e:fails.append({'n':n,'winter':winter,'reduced':reduced,'error':str(e)});print('FAIL',str(e)[:1000],flush=True)
    finally:
     fails.extend({'n':n,'winter':winter,'reduced':reduced,'JS':x} for x in err);context.close();print('Morph context',n,winter,reduced,'pass rows',len(rows),'failures',len(fails),flush=True)
  browser.close()
finally:
 srv.shutdown();REPORT.write_text(json.dumps({'rows':rows,'failures':fails},ensure_ascii=False,indent=2));print('Rows',len(rows),'failures',len(fails));print(*fails[:12],sep='\n')
if fails:raise SystemExit(1)
