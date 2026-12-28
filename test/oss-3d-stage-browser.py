#!/usr/bin/env python3
"""Actual WebGL2 scene render, camera motion, resize, context-loss and no-WebGL fallback."""
import os, threading
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'public')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/oss-3d/qa/'
try:
 with sync_playwright() as p:
  opts=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  if os.environ.get('CHROMIUM_PATH'):opts['executable_path']=os.environ['CHROMIUM_PATH']
  b=p.chromium.launch(**opts)
  page=b.new_page(viewport={'width':1920,'height':1080})
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(url);page.wait_for_function('window.qa?.available===true')
  page.wait_for_timeout(300)
  assert page.evaluate('qa.canvas.width*qa.canvas.height<=1280*720+2000')
  assert page.evaluate('projectTest()')
  out=ROOT/'test-artifacts'/'oss-3d';out.mkdir(parents=True,exist_ok=True)
  page.screenshot(path=str(out/'real-stage.png'))
  page.evaluate('animate()');page.wait_for_function('Math.abs(qa.camera.position.y-7)<.02')
  page.set_viewport_size({'width':800,'height':600});page.wait_for_timeout(170)
  assert page.evaluate('Math.abs((qa.camera.right-qa.camera.left)/(qa.camera.top-qa.camera.bottom)-4/3)<.03')
  assert page.evaluate('qa.available && !document.querySelector("#fallback").getClientRects().length')
  page.screenshot(path=str(out/'topdown-compact.png'))
  page.evaluate('breakContext()');page.wait_for_function('qa.available===false')
  assert page.locator('#fallback').is_visible()
  page.evaluate('qa.dispose()');assert page.locator('canvas').count()==0
  page.goto(url+'?render=2d');page.wait_for_function('window.qa!==undefined');assert page.evaluate('qa.available===false') and page.locator('#fallback').is_visible()
  page.goto(url+'?render=low');page.wait_for_function('window.qa?.available===true');page.evaluate('simulateSlow()');page.wait_for_timeout(6000);print('slow stats',page.evaluate('qa.diagnostics'),flush=True);page.wait_for_function('qa.available===false',timeout=30000);assert page.locator('#fallback').is_visible()
  b.close()
  opt2=dict(args=['--no-sandbox','--disable-webgl'])
  if os.environ.get('CHROMIUM_PATH'):opt2['executable_path']=os.environ['CHROMIUM_PATH']
  b=p.chromium.launch(**opt2);page=b.new_page();page.goto(url);page.wait_for_function('window.qa!==undefined')
  assert page.evaluate('qa.available===false') and page.locator('#fallback').is_visible()
  b.close();assert not errors,errors
  print('Real WebGL2 + camera + responsive stage + context loss + WebGL-disabled fallback PASS')
finally:server.shutdown()
