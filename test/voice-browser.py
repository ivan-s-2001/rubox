"""Measure actual HTMLMediaElement playing/ended and cancellation, not synthetic play promises."""
import os,subprocess,tempfile,time,urllib.request,json,socket,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
voice=ROOT/'public/assets/voice'
manifest=json.loads((voice/'manifest.json').read_text())
assert len([c for c in manifest['clips'] if c['game']!='word-remix'])==36
assert len([c for c in manifest['clips'] if c['game']=='word-remix'])>=34
assert all(c['id'] in manifest['mouthCues'] for c in manifest['clips'] if c['game']=='word-remix')
for item in manifest['clips']+manifest['references']:
 assert hashlib.sha256((voice/item['file']).read_bytes()).hexdigest()==item['sha256']
assert hashlib.sha256((voice/manifest['model_license_file']).read_bytes()).hexdigest()==manifest['license_sha256']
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
   tv=br.new_page(viewport={'width':1280,'height':720})
   tv.add_init_script('''(() => {
    window.mediaEvents=[];const attached=new WeakSet();const play=HTMLMediaElement.prototype.play;const pause=HTMLMediaElement.prototype.pause;
    const source=a=>a.src||a.currentSrc;
    HTMLMediaElement.prototype.play=function(){if(!attached.has(this)){attached.add(this);for(const type of ['playing','ended','error','pause'])this.addEventListener(type,()=>window.mediaEvents.push({type,source:source(this),at:performance.now()}))}
     window.mediaEvents.push({type:'play-call',source:source(this),at:performance.now()});return play.call(this)};
    HTMLMediaElement.prototype.pause=function(){window.mediaEvents.push({type:'pause-call',source:source(this),at:performance.now()});return pause.call(this)};
   })()''')
   tv.goto(base);tv.get_by_role('button',name='Включить звук').wait_for()
   tv.get_by_role('button',name='Включить звук').click()
   peers=[act('join',code=s['code'],name='Игрок '+str(i+1)) for i in range(4)]
   host=peers[0]['token']
   def wait_play(filename):
    tv.wait_for_function("(f)=>window.mediaEvents.some(e=>e.type==='playing'&&e.source.endsWith('/'+f))",arg=filename,timeout=20000)
   def count(filename,typ='play-call'):
    return tv.evaluate("([f,t])=>window.mediaEvents.filter(e=>e.type===t&&e.source.endsWith('/'+f)).length",[filename,typ])
   s=act('start',host,gameId='spoil');wait_play('spoil-intro.ogg')
   # Move on during narration: the old audio must be paused, new cue starts once.
   s=act('advance',host,phaseId=s['phaseId']);wait_play('spoil-prompt.ogg');tv.wait_for_timeout(1700)
   assert count('spoil-prompt.ogg')==1
   assert count('spoil-intro.ogg','pause-call')>=1
   pid=s['phaseId']
   for i,p in enumerate(peers):s=act('submit',p['token'],phaseId=pid,value='Оригинальная тестовая реплика '+str(i))
   wait_play('spoil-vote.ogg');tv.wait_for_timeout(1100);assert count('spoil-vote.ogg')==1
   pid=s['phaseId']
   for p in peers:
    q=req(token=p['token']);opt=next(x for x in q['options'] if not x['self']);s=act('vote',p['token'],phaseId=pid,key=opt['key'])
   tv.wait_for_function("()=>window.mediaEvents.some(e=>e.type==='playing'&&(e.source.endsWith('/spoil-reveal.ogg')||e.source.endsWith('/spoil-tie.ogg')))",timeout=20000)
   s=act('returnLobby',host,phaseId=s['phaseId'])
   # Wait for the next instructions scene, then observe each part of the duo without interruption.
   s=act('start',host,gameId='wave')
   for f in ['wave-intro-a.ogg','wave-intro-b.ogg','wave-intro-c.ogg']:wait_play(f)
   ev=tv.evaluate('window.mediaEvents')
   started=[e for e in ev if e['type']=='playing' and 'wave-intro-' in e['source']]
   ended=[e for e in ev if e['type']=='ended' and 'wave-intro-' in e['source']]
   assert len(started)==3 and len(ended)>=2
   assert ended[0]['at']<=started[1]['at'] and ended[1]['at']<=started[2]['at']
   assert all(count(f)==1 for f in ['wave-intro-a.ogg','wave-intro-b.ogg','wave-intro-c.ogg'])
   assert not any(e['type']=='error' for e in ev),ev
   s=act('advance',host,phaseId=s['phaseId']);wait_play('wave-prompt.ogg');tv.wait_for_timeout(1000);assert count('wave-prompt.ogg')==1
   # Turning sound off cancels the current media; game state remains in answer.
   tv.locator('.sound-toggle').click();tv.wait_for_timeout(300)
   assert count('wave-prompt.ogg','pause-call')>=1
   assert req()['phase']=='answer'
   print('VOICES: all Ogg and reference hashes + license verified; actual HTMLMediaElement playing events for intro/prompt/vote/reveal, multipart duo ordered, polling no duplicates, old cue paused, manual off leaves game active.',flush=True)
   br.close()
 finally:proc.terminate();proc.wait()
