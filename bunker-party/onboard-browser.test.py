import os,json,time,subprocess
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
root=Path(os.environ.get('ROOT',Path(__file__).resolve().parents[1])).resolve();out=Path(os.environ.get('OUT',str(root/'qa/onboard')));out.mkdir(parents=True,exist_ok=True)
port=int(os.environ.get('QA_PORT',os.environ.get('PORT','8801')));url=f'http://127.0.0.1:{port}';headers={'X-Screen':'mobile','Origin':url};report={'checks':{},'errors':[],'native':[]};cmd=f'import {{startServer}} from "./bunker-party/runtime.mjs";const s=await startServer({{port:{port},root:{json.dumps(str(root/"bunker-party/public"))},voiceConfig:null,narratorSelector:null}});process.stdin.resume();process.stdin.once("data",()=>s.close().then(()=>process.exit(0)));'
proc=subprocess.Popen(['node','--input-type=module','-e',cmd],cwd=root,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
try:
 for _ in range(100):
  try:
   if urlopen(url+'/tv',timeout=.5).status==200:break
  except OSError:time.sleep(.15)
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']);cs=[b.new_context(viewport={'width':320 if i%2==0 else 390,'height':568 if i%2==0 else 844},has_touch=True,is_mobile=True,locale='ru-RU') for i in range(6)];p=cs[0].new_page();p1=cs[1].new_page();other=cs[5].new_page()
  def get(i=0):return cs[i].request.get(url+'/api',headers=headers).json()
  def act(i,t,status=200,**kw):
   r=cs[i].request.post(url+'/api',headers=headers,data={'type':t,'phaseId':get(i)['phaseId'],**kw});assert r.status==status,(t,r.status,r.text());return r.json()
  def sync(page=p,i=0):
   s=get(i);page.wait_for_function('(x)=>v?.stamp===x',arg=s['stamp'],timeout=8000);return s
  def click(key,page=p):page.locator(f'[data-key="{key}"]:visible').first.tap(timeout=5000)
  for page in [p,p1,other]:page.on('pageerror',lambda e:report['errors'].append(str(e)));page.on('dialog',lambda d:(report['native'].append(d.message),d.dismiss()))
  def snap(page,name):page.screenshot(path=str(out/(name+'.png')))
  c=report['checks']
  for page,i in [(p,0),(p1,1)]:
   page.goto(url);sync(page,i);snap(page,f'clean-{320 if i==0 else 390}');c[f'join{320 if i==0 else 390}']=page.evaluate('()=>{let b=document.querySelector("[data-key=join]").getBoundingClientRect();return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,ctaBottom:b.bottom,viewportHeight:innerHeight,hint:document.querySelector(".phone-join").innerText}}')
  resp=other.goto(url+'/invalid-room-link');snap(other,'wrong-url');c['wrongPath']={'status':resp.status,'body':other.locator('body').inner_text()};assert resp.status==404 and 'Ссылка не найдена' in c['wrongPath']['body'];other.get_by_role('link',name='Открыть вход в игру').tap();sync(other,5);assert other.locator('[data-key=join]').count()==1;c['wrongPathRecovery']=True
  resp=other.goto(url+'/no-such-image.webp');c['missingAsset']={'status':resp.status,'body':other.locator('body').inner_text()};assert resp.status==404 and 'ENOENT' not in c['missingAsset']['body'];image=cs[5].request.get(url+'/no-such-image.webp',headers={'Accept':'image/webp'});assert image.status==404 and image.text()=='Ресурс не найден';c['missingSubresource']={'status':image.status,'body':image.text()}
  other.goto(url+'/?code=INVALID');sync(other,5);c['codeFieldExists']=other.locator('input').count()>1
  assert p.locator('input').get_attribute('maxlength')=='20';c['nameMaxLength']=20
  posts=[];p.on('request',lambda r:posts.append(r.post_data_json) if r.url.endswith('/api') and r.method=='POST' else None)
  click('join');p.wait_for_timeout(200);c['emptyName']={'postCount':len(posts),'validity':p.locator('input').evaluate('e=>e.validationMessage'),'focused':p.locator('input').evaluate('e=>e===document.activeElement')};snap(p,'empty-name');p.locator('input').fill('   ');click('join');assert len(posts)==0
  p.locator('input').fill('хуй');click('join');p.locator('#toast').filter(has_text='Семейный').wait_for(timeout=5000);c['invalidFamilyName']={'text':p.locator('#toast').inner_text(),'stillGuest':get()['mine'] is None,'retainedInput':p.locator('input').input_value()};snap(p,'invalid-family-name');assert p.locator('[data-key=join]').is_enabled() and 'Войти' in p.locator('[data-key=join]').inner_text()
  p.locator('input').fill('Ведущий длинное имя')
  def delay(route):
   if route.request.method=='POST' and route.request.post_data_json.get('type')=='join':
    c['slowJoin']=p.evaluate('()=>{let b=document.querySelector("[data-key=join]");return {label:b.innerText,disabled:b.disabled,busy:document.querySelector("main").getAttribute("aria-busy"),status:document.querySelector("#connection").innerText}}');snap(p,'slow-join');p.evaluate('()=>document.querySelector("[data-key=join]").click()');time.sleep(1.3)
   route.continue_()
  p.route('**/api',delay);before=len(posts);click('join');p.wait_for_function('()=>!!v?.mine');p.unroute('**/api');assert len(posts)-before==1;host=get()['mine'];assert c['slowJoin']['label']=='Подключаемся…' and c['slowJoin']['disabled'];c['slowJoin']['postCount']=len(posts)-before;c['slowJoin']['hostAssigned']=get()['leader']==host;sync();snap(p,'host-one')
  assert p.locator('[data-key=start]').is_disabled();click('ready');sync();assert p.locator('[data-key=start]').is_disabled();c['minPlayers']={'disabled':True,'error':act(0,'start',status=400).get('error')}
  click('settings');click('set:audience');sync();assert get()['config']['audience']=='adult';assert not get()['roster'][0]['ready'];snap(p,'adult-settings');click('close')
  sync(p1,1);p1.locator('input').fill('Гость 02');p1.locator('[data-key="av:2"]').tap();lost=[]
  def fail_first(route):
   if route.request.method=='POST' and route.request.post_data_json.get('type')=='join':route.abort('failed')
   else:route.continue_()
  p1.route('**/api',fail_first);click('join',p1);p1.wait_for_function('()=>!document.querySelector("main")?.hasAttribute("aria-busy")');p1.unroute('**/api');assert get(1)['mine'] is None and p1.locator('[data-key=join]').is_enabled() and 'Войти' in p1.locator('[data-key=join]').inner_text();c['failedJoinRetryable']=True
  def lose(route):
   if route.request.method=='POST' and route.request.post_data_json.get('type')=='join':
    result=route.fetch();lost.append(result.status);route.abort('failed')
   else:route.continue_()
  p1.route('**/api',lose);click('join',p1);p1.wait_for_function('()=>!!v?.mine',timeout=8000);p1.unroute('**/api');guest=get(1)['mine'];assert lost==[200];c['lostJoinResponse']={'committed':lost,'joinedAfterPoll':bool(guest),'rosterCount':len(get()['roster'])};snap(p1,'guest-recovered')
  assert not p1.locator('[data-key=settings]').count() and not p1.locator('[data-key=start]').count() and not p1.locator('[data-key=bot-fast]').count();c['unauthorizedSettings']=act(1,'settings',status=400,value={'audience':'family'}).get('error');c['unauthorizedBots']=act(1,'bot-add',status=400,count=1).get('error');c['unauthorizedStart']=act(1,'start',status=400).get('error')
  sync();click('bot-add:2');sync();assert len(get()['roster'])==4;assert p.locator('[data-key=start]').is_disabled();snap(p,'host-bots');c['bots']={'fourPlayers':len(get()['roster'])==4,'botCount':get()['botSettings']['count'],'text':p.locator('.bot-controls').inner_text()};click('bot-fast');sync();assert get()['botSettings']['fast'];click('bot-clear');sync();assert len(get()['roster'])==2;click('bot-add:2');sync()
  p.reload();sync();assert get()['mine']==host and get()['leader']==host;c['sameCookieRejoin']=True
  act(0,'narration',value=False);act(0,'ready',value=True);act(1,'ready',value=True);sync();assert not p.locator('[data-key=start]').is_disabled();click('start');sync();assert get()['phase']!='lobby';other.reload();s=sync(other,5);assert s['mine'] is None;c['lateJoin']={'text':other.locator('main').inner_text(),'buttons':other.locator('main button').count(),'hasCards':bool(s.get('me'))};snap(other,'late-guest')
  cs[1].clear_cookies();p1.reload();s=sync(p1,1);assert s['mine'] is None;c['cookieLost']={'text':p1.locator('main').inner_text(),'canReclaimByName':False};snap(p1,'lost-cookie');assert 'прежнем браузере' in c['cookieLost']['text'] and p1.locator('[data-key=return-code]').count()==1 and not s.get('me');cs[1].clear_cookies();cs[1].add_cookies([{'name':'rb','value':'00000000-0000-0000-0000-000000000000','url':url}]);p1.reload();s=sync(p1,1);assert s['mine'] is None and not s.get('me');assert 'прежнем браузере' in p1.locator('main').inner_text();c['unknownCookieSafe']=True;assert not report['errors'] and not report['native'];b.close()
finally:
 (out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));proc.stdin.write(b'\n');proc.stdin.flush();proc.wait(timeout=10)
print(json.dumps(report,ensure_ascii=False,indent=2))
