"""Actual integrated status rail, approved portraits, wide shot geometry at 5 FHD / 10 compact."""
import os,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
base='http://127.0.0.1:8787'
server=subprocess.Popen(['node','--import','tsx','server/index.ts'],env={**os.environ,'RUBOX_DATA_DIR':tempfile.mkdtemp(),'RUBOX_TEST_LAN':'1','RUBOX_LAN_IP':'192.168.137.1'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
try:
 for _ in range(60):
  try:urllib.request.urlopen(base+'/health',timeout=.3);break
  except:time.sleep(.2)
 else:raise AssertionError('no server')
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None,args=['--no-sandbox','--enable-unsafe-swiftshader'])
  for count,w,h in [(5,1920,1080),(10,800,600)]:
   host=browser.new_page(viewport={'width':w,'height':h});errors=[];host.on('pageerror',lambda e: errors.append(str(e)))
   host.goto(base+'/?render=low');host.locator('#create').click();code=host.locator('.code').inner_text();join=base+'/?join='+code
   phones=[]
   for i in range(count):
    ctx=browser.new_context(viewport={'width':320,'height':568},has_touch=True,is_mobile=True);page=ctx.new_page();phones.append(page)
    page.goto(join);name='Игрок '+str(i+1) if count==5 else 'ДлинныйНикОдинаковый'+str(i+1).zfill(2)+'Х'
    page.locator('#name').fill(name);page.locator('#join button').click();page.locator('#ready').click();page.get_by_role('button',name='Отменить готовность').wait_for()
   host.locator('#start').click();phones[0].locator('#guess').fill('123');phones[0].locator('#submit-guess').click();phones[1].locator('#guess').fill('124');phones[1].locator('#submit-guess').click();host.locator('#world[data-scene=factory] canvas').wait_for(timeout=20000)
   host.wait_for_function('(n)=>document.querySelectorAll(".status-seat").length===n&&[...document.querySelectorAll(".status-portrait img")].every(i=>i.naturalWidth===192)',arg=count,timeout=20000)
   host.wait_for_function('()=>document.querySelector("#world")?.dataset.shot==="wide"',timeout=20000)
   def geometry():
    stats=host.evaluate('''()=>{const rail=document.querySelector('.status-rail'),r=rail.getBoundingClientRect(),seats=[...rail.querySelectorAll('.status-seat')];let bad=[];for(let i=0;i<seats.length;i++){const a=seats[i],b=a.getBoundingClientRect(),p=a.querySelector('.status-portrait').getBoundingClientRect(),t=a.querySelector('.status-copy').getBoundingClientRect();if(b.left<r.left-.5||b.right>r.right+.5||b.top<r.top-.5||b.bottom>r.bottom+.5||p.right>t.left+.5)bad.push(i);for(let j=i+1;j<seats.length;j++){const c=seats[j].getBoundingClientRect();if(Math.min(b.right,c.right)>Math.max(b.left,c.left)+.5&&Math.min(b.bottom,c.bottom)>Math.max(b.top,c.top)+.5)bad.push([i,j]);}}return {bad,rail:[r.y,r.height],ids:seats.map(a=>a.dataset.seat),names:seats.map(a=>a.querySelector('.status-name').title),visible:document.querySelector('#world').dataset.shot}}''')
    assert not stats['bad'],stats;assert len(set(stats['ids']))==count and len(set(stats['names']))==count,stats
    assert stats['rail'][0]+stats['rail'][1]<=h+1 and stats['rail'][0]>=h*.84,stats
    print(count,'rail geometry',stats['rail'],flush=True)
   geometry();host.locator('.status-seat[data-seat="1"][data-status="accepted"]').wait_for(state='attached');host.locator('.status-seat[data-seat="1"] img').evaluate('(e)=>e.dataset.sentinel="stable"');host.locator('.status-seat[data-seat="2"][data-status="accepted"]').wait_for(state='attached')
   assert host.locator('.status-seat[data-seat="3"]').get_attribute('data-status')=='thinking'
   host.wait_for_function('()=>document.querySelector("#world")?.dataset.shot==="wide"',timeout=20000)
   geometry();host.screenshot(path=f'/tmp/rubox-status-{count}-{w}x{h}.png')
   phones[-1].goto('about:blank');host.locator(f'.status-seat[data-seat="{count}"][data-status="offline"]').wait_for(state='attached',timeout=20000);assert host.locator('.status-seat[data-seat="1"] img').get_attribute('data-sentinel')=='stable'
   phones[-1].goto(join);host.locator(f'.status-seat[data-seat="{count}"]:not([data-status="offline"])').wait_for(state='attached',timeout=20000)
   assert not errors,errors;host.on('dialog',lambda d:d.accept());host.locator('#close').click()
   for page in phones:page.context.close()
   host.context.close()
  # Explicit host manual advance is exercised separately in stable accessible 2D fallback,
  # while the full 3D match regression observes every natural server deadline.
  host=browser.new_page(viewport={'width':960,'height':540});host.goto(base+'/?render=2d');host.locator('#create').click();code=host.locator('.code').inner_text();phones=[]
  for i in range(4):
   ctx=browser.new_context(viewport={'width':320,'height':568});page=ctx.new_page();phones.append(page)
   page.goto(base+'/?join='+code);page.locator('#name').fill('Контроль '+str(i));page.locator('#join button').click();page.locator('#ready').click();page.get_by_role('button',name='Отменить готовность').wait_for()
  host.locator('#start').click()
  for page in phones:page.locator('#guess').fill('100');page.locator('#submit-guess').click()
  host.locator('.game[data-phase=reveal] #advance').click(timeout=5000)
  host.locator('.game[data-phase=score] #advance').click(timeout=5000)
  host.locator('.game[data-phase=prompt][data-round="2"]').wait_for(timeout=5000)
  host.on('dialog',lambda d:d.accept());host.locator('#close').click()
  for page in phones:page.context.close()
  host.context.close()
  browser.close();print('PASS manual host advance in accessible 2D fallback; actual 5 FHD and 10 compact status rail, 10 portrait decode/order, thinking/accepted/offline/rejoin and persistent portrait nodes')
finally:
 server.terminate()
 try:server.wait(5)
 except subprocess.TimeoutExpired:server.kill()
