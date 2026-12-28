"""Ten independent phone profiles, full six-round game, shared TV paging and secret votes."""
import os,subprocess,tempfile,time,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
port=os.getenv('RUBOX_TEST_PORT','8789');base='http://127.0.0.1:'+port
shots=Path(os.getenv('RUBOX_SHOTS',tempfile.gettempdir()));shots.mkdir(parents=True,exist_ok=True)
env={**os.environ,'PORT':port,'RUBOX_DATA_DIR':tempfile.mkdtemp(prefix='bunker-qa10-'),'RUBOX_TEST_LAN':'1','RUBOX_LAN_IP':'192.168.137.1'}
server=subprocess.Popen(['node','--import','tsx','server/index.ts'],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
try:
 for _ in range(60):
  try:urllib.request.urlopen(base+'/health',timeout=.4);break
  except:time.sleep(.2)
 else:raise Exception('server not ready')
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None,args=['--no-sandbox']);errors=[]
  host=browser.new_page(viewport={'width':int(os.getenv('RUBOX_TV_WIDTH','800')),'height':int(os.getenv('RUBOX_TV_HEIGHT','600'))});host.on('pageerror',lambda e:errors.append(str(e)));host.goto(base);host.locator('#create').click();code=host.locator('.code').inner_text();ps=[]
  for i in range(10):
   ctx=browser.new_context(viewport={'width':320,'height':568},has_touch=True,is_mobile=True);phone=ctx.new_page();phone.on('pageerror',lambda e:errors.append(str(e)));phone.goto(base+'/?join='+code);phone.locator('#name').fill('Игрок '+str(i+1));phone.locator('#join button').click();phone.locator('#ready').click();phone.get_by_role('button',name='Отменить готовность').wait_for();ps.append(phone)
  host.locator('#pack-mode').select_option('classic');host.wait_for_timeout(500);assert host.locator('#speech-duration,#debate-duration').count()==0;host.locator('#start').click();host.locator('.bunker-tv[data-beat=catastrophe]').wait_for();assert host.locator('.bkr-clock').count()==0;assert all(p.locator('.bp-goal,.bp-ability').count()==0 for p in ps)
  for beat in ('shelter','briefing'):
   host.locator('.bkr-next').click();host.locator('.bunker-tv[data-beat='+beat+']').wait_for()
  for p in ps:p.locator('.bp-card-text').first.wait_for()
  assert sum(p.locator('.bp-goal').count() for p in ps)==4;assert sum(p.locator('.bp-ability').count() for p in ps)==6
  host.locator('.bkr-next').click();host.locator('.bunker-tv[data-phase=reveal]').wait_for()
  reveals=0
  for round_no in range(2):
   for idx,phone in enumerate(ps):
    choice=phone.locator('[data-bp=reveal-select]:enabled').first;choice.wait_for(timeout=20000);choice.click();phone.locator('[data-bp=reveal-confirm]').click();phone.locator('[data-bp=done]').wait_for();reveals+=1
    active=host.locator('.bkr-dossier-column.bkr-active');active.wait_for();host.wait_for_function('(name)=>document.querySelector(".bkr-dossier-column.bkr-active .bkr-player-name")?.textContent===name',arg='Игрок '+str(idx+1));assert host.locator('.bkr-dossier-column').count()==5
    assert host.evaluate('()=>{const p=document.querySelector(".bkr-dossiers");const r=p.getBoundingClientRect();return [...p.querySelectorAll(".bkr-dossier-column")].every(e=>{const b=e.getBoundingClientRect();return b.top>=r.top-1&&b.bottom<=r.bottom+1&&b.right<=innerWidth+1})}'),idx
    if idx==9:host.screenshot(path=str(shots/f'bunker10-round{round_no+1}.png'))
    phone.locator('[data-bp=done]').click()
   host.locator('.bunker-tv[data-phase=discussion]').wait_for();host.locator('.bkr-next').click()
  host.locator('.bunker-tv[data-phase=vote]').wait_for();assert host.locator('.bkr-clock').count()==1;host.screenshot(path=str(shots/'bunker10-vote.png'));assert reveals==20
  for phone in ps:
   assert phone.locator('[data-bp=vote]:enabled').count()==9
   assert phone.locator('details.bp-person').count()==10
  # Candidate comparison only contains each candidate's public opened facts; switching modes doesn't vote.
  ps[0].get_by_role('button',name='Сравнить факты',exact=True).click();assert ps[0].locator('.bp-compare-row[data-bp=vote]').count()==9
  ps[0].get_by_role('button',name='Кандидаты · 9',exact=True).click();ps[0].locator('[data-bp=vote]').first.click();ps[0].locator('details.bp-selected-dossier summary').click();assert ps[0].locator('.bp-selected-dossier .bp-public-cards').is_visible()
  # Every candidate is directly visible without pagination, and opening their dossier is safe.
  overview=host.locator('.bkr-vote-overview .bkr-vote-candidate[data-player-id]');assert overview.count()==10
  assert host.evaluate('()=>[...document.querySelectorAll(".bkr-vote-overview .bkr-vote-candidate")].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1&&r.width>0&&r.height>0})')
  overview.last.click();host.wait_for_function('()=>document.querySelector(".bkr-page-nav button[aria-current=page]")?.textContent==="6–10"')
  # Public reference modal must remain open on an unrelated ballot receipt.
  host.locator('.bkr-context-card.bkr-cat').click();dialog=host.locator('dialog[open]');dialog.wait_for();before=dialog.inner_text()
  ps[0].locator('[data-bp=vote-confirm]').click();host.wait_for_timeout(400);assert dialog.is_visible() and dialog.inner_text()==before
  host.screenshot(path=str(shots/'bunker10-open-context.png'));host.keyboard.press('Escape')
  for phone in ps[1:]:
   if host.locator('.bunker-tv').get_attribute('data-phase')!='vote':break
   phone.locator('[data-bp=vote]:enabled').first.click();phone.locator('[data-bp=vote-confirm]').click();host.wait_for_timeout(100)
  host.locator('.bunker-tv[data-phase=elimination]').wait_for();votes=10;steps=0
  def phase():return host.locator('.bunker-tv').get_attribute('data-phase')
  while phase()!='final' and steps<120:
   steps+=1;stage=phase();host.wait_for_timeout(100)
   if stage in ('discussion','elimination'):
    assert host.locator('.bkr-clock').count()==0;host.locator('.bkr-next').click();host.wait_for_timeout(150)
   elif stage=='reveal':
    candidate=None
    for _ in range(15):
     candidate=next((phone for phone in ps if phone.locator('[data-bp=reveal-select]:enabled').count()),None)
     if candidate:break
     host.wait_for_timeout(100)
    assert candidate is not None,stage
    candidate.locator('[data-bp=reveal-select]:enabled').first.click();candidate.locator('[data-bp=reveal-confirm]').click();candidate.locator('[data-bp=done]').wait_for();reveals+=1
    assert host.locator('.bkr-clock').count()==0;candidate.locator('[data-bp=done]').click()
   elif stage in ('vote','runoff'):
    for phone in ps:
     if phase()!=stage:break
     if phone.locator('[data-bp=vote]:enabled').count():phone.locator('[data-bp=vote]:enabled').first.click();phone.locator('[data-bp=vote-confirm]').click();votes+=1;host.wait_for_timeout(120)
    if phase()==stage:host.wait_for_timeout(300)
   elif stage=='threat':
    for phone in ps:
     if phase()!='threat':break
     t=phone.locator('#bp-advice')
     if t.count() and t.is_enabled():t.fill('Организовать воду и запасы.');phone.locator('[data-bp=advice-confirm]').click();host.wait_for_timeout(100)
    if phase()=='threat':host.locator('.bkr-next').click()
   else:raise AssertionError(stage)
  assert phase()=='final',(reveals,votes,phase());assert reveals==50 and votes==40,(reveals,votes);assert host.locator('.bkr-survivor-overview .bkr-survivor-name[data-player-id]').count()==5;assert host.locator('.bkr-clock').count()==0
  for p in ps:p.locator('.bp-goal-results').wait_for();assert p.locator('.bp-goal-list li').count()==4
  host.screenshot(path=str(shots/'bunker10-final.png'));assert not errors,errors
  host.once('dialog',lambda d:d.accept());host.locator('#close').click();ps[0].locator('#join').wait_for();print('PASS 10 independent real phone contexts, 50 classic revealed cards, 40 votes, final 5 survivors visible, paging/compare/close, no errors',flush=True);browser.close()
finally:
 server.terminate();server.wait(5)
