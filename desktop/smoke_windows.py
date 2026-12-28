"""Packaged Windows LAN smoke: real assigned address; browser clients, not physical phones."""
import argparse, json, os, re, subprocess, time, urllib.error, urllib.request
from pathlib import Path
from urllib.parse import urlparse,urljoin
import cv2,numpy as np
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser()
ap.add_argument('--exe',required=True,type=Path)
ap.add_argument('--out',default='desktop-smoke',type=Path)
args=ap.parse_args(); exe=args.exe.resolve(); args.out.mkdir(parents=True,exist_ok=True)
assert exe.is_file(),exe
base='http://127.0.0.1:8787'
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
def ps(code):
 return subprocess.check_output(['powershell.exe','-NoProfile','-NonInteractive','-Command',code],text=True,encoding='utf-8',timeout=25).strip()
def request(url,body=None):
 req=urllib.request.Request(url,data=None if body is None else json.dumps(body).encode(),headers={'Content-Type':'application/json'} if body is not None else {})
 try:
  with opener.open(req,timeout=5) as r:return r.status,json.loads(r.read())
 except urllib.error.HTTPError as e:return e.code,json.loads(e.read())
def wait_health():
 for _ in range(90):
  try:
   if request(base+'/health')==(200,{'status':'ok'}):return
  except Exception:pass
  time.sleep(.5)
 raise AssertionError('packaged health never ready')
def launch():
 env={k:v for k,v in os.environ.items() if k not in ('RUBOX_LAN_IP','RUBOX_TEST_LAN','PORT','RUBOX_DATA_DIR','ELECTRON_RUN_AS_NODE')}
 p=subprocess.Popen([str(exe)],env=env)
 try:
  wait_health()
  listener=json.loads(ps("Get-NetTCPConnection -LocalPort 8787 -State Listen | ForEach-Object { [pscustomobject]@{Address=$_.LocalAddress;PID=$_.OwningProcess;Path=(Get-Process -Id $_.OwningProcess).Path} } | ConvertTo-Json -Compress"))
  listener=listener if isinstance(listener,list) else [listener]
  assert any(x['Address']=='0.0.0.0' and Path(x['Path']).resolve()==exe and x['PID']==p.pid for x in listener),listener
  for _ in range(30):
   if 'RuBox' in ps(f"(Get-Process -Id {p.pid}).MainWindowTitle"):break
   time.sleep(.5)
  else:raise AssertionError('packaged Electron window not visible')
  return p
 except BaseException:
  if p.poll() is None:p.kill();p.wait(timeout=5)
  raise
def stop(p):
 if p.poll() is not None:return
 try:
  ps(f"[void](Get-Process -Id {p.pid}).CloseMainWindow()")
  p.wait(timeout=12)
 except Exception:
  p.kill();p.wait(timeout=5)
  raise AssertionError('packaged RuBox did not close normally')
 for _ in range(20):
  try:request(base+'/health')
  except Exception:return
  time.sleep(.25)
 raise AssertionError('listener survives closing packaged application')
def current_ips():
 raw=ps("ConvertTo-Json -InputObject @(Get-NetIPAddress -AddressFamily IPv4 | Select-Object -ExpandProperty IPAddress) -Compress")
 return set(json.loads(raw))
p=None;errors=[]
try:
 p=launch()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--no-proxy-server','--enable-unsafe-swiftshader'])
  host=browser.new_page(viewport={'width':1280,'height':720})
  host.on('pageerror',lambda e: errors.append(str(e)))
  host.goto(base+'/?render=2d');host.locator('#create').click()
  code=host.locator('.code').inner_text(timeout=15000)
  assert re.fullmatch('[A-F0-9]{6}',code)
  host.wait_for_function('()=>document.querySelector(".qr")?.naturalWidth>0',timeout=20000)
  advertised=host.locator('.address').inner_text().strip()
  parsed=urlparse(advertised);assert parsed.scheme=='http' and parsed.port==8787 and parsed.hostname in current_ips() and not parsed.hostname.startswith(('127.','169.254.')),advertised
  qr_src=host.locator('.qr').get_attribute('src')
  qr=host.request.get(urljoin(base,qr_src));assert qr.ok
  pixels=cv2.imdecode(np.frombuffer(qr.body(),np.uint8),cv2.IMREAD_GRAYSCALE)
  assert pixels is not None, 'QR is not an image'
  # Add white quiet zone for scanners; it doesn't alter symbol contents.
  padded=cv2.copyMakeBorder(pixels,48,48,48,48,cv2.BORDER_CONSTANT,value=255)
  decoded,_,_=cv2.QRCodeDetector().detectAndDecode(padded)
  assert decoded==advertised,(decoded,advertised)
  lan=parsed.scheme+'://'+parsed.netloc
  assert request(lan+'/health')==(200,{'status':'ok'})
  assert request(lan+'/api/create',{})[0]==403
  assert request(lan+'/api/editor',{})[0]==403
  print('PACKAGED_LISTENER_OK REAL_ASSIGNED_IPV4 QR_DECODE_MATCH REMOTE_HOST_DENIED',parsed.hostname,flush=True)
  players=[]
  for i in range(5):
   ctx=browser.new_context(viewport={'width':320,'height':568},is_mobile=True,has_touch=True)
   phone=ctx.new_page();phone.on('pageerror',lambda e:errors.append(str(e)))
   phone.goto(advertised);phone.locator('#name').fill('Игрок '+str(i+1));phone.locator('#join button').click()
   phone.locator('#ready').wait_for();assert phone.evaluate('document.documentElement.scrollWidth <= innerWidth')
   players.append(phone)
  host.wait_for_function('()=>document.querySelectorAll(".roster li").length===5')
  credentials=[x.evaluate('sessionStorage.getItem("rubox-fresh-player")') for x in players]
  assert all(credentials) and len(set(credentials))==5
  for x in players:
   x.locator('#ready').click();x.get_by_role('button',name='Отменить готовность').wait_for()
  players[2].reload();players[2].get_by_role('button',name='Отменить готовность').wait_for()
  host.screenshot(path=str(args.out/'lobby.png'));players[0].screenshot(path=str(args.out/'phone.png'))
  host.locator('#start').click();host.locator('.game-readout[data-phase="prompt"]').wait_for()
  for i,x in enumerate(players):
   x.locator('#guess').fill(str(100+i));x.locator('#submit-guess').click()
  host.locator('.game-readout[data-phase="reveal"]').wait_for()
  host.screenshot(path=str(args.out/'reveal.png'))
  host.on('dialog',lambda d:d.accept());host.locator('#close').click()
  for x in players:x.get_by_role('heading',name='Войти в комнату').wait_for()
  assert not errors,errors
  browser.close()
  print('PASS 5 independent 320px browser clients on advertised non-loopback LAN URL; ready/reload/answer/reveal/close',flush=True)
 stop(p);p=None
 p=launch()
 result=request(base+'/api/create',{});assert result[0]==200 and result[1]['code']!=code
 assert request(base+'/api/join',{'code':code,'name':'Старый'})[0]!=200
 stop(p);p=None
 print('PASS packaged application restart, new room, old room invalid; physical Wi-Fi phone not tested',flush=True)
finally:
 if p is not None and p.poll() is None:
  p.kill();p.wait(timeout=5)
