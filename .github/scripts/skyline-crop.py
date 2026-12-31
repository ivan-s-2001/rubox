"""A/B exact screen-space crop of the 2900px sun-ray layer. No shipped game changes."""
import json,os,pathlib,subprocess,threading,time
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops,ImageStat
ROOT=pathlib.Path(__file__).resolve().parents[2]/'bunker-party'
N=int(os.environ.get('PLAYERS','16'));W,H=1920,1080
OUT=ROOT.parent/f'skyline-proof-{N}';OUT.mkdir(exist_ok=True)
src=(ROOT/'asset-perf-fixtures.mjs').read_text().replace('length:16','length:'+str(N))
FRAMES=json.loads(subprocess.check_output(['node','--input-type=module','-e',src],cwd=ROOT,text=True))
code=(ROOT/'public'/'approved-prototype.js').read_text()
old="disc(1180,319,2900,2900,'repeating-conic-gradient(transparent 0deg 4deg,#ffde7b30 5deg 10deg)','')"
new="box(0,0,1600,900,'background:repeating-conic-gradient(at 1180px 319px,transparent 0deg 4deg,#ffde7b30 5deg 10deg);')"
assert code.count(new)==1
original=code.replace(new,old)
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*x,**k):super().__init__(*x,directory=str(ROOT/'public'),**k)
 def do_GET(self):
  if self.path.split('?')[0] in ('/','/tv'): self.path='/index.html'
  try:super().do_GET()
  except (BrokenPipeError,ConnectionResetError):pass
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=srv.serve_forever,daemon=True).start();URL=f'http://127.0.0.1:{srv.server_port}'
out=[];errors=[]
args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=args)
  for variant in ('original','crop'):
   for mode in ('static','full','light'):
    page=browser.new_page(viewport={'width':W,'height':H},device_scale_factor=1,reduced_motion='reduce' if mode=='static' else 'no-preference')
    page.add_init_script("(()=>{const orig=window.setInterval;window.setInterval=function(f,ms,...a){return [150,550].includes(ms)?0:orig.call(this,f,ms,...a)}})()")
    state={}
    def feed(s):
     now=int(time.time()*1000);state.clear();state.update(s);state.update(urls=[URL],clock=now,serverNow=now,audioSettings={'muted':True,'master':95,'music':80,'ambience':0,'sfx':100,'voice':100})
    page.route('**/api*',lambda route:route.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False)) if route.request.method=='GET' else route.fulfill(status=403))
    if variant=='original':page.route('**/approved-prototype.js',lambda route:route.fulfill(status=200,content_type='application/javascript',body=original))
    page.on('pageerror',lambda e:errors.append(str(e)))
    feed(FRAMES['shelter-map']);page.goto(URL+'/tv?motion='+('full' if mode=='static' else mode));page.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp");page.locator('.approved-stage').wait_for();page.evaluate('()=>document.fonts.ready');page.wait_for_timeout(800)
    for scene in ('elimination','final'):
     feed(FRAMES[scene]);page.evaluate('d=>{v=d;render(false)}',state);page.locator('.approved-stage').wait_for()
     if mode=='static':
      page.wait_for_timeout(500);page.screenshot(path=str(OUT/f'{scene}-{variant}.png'))
     else:
      result=page.evaluate("""()=>new Promise(resolve=>{let start=performance.now(),last=0,d=[],first=null;function frame(now){if(last===0)first=now-start;else d.push(now-last);last=now;if(now-start<1500)requestAnimationFrame(frame);else{d.sort((a,b)=>a-b);const q=p=>d.length?d[Math.min(d.length-1,Math.floor(d.length*p))]:null;resolve({firstWaitMs:first,frames:d.length,median:q(.5),p95:q(.95),max:q(1),elapsed:now-start})}}requestAnimationFrame(frame)})""")
      row={'players':N,'variant':variant,'tier':mode,'scene':scene,'raf':result};out.append(row);print(json.dumps(row),flush=True)
     page.wait_for_timeout(400)
    page.close()
  browser.close()
finally:
 srv.shutdown()
visual=[]
for scene in ('elimination','final'):
 a=Image.open(OUT/f'{scene}-original.png').convert('RGB');b=Image.open(OUT/f'{scene}-crop.png').convert('RGB')
 diff=ImageChops.difference(a,b);stat=ImageStat.Stat(diff);hist=diff.histogram();total=W*H*3
 row={'scene':scene,'meanAbsoluteChannelDifference':sum(stat.mean)/3,'fractionChannelsDifferenceGT10':sum(sum(hist[c*256+11:(c+1)*256]) for c in range(3))/total}
 visual.append(row);print(json.dumps(row),flush=True)
 # Screen-space clipping may shift antialiasing by a fraction of a pixel;
 # reject visible drift, content change or wrong gradient center.
 assert row['meanAbsoluteChannelDifference']<.35 and row['fractionChannelsDifferenceGT10']<.002,row
(OUT/'landscape-proof.json').write_text(json.dumps({'method':'current renderer with one runtime A/B layer geometry change; forced SwiftShader diagnostic, not physical hardware FPS','rows':out,'visual':visual,'errors':errors},indent=2))
assert not errors,errors[:5]
