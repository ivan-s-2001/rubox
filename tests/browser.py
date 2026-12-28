"""Five independent mobile contexts, a real Node server and genuine Chromium."""
import os, re, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright
base='http://127.0.0.1:8787'
server=subprocess.Popen(['node','--import','tsx','server/index.ts'],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,env={**os.environ,'RUBOX_LAN_IP':'192.168.137.1'})
try:
    for _ in range(60):
        try:
            urllib.request.urlopen(base,timeout=.3);break
        except Exception:time.sleep(.2)
    else:raise AssertionError('server not ready')
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None,args=['--no-sandbox','--enable-unsafe-swiftshader'])
        host=browser.new_page(viewport={'width':1280,'height':720})
        errors=[];host.on('pageerror',lambda e: errors.append(str(e)))
        creates=[];host.on('request',lambda r:creates.append(r.url) if '/api/create' in r.url else None);host.goto(base);host.locator('#create').evaluate('(b)=>{b.click();b.click()}');host.locator('.code').wait_for();assert len(creates)==1
        code=host.locator('.code').inner_text();assert re.fullmatch('[A-F0-9]{6}',code)
        host.locator('#world canvas').wait_for();assert host.locator('#world canvas').evaluate('(c)=>c.width>0 && c.height>0')
        host.wait_for_function('()=>document.querySelector(".qr")?.naturalWidth>0');assert '192.168.137.1' in host.locator('.address').inner_text()
        players=[]
        for i in range(5):
            context=browser.new_context(viewport={'width':320,'height':568},is_mobile=True,has_touch=True)
            page=context.new_page();page.on('pageerror',lambda e: errors.append(str(e)));page.goto(base+'/?join='+code);page.locator('#name').fill('Игрок '+str(i+1));joins=[];page.on('request',lambda r:joins.append(r.url) if '/api/join' in r.url else None);page.locator('#join').evaluate('(f)=>{f.dispatchEvent(new Event("submit",{cancelable:true,bubbles:true}));f.dispatchEvent(new Event("submit",{cancelable:true,bubbles:true}))}');page.locator('#ready').wait_for();assert len(joins)==1;players.append(page)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert host.locator('.roster li').count()==5
        for page in players:page.locator('#ready').click();page.get_by_role('button',name='Отменить готовность').wait_for()
        players[2].reload();players[2].get_by_role('button',name='Отменить готовность').wait_for()
        host.locator('#start').click();host.get_by_role('heading',name='Сессия открыта').wait_for()
        for page in players:page.get_by_role('heading',name='Сессия открыта').wait_for()
        host.screenshot(path='/tmp/rubox-fresh-tv.png');players[0].screenshot(path='/tmp/rubox-fresh-phone.png')
        offline=players[4];saved=offline.evaluate('sessionStorage.getItem("rubox-fresh-player")');offline.goto('about:blank');host.on('dialog',lambda d:d.accept());host.locator('#close').click()
        for page in players[:4]:page.get_by_role('heading',name='Войти в комнату').wait_for()
        offline.goto(base+'/?join='+code);offline.get_by_role('heading',name='Войти в комнату').wait_for();assert offline.evaluate('sessionStorage.getItem("rubox-fresh-player")') is None;assert saved
        assert not errors,errors
        print('PASS 5 mobile clients, TV WebGL canvas, reconnect, ready, placeholder session, close; no pageerrors')
        browser.close()
finally:
    server.terminate()
    try:server.wait(5)
    except subprocess.TimeoutExpired:server.kill()
