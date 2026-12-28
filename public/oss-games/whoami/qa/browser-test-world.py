import os,time,subprocess,re,sys,urllib.request,json,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[3]
PROOF=Path(os.environ.get('WHOAMI_PROOF_DIR','/tmp/rubox-whoami-proof'));PROOF.mkdir(parents=True,exist_ok=True)
N=int(os.environ.get('WHOAMI_PLAYER_COUNT','5'));W=int(os.environ.get('WHOAMI_WIDTH','1920'));H=int(os.environ.get('WHOAMI_HEIGHT','1080'))
hub_script=os.environ['WHOAMI_HUB_SCRIPT']
hub='http://127.0.0.1:8963'
url='http://127.0.0.1:8964/oss-games/whoami/index.html?hub='+hub+'&lang=ru'+('&render=2d' if os.environ.get('WHOAMI_FORCE_2D') else '&render=low')
procs=[]
def boot(cmd,endpoint):
 p=subprocess.Popen(cmd,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);procs.append(p)
 for _ in range(60):
  try:
   urllib.request.urlopen(endpoint,timeout=.5).close();return
  except: time.sleep(.1)
 raise RuntimeError(endpoint)
def wait(fn,t=12):
 end=time.time()+t
 while time.time()<end:
  try:
   if fn():return True
  except Exception:pass
  time.sleep(.1)
 return False
def check(v,s):
 assert v,s
 print('PASS',s,flush=True)
def state(p):return p.evaluate('WhoApp.state()')
def contains(p,c):
 return bool(re.search(r'(?<![а-яёa-z])'+re.escape(c.lower())+r'(?![а-яёa-z])',p.locator('body').inner_text().lower()))
def tap(p,t):
 p.locator('.opts .btn:not([disabled])').filter(has_text=re.compile('^'+re.escape(t))).first.tap(timeout=8000)
def screen(p,n):return p.evaluate('TV.current().name')==n
def shot(p,n):
 p.wait_for_timeout(120 if n=='06-reveal' else (250 if n!='07-result' else 850))
 if n in ['01-home','02-lobby','03-tv-show','04-play','05-claim','06-reveal','07-result']:
  d=p.evaluate('window.__who3dDiagnostics?.()'); print('3D',n,d,flush=True);
  if os.environ.get('WHOAMI_FORCE_2D'): assert d is None,d
  else: assert d and d['available'] and d['active'] and d['draws']>0,d
 if n in ['03-tv-show','04-play','05-claim','06-reveal']:
  g=p.evaluate("(()=>{let s=document.querySelector('.tv-stage');let r=s.getBoundingClientRect();return [s.scrollLeft,s.scrollTop,r.x,r.y,r.width,r.height]})()");print('GEOM',n,g,flush=True);assert g[0:2]==[0,0],g
  if n=='06-reveal':
   b=p.locator('.reveal-card:visible').first.bounding_box();assert b and b['x']>=g[2] and b['x']+b['width']<=g[2]+g[4] and b['y']>=g[3] and b['y']+b['height']<=g[3]+g[5],b
 
 if 'phone' not in n and n!='03-tv-show':
  sess=p.context.new_cdp_session(p); data=sess.send('Page.captureScreenshot', {'format':'png','fromSurface':True,'captureBeyondViewport':False})['data']; (PROOF/(n+'.png')).write_bytes(base64.b64decode(data)); sess.detach()
def word(p):return p.evaluate("document.querySelector('.cardbox .word')?.textContent?.trim() || null")
try:
 boot([sys.executable,hub_script,'--host','127.0.0.1','--port','8963','--state',str(PROOF/'hub.json'),'--no-build'],hub+'/health')
 boot([sys.executable,'-m','http.server','8964','--bind','127.0.0.1','--directory',str(ROOT)],url)
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  errors=[]
  tv=b.new_page(viewport={'width':W,'height':H}, reduced_motion='reduce')
  tv.on('pageerror',lambda e: errors.append(str(e)))
  tv.goto(url)
  check(wait(lambda:tv.evaluate('WhoApp.hub().usable')),'TV connects to real Party Hub via LAN query')
  check(tv.evaluate('TV.lang')=='ru','Russian default/URL')
  shot(tv,'01-home')
  tv.locator('[data-id="mode-classic"]').click()
  check(wait(lambda:screen(tv,'lobby')),'PC mouse opens native classic lobby')
  code=tv.evaluate('WhoApp.hub().code');check(len(code)==4,'real room code')
  names=['Участник '+str(i+1) for i in range(N)]
  ps=[]
  for n in names:
   ctx=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
   p=ctx.new_page(); p.on('pageerror',lambda e: errors.append(str(e)))
   p.goto(hub+'/?r='+code+'&l=ru')
   p.fill('#name',n);p.tap('#go');ps.append(p)
  check(wait(lambda:tv.locator('.pl').count()==N),f'{N} distinct phone browser sessions joined')
  shot(tv,'02-lobby')
  tv.locator('[data-id="opt-rules"]').click()
  for _ in range(3): tv.locator('[data-id="opt-showSec"]:visible').click()
  tv.keyboard.press('Escape')
  check(wait(lambda:screen(tv,'lobby')),'rules back')
  tv.locator('[data-id="start"]:visible').click()
  check(wait(lambda:screen(tv,'game') and state(tv)['phase']=='deal'),'classic deal starts')
  G=state(tv);cards={G['P'][i]['name']:G['P'][i]['card']['t'] for i in G['seq']}
  check(len(set(cards.values()))==N,f'{N} unique secret cards')
  check(all(not contains(tv,c) for c in cards.values()),'no unguessed card on TV')
  check(wait(lambda:all(word(p)==cards[n] for n,p in zip(names,ps)),14),'each phone displays its assigned card during show window')
  shot(ps[0],'03-phone-card');shot(tv,'03-tv-show')
  check(wait(lambda:all(word(p) is None for p in ps),12),'secrets removed from all phone DOM after show')
  check(wait(lambda:state(tv)['phase']=='play',8),'classic play starts')
  shot(tv,'04-play');shot(ps[0],'04-phone-active');shot(ps[1],'04-phone-voter')
  G=state(tv);first=G['seq'][0]
  tap(ps[1],'Да');check(wait(lambda:state(tv)['turnQ']==1),'yes counts and retains active turn')
  time.sleep(2)
  tap(ps[1],'Нет');check(wait(lambda:state(tv)['turn']!=first),'no moves turn')
  G=state(tv);current=G['P'][G['turn']]['name'];player=ps[names.index(current)]
  old=G['turn'];player.reload();check(wait(lambda:state(tv)['seq'].count(old)==1 and len(state(tv)['seq'])==N),'player reload retains seat and no duplicate')
  check(wait(lambda:'твой ход' in player.locator('body').inner_text().lower()),'reloaded active phone receives correct role')
  check(not contains(player,cards[current]),'reconnected active phone sees no unguessed card')
  tap(player,'Я знаю, кто я!');check(wait(lambda:bool(state(tv)['verify'])),'claim opens review')
  others=[p for p in ps if p is not player]
  check(wait(lambda:contains(others[0],cards[current])),'other phone sees claim answer to judge')
  check(not contains(player,cards[current]),'claimant cannot see own answer before verdict')
  check(all(not contains(tv,c) for c in cards.values()),'TV still withholds secrets during vote')
  shot(tv,'05-claim')
  for p in others[:len(others)//2+1]:
   tap(p,'Да, угадано')
  check(wait(lambda:state(tv)['P'][old]['done']=='guessed'),'majority confirmation reveals correct card')
  check(wait(lambda:contains(tv,cards[current])),'public TV reveals only guessed card')
  check(all(not contains(tv,c) for n,c in cards.items() if n!=current),'TV hides remaining cards')
  shot(tv,'06-reveal')
  tv.get_by_text('Закончить раунд', exact=True).last.click()
  tv.get_by_text('Закончить',exact=True).last.click()
  check(wait(lambda:screen(tv,'result')),'native round results displayed')
  shot(tv,'07-result')
  check(not errors,'no JS exceptions: '+str(errors))
  # custom data schema validation on same game origin (without changing current round)
  check(tv.evaluate("RuBoxWhoamiContent.validate(RuBoxWhoamiContent.defaults()).length")==715,'all 715 defaults validate')
  check(tv.evaluate("(()=>{try{RuBoxWhoamiContent.validate([{set:'bad',t:'x'},{set:'bad',t:'y'}]);return false}catch(e){return true}})()"),'invalid JSON row rejected')
  b.close()
finally:
 for p in procs:
  p.terminate()
  try:p.wait(2)
  except:p.kill()
