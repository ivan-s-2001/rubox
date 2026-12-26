"""Actual browser layouts with 10 peers and worst-case text. TV must remain within viewport; phone may scroll vertically."""
import os,subprocess,tempfile,time,urllib.request,json,socket
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
FAST=os.environ.get('LAYOUT_FAST')=='1';OUT=ROOT/'test-artifacts'/'independent-themes';OUT.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as d:
 sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close()
 proc=subprocess.Popen(['node','-e',f'const s=require("./src/server.cjs").createServer({{file:{json.dumps(d+"/s.json")},port:{port}}});s.start()'],cwd=ROOT)
 base='http://127.0.0.1:'+str(port)
 def req(route='/api/state',payload=None,token=None):
  hdr={'Content-Type':'application/json'}
  if token:hdr['Authorization']='Bearer '+token
  r=urllib.request.Request(base+route,data=json.dumps(payload).encode() if payload is not None else None,headers=hdr)
  return json.load(urllib.request.urlopen(r))
 def act(action,token=None,**kw):return req('/api/action',{'action':action,**kw},token)
 try:
  for _ in range(40):
   try:s=req();break
   except:time.sleep(.1)
  with sync_playwright() as pw:
   br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
   tv=br.new_page(viewport={'width':1920,'height':1080})
   mob=br.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
   errs=[]
   tv.on('pageerror',lambda e:errs.append(str(e)));mob.on('pageerror',lambda e:errs.append(str(e)))
   tv.goto(base);tv.get_by_text('Выбери игру').wait_for()
   players=[act('join',code=s['code'],name=('Участник номер '+str(i+1))) for i in range(10)]
   host=players[0]['token']
   mob.goto(base+'/play');mob.evaluate('(t)=>localStorage.setItem("rubox-token",t)',host);mob.reload();mob.get_by_text('Управление комнатой').wait_for()
   findings=[]
   def shot(id,phase,phone=True):
    tv.locator('.art-ready.phase-'+phase).wait_for();tv.wait_for_timeout(600);tv.evaluate('document.fonts.ready')
    for w,h in [(1920,1080),(1920,1200),(1280,720)]:
     tv.set_viewport_size({'width':w,'height':h});tv.wait_for_timeout(120)
     d=tv.evaluate('''()=>({sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight,w:innerWidth,h:innerHeight,stage:document.querySelector('.scene')?.getBoundingClientRect().toJSON(),score:document.querySelector('.game-scoreboard')?.getBoundingClientRect().toJSON(),sceneOverflow:(()=>{const e=document.querySelector('.scene');if(!e)return 0;const b=e.getBoundingClientRect();return Math.max(0,...Array.from(e.children).map(c=>{const r=c.getBoundingClientRect();return Math.max(b.top-r.top,r.bottom-b.bottom,0)}))})(),brand:!!document.querySelector('.tv-shell .brand'),font:getComputedStyle(document.querySelector('.scene h1')||document.querySelector('.scene .year-result')||document.querySelector('.scene')).fontFamily})''')
     if d['sw']>w+2 or d['sh']>h+2 or d['brand'] or d['score']['bottom']>h+2 or d['sceneOverflow']>5:
      findings.append((id,phase,w,h,d));print('OVERFLOW',id,phase,w,h,d,flush=True)
     assert not d['brand']
     if not FAST or (w==1280 and ((id=='spoil' and phase in ('vote','reveal')) or phase=='final')):tv.screenshot(path=str(OUT/f'{id}-{phase}-tv-{w}x{h}.jpg'),type='jpeg',quality=90)
    if phone:
     mob.wait_for_timeout(600);mob.evaluate('document.fonts.ready')
     for w,h in [(320,640),(390,844)]:
      mob.set_viewport_size({'width':w,'height':h});mob.wait_for_timeout(150)
      d=mob.evaluate('''()=>({sw:document.documentElement.scrollWidth,w:innerWidth,brand:!!document.querySelector('.phone-shell .brand')})''')
      if d['sw']>w+2 or d['brand']:findings.append((id,phase,w,h,d))
      if not FAST:mob.screenshot(path=str(OUT/f'{id}-{phase}-phone-{w}x{h}.jpg'),type='jpeg',quality=92,full_page=True)
   for id in ['spoil','year','wave']:
    print('THEME',id,flush=True);s=act('start',host,gameId=id);shot(id,'instructions')
    s=act('advance',host,phaseId=s['phaseId']);shot(id,'answer')
    pid=s['phaseId']
    for i,p in enumerate(players):
     v=(('Ответ '+str(i+1)+' — ') + ('Нам предложили поехать в прекрасный отпуск, но выяснилось, что каждый обязан привезти собственный чайник, запасную батарейку и табуретку. ')).strip()[:160] if id=='spoil' else (1900+i*10 if id=='year' else ['Уникальная длинная ассоциация '+str(i),'Смешной пример '+str(i),'тест '+str(i)])
     s=act('submit',p['token'],phaseId=pid,value=v)
    if id=='spoil':
     shot(id,'vote');pid=s['phaseId']
     for i,p in enumerate(players):
      q=req(token=p['token']);opt=next(x for x in q['options'] if not x['self']);s=act('vote',p['token'],phaseId=pid,key=opt['key'])
    shot(id,'reveal')
    s=act('returnLobby',host,phaseId=s['phaseId'])
   # Make an actual final with tie on the wave game; no mock state edits.
   s=act('start',host,gameId='wave')
   for i in range(4):
    s=act('advance',host,phaseId=s['phaseId']);pid=s['phaseId']
    for p in players:s=act('submit',p['token'],phaseId=pid,value=['чай'])
    s=act('advance',host,phaseId=s['phaseId'])
   if s['phase']=='tie-answer':
    shot('wave','tie-answer');pid=s['phaseId'];ids=s['tie']['contenders']
    for i,p in enumerate(players):
     if p['state']['me']['id'] in ids:s=act('submit',p['token'],phaseId=pid,value=100+i)
    shot('wave','tie-reveal');s=act('advance',host,phaseId=s['phaseId'])
   shot('wave','final')
   print('LAYOUT FINDINGS',json.dumps(findings,ensure_ascii=False),flush=True);print('PAGE ERRORS',errs,flush=True)
   br.close()
   assert not errs and not findings
 finally:proc.terminate();proc.wait()
