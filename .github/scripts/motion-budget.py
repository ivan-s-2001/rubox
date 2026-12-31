"""Actual live Chromium renderer loop. Uncapped is a diagnostic only, never a shipped flag or physical 120Hz claim."""
import json,os,pathlib,subprocess,threading,time
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]/'bunker-party'
N=int(os.environ.get('PLAYERS','16'));W,H=map(int,os.environ.get('VIEWPORT','1280x720').split('x'))
src=(ROOT/'asset-perf-fixtures.mjs').read_text().replace('length:16','length:'+str(N))
FRAMES=json.loads(subprocess.check_output(['node','--input-type=module','-e',src],cwd=ROOT,text=True))
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*x,**k):super().__init__(*x,directory=str(ROOT/'public'),**k)
 def do_GET(self):
  if self.path.split('?')[0] in ('/','/tv'): self.path='/index.html'
  try:super().do_GET()
  except (BrokenPipeError,ConnectionResetError):pass
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=srv.serve_forever,daemon=True).start();URL=f'http://127.0.0.1:{srv.server_port}'
out=[];errors=[]
report=ROOT.parent/f'motion-budget-{N}-{W}.json'
def save(complete=False):
 report.write_text(json.dumps({'method':'actual headless Chromium, SwiftShader, normal rAF or diagnostic uncapped; NOT physical 120 Hz FPS; 8.33ms is a target budget only','rows':out,'errors':errors,'complete':complete},indent=2))
args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
scenes=['story-ballot','story-results','expulsion-ballot','elimination','final']
def summarize(js):
 return js
try:
 with sync_playwright() as pw:
  for cadence in ('normal','uncapped'):
   launch=args+(['--disable-frame-rate-limit','--disable-gpu-vsync','--run-all-compositor-stages-before-draw'] if cadence=='uncapped' else [])
   browser=pw.chromium.launch(args=launch)
   for tier in ('light','full'):
    page=browser.new_page(viewport={'width':W,'height':H},device_scale_factor=1,reduced_motion='no-preference')
    page.add_init_script("(()=>{const orig=window.setInterval;window.setInterval=function(f,ms,...a){return [150,550].includes(ms)?0:orig.call(this,f,ms,...a)}})()")
    state={}
    def feed(s):
     now=int(time.time()*1000);state.clear();state.update(s);state.update(urls=[URL],clock=now,serverNow=now,audioSettings={'muted':True,'master':95,'music':80,'ambience':0,'sfx':100,'voice':100})
     if state.get('deadline'):state['deadline']=now+90000
    page.route('**/api*',lambda route:route.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False)) if route.request.method=='GET' else route.fulfill(status=403))
    page.on('pageerror',lambda e:errors.append(str(e)))
    feed(FRAMES['story-ballot']);nav=time.perf_counter();page.goto(URL+'/tv?motion='+tier);page.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp");page.locator('.approved-stage').wait_for();page.evaluate('()=>document.fonts.ready')
    coldMs=round((time.perf_counter()-nav)*1000,1)
    cdp=page.context.new_cdp_session(page);cdp.send('Performance.enable')
    metrics=lambda:{m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
    # Start measuring immediately on cold initial ballot (no synthetic static screenshot).
    for scene in scenes:
     if scene!='story-ballot':
      feed(FRAMES[scene]);page.evaluate('d=>{v=d;render(false)}',state)
      page.locator('.approved-stage').wait_for()
     before=metrics()
     result=page.evaluate("""()=>new Promise(resolve=>{const el=document.querySelector('.approved-stage'),a=el.getAnimations({subtree:true});let d=[],start=performance.now(),last=start,count=0,paintGaps=0;function frame(now){d.push(now-last);last=now;count++;if(now-start<1200){requestAnimationFrame(frame)}else{const first=d.shift();d.sort((a,b)=>a-b);const q=p=>d.length?d[Math.min(d.length-1,Math.floor(d.length*p))]:null;resolve({firstWait:first,frames:d.length,median:q(.5),p95:q(.95),max:q(1),over8ms:d.filter(x=>x>8.34).length,over16ms:d.filter(x=>x>16.8).length,elapsed:now-start,animations:a.length,nodes:el.querySelectorAll('*').length,motion:el.dataset.motion})}}requestAnimationFrame(frame)})""")
     after=metrics();deltas={k:round((after[k]-before.get(k,0))*1000 if k.endswith('Duration') else after[k]-before.get(k,0),3) for k in ['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration','LayoutCount','RecalcStyleCount'] if k in after}
     repeat=page.evaluate("""()=>{let t=[],m=0;const node=document.querySelector('.approved-shot'),w=new MutationObserver(()=>{});w.observe(node,{subtree:true,attributes:true,childList:true,characterData:true});for(let i=0;i<8;i++){const start=performance.now();render(false);t.push(performance.now()-start);m+=w.takeRecords().length;}w.disconnect();t.sort((a,b)=>a-b);return{median:t[4],max:t[7],mutations:m,retained:document.querySelector('.approved-shot')===node}}""")
     row={'players':N,'viewport':[W,H],'cadence':cadence,'tier':tier,'scene':scene,'coldReadyMs':coldMs if scene=='story-ballot' else None,'raf':result,'browserMetrics':deltas,'sameSnapshotRender':repeat}
     out.append(row);save();print(json.dumps(row),flush=True)
    page.close()
   browser.close()
finally:
 srv.shutdown();save(len(out)==20 and not errors)
assert not errors,errors[:5]
assert len(out)==20, f'Incomplete benchmark: {len(out)}/20 measurements'
