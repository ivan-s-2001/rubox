"""Independent 120 Hz timestamp renders of actual Shlyuz 0.8.6 public/private fixtures.
Not a live display FPS measurement, no interpolation, audio or added artwork.
"""
import base64,hashlib,json,os,pathlib,socket,subprocess,threading,time
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
REPO=pathlib.Path(__file__).resolve().parents[2];ROOT=REPO/'bunker-party'
CLIP=os.environ.get('CLIP','reveal')
OUT=REPO/('reel120-'+CLIP);OUT.mkdir(exist_ok=True)
FRAMES=json.loads(subprocess.check_output(['node',str(REPO/'.github/scripts/reel-fixtures.mjs')],cwd=REPO,text=True))
if CLIP=='ability':
 fixture=(ROOT/'rebrand-fixtures.mjs').read_text()
 fixture=fixture[:fixture.index('const names=')]+ "const names=['Лёша','Ника','Дима','Соня','Миша','Лена','Влад','Ира','Саша','Полина','Наташа','Катя','Миша','Сергей','Варя','Гена'];\n"+fixture[fixture.index('function table('):]
 parties=json.loads(subprocess.check_output(['node','--input-type=module','-e',fixture],cwd=ROOT,text=True))
 party=next(p for p in parties if p['n']==5 and p['audience']=='family')
 FRAMES={x['tag']:{'tv':x['tv'],'phone':x['phone']} for x in party['states']}
FPS=120
clips={
 'lobby':(['tv','phone'],None,[('lobby-join',240),('lobby-wait',216),('lobby-ready',264)]),
 'intro':(['tv'],'lobby-ready',[('catastrophe',540),('shelter-map',420)]),
 'reveal':(['tv','phone'],'round-1',[('reveal-choose',240),('reveal-announce',360),('reveal-speak',240)]),
 'story':(['tv'],'reveal-speak',[('discussion',240),('story-ballot',360),('story-results',360)]),
 'vote':(['tv','phone'],'discussion',[('vote-start',240),('vote-mid',240),('vote-near',120),('elimination',360)]),
 'final':(['tv'],'elimination-last',[('final',720)]),
 'ability':(['tv'],'discussion-1',[('ability-used',480)])
}
roles,pre,seq=clips[CLIP];assert all(k in FRAMES for k,_ in seq)
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*x,**k):super().__init__(*x,directory=str(ROOT/'public'),**k)
 def do_GET(self):
  path=self.path.split('?')[0]
  if path in ('/','/tv'):self.path='/index.html'
  if path=='/qr0':
   self.send_response(200);self.send_header('Content-Type','image/svg+xml');self.end_headers();self.wfile.write(QR);return
  try:super().do_GET()
  except (BrokenPipeError,ConnectionResetError):pass
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('0.0.0.0',0),Handler)
URL=f'http://127.0.0.1:{srv.server_port}'
ip=socket.gethostbyname(socket.gethostname())
CONNECT=f'http://{ip}:{srv.server_port}'
qr_code="""import QR from './qr/index.js';const q=new QR(4,0);q.addData(process.argv[1]);q.make();let path=q.modules.map((row,y)=>row.map((v,x)=>v?'M'+x+' '+y+'h1v1h-1z':'').join('')).join('');console.log('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 41 41" shape-rendering="crispEdges"><rect x="-4" y="-4" width="41" height="41" fill="white"/><path d="'+path+'"/></svg>');"""
QR=subprocess.check_output(['node','--input-type=module','-e',qr_code,CONNECT],cwd=ROOT)
threading.Thread(target=srv.serve_forever,daemon=True).start()
args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--disable-background-networking','--disable-gpu']
state={};errors=[];report=[]
base_clock=int(time.time()*1000)
def feed(name,role,ms):
 now=base_clock+int(ms);state.clear();state.update(FRAMES[name][role]);state.update(urls=[CONNECT],clock=now,serverNow=now,audioSettings={'muted':True,'master':95,'music':80,'ambience':0,'sfx':100,'voice':100})
 if state.get('deadline'):state['deadline']=base_clock+90000
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=args)
  for role in roles:
   w,h=(1280,720) if role=='tv' else (390,844)
   page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=1,reduced_motion='no-preference')
   page.add_init_script("""(()=>{const si=window.setInterval,st=window.setTimeout;window.setInterval=function(f,ms,...a){return [150,250,550].includes(ms)?0:si.call(this,f,ms,...a)};window.setTimeout=function(f,ms,...a){return (ms===900&&String(f).includes('fx.remove'))||f.name==='expire'||f.name==='nextBeat'?0:st.call(this,f,ms,...a)}})()""")
   page.route('**/api*',lambda route:route.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False)) if route.request.method=='GET' else route.fulfill(status=403))
   page.on('pageerror',lambda e:errors.append(str(e)))
   feed(pre or seq[0][0],role,0);page.goto(URL+('/tv?motion=light' if role=='tv' else '/'));page.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp");page.evaluate('()=>document.fonts.ready')
   cdp=page.context.new_cdp_session(page)
   filename=f'shlyuz-086-{CLIP}-{role}-120.mp4'
   ff=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',str(FPS),'-vcodec','mjpeg','-i','-','-an','-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-threads','2','-movflags','+faststart',str(OUT/filename)],stdin=subprocess.PIPE)
   elapsed=0;index=0;counts=[];t0=time.perf_counter()
   page.evaluate("()=>{window.captureAnimationTimes=new Map();}")
   try:
    for name,n in seq:
     feed(name,role,elapsed);page.evaluate("""d=>{if(typeof modal!=='undefined'&&modal.open)modal.close();v=d;offset=d.clock-Date.now();render(false);window.scrollTo(0,0)}""",state)
     selector='.approved-stage' if role=='tv' else 'main';page.locator(selector).wait_for()
     info=page.evaluate("""([selector,role])=>{const el=document.querySelector(selector);el.getBoundingClientRect();const anims=role==='tv'?el.getAnimations({subtree:true}):document.getAnimations();const old=window.captureAnimationTimes;window.captureAnims=anims.map(a=>{const base=old.has(a)?old.get(a):0;a.pause();a.currentTime=base;return {a,base}});return {phase:v.phase,mode:el.dataset.motion??null,animations:anims.length,names:[...new Set(anims.map(a=>a.animationName))]}}""",[selector,role])
     if role=='tv':assert info['mode']=='light',info
     row={'scene':name,'frames':n,**info};counts.append(row);print(CLIP,role,name,info,flush=True)
     hashes=set();typed=-1
     for i in range(n):
      ms=i*1000/FPS
      page.evaluate("""([ms,now,role])=>{if(ms>=900)document.querySelector('.approved-transition')?.remove();for(const {a,base} of window.captureAnims)if(a.effect?.target?.isConnected){a.currentTime=base+ms;}offset=now-Date.now();clock();document.querySelector(role==='tv'?'.approved-stage':'main').getBoundingClientRect()}""",[ms,base_clock+elapsed+ms,role])
      if role=='phone' and name=='lobby-join':
       length=max(0,min(4,int((ms-350)/190)+1))
       if length!=typed:
        page.evaluate("""n=>{const el=document.querySelector('#phone-nickname');if(el){el.value='Миша'.slice(0,n);el.dispatchEvent(new Event('input',{bubbles:true}));}}""",length);typed=length
      frame=cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':90,'fromSurface':True,'captureBeyondViewport':False})
      raw=base64.b64decode(frame['data']);hashes.add(hashlib.sha256(raw).hexdigest())
      if i==n//2:(OUT/(role+'-'+name+'.jpg')).write_bytes(raw)
      ff.stdin.write(raw);index+=1
      if index%120==0:print(CLIP,role,'frames',index,'real seconds',round(time.perf_counter()-t0,1),flush=True)
     page.evaluate("""ms=>{window.captureAnimationTimes=new Map(window.captureAnims.filter(o=>o.a.effect?.target?.isConnected).map(({a,base})=>[a,base+ms]))}""",n*1000/FPS)
     row['distinctJpegFrames']=len(hashes);print(CLIP,role,name,'distinct',len(hashes),'/',n,flush=True);elapsed+=n*1000/FPS
    ff.stdin.close();exit_code=ff.wait();assert exit_code==0
   finally:
    if ff.stdin and not ff.stdin.closed:ff.stdin.close()
    if ff.poll() is None:ff.wait()
   page.close()
   probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=avg_frame_rate,nb_frames,duration,width,height','-of','json',str(OUT/filename)],text=True))
   stream=probe['streams'][0];assert stream['avg_frame_rate']=='120/1' and int(stream['nb_frames'])==sum(n for _,n in seq),stream
   assert stream['width']==w and stream['height']==h,stream
   distinct=sum(x['distinctJpegFrames'] for x in counts)
   assert distinct>=sum(n for _,n in seq)*.35 if role=='tv' else distinct>=len(seq)+4,(role,counts)
   report.append({'role':role,'file':filename,'ffprobe':stream,'counts':counts,'distinctJpegFrames':distinct})
  browser.close()
finally:
 srv.shutdown()
 (OUT/'report.json').write_text(json.dumps({'commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=REPO,text=True).strip(),'gameVersion':'0.8.6','method':'individual 120Hz animation timestamps from actual game engine projections and stock Chromium renderer, silent; not live display FPS','clips':report,'errors':errors},ensure_ascii=False,indent=2))
assert not errors,errors[:5]
