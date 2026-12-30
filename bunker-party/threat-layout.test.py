"""Portable browser presentation regression. Run from repository:
  python bunker-party/threat-layout.test.py
  Optional QA_CHROME=/path/to/chromium, ROOT=/path/to/checkout.
States are deterministic engine-produced public projections; no captured user data.
No gameplay-network claim: the TV render is exercised with an intercepted public API."""
import asyncio, pathlib, os, socket, subprocess, json, urllib.request
from playwright.async_api import async_playwright

ROOT=pathlib.Path(os.environ.get('ROOT',str(pathlib.Path(__file__).resolve().parents[1]))).resolve()
OUT=pathlib.Path(os.environ.get('OUT','/tmp/shlyuz-threat-layout-report.json'))
# Actual engine generates one legitimate public threat view per mode and count,
# then actual scenario() supplies each eligible scenario's metadata.
GEN=r"""
import {table,step} from './bunker-party/demo.mjs';
import {scenario} from './bunker-party/scenario.mjs';
import sc from './bunker-party/sc.json' with {type:'json'};
import {winterScenarios} from './bunker-party/winter.mjs';
let cases=[];
for(const n of [5,16])for(const winter of [false,true])for(const audience of ['family','adult']){
 const available=[];
 for(const id of (winter?[...sc,...winterScenarios]:sc).map(x=>x.id)){
  try{available.push(scenario(n,42,id,{newYear:winter,audience}).scenario)}catch{}
 }
 if(!available.length)throw Error('No scenarios');
 const t=table(n,{newYear:winter,audience,specialMode:'abilities'},42,available[0].id);
 for(let i=0;t.g.phase!=='threat'&&i<400;i++)step(t);
 if(t.g.phase!=='threat')throw Error('No threat phase');
 const base=t.show();
 for(const story of available)cases.push({...base,scenario:story,roomInstanceId:'layout-test',tv:true,mine:null,leader:'p1',urls:['http://127.0.0.1'],clock:Date.now(),stamp:'layout-'+cases.length,phaseId:'layout-'+cases.length,narrator:null,narration:null});
}
console.log(JSON.stringify(cases));
"""
cases=json.loads(subprocess.check_output(['node','--input-type=module','-e',GEN],cwd=ROOT,text=True))
with socket.socket() as sock:
 sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
URL=f'http://127.0.0.1:{port}'

async def main():
 proc=subprocess.Popen(['node','--input-type=module','-e',f'import {{startServer}} from "./bunker-party/runtime.mjs";await startServer({{port:{port},root:{json.dumps(str(ROOT/"bunker-party/public"))},ip:"127.0.0.1",voiceConfig:null,narratorSelector:null}});process.stdin.resume();'],cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT);result=[]
 try:
  for _ in range(60):
   try:urllib.request.urlopen(URL+'/tv',timeout=.25);break
   except OSError:await asyncio.sleep(.2)
  async with async_playwright() as pw:
   b=await pw.chromium.launch(executable_path=os.environ.get('QA_CHROME') or None,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
   async def view(width,height):
    c=await b.new_context(viewport={'width':width,'height':height},reduced_motion='reduce')
    p=await c.new_page()
    await p.add_init_script("""(()=>{const original=window.setInterval;window.setInterval=function(callback,ms,...args){if(ms===550)return 0;return original.call(this,callback,ms,...args)}})()""")
    await c.route('**/api',lambda r:r.fulfill(status=200,content_type='application/json',body=json.dumps(cases[0],ensure_ascii=False)))
    await p.goto(URL+'/tv');await p.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='threat'&&document.querySelector('.broadcast-threat')");await p.evaluate('()=>document.fonts.ready')
    out=[]
    for d in cases:
     await p.evaluate('d=>{v=d;render(false)}',d)
     await p.wait_for_function("""()=>document.querySelector('.broadcast-threat>p')&&document.querySelector('.broadcast-stage')&&document.querySelector('footer')&&document.getElementById('theme-style')?.sheet!==null&&parseFloat(getComputedStyle(document.querySelector('.broadcast-threat>p')).fontSize)>22""")
     await p.evaluate('()=>document.fonts.ready')
     res=await p.evaluate("""()=>{const root=document.querySelector('.broadcast-threat'),stage=document.querySelector('.broadcast-stage'),foot=document.querySelector('footer'),x=root.getBoundingClientRect(),s=stage.getBoundingClientRect(),f=foot.getBoundingClientRect(),question=root.querySelector('p');return {top:Math.round(x.top-s.top),footer:Math.round(f.top-x.bottom),width:Math.round(x.width),height:Math.round(x.height),font:parseFloat(getComputedStyle(question).fontSize),question:question.textContent,scrollW:document.documentElement.scrollWidth,scrollH:document.documentElement.scrollHeight,timer:document.querySelector('#timer')?.textContent?.trim()||'',visibleChildren:[...root.children].every(e=>{let b=e.getBoundingClientRect();return b.top>=x.top-1&&b.bottom<=x.bottom+1&&b.left>=x.left-1&&b.right<=x.right+1})}}""")
     out.append({'id':d['scenario']['id'],'n':len(d['players']),'winter':d['config']['newYear'],'audience':d['config']['audience'],'viewport':[width,height],**res})
    result.extend(out); print(width,height,len(out),'min clearance',min(x['footer'] for x in out),flush=True)
    await c.close()
   await asyncio.gather(view(1280,720),view(1920,1080));await b.close()
 finally:
  OUT.parent.mkdir(parents=True,exist_ok=True);OUT.write_text(json.dumps(result,ensure_ascii=False,indent=2))
  proc.terminate();proc.wait(timeout=5)
 assert len(result)==len(cases)*2
 failed=[x for x in result if x['top']<0 or x['footer']<0 or x['scrollW']>x['viewport'][0]+1 or x['scrollH']>x['viewport'][1]+2 or not x['visibleChildren'] or x['timer']]
 print('FAIL',len(failed),failed[:3]);assert not failed
asyncio.run(main())
