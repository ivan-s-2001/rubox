"""Actual renderer with public snapshots from real engine ops. API intercepted
for deterministic presentation only; NOT a live HTTP command or natural audio test."""
import argparse,json,os,threading,subprocess,time
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
W=Path(__file__).resolve().parent
ROOT=Path(os.environ.get('ROOT',W.parent)).resolve()
port=int(os.environ.get('QA_PORT','8902'));URL=f'http://127.0.0.1:{port}'
p=argparse.ArgumentParser();p.add_argument('--all',action='store_true');p.add_argument('--queue',action='store_true');p.add_argument('--selector',default=os.environ.get('TAKEOVER_SELECTOR','.broadcast-ability[data-ability-id]'));a=p.parse_args();sel=a.selector
f=json.loads(subprocess.check_output(['node',str(W/'tv-ability-fixtures.mjs')],env={**os.environ,'ROOT':str(ROOT)}))
class H(SimpleHTTPRequestHandler):
 def __init__(self,*x,**k):super().__init__(*x,directory=str(ROOT/'bunker-party/public'),**k)
 def do_GET(self):
  if self.path.split('?')[0]=='/tv':self.path='/index.html'
  return super().do_GET()
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',port),H);threading.Thread(target=srv.serve_forever,daemon=True).start();rows=[];fail=[]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage']);ctx=b.new_context(viewport={'width':1280,'height':720},reduced_motion='reduce');page=ctx.new_page();err=[];page.on('pageerror',lambda e:err.append(str(e)));state={}
  def feed(st):
   state.clear();state.update(st);state['urls']=[URL];state['serverNow']=int(time.time()*1000);state['audioSettings']={'muted':True,'master':95,'music':80,'ambience':0,'sfx':100,'voice':100,'voiceSpace':66}
  def api(route):
   if route.request.method!='GET':fail.append(('TV unexpectedly sent action',route.request.post_data));route.fulfill(status=403);return
   route.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False))
  page.route('**/api*',api);feed(f['cases'][0]['before']);page.goto(URL+'/tv');page.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='discussion'")
  def seen(snapshot):
   feed(snapshot);page.wait_for_function("x=>typeof v!=='undefined'&&v?.stamp===x",arg=snapshot['stamp'],timeout=6000)
  cases=f['cases'] if a.all else list({(x['n'],x['op']):x for x in reversed(f['cases'])}.values())
  for x in cases:
   seen(x['before']);page.wait_for_timeout(100);assert not page.locator(sel).count(),('historical overlay before event',x['kind']);seen(x['after']);id=x['event']['id'];page.wait_for_function('([s,id])=>[...document.querySelectorAll(s)].some(e=>e.dataset.abilityId===id)',arg=[sel,id],timeout=6000)
   for width,height in [(1280,720),(1920,1080)]:
    page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(60)
    q=page.evaluate('''([s,id])=>{const es=[...document.querySelectorAll(s)].filter(e=>e.dataset.abilityId===id),e=es[0],r=e?.getBoundingClientRect(),stage=document.querySelector('.broadcast-stage')?.getBoundingClientRect();return {count:es.length,ratio:r&&stage?r.width*r.height/(stage.width*stage.height):0,rect:r?[r.left,r.top,r.right,r.bottom]:[],text:e?.innerText||'',scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],motions:document.getAnimations().length,apiPhase:v.phase}}''', [sel,id]);rows.append({'n':x['n'],'kind':x['kind'],'op':x['op'],'W':width,**q})
    if q['count']!=1:fail.append((x['kind'],width,'duplicate authoritative overlay',q['count']))
    if x['op'] not in ['peek','reserve'] and q['ratio']<.65:fail.append((x['kind'],width,'not full-stage',q['ratio']))
    if q['scroll'][0]>width+1 or q['scroll'][1]>height+2 or (q['rect'] and (q['rect'][0]<-2 or q['rect'][1]<-2 or q['rect'][2]>width+2 or q['rect'][3]>height+2)):fail.append((x['kind'],width,'overflow',q['rect'],q['scroll']))
    if q['motions']:fail.append((x['kind'],width,'reduced motion animates',q['motions']))
    if q['apiPhase']!='discussion':fail.append((x['kind'],width,'TV preempted real engine phase',q['apiPhase']))
    if x['event']['title'].casefold() not in q['text'].casefold():fail.append((x['kind'],width,'missing exact title'))
    if 'inspectedCards' in q['text']:fail.append((x['kind'],width,'private payload leakage'))
  if a.queue:
   q=f['queue'];seen(q['before']);page.evaluate('''s=>{window.__shown=[];window.__watch=setInterval(()=>{let e=document.querySelector(s),id=e?.dataset.abilityId;if(id&&__shown.at(-1)!==id)__shown.push(id)},30)}''',sel)
   seen(q['after']);page.wait_for_function('()=>__shown.length>=1');seen(q['paused']);before=page.evaluate('()=>__shown.length');page.wait_for_timeout(3500);during=page.evaluate('()=>__shown.length')
   if during>before:fail.append(('queue','drained new effect during pause',before,during))
   seen(q['resumed']);expected=[e['id'] for e in q['after']['abilityEvents']];page.wait_for_function('n=>__shown.length>=n',arg=len(expected),timeout=40000);actual=page.evaluate('()=>__shown');page.evaluate('()=>clearInterval(__watch)')
   if actual!=expected:fail.append(('queue','not exact FIFO',expected,actual))
   page.reload();page.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp==='resumed'");page.wait_for_timeout(200)
   for e in page.locator(sel).all():
    r=e.bounding_box();stage=page.locator('.broadcast-stage').bounding_box()
    if r and stage and r['width']*r['height']>=.65*stage['width']*stage['height']:fail.append(('reload','historical full-stage takeover replayed'))
  fail+=err;b.close()
finally:
 srv.shutdown();(Path(os.environ.get('QA_REPORT','/tmp/shlyuz-ability-takeover-report.json'))).write_text(json.dumps({'root':str(ROOT),'selector':sel,'rows':rows,'failures':fail},ensure_ascii=False,indent=2));print('layout rows',len(rows),'failures',len(fail));print(*fail[:15],sep='\n')
if fail:raise SystemExit(1)
