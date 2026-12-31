"""Real projected phases, actual phone DOM, text-only 200% stress and touch reachability.
Network action correctness is covered independently by authenticated live tests.
"""
import json,os,pathlib,subprocess,threading,time
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent
PARTIES=json.loads(subprocess.check_output(['node','rebrand-fixtures.mjs'],cwd=ROOT,text=True))
class H(SimpleHTTPRequestHandler):
 def __init__(self,*x,**k):super().__init__(*x,directory=str(ROOT/'public'),**k)
 def do_GET(self):
  if self.path.split('?')[0]=='/':self.path='/index.html'
  return super().do_GET()
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start();URL=f'http://127.0.0.1:{srv.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']);issues=[];errors=[];count=0
  for w,h in [(320,568),(390,844)]:
   p=b.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce');p.on('pageerror',lambda e:errors.append(str(e)));state={}
   p.add_init_script("(()=>{const original=window.setInterval;window.setInterval=(f,ms,...a)=>ms===550?0:original(f,ms,...a)})()")
   p.route('**/api*',lambda r:r.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False)) if r.request.method=='GET' else r.fulfill(status=403))
   def feed(d):
    now=int(time.time()*1000);state.clear();state.update(d);state.update(urls=[URL],clock=now,serverNow=now,audioSettings={'muted':True,'master':95,'music':80,'sfx':100,'voice':100});
    if state.get('deadline'):state['deadline']=now+20000
   feed(PARTIES[0]['states'][0]['phoneHost']);p.goto(URL);p.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp");p.evaluate('()=>document.fonts.ready')
   for party in PARTIES:
    seen=set()
    for st in party['states']:
     stage=st['tag'].rsplit('-',1)[0] if st['tag'].rsplit('-',1)[-1].isdigit() else st['tag']
     if stage in seen:continue
     seen.add(stage);feed(st['phoneHost']);p.evaluate('d=>{v=d;render(false)}',state)
     for scale in [1,2]:
      if scale==2:p.evaluate("""()=>{const es=[...document.querySelectorAll('main .phone-panel,main .phone-panel *')].filter(e=>e.childNodes.length&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()));const fs=es.map(e=>parseFloat(getComputedStyle(e).fontSize));es.forEach((e,i)=>{e.style.setProperty('font-size',(fs[i]*2)+'px','important')})}""")
      bad=p.evaluate('''()=>{const bad=[];for(const panel of document.querySelectorAll('main .phone-panel')){const b=panel.getBoundingClientRect();const walker=document.createTreeWalker(panel,NodeFilter.SHOW_TEXT);while(walker.nextNode()){const n=walker.currentNode;if(!n.textContent.trim()||n.parentElement.closest('.approved-icon,.approved-portrait,.approved-scenario'))continue;const r=new Range();r.selectNodeContents(n);for(const q of r.getClientRects()){if(q.width&&q.height&&(q.left<b.left-2||q.right>b.right+2))bad.push({text:n.textContent.slice(0,40),cl:n.parentElement.className,left:Math.round(q.left-b.left),right:Math.round(q.right-b.right)})}}}return {overflow:document.documentElement.scrollWidth>innerWidth+2,bad}}''')
      count+=1
      if bad['overflow'] or bad['bad']:issues.append({'n':party['n'],'audience':party['audience'],'phase':stage,'width':w,'scale':scale,**bad})
   p.close()
  b.close();print('Phase layout checks:',count,'issues:',len(issues),'JS errors:',len(errors));print(json.dumps(issues[:20],ensure_ascii=False,indent=2));assert not errors;assert not issues
finally:srv.shutdown()
