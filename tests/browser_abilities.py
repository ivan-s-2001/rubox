"""Six independent phone browsers exercise all six unique secret abilities over actual Socket.IO."""
import os,subprocess,tempfile,time,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
port=os.getenv('RUBOX_TEST_PORT','8790');base=os.getenv('RUBOX_LIVE_BASE','http://127.0.0.1:'+port);real=os.getenv('RUBOX_REAL_LAN')=='1'
shots=Path(os.getenv('RUBOX_SHOTS',tempfile.gettempdir()));shots.mkdir(parents=True,exist_ok=True)
env={**os.environ,'PORT':port,'RUBOX_DATA_DIR':tempfile.mkdtemp(prefix='bunker-ability-qa-'),'RUBOX_TEST_LAN':'1','RUBOX_LAN_IP':'192.168.137.1'}
server=None if os.getenv('RUBOX_LIVE_BASE') else subprocess.Popen(['node','--import','tsx','server/index.ts'],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
try:
 for _ in range(60):
  try:urllib.request.urlopen(base+'/health',timeout=.4);break
  except:time.sleep(.2)
 else:raise Exception('server not ready')
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None,args=['--no-sandbox']);errors=[];voice=[]
  host=browser.new_page(viewport={'width':800,'height':600});host.on('pageerror',lambda e:errors.append(str(e)));host.on('response',lambda r:voice.append((r.url,r.status)) if '/api/voice?' in r.url else None);host.add_init_script('''(()=>{window.__voicePlays=0;window.__voiceOverlap=false;const active=new Set();const play=HTMLMediaElement.prototype.play,pause=HTMLMediaElement.prototype.pause;HTMLMediaElement.prototype.play=function(...args){const result=play.apply(this,args);if(this.src.startsWith('blob:'))result.then(()=>{if(!this.paused){active.add(this);window.__voicePlays++;if(active.size>1)window.__voiceOverlap=true;}this.addEventListener('ended',()=>active.delete(this),{once:true})}).catch(()=>{});return result};HTMLMediaElement.prototype.pause=function(...args){active.delete(this);return pause.apply(this,args)}})()''');host.goto(base);host.locator('#create').click();code=host.locator('.code').inner_text();host.wait_for_function('()=>document.querySelector(".qr")?.naturalWidth>0');join=host.locator('.address').inner_text() if real else base+'/?join='+code;ps=[]
  if real:assert '127.0.0.1' not in join and 'localhost' not in join
  for i in range(6):
   ctx=browser.new_context(viewport={'width':320,'height':568},has_touch=True,is_mobile=True);phone=ctx.new_page();phone.on('pageerror',lambda e:errors.append(str(e)));phone.goto(join);phone.locator('#name').fill('Игрок '+str(i+1));phone.locator('#join button').click();phone.locator('#ready').click();phone.get_by_role('button',name='Отменить готовность').wait_for();ps.append(phone)
  host.locator('#pack-mode').select_option('classic');host.wait_for_timeout(500);host.locator('#special-mode').select_option('abilities');host.wait_for_timeout(500);
  if os.getenv('RUBOX_VOICE_STYLE')=='duty':host.locator('#voice-style').select_option('duty');host.wait_for_timeout(500)
  host.locator('#start').click();host.locator('.bunker-tv[data-beat=catastrophe]').wait_for();assert all(p.locator('.bp-ability').count()==0 for p in ps)
  for beat in ('shelter','briefing'):
   host.locator('.bkr-next').click();host.locator('.bunker-tv[data-beat='+beat+']').wait_for()
  titles={};expected={'Козырь на стол','Без секретов','Переписать досье','Чужой секрет','Секретный обмен','Весомый голос'}
  for p in ps:p.locator('.bp-ability h2').wait_for();titles[p.locator('.bp-ability h2').inner_text()]=p
  assert set(titles)==expected,titles.keys();assert not any(title in host.locator('body').inner_text() for title in expected)
  host.locator('.bkr-next').click();host.locator('.bunker-tv[data-phase=reveal]').wait_for()
  def reveal_round(round_no):
   for phone in ps:
    choice=phone.locator('[data-bp=reveal-select]:enabled').first;choice.wait_for(timeout=20000);choice.click();phone.locator('[data-bp=reveal-confirm]').click();phone.locator('[data-bp=done]').wait_for();phone.locator('[data-bp=done]').click()
   host.locator('.bunker-tv[data-phase=discussion]').wait_for();assert host.locator('.bkr-clock').count()==0
  reveal_round(1)
  def select_available(p,selector):
   sel=p.locator(selector)
   if sel.count():
    vals=sel.locator('option').evaluate_all('(xs)=>xs.map(x=>x.value).filter(Boolean)')
    assert vals;sel.select_option(vals[0]);p.wait_for_timeout(120)
  played=0
  def play(title,first=False):
   global played
   p=titles[title];p.locator('[data-bp=ability-open]:enabled').click();select_available(p,'#bp-ability-target');select_available(p,'#bp-ability-category');p.locator('[data-bp=ability-confirm]:enabled').wait_for()
   if first:
    p.screenshot(path=str(shots/'ability-phone-confirm.png'));p.locator('[data-bp=ability-cancel]').click();assert not p.locator('.bp-ability.is-used').count();p.locator('[data-bp=ability-open]:enabled').click();select_available(p,'#bp-ability-target');select_available(p,'#bp-ability-category')
   p.locator('[data-bp=ability-confirm]:enabled').click();p.locator('.bp-ability.is-used').wait_for();played+=1
   host.locator('.bkr-ability-auto .bkr-ability-title').wait_for();host.wait_for_function('(name)=>document.querySelector(".bkr-ability-auto .bkr-ability-title")?.textContent===name',arg=title)
   if first:
    host.wait_for_timeout(600);host.screenshot(path=str(shots/'ability-tv-reveal.png'));p.screenshot(path=str(shots/'ability-phone-private-result.png'));assert p.locator('.bp-inspected').is_visible();private=p.locator('.bp-inspected p').inner_text();assert private not in host.locator('body').inner_text()
   host.locator('.bkr-ability-dismiss').click();p.wait_for_timeout(100)
  play('Чужой секрет',True)
  for title in ['Козырь на стол','Без секретов','Переписать досье','Секретный обмен']:play(title)
  assert played==5
  # Let all five queued public voice clips actually reach playback before phase change.
  expected_cues=['ability-'+k+'-played' for k in ['peekOther','revealOwn','revealOther','rerollOwn','swapHidden']]
  for _ in range(120):
   if all(any(cue in url and status==200 for url,status in voice) for cue in expected_cues):break
   host.wait_for_timeout(500)
  assert all(any(cue in url and status==200 for url,status in voice) for cue in expected_cues),voice
  host.wait_for_timeout(700);assert host.evaluate('()=>window.__voicePlays')>=5;assert not host.evaluate('()=>window.__voiceOverlap')
  assert host.locator('.bkr-ability-history-button').count()==1;host.locator('.bkr-ability-history-button').click();assert host.locator('.bkr-ability-log-item').count()==5;host.screenshot(path=str(shots/'ability-tv-history.png'));host.keyboard.press('Escape')
  host.locator('.bkr-next').click();host.locator('.bunker-tv[data-phase=reveal]').wait_for();reveal_round(2);play('Весомый голос');assert played==6
  for _ in range(40):
   if any('ability-doubleVote-played' in url and status==200 for url,status in voice):break
   host.wait_for_timeout(500)
  assert any('ability-doubleVote-played' in url and status==200 for url,status in voice);host.locator('.bkr-next').click();host.locator('.bunker-tv[data-phase=vote]').wait_for();assert host.locator('.bkr-clock').count()==1
  for phone in ps:phone.locator('[data-bp=vote]:enabled').first.click();phone.locator('[data-bp=vote-confirm]').click();host.wait_for_timeout(100)
  host.locator('.bunker-tv[data-phase=elimination]').wait_for();host.get_by_text('Бюллетени 6 · вес 7 (×2)',exact=True).wait_for();ps[0].get_by_text('Бюллетеней 6 · суммарный вес 7',exact=True).wait_for();host.screenshot(path=str(shots/'ability-tv-weighted-vote.png'));assert not errors,errors
  host.once('dialog',lambda d:d.accept());host.locator('#close').click();ps[0].locator('#join').wait_for();print('PASS six actual phone controller abilities, privacy, explicit cancel/confirm, public history/reveal, weighted vote, no errors',flush=True);browser.close()
finally:
 if server:server.terminate();server.wait(5)
