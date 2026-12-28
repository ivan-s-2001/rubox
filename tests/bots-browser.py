"""One real controller and four server-side bots, no fake browser identities."""
import os,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
base='http://127.0.0.1:8787'
env={**os.environ,'RUBOX_DATA_DIR':tempfile.mkdtemp(),'RUBOX_TEST_LAN':'1','RUBOX_LAN_IP':'192.168.137.1'}
server=subprocess.Popen(['node','--import','tsx','server/index.ts'],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
try:
 for _ in range(60):
  try:urllib.request.urlopen(base+'/health',timeout=.3);break
  except:time.sleep(.2)
 else:raise AssertionError('server not ready')
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None,args=['--no-sandbox','--enable-unsafe-swiftshader'])
  host=browser.new_page(viewport={'width':960,'height':540});errors=[];host.on('pageerror',lambda e: errors.append(str(e)))
  host.add_init_script("""(()=>{window.__phaseHistory=[];new MutationObserver(()=>{const e=document.querySelector('.tv.game');if(e){const value=e.dataset.round+':'+e.dataset.phase;if(!window.__phaseHistory.includes(value))window.__phaseHistory.push(value)}}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-phase','data-round']})})()""")
  host.goto(base+'/?render=low');host.locator('#create').click();code=host.locator('.code').inner_text();join=base+'/?join='+code
  for i in range(10):
   host.locator('#add-bot').click();host.wait_for_function('(n)=>document.querySelectorAll(".roster li[data-bot=true]").length===n',arg=i+1)
  assert host.locator('#add-bot').is_disabled() and host.locator('#start').is_disabled()
  for i in range(6):
   host.locator('[data-remove-bot]').last.click();host.wait_for_function('(n)=>document.querySelectorAll(".roster li[data-bot=true]").length===n',arg=9-i)
  ctx=browser.new_context(viewport={'width':320,'height':568},has_touch=True,is_mobile=True);phone=ctx.new_page();phone.on('pageerror',lambda e:errors.append(str(e)));phone.goto(join);phone.locator('#name').fill('Живой игрок');phone.locator('#join button').click();phone.locator('#ready').click();phone.get_by_role('button',name='Отменить готовность').wait_for()
  assert host.locator('.roster li[data-bot=true]').count()==4
  assert phone.locator('#add-bot').count()==0
  host.locator('#start').click()
  for round in range(1,5):
   field='#lower' if round==2 else '#guess';phone.locator(f'.game[data-phase=prompt][data-round="{round}"] {field}').wait_for(timeout=60000)
   if round==2:phone.locator('#lower').fill('0');phone.locator('#upper').fill('1000')
   elif round==4:phone.locator('.direction label').first.click();phone.locator('#guess').fill('100')
   else:phone.locator('#guess').fill('100')
   phone.locator('#submit-guess').click()
   if round==3:
    phone.locator('.game[data-phase=revise] #keep-guess').wait_for(timeout=30000);phone.locator('#keep-guess').click()
   host.wait_for_function('(value)=>window.__phaseHistory.includes(value)',arg=f'{round}:reveal',timeout=65000);host.wait_for_function('(value)=>window.__phaseHistory.includes(value)',arg=f'{round}:score',timeout=30000)
   print('bot game round',round,'completed',flush=True)
  phone.get_by_role('heading',name='Партия завершена').wait_for(timeout=30000);host.locator('#return').wait_for();assert host.locator('.status-seat').count()==5
  host.screenshot(path='/tmp/rubox-bots-final.png')
  host.locator('#return').click();host.locator('#add-bot').wait_for();assert host.locator('.roster li[data-bot=true]').count()==4
  phone.locator('#ready').click();host.locator('#start').click();phone.locator('#guess').wait_for();host.on('dialog',lambda d:d.accept());host.locator('#close').click();phone.get_by_role('heading',name='Войти в комнату').wait_for()
  assert not errors,errors;browser.close();print('PASS one actual controller + four labeled server bots, cap10, removal, four natural rounds, restart/close, no pageerrors')
finally:
 server.terminate()
 try:server.wait(5)
 except subprocess.TimeoutExpired:server.kill()
