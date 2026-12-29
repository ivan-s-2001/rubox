import os,time,subprocess,json,urllib.request
from playwright.sync_api import sync_playwright
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]; PORT=8799; URL=f'http://127.0.0.1:{PORT}'
OUT=Path(os.environ.get('OUT','qa/screens')).resolve();OUT.mkdir(parents=True,exist_ok=True)
H={'X-Screen':'mobile','Origin':URL}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME') or None, args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for scenario in ['09','17']:
  proc=subprocess.Popen(['node','--input-type=module','-e',f'import {{startServer}} from "./bunker-party/runtime.mjs"; await startServer({{port:{PORT},root:"{ROOT}/bunker-party/public"}});'],cwd=ROOT)
  try:
   for j in range(60):
    try:
     urllib.request.urlopen(URL+'/tv',timeout=.5);break
    except Exception:
     if proc.poll() is not None: raise RuntimeError('server exited')
     time.sleep(.2)
   else: raise RuntimeError('server not listening')
   cs=[b.new_context() for _ in range(4)];tv=b.new_context(viewport={'width':1280,'height':720});p=tv.new_page();p.goto(URL+'/tv');p.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='lobby'")
   def get(i): return cs[i].request.get(URL+'/api',headers=H).json()
   def act(i,t,**kwargs):
    z=cs[i].request.post(URL+'/api',headers=H,data={'type':t,'phaseId':get(i)['phaseId'],**({'skipNarration':True} if t in ('advance','rule-next') else {}),**kwargs}).json()
    assert 'error' not in z,z
    return z
   for i in range(4):act(i,'join',avatar=i+1,value='Участник '+str(i+1)+' ДлинныйНик')
   act(0,'settings',value={'audience':'adult','rulesGuide':False})
   for i in range(4):act(i,'ready',value=True)
   s=act(0,'start',scenarioId=scenario)
   p.wait_for_function("(id)=>typeof v!=='undefined'&&v?.scenario?.id===id",arg=scenario)
   for beat in ['catastrophe','shelter','briefing']:
    p.wait_for_function("(beat)=>v?.introBeat===beat",arg=beat);p.wait_for_timeout(650)
    for w,h in [(1280,720),(1920,1080)]:
     p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(100)
     q=p.evaluate("""()=>{const f=document.querySelector('footer').getBoundingClientRect(),s=document.querySelector('.broadcast-stage').getBoundingClientRect();const els=[...document.querySelectorAll('.broadcast-stage *')].filter(e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0);return {scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],footer:f.top,stage:s.bottom,max:Math.max(...els.map(e=>e.getBoundingClientRect().bottom)),bad:els.filter(e=>e.getBoundingClientRect().bottom>f.top+2).map(e=>[e.className,e.textContent.slice(0,40),Math.round(e.getBoundingClientRect().bottom-f.top)]).slice(0,8)}}""")
     print(scenario,beat,w,q,flush=True)
     if q['bad'] or q['scroll'][0]>w+1 or q['scroll'][1]>h+2:
      p.screenshot(path=str(OUT/f'scenario-{scenario}-{beat}-{w}-FAIL.png'));raise AssertionError(q)
    if beat!='briefing':s=act(0,'advance')
   for c in cs+[tv]:c.close()
  finally:
   proc.terminate();proc.wait()
 b.close()
