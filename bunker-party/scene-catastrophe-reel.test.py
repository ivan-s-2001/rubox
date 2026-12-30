"""Actual local-server browser proof of scenario 17 logo flight and exact art.
Use QA_CHROME to select Chromium; no external service.
"""
import json,subprocess,pathlib,time,os,socket
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(os.environ.get('ROOT',str(pathlib.Path(__file__).resolve().parents[1]))).resolve();OUT=pathlib.Path(os.environ.get('QA_OUT','/tmp/shlyuz-scene-catastrophe-proof'));OUT.mkdir(parents=True,exist_ok=True)
with socket.socket() as sock:
 sock.bind(('127.0.0.1',0));PORT=sock.getsockname()[1]
URL=f'http://127.0.0.1:{PORT}'
code=f'import {{startServer}} from "./bunker-party/runtime.mjs";await startServer({{port:{PORT},recordedOnly:true,root:{json.dumps(str(ROOT/"bunker-party/public"))}}});process.stdin.resume()'
proc=subprocess.Popen(['node','--input-type=module','-e',code],cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
try:
 time.sleep(.8)
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']);ctx=b.new_context(viewport={'width':1280,'height':720});tv=ctx.new_page();err=[];tv.on('pageerror',lambda e:err.append(str(e)));tv.goto(URL+'/tv');tv.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='lobby'")
  actors=[b.new_context() for _ in range(5)];H={'X-Screen':'mobile','Origin':URL}
  def get(a=actors[0]):return a.request.get(URL+'/api',headers=H).json()
  def send(a,t,**kw):
   q=a.request.post(URL+'/api',headers=H,data={'type':t,'phaseId':get(a)['phaseId'],**kw});assert q.ok,(t,q.status,q.text());return q.json()
  for i,a in enumerate(actors):send(a,'join',value=['Северный Лис','Метель','Лисичка','Радио','Морозко'][i],avatar=i+1)
  send(actors[0],'settings',value={'rulesGuide':False,'newYear':False,'audience':'adult','specialMode':'abilities'})
  for a in actors:send(a,'ready',value=True)
  tv.wait_for_timeout(500);tv.screenshot(path=str(OUT/'00-lobby.jpg'),quality=90)
  send(actors[0],'start',scenarioId='17')
  try: tv.wait_for_function("()=>document.querySelector('.scene-catastrophe-reel')",timeout=5000)
  except Exception:
   print('DEBUG',tv.evaluate("()=>({phase:v?.phase,beat:v?.introBeat,cinematic:document.querySelector('.broadcast-cinematic')?.className,target:document.querySelector('.scene-catastrophe-logo-target')?.getBoundingClientRect()?.toJSON(),previous:tvPreviousFrame,body:document.body.className})"),err,flush=True);tv.screenshot(path=str(OUT/'debug.jpg'));raise
  start=time.monotonic();rec=[]
  for delay,label in [(.10,'01-logo'),(.98,'02-flight'),(1.95,'03-picture'),(3.55,'04-info')]:
   tv.wait_for_timeout(max(0,(start+delay-time.monotonic())*1000))
   if label=='04-info':tv.wait_for_function("()=>!document.querySelector('.scene-catastrophe-reel')",timeout=6000)
   m=tv.evaluate('''()=>{let reel=document.querySelector('.scene-catastrophe-reel'),logo=document.querySelector('.scene-catastrophe-flight'),target=document.querySelector('.broadcast-catastrophe .scene-catastrophe-logo-target'),pic=document.querySelector('.scene-catastrophe-reel-art'),r=e=>e?JSON.parse(JSON.stringify(e.getBoundingClientRect())):null;return {reel:!!reel,logo:r(logo),target:r(target),pictureAlpha:pic?getComputedStyle(pic).opacity:null,image:pic?.currentSrc,src:logo?.querySelector('img')?.src,targetSrc:target?.querySelector('img')?.src,info:document.querySelector('.opening-report')?.innerText,head:getComputedStyle(document.querySelector('.broadcast-head')).display,overflow:[document.documentElement.scrollWidth,document.documentElement.scrollHeight]}}''');rec.append({'label':label,**m});tv.screenshot(path=str(OUT/(label+'.jpg')),quality=90)
  print(json.dumps({'frames':rec,'errors':err},ensure_ascii=False,indent=2));(OUT/'report.json').write_text(json.dumps({'frames':rec,'errors':err},ensure_ascii=False,indent=2));assert not err;assert rec[0]['reel'] and rec[2]['reel'] and not rec[3]['reel'];assert rec[0]['src']==rec[0]['targetSrc'];assert rec[0]['logo']['width']>rec[0]['target']['width'];assert abs(rec[0]['logo']['x']+rec[0]['logo']['width']/2-640)<5;assert abs(rec[2]['logo']['x']-rec[2]['target']['x'])<3 and abs(rec[2]['logo']['width']-rec[2]['target']['width'])<3;assert rec[0]['pictureAlpha']=='0' and float(rec[2]['pictureAlpha'])>.9;assert rec[2]['image'].endswith('/16.webp');assert 'Призраки окончательно вышли' in rec[3]['info'];assert len(set(x['head'] for x in rec))==1 and rec[0]['head']=='none';assert all(x['overflow']==[1280,720] for x in rec)
  b.close()
finally:
 proc.terminate();proc.wait(timeout=10)
