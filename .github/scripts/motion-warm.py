"""Warm route & render-work budget, actual public game fixtures and TV entry.
Default Chromium compositor versus forced SwiftShader diagnostic;
neither is a physical-user display performance guarantee."""
import json,os,pathlib,subprocess,threading,time
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]/'bunker-party'
N=int(os.environ.get('PLAYERS','16'));W,H=map(int,os.environ.get('VIEWPORT','1280x720').split('x'))
src=(ROOT/'asset-perf-fixtures.mjs').read_text().replace('length:16','length:'+str(N))
start="send(host,'start',{scenarioId:'05',seed:'asset-perf'});"
src=src.replace(start,'').replace('for(let tick=0;tick<800;tick++){',"keep('lobby',view(s));\n"+start+"\nfor(let tick=0;tick<800;tick++){")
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
args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']
scenes=['lobby','catastrophe','shelter-map','card-reveal','story-ballot','story-results','expulsion-ballot','elimination','final']
try:
 with sync_playwright() as pw:
  for backend in ('native-default','swiftshader'):
   launch=args+(['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if backend=='swiftshader' else [])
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
    feed(FRAMES['lobby']);page.goto(URL+'/tv?motion='+tier);page.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp");page.locator('.approved-stage').wait_for();page.evaluate('()=>document.fonts.ready')
    cdp=page.context.new_cdp_session(page);cdp.send('Performance.enable')
    metrics=lambda:{m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
    for scene in scenes:
     if scene!='lobby':
      feed(FRAMES[scene]);transition=page.evaluate("""d=>{v=d;const t=performance.now();render(false);const afterRender=performance.now();document.querySelector('.approved-stage').getBoundingClientRect();return {renderMs:afterRender-t,styleLayoutReadMs:performance.now()-afterRender}}""",state)
     else:transition=None
     before=metrics()
     result=page.evaluate("""()=>new Promise(resolve=>{let start=performance.now(),last=0,d=[],first=null;function frame(now){if(last===0)first=now-start;else d.push(now-last);last=now;if(now-start<1500)requestAnimationFrame(frame);else{d.sort((a,b)=>a-b);const q=p=>d.length?d[Math.min(d.length-1,Math.floor(d.length*p))]:null;resolve({firstWaitMs:first,frames:d.length,median:q(.5),p95:q(.95),max:q(1),worstOver8ms:d.filter(x=>x>8.34).length,elapsed:now-start})}}requestAnimationFrame(frame)})""")
     after=metrics()
     totals={k:round((after[k]-before.get(k,0))*1000,3) for k in ['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration']}
     repeat=page.evaluate("""()=>{const times=[],style=[];for(let i=0;i<8;i++){const t=performance.now();render(false);let mid=performance.now();document.querySelector('.approved-stage').getBoundingClientRect();times.push(mid-t);style.push(performance.now()-mid);}times.sort((a,b)=>a-b);style.sort((a,b)=>a-b);return{mainRenderMedian:times[4],mainRenderMax:times[7],layoutReadMedian:style[4],layoutReadMax:style[7],renderOver8ms:times.filter(x=>x>8.33).length}}""")
     row={'players':N,'viewport':[W,H],'backend':backend,'tier':tier,'scene':scene,'transitionMainWork':transition,'raf':result,'mainThreadTotalsMs':totals,'mainThreadTaskMsPerCallback':round(totals['TaskDuration']/max(1,result['frames']),3),'sameSnapshotWork':repeat}
     out.append(row);print(json.dumps(row),flush=True)
     # Hold an actual visual frame before next scene so warm-up is not fabricated.
     page.wait_for_timeout(700)
    page.close()
   browser.close()
finally:
 srv.shutdown();(ROOT.parent/f'motion-warm-{N}-{W}.json').write_text(json.dumps({'method':'actual ordered fixture game views, browser-default or forced software; normal rAF; render/style-layout main work separate from display cadence; 8.33ms is a theoretical 120 Hz budget','rows':out,'errors':errors},indent=2))
assert not errors,errors[:5]
