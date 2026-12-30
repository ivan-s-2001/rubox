"""Deterministic TV presentation regression (engine-generated public views, intercepted API).
Run from repository: QA_CHROME=/usr/bin/chromium python bunker-party/tv-cinematic.test.py
This is not a live multiplayer or natural voice playback test.
"""
import json, os, pathlib, subprocess, threading, time
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(os.environ.get('ROOT',str(pathlib.Path(__file__).resolve().parents[1]))).resolve()
GEN=r'''
import {table,step} from './bunker-party/demo.mjs';
let parties=[];
for(const n of [5,16])for(const winter of [false,true]){
 const t=table(n,{newYear:winter,audience:'family',specialMode:'abilities'},42);let states=[],seen=new Set();
 for(let i=0;i<400;i++){
  const d=t.show(), key=[d.phase,d.phaseId,d.introBeat,d.speakerStage].join(':');
  if(!seen.has(key)){seen.add(key);states.push({...d,tv:true,mine:null,leader:'p1',roomInstanceId:'cinema-'+n+'-'+winter,stamp:'cinema-'+n+'-'+winter+'-'+states.length,narrator:{enabled:false},narration:{enabled:false,state:'off'}})}
  if(t.g.phase==='final')break;
  if(t.g.phase==='reveal'&&t.g.speakerStage==='choose'){const p=t.g.players.find(p=>p.id===t.g.activeId),c=p.cards.find(c=>!c.revealed&&(t.g.round!==1||c.categoryId==='profession'));t.send(p.id,'reveal',{cardId:c.id,announceCard:true});}else step(t);
 }
 if(!states.some(x=>x.phase==='final'))throw Error('Failed to finish '+n+' '+winter);
 parties.push({n,winter,states});
}
console.log(JSON.stringify(parties));
'''
parties=json.loads(subprocess.check_output(['node','--input-type=module','-e',GEN],cwd=ROOT,text=True))
class H(SimpleHTTPRequestHandler):
 def __init__(self,*x,**k):super().__init__(*x,directory=str(ROOT/'bunker-party/public'),**k)
 def do_GET(self):
  path=self.path.split('?')[0]
  if path=='/tv':self.path='/index.html'
  elif path in ('/new/style.css','/new/phone.css'):self.path=path[4:]  # production runtime stylesheet aliases
  return super().do_GET()
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start();URL=f'http://127.0.0.1:{srv.server_port}'
SEL='.broadcast-cinematic[data-cinematic-kind]'
fail=[];rows=[]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
  for party in parties:
   for reduced in [False,True]:
    n,winter,states=party['n'],party['winter'],party['states'];width,height=(1920,1080) if n==16 else (1280,720)
    c=b.new_context(viewport={'width':width,'height':height},reduced_motion='reduce' if reduced else 'no-preference');p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));state={}
    def feed(s):
     state.clear();state.update(s);state['urls']=[URL];now=int(time.time()*1000);state['serverNow']=now;state['clock']=now
     if state.get('deadline'):state['deadline']=now+20000
     state['audioSettings']={'muted':True,'master':95,'music':80,'ambience':0,'sfx':100,'voice':100}
    def api(route):
     if route.request.method!='GET':route.fulfill(status=403);return
     route.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False))
    def apply(s):
     feed(s);p.wait_for_function("x=>typeof v!=='undefined'&&v?.stamp===x",arg=s['stamp'],timeout=6000);p.wait_for_function("()=>document.getElementById('theme-style')?.sheet!==null",timeout=6000)
    def metrics():
     return p.evaluate('''s=>{const es=[...document.querySelectorAll(s)],e=es[0],r=e?.getBoundingClientRect();return {count:es.length,kind:e?.dataset.cinematicKind||'',text:e?.innerText||'',cover:r?r.width*r.height/(innerWidth*innerHeight):0,rect:r?[r.left,r.top,r.right,r.bottom]:[],pointer:e?getComputedStyle(e).pointerEvents:null,animations:e?.getAnimations({subtree:true}).filter(a=>a.playState==='running').length||0,timer:document.querySelector('#timer')?.innerText||'',reel:e?.classList.contains('scene-catastrophe-reel')||false,logo:e?.querySelector('.scene-catastrophe-flight img')?.src||'',destination:document.querySelector('.scene-catastrophe-logo-target img')?.src||'',reelArt:e?.querySelector('.scene-catastrophe-reel-art')?.src||'',phase:v.phase,scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight]}}''',SEL)
    p.route('**/api*',api);feed(states[0]);p.goto(URL+'/tv');p.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp");p.wait_for_function("()=>document.getElementById('theme-style')?.sheet!==null");p.wait_for_timeout(100)
    if metrics()['count']:fail.append((n,winter,reduced,'initial snapshot replays cinematic'))
    voice_test=n==5 and not winter and not reduced;played=[];media='43bf9af8-5512-4c0e-b372-ab631899c0e1'
    if voice_test:
     # Native WAV playback through the real mixer and recorded playback receipts.
     # Existing project voice fixture is a timing probe, not the exact round sentence.
     def receipt(route):
      event=route.request.post_data_json;played.append(event);route.fulfill(status=204)
     p.route('**/tts-playback',receipt);p.route('**/tts-audio/'+media,lambda route:route.fulfill(status=200,content_type='audio/wav',path=str(ROOT/'bunker-party/voicebank/dispatcher/sealed.wav')))
     p.evaluate('''()=>{window.__cinemaPlaying=[];const OA=window.Audio;window.Audio=function(...args){const el=new OA(...args);el.addEventListener('playing',()=>window.__cinemaPlaying.push({key:v?.narrator?.cue?.id,kind:document.querySelector('.broadcast-cinematic')?.dataset.cinematicKind||null}));return el};window.Audio.prototype=OA.prototype}''');p.mouse.click(10,10)
    # Only unique event types plus distinct round numbers; run a real public vote state.
    important={'round','discussion','elimination','threat','final','vote','runoff','defense','reveal','intro','briefing','catastrophe','shelter'};seen=set()
    for i,s in enumerate(states[1:],1):
     phase=s['phase'];key=(phase,s.get('round') if phase=='round' else None,s.get('introBeat') if phase=='intro' else s.get('speakerStage') if phase=='reveal' else None)
     if phase not in important or key in seen:continue
     seen.add(key)
     if voice_test and phase=='round' and s.get('round')==1:
      cue={'id':'cinematic-voice-test','phaseId':s['phaseId'],'cueKey':'bunker.round.open','text':'Раунд первый.','spokenText':'Раунд первый.'}
      apply(s);s={**s,'stamp':s['stamp']+'-late-cue','narrator':{'enabled':True,'cue':cue},'narration':{'enabled':True,'state':'ready','mediaId':media,'cueId':cue['id'],'phaseId':cue['phaseId']}}
     apply(s);p.wait_for_timeout(120);m=metrics();rows.append({'n':n,'winter':winter,'reduced':reduced,'stamp':s['stamp'],**m})
     if m['count']>1:fail.append((n,winter,reduced,phase,'duplicate cinematic',m['count']))
     if m['count'] and (phase in {'vote','runoff','defense'} or (phase=='reveal' and s.get('speakerStage')!='announcing')):fail.append((n,winter,reduced,phase,'blocking cinematic'))
     if reduced and (m['count'] or m['animations']):fail.append((n,winter,reduced,phase,'reduced motion animates'))
     if m['count'] and (m['cover']<.90 or m['pointer']!='none'):fail.append((n,winter,reduced,phase,'overlay size/pointer',m))
     if phase in {'vote','runoff'} and not m['timer'].strip():fail.append((n,winter,reduced,phase,'missing ballot countdown'))
     if phase not in {'vote','runoff'} and 'сек' in m['timer']:fail.append((n,winter,reduced,phase,'unexpected non-ballot timer',m['timer']))
     if m['scroll'][0]>width+1 or m['scroll'][1]>height+2:fail.append((n,winter,reduced,phase,'overflow',m['scroll']))
     if not reduced and (phase in {'round','discussion','elimination','threat','final'} or phase=='intro' or (phase=='reveal' and s.get('speakerStage')=='announcing')) and not m['count']:fail.append((n,winter,phase,'missing phase cinematic'))
     if m['count'] and phase=='reveal' and (m['kind']!='card-open' or s.get('lastRevealed',{}).get('card',{}).get('text','').casefold() not in m['text'].casefold()):fail.append((n,winter,reduced,phase,'invalid revealed-card scene',m))
     if m['count'] and phase=='intro' and s.get('introBeat')=='catastrophe':
      if not m['reel'] or not m['logo'] or m['logo']!=m['destination'] or not m['reelArt']:fail.append((n,winter,reduced,phase,'catastrophe real asset flight missing',m))
     if m['count']:
      # Same authoritative phase, changed revision/stamp: never re-mount or restart.
      p.evaluate('s=>window.__cinemaQA=document.querySelector(s)',SEL)
      repeat={**s,'stamp':s['stamp']+'-poll'};apply(repeat);p.wait_for_timeout(60)
      if p.evaluate('s=>{let e=document.querySelector(s);return e&&e!==window.__cinemaQA}',SEL):fail.append((n,winter,reduced,phase,'same-shot poll re-mounted'))
      # Wait slightly beyond maximum intended duration; same-phase updates must not restart it.
      p.wait_for_function('s=>!document.querySelector(s)',arg=SEL,timeout=6000)
      apply({**s,'stamp':s['stamp']+'-late-poll'});p.wait_for_timeout(120)
      if metrics()['count']:fail.append((n,winter,reduced,phase,'late poll replay'))
    if voice_test:
     starts=[x for x in played if x['event']=='started'];onsets=p.evaluate("()=>__cinemaPlaying.filter(x=>x.key==='cinematic-voice-test')")
     if len(starts)!=1 or not any(x['kind']=='round' for x in onsets):fail.append((n,winter,'voice playback did not start while round is dominant',starts,onsets))
     else:rows.append({'n':n,'winter':winter,'voiceReceipt':starts[0],'nativeOnsets':onsets})
    # Fast round -> vote: public timer remains available; no cinematic from stale phase.
    rounds=[x for x in states if x['phase']=='round'];votes=[x for x in states if x['phase']=='vote']
    if rounds and votes:
     apply({**rounds[0],'phaseId':rounds[0]['phaseId']+'-rapid','stamp':'rapid-round'});apply(votes[0]);p.wait_for_timeout(100)
     if metrics()['count']:fail.append((n,winter,reduced,'rapid vote stale cinematic'))
     if not metrics()['timer'].strip():fail.append((n,winter,reduced,'rapid vote missing countdown'))
     fresh={**rounds[0],'phaseId':rounds[0]['phaseId']+'-pause','stamp':'pause-round'};apply(fresh);apply({**fresh,'paused':True,'stamp':'paused-round'});p.wait_for_timeout(120)
     if metrics()['count']:fail.append((n,winter,reduced,'paused cinematic not removed'))
     apply({**fresh,'stamp':'resumed-round'});p.wait_for_timeout(120)
     if metrics()['count']:fail.append((n,winter,reduced,'resume replays cinematic'))
     apply(votes[0]);
     p.reload();p.wait_for_function("()=>typeof v!=='undefined'&&v?.phase==='vote'");p.wait_for_timeout(120)
     if metrics()['count']:fail.append((n,winter,reduced,'reload vote cinematic'))
    fail.extend((n,winter,reduced,'JS',e) for e in err);c.close();print('Party projection',n,'winter',winter,'reduced',reduced,'rows',len(rows),'failures',len(fail),flush=True)
  b.close()
finally:
 srv.shutdown();out=pathlib.Path(os.environ.get('QA_REPORT','/tmp/shlyuz-tv-cinematic-report.json'));out.write_text(json.dumps({'rows':rows,'failures':fail},ensure_ascii=False,indent=2));print('Rows',len(rows),'failures',len(fail));print(*fail[:20],sep='\n')
if fail:raise SystemExit(1)
