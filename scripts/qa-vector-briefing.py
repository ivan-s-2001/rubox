import json, tempfile, subprocess, urllib.request, os, time
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1]; out=R/'test-artifacts'/'brief-verified';out.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as t:
  server=subprocess.Popen(['node','-e',f'const s=require({json.dumps(str(R/"src/server.cjs"))}).createServer({{file:{json.dumps(t+"/s.json")},port:0}});s.start().then(a=>console.log(a.port));'],stdout=subprocess.PIPE,text=True,cwd=t)
  try:
    base='http://127.0.0.1:'+server.stdout.readline().strip()
    def req(token=None,body=None):
      h={'Content-Type':'application/json'}
      if token:h['Authorization']='Bearer '+token
      return json.load(urllib.request.urlopen(urllib.request.Request(base+('/api/action' if body else '/api/state'),headers=h,data=json.dumps(body).encode() if body else None),timeout=7))
    with sync_playwright() as pw:
      b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']);pages=[]
      for w,h in [(1280,720),(1440,900),(1920,1080)]:
        p=b.new_page(viewport={'width':w,'height':h});p.goto(base+'/');pages.append((w,h,p))
      code=req()['code'];tokens=[req(body={'action':'join','code':code,'name':n})['token'] for n in ('ЛисийПисарь','БабаРедиска','Сапогович','ЁжДежурный','КотПротокол')];h=tokens[0]
      req(h,{'action':'start','gameId':'word-remix'})
      for t in tokens:
        v=req(t);avatar=next(x['avatar'] for x in v['wordRemix']['me']['avatarOptions'] if x['available']);req(t,{'action':'submit','phaseId':v['phaseId'],'value':{'action':'avatar','payload':{'avatar':avatar}}})
      results=[]
      for w,h,p in pages:
        p.locator('.c-briefing-note').wait_for(timeout=5000);p.wait_for_timeout(950);p.screenshot(path=str(out/f'briefing-{w}x{h}.png'))
        z=p.evaluate('''()=>{let q=s=>{let b=document.querySelector(s).getBoundingClientRect();return {x:b.x,y:b.y,bottom:b.bottom,right:b.right,width:b.width,height:b.height}};return {title:q('.c-title-sign'),note:q('.c-briefing-note'),host:q('#bayun-rig'),floor:q('.c-briefing .c-staff-floor'),footer:q('.c-briefing .c-instruction')}}''')
        z['viewport']=[w,h];z['gaps']={'title_to_note':round(z['note']['y']-z['title']['bottom'],1),'note_to_host':round(z['host']['y']-z['note']['bottom'],1),'floor_to_footer':round(z['footer']['y']-z['floor']['bottom'],1)};print(json.dumps(z,ensure_ascii=False),flush=True);results.append(z)
        assert min(z['gaps'].values())>=5,(w,h,z)
      (out/'metrics.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));b.close();print('BRIEFING SAFE ZONES PASS')
  finally:
    server.terminate();server.wait(timeout=10)
