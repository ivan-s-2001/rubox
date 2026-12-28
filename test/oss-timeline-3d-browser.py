"""Actual upstream Timeline control, 5 and 10 phones, no external hub."""
import os, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-artifacts'/'oss-timeline'
OUT.mkdir(parents=True,exist_ok=True)
def wait(fn,t=15):
 end=time.monotonic()+t
 while time.monotonic()<end:
  try:
   if fn():return True
  except Exception:pass
  time.sleep(.15)
 raise AssertionError('timeout')
with tempfile.TemporaryDirectory() as d:
 env=dict(os.environ,PORT='19765')
 hub=subprocess.Popen([sys.executable,str(ROOT/'oss-party/server.py'),'--host','127.0.0.1','--port','19787','--no-packs','--no-build','--no-state','--max-players','10'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 node=subprocess.Popen(['node',str(ROOT/'src/server.cjs')],cwd=d,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  wait(lambda: urllib.request.urlopen('http://127.0.0.1:19787/health').status==200)
  wait(lambda: urllib.request.urlopen('http://127.0.0.1:19765/oss-games/').status==200)
  with sync_playwright() as pw:
   b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
   for n in tuple(map(int,os.environ.get("TIMELINE_PLAYER_COUNTS","5,10").split(","))):
    tv=b.new_page(viewport={'width':1920,'height':1080} if n==5 else {'width':800,'height':600},reduced_motion='reduce' if os.environ.get('TIMELINE_REDUCED','1')=='1' else 'no-preference')
    errors=[];tv.on('pageerror',lambda e: errors.append(str(e)))
    tv.goto('http://127.0.0.1:19765/oss-games/timeline/index.html?hub=http://127.0.0.1:19787&lang=ru&render=low')
    wait(lambda: tv.evaluate('() => Timeline.hub.ok') is True)
    assert not tv.locator('[data-id=play]:visible').count() and not tv.locator('[data-id=daily]:visible').count()
    wait(lambda:tv.evaluate('window.RuBoxTimeline3D?.available===true'))
    tv.locator('[data-id=party]').click()
    wait(lambda: tv.evaluate('() => Timeline.party()'))
    code=tv.evaluate('() => Timeline.party().code')
    contexts=[b.new_context(**pw.devices['iPhone 13']) for _ in range(n)]
    phones=[c.new_page() for c in contexts]
    for i,p in enumerate(phones):
     p.goto('http://127.0.0.1:19787/?r='+code)
     p.fill('#name','Игрок '+str(i+1));p.tap('#go')
    wait(lambda: tv.locator('.pt-chip').count()==n or tv.locator('.pt-player').count()==n or 'Игрок '+str(n) in tv.locator('body').inner_text())
    wait(lambda:tv.evaluate(f'RuBoxTimeline3D.loaded==={n} && RuBoxTimeline3D.available'),t=25)
    tv.screenshot(timeout=60000,path=str(OUT/f'{n}-lobby.png'))
    for _ in range(3): tv.locator('[data-id=rounds]').click()
    assert tv.evaluate('() => Timeline.party().rounds')==2
    tv.get_by_text('Начать игру',exact=True).click()
    seen=set()
    for round_no in range(1,3):
     wait(lambda: tv.evaluate('() => Timeline.party().phase')=='ask')
     s=tv.evaluate('() => Timeline.party()')
     expected=tv.evaluate("() => Timeline.party().cur.correct.map(id=>{const it=Timeline.byId(id);return it.d&&it.t.length<40?it.t+' — '+it.d:it.t})")
     ids=set(s['cur']['ids']);assert len(ids)==4 and not(ids&seen);seen|=ids
     assert tv.evaluate("() => [...document.querySelectorAll('.pt-card-year')].every(e=>!e.textContent)")
     wait(lambda: all(p.locator('.row').count()==4 for p in phones))
     wait(lambda:tv.evaluate("RuBoxTimeline3D.cards===4 && RuBoxTimeline3D.phase==='ask'"),t=20)
     wait(lambda:tv.evaluate(f'RuBoxTimeline3D.loaded==={n} && RuBoxTimeline3D.available'),t=25)
     assert tv.evaluate("() => {let e=document.querySelector('.tv-stage');let r=e.getBoundingClientRect();return r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&Math.abs(e.scrollLeft)<1&&Math.abs(e.scrollTop)<1}")
     assert tv.evaluate("() => {let e=[...document.querySelectorAll('.pt-status .pt-chip')];return e.length>0&&e.every(x=>x.getBoundingClientRect().width>0)}")
     if round_no==1:
      tv.screenshot(timeout=60000,path=str(OUT/f'{n}-ask.png'));phones[0].screenshot(path=str(OUT/f'{n}-phone.png'))
      phones[-1].reload();wait(lambda: phones[-1].locator('.row').count()==4)
     for p in phones:
      for i,w in enumerate(expected):
       vals=p.locator('.row').all_inner_texts()
       j=next(j for j,v in enumerate(vals) if w in v)
       while j>i:
        p.locator('.row').nth(j).locator('.mv.up').tap();j-=1
      p.locator('#view > .btn.primary').tap()
     wait(lambda: tv.evaluate('() => Timeline.party().phase')=='reveal')
     tv.wait_for_timeout(3900)
     assert tv.locator('.pt-card.is-open').count()==4
     assert tv.locator('.pt-board .pt-line').count()==n
     if round_no==1: tv.screenshot(timeout=60000,path=str(OUT/f'{n}-reveal.png'))
     result=tv.evaluate('() => Timeline.party()')
     assert not errors
     assert len(result['scores'])==n and all(v.get('score')==round_no*6 for v in result['scores'].values()),result['scores']
     tv.locator('[data-id=main]').click()
    wait(lambda: tv.locator('.pt-final').count()==1)
    tv.wait_for_timeout(900)
    assert tv.locator('.pt-rest .pt-line').count()==n-3
    tv.screenshot(timeout=60000,path=str(OUT/f'{n}-final.png'))
    tv.locator('[data-id=close]').click()
    wait(lambda: tv.locator('[data-id=party]').count()==1)
    tv.locator('[data-id=collection]').click()
    wait(lambda: '/oss-games/' in tv.url and 'timeline' not in tv.url)
    print(f'{n} phones, 2 rounds, no repeats, full ranking, private years, reconnect and return PASS')
    tv.close()
    for c in contexts:c.close()
   b.close()
 finally:
  hub.terminate();node.terminate();hub.wait(timeout=10);node.wait(timeout=10)
