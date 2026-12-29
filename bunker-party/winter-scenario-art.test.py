import json,subprocess,time,urllib.request,hashlib,os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(os.environ.get('ROOT',str(Path(__file__).resolve().parents[1])));out=Path(os.environ.get('OUT','qa/winter-art'));out.mkdir(parents=True,exist_ok=True);port=int(os.environ.get('QA_ART_PORT','8962'));url=f'http://127.0.0.1:{port}';manifest=json.loads((root/'bunker-party/winter-asset-manifest.json').read_text(encoding='utf-8'));content=json.loads((root/'bunker-party/winter-content.json').read_text(encoding='utf-8'));headers={'X-Screen':'mobile','Origin':url};errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME') or None,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 stories=[(story['id'],story['artSlot'],'a/'+story['logoSlot']+'.webp','family') for story in content['scenarios']]+[(id,str(int(id)-1)+'.webp','a/logo'+id+'.webp','family') for id in ('11','12','25','30','03','21')]+[(id,str(int(id)-1)+'.webp','a/logo'+id+'.webp','adult') for id in ('17','24','29')]
 for sid,art,logo,audience in stories:
  code='import {startServer} from "./bunker-party/runtime.mjs";await startServer({port:'+str(port)+',root:'+json.dumps(str(root/'bunker-party/public'))+',ip:"127.0.0.1",voiceConfig:null,narratorSelector:null});process.stdin.resume();'
  proc=subprocess.Popen(['node','--input-type=module','-e',code],cwd=root,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
  try:
   for _ in range(60):
    try:
     urllib.request.urlopen(url+'/tv',timeout=.4);break
    except Exception:
     if proc.poll() is not None:raise RuntimeError('Art test server exited')
     time.sleep(.1)
   else:raise RuntimeError('Art test server did not start')
   contexts=[b.new_context(viewport={'width':320,'height':568}) for _ in range(4)];tv=b.new_context(viewport={'width':1280,'height':720});page=tv.new_page();phone=contexts[0].new_page()
   for p in (page,phone):p.on('pageerror',lambda e: errors.append(str(e)))
   page.goto(url+'/tv');page.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='lobby'");phone.goto(url+'/');phone.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='lobby'")
   def act(i,t,**kwargs):
    a=contexts[i].request.get(url+'/api',headers=headers).json();r=contexts[i].request.post(url+'/api',headers=headers,data={'type':t,'phaseId':a['phaseId'],**kwargs});assert r.status==200,(t,r.status,r.text());return r.json()
   for i in range(4):act(i,'join',avatar=i+1,value='Участник '+str(i+1))
   act(0,'settings',value={'audience':audience,'rulesGuide':False,'newYear':True})
   for i in range(4):act(i,'ready',value=True)
   act(0,'start',scenarioId=sid)
   for p in (page,phone):p.wait_for_function("(id)=>v?.scenario?.id===id&&v?.introBeat==='catastrophe'",arg=sid)
   page.wait_for_timeout(650)
   for p in (page,phone):
    assert p.locator('#scene').get_attribute('data-id').endswith('new/'+art),(sid,p.locator('#scene').get_attribute('data-id'))
    assert p.locator('body').get_attribute('data-theme')=='new-year'
    assert p.locator('#theme-style').get_attribute('href')=='/new/style.css'
    assert p.evaluate('()=>[...document.images].filter(x=>x.offsetWidth>0&&x.offsetHeight>0).every(x=>x.complete&&x.naturalWidth>0&&new URL(x.src).pathname.startsWith("/new/"))'),sid
   assert page.locator('.broadcast-wordmark').get_attribute('src').endswith('new/'+logo)
   for path in (art,logo):
    r=tv.request.get(url+'/new/'+path);assert r.status==200 and hashlib.sha256(r.body()).hexdigest()==manifest['visuals'][path]['winterSha256'],(sid,path)
   for w,h in ((1280,720),(1920,1080)):
    page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(150);assert page.evaluate('()=>document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+1');page.screenshot(path=str(out/f'{sid}-{w}.jpg'),quality=90)
   assert phone.evaluate('()=>document.documentElement.scrollWidth<=innerWidth+1')
   phone.screenshot(path=str(out/f'{sid}-phone320.jpg'),quality=90)
   print('PASS',sid,art,logo,flush=True)
   for c in contexts+[tv]:c.close()
  finally:proc.terminate();proc.wait(timeout=8)
 b.close()
assert not errors,errors
print('PASS 8 winter + 9 retained scenario arts, 51 actual TV/phone screens, all SHA matched, no JS')
