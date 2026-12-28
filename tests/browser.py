"""Full first-game flow across five independent 320px browser controllers."""
import os, re, subprocess, time, urllib.request, tempfile, json
from playwright.sync_api import sync_playwright
base='http://127.0.0.1:8787'
real=os.getenv('RUBOX_REAL_LAN')=='1'; env={**os.environ,'RUBOX_DATA_DIR':tempfile.mkdtemp(prefix='rubox-test-')}
if not real:env.update({'RUBOX_LAN_IP':'192.168.137.1','RUBOX_TEST_LAN':'1'})
else:env.pop('RUBOX_LAN_IP',None)
server=subprocess.Popen(['node','--import','tsx','server/index.ts'],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,env=env)
try:
    for _ in range(60):
        try:urllib.request.urlopen(base+'/health',timeout=.3);break
        except Exception:time.sleep(.2)
    else:raise AssertionError('server not ready')
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None,args=['--no-sandbox','--enable-unsafe-swiftshader'])
        capture=os.getenv('RUBOX_CAPTURE')=='1';host=browser.new_page(viewport={'width':int(os.getenv('RUBOX_TV_WIDTH','1920')),'height':int(os.getenv('RUBOX_TV_HEIGHT','1080'))})
        host.add_init_script("""(()=>{window.__phaseHistory=[];new MutationObserver(()=>{const e=document.querySelector('.tv.game');if(e){const value=e.dataset.round+':'+e.dataset.phase;if(!window.__phaseHistory.includes(value))window.__phaseHistory.push(value)}}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-phase','data-round']})})()""")
        errors=[];host.on('pageerror',lambda e: errors.append(str(e)))
        creates=[];host.on('request',lambda r:creates.append(r.url) if '/api/create' in r.url else None)
        host.goto(base+'/?render=low');host.locator('#create').evaluate('(b)=>{b.click();b.click()}');host.locator('.code').wait_for();assert len(creates)==1
        code=host.locator('.code').inner_text();assert re.fullmatch('[A-F0-9]{6}',code)
        host.locator('#world canvas').wait_for();assert host.locator('#world canvas').evaluate('(c)=>c.width>0 && c.height>0')
        host.wait_for_function('()=>document.querySelector(".qr")?.naturalWidth>0')
        advertised=host.locator('.address').inner_text();join=advertised if real else base+'/?join='+code
        if real:
            assert re.match(r'http://(?!127\.)(\d+\.){3}\d+:8787/',advertised)
            assert json.load(urllib.request.urlopen(advertised.split('/?')[0]+'/health',timeout=5))['status']=='ok'
        else:assert '192.168.137.1' in advertised
        players=[]
        for i in range(5):
            context=browser.new_context(viewport={'width':320,'height':568},is_mobile=True,has_touch=True)
            page=context.new_page();page.on('pageerror',lambda e: errors.append(str(e)));page.goto(join);page.locator('#name').fill('Игрок '+str(i+1));joins=[];page.on('request',lambda r:joins.append(r.url) if '/api/join' in r.url else None);page.locator('#join').evaluate('(f)=>{f.dispatchEvent(new Event("submit",{cancelable:true,bubbles:true}));f.dispatchEvent(new Event("submit",{cancelable:true,bubbles:true}))}');page.locator('#ready').wait_for();assert len(joins)==1;players.append(page)
            assert page.evaluate('()=>document.documentElement.scrollWidth <= innerWidth')
        assert host.locator('.roster li').count()==5
        for page in players:page.locator('#ready').click();page.get_by_role('button',name='Отменить готовность').wait_for()
        players[2].reload();players[2].get_by_role('button',name='Отменить готовность').wait_for()
        host.reload();host.locator('#start').click()
        for round in range(1,5):
            for page in players:page.locator(f'.game[data-phase=prompt][data-round="{round}"] #guess').wait_for(timeout=60000)
            print('round',round,'prompt',flush=True)
            assert host.locator('.game-readout h1').inner_text()
            if round==1:
                host.wait_for_selector('#world[data-scene=factory] canvas',timeout=20000)
                if capture:host.screenshot(path='/tmp/rubox-na-glaz-prompt.png')
                players[0].locator('#guess').fill('100');players[0].reload();assert players[0].locator('#guess').input_value()=='100'
                if capture:players[0].screenshot(path='/tmp/rubox-na-glaz-phone.png')
            active=players if round!=4 else []
            if round==1:players[1].locator('#guess').fill('100');players[1].locator('#guess').focus()
            for page in active:
                page.locator('#guess').fill('100' if round==1 else str(100+players.index(page)))
                page.locator('#submit-guess').click()
                if round==1 and page==players[0]:
                    players[1].wait_for_timeout(300);assert players[1].locator('#guess').evaluate('(e)=>document.activeElement===e && e.value==="100"')
            host.wait_for_function('(value)=>window.__phaseHistory.includes(value)',arg=f'{round}:reveal',timeout=60000)
            print('round',round,'reveal',flush=True)
            if round==1 and capture and host.locator('.game[data-phase=reveal]').count():host.screenshot(path='/tmp/rubox-na-glaz-reveal.png')
            if round==1 and host.locator('.game[data-phase=reveal]').count():
                host.locator('.game[data-phase=reveal] #advance').click()
            host.wait_for_function('(value)=>window.__phaseHistory.includes(value)',arg=f'{round}:score',timeout=30000)
            print('round',round,'score',flush=True)
        host.locator('#return').wait_for()
        if capture:host.screenshot(path='/tmp/rubox-na-glaz-final.png')
        for page in players:page.get_by_role('heading',name='Партия завершена').wait_for()
        offline=players[4];saved=offline.evaluate('()=>sessionStorage.getItem("rubox-fresh-player")');offline.goto('about:blank');host.on('dialog',lambda d:d.accept());host.locator('#close').click()
        for page in players[:4]:page.get_by_role('heading',name='Войти в комнату').wait_for()
        offline.goto(join);offline.get_by_role('heading',name='Войти в комнату').wait_for();assert offline.evaluate('()=>sessionStorage.getItem("rubox-fresh-player")') is None;assert saved
        host.locator('#editor').click();host.get_by_text('Набор загружен:',exact=False).wait_for()
        pack=json.load(open('src/games/na-glaz/content.json',encoding='utf-8')); original=pack['items'];pack['title']='Проверка 1000';pack['items']=[{**original[i%len(original)],'id':f'qa-{i}','question':f'Уникальный вопрос {i}','answer':i} for i in range(1000)]
        host.locator('input[type=file]').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(pack,ensure_ascii=False).encode()})
        host.get_by_text('Импорт: 1000 вопросов.',exact=False).wait_for();host.get_by_role('button',name='Сохранить набор').click();host.get_by_text('Сохранено: 1000 вопросов.').wait_for()
        host.locator('input[type=search]').fill('Уникальный вопрос 999');assert host.locator('.ng-editor-items li').count()==1
        with host.expect_download() as downloaded:host.get_by_role('button',name='Экспорт JSON').click()
        exported=json.load(open(downloaded.value.path(),encoding='utf-8'));assert len(exported['items'])==1000
        if capture:host.screenshot(path='/tmp/rubox-na-glaz-editor.png')
        host.get_by_role('button',name='В сборник').click();host.locator('#editor').click();host.get_by_text('Набор загружен: 1000 вопросов.').wait_for()
        assert not errors,errors
        print('PASS 5 mobile clients, TV 3D, four rounds incl all-skip timeout, ties, draft reconnect, final and closed-room rejoin; no pageerrors')
        browser.close()
finally:
    server.terminate()
    try:server.wait(5)
    except subprocess.TimeoutExpired:server.kill()
