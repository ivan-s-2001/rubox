import os,subprocess,tempfile,time,urllib.request,json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-artifacts';OUT.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as d:
 env=os.environ.copy();env['PORT']='8767'
 code=f'const s=require("./src/server.cjs").createServer({{file:{json.dumps(d+"/session.json")},port:8767}});s.start()'
 proc=subprocess.Popen(['node','-e',code],cwd=ROOT,env=env)
 try:
  base='http://127.0.0.1:8767'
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
   tv.screenshot(path=str(OUT/'tv-lobby.png'))
   pages=[]
   for i in range(3):
    ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)));p.goto(base+'/play')
    p.get_by_role('textbox',name='Имя').fill(f'Игрок {i+1}');p.get_by_role('button',name='Войти в игру').click()
    p.get_by_role('heading',name='Комната',exact=False).wait_for();pages.append(p)
   host=pages[0]
   for name,rnd in [('Ложка дёгтя',3),('Это когда было?',5),('На одной волне',4)]:
    host.get_by_role('button',name=name,exact=True).click()
    for r in range(rnd):
     host.get_by_role('button',name='Начать раунд').click()
     if name=='Ложка дёгтя':
      for i,p in enumerate(pages):
       p.locator('textarea').fill(f'Шутка игрока номер {i}');p.get_by_role('button',name='Отправить',exact=True).click()
      tv.get_by_role('heading',name='Испортилось блестяще!').wait_for()
      if r==0:tv.screenshot(path=str(OUT/'tv-spoil.png'));pages[0].screenshot(path=str(OUT/'phone-spoil.png'))
      for p in pages:p.locator('button.vote:not(:disabled)').first.click()
     elif name=='Это когда было?':
      for i,p in enumerate(pages):p.locator('input[name=value]').fill(str(2000+i));p.get_by_role('button',name='Зафиксировать год').click()
      if r==0:tv.locator('.year-result').wait_for();tv.screenshot(path=str(OUT/'tv-year.png'))
     else:
      for i,p in enumerate(pages):p.locator('input[name=word]').nth(0).fill('чай');p.locator('input[name=word]').nth(1).fill(str(i)+' кот');p.get_by_role('button',name='Отправить слова').click()
      if r==0:tv.get_by_role('heading',name='Совпали!').wait_for();tv.screenshot(path=str(OUT/'tv-wave.png'))
     host.get_by_role('button',name='Далее',exact=True).click()
    tv.get_by_text('Победитель вечера').wait_for();host.get_by_role('button',name='В главное меню').click()
    tv.get_by_text('Выбери игру').wait_for()
   host.reload();host.get_by_text('Управление комнатой').wait_for()
   tv.set_viewport_size({'width':1440,'height':900});tv.screenshot(path=str(OUT/'tv-16x10.png'))
   assert not errors,errors
   print('Browser E2E: 3 games, 12 rounds, 3 phones, 1 TV, reconnect passed, screenshots saved')
   browser.close()
 finally:proc.terminate();proc.wait()
