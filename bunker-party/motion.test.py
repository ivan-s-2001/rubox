import os,subprocess,time,json,traceback,sys,ipaddress,base64
from urllib.parse import urlparse
from urllib.request import urlopen
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=os.environ.get('ROOT',str(Path(__file__).resolve().parents[1]))
OUT=Path(os.environ.get('OUT','qa/screens')).resolve()
OUT.mkdir(parents=True,exist_ok=True)
LIVE=os.environ.get('RUBOX_LIVE_BASE')
REAL_LAN=os.environ.get('RUBOX_REAL_LAN')=='1'
TV_URL=os.environ.get('RUBOX_TV_BASE','http://127.0.0.1:8787').rstrip('/')
CHROME=os.environ.get('QA_CHROME') or None
CAPTURE_MODE=os.environ.get('QA_CAPTURE','1')
CAPTURE=CAPTURE_MODE!='0'
RENDER_ALL=os.environ.get('QA_RENDER_ALL')=='1'
PANEL_SELECTORS = '.tv .summary,.tv .passport strong,.tv.final .story > small,.tv .goal-result,.tv .goal-card,.tv .goal-outcome,.phone .row,.phone .focus,.tv .broadcast-player,.tv .broadcast-open,.tv .broadcast-card,.tv .broadcast-goal,.phone .phone-card-copy,.phone .phone-summary-entry,.phone .phone-person-name,.phone .phone-turn-person,.phone .phone-goal-result,.phone .phone-panel'
def nonloopback(url):
    try:
        ip=ipaddress.ip_address(urlparse(url).hostname or '')
        return isinstance(ip,ipaddress.IPv4Address) and not ip.is_loopback and not ip.is_unspecified and not ip.is_link_local
    except ValueError:
        return False
def until(page, expression, arg=None, timeout=5000):
    end=time.monotonic()+timeout/1000
    while time.monotonic()<end:
        if page.evaluate(expression,arg): return
        time.sleep(.10)
    raise RuntimeError('UI-state wait exceeded: '+expression)
def run(n, pw):
    proc=None
    if not LIVE:
        proc=subprocess.Popen(['node','bunker-party/server.mjs'],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
        deadline=time.monotonic()+15
        while True:
            if proc.poll() is not None: raise RuntimeError(proc.stdout.read())
            try:
                with urlopen(TV_URL+'/tv',timeout=.5) as ready:
                    if ready.status==200: break
            except OSError:
                pass
            if time.monotonic()>=deadline:
                proc.terminate();proc.wait(timeout=5)
                raise RuntimeError('Local game server did not start within 15 seconds')
            time.sleep(.15)
    b=pw.chromium.launch(executable_path=CHROME,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-extensions','--disable-background-networking'])
    errors=[]; geometry=[]; screenshots=[]; events=[]; actors=[]; pgs={}; visits=set(); failures=[]; qr_decoded=None; success=False
    def context(w,h):
        return b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,locale='ru-RU')
    tvctx=context(1280,720)
    tv=tvctx.new_page()
    observe="""(()=>{window.__motions=[];const a=Element.prototype.animate;Element.prototype.animate=function(keyframes,options){const res=a.call(this,keyframes,options);try{const phase=typeof v==='undefined'?null:v?.phase, beat=typeof v==='undefined'?null:v?.introBeat, stage=typeof v==='undefined'?null:v?.speakerStage;window.__motions.push({phase,beat,stage,at:performance.now(),wall:Date.now()/1000,target:this.className?.toString()||this.id||this.tagName,frames:keyframes,options});}catch(_){}return res;};})();"""
    tv.add_init_script(observe)
    reduced_ctx=b.new_context(viewport={'width':1280,'height':720},reduced_motion='reduce',locale='ru-RU'); reduced=reduced_ctx.new_page(); reduced.add_init_script(observe)
    reduced.on('pageerror',lambda e: errors.append('reduced:'+str(e)))
    frame_dir=OUT/'frames';frame_dir.mkdir(exist_ok=True)
    frames=[]
    cdp=tvctx.new_cdp_session(tv)
    def frame(ev):
        idx=len(frames);ts=ev['metadata'].get('timestamp',time.time()); f=frame_dir/f'{idx:06d}.jpg';f.write_bytes(base64.b64decode(ev['data']));frames.append({'time':ts,'file':str(f)})
        cdp.send('Page.screencastFrameAck',{'sessionId':ev['sessionId']})
    cdp.on('Page.screencastFrame',frame)
    tv; tv.on('pageerror',lambda e: errors.append('tv:'+str(e)))
    tv.goto(TV_URL+'/tv'); until(tv,"()=>typeof v !== 'undefined' && v?.phase==='lobby'")
    reduced.goto(TV_URL+'/tv');until(reduced,"()=>typeof v !== 'undefined' && v?.phase==='lobby'")
    cdp.send('Page.startScreencast',{'format':'jpeg','quality':70,'maxWidth':960,'maxHeight':540,'everyNthFrame':2})
    public_tv=tvctx.request.get(TV_URL+'/api',headers={'X-Screen':'tv'}).json()
    assert public_tv.get('tv') is True, 'TV must be read-only and use loopback address'
    assert not public_tv.get('roster'), 'Expected empty fresh lobby; restart installed server between tests'
    URL=LIVE.rstrip('/') if LIVE and LIVE!='auto' else TV_URL
    if REAL_LAN:
        if URL==TV_URL:
            URL=next((x for x in public_tv.get('urls',[]) if nonloopback(x)), '')
        assert nonloopback(URL) and URL in public_tv.get('urls',[]), ('Missing actual advertised non-loopback LAN URL',URL,public_tv.get('urls'))
        import cv2, numpy as np
        until(tv,"(url)=>document.querySelector('.broadcast-join aside img,.home aside img')?.complete&&typeof v!=='undefined'&&v.urls[network]===url",URL,timeout=90000)
        qr_bytes=tv.locator('.broadcast-join aside img,.home aside img').screenshot()
        qr_image=cv2.imdecode(np.frombuffer(qr_bytes,np.uint8),cv2.IMREAD_COLOR)
        qr_decoded=cv2.QRCodeDetector().detectAndDecode(qr_image)[0]
        if not qr_decoded:
            qr_decoded=cv2.QRCodeDetector().detectAndDecode(cv2.resize(qr_image,None,fx=3,fy=3,interpolation=cv2.INTER_NEAREST))[0]
        assert qr_decoded==URL, ('QR does not point to actual LAN URL',qr_decoded,URL)
        print('Actual QR decoded:',qr_decoded,flush=True)
    H={'X-Screen':'mobile','Origin':URL}
    def req(c,a=None):
        r=c.request.post(URL+'/api',headers=H,data=a,timeout=5000) if a is not None else c.request.get(URL+'/api',headers=H,timeout=5000)
        data=r.json()
        if 'error' in data: raise RuntimeError(f'{a}: {data["error"]}')
        return data
    def st(i=0): return req(actors[i])
    def act(i,t,**kwargs):
        now=st(i)
        return req(actors[i],{'type':t,'phaseId':now['phaseId'],**({'skipNarration':True} if t in ('advance','rule-next') else {}),**kwargs})
    def sync(p,data):
        until(p,"(x)=>typeof v!=='undefined'&&v?.phaseId===x.phaseId&&(v?.stamp===x.stamp||(+String(v?.stamp).split('-').at(-1)>=+String(x.stamp).split('-').at(-1)))",arg={'phaseId':data['phaseId'],'stamp':data['stamp']},timeout=5000)
        # 2 RAFs and font/images load; no fake motion
        p.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
    def capture(p,kind,id,view):
        sync(p,view)
        p.evaluate("()=>window.scrollTo(0,0)")
        # Wait for bounded entrance animations, never an infinite ambience loop.
        p.wait_for_timeout(650)
        vals=p.evaluate("""(selectors)=>{let m=document.querySelector('main'),nav=document.querySelector('nav'),mh=m?.getBoundingClientRect(),width=innerWidth,height=innerHeight;let overflow=[];for(const panel of document.querySelectorAll(selectors)){const b=panel.getBoundingClientRect();if(!b.width||!b.height)continue;const w=document.createTreeWalker(panel,NodeFilter.SHOW_TEXT);while(w.nextNode()){const node=w.currentNode;if(!node.textContent.trim())continue;const r=document.createRange();r.selectNodeContents(node);for(const q of r.getClientRects()){if(q.width&&q.height&&(q.left<b.left-4||q.right>b.right+4||q.top<b.top-4||q.bottom>b.bottom+4)){overflow.push({panel:panel.className?.toString()||panel.tagName,text:node.textContent.trim().slice(0,72),horizontal:Math.round(Math.max(b.left-q.left,q.right-b.right,0)),vertical:Math.round(Math.max(b.top-q.top,q.bottom-b.bottom,0))});break}}}}const footer=document.querySelector('.broadcast-footer')?.getBoundingClientRect(), stage=document.querySelector('.broadcast-stage')?.getBoundingClientRect();const bottomLimit=Math.min(footer?.top??Infinity,stage?.bottom??Infinity);const footerOverlap=footer?[...document.querySelectorAll('.broadcast-stage > div,.broadcast-stage article,.broadcast-stage .broadcast-goal,.broadcast-stage .broadcast-survivors > small,.broadcast-stage .broadcast-survivors > p')].map(e=>({panel:e.className,bottom:e.getBoundingClientRect().bottom})).filter(e=>e.bottom>bottomLimit+2).map(e=>({panel:e.panel,overlap:Math.round(e.bottom-bottomLimit)})):[];return {footerOverlap,width,height,scrollW:document.documentElement.scrollWidth,scrollH:document.documentElement.scrollHeight,mainH:Math.round(mh?.height||0),mainW:Math.round(mh?.width||0),zoom:getComputedStyle(m).zoom||'1',buttons:[...document.querySelectorAll('main button:not([disabled])')].length,nav:nav?.getBoundingClientRect().toJSON()||null,body:document.body.className,badImgs:[...document.images].filter(x=>x.complete&&x.naturalWidth===0).map(x=>x.src).slice(0,3),textOverflow:overflow}}""",PANEL_SELECTORS)
        vals.update({'n':n,'kind':kind,'screen':id,'phase':view['phase'],'round':view.get('round'),'introBeat':view.get('introBeat'),'stage':view.get('speakerStage')})
        geometry.append(vals)
        f=OUT/f'{n}-{kind}-{id}.png'
        if CAPTURE and (CAPTURE_MODE!='key' or kind in {'entry','lobby','catastrophe','shelter','speaking','discussion3','vote','runoff','elimination','final'}):
            p.screenshot(path=str(f),full_page=False); screenshots.append(str(f))
        tags=f'{kind}/{id}'
        if vals['scrollW']>vals['width']+1: failures.append(tags+' document horizontal overflow')
        if id.startswith('tv') and vals['scrollH']>vals['height']+2: failures.append(tags+' TV vertical overflow')
        if id.startswith('tv') and vals['buttons']: failures.append(tags+' TV is not passive')
        if vals['badImgs']: failures.append(tags+' broken image '+str(vals['badImgs']))
        if vals.get('footerOverlap'): failures.append(tags+' TV footer overlap '+str(vals['footerOverlap'][:4]))
        if vals.get('textOverflow'): failures.append(tags+' panel text overflow '+str(vals['textOverflow'][:3]))
    def shot(k,data,pi=0):
        if k in visits:return
        visits.add(k)
        capture(tv,k,'tv-hd',data)
        sync(reduced,data)
        RED=reduced.evaluate("()=>({motions:window.__motions.length,active:document.getAnimations().map(a=>a.animationName||a.effect?.target?.className?.toString())})")
        if RED['motions'] or RED['active']: failures.append(k+' reduced motion still running '+str(RED))
        if pi in pgs:
            capture(pgs[pi],k,'phone',st(pi))
    def browser_click(i,key):
        page=pgs[i]; prev=st(i); sync(page,prev)
        locator=page.locator(f'dialog[open] [data-key="{key}"]:visible').first if page.locator('dialog[open]').count() else page.locator(f'[data-key="{key}"]:visible').first
        if key=='advance' and not locator.count():
            page.locator('[data-key=host]').click()
            locator=page.locator('[data-key=advance]:visible').first
        if not locator.count(): raise RuntimeError(f'No clickable {key} {prev["phase"]}')
        locator.click(timeout=3000)
        if key.startswith('reveal:'):
            page.locator('[data-key="reveal-confirm:'+key.split(':',1)[1]+'"]:visible').click(timeout=3000)
        elif key in ('advance','rule-next','rule-skip'):
            confirm=page.locator('[data-key=voice-skip-confirm]:visible')
            if confirm.count():confirm.click(timeout=3000)
        until(page,'(x)=>typeof v!=="undefined"&&v?.stamp!==x',arg=prev['stamp'],timeout=4500)
        return st(i)
    try:
        # 5 all rendered browser phones; 16 independent browser contexts (four rendered pages and twelve HTTP-only contexts)
        opened=range(n) if n==5 or RENDER_ALL else [0,1,7,15]
        for i in range(n):
            c=context(320 if i%2==0 else 390,568 if i%2==0 else 844)
            actors.append(c)
            if i in opened:
                p=c.new_page(); pgs[i]=p;p.on('pageerror',lambda e,i=i:errors.append(f'p{i}:'+str(e)));p.on('dialog',lambda d:d.accept())
                p.goto(URL+'/');until(p,"()=>typeof v !== 'undefined' && v?.phase==='lobby'")
                # take start screen first phone FHD not needed
                if i==0: capture(p,'entry','phone',req(c))
                p.locator(f'[data-key="av:{i+1}"]').click()
                p.locator('input').fill(f'Участник {i+1:02d} ДлинныйНик'[:20])
                p.locator('[data-key=join]').click()
                until(p,"()=>typeof v !== 'undefined' && !!v?.mine")
            else:
                d=req(c); req(c,{'type':'join','phaseId':d['phaseId'],'avatar':i+1,'value':f'Участник {i+1:02d} ДлинныйНик'[:20]})
        ids=[st(i)['mine'] for i in range(n)]
        shot('lobby',st())
        # select scenario through host UI
        p=pgs[0]; sync(p,st());p.locator('[data-key=stories]').click();p.locator('[data-key="choose:05"]').click();p.wait_for_timeout(150)
        for i in range(n):act(i,'ready',value=True)
        s=browser_click(0,'start')
        firstvote=True; turns=0; votes=0; rounds=0; maxsteps=380
        for step in range(maxsteps):
            s=st(); phase=s['phase'];round_=s.get('round',0)
            events.append((phase,round_,s.get('speakerStage'),s.get('introBeat'),s.get('submitted')))
            if phase=='rules':
                shot('rules'+str(s['rulesGuide']['page']),s)
                assert s.get('scenario') is None and s.get('deadline') is None
                assert not st(1)['me']['cards']
                if n==16 and s['rulesGuide']['page']==2: browser_click(0,'rule-skip')
                else: browser_click(0,'rule-next')
            elif phase=='intro':
                shot(s['introBeat'],s)
                browser_click(0,'advance')
            elif phase=='round':
                rounds+=1
                if round_==1 or round_==5:shot('round'+str(round_),s)
                if round_==1:browser_click(0,'advance')
                else:act(0,'advance')
            elif phase=='reveal':
                i=ids.index(s['activeId']);a=st(i)
                if s['speakerStage']=='choose':
                    if 'choose' not in visits:
                        shot('choose',s,i)
                    card=next(c for c in a['me']['cards'] if not c['revealed'] and (round_!=1 or c['categoryId']=='profession'))
                    if i in pgs and turns<2: browser_click(i,'reveal:'+card['id'])
                    else:act(i,'reveal',cardId=card['id'])
                    turns+=1
                elif s['speakerStage']=='announcing':
                    assert s.get('deadline') is None and a['me'].get('canBeginSpeech')
                    if 'announcing' not in visits:shot('announcing',s,i)
                    if i in pgs and turns<3:browser_click(i,'begin-speech')
                    else:act(i,'begin-speech')
                else:
                    if 'speaking' not in visits:
                        # other player reaction using actual UI (if not open use API)
                        sync(tv,s)
                        tv.evaluate("()=>{window.__qaCard=document.querySelector('.broadcast-card');window.__qaEmoji=document.querySelector('#emoji');window.__qaMotionBefore=window.__motions.length}")
                        j=1 if i!=1 else 0
                        if j in pgs:
                            browser_click(j,'react:👏')
                        else:act(j,'react',value='👏')
                        sync(tv,st())
                        assert tv.evaluate("()=>!window.__qaCard||(window.__qaCard===document.querySelector('.broadcast-card')&&window.__qaEmoji===document.querySelector('#emoji'))"), 'TV reaction must preserve the open-card and reaction DOM nodes'
                        assert tv.evaluate("()=>window.__motions.slice(window.__qaMotionBefore).every(m=>!m.target.includes('broadcast-card')&&!m.target.includes('broadcast-stage'))"), 'A same-shot reaction must not replay the entrance animation'
                        shot('speaking',st(),j)
                    if i in pgs and turns<3:browser_click(i,'done')
                    else:act(i,'done')
            elif phase=='discussion':
                if round_ in [1,3,5]:shot('discussion'+str(round_),s)
                # Verify already revealed public cards remain visible across real client disconnection.
                if round_==1 and 'offline-test' not in visits:
                    visits.add('offline-test');sync(tv,s)
                    tv.evaluate("()=>{window.__qaOfflineTile=[...document.querySelectorAll('.broadcast-player')][4];window.__qaOfflineText=window.__qaOfflineTile?.querySelector('.broadcast-open b')?.textContent}")
                    actors[4].set_offline(True)
                    until(tv,"(id)=>typeof v!=='undefined'&&v.players.some(p=>p.id===id&&p.online===false)",ids[4],timeout=18000)
                    assert tv.evaluate("()=>window.__qaOfflineTile===document.querySelectorAll('.broadcast-player')[4]&&window.__qaOfflineText===window.__qaOfflineTile?.querySelector('.broadcast-open b')?.textContent"), 'offline player tile or its open characteristic disappeared'
                    actors[4].set_offline(False)
                    until(tv,"(id)=>v.players.some(p=>p.id===id&&p.online===true)",ids[4],timeout=12000)
                    s=st()
                # use phone list and hand modal to verify all open characteristics and target options
                if round_==1 and ('list-modal' not in visits):
                    visits.add('list-modal');p=pgs[0];sync(p,s);p.locator('nav [data-key=list]').click()
                    if CAPTURE:
                        p.screenshot(path=str(OUT/f'{n}-list-modal-phone.png'));screenshots.append(str(OUT/f'{n}-list-modal-phone.png'))
                    p.locator('[data-key=close]').click()
                for i in range(n):
                    a=st(i)
                    if a['me'].get('canReady') and i==0 and not a['players'][i]['ready']:
                        if round_==1:
                            browser_click(i,'ready')
                            browser_click(i,'ready')
                            browser_click(i,'ready')
                        else:act(i,'ready',value=True)
                    elif a['me'].get('canReady') and not a['players'][i]['ready']:act(i,'ready',value=True)
                # host advance when eligible ready, if starts automatically just continue
                q=st()
                if q['phase']=='discussion':act(0,'advance',confirm=True)
            elif phase in ('vote','runoff'):
                votes+=1
                shot(phase,s)
                if firstvote and phase=='vote':
                    # Last eligible candidate must be genuinely tappable, not behind fixed navigation.
                    p=pgs[0];sync(p,s)
                    last=p.locator('main button[data-key^="vote:"]').last
                    last.scroll_into_view_if_needed(timeout=3000);last.click(trial=True,timeout=3000)
                    if CAPTURE:
                        last_path=OUT/f'{n}-last-vote-phone.png';p.screenshot(path=str(last_path));screenshots.append(str(last_path))
                    p.evaluate("()=>window.scrollTo(0,0)")
                    p.locator('[data-key=host]').click();browser_click(0,'pause')
                    paused=st();shot('vote-paused',paused)
                    p.reload();until(p,"(phase)=>typeof v!=='undefined'&&v?.phaseId===phase&&v?.paused===true",paused['phaseId'],timeout=8000);sync(p,st())
                    assert p.locator('[data-key=host]').count()==1
                    p.locator('[data-key=host]').click();browser_click(0,'resume')
                    s=st()
                    cands=s['candidates'];aa=ids[0];bb=ids[1];cc=ids[2]
                    eligible=[i for i in range(n) if st(i)['me'].get('canVote')]
                    # two contender tie, 5th votes third, 16 splits evenly
                    targets={0:bb,1:aa}
                    for i in eligible:
                        if i in targets:continue
                        if n%2 and i==eligible[-1]:targets[i]=cc
                        else:targets[i]=aa if sum(x==aa for x in targets.values())<=sum(x==bb for x in targets.values()) else bb
                    for i in eligible:
                        target=targets[i]
                        if i==0: browser_click(i,'vote:'+target)
                        else:act(i,'vote',targetId=target)
                    assert st()['phase']=='defense',(n,st()['phase'],st().get('result'))
                    firstvote=False
                else:
                    # vote for host first runoff, then first candidate other than self; actual last choice via browser on first runoff
                    cand=s['candidates'][0]
                    if phase=='runoff' and ids[0] in s['candidates']:cand=ids[0]
                    eligible=[i for i in range(n) if st(i)['me'].get('canVote')]
                    for i in eligible:
                        current=st(i)
                        if current['phase'] not in ('vote','runoff'):break
                        t=cand if cand!=ids[i] else next(x for x in current['candidates'] if x!=ids[i])
                        if phase=='runoff' and i==0:browser_click(i,'vote:'+t)
                        else:act(i,'vote',targetId=t)
            elif phase=='defense':
                shot('defense',s)
                browser_click(0,'advance')
            elif phase=='elimination':
                if 'elimination' not in visits:
                    shot('elimination',s)
                    assert s['result']['eliminatedId']==ids[0],(s['result'],ids)
                    # host remains available immediately after own removal
                    assert st()['leader']==ids[0] and not st()['me']['alive']
                    sync(pgs[0],st());assert pgs[0].locator('[data-key=host]').count()==1
                act(0,'advance')
            elif phase=='threat':
                shot('threat',s)
                # focus preservation with advice edit on host when other player submits
                p=pgs[0];sync(p,s);p.locator('textarea').fill('Сохранить воду и проверить вентиляцию.')
                p.locator('textarea').focus(); act(1,'advice',value='Сохранить запасы')
                sync(p,st());assert p.locator('textarea').input_value()=='Сохранить воду и проверить вентиляцию.'
                assert p.evaluate("document.activeElement.tagName")=='TEXTAREA'
                browser_click(0,'advice')
                for i in range(2,n):
                    if st(i)['me'].get('canAdvise'):act(i,'advice',value='Проверить фильтры и воду')
            elif phase=='final':
                shot('final',s)
                assert len(s['survivors'])==n//2
                assert len(s['results'])==n-n//2
                assert len(s['highlights'])==n
                success=not errors and not failures
                print(f'{"PASS" if success else "FAIL"} n={n}: turns={turns} votes={votes} rounds={rounds} final={len(s["survivors"])} errors={errors} geometry={failures[:10]}',flush=True)
                break
            else:raise RuntimeError('Unknown phase '+phase)
        else: raise RuntimeError('No final reached')
    except Exception as e:
        success=False
        failures.append(repr(e))
        print(f'FAIL n={n}',repr(e),flush=True)
        traceback.print_exc()
        try:
            print('LAST',st()['phase'],st().get('round'),st().get('speakerStage'),flush=True)
            for i,p in list(pgs.items())[:2]:
                p.screenshot(path=str(OUT/f'{n}-failure-{i}.png'))
            tv.screenshot(path=str(OUT/f'{n}-failure-tv.png'))
        except: pass
    finally:
        cdp.send('Page.stopScreencast')
        (OUT/'motion.json').write_text(json.dumps({'frames':frames,'normal':tv.evaluate('()=>window.__motions'), 'reduced':reduced.evaluate('()=>window.__motions'),'duration':frames[-1]['time']-frames[0]['time'] if len(frames)>1 else 0},ensure_ascii=False,indent=2),encoding='utf-8')
        (OUT/f'{n}-report.json').write_text(json.dumps({'success':success,'realLan':REAL_LAN,'phoneBase':URL,'qrDecoded':qr_decoded,'playerCount':n,'renderedPhonePages':len(pgs),'geometry':geometry,'events':events,'errors':errors,'failures':failures,'screenshots':screenshots},ensure_ascii=False,indent=2),encoding='utf-8')
        b.close()
        if proc:
            proc.terminate();proc.wait(timeout=5)
    return success
with sync_playwright() as pw:
    sizes=list(map(int,sys.argv[1:])) or [5,16]
    if LIVE and len(sizes)!=1:
        raise SystemExit('External live server requires one player count and a fresh lobby')
    passed=[run(n,pw) for n in sizes]
    raise SystemExit(0 if all(passed) else 1)
