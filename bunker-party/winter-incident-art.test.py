import json,subprocess,time,urllib.request,hashlib,os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(os.environ.get('ROOT',str(Path(__file__).resolve().parents[1])));out=Path(os.environ.get('OUT','qa/winter-incidents'));out.mkdir(parents=True,exist_ok=True);port=int(os.environ.get('QA_INCIDENT_PORT','8988'));url=f'http://127.0.0.1:{port}';manifest=json.loads((root/'bunker-party/winter-asset-manifest.json').read_text(encoding='utf-8'));content=json.loads((root/'bunker-party/winter-content.json').read_text(encoding='utf-8'));headers={'X-Screen':'mobile','Origin':url};errors=[];baseline=Path(os.environ['BASELINE_ART']).read_text(encoding='utf-8') if os.environ.get('BASELINE_ART') else None
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME') or None,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for sid in [x['id'] for x in content['scenarios']]+['05']:
  seasonal=sid.startswith('ny'); code='import {startServer} from "./bunker-party/runtime.mjs";await startServer({port:'+str(port)+',root:'+json.dumps(str(root/'bunker-party/public'))+',ip:"127.0.0.1",voiceConfig:null,narratorSelector:null});process.stdin.resume();'
  proc=subprocess.Popen(['node','--input-type=module','-e',code],cwd=root,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
  try:
   for _ in range(60):
    try:urllib.request.urlopen(url+'/tv',timeout=.4);break
    except Exception:
     if proc.poll() is not None:raise RuntimeError('Incident test server exited')
     time.sleep(.1)
   else:raise RuntimeError('Incident test server did not start')
   cs=[b.new_context(viewport={'width':320,'height':568}) for _ in range(4)];tv=b.new_context(viewport={'width':1280,'height':720});page=tv.new_page();phone=cs[0].new_page();views=[('after',page,phone)]
   if baseline:
    oldtv=tv.new_page();oldphone=cs[0].new_page()
    for p in (oldtv,oldphone):p.route('**/art.js',lambda route:route.fulfill(body=baseline,content_type='text/javascript'))
    views.append(('before',oldtv,oldphone))
   for _,a,z in views:
    for p,path in ((a,'/tv'),(z,'/')):p.on('pageerror',lambda e: errors.append(str(e)));p.goto(url+path);p.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='lobby'")
   def act(i,t,**kwargs):
    a=cs[i].request.get(url+'/api',headers=headers).json();r=cs[i].request.post(url+'/api',headers=headers,data={'type':t,'phaseId':a['phaseId'],**kwargs});assert r.status==200,(t,r.status,r.text());return r.json()
   for i in range(4):act(i,'join',avatar=i+1,value='Участник '+str(i+1))
   act(0,'settings',value={'audience':'family','rulesGuide':False,'newYear':seasonal});[act(i,'ready',value=True) for i in range(4)];act(0,'start',scenarioId=sid)
   expected=('new/a/ny-cat'+sid[2:]+'.webp') if seasonal else 'a/cat05.webp'; title=next((x['title'] for x in content['scenarios'] if x['id']==sid),None)
   r=tv.request.get(url+'/'+expected);entry=manifest['newVisuals'][expected.removeprefix('new/')] if seasonal else manifest['visuals'][expected];assert r.status==200 and hashlib.sha256(r.body()).hexdigest()==entry['winterSha256' if seasonal else 'neutralSha256']
   result=[]
   for label,a,z in views:
    for p in (a,z):p.wait_for_function("(id)=>v?.scenario?.id===id&&v?.introBeat==='catastrophe'",arg=sid)
    a.wait_for_timeout(300)
    for p,selector,kind in ((a,'.broadcast-scene','tv'),(z,'.phone-brief','phone')):
     region=p.locator(selector);assert region.count()==1,(sid,label,kind);img=region.locator('img').first;src=img.get_attribute('src');assert img.evaluate('(x)=>x.complete&&x.naturalWidth===128&&x.naturalHeight===128'),(sid,src)
     if title:assert title.casefold() in region.inner_text().casefold(),(sid,region.inner_text())
     if label=='after' or not seasonal:assert src.endswith(expected),(sid,label,src,expected)
     else:assert '/ny-cat' not in src and 'new/a/cat' in src,(sid,src)
     assert p.evaluate('()=>document.documentElement.scrollWidth<=innerWidth+1');box=img.bounding_box();assert box['width']>=20 and abs(box['width']-box['height'])<=1,(sid,kind,box)
     region.screenshot(path=str(out/f'{sid}-{kind}-{label}.png'));result.append({'kind':kind,'label':label,'src':src,'width':box['width'],'height':box['height']})
   if baseline:
    for kind in ('tv','phone'):
     q=[x for x in result if x['kind']==kind];assert q[0]['width']==q[1]['width'] and q[0]['height']==q[1]['height'],(sid,q)
   (out/f'{sid}.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));print('PASS',sid,result,flush=True)
   for c in cs+[tv]:c.close()
  finally:proc.terminate();proc.wait(timeout=8)
 b.close()
assert not errors,errors
print('PASS 8 winter incident icons on live TV and phone; exact neutral unchanged; no JS or overflow')
