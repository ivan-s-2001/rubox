import os,subprocess,time,tempfile,urllib.request
from pathlib import Path
shots=Path(os.getenv('RUBOX_SHOTS',tempfile.gettempdir()));shots.mkdir(parents=True,exist_ok=True)
from playwright.sync_api import sync_playwright
base=os.getenv('RUBOX_LIVE_BASE','http://127.0.0.1:8787')
server=None if os.getenv('RUBOX_LIVE_BASE') else subprocess.Popen(['node','party/server.mjs'],stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
try:
 for _ in range(40):
  try:urllib.request.urlopen(base+'/health',timeout=.4);break
  except:time.sleep(.2)
 else:raise Exception('server not ready')
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--enable-unsafe-swiftshader'])
  host=browser.new_page(viewport={'width':960,'height':540});errors=[];host.on('pageerror',lambda e:errors.append(str(e)));host.goto(base);host.locator('#create').click();code=host.locator('.code').inner_text();players=[]
  join=host.locator('.address').inner_text() if os.getenv('RUBOX_REAL_LAN') else base+'/phone.html?code='+code
  if os.getenv('RUBOX_REAL_LAN'):
   assert '127.0.0.1' not in join and 'localhost' not in join,join
   assert 'status' in urllib.request.urlopen(join.split('/phone.html')[0]+'/health',timeout=5).read().decode()
  for i in range(5):
   ctx=browser.new_context(viewport={'width':320,'height':568},has_touch=True,is_mobile=True);phone=ctx.new_page();phone.on('pageerror',lambda e:errors.append(str(e)));phone.goto(join);phone.locator('#name').fill('Игрок '+str(i+1));phone.locator('#join button').click();phone.locator('#ready').click();phone.get_by_role('button',name='Отменить готовность').wait_for();players.append(phone)
  host.locator('#start').wait_for();host.screenshot(path=str(shots/'winter-lobby.png'))
  games=os.getenv('GAMES','sumo,kart,cycles,blaster').split(',')
  for game in games:
   host.locator('#game-'+game).click();host.locator('#game-'+game+'.selected').wait_for()
   host.locator('#start').click();host.wait_for_url('**/games/'+game+'/index.html');host.wait_for_function("()=>window.__game?.phase==='playing'",timeout=20000)
   host.locator('canvas').wait_for();host.screenshot(path=str(shots/('winter-'+game+'-active.png')));assert host.evaluate("()=>window.__game.state.players.length===5")
   for phone in players:
    phone.locator('.control').first.wait_for();assert phone.evaluate('()=>document.documentElement.scrollWidth<=innerWidth');control=phone.locator('.control').first;box=control.bounding_box();phone.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2);phone.mouse.down();phone.wait_for_timeout(220);phone.mouse.up()
   host.wait_for_timeout(1200);host.screenshot(path=str(shots/('winter-'+game+'.png')));players[0].screenshot(path=str(shots/('winter-'+game+'-phone.png')))
   host.once('dialog',lambda d:d.accept());host.locator('.menu-return').click();host.wait_for_url('**/');host.locator('#start').wait_for()
   for phone in players:phone.locator('#ready').click();phone.get_by_role('button',name='Отменить готовность').wait_for()
   print(game,'5 real phone controls, TV WebGL, return PASS',flush=True)
  host.once('dialog',lambda d:d.accept());host.locator('#close').click();players[0].locator('#join').wait_for();assert players[0].locator('#join button').is_enabled();print('close/rejoin PASS',flush=True);assert not errors,errors;browser.close()
finally:
 if server:server.terminate();server.wait(5)
