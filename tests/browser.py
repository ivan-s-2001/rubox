"""Full first-game flow across five independent 320px browser controllers."""
import os, re, subprocess, time, urllib.request, tempfile, json
from playwright.sync_api import sync_playwright
base='http://127.0.0.1:8787';count=int(os.getenv('RUBOX_PLAYERS','5'));skip_final=os.getenv('RUBOX_SKIP_FINAL')=='1'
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
        capture=os.getenv('RUBOX_CAPTURE')=='1';capture_phone=capture or os.getenv('RUBOX_CAPTURE_PHONE')=='1';host=browser.new_page(viewport={'width':int(os.getenv('RUBOX_TV_WIDTH','1920')),'height':int(os.getenv('RUBOX_TV_HEIGHT','1080'))})
        host.add_init_script("""(()=>{window.__phaseHistory=[];window.__sfxStarts=0;window.__ambientStarts=0;window.__oneShotStarts=0;if(window.AudioBufferSourceNode){const start=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){window.__sfxStarts++;if(this.loop)window.__ambientStarts++;else window.__oneShotStarts++;return start.apply(this,args)}}new MutationObserver(()=>{const e=document.querySelector('.tv.game');if(e){const value=e.dataset.round+':'+e.dataset.phase;if(!window.__phaseHistory.includes(value))window.__phaseHistory.push(value)}}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-phase','data-round']})})()""")
        errors=[];models=[];host.on('pageerror',lambda e: errors.append(str(e)));host.on('response',lambda r:models.append(r.status) if r.url.endswith('.glb') else None)
        creates=[];host.on('request',lambda r:creates.append(r.url) if '/api/create' in r.url else None)
        host.goto(base+'/?render=low');assert host.evaluate('async()=>{await Promise.all([document.fonts.load("700 24px Plex Display","Ёжик"),document.fonts.load("400 18px Plex Body","Я"),document.fonts.load("600 24px Plex Numeric","1234")]);return [...document.fonts].filter(f=>f.family.includes("Plex")&&f.status==="loaded").length===3}');host.locator('#create').evaluate('(b)=>{b.click();b.click()}');host.locator('.code').wait_for();assert len(creates)==1
        code=host.locator('.code').inner_text();assert re.fullmatch('[A-F0-9]{6}',code)
        host.locator('#world canvas').wait_for();assert host.locator('#world canvas').evaluate('(c)=>c.width>0 && c.height>0')
        host.wait_for_function('()=>document.querySelector(".qr")?.naturalWidth>0')
        advertised=host.locator('.address').inner_text();join=advertised if real else base+'/?join='+code
        if real:
            assert re.match(r'http://(?!127\.)(\d+\.){3}\d+:8787/',advertised)
            assert json.load(urllib.request.urlopen(advertised.split('/?')[0]+'/health',timeout=5))['status']=='ok'
        else:assert '192.168.137.1' in advertised
        players=[]
        for i in range(count):
            context=browser.new_context(viewport={'width':320,'height':568},is_mobile=True,has_touch=True)
            page=context.new_page();page.on('pageerror',lambda e: errors.append(str(e)));page.goto(join);page.locator('#name').fill('Игрок '+str(i+1));joins=[];page.on('request',lambda r:joins.append(r.url) if '/api/join' in r.url else None);page.locator('#join').evaluate('(f)=>{f.dispatchEvent(new Event("submit",{cancelable:true,bubbles:true}));f.dispatchEvent(new Event("submit",{cancelable:true,bubbles:true}))}');page.locator('#ready').wait_for();assert len(joins)==1;players.append(page)
            assert page.evaluate('()=>document.documentElement.scrollWidth <= innerWidth');assert page.locator('#sound-toggle').count()==0
        assert host.locator('.roster li').count()==count
        for page in players:page.locator('#ready').click();page.get_by_role('button',name='Отменить готовность').wait_for()
        players[2].reload();players[2].get_by_role('button',name='Отменить готовность').wait_for()
        host.locator('#sound-toggle').click();assert host.locator('#sound-toggle').get_attribute('aria-pressed')=='false';host.locator('.sound-options summary').click();host.locator('.sound-options input').evaluate('(e)=>{e.value="42";e.dispatchEvent(new Event("input",{bubbles:true}))}');host.reload();host.locator('#start').wait_for();assert host.locator('#sound-toggle').get_attribute('aria-pressed')=='false';assert host.locator('.sound-options input').input_value()=='42';host.locator('#sound-toggle').click();assert host.locator('#sound-toggle').get_attribute('aria-pressed')=='true';host.locator('#start').click()
        for round in range(1,5):
            selector='#lower' if round==2 else '#guess'
            for page in players:page.locator(f'.game[data-phase=prompt][data-round="{round}"] {selector}').wait_for(timeout=60000)
            print('round',round,'prompt',flush=True)
            assert host.locator('.game-readout h1').inner_text()
            if round==1:
                host.wait_for_selector('#world[data-scene=factory] canvas',timeout=20000)
                if capture:host.screenshot(path='/tmp/rubox-variety-prompt.png')
                players[0].locator('#guess').fill('100');players[0].reload();assert players[0].locator('#guess').input_value()=='100'
                players[1].locator('#guess').fill('100');players[1].locator('#guess').focus()
            if round==2:
                players[0].locator('#lower').fill('120');players[0].locator('#upper').fill('100');players[0].locator('#submit-guess').click();assert players[0].locator('#lower').count()==1
                players[0].locator('#lower').fill('0');players[0].locator('#upper').fill('120');players[0].reload();assert players[0].locator('#lower').input_value()=='0';assert players[0].locator('#upper').input_value()=='120'
            assert players[0].locator('#submit-guess').evaluate('(e)=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1}')
            if capture_phone:players[0].screenshot(path=f'/tmp/rubox-variety-phone-{round}.png')
            active=[] if round==4 and skip_final else players
            for i,page in enumerate(active):
                if round==2:
                    page.locator('#lower').fill(str(-100+i));page.locator('#upper').fill(str(100+i))
                elif round==4:
                    page.locator('.direction label').nth(i%3).click();page.locator('#guess').fill(str(100+i))
                else:page.locator('#guess').fill('100' if round==1 else str(100+i))
                page.locator('#submit-guess').click()
                if round==1 and i==0:
                    players[1].wait_for_timeout(300);assert players[1].locator('#guess').evaluate('(e)=>document.activeElement===e && e.value==="100"')
            if round==3:
                host.wait_for_function('(value)=>window.__phaseHistory.includes(value)',arg='3:hint',timeout=60000)
                for page in players:page.locator('.game[data-phase=revise] #keep-guess').wait_for(timeout=30000)
                print('round 3 anonymous hint and revise',flush=True)
                assert players[0].locator('#keep-guess').evaluate('(e)=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1}')
                if capture_phone:players[0].screenshot(path='/tmp/rubox-variety-phone-revise.png')
                players[0].locator('#keep-guess').click()
                for i,page in enumerate(players[1:-1],1):
                    page.locator('#guess').fill(str(110+i));page.locator('#submit-guess').click()
                # Final player does not respond; server deadline retains first value.
            host.wait_for_function('(value)=>window.__phaseHistory.includes(value)',arg=f'{round}:reveal',timeout=70000)
            print('round',round,'reveal',flush=True)
            if capture and host.locator('.game[data-phase=reveal]').count():host.screenshot(path=f'/tmp/rubox-variety-reveal-{round}.png')
            if round==1 and host.locator('.game[data-phase=reveal]').count():host.locator('.game[data-phase=reveal] #advance').click()
            host.wait_for_function('(value)=>window.__phaseHistory.includes(value)',arg=f'{round}:score',timeout=30000)
            print('round',round,'score',flush=True)
        host.locator('#return').wait_for()
        if capture:host.screenshot(path='/tmp/rubox-na-glaz-final.png')
        for page in players:page.get_by_role('heading',name='Партия завершена').wait_for()
        assert 200 in models,models;assert host.evaluate('()=>window.__ambientStarts')>=2,'room/machine beds not scheduled';assert host.evaluate('()=>window.__oneShotStarts')>=5,'host event audio not scheduled'
        offline=players[-1];saved=offline.evaluate('()=>sessionStorage.getItem("rubox-fresh-player")');offline.goto('about:blank');host.on('dialog',lambda d:d.accept());host.locator('#close').click()
        for page in players[:-1]:page.get_by_role('heading',name='Войти в комнату').wait_for()
        offline.goto(join);offline.get_by_role('heading',name='Войти в комнату').wait_for();assert offline.evaluate('()=>sessionStorage.getItem("rubox-fresh-player")') is None;assert saved
        host.locator('#editor').click();host.get_by_text('Набор загружен:',exact=False).wait_for()
        pack=json.load(open('src/games/na-glaz/content.json',encoding='utf-8')); original=pack['items'];pack['title']='Проверка 1000';pack['items']=[{**original[i%len(original)],'id':f'qa-{i}','question':f'Уникальный вопрос {i}','answer':i} for i in range(1000)];pack['comparisons']=[{'id':'qa-pair','leftId':'qa-0','rightId':f'qa-{len(original)}'}]
        host.locator('input[type=file]').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(pack,ensure_ascii=False).encode()})
        host.get_by_text('Импорт: 1000 вопросов.',exact=False).wait_for();host.get_by_label('Первый вопрос пары').select_option('qa-0');host.get_by_label('Второй вопрос пары').select_option(f'qa-{2*len(original)}');host.get_by_role('button',name='Добавить пару').click();host.get_by_role('button',name='Сохранить набор').click();host.get_by_text('Сохранено: 1000 вопросов.').wait_for()
        host.locator('input[type=search]').fill('qa-0');host.locator('.ng-editor-row').click();host.locator('input[name=id]').fill('qa-renamed');host.get_by_role('button',name='Применить к черновику').click();host.get_by_role('button',name='Сохранить набор').click();host.get_by_text('Сохранено: 1000 вопросов.').wait_for();
        malformed={**pack,'comparisons':[None]};host.locator('input[type=file]').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':json.dumps(malformed).encode()});host.get_by_text('Импорт отклонён:',exact=False).wait_for()
        host.locator('input[type=search]').fill('Уникальный вопрос 999');assert host.locator('.ng-editor-items li').count()==1
        with host.expect_download() as downloaded:host.get_by_role('button',name='Экспорт JSON').click()
        exported=json.load(open(downloaded.value.path(),encoding='utf-8'));assert len(exported['items'])==1000 and len(exported['comparisons'])==2 and all('qa-renamed' in (p['leftId'],p['rightId']) for p in exported['comparisons'])
        if capture:host.screenshot(path='/tmp/rubox-na-glaz-editor.png')
        host.get_by_role('button',name='В сборник').click();host.locator('#editor').click();host.get_by_text('Набор загружен: 1000 вопросов.').wait_for()
        assert not errors,errors
        print(f'PASS {count} mobile clients, local GLB, four distinct rounds, hint/revise/keep/timeout, ties, draft reconnect, editor 1000 + manual pair, final and closed-room rejoin; no pageerrors; skip final={skip_final}')
        browser.close()
finally:
    server.terminate()
    try:server.wait(5)
    except subprocess.TimeoutExpired:server.kill()
