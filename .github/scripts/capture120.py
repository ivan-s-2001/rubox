"""Frame-sequential capture from the exact game renderer + real deterministic engine snapshots.
Each 1/120 s frame is rendered independently by Chromium, not duplicated/interpolated.
"""
import base64,hashlib,json,os,pathlib,subprocess,threading,time
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
REPO=pathlib.Path(__file__).resolve().parents[2]
ROOT=REPO/'bunker-party'
OUT=REPO/'capture-output'
OUT.mkdir(exist_ok=True)
PARTIES=json.loads(subprocess.check_output(['node','rebrand-fixtures.mjs'],cwd=ROOT,text=True))
PARTY=next(p for p in PARTIES if p['n']==5 and p['audience']=='family')
SCENES={s['tag']:s['tv'] for s in PARTY['states']}
class H(SimpleHTTPRequestHandler):
 def __init__(self,*x,**k):super().__init__(*x,directory=str(ROOT/'public'),**k)
 def do_GET(self):
  if self.path.split('?')[0] in ('/','/tv'): self.path='/index.html'
  try:super().do_GET()
  except (BrokenPipeError,ConnectionResetError):pass
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start();URL=f'http://127.0.0.1:{srv.server_port}'
args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--disable-background-networking','--disable-gpu']
FPS=120
sequence=[('round-3',144),('reveal-choose-3',168),('reveal-announce-3',288),('reveal-speak-3',144),('discussion-3',120),('vote-3',96)]
assert all(k in SCENES for k,_ in sequence),list(SCENES)
state={}
errors=[]
counts=[]
def feed(s):
 now=int(time.time()*1000);state.clear();state.update(s);state.update(urls=[URL],clock=now,serverNow=now,audioSettings={'muted':True,'master':95,'music':80,'ambience':0,'sfx':100,'voice':100})
 if state.get('deadline'):state['deadline']=now+90000
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=args)
  page=browser.new_page(viewport={'width':1280,'height':720},device_scale_factor=1,reduced_motion='no-preference')
  page.add_init_script("""(()=>{const si=window.setInterval,st=window.setTimeout;window.setInterval=function(f,ms,...a){return [150,250,550].includes(ms)?0:si.call(this,f,ms,...a)};window.setTimeout=function(f,ms,...a){return ms===900&&String(f).includes('fx.remove')?0:st.call(this,f,ms,...a)}})()""")
  page.route('**/api*',lambda route:route.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False)) if route.request.method=='GET' else route.fulfill(status=403))
  page.on('pageerror',lambda e:errors.append(str(e)))
  feed(SCENES['intro-shelter']);page.goto(URL+'/tv?motion=light');page.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp");page.evaluate('()=>document.fonts.ready')
  cdp=page.context.new_cdp_session(page)
  ff=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',str(FPS),'-vcodec','mjpeg','-i','-','-an','-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-threads','2','-movflags','+faststart',str(OUT/'shlyuz-085-120-sample.mp4')],stdin=subprocess.PIPE)
  t0=time.perf_counter();index=0
  try:
   for name,n in sequence:
    feed(SCENES[name]);page.evaluate('d=>{v=d;render(false)}',state);page.locator('.approved-stage').wait_for()
    info=page.evaluate("""()=>{const stage=document.querySelector('.approved-stage');stage.getBoundingClientRect();const anims=stage.getAnimations({subtree:true});window.captureAnims=anims.map(a=>{a.pause();a.currentTime=0;return a});return {phase:stage.dataset.phase,mode:stage.dataset.motion,animations:anims.length,names:[...new Set(anims.map(a=>a.animationName))]}}""")
    assert info['mode']=='light',info
    row={'scene':name,'frames':n,**info};counts.append(row);print('scene',name,info,flush=True)
    hashes=set()
    for i in range(n):
     ms=i*1000/FPS
     page.evaluate("""ms=>{if(ms>=900)document.querySelector('.approved-transition')?.remove();for(const a of window.captureAnims)if(a.effect?.target?.isConnected){a.currentTime=ms;}document.querySelector('.approved-stage').getBoundingClientRect()}""",ms)
     frame=cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':90,'fromSurface':True,'captureBeyondViewport':False})
     raw=base64.b64decode(frame['data']);hashes.add(hashlib.sha256(raw).hexdigest())
     if i==n//2:(OUT/(name+'.jpg')).write_bytes(raw)
     ff.stdin.write(raw)
     index+=1
     if index%60==0:print('frames',index,'sec real',round(time.perf_counter()-t0,1),flush=True)
    row['distinctJpegFrames']=len(hashes);print(name,'distinct',len(hashes),'/',n,flush=True)
   ff.stdin.close();exit_code=ff.wait();assert exit_code==0
  finally:
   if ff.stdin and not ff.stdin.closed:ff.stdin.close()
   if ff.poll() is None:ff.wait()
  browser.close()
finally:
 srv.shutdown()
 (OUT/'sample-report.json').write_text(json.dumps({'commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=REPO,text=True).strip(),'method':'actual Chromium TV renderer, real engine projections, 120 individual sampled animation timestamps per second; not live benchmark; audio disabled','fps':FPS,'counts':counts,'errors':errors},ensure_ascii=False,indent=2))
assert not errors,errors[:5]
assert len(counts)==len(sequence) and sum(x['distinctJpegFrames'] for x in counts)>sum(n for _,n in sequence)*0.45,counts
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=avg_frame_rate,nb_frames,duration,width,height','-of','json',str(OUT/'shlyuz-085-120-sample.mp4')],text=True))
stream=probe['streams'][0];assert stream['avg_frame_rate']=='120/1' and int(stream['nb_frames'])==sum(n for _,n in sequence),stream
(OUT/'ffprobe.json').write_text(json.dumps(probe,indent=2))
