"""Actual human phone with four server bots and real audio; full local CPU when SHLYUZ_EXPECT_LIVE=1. No forced card action."""
import os,subprocess,time,json,urllib.request,traceback,sys,collections,struct
from pathlib import Path
# GitHub Windows redirected console defaults to CP1252. Keep Cyrillic evidence.
for stream in (sys.stdout,sys.stderr):
 if hasattr(stream,"reconfigure"):stream.reconfigure(encoding="utf-8",errors="backslashreplace")
from playwright.sync_api import sync_playwright
ROOT=Path(os.environ.get('ROOT',str(Path(__file__).resolve().parents[1]))).resolve();OUT=Path(os.environ.get('OUT',str(ROOT/'qa/p0'))).resolve();OUT.mkdir(parents=True,exist_ok=True)
CHROME=os.environ.get('QA_CHROME') or None;PORT=int(os.environ.get('QA_PORT','8796'));EXPECT_LIVE=os.environ.get('SHLYUZ_EXPECT_LIVE')=='1';WINTER=os.environ.get('QA_WINTER_P0')=='1';URL=f'http://127.0.0.1:{PORT}';H={'X-Screen':'mobile','Origin':URL};HT={'X-Screen':'tv'}
def until(p,expr,arg=None,timeout=10000):
 end=time.monotonic()+timeout/1000
 while time.monotonic()<end:
  if p.evaluate(expr,arg):return
  p.wait_for_timeout(70)
 raise RuntimeError('UI-state wait exceeded: '+expr)
def run(br,fast):
 label='fast' if fast else 'normal';opts={'port':PORT,'root':str(ROOT/'bunker-party/public'),'narratorSelector':None};cmd=f'import {{startServer}} from "./bunker-party/runtime.mjs"; const srv=await startServer({json.dumps(opts)}); process.stdin.resume(); process.stdin.once("data",async()=>{{await srv.close();process.exit(0)}});';proc=subprocess.Popen(['node','--input-type=module','-e',cmd],cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT);result={'mode':label,'success':False,'timeline':[],'actions':[],'dialogs':[],'errors':[],'checks':[],'playbackReceipts':[]};contexts=[];dialogMode={'accept':True};begin=time.monotonic()
 try:
  for _ in range(100):
   try:
    if urllib.request.urlopen(URL+'/tv',timeout=.4).status==200:break
   except OSError:pass
   time.sleep(.15)
  else:raise RuntimeError('server not listening')
  tvctx=br.new_context(viewport={'width':1280,'height':720},locale='ru-RU');hostctx=br.new_context(viewport={'width':320 if not fast else 390,'height':568 if not fast else 844},locale='ru-RU');contexts=[tvctx,hostctx];tv=tvctx.new_page();phone=hostctx.new_page();tv.on('pageerror',lambda e:result['errors'].append('tv:'+str(e)));phone.on('pageerror',lambda e:result['errors'].append('phone:'+str(e)))
  def dialog(d):result['dialogs'].append({'at':round((time.monotonic()-begin)*1000),'message':d.message,'accepted':dialogMode['accept']});d.accept() if dialogMode['accept'] else d.dismiss()
  phone.on('dialog',dialog)
  tv.add_init_script("""(()=>{window.__voiceEvents=[];window.__lastVoice=null;let id=0;const OA=window.Audio;window.Audio=function(...args){const el=new OA(...args),n=++id;window.__lastVoice=el;const emit=(event)=>{const a=el;const d=typeof v==='undefined'?null:v;window.__voiceEvents.push({at:Date.now(),element:n,event,phase:d?.phase,round:d?.round,stage:d?.speakerStage,active:d?.activeId,cue:d?.narrator?.cue?.id,cueKey:d?.narrator?.cue?.cueKey,media:d?.narration?.mediaId,source:d?.narration?.source||null,time:a.currentTime,duration:Number.isFinite(a.duration)?a.duration:null,paused:a.paused,ended:a.ended})};const pause=el.pause.bind(el);el.pause=()=>{if(!el.paused&&!el.ended)emit('interrupted');return pause()};el.addEventListener('playing',()=>emit('playing'));el.addEventListener('ended',()=>emit('ended'));return el;};window.Audio.prototype=OA.prototype;})();""")
  def receipt(r):
   if r.url.endswith('/tts-playback') and r.request.method=='POST':result['playbackReceipts'].append({'at':round((time.monotonic()-begin)*1000),'status':r.status,'body':r.request.post_data_json})
  tv.on('response',receipt)
  tv.goto(URL+'/tv');phone.goto(URL+'/');until(tv,"()=>typeof v!=='undefined'&&v?.phase==='lobby'");until(phone,"()=>typeof v!=='undefined'&&v?.phase==='lobby'")
  def req(a=None):
   r=hostctx.request.post(URL+'/api',headers=H,data=a,timeout=5000) if a is not None else hostctx.request.get(URL+'/api',headers=H,timeout=5000);d=r.json();return d
  def st():return req()
  def pub():return tvctx.request.get(URL+'/api',headers=HT).json()
  def click(key,wait=True):
   old=st();until(phone,"(id)=>v?.phaseId===id",old['phaseId']);loc=phone.locator(f'dialog[open] [data-key="{key}"]:visible').first if phone.locator('dialog[open]').count() else phone.locator(f'[data-key="{key}"]:visible').first
   if key=='advance' and not loc.count():phone.locator('[data-key=host]').click();loc=phone.locator('[data-key=advance]:visible').first
   assert loc.count(),(key,old['phase'],old.get('speakerStage'))
   if wait:
    with phone.expect_response(lambda r:r.url.endswith('/api') and r.request.method=='POST',timeout=8000) as ev:
     loc.click(timeout=5000)
     confirm=phone.locator('[data-key=action-confirm]:visible')
     if confirm.count():confirm.click(timeout=5000)
    r=ev.value;d=r.json();result['actions'].append({'at':round((time.monotonic()-begin)*1000),'key':key,'status':r.status,'phase':old['phase'],'stage':old.get('speakerStage'),'round':old.get('round'),'responsePhase':d.get('phase'),'responseStage':d.get('speakerStage'),'error':d.get('error'),'request':r.request.post_data_json});assert r.status==200,(key,d);until(phone,"(x)=>v?.phaseId===x.phaseId&&+String(v?.stamp).split('-').at(-1)>=+String(x.stamp).split('-').at(-1)",{'phaseId':d['phaseId'],'stamp':d['stamp']},timeout=8000);return d
   loc.click(timeout=5000);return st()
  def host_next(key='advance',skip=False):
   now=st();gate=now.get('voiceGate') or {}
   if gate.get('active') and not skip:
    until(phone,"(id)=>v?.phaseId===id&&!v?.voiceGate?.active",now['phaseId'],timeout=60000)
    now=st();gate=now.get('voiceGate') or {}
   if gate.get('active'):
    old=now['phaseId'];click(key,wait=False);until(phone,"()=>!!document.querySelector('[data-key=voice-skip-confirm]')");phone.locator('[data-key=voice-skip-cancel]:visible').click();assert st()['phaseId']==old;click(key,wait=False);d=click('voice-skip-confirm');assert result['actions'][-1]['request'].get('skipNarration') is True;return d
   return click(key)
  # Actual UI setup and host controls; no private card action via API.
  phone.locator('[data-key="av:1"]').click();phone.locator('input').fill('Север длинное имя');phone.locator('[data-key=join]').click();until(phone,"()=>!!v?.mine");me=st()['mine'];ns=st()['narratorSettings'];assert ns['enabled'] and ns['voiceAvailable'],ns
  if EXPECT_LIVE:
   assert ns['voiceSource']=='hybrid',ns;deadline=time.monotonic()+90
   while not ns.get('dynamicReady') and time.monotonic()<deadline:time.sleep(.25);ns=st()['narratorSettings']
   assert ns.get('dynamicReady') and ns.get('currentVoiceSource')=='local',ns
  else:assert ns['voiceSource']=='built-in',ns
  if WINTER:
   phone.locator('[data-key=settings]').click();click('set:newYear');assert st()['config']['newYear'];phone.locator('dialog[open] [data-key=close]').click()
  if fast:click('bot-fast')
  click('bot-add:3');click('bot-add:1');until(phone,"()=>v?.roster.length===5&&v.roster.filter(p=>p.bot).every(p=>p.ready)")
  phone.locator('[data-key=stories]').click();phone.locator('[data-key="choose:'+('ny01' if WINTER else '05')+'"]').click();click('ready');click('start');host_next('rule-skip',skip=True)
  # Observe actual voice playing on catastrophe, click host advance deliberately to reproduce early cut.
  until(tv,"()=>v?.phase==='intro'&&v?.introBeat==='catastrophe'&&window.__lastVoice&&!window.__lastVoice.paused&&!window.__lastVoice.ended",timeout=15000)
  if WINTER:
   assert pub()['scenario']['id']=='ny01' and pub()['scenario']['title']=='Белая ночь';result['winterScenario']=True
  if fast:
   tv.wait_for_timeout(250);host_next('advance',skip=True);result['checks'].append('explicit in-page skip confirmation of host catastrophe, cancel preserves current stage')
  else:
   current=pub();m=current['narration']['mediaId'];until(tv,"(id)=>window.__voiceEvents.some(e=>e.media===id&&e.event==='ended')",m,timeout=50000);host_next('advance');result['checks'].append('catastrophe natural audio completion before actual host next')
  last=None;humanReveals=0;endedHuman=False;repro=False;deadline=time.monotonic()+420
  while time.monotonic()<deadline:
   s=st();p=pub();phase=s['phase'];round_=s.get('round');stage=s.get('speakerStage');who=s.get('activeId');cue=p.get('narrator',{}).get('cue') or {};narr=p.get('narration',{});sig=(s['phaseId'],narr.get('mediaId'),narr.get('state'),s.get('submitted'))
   if sig!=last:
    rec={'at':round((time.monotonic()-begin)*1000),'phase':phase,'round':round_,'stage':stage,'active':who,'human':who==me,'canReveal':s.get('me',{}).get('canReveal'),'canBeginSpeech':s.get('me',{}).get('canBeginSpeech'),'canDone':s.get('me',{}).get('canDone'),'cueKey':cue.get('cueKey'),'cueId':cue.get('id'),'mediaId':narr.get('mediaId'),'mediaState':narr.get('state'),'mediaSource':narr.get('source'),'voiceGate':s.get('voiceGate'),'deadline':s.get('deadline'),'submitted':s.get('submitted')}
    result['timeline'].append(rec);last=sig
   if phase in ('intro','round','defense','elimination'):
    host_next('advance',skip=fast and phase!='round')
   elif phase=='reveal' and who==me:
    until(phone,"(x)=>v?.phaseId===x",s['phaseId'])
    if stage=='choose':
     assert s['me']['canReveal'],s
     legal=[c for c in s['me']['cards'] if not c['revealed'] and (round_!=1 or c['categoryId']=='profession')];assert legal
     # Check actual main list and modal hand simultaneously: non-profession in own turn must be clickable.
     print(label,'OWN choose round',round_,'legal',[(c['categoryId'],c['text']) for c in legal],flush=True)
     card=next((x for x in legal if x['id'].split(':')[-1].startswith('ny-')),legal[-1]) if WINTER else legal[-1];key='reveal:'+card['id'];loc=phone.locator(f'main [data-key="{key}"]:visible');assert loc.count()==1 and loc.is_enabled();loc.evaluate('el=>el.scrollIntoView({block:"center"})');box=loc.bounding_box();active=loc.evaluate('el=>{const b=el.getBoundingClientRect();const hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return {hit:hit?.closest("button")?.dataset?.key,disabled:el.disabled,rect:b.toJSON()}}');result['checks'].append({'round':round_,'canReveal':s['me']['canReveal'],'category':card['categoryId'],'value':card['text'],'mainButton':active,'box':box})
     assert active['hit']==key and not active['disabled'],active
     if round_>=2:
      assert card['categoryId']!='profession';phone.screenshot(path=str(OUT/f'{label}-round2-characteristic.png'));tv.screenshot(path=str(OUT/f'{label}-round2-choose-tv.png'))
      # No native dialog: actual owned confirmation, explicit cancel preserves state.
      prevCount=len(result['actions']);prev=s['phaseId'];click(key,wait=False);until(phone,"()=>!!document.querySelector('.reveal-confirm')");phone.screenshot(path=str(OUT/f'{label}-round2-inpage-confirm.png'));assert phone.locator('[data-key="reveal-confirm:'+card['id']+'"]:visible').count()==1;phone.locator('[data-key=reveal-cancel]:visible').click();assert st()['phaseId']==prev and st()['speakerStage']=='choose';assert len(result['actions'])==prevCount;result['checks'].append({'round2OwnedConfirmCancel':True,'stageRemainsChoose':True})
      phone.locator('nav [data-key=hand]').click();dialog=phone.locator('dialog[open]');assert dialog.count()==1;loc=dialog.locator(f'[data-key="{key}"]:visible');assert loc.count()==1 and loc.is_enabled();loc.evaluate('el=>el.scrollIntoView({block:"center"})');phone.screenshot(path=str(OUT/f'{label}-round2-private-hand.png'));click(key,wait=False);until(phone,"()=>!!document.querySelector('.reveal-confirm')");d=click('reveal-confirm:'+card['id']);assert d['speakerStage']=='announcing' and d['lastRevealed']['card']['id']==card['id'];result['checks'].append({'round2ActualOwnedConfirmAccepted':True,'status':200,'cardId':card['id'],'nextStage':d['speakerStage']});repro=True;humanReveals+=1
     else:
      click(key,wait=False);until(phone,"()=>!!document.querySelector('.reveal-confirm')");d=click('reveal-confirm:'+card['id']);assert d['speakerStage']=='announcing';humanReveals+=1
    elif stage=='announcing':
     assert s['me']['canBeginSpeech'] and not s['me']['canReveal'];assert phone.locator('[data-key=begin-speech]:visible').count()==1
     until(tv,"(id)=>v?.phaseId===id&&window.__lastVoice&&!window.__lastVoice.paused&&!window.__lastVoice.ended",s['phaseId'],timeout=12000)
     if round_==1 or not fast:
      # Natural card completion must auto release speaking, without any second phone tap.
      m=pub()['narration']['mediaId'];until(tv,"(id)=>window.__voiceEvents.some(e=>e.media===id&&e.event==='ended')",m,timeout=30000);until(phone,"()=>v?.speakerStage==='speaking'&&v?.me?.canDone",timeout=8000);assert st()['deadline'] is None;assert phone.locator('[data-key=done]:visible').count()==1;result['checks'].append({'humanNaturalCompletionAutoSpeaking':True,'round':round_,'noPhoneTap':True,'noGameTimer':True});endedHuman=True
     else:
      phone.screenshot(path=str(OUT/f'{label}-round2-announcing.png'));tv.screenshot(path=str(OUT/f'{label}-round2-announcing-tv.png'));assert 'Пропустить' in phone.locator('[data-key=begin-speech]:visible').inner_text();tv.wait_for_timeout(250);click('begin-speech');assert result['actions'][-1]['request'].get('skipNarration') is True;assert st()['speakerStage']=='speaking';result['checks'].append({'actorExplicitSkip':True})
    elif stage=='speaking':
     assert s['me']['canDone'] and not s['me']['canReveal'];click('done')
     if round_>=2 and repro:break
   elif phase=='discussion':
    if s['me']['canReady'] and not next(x for x in s['players'] if x['id']==me)['ready']:click('ready')
    elif s.get('submitted')==s.get('eligible') and s.get('deadline') is None and not (s.get('voiceGate') or {}).get('active'):host_next('advance')
   elif phase in ('vote','runoff'):
    if s['me']['canVote']:
     target=next(x for x in s['candidates'] if x!=me);click('vote:'+target)
   elif phase=='final':break
   phone.wait_for_timeout(100)
  result['voiceEvents']=tv.evaluate('()=>window.__voiceEvents');result['humanReveals']=humanReveals;result['naturalCompleteHuman']=endedHuman;result['characteristicSucceeded']=repro
  # Actual cut events grouped independently of current state: Audio ID playing before interruption.
  by={};cuts=[]
  for e in result['voiceEvents']:
   if e['event']=='playing':by[e['element']]=e
   if e['event']=='interrupted' and e['element'] in by:
    old=by[e['element']];cuts.append({'originalCue':old['cueKey'],'originalActive':old['active'],'human':old['active']==me,'oldStage':old['stage'],'elapsedAudio':e['time'],'duration':e['duration'],'cutAtNewStage':e['stage'],'cutAtNewActive':e['active'],'fraction':e['time']/e['duration'] if e['duration'] else None})
  result['cuts']=cuts;botCardCues={e['cueId'] for e in result['timeline'] if e['cueKey']=='bunker.reveal.card-open' and not e['human'] and e['cueId']};played={e['cue'] for e in result['voiceEvents'] if e['event']=='playing'};finished={e['cue'] for e in result['voiceEvents'] if e['event']=='ended'};result['botCardVoice']={'observed':len(botCardCues),'played':len(botCardCues&played),'ended':len(botCardCues&finished),'cut':sum(x['originalCue']=='bunker.reveal.card-open' and not x['human'] for x in cuts)};assert botCardCues and botCardCues<=played and botCardCues<=finished,result['botCardVoice'];assert not any(x['originalCue']=='bunker.reveal.card-open' and not x['human'] for x in cuts),cuts;assert not result['dialogs'],result['dialogs'];
  if EXPECT_LIVE:
   actual=[e for e in result['voiceEvents'] if e['event']=='playing' and e['cueKey']=='bunker.reveal.card-open'];assert actual and all(e['source']=='local' for e in actual),actual;result['liveCardVoicePlayed']=len(actual)
  result['success']=repro and endedHuman and not result['errors'];assert result['success'],result['checks'];print('PASS',label,'characteristic',repro,'voice events',len(result['voiceEvents']),'cuts',cuts,flush=True)
 except Exception as e:
  result['failure']=repr(e);traceback.print_exc();print('FAIL',label,repr(e),flush=True)
  try:result['voiceEvents']=tv.evaluate('()=>window.__voiceEvents');phone.screenshot(path=str(OUT/f'{label}-failure-phone.png'));tv.screenshot(path=str(OUT/f'{label}-failure-tv.png'))
  except Exception:pass
 finally:
  for c in contexts:c.close()
  try:
   proc.stdin.write(b'close\n');proc.stdin.flush();proc.wait(timeout=15)
  except (OSError,subprocess.TimeoutExpired):
   proc.terminate();proc.wait(timeout=5)
  (OUT/f'{label}-report.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
 return result
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=CHROME,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--autoplay-policy=no-user-gesture-required']);results=[run(br,x=='fast') for x in (sys.argv[1:] or ['normal','fast'])];br.close()
sys.exit(0 if all(r['success'] for r in results) else 1)
