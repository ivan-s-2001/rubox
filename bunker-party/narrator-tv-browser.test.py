"""Current public cue and visual queue test, using real UI and public engine snapshots."""
import json, os, pathlib, subprocess, threading, time
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent
states=json.loads(subprocess.check_output(['node','rebrand-fixtures.mjs'],cwd=ROOT,text=True))[0]['states']
scripts=subprocess.check_output(['node','--input-type=module','-e','import {readApprovedSources} from "./approved-source/source-manifest.mjs";process.stdout.write(readApprovedSources())'],cwd=ROOT)
css=subprocess.check_output(['node','--input-type=module','-e','import {readPrototypeStyles} from "./approved-source/source-manifest.mjs";process.stdout.write(readPrototypeStyles())'],cwd=ROOT)
class H(SimpleHTTPRequestHandler):
 def __init__(self,*x,**k):super().__init__(*x,directory=str(ROOT/'public'),**k)
 def do_GET(self):
  if self.path.split('?')[0]=='/tv':self.path='/index.html'
  return super().do_GET()
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start()
URL='http://127.0.0.1:'+str(srv.server_port)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('QA_CHROME'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
  pg=b.new_page(viewport={'width':1280,'height':720},reduced_motion='reduce')
  errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
  pg.add_init_script("(()=>{const orig=setInterval;window.setInterval=function(f,ms,...a){return ms===550?0:orig.call(this,f,ms,...a)}})()")
  pg.route('**/approved-prototype.js',lambda r:r.fulfill(status=200,body=b'(()=>{\n'+scripts+b'\n})();',content_type='application/javascript'))
  pg.route('**/approved-prototype.css',lambda r:r.fulfill(status=200,body=css,content_type='text/css'))
  state=dict(states[0]['tv']);state.update(urls=[URL],clock=int(time.time()*1000),narrator={'enabled':False,'cue':None})
  pg.route('**/api*',lambda r:r.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False)) if r.request.method=='GET' else r.fulfill(status=403))
  pg.goto(URL+'/tv');pg.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp")
  assert pg.locator('.approved-narrator-lane').count()==0
  base=next(x['tv'] for x in states if x['tag']=='discussion-1')
  def apply(phase='discussion',stage=None,cue=None,events=None,gate=None,phaseid='same',story=None):
   d=dict(base);d.update(phase=phase,phaseId=phaseid,speakerStage=stage,urls=[URL],clock=int(time.time()*1000),narrator={'enabled':True,'cue':cue},narration={'state':'caption','enabled':True},voiceGate=gate or {'active':False})
   if events is not None:d['abilityEvents']=events
   if story is not None:d['story']=story
   state.clear();state.update(d)
   pg.evaluate('d=>{v=d;render();syncNarration(v)}',d)
  def current(id,key='bunker.discussion.open',phaseid='same',event=None):
   return {'id':id,'phaseId':phaseid,'cueKey':key,'text':'ORIGINAL FACT','spokenText':'FULL FACT PRIVATE SENTINEL','commentText':'Короткая реплика Дежурного.','publicEventId':event}
  apply(cue=current('first'))
  pg.locator('[data-narrator-cue=first]').wait_for(timeout=5000)
  assert pg.locator('.approved-narrator-bubble').inner_text()=='Короткая реплика Дежурного.'
  assert 'FULL FACT' not in pg.locator('.approved-narrator-lane').inner_text()
  pg.evaluate("()=>tvPlaybackChanged({event:'started',cueId:'first',phaseId:'same',playbackId:'sample'})")
  assert pg.locator('.approved-narrator-lane.is-speaking').count()==1
  pg.evaluate("()=>tvPlaybackChanged({event:'ended',cueId:'first',phaseId:'same',playbackId:'sample'})")
  assert pg.locator('.approved-narrator-lane.is-speaking').count()==0
  ev={'id':'e1','round':base['round'],'playerId':base['players'][0]['id'],'effectKind':'heal','title':'Помощь','text':'Открытая травма вылечена'}
  apply(phase='reveal',stage='speaking',cue=current('power','bunker.ability.used',event='e1'),events=[ev])
  pg.wait_for_timeout(200);assert pg.locator('[data-ability-id=e1]').count()==0
  assert pg.locator('.approved-narrator-bubble').count()==0
  assert pg.evaluate("()=>tvAbilityQueue.some(e=>e.id==='e1')")
  apply(phase='discussion',phaseid='safe',cue=current('power-safe','bunker.ability.used','safe','e1'),events=[ev],gate={'active':True,'phaseId':'safe','cueId':'power-safe'})
  pg.locator('[data-ability-id=e1]').wait_for(state='attached',timeout=5000)
  pg.locator('[data-narrator-cue=power-safe]').wait_for()
  pg.wait_for_timeout(3000)
  assert pg.locator('[data-ability-id=e1]').count()==1
  apply(phase='discussion',phaseid='new',cue=current('stale','bunker.ability.used','safe','e1'),events=[ev])
  pg.wait_for_timeout(200);assert pg.locator('[data-ability-id=e1]').count()==0
  assert pg.locator('.approved-narrator-bubble').count()==0
  ev2={**ev,'id':'e2'}
  story={'shelterTitle':'Сектор связи','rooms':[],'topology':{'nodes':[],'links':[]},'pending':{'title':'Выберите действие','description':'Подготовка','options':[]},'result':{'kind':'event','label':'Система восстановлена','consequence':'План обновлён','options':[],'counts':{},'method':'majority'}}
  apply(phase='story-prepare',phaseid='prepare',cue=current('prepare','bunker.story.prepare','prepare'),events=[ev,ev2],story=story)
  pg.wait_for_timeout(200)
  assert pg.locator('[data-ability-id=e2]').count()==0
  assert pg.evaluate("()=>tvAbilityQueue.some(e=>e.id==='e2')")
  apply(phase='story-result',phaseid='result',cue=current('story-first','bunker.story.consequence','result'),events=[ev,ev2],story=story,gate={'active':True,'phaseId':'result','cueId':'story-first'})
  pg.locator('.approved-narrator-scene').wait_for()
  assert 'система восстановлена' in pg.locator('.approved-narrator-scene').inner_text().lower()
  assert pg.locator('[data-ability-id=e2]').count()==0
  apply(phase='story-result',phaseid='result',cue=current('story-power','bunker.ability.used','result','e2'),events=[ev,ev2],story=story,gate={'active':True,'phaseId':'result','cueId':'story-power'})
  pg.locator('[data-ability-id=e2]').wait_for(state='attached',timeout=6000)
  pg.locator('[data-narrator-cue=story-power]').wait_for(timeout=5000)
  assert not errors,errors
  b.close()
finally:srv.shutdown()
print('TV narrator: exact text, playback state, speech deferral, extension, phase cleanup passed')
