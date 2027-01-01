"""Chromium smoke: actual engine snapshots feed the real phone and TV entry points.
Does not simulate the network transport; separate transport and bot tests cover that.
"""
import json,os,pathlib,subprocess,threading,time
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent
PARTIES=json.loads(subprocess.check_output(['node','rebrand-fixtures.mjs'],cwd=ROOT,text=True))
BALLOTS=json.loads(subprocess.check_output(['node','scene-ballot-fixtures.mjs'],cwd=ROOT,text=True))
CONTRIBUTION=json.loads(subprocess.check_output(['node','asset-perf-fixtures.mjs','--contribution'],cwd=ROOT,text=True))
class H(SimpleHTTPRequestHandler):
 def __init__(self,*x,**k):super().__init__(*x,directory=str(ROOT/'public'),**k)
 def do_GET(self):
  path=self.path.split('?')[0]
  if path in ('/','/tv'): self.path='/index.html'
  elif path in ('/new/style.css','/new/phone.css'): self.path=path[4:]
  try:super().do_GET()
  except (BrokenPipeError,ConnectionResetError):pass
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start();URL=f'http://127.0.0.1:{srv.server_port}'
REPORT=pathlib.Path(os.environ.get('QA_REPORT','/tmp/shlyuz-approved-browser.json'));SHOTS=pathlib.Path(os.environ.get('QA_SHOTS','/tmp/shlyuz-approved-browser-shots'));SHOTS.mkdir(parents=True,exist_ok=True)
TVSELECTOR=os.environ.get('QA_TV_ROOT','.approved-stage,#approved-stage,.approved-tv-stage,#approved-tv-stage,[data-approved-stage]')
checks=[]; errors=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
  for role,w,h in [('tv',1280,720),('tv',1920,1080),('phone',320,568),('phone',390,844)]:
   page=browser.new_page(viewport={'width':w,'height':h},reduced_motion='reduce')
   page.add_init_script("(()=>{const orig=window.setInterval;window.setInterval=function(f,ms,...a){return ms===550?0:orig.call(this,f,ms,...a)}})()")
   state={}
   def feed(s):
    now=int(time.time()*1000);state.clear();state.update(s);state.update(urls=[URL],clock=now,serverNow=now,audioSettings={'muted':True,'master':95,'music':80,'ambience':0,'sfx':100,'voice':100})
    if state.get('deadline'):state['deadline']=now+20000
   page.route('**/api*',lambda route:route.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False)) if route.request.method=='GET' else route.fulfill(status=403))
   page.on('pageerror',lambda e:errors.append(str(e)));feed(PARTIES[0]['states'][0][role]);page.goto(URL+('/tv' if role=='tv' else '/'))
   page.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp");page.evaluate('()=>document.fonts.ready')
   for party in PARTIES:
    for st in party['states']:
     for actual in [role]+(['phoneHost'] if role=='phone' and st['phoneId']!=st['hostId'] else []):
      feed(st[actual]);page.evaluate('d=>{v=d;render(false)}',state)
      selector=TVSELECTOR if role=='tv' else 'main'
      page.locator(selector).first.wait_for(state='visible',timeout=3000)
      m=page.evaluate('''([selector,sentinel])=>{const el=document.querySelector(selector);const r=el.getBoundingClientRect();return {w:innerWidth,h:innerHeight,x:r.x,y:r.y,boxW:r.width,boxH:r.height,scrollW:document.documentElement.scrollWidth,scrollH:document.documentElement.scrollHeight,private:el.textContent.includes(sentinel),timer:document.querySelector('#timer')?.innerText||'',buttons:[...el.querySelectorAll('button:not(:disabled)')].filter(e=>e.getClientRects().length).length}}''',[selector,party['sentinel']]);key=[party['n'],party['winter'],party['audience'],st['tag'],actual,w,h]
      assert m['scrollW']<=w+2,(key,'horizontal overflow',m)
      if role=='tv':
       assert not m['private'],(key,'private marker leaked');assert m['boxW']>0 and m['boxH']>0,(key,'empty stage',m)
       assert m['scrollH']<=h+2,(key,'TV overflows',m)
       if st['tag']=='reveal-choose-1':
        page.evaluate("()=>{window.roomRetentionProbe=document.querySelector('.approved-room-backdrop');}")
        assert page.evaluate("()=>!!window.roomRetentionProbe"),key
       if st['tag'] in ('reveal-announce-1','reveal-speak-1'):
        assert page.evaluate("()=>window.roomRetentionProbe===document.querySelector('.approved-room-backdrop')"),(key,'same-room backdrop replaced')
       if st['tag']=='reveal-speak-1':
        assert page.evaluate("""()=>{const stage=document.querySelector('.approved-stage'),body=document.body;const observer=new MutationObserver(()=>{});observer.observe(body,{attributes:true});observer.observe(stage,{attributes:true});render(false);const count=observer.takeRecords().length;observer.disconnect();return count===0}"""),(key,'identical public view invalidated body/stage')

        # Regression: the final soft sign must stay on the same line.
        assert page.evaluate("""()=>{
          const prior=v;
          try {
            const card={...v.lastRevealed.card,text:'Непереносимость никеля',revealed:true};
            v={...v,lastRevealed:{playerId:v.activeId,card}};render(false);
            const word=[...document.querySelectorAll('.approved-stage .text span')].find(x=>x.textContent===card.text);
            if(!word)return false;
            const r=document.createRange();r.setStart(word.firstChild,0);r.setEnd(word.firstChild,card.text.indexOf(' '));
            return r.getClientRects().length===1;
          }finally{v=prior;render(false)}
        }"""),(key,'card word split despite available space')

      checks.append({'key':key,'metrics':m})
      if party['audience']=='family' and not party['winter'] and w in (1280,390) and actual==role and st['tag'] in ('lobby-ready','intro-catastrophe','intro-shelter','round-1','reveal-choose-1','reveal-announce-1','discussion-1','vote-3','final'):
       page.screenshot(path=str(SHOTS/f'{role}-{party["n"]}-{st["tag"]}.jpg'),type='jpeg',quality=84,full_page=role=='phone')
    print(role,w,party['n'],party['winter'],party['audience'],len(checks),flush=True)
   page.close()
  # Continuity under real (non-reduced) motion: entering a new illustrated
  # beat within the same room must keep its light, set and narrator cue alive.
  for party in [p for p in PARTIES if p['audience']=='family']:
   page=browser.new_page(viewport={'width':1280,'height':720},reduced_motion='no-preference')
   page.on('pageerror',lambda e:errors.append(str(e)))
   page.add_init_script("(()=>{const orig=window.setInterval;window.setInterval=function(f,ms,...a){return [150,550].includes(ms)?0:orig.call(this,f,ms,...a)}})()")
   states={st['tag']:st['tv'] for st in party['states']}
   feed(states['round-1'])
   page.route('**/api*',lambda route:route.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False)) if route.request.method=='GET' else route.fulfill(status=403))
   page.goto(URL+'/tv?motion=full')
   page.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp")
   # The city must still fill the frame at the start of the descent. A fast
   # second tap must discard the outgoing layer before the next scene.
   assert page.evaluate("""states=>{
     v=states[0];render(false);
     const city=document.querySelector('.approved-shot');
     v=states[1];render(false);
     const next=document.querySelector('.approved-shot');
     if(!city.matches('.approved-departure[aria-hidden=true]')||!city.inert||!city.isConnected||
       getComputedStyle(city).animationName!=='moveout'||getComputedStyle(next).animationName!=='slideup')return false;
     v=states[2];render(false);
     return !city.isConnected&&!document.querySelector('.approved-departure')&&document.querySelectorAll('.approved-shot').length===1
   }""",[states[k] for k in ('intro-catastrophe','intro-shelter','intro-briefing')]),'black frame or stale city'
   feed(states['reveal-choose-1']);page.evaluate('d=>{v=d;render(false)}',state)
   page.evaluate("""()=>{
     window.continuityRoom=document.querySelector('.approved-room-backdrop');window.continuityShot=document.querySelector('.approved-shot');
     window.hero=document.querySelector('.approved-turn .sl-actor');
     window.queueHeads=[...document.querySelectorAll('.approved-queue-seat .sl-mini')];
     window.hinge=document.querySelector('.approved-card-hinge');
     if(!hero||!hinge||queueHeads.length!==v.order.length||document.querySelector('.approved-card-front'))throw Error('Incorrect closed turn');
   }""")
   for tag in ['reveal-announce-1','reveal-speak-1']:
    feed(states[tag]);page.evaluate('d=>{v=d;render(false)}',state)
    assert page.evaluate("""()=>{const shot=document.querySelector('.approved-shot');return continuityRoom===document.querySelector('.approved-room-backdrop')&&continuityShot===shot&&!shot.style.animation&&getComputedStyle(shot).opacity==='1'}"""),(party['n'],tag,'continuous set faded or replaced')
    assert page.evaluate("""()=>hero.isConnected&&hinge.isConnected&&queueHeads.every(n=>n.isConnected)&&
      hero.dataset.mood===(v.speakerStage==='speaking'?'speaking':'surprised')"""),(party['n'],tag,'turn restarted')
    if tag=='reveal-announce-1':
     assert page.evaluate("""()=>{
       window.flip=hinge.getAnimations().find(a=>a.animationName==='flip');
       window.faceArt=hinge.querySelector('[data-art=card-face]');
       if(!flip||!faceArt)return false;
       flip.pause();flip.currentTime=340;return true
     }"""),'missing live flip'
    else:
     assert page.evaluate("""()=>faceArt.isConnected&&hinge.getAnimations().includes(flip)&&flip.currentTime===340"""),'speech interrupted flip'
     page.evaluate("()=>flip.finish()")
   assert page.evaluate("""()=>{
    const markup='<div class="approved-shot">'+approvedShotMarkup+'</div>';
    const same=approvedTemplate(continuityShot,markup).content;
    const changed=approvedTemplate(continuityShot,markup.replace('wall-blue','wall-changed')).content;
    return !!same.querySelector('[data-retained-room="blue"]:empty')&&!same.querySelector('.approved-room-backdrop')&&
      !!changed.querySelector('[data-art="wall-changed"]')&&!document.querySelector('[data-retained-room]');
   }"""),(party['n'],'background fast path must compare artwork before parsing')
   assert page.evaluate("""([round,choose,speech])=>{
     // Replay the other route from the round, without rewinding an opened
     // card to its back during the very same browser paint.
     v=round;render(false);v=choose;render(false);
     const heads=[...document.querySelectorAll('.approved-queue-seat .sl-mini')];
     v=speech;render(false);
     const turn=document.querySelector('.approved-turn'),hinge=turn.querySelector('.approved-card-hinge');
     const flips=hinge.getAnimations().filter(a=>a.animationName==='flip');
     if(flips.length!==1)throw Error('Expected one silent flip, got '+flips.length);
     const live=floor=>{const prev=v;v={...v,revision:v.revision+1,floor};render(true,prev)};
     const first={id:0,text:'Где искать воду?',support:1,locked:false};
     live(first);
     const ticket=document.querySelector('.approved-air-question');
     if(!ticket||!ticket.textContent.includes(first.text))throw Error('Missing first prompt');
     live({...first,support:3});
     if(!ticket.isConnected||!ticket.textContent.includes('×3'))throw Error('Missing live support');
     live({id:1,text:'Кто поможет?',support:4,locked:false});
     if(ticket.isConnected)throw Error('Old question still on air');
     live({...v.floor,locked:true});
     if(!document.querySelector('.approved-air-question.is-locked')?.textContent.includes('Кто поможет?'))throw Error('Missing locked question');
     if(!turn.isConnected||!hinge.getAnimations().includes(flips[0]))throw Error('Question interrupted turn');
     // Updating one group must not cancel an independent animation,
     // replay its neighbour or accumulate a new pulse on each clock tick.
     const now=Date.now()+offset;
     const react=reactions=>{const prev=v;v={...v,revision:v.revision+1,reactions};render(true,prev)};
     const firstTwo=[{playerId:'a',at:now-200,emoji:'🔥'},{playerId:'b',at:now-100,emoji:'👏'}];
     react(firstTwo);
     const fire=document.querySelector('[data-reaction="🔥"]'),clap=document.querySelector('[data-reaction="👏"]');
     const oldPulse=fire.getAnimations()[0],otherPulse=clap.getAnimations()[0];
     if(!oldPulse||!otherPulse)throw Error('Missing first reaction');
     const independent=fire.animate([{opacity:1},{opacity:.95}],1000);
     react([...firstTwo,{playerId:'c',at:now,emoji:'🔥'}]);clock();
     if(!fire.isConnected||!clap.isConnected||fire.dataset.count!=='2'||fire.style.order!=='0'||
        fire.getAnimations().length!==2||!fire.getAnimations().includes(independent)||
        fire.getAnimations().includes(oldPulse)||!clap.getAnimations().includes(otherPulse))throw Error('Reaction group restarted');
     independent.cancel();react([]);
     if(document.querySelector('#emoji [data-reaction]'))throw Error('Expired reactions on screen');
     const next=v.order.find(id=>id!==v.activeId);
     v={...choose,phaseId:v.phaseId+'-next',activeId:next};render(false);
     return !turn.isConnected&&heads.length===v.order.length&&heads.every(n=>n.isConnected)&&
       !document.querySelector('.approved-card-front,.approved-air-question')&&
       document.querySelectorAll('.approved-queue-seat.is-current').length===1;
   }""",[states['round-1'],states['reveal-choose-1'],states['reveal-speak-1']]),'next speaker or stale question'
   checks.append({'key':['live-turn',party['n']],'metrics':{'stableActor':True,'stableQueue':True,'uninterruptedFlip':True,'changingQuestion':True,'independentReactions':True}})
   print('Static room elements skipped on repeated reveal:',page.evaluate("()=>continuityRoom.querySelectorAll('*').length+1"),flush=True)
   # Exercise two public renderings of one valid cue with the real actor art.
   assert page.evaluate("""()=>{const render=window.ShlyuzApproved.render,stage=document.querySelector('.approved-stage'),data={...v,phase:'discussion',speakerStage:null},cue={id:'continuity-qa',phaseId:v.phaseId,text:'Проверяем непрерывность реплики.',speaking:true};
    const markup=ctx=>'<div class="approved-shot">'+render(data,{players:ps,narratorEnabled:true,narrator:ctx})+'</div>';
    approvedSwapShot(stage,markup(cue));const room=stage.querySelector('.approved-room-backdrop'),lane=stage.querySelector('.approved-narrator-lane'),bubble=lane.querySelector('.approved-narrator-bubble');
    const retained=approvedSwapShot(stage,markup({...cue,speaking:false}));
    return retained&&room===stage.querySelector('.approved-room-backdrop')&&lane===stage.querySelector('.approved-narrator-lane')&&bubble===lane.querySelector('.approved-narrator-bubble')&&!lane.classList.contains('is-speaking') }"""),(party['n'],'same radio cue restarted')
   checks.append({'key':['continuous-motion',party['n']],'metrics':{'sameRoom':True,'sameNarratorCue':True}})
   ballots=next(b for b in BALLOTS if b['n']==party['n'] and not b['anonymousVote'] and b['campVotes'])
   bs={st['tag']:st['tv'] for st in ballots['states']}
   feed(bs['vote-empty']);page.evaluate('d=>{v=d;render(false)}',state)
   freeze=page.add_style_tag(content='.approved-slip.in-flight {animation-play-state:paused!important}')
   feed(bs['vote-one']);page.evaluate('d=>{v=d;render(false)}',state)
   assert page.evaluate("""()=>{window.firstSlip=document.querySelector('.approved-slip');window.firstVector=firstSlip?.style.getPropertyValue('--from-x');return !!firstSlip?.classList.contains('in-flight')}"""),party['n']
   feed(bs['vote-partial']);page.evaluate('d=>{v=d;render(false)}',state)
   assert page.evaluate("""()=>firstSlip.isConnected&&firstSlip.classList.contains('in-flight')&&firstSlip.style.getPropertyValue('--from-x')===firstVector&&document.querySelectorAll('.approved-slip').length===v.submitted"""),(party['n'],'new vote reset old flight')
   freeze.evaluate('e=>e.remove()')
   page.wait_for_function("()=>document.querySelectorAll('.approved-slip.in-flight').length===0",timeout=5000)
   assert page.evaluate("()=>firstSlip.isConnected&&document.querySelectorAll('.approved-slip').length===v.submitted"),party['n']
   checks.append({'key':['continuous-ballot',party['n']],'metrics':{'stableLaunch':True,'settled':True}})
   if party['n']==16:
    # The genuine deterministic engine route offers an opened inventory
    # card, then enters the vote. The map and alternatives stay on-screen.
    feed(CONTRIBUTION['story-prepare']);page.evaluate('d=>{v=d;render(false)}',state)
    assert page.evaluate("""()=>{window.storyPlan=document.querySelector('[data-story-field]');window.storyOptions=[...document.querySelectorAll('[data-story-option]')];return !!storyPlan&&storyOptions.length>1&&v.phase==='story-prepare'}""")
    feed(CONTRIBUTION['story-prepared-vote']);page.evaluate('d=>{v=d;render(false)}',state)
    assert page.evaluate("""()=>{const options=[...document.querySelectorAll('[data-story-option]')];return v.phase==='story-vote'&&storyPlan===document.querySelector('[data-story-field]')&&options.length===storyOptions.length&&options.every((e,i)=>e===storyOptions[i])&&document.querySelectorAll('[data-story-voter]').length===16}"""),'map/options recreated on entering a live story ballot'
    checks.append({'key':['continuous-story',party['n']],'metrics':{'stablePlan':True,'stableOptions':True}})
   # Close the vote while the goals are on air, then loop the credits. A
   # repeated snapshot must never restart the plan or replay the steel doors.
   feed(states['final'])
   assert page.evaluate("""d=>{v=d;render(false);
    return !v.plans.closed&&!!document.querySelector('.approved-transition[data-kind="seal"] [data-art="shutter-l"]');
   }""",state),(party['n'],'missing initial seal')
   feed(states['final-plans-partial'])
   assert page.evaluate("""d=>{v=d;approvedFinalBeat='goals';render(true);
    return !v.plans.closed&&document.querySelector('.approved-shot').textContent.includes('Личные цели');
   }""",state),(party['n'],'partial ballot disclosed before close')
   feed(states['final-plans-closed'])
   assert page.evaluate("""d=>{v=d;render(true);
    const shot=document.querySelector('.approved-shot'),timer=approvedFinalTimer;
    if(approvedFinalBeat!=='plan'||!shot.textContent.includes('Лучший план')||!timer)return false;
    render(true);
    if(!shot.isConnected||timer!==approvedFinalTimer)return false;
    approvedFinalBeat='';render(true);
    return !document.querySelector('.approved-transition [data-art="shutter-l"],[data-retained-room]')&&
      !!document.querySelector('.approved-shot .approved-room-backdrop');
   }""",state),(party['n'],'final plan or duplicate seal')
   checks.append({'key':['final-plan',party['n']],'metrics':{'immediateResult':True,'singleSeal':True}})
   page.close()
  # Inspect every native drawing at once, with animation frozen at its
  # resting pose. Use the same shipped script and styles as the controller.
  proof=browser.new_page(viewport={'width':1500,'height':900},reduced_motion='reduce')
  proof.add_style_tag(path=str(ROOT/'public/approved-prototype.css'))
  proof.add_script_tag(path=str(ROOT/'public/approved-prototype.js'))
  proof.add_style_tag(content="""
   body {margin:0;background:#201e2e}
   #sheet{display:grid;grid-template-columns:repeat(10,1fr);padding:20px;gap:4px}
   #sheet>div{background:#383547;display:grid;place-items:center;position:relative;min-height:145px}
   #sheet>div:nth-child(3n){background:#423b4b}
   #sheet b{position:absolute;bottom:4px;left:8px;font:700 13px monospace;color:#ffe9b8}
  """)
  count=proof.evaluate("""()=>{
    const api=window.ShlyuzApproved;
    document.body.innerHTML='<main id="sheet">'+api.props.map((key,i)=>'<div>'+api.icon(key,125)+'<b>'+String(i+1).padStart(3,'0')+'</b></div>').join('')+'</main>';
    return [...document.querySelectorAll('.approved-icon')].filter(e=>{
      const r=e.querySelector('.pic')?.getBoundingClientRect();
      return r&&r.width>90&&r.height>90&&!e.querySelector('[data-art-fallback],img,svg');
    }).length
  }""")
  assert count==proof.evaluate('()=>window.ShlyuzApproved.props.length') and count>=150,count
  proof.screenshot(path=str(SHOTS/'props.png'),full_page=True)
  proof.emulate_media(reduced_motion='no-preference')
  actors=proof.evaluate("""()=>{
    const sheet=document.querySelector('#sheet');
    sheet.style.gridTemplateColumns='repeat(4,1fr)';
    sheet.innerHTML=Array.from({length:16},(_,i)=>'<div>'+window.ShlyuzApproved.portrait(i+1,206,'speaking')+'<b>'+String(i+1).padStart(2,'0')+'</b></div>').join('');
    return Array.from(document.querySelectorAll('.sl-actor'),e=>e.getAnimations({subtree:true}).map(a=>a.animationName))
  }""")
  assert len(actors)==16 and all('headbob' in a and 'blink' in a and 'gaze' in a and ('sl-talking' in a or 'sl-filter' in a) for a in actors),actors
  proof.screenshot(path=str(SHOTS/'cast.png'),full_page=True)
  proof.close()
  browser.close()
finally:
 srv.shutdown();REPORT.write_text(json.dumps({'checks':checks,'pageErrors':errors},ensure_ascii=False,indent=2))
assert not errors,errors[:10]
print('Passed',len(checks),'fixture browser renders')
