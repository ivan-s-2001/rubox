"""Actual live 5-player receipt and eliminated-player composition with 200% text."""
import json,subprocess,time,os
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
ROOT=Path(os.environ.get('ROOT',Path(__file__).resolve().parents[1]));OUT=Path(os.environ.get('OUT',ROOT/'qa/phone-direction'));OUT.mkdir(parents=True,exist_ok=True)
# Optional route overrides are used only for pre-integration QA. CI uses actual installed source.
PATCH=Path(os.environ['QA_PHONE_PATCH']) if os.environ.get('QA_PHONE_PATCH') else None
PORT=int(os.environ.get('QA_PORT','8989'));URL=f'http://127.0.0.1:{PORT}';H={'X-Screen':'mobile','Origin':URL}
cmd='import {startServer} from "./bunker-party/runtime.mjs";const s=await startServer({port:'+str(PORT)+',root:process.cwd()+"/bunker-party/public",voiceConfig:null,narratorSelector:null});process.stdin.resume();process.stdin.once("data",()=>s.close().then(()=>process.exit(0)));'
proc=subprocess.Popen(['node','--input-type=module','-e',cmd],cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
report={}
try:
 for _ in range(120):
  try:
   if urlopen(URL+'/tv',timeout=.5).status==200:break
  except OSError:time.sleep(.12)
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
  cs=[b.new_context(**{**pw.devices['iPhone 13'],'viewport':{'width':320 if i%2==0 else 390,'height':568 if i%2==0 else 844},'device_scale_factor':1,'locale':'ru-RU'}) for i in range(5)]
  pages=[c.new_page() for c in cs[:2]];errs=[];native=[]
  def patch_page(p,en=True):
   if not PATCH:return
   for pat in ['**/phone.js','**/phone.css']:p.unroute(pat)
   if en:
    p.route('**/phone.js',lambda route:route.fulfill(path=str(PATCH/'phone.js'),content_type='application/javascript'))
    p.route('**/phone.css',lambda route:route.fulfill(path=str(PATCH/'phone.css'),content_type='text/css'))
  def get(i=0):return cs[i].request.get(URL+'/api',headers=H).json()
  def act(i,t,**kwargs):
   s=get(i);r=cs[i].request.post(URL+'/api',headers=H,data={'type':t,'phaseId':s['phaseId'],**kwargs});assert r.status==200,(t,r.status,r.text());return r.json()
  def sync(i=0):
   s=get(i);pages[i].wait_for_function('(x)=>v?.stamp===x',arg=s['stamp'],timeout=8000);return s
  def click(i,key):pages[i].locator(f'[data-key="{key}"]:visible').first.tap(timeout=6500)
  def shot(i,name,full=False,zoom=False):
   p=pages[i];sync(i);p.evaluate('()=>window.scrollTo(0,0)')
   if zoom:
    # Scale each text-bearing element exactly once by 200% (not a claim
    # of native iOS accessibility settings); original width remains 320/390.
    p.evaluate("""()=>{const es=[...document.querySelectorAll('main .phone-panel,main .phone-panel *')].filter(e=>e.childNodes.length&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()));const fs=es.map(e=>parseFloat(getComputedStyle(e).fontSize));es.forEach((e,i)=>{e.style.setProperty('font-size',(fs[i]*2)+'px','important')})}""")
   p.wait_for_timeout(300)
   data=p.evaluate("""()=>{const panel=document.querySelector('.phone-vote,.phone-elimination');let over=[];if(panel){const b=panel.getBoundingClientRect();const w=document.createTreeWalker(panel,NodeFilter.SHOW_TEXT);while(w.nextNode()){const n=w.currentNode;if(!n.textContent.trim())continue;const r=new Range();r.selectNodeContents(n);for(const q of r.getClientRects()){if(q.width&&q.height&&(q.left<b.left-2||q.right>b.right+2))over.push(n.textContent)}}}return {w:innerWidth,h:innerHeight,scrollW:document.documentElement.scrollWidth,textOverflow:over,text:panel?.innerText||'',font:getComputedStyle(panel?.querySelector('h2')||document.body).fontSize}}""")
   p.screenshot(path=str(OUT/(name+'.png')),full_page=full)
   assert data['scrollW']<=data['w']+1 and not data['textOverflow'],(name,data)
   report[name]=data
  for i in range(5):act(i,'join',avatar=i+1,value=('ДлинноеИмяБезПробела' if i==0 else f'Участник длинный {i+1}'))
  for i,p in enumerate(pages):
   p.add_init_script("(()=>{window.__phoneAnimations=[];const original=Element.prototype.animate;Element.prototype.animate=function(...args){if(document.body?.classList.contains('phone'))window.__phoneAnimations.push({cls:String(this.className),key:this.dataset?.key||'',duration:args[1]?.duration});return original.apply(this,args)}})()")
   if i==1:p.emulate_media(reduced_motion='reduce')
   patch_page(p);p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:(native.append(d.message),d.dismiss()));p.goto(URL);sync(i)
  ids=[get(i)['mine'] for i in range(5)]
  act(0,'narration',value=False);act(0,'settings',value={'rulesGuide':True,'storyMode':False,'specialMode':'abilities'})
  for i in range(5):act(i,'ready',value=True)
  act(0,'start',scenarioId='05')
  saw_role=False;saw_rules=0
  for _ in range(140):
   s=get();ph=s['phase']
   if ph=='vote':break
   if ph=='rules':
    sync(0);page=s['rulesGuide']['page'];saw_rules+=1
    tip={'discussion':'Задать вопрос','vote':'За попадание получишь очко'}.get(s['rulesGuide']['key'])
    if tip:assert tip in pages[0].locator('.phone-rule-list').text_content()
    assert pages[0].evaluate("window.__phoneAnimations.filter(x=>x.cls.includes('phone-rules')).length")==page
    pages[0].wait_for_timeout(240)
    assert pages[0].evaluate("window.__phoneAnimations.filter(x=>x.cls.includes('phone-rules')).length")==page
    act(0,'rule-next',skipNarration=True,confirm=True)
    continue
   if ph=='reveal':
    z=ids.index(s['activeId']);a=get(z)
    if a['me']['canReveal']:
     if not saw_role and z==0:
      sync(0);sync(1)
      assert pages[0].locator('.phone-turn-mine b').text_content()=='Твой ход'
      assert pages[1].locator('.phone-turn-person b').text_content()=='Выбирает карту'
      saw_role=True
     act(z,'reveal',cardId=next(c['id'] for c in a['me']['cards'] if not c['revealed'] and (s['round']!=1 or c['categoryId']=='profession')))
    elif a['me']['canBeginSpeech']:act(z,'begin-speech',skipNarration=True)
    else:act(z,'done')
   else:act(0,'advance',skipNarration=True,confirm=True)
  assert get()['phase']=='vote' and saw_role and saw_rules==4
  assert pages[1].evaluate('window.__phoneAnimations.length')==0
  sync(0);click(0,'vote:'+ids[1]);click(0,'action-confirm');sync();assert get()['me']['voteTargetId']==ids[1]
  assert not get(1)['me'].get('voteTargetId') and not pages[0].locator('main [data-key^="vote:"]').count()
  shot(0,'receipt-320')
  assert pages[0].evaluate("window.__phoneAnimations.some(x=>x.cls.includes('phone-ballot-receipt'))")
  shot(0,'receipt-320-200pct',True,True)
  pages[0].reload();sync()
  pages[0].set_viewport_size({'width':844,'height':390});shot(0,'receipt-landscape')
  pages[0].set_viewport_size({'width':320,'height':568})
  for i in range(1,5):act(i,'vote',targetId=ids[0])
  assert get()['phase']=='elimination' and get()['result']['eliminatedId']==ids[0]
  pages[0].reload();sync();assert get()['leader']==ids[0] and not get()['me']['alive']
  assert pages[0].locator('main [data-key=host]').is_visible()
  click(0,'host');assert pages[0].locator('dialog[open]').count() and pages[0].locator('dialog [data-key=advance]').is_enabled()
  click(0,'close')
  for i,name in [(0,'eliminated-320'),(1,'continues-390')]:
   shot(i,name+'-after')
   assert ('Ты выбываешь' if i==0 else 'Ты продолжаешь борьбу') in pages[i].locator('.phone-elimination').text_content()
   shot(i,name+'-200pct',True,True)
  assert not errs and not native
  report['rules']=saw_rules;report['own_role']=saw_role
  report['errors']=errs;report['native']=native;report['success']=True;b.close()
finally:
 (OUT/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));proc.stdin.write(b'\n');proc.stdin.flush();proc.wait(timeout=10)
print('PASS',report['success'],list(report))
