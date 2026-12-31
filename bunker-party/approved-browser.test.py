"""Chromium smoke: actual engine snapshots feed the real phone and TV entry points.
Does not simulate the network transport; separate transport and bot tests cover that.
"""
import json,os,pathlib,subprocess,threading,time
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent
PARTIES=json.loads(subprocess.check_output(['node','rebrand-fixtures.mjs'],cwd=ROOT,text=True))
class H(SimpleHTTPRequestHandler):
 def __init__(self,*x,**k):super().__init__(*x,directory=str(ROOT/'public'),**k)
 def do_GET(self):
  path=self.path.split('?')[0]
  if path in ('/','/tv'): self.path='/index.html'
  elif path in ('/new/style.css','/new/phone.css'): self.path=path[4:]
  try:super().do_GET()
  except (BrokenPipeError,ConnectionResetError):pass
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start();URL=f'http://127.0.0.1:{srv.server_port}'
REPORT=pathlib.Path(os.environ.get('QA_REPORT','/tmp/shlyuz-approved-browser.json'));SHOTS=pathlib.Path(os.environ.get('QA_SHOTS','/tmp/shlyuz-approved-browser-shots'));SHOTS.mkdir(parents=True,exist_ok=True)
TVSELECTOR=os.environ.get('QA_TV_ROOT','.approved-stage,#approved-stage,.approved-tv-stage,#approved-tv-stage,[data-approved-stage]')
checks=[]; errors=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
  for role,w,h in [('tv',1280,720),('tv',1920,1080),('phone',320,568),('phone',390,844)]:
   page=browser.new_page(viewport={'width':w,'height':h},reduced_motion='reduce')
   page.add_init_script("(()=>{const orig=window.setInterval;window.setInterval=function(f,ms,...a){return ms===550?0:orig.call(this,f,ms,...a)}})()")
   state={}
   def feed(s):
    now=int(time.time()*1000);state.clear();state.update(s);state.update(urls=[URL],clock=now,serverNow=now,audioSettings={'muted':True,'master':95,'music':80,'ambience':0,'sfx':100,'voice':100})
    if state.get('deadline'):state['deadline']=now+20000
   page.route('**/api*',lambda route:route.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False)) if route.request.method=='GET' else route.fulfill(status=403))
   page.on('pageerror',lambda e:errors.append(str(e)));feed(PARTIES[0]['states'][0][role]);page.goto(URL+('/tv' if role=='tv' else '/'))
   page.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp");page.evaluate('()=>document.fonts.ready')
   for party in PARTIES:
    for st in party['states']:
     for actual in [role]+(['phoneHost'] if role=='phone' and st['phoneId']!=st['hostId'] else []):
      feed(st[actual]);page.evaluate('d=>{v=d;render(false)}',state)
      selector=TVSELECTOR if role=='tv' else 'main'
      page.locator(selector).first.wait_for(state='visible',timeout=3000)
      m=page.evaluate('''([selector,sentinel])=>{const el=document.querySelector(selector);const r=el.getBoundingClientRect();return {w:innerWidth,h:innerHeight,x:r.x,y:r.y,boxW:r.width,boxH:r.height,scrollW:document.documentElement.scrollWidth,scrollH:document.documentElement.scrollHeight,private:el.textContent.includes(sentinel),timer:document.querySelector('#timer')?.innerText||'',buttons:[...el.querySelectorAll('button:not(:disabled)')].filter(e=>e.getClientRects().length).length}}''',[selector,party['sentinel']]);key=[party['n'],party['winter'],party['audience'],st['tag'],actual,w,h]
      assert m['scrollW']<=w+2,(key,'horizontal overflow',m)
      if role=='tv':
       assert not m['private'],(key,'private marker leaked');assert m['boxW']>0 and m['boxH']>0,(key,'empty stage',m)
       assert m['scrollH']<=h+2,(key,'TV overflows',m)
       if st['tag']=='reveal-choose-1':
        page.evaluate("()=>{window.roomRetentionProbe=document.querySelector('.approved-room-backdrop');}")
        assert page.evaluate("()=>!!window.roomRetentionProbe"),key
       if st['tag'] in ('reveal-announce-1','reveal-speak-1'):
        assert page.evaluate("()=>window.roomRetentionProbe===document.querySelector('.approved-room-backdrop')"),(key,'same-room backdrop replaced')
       if st['tag']=='reveal-speak-1':
        assert page.evaluate("""()=>{const stage=document.querySelector('.approved-stage'),body=document.body;const observer=new MutationObserver(()=>{});observer.observe(body,{attributes:true});observer.observe(stage,{attributes:true});render(false);const count=observer.takeRecords().length;observer.disconnect();return count===0}"""),(key,'identical public view invalidated body/stage')

      checks.append({'key':key,'metrics':m})
      if party['audience']=='family' and not party['winter'] and w in (1280,390) and actual==role and st['tag'] in ('lobby-ready','intro-catastrophe','intro-shelter','round-1','reveal-choose-1','reveal-announce-1','discussion-1','vote-3','final'):
       page.screenshot(path=str(SHOTS/f'{role}-{party["n"]}-{st["tag"]}.jpg'),type='jpeg',quality=84,full_page=role=='phone')
    print(role,w,party['n'],party['winter'],party['audience'],len(checks),flush=True)
   page.close()
  # Inspect every native drawing at once, with animation frozen at its
  # resting pose. Use the same shipped script and styles as the controller.
  proof=browser.new_page(viewport={'width':1500,'height':900},reduced_motion='reduce')
  proof.add_style_tag(path=str(ROOT/'public/approved-prototype.css'))
  proof.add_script_tag(path=str(ROOT/'public/approved-prototype.js'))
  proof.add_style_tag(content="""
   body {margin:0;background:#201e2e}
   #sheet{display:grid;grid-template-columns:repeat(10,1fr);padding:20px;gap:4px}
   #sheet>div{background:#383547;display:grid;place-items:center;position:relative;min-height:145px}
   #sheet>div:nth-child(3n){background:#423b4b}
   #sheet b{position:absolute;bottom:4px;left:8px;font:700 13px monospace;color:#ffe9b8}
  """)
  count=proof.evaluate("""()=>{
    const api=window.ShlyuzApproved;
    document.body.innerHTML='<main id="sheet">'+api.props.map((key,i)=>'<div>'+api.icon(key,125)+'<b>'+String(i+1).padStart(3,'0')+'</b></div>').join('')+'</main>';
    return [...document.querySelectorAll('.approved-icon')].filter(e=>{
      const r=e.querySelector('.pic')?.getBoundingClientRect();
      return r&&r.width>90&&r.height>90&&!e.querySelector('[data-art-fallback],img,svg');
    }).length
  }""")
  assert count==proof.evaluate('()=>window.ShlyuzApproved.props.length') and count>=150,count
  proof.screenshot(path=str(SHOTS/'props.png'),full_page=True)
  proof.emulate_media(reduced_motion='no-preference')
  actors=proof.evaluate("""()=>{
    const sheet=document.querySelector('#sheet');
    sheet.style.gridTemplateColumns='repeat(4,1fr)';
    sheet.innerHTML=Array.from({length:16},(_,i)=>'<div>'+window.ShlyuzApproved.portrait(i+1,206,'speaking')+'<b>'+String(i+1).padStart(2,'0')+'</b></div>').join('');
    return Array.from(document.querySelectorAll('.sl-actor'),e=>e.getAnimations({subtree:true}).map(a=>a.animationName))
  }""")
  assert len(actors)==16 and all('headbob' in a and 'blink' in a and 'gaze' in a and ('sl-talking' in a or 'sl-filter' in a) for a in actors),actors
  proof.screenshot(path=str(SHOTS/'cast.png'),full_page=True)
  proof.close()
  browser.close()
finally:
 srv.shutdown();REPORT.write_text(json.dumps({'checks':checks,'pageErrors':errors},ensure_ascii=False,indent=2))
assert not errors,errors[:10]
print('Passed',len(checks),'fixture browser renders')
