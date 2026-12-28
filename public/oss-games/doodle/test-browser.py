#!/usr/bin/env python3
"""RuBox independent Doodle LAN browser smoke. Requires playwright + Chromium.
Run from any directory: python public/oss-games/doodle/test-browser.py
Optional env CHROMIUM_EXECUTABLE selects a local Chromium binary.
"""
import json, os, socket, subprocess, sys, tempfile, threading, time
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
def wait(fn, seconds=10):
    until=time.monotonic()+seconds
    while time.monotonic()<until:
        try:
            value=fn()
            if value:return value
        except Exception:pass
        time.sleep(.08)
    raise AssertionError('condition timed out')
def free_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0));return sock.getsockname()[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
with tempfile.TemporaryDirectory() as tmp:
    hub_port=free_port();hub_url=f'http://127.0.0.1:{hub_port}'
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=str(ROOT/'public')))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    tv_url=f'http://127.0.0.1:{server.server_port}/oss-games/doodle/index.html?hub={hub_url}&lang=ru'
    hub=subprocess.Popen([sys.executable,str(ROOT/'oss-party/server.py'),'--host','127.0.0.1','--port',str(hub_port),'--state',str(Path(tmp)/'state.json'),'--no-packs'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        wait(lambda:json.load(urlopen(hub_url+'/health'))['ok'])
        with sync_playwright() as pw:
            options={'args':['--no-sandbox']}
            if os.environ.get('CHROMIUM_EXECUTABLE'):options['executable_path']=os.environ['CHROMIUM_EXECUTABLE']
            browser=pw.chromium.launch(**options); tv=browser.new_page(viewport={'width':1920,'height':1080})
            errors=[];tv.on('pageerror',lambda e:errors.append(str(e)));tv.add_init_script('window.RISO_TEST={choose:20,draw:30,reveal:1};')
            tv.goto(tv_url);code=wait(lambda:tv.evaluate('RisoApp.hub().code'));tv.locator('[data-id=mode-classic]').click()
            phones={}
            for i in range(1,6):
                name=f'Игрок {i}';ctx=browser.new_context(viewport={'width':320,'height':720},is_mobile=True,has_touch=True)
                phone=ctx.new_page();phone.goto(f'{hub_url}/?r={code}&l=ru');phone.fill('#name',name);phone.locator('#go').click();phones[name]=(phone,ctx.new_cdp_session(phone))
            wait(lambda:tv.locator('.pchip').count()==5);assert tv.locator('.join-qr svg').count();tv.locator('[data-id=more]').click();tv.locator('[data-id=start]').click()
            get=lambda expr:tv.evaluate('(()=>{let G=RisoApp.state();return '+expr+'})()')
            wait(lambda:get('G.turnsTotal')==10)
            def stroke(phone,cdp):
                c=phone.locator('.dpaper canvas');box=wait(lambda:c.bounding_box());x=box['x'];y=box['y'];w=box['width'];h=box['height']
                for event,pt in [('touchStart',(.2,.2)),('touchMove',(.5,.4)),('touchMove',(.8,.7)),('touchEnd',None)]:
                    cdp.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':[] if pt is None else [{'x':x+w*pt[0],'y':y+h*pt[1]}]})
            for turn in range(10):
                wait(lambda:get('G.turn.no')==turn and get('G.turn.phase')=='choose');name=get('G.P[G.turn.artist].name');artist,cdp=phones[name]
                wait(lambda:artist.locator('.opts .btn').count()==3);artist.locator('.opts .btn').first.tap();wait(lambda:get('G.turn.phase')=='draw' and artist.locator('.dpaper canvas').count());word=get('G.turn.word').split('|')[0]
                assert word not in tv.locator('.tv-stage').inner_text();assert artist.evaluate('document.documentElement.scrollWidth <= innerWidth');stroke(artist,cdp);wait(lambda:tv.locator('.sheet--big path').count()>=1)
                if turn==0 and os.environ.get('RUBOX_QA_SHOTS'):
                    shots=Path(os.environ['RUBOX_QA_SHOTS']);shots.mkdir(parents=True,exist_ok=True);tv.evaluate('document.fonts.ready');tv.screenshot(path=str(shots/'doodle-draw.png'));artist.screenshot(path=str(shots/'doodle-phone-320.png'))
                if turn==0:
                    artist.reload();wait(lambda:artist.locator('.dpaper canvas').count());stroke(artist,cdp);wait(lambda:tv.locator('.sheet--big path').count()>=2)
                for who,(p,_) in phones.items():
                    if who==name:continue
                    wait(lambda:p.locator('#view input.input').count());p.fill('#view input.input',word);p.press('#view input.input','Enter')
                wait(lambda:get('G.turn.phase')=='reveal');assert get('G.turn.artistPts')==220
                assert tv.locator('.board .score').count()==5
                if turn==0 and os.environ.get('RUBOX_QA_SHOTS'):tv.screenshot(path=str(shots/'doodle-reveal.png'))
                assert tv.evaluate('Array.from(document.querySelectorAll(".feed-line")).every(e=>e.getBoundingClientRect().height>=39)')
            wait(lambda:tv.evaluate('TV.current().name')=='result');assert tv.locator('.podium-row').count()==5;assert not errors,errors
            if os.environ.get('RUBOX_QA_SHOTS'):tv.screenshot(path=str(shots/'doodle-final.png'))
            tv.locator('[data-id=menu]').click()
            tv.locator('[data-id=collection]').click()
            tv.get_by_text('Выйти',exact=True).click()
            # Navigation is triggered by asynchronous room.close XHR. Use a native
            # Playwright wait: page.url alone is cached and time.sleep does not pump events.
            try:
                tv.wait_for_url('**/oss-games/', wait_until='domcontentloaded', timeout=20000)
            except Exception as exc:
                raise AssertionError('Collection navigation failed: '+tv.url) from exc
            wait(lambda:json.load(urlopen(hub_url+'/health', timeout=2))['rooms']==0, seconds=15)
            for phone,_ in phones.values():
                phone.get_by_text('Игра завершена. Спасибо за игру!', exact=True).wait_for(timeout=15000)
            browser.close();print('Doodle: two complete rounds (10 individual turns), five 320px controllers, reconnect, secrecy, scoring, readable feed, final and closed-room collection return PASS')
    finally:
        hub.terminate();hub.wait(timeout=10);server.shutdown()
