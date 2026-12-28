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
 env=dict(os.environ,PORT='18765')
 hub=subprocess.Popen([sys.executable,str(ROOT/'oss-party/server.py'),'--host','127.0.0.1','--port','18787','--no-packs','--no-build','--no-state','--max-players','10'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 node=subprocess.Popen(['node',str(ROOT/'src/server.cjs')],cwd=d,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  wait(lambda: urllib.request.urlopen('http://127.0.0.1:18787/health').status==200)
  wait(lambda: urllib.request.urlopen('http://127.0.0.1:18765/oss-games/').status==200)
  with sync_playwright() as pw:
   b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
   for n in (5,10):
    tv=b.new_page(viewport={'width':1920,'height':1080})
    errors=[];tv.on('pageerror',lambda e: errors.append(str(e)))
    tv.goto('http://127.0.0.1:18765/oss-games/timeline/index.html?hub=http://127.0.0.1:18787&lang=ru')
    wait(lambda: tv.evaluate('() => Timeline.hub.ok') is True)
    tv.locator('[data-id=party]').click()
    wait(lambda: tv.evaluate('() => Timeline.party()'))
    code=tv.evaluate('() => Timeline.party().code')
    contexts=[b.new_context(**pw.devices['iPhone 13']) for _ in range(n)]
    phones=[c.new_page() for c in contexts]
    for i,p in enumerate(phones):
     p.goto('http://127.0.0.1:18787/?r='+code)
     p.fill('#name','Игрок '+str(i+1));p.tap('#go')
    wait(lambda: tv.locator('.pt-chip').count()==n or tv.locator('.pt-player').count()==n or 'Игрок '+str(n) in tv.locator('body').inner_text())
    tv.screenshot(path=str(OUT/f'{n}-lobby.png'))
    tv.get_by_text('Начать игру',exact=True).click()
    wait(lambda: tv.evaluate('() => Timeline.party().phase')=='ask')
    s=tv.evaluate('() => Timeline.party()')
    expected=tv.evaluate("() => Timeline.party().cur.correct.map(id=>{const it=Timeline.byId(id);return it.d&&it.t.length<40?it.t+' — '+it.d:it.t})")
    assert len(set(s['cur']['ids']))==4
    assert tv.evaluate("() => [...document.querySelectorAll('.pt-card-year')].every(e=>!e.textContent)")
    wait(lambda: all(p.locator('.row').count()==4 for p in phones))
    tv.screenshot(path=str(OUT/f'{n}-ask.png'));phones[0].screenshot(path=str(OUT/f'{n}-phone.png'))
    phones[-1].reload();wait(lambda: phones[-1].locator('.row').count()==4)
    for p in phones:
     for i,w in enumerate(expected):
      vals=p.locator('.row .name').all_inner_texts()
      if len(vals)!=4: vals=p.locator('.row .label').all_inner_texts()
      # exact visible text can include position labels; inspect textContent
      vals=p.locator('.row').all_inner_texts()
      j=next(j for j,v in enumerate(vals) if w in v)
      while j>i:
       p.locator('.row').nth(j).locator('.mv.up').tap();j-=1
     p.locator('#view > .btn.primary').tap()
    wait(lambda: tv.evaluate('() => Timeline.party().phase')!='ask')
    tv.wait_for_timeout(3900)
    assert tv.locator('.pt-card.is-open').count()==4
    assert tv.locator('.pt-board .pt-line').count()==n
    tv.screenshot(path=str(OUT/f'{n}-reveal.png'))
    result=tv.evaluate('() => Timeline.party()')
    print(n,result['scores'],result['phase'],errors)
    assert not errors
    assert len(result['scores'])==n and all(v==6 or (isinstance(v,dict) and v.get('score')==6) for v in result['scores'].values()),result['scores']
    tv.close()
    for c in contexts:c.close()
   b.close()
 finally:
  hub.terminate();node.terminate();hub.wait(timeout=10);node.wait(timeout=10)
