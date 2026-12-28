"""Actual five independent phone browser profiles with one public TV; use normal UI actions."""
import os,subprocess,tempfile,time,urllib.request,json
from pathlib import Path
from playwright.sync_api import sync_playwright
testport=os.getenv('RUBOX_TEST_PORT','8787');base=os.getenv('RUBOX_LIVE_BASE','http://127.0.0.1:'+testport)
shots=Path(os.getenv('RUBOX_SHOTS',tempfile.gettempdir()));shots.mkdir(parents=True,exist_ok=True)
real=os.getenv('RUBOX_REAL_LAN')=='1'
env={**os.environ,'PORT':testport,'RUBOX_DATA_DIR':tempfile.mkdtemp(prefix='bunker-qa-')}
if not real:env.update({'RUBOX_TEST_LAN':'1','RUBOX_LAN_IP':'192.168.137.1'})
server=None if os.getenv('RUBOX_LIVE_BASE') else subprocess.Popen(['node','--import','tsx','server/index.ts'],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
def delay(page,n=150):page.wait_for_timeout(n)
def phase(host):return host.locator('.bunker-tv').get_attribute('data-phase')
try:
 for _ in range(60):
  try:urllib.request.urlopen(base+'/health',timeout=.4);break
  except:time.sleep(.2)
 else:raise Exception('server not ready')
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None,args=['--no-sandbox'])
  host=browser.new_page(viewport={'width':int(os.getenv('RUBOX_TV_WIDTH','1440')),'height':int(os.getenv('RUBOX_TV_HEIGHT','900'))});errors=[];host.on('pageerror',lambda e:errors.append(str(e)))
  voice_responses=[]
  host.on('response',lambda r:voice_responses.append((r.url,r.status)) if '/api/voice?' in r.url else None)
  host.add_init_script('''(()=>{window.__voicePlays=0;window.__voiceEnds=0;window.__voiceOverlap=false;const active=new Set();const play=HTMLMediaElement.prototype.play;const pause=HTMLMediaElement.prototype.pause;HTMLMediaElement.prototype.play=function(...args){const result=play.apply(this,args);if(this.src.startsWith("blob:")){result.then(()=>{if(!this.paused){active.add(this);window.__voicePlays++;if(active.size>1)window.__voiceOverlap=true;}this.addEventListener("ended",()=>{active.delete(this);window.__voiceEnds++},{once:true});}).catch(()=>{});}return result;};HTMLMediaElement.prototype.pause=function(...args){active.delete(this);return pause.apply(this,args)}})()''')
  host.goto(base);host.locator('#create').click();code=host.locator('.code').inner_text();host.wait_for_function('()=>document.querySelector(".qr")?.naturalWidth>0')
  join=host.locator('.address').inner_text() if real else base+'/?join='+code
  if real:
   assert '127.0.0.1' not in join and 'localhost' not in join,join
   assert json.load(urllib.request.urlopen(join.split('/?')[0]+'/health',timeout=5))['status']=='ok'
   import cv2,numpy as np
   raw=urllib.request.urlopen(base+host.locator('.qr').get_attribute('src'),timeout=8).read();decoded=cv2.QRCodeDetector().detectAndDecode(cv2.imdecode(np.frombuffer(raw,np.uint8),cv2.IMREAD_COLOR))[0]
   assert decoded==join,(decoded,join)
  ps=[]
  for i in range(5):
   ctx=browser.new_context(viewport={'width':320,'height':568},has_touch=True,is_mobile=True);phone=ctx.new_page();phone.on('pageerror',lambda e:errors.append(str(e)));phone.goto(join);phone.locator('#name').fill('Игрок '+str(i+1));phone.locator('#join button').click();phone.locator('#ready').click();phone.get_by_role('button',name='Отменить готовность').wait_for();ps.append(phone)
  assert host.locator('#speech-duration,#debate-duration').count()==0;host.screenshot(path=str(shots/'bunker-lobby.png'))
  
  if os.getenv('RUBOX_VOICE_STYLE')=='duty':host.locator('#voice-style').select_option('duty');host.wait_for_timeout(500)
  host.locator('#start').click();host.locator('.bunker-tv[data-phase=intro]').wait_for()
  host.locator('.bunker-tv[data-beat=catastrophe]').wait_for(timeout=10000);host.screenshot(path=str(shots/'bunker-catastrophe.png'))
  assert all(phone.locator('.bp-card-text,.bp-goal,.bp-ability').count()==0 for phone in ps),'private cards before briefing'
  assert host.locator('.bkr-clock').count()==0;assert all(phone.locator('.bp-clock').count()==0 for phone in ps);host.wait_for_function('()=>window.__voiceEnds>=1',timeout=90000);host.locator('.bkr-next').click();host.locator('.bunker-tv[data-beat=shelter]').wait_for(timeout=10000);host.screenshot(path=str(shots/'bunker-shelter.png'))
  assert all(phone.locator('.bp-card-text,.bp-goal,.bp-ability').count()==0 for phone in ps),'private cards before briefing'
  assert host.locator('.bkr-clock').count()==0;host.wait_for_function('()=>window.__voiceEnds>=3',timeout=90000);host.locator('.bkr-next').click();host.locator('.bunker-tv[data-beat=briefing]').wait_for(timeout=10000);host.screenshot(path=str(shots/'bunker-briefing.png'));assert host.locator('.bkr-card-row.bkr-hidden').count()==30
  for phone in ps:phone.locator('.bp-card-text').first.wait_for()
  assert sum(phone.locator('.bp-goal').count() for phone in ps)==2;assert sum(phone.locator('.bp-ability').count() for phone in ps)==3;private_titles=[phone.locator('.bp-goal h2').inner_text() for phone in ps if phone.locator('.bp-goal').count()];assert all(t not in host.locator('body').inner_text() for t in private_titles)
  secrets=[phone.locator('.bp-card-text').first.inner_text() for phone in ps]
  assert all(secret not in host.locator('body').inner_text() for secret in secrets),'hidden card leaked'
  assert host.locator('.bkr-clock').count()==0;host.wait_for_function('()=>window.__voiceEnds>=4',timeout=90000);host.locator('.bkr-next').click();host.locator('.bunker-tv[data-phase=reveal]').wait_for(timeout=10000)
  assert host.evaluate('()=>window.__voicePlays')>=3,voice_responses
  assert host.evaluate('()=>window.__voiceEnds')>=3
  assert not host.evaluate('()=>window.__voiceOverlap')
  reveals=0;votes=0;seen=set();steps=0
  while phase(host)!='final' and steps<120:
   steps+=1;stage=phase(host);delay(host,100)
   assert host.locator('.bkr-clock').count()==(1 if stage in ('vote','runoff') else 0),stage
   assert all(phone.locator('.bp-goal-results').count()==0 for phone in ps),stage
   if stage=='reveal':
    candidate=None
    for _ in range(20):
     for phone in ps:
      if phone.locator('[data-bp=reveal-select]:enabled').count():candidate=phone;break
     if candidate:break
     if phase(host)!='reveal':break
     delay(host,100)
    if not candidate:
     if phase(host)!='reveal':continue
     raise AssertionError('no active speaker')
    choice=candidate.locator('[data-bp=reveal-select]:enabled').first;secret=choice.locator('.bp-card-text').inner_text();choice.click();candidate.locator('[data-bp=reveal-confirm]').click();candidate.locator('[data-bp=done]').wait_for();reveals+=1
    host.wait_for_function('(n)=>document.querySelectorAll(".bkr-card-row.bkr-open").length===n',arg=reveals)
    # Public screen must show this exact accepted card during the actual speech phase.
    host.get_by_text(secret,exact=True).first.wait_for(timeout=5000)
    if reveals==1:
     host.screenshot(path=str(shots/'bunker-reveal.png'));candidate.screenshot(path=str(shots/'bunker-phone-reveal.png'))
     # Reconnect preserves own dossier and current speaker, resume safely.
     candidate.reload();candidate.locator('[data-bp=done]').wait_for();assert candidate.locator('.bp-clock').count()==0
    candidate.locator('[data-bp=done]').click();delay(host,150)
   elif stage in ('discussion','elimination'):
    if stage not in seen:host.screenshot(path=str(shots/('bunker-'+stage+'.png')));seen.add(stage)
    host.locator('.bkr-next').click();delay(host,200)
   elif stage in ('vote','runoff'):
    if stage not in seen:host.screenshot(path=str(shots/('bunker-'+stage+'.png')));seen.add(stage)
    for phone in ps:
     if phase(host) not in ('vote','runoff'):break
     choices=phone.locator('[data-bp=vote]:enabled')
     if choices.count():
      choices.first.click();phone.locator('[data-bp=vote-confirm]').click();votes+=1;delay(host,160)
      if votes==1:phone.screenshot(path=str(shots/'bunker-phone-vote.png'))
    # Some runoff candidates may have no legal target; only the host's public advance is used.
    if phase(host)==stage:host.locator('.bkr-next').click();delay(host,180)
   elif stage=='threat':
    host.screenshot(path=str(shots/'bunker-threat.png'))
    # Spectators first, then survivors; no hidden plan shown on the TV until final.
    for phone in ps:
     if phase(host)!='threat':break
     text=phone.locator('#bp-advice')
     if text.count() and text.is_enabled():
      text.fill('Я организую тепло и распределю запасы.');phone.locator('[data-bp=advice-confirm]').click();delay(host,160)
    if phase(host)=='threat':host.locator('.bkr-next').click();delay(host,180)
   else:raise AssertionError(stage)
  assert phase(host)=='final',(reveals,votes,phase(host));assert host.locator('.bkr-clock').count()==0;assert reveals==17,reveals;assert votes>=9,votes;assert host.locator('.bkr-card-row.bkr-open').count()==17
  for phone in ps:phone.locator('.bp-goal-results').wait_for();assert phone.locator('.bp-goal-list li').count()==2
  host.screenshot(path=str(shots/'bunker-final.png'));assert host.locator('.bkr-dossier-column').count()==5;assert host.evaluate('()=>[...document.querySelectorAll(".bkr-dossier-column")].every(e=>{const r=e.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1})');ps[0].screenshot(path=str(shots/'bunker-phone-final.png'))
  for _ in range(40):
   if any('goals-reveal' in url and status==200 for url,status in voice_responses):break
   host.wait_for_timeout(500)
  assert any('goals-reveal' in url and status==200 for url,status in voice_responses);assert not host.evaluate('()=>window.__voiceOverlap');assert sum(status==200 for _,status in voice_responses)>=3;print('PASS 5 actual browsers, 17 sequential reveals, '+str(votes)+' votes, final; actual voice starts '+str(host.evaluate('()=>window.__voicePlays')),flush=True)
  for phone in ps:assert phone.evaluate('()=>document.documentElement.scrollWidth<=innerWidth+1')
  host.once('dialog',lambda d:d.accept());host.locator('#return').click();host.locator('#start').wait_for();host.once('dialog',lambda d:d.accept());host.locator('#close').click();ps[0].locator('#join').wait_for()
  host.locator('#editor').click();host.get_by_role('heading',name='Досье и сценарии').wait_for();host.locator('.editor-list li button').first.wait_for();host.screenshot(path=str(shots/'bunker-editor.png'))
  # Import actual JSON bank via structured editor; invalid does not overwrite.
  pack=json.load(open('src/games/bunker/content.json',encoding='utf-8'));pack['title']='Проверка — 1000';cat=pack['categories'][0];cat['cards']=[dict(cat['cards'][i%len(cat['cards'])],id=f'qa-{i}',text=f'Уникальная карточка {i} — тест') for i in range(1000)]
  host.once('dialog',lambda d:d.accept());host.locator('input[type=file]').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(pack,ensure_ascii=False).encode()});host.get_by_text('Импортировано',exact=False).wait_for();host.get_by_role('button',name='Сохранить набор').click();host.get_by_text('Набор сохранён.').wait_for()
  host.locator('input[type=search]').fill('Уникальная карточка 999');assert host.locator('.editor-list li').count()==1
  with host.expect_download() as downloaded:host.get_by_role('button',name='Экспорт JSON').click()
  exported=json.load(open(downloaded.value.path(),encoding='utf-8'));assert len(exported['categories'][0]['cards'])==1000
  malformed=dict(pack);malformed['categories']=[None];host.locator('input[type=file]').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':json.dumps(malformed).encode()});host.get_by_text('Импорт отклонён:',exact=False).wait_for();assert host.locator('.editor-list li').count()==1
  assert not errors,errors;print('PASS editor import/save/search/export, close/rejoin, zero pageerrors',flush=True);browser.close()
finally:
 if server:server.terminate();server.wait(5)
