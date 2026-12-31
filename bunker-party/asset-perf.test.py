"""Reproducible CPU/headless Chromium asset benchmark; NOT physical-device FPS.
Real engine views, actual /tv entrypoint, no simulated GPU claim.
QA_CHROME=/path/to/chrome-headless-shell python asset-perf.test.py
"""
import json, os, pathlib, subprocess, threading, time, statistics
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent
FRAMES=json.loads(subprocess.check_output(['node','asset-perf-fixtures.mjs'],cwd=ROOT,text=True))
class H(SimpleHTTPRequestHandler):
 def __init__(self,*x,**k):super().__init__(*x,directory=str(ROOT/'public'),**k)
 def do_GET(self):
  if self.path.split('?')[0] in ('/','/tv'): self.path='/index.html'
  elif self.path.split('?')[0] in ('/new/style.css','/new/phone.css'): self.path=self.path[4:]
  try:super().do_GET()
  except (BrokenPipeError,ConnectionResetError):pass
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start();URL=f'http://127.0.0.1:{srv.server_port}'
out=[];errors=[]
args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']
if os.environ.get('QA_SWIFTSHADER','1')=='1':args+=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
scenes=os.environ.get('QA_SCENES',','.join(FRAMES)).split(',')
sizes=[tuple(map(int,s.split('x'))) for s in os.environ.get('QA_SIZES','1280x720,1920x1080').split(',')]
sample=int(os.environ.get('QA_SAMPLE_MS','1500'))
rerenders=int(os.environ.get('QA_RENDERS','8'))
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=args)
  for w,h in sizes:
   page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=1,reduced_motion='no-preference')
   page.add_init_script("(()=>{const orig=window.setInterval;window.setInterval=function(f,ms,...a){return ms===550?0:orig.call(this,f,ms,...a)}})()")
   state={}
   def feed(s):
    now=int(time.time()*1000);state.clear();state.update(s);state.update(urls=[URL],clock=now,serverNow=now,audioSettings={'muted':True,'master':95,'music':80,'ambience':0,'sfx':100,'voice':100})
    if state.get('deadline'):state['deadline']=now+90000
   page.route('**/api*',lambda route:route.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False)) if route.request.method=='GET' else route.fulfill(status=403))
   page.on('pageerror',lambda e:errors.append(str(e)))
   feed(FRAMES[scenes[0]]);page.goto(URL+'/tv');page.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp");page.evaluate('()=>document.fonts.ready')
   cdp=page.context.new_cdp_session(page);cdp.send('Performance.enable')
   metrics=lambda:{m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
   for scene in scenes:
    feed(FRAMES[scene]);page.evaluate('d=>{v=d;render(false)}',state);page.locator('.approved-stage').wait_for()
    page.wait_for_timeout(1750)
    static=page.evaluate("""()=>{const el=document.querySelector('.approved-stage'),all=[...el.querySelectorAll('*')],anims=el.getAnimations({subtree:true});return {nodes:all.length,animations:anims.length,running:anims.filter(a=>a.playState==='running').length,infinite:anims.filter(a=>a.effect.getTiming().iterations===Infinity).length,activeNames:Object.fromEntries([...new Set(anims.filter(a=>a.playState==='running').map(a=>a.animationName))].map(n=>[n,anims.filter(a=>a.playState==='running'&&a.animationName===n).length]))}}""")
    before=metrics();wall=time.perf_counter()
    raf=page.evaluate("""ms=>new Promise(resolve=>{let start=performance.now(),last=start,d=[];function f(now){d.push(now-last);last=now;if(now-start<ms)requestAnimationFrame(f);else{const first=d.shift();d.sort((a,b)=>a-b);resolve({frames:d.length,firstWaitMs:first,median:d.length?d[Math.floor(d.length/2)]:null,p95:d.length?d[Math.floor(d.length*.95)]:null,max:d.at(-1)??null,elapsed:now-start})}}requestAnimationFrame(f)})""",sample)
    after=metrics();idle={k:round((after[k]-before.get(k,0))*1000 if k.endswith('Duration') else after[k]-before.get(k,0),3) for k in ['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration','LayoutCount','RecalcStyleCount'] if k in after}
    perf=page.evaluate("""n=>{const el=document.querySelector('.approved-shot'),times=[],observer=new MutationObserver(()=>{});observer.observe(el,{subtree:true,attributes:true,childList:true,characterData:true});let mutations=0;for(let i=0;i<n;i++){let t=performance.now();render(false);times.push(performance.now()-t);mutations+=observer.takeRecords().length;}observer.disconnect();times.sort((a,b)=>a-b);return{times,median:times[Math.floor(times.length/2)],max:times.at(-1),mutations,retained:document.querySelector('.approved-shot')===el}}""",rerenders)
    row={'viewport':[w,h],'scene':scene,'static':static,'raf':raf,'idle':idle,'steadyPoll':perf}
    out.append(row);print(w,scene,static['nodes'],static['running'],'raf',round(raf['median'],1) if raf['median'] is not None else 'n/a',round(raf['p95'],1) if raf['p95'] is not None else 'n/a','poll',round(perf['median'],2),'mut',perf['mutations'],flush=True)
   page.close()
  browser.close()
finally:
 srv.shutdown();pathlib.Path(os.environ.get('QA_REPORT','/tmp/shlyuz-asset-perf.json')).write_text(json.dumps({'method':'headless Chromium; CSS animations enabled; no network latency; repeat render on same actual public snapshot; software rendering requested','sampleMs':sample,'rerenders':rerenders,'rows':out,'errors':errors},ensure_ascii=False,indent=2))
assert not errors,errors[:5]
