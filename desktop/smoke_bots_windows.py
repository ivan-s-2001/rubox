"""Packaged Windows gate: genuine LAN phone browser + 4 server bots; no fake game state."""
import argparse,json,os,re,subprocess,time,urllib.error,urllib.request
from pathlib import Path
from urllib.parse import urlparse,urljoin
import cv2,numpy as np
from playwright.sync_api import sync_playwright,expect
ap=argparse.ArgumentParser();ap.add_argument('--exe',required=True,type=Path);ap.add_argument('--out',default='desktop-smoke-bots',type=Path);args=ap.parse_args()
exe=args.exe.resolve();args.out.mkdir(parents=True,exist_ok=True);assert exe.is_file(),exe
base='http://127.0.0.1:8787';opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
def ps(code):return subprocess.check_output(['powershell.exe','-NoProfile','-NonInteractive','-Command',code],text=True,encoding='utf-8',timeout=25).strip()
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
 raise AssertionError('packaged health not ready')
def launch():
 env={k:v for k,v in os.environ.items() if k not in ('RUBOX_LAN_IP','RUBOX_TEST_LAN','PORT','RUBOX_DATA_DIR','ELECTRON_RUN_AS_NODE')}
 p=subprocess.Popen([str(exe)],env=env)
 try:
  wait_health()
  listeners=json.loads(ps("Get-NetTCPConnection -LocalPort 8787 -State Listen | ForEach-Object { [pscustomobject]@{Address=$_.LocalAddress;PID=$_.OwningProcess;Path=(Get-Process -Id $_.OwningProcess).Path} } | ConvertTo-Json -Compress"))
  listeners=listeners if isinstance(listeners,list) else [listeners]
  assert any(x['Address']=='0.0.0.0' and Path(x['Path']).resolve()==exe and x['PID']==p.pid for x in listeners),listeners
  return p
 except BaseException:
  if p.poll() is None:p.kill();p.wait(timeout=5)
  raise
def stop(p):
 if p.poll() is not None:return
 try:ps(f"[void](Get-Process -Id {p.pid}).CloseMainWindow()");p.wait(timeout=12)
 except Exception:
  p.kill();p.wait(timeout=5);raise AssertionError('packaged process did not close normally')
 for _ in range(20):
  try:request(base+'/health')
  except Exception:return
  time.sleep(.25)
 raise AssertionError('listener survives closing packaged application')
def current_ips():return set(json.loads(ps("ConvertTo-Json -InputObject @(Get-NetIPAddress -AddressFamily IPv4 | Select-Object -ExpandProperty IPAddress) -Compress")))
def collect_snapshots(page,target):
 def frame(payload):
  if isinstance(payload,bytes):payload=payload.decode('utf-8',errors='replace')
  if payload.startswith('42'):
   try:
    data=json.loads(payload[2:])
    if data[0]=='snapshot' and isinstance(data[1],dict):target.append(data[1])
   except (ValueError,TypeError,IndexError):pass
 page.on('websocket',lambda ws:ws.on('framereceived',frame))
def open_room(host):
 host.locator('#create').click();code=host.locator('.code').inner_text(timeout=15000);assert re.fullmatch('[A-F0-9]{6}',code)
 host.wait_for_function('()=>document.querySelector(".qr")?.naturalWidth>0',timeout=20000)
 advertised=host.locator('.address').inner_text().strip();u=urlparse(advertised)
 assert u.scheme=='http' and u.port==8787 and u.hostname in current_ips() and not u.hostname.startswith(('127.','169.254.')),advertised
 qr=host.request.get(urljoin(base,host.locator('.qr').get_attribute('src')));assert qr.ok
 pixels=cv2.imdecode(np.frombuffer(qr.body(),np.uint8),cv2.IMREAD_GRAYSCALE);assert pixels is not None
 padded=cv2.copyMakeBorder(pixels,48,48,48,48,cv2.BORDER_CONSTANT,value=255)
 decoded,_,_=cv2.QRCodeDetector().detectAndDecode(padded);assert decoded==advertised,(decoded,advertised)
 assert request(u.scheme+'://'+u.netloc+'/health')==(200,{'status':'ok'})
 return code,advertised
def join(phone,advertised,name='Ваня (тест)'):
 phone.goto(advertised);phone.locator('#name').fill(name);phone.locator('#join button').click();phone.locator('#ready').wait_for(timeout=15000)
 assert phone.evaluate('()=>document.documentElement.scrollWidth <= innerWidth')
 assert phone.locator('#add-bot').count()==0 and phone.locator('[data-remove-bot]').count()==0
def bot_count(host,n):
 expect(host.locator('.roster li[data-bot=true]')).to_have_count(n,timeout=15000)
def add_bots(host,n):
 for i in range(n):
  old=host.locator('.roster li[data-bot=true]').count();host.locator('#add-bot').click();bot_count(host,old+1)
def remove_bots(host,n):
 for i in range(n):
  old=host.locator('.roster li[data-bot=true]').count();host.locator('[data-remove-bot]').last.click();bot_count(host,old-1)
def raw_command(page,role,typ,player_id=None):
 # Actual Engine.IO / Socket.IO client with the observed actor's own credential.
 # Test authorization at the network layer, never use a bot token (none exists).
 return page.evaluate("""({role,typ,playerId})=>new Promise((resolve,reject)=>{
  const c=JSON.parse(sessionStorage.getItem('rubox-fresh-'+role)||'null');
  if(!c){reject(Error('missing own credential'));return}
  const ws=new WebSocket('ws://'+location.host+'/socket.io/?EIO=4&transport=websocket');
  const timeout=setTimeout(()=>{ws.close();reject(Error('command ack timeout'))},8000);let sent=false;
  ws.onmessage=e=>{const s=String(e.data);if(s.startsWith('0'))ws.send('40'+JSON.stringify({code:c.code,token:c.token}));else if(s==='2')ws.send('3');else if(s.startsWith('42')&&!sent){
   let a;try{a=JSON.parse(s.slice(2))}catch{return}if(a[0]!=='snapshot')return;
   sent=true;const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
   ws.send('421'+JSON.stringify(['command',{id,revision:a[1].revision,type:typ,...(playerId?{playerId}:{})}]));
  }else if(s.startsWith('431')){clearTimeout(timeout);let a=JSON.parse(s.slice(3));ws.close();resolve(a[0])}}
  ws.onerror=()=>{clearTimeout(timeout);reject(Error('raw socket failed'))};
 })""",{'role':role,'typ':typ,'playerId':player_id})
def assert_privacy(snapshots,role):
 phases=set();lobby=0
 for s in snapshots:
  assert s.get('role')==role
  assert 'token' not in s and 'secret' not in s
  for x in s.get('players',[]):assert 'token' not in x and 'secret' not in x
  g=s.get('game')
  if not g:
   if any(x.get('bot') is True for x in s.get('players',[])):lobby+=1
   continue
  phase=g.get('phase');phases.add(phase)
  if phase in ('prompt','hint','revise'):
   assert not g.get('result'),('premature result',phase)
   assert '\"answer\"' not in json.dumps(g.get('question',{})),('answer in question',phase)
   assert 'guesses' not in g and 'revisions' not in g
   if role=='host':
    for x in g.get('players',[]):assert not any(k in x for k in ('guess','range','direction','answer','points','distance')),x
  if phase in ('reveal','score') and g.get('result'):
   rows=g['result'].get('rows',[]);assert len(rows)==5,(phase,len(rows))
 assert lobby>0,(role,'no lobby bot snapshot')
 assert {'prompt','reveal','score','final'}.issubset(phases),(role,phases)
 return sorted(phases)
def next_phase(host,phase,round):
 host.locator(f'.game[data-phase="{phase}"][data-round="{round}"]').wait_for(timeout=45000)
def advance(host,phase,round):
 button=host.locator(f'.game[data-phase="{phase}"][data-round="{round}"] #advance')
 if button.count():
  try:button.click(timeout=2000)
  except Exception:pass # natural phase advance raced click
p=None;errors=[];host_snapshots=[];phone_snapshots=[]
try:
 p=launch()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--no-proxy-server','--enable-unsafe-swiftshader'])
  host=browser.new_page(viewport={'width':1280,'height':720});collect_snapshots(host,host_snapshots);host.on('pageerror',lambda e:errors.append(str(e)))
  host.goto(base+'/?render=2d');code,advertised=open_room(host)
  phone=browser.new_context(viewport={'width':320,'height':568},is_mobile=True,has_touch=True).new_page();collect_snapshots(phone,phone_snapshots);phone.on('pageerror',lambda e:errors.append(str(e)))
  join(phone,advertised)
  add_bots(host,4);assert host.locator('.roster li').count()==5
  assert host.locator('.roster li[data-bot=true]').filter(has_text='Бот · Готов').count()==4
  assert host.locator('#start').is_disabled(),'bots must not bypass real human readiness'
  remove_bots(host,1);bot_count(host,3);add_bots(host,1)
  # Player cannot mutate bots using the actual authenticated socket protocol.
  bot_id=host.locator('[data-remove-bot]').first.get_attribute('data-remove-bot')
  assert raw_command(phone,'player','addBot').get('ok') is False
  assert raw_command(phone,'player','removeBot',bot_id).get('ok') is False
  phone.reload();phone.locator('#ready').wait_for();bot_count(host,4)
  add_bots(host,5);bot_count(host,9);assert host.locator('.roster li').count()==10;assert host.locator('#add-bot').is_disabled()
  assert raw_command(host,'host','addBot').get('ok') is False
  host.reload();host.locator('#add-bot').wait_for();bot_count(host,9)
  remove_bots(host,5);bot_count(host,4);assert host.locator('.roster li').count()==5
  phone.locator('#ready').click();phone.get_by_role('button',name='Отменить готовность').wait_for()
  host.screenshot(path=str(args.out/'bots-lobby.png'))
  host.locator('#start').click()
  for rnd in range(1,5):
   sel='#lower' if rnd==2 else '#guess'
   phone.locator(f'.game[data-phase=prompt][data-round="{rnd}"] {sel}').wait_for(timeout=45000)
   if rnd==2:phone.locator('#lower').fill('100');phone.locator('#upper').fill('1000')
   elif rnd==4:phone.locator('.direction label').first.click();phone.locator('#guess').fill('120')
   else:phone.locator('#guess').fill('120')
   phone.locator('#submit-guess').click()
   if rnd==3:
    phone.locator('.game[data-phase=revise] #keep-guess').wait_for(timeout=45000);phone.locator('#keep-guess').click()
   next_phase(host,'reveal',rnd)
   host.screenshot(path=str(args.out/f'round-{rnd}-reveal.png'))
   advance(host,'reveal',rnd);next_phase(host,'score',rnd);advance(host,'score',rnd)
   print('PASS bot round',rnd,flush=True)
  host.locator('#return').wait_for(timeout=20000);phone.get_by_role('heading',name='Партия завершена').wait_for()
  host.screenshot(path=str(args.out/'bots-final.png'));phone.screenshot(path=str(args.out/'phone-final.png'))
  host_phases=assert_privacy(host_snapshots,'host');phone_phases=assert_privacy(phone_snapshots,'player')
  assert any(s.get('game',{}).get('phase')=='final' and len(s['game'].get('ranks',[]))==5 for s in host_snapshots)
  print('PASS final, bot labels, cap10, remove, host only, filtered snapshots',host_phases,phone_phases,flush=True)
  host.on('dialog',lambda d:d.accept());host.locator('#close').click();phone.get_by_role('heading',name='Войти в комнату').wait_for()
  # Interrupt a second room while bot timers are pending, then verify listener/room state.
  host.locator('#create').wait_for();second,second_url=open_room(host);join(phone,second_url,'Проверка отмены');add_bots(host,4)
  phone.locator('#ready').click();phone.get_by_role('button',name='Отменить готовность').wait_for();host.locator('#start').click()
  next_phase(host,'prompt',1);host.locator('#close').click();phone.get_by_role('heading',name='Войти в комнату').wait_for()
  host.wait_for_timeout(4500);assert request(base+'/health')==(200,{'status':'ok'})
  assert request(base+'/api/join',{'code':second,'name':'Старый'})[0]!=200
  assert not errors,errors;browser.close()
 stop(p);p=None;p=launch()
 assert request(base+'/api/join',{'code':code,'name':'Старый'})[0]!=200
 assert request(base+'/api/join',{'code':second,'name':'Старый'})[0]!=200
 assert request(base+'/api/create',{})[0]==200
 stop(p);p=None
 print('PASS packaged actual LAN QR + 1 phone-sized browser + 4 host bots, complete all rounds, pending bot close/restart. Physical Wi-Fi phone not tested.',flush=True)
finally:
 if p is not None and p.poll() is None:p.kill();p.wait(timeout=5)
