import os,subprocess,tempfile,time,urllib.request,json,socket
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-artifacts';OUT.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as d:
 env=os.environ.copy();sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close();env['PORT']=str(port)
 code=f'const s=require("./src/server.cjs").createServer({{file:{json.dumps(d+"/session.json")},port:{port}}});s.start()'
 proc=subprocess.Popen(['node','-e',code],cwd=ROOT,env=env)
 try:
  base='http://127.0.0.1:'+str(port)
  for _ in range(40):
   try:
    urllib.request.urlopen(base+'/api/state').close();break
   except:time.sleep(.15)
  with sync_playwright() as pw:
   browser=pw.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if 'CHROMIUM_PATH' in os.environ else {}),args=['--no-sandbox'])
   errors=[]
   tv=browser.new_page(viewport={'width':1920,'height':1080})
   tv.on('pageerror',lambda e: errors.append(str(e)))
   tv.goto(base);tv.get_by_text('Выбери игру').wait_for()
   tv.wait_for_timeout(650)
   assert tv.locator('.poster-art').count()==3
   assert tv.evaluate('Array.from(document.querySelectorAll(".poster-art")).every(i=>i.complete&&i.naturalWidth>0)')
   assert tv.evaluate('document.documentElement.scrollHeight<=window.innerHeight+2')
   tv.screenshot(path=str(OUT/'tv-lobby.png'))
   pages=[]
   for i in range(3):
    ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)));p.goto(base+'/play')
    p.get_by_role('textbox',name='Имя').fill(f'Игрок {i+1}');p.get_by_role('button',name='Войти в игру').click()
    p.get_by_role('heading',name='Комната',exact=False).wait_for();pages.append(p)
   host=pages[0]
   host.wait_for_timeout(800)
   print('HOST connected',flush=True)
   for name,rnd in [('Ложка дёгтя',3),('Это когда было?',5),('На одной волне',4)]:
    print('START',name,flush=True);host.get_by_role('button',name=name,exact=True).click()
    slug={'Ложка дёгтя':'spoil','Это когда было?':'year','На одной волне':'wave'}[name]
    tv.locator('.phase-instructions.art-ready').wait_for();tv.wait_for_timeout(450);tv.screenshot(path=str(OUT/(slug+'-instructions-tv.png')));host.screenshot(path=str(OUT/(slug+'-instructions-phone.png')))
    for r in range(rnd):
     host.get_by_role('button',name='Начать раунд').click()
     if r==0:
      tv.locator('.phase-answer.art-ready').wait_for();tv.wait_for_timeout(450);tv.screenshot(path=str(OUT/(slug+'-answer-tv.png')));host.screenshot(path=str(OUT/(slug+'-answer-phone.png')))
     if name=='Ложка дёгтя':
      for i,p in enumerate(pages):
       p.locator('textarea').fill(f'Шутка игрока номер {i}');p.get_by_role('button',name='Отправить',exact=True).click()
      tv.get_by_role('heading',name='Испортилось блестяще!').wait_for()
      if r==0:tv.locator('.art-ready').wait_for();tv.wait_for_timeout(450);tv.screenshot(path=str(OUT/'tv-spoil.png'));pages[0].screenshot(path=str(OUT/'phone-spoil.png'))
      for p in pages:p.locator('button.vote:not(:disabled)').first.click()
     elif name=='Это когда было?':
      for i,p in enumerate(pages):p.locator('input[name=value]').fill(str(2000+i));p.get_by_role('button',name='Зафиксировать год').click()
      if r==0:tv.locator('.year-result').wait_for();tv.locator('.art-ready').wait_for();tv.wait_for_timeout(450);tv.screenshot(path=str(OUT/'tv-year.png'))
     else:
      for i,p in enumerate(pages):p.locator('input[name=word]').nth(0).fill('чай');p.locator('input[name=word]').nth(1).fill(str(i)+' кот');p.get_by_role('button',name='Отправить слова').click()
      if r==0:tv.get_by_role('heading',name='Совпали!').wait_for();tv.locator('.art-ready').wait_for();tv.wait_for_timeout(450);tv.screenshot(path=str(OUT/'tv-wave.png'))
     if r==0:
      tv.locator('.phase-reveal.art-ready').wait_for();tv.wait_for_timeout(450);tv.screenshot(path=str(OUT/(slug+'-reveal-tv.png')));host.screenshot(path=str(OUT/(slug+'-reveal-phone.png')))
     host.get_by_role('button',name='Далее',exact=True).click()
    for _ in range(3):
     snapshot=json.load(urllib.request.urlopen(base+'/api/state'));phase=snapshot['phase']
     if phase=='final':break
     if phase=='tie-answer':
      tv.locator('.tie-stage').wait_for();tv.wait_for_timeout(500);tv.screenshot(path=str(OUT/'tv-tiebreak.png'))
      for i,p in enumerate(pages):
       player_id=next(x['id'] for x in snapshot['players'] if x['name']==f'Игрок {i+1}')
       if player_id in snapshot['tie']['contenders']:
        p.locator('input[name=value]').wait_for();p.locator('input[name=value]').fill(str(100+i));p.get_by_role('button',name='Зафиксировать ответ').click()
      host.get_by_role('button',name='Далее',exact=True).click()
     elif phase=='tie-reveal':host.get_by_role('button',name='Далее',exact=True).click()
    tv.get_by_text('Победитель вечера').wait_for();tv.wait_for_timeout(450);tv.screenshot(path=str(OUT/('tv-final-'+str(rnd)+'.png')));host.get_by_role('button',name='В главное меню').click()
    tv.get_by_text('Выбери игру').wait_for()
   tv.wait_for_timeout(650)
   host.reload();host.get_by_text('Управление комнатой').wait_for()
   tv.set_viewport_size({'width':1440,'height':900});tv.wait_for_timeout(450);assert tv.evaluate('document.documentElement.scrollHeight<=window.innerHeight+2');tv.screenshot(path=str(OUT/'tv-16x10.png'))
   assert not errors,errors
   print('Browser E2E: 3 games, 12 rounds, 3 phones, 1 TV, reconnect passed, screenshots saved')
   browser.close()
 finally:proc.terminate();proc.wait()
