"""One live host, four players and a replacement phone on a paused ballot."""
import os, subprocess, time
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = Path(os.environ.get("OUT", "qa/phone-return"))
out.mkdir(parents=True, exist_ok=True)
cmd = """
import {startServer} from './bunker-party/runtime.mjs';
const s=await startServer({port:0,ip:'127.0.0.1',root:process.cwd()+'/bunker-party/public'});
console.log('READY '+s.port);
process.stdin.once('data',async()=>{await s.close();process.exit(0)});
"""
server = subprocess.Popen(['node', '--input-type=module', '-e', cmd], cwd=root,
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
try:
    line = next(s for s in server.stdout if s.startswith('READY '))
    url = 'http://127.0.0.1:' + line.split()[1]
    headers = {'Origin':url, 'X-Screen':'mobile'}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'), args=['--no-sandbox','--disable-gpu'])
        clients = [browser.new_context(viewport={'width':320 if i==0 else 390,'height':568 if i==0 else 844},
                                       is_mobile=True,has_touch=True,locale='ru-RU') for i in range(6)]
        def state(i):
            return clients[i].request.get(url+'/api', headers=headers).json()
        def act(i,kind,**kw):
            r=clients[i].request.post(url+'/api',headers=headers,data={'type':kind,'phaseId':state(i)['phaseId'],**kw})
            assert r.ok,(kind,r.status,r.text())
            return r.json()
        def tap(page,key):
            page.locator(f'[data-key="{key}"]:visible').first.tap(timeout=6500)
        def snap(page,name):
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),name
            page.screenshot(path=str(out/(name+'.png')))
        errors=[]
        host=clients[0].new_page()
        fresh=clients[5].new_page()
        for page in [host,fresh]:
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('dialog',lambda d:(errors.append(d.message),d.dismiss()))
        for i in range(5):
            act(i,'join',value='Участник '+str(i+1),avatar=i+1)
        act(0,'narration',value=False)
        act(0,'settings',value={'rulesGuide':False,'storyMode':False,'anonymousVote':True})
        for i in range(5):
            act(i,'ready',value=True)
        host.goto(url)
        host.locator('.approved-ready-seal').wait_for(timeout=7000)
        # A short name must not shrink the starburst and move the seal onto the face.
        for w,h in [(390,844),(360,800),(320,568)]:
            host.set_viewport_size({'width':w,'height':h})
            host.evaluate('()=>document.fonts.ready')
            host.wait_for_function('''()=>{const box=s=>document.querySelector(s).getBoundingClientRect();
                const face=box('.approved-lobby-hero .approved-phone-avatar');
                const seal=box('.approved-ready-seal');
                return face.width>0 && seal.width>0 && seal.left>=face.right && seal.right<=innerWidth
                  && box('[data-key=start]').bottom<=box('.approved-phone-footer').top}''',timeout=4000)
            snap(host,f'lobby-ready-{w}')
            # Exercise the entire rotated ink border, including the side next to the portrait.
            bounds=host.evaluate('''()=>{
                const seal=document.querySelector('.approved-ready-seal');
                const box=s=>document.querySelector(s).getBoundingClientRect();
                seal.style.setProperty('font-size',(parseFloat(getComputedStyle(seal).fontSize)*2)+'px','important');
                const stamp=seal.getBoundingClientRect(),face=box('.approved-lobby-hero .approved-phone-avatar');
                const panel=box('.phone-lobby-actions');
                seal.style.removeProperty('font-size');
                return [face.left-panel.left,stamp.left-face.right,panel.right-stamp.right];
            }''')
            assert min(bounds)>=0,(w,'200% stamp clearance',bounds)
        saved_face=host.locator('.approved-lobby-hero .approved-phone-avatar').element_handle()
        saved_start=host.locator('[data-key=start]').element_handle()
        host.locator('.phone-roster summary').tap()
        for value in [False,True]:
            act(4,'ready',value=value)
            host.wait_for_function('(ready)=>document.querySelector("[data-key=start]").disabled===!ready',arg=value,timeout=5000)
            assert saved_face.evaluate("el=>el.isConnected") and saved_start.evaluate("el=>el.isConnected")
            assert host.locator('.phone-roster details[open]').count()==1
            assert host.locator('.phone-readiness .phone-progress').get_attribute('aria-valuenow')==('5' if value else '4')
            assert host.locator('.phone-lobby-actions .phone-hint').is_visible()!=value
            assert ('Готов' if value else 'Ждёт') in host.locator('.phone-roster-status').last.text_content()
        print('Readiness changes preserve the portrait, start button and expanded roster.')
        view=act(0,'start',scenarioId='05')
        discussion_checked=False
        for _ in range(100):
            if view['phase']=='vote': break
            if view['phase']=='discussion' and not discussion_checked:
                for i in range(1,5): state(i)
                host.wait_for_function("()=>v?.phase==='discussion'&&v.submitted===0")
                host.locator('[data-phone-summary-fold] summary').tap()
                row=host.locator('.phone-summary-entry').nth(3)
                row.wait_for()
                saved_row=row.element_handle()
                for ready in [True,False]:
                    act(3,'ready',value=ready)
                    host.wait_for_function('(n)=>v.submitted===n',arg=int(ready),timeout=5000)
                    assert saved_row.evaluate("el=>el.isConnected&&el.closest('details').open")
                    assert ('Готов' if ready else 'Обсуждает') in row.locator('.phone-roster-status').text_content()
                    assert host.locator('.approved-ready-tick').count()==int(ready)
                    assert host.locator('.phone-discuss-actions .phone-progress').get_attribute('aria-valuenow')==str(int(ready))
                discussion_checked=True
            view=act(0,'advance',confirm=True)
        assert discussion_checked and view['phase']=='vote'
        for i in range(1,5): state(i)
        host.wait_for_function("()=>v?.phase==='vote'&&v.submitted===0")
        button=host.locator('.phone-vote button[data-key^="vote:"]').last
        button.scroll_into_view_if_needed()
        button.focus()
        saved_choice=button.element_handle()
        who=state(1)['mine']
        choice=next(x for x in view['candidates'] if x!=who)
        act(1,'vote',targetId=choice)
        host.wait_for_function("()=>v.submitted===1")
        assert saved_choice.evaluate("el=>el.isConnected&&el===document.activeElement")
        assert '1 / 5' in host.locator('.phone-status > small').text_content()
        assert host.evaluate("()=>v.players.every(p=>!('ballotTargetId' in p))")
        button.tap()
        host.locator('dialog[open] [data-key=action-confirm]').wait_for()
        act(0,'pause')
        before=state(1)
        # No more requests from the lost device until the hand is returned.
        host.wait_for_function("()=>v?.phase==='vote'&&v.paused")
        assert host.evaluate("()=>!modal.open&&!pendingAction&&!me.canVote")
        assert not saved_choice.evaluate("el=>el.isConnected")
        print('Live discussion and ballot retain cards and focused choice. Pause invalidates the open confirmation.')
        fresh.goto(url)
        tap(fresh,'return-code')
        ticket=fresh.locator('.return-ticket')
        code=ticket.inner_text(timeout=6000).strip()
        assert len(code)==6 and code.isdigit() and not state(5).get('me')
        assert not state(0).get('pairing') and not state(2).get('pairing')
        snap(fresh,'new-phone-390')
        tap(host,'host')
        tap(host,'return-menu')
        pick=host.locator(f'[data-key="pair:{who}"]')
        end=time.monotonic()+20
        while not pick.count() and time.monotonic()<end:
            for i in [2,3,4]: state(i)
            host.wait_for_timeout(400)
        tap(host,'pair:'+who)
        host.locator('#pair-digits').fill(code)
        snap(host,'host-pair-320')
        tap(host,'pair-check:'+who)
        tap(host,'action-confirm')
        fresh.wait_for_function('(id)=>v?.mine===id',arg=who,timeout=9000)
        resumed=state(5)
        assert resumed['paused'] and resumed['phaseId']==before['phaseId']
        assert resumed['me']['cards']==before['me']['cards'] and resumed['me']['voteTargetId']==choice
        assert resumed['submitted']==1 and len(resumed['roster'])==5
        assert state(1)['mine'] is None and not state(1).get('me')
        assert ticket.count()==0
        snap(fresh,'resumed-390')
        act(0,'resume')
        fresh.wait_for_function("()=>v?.phase==='vote'&&!v.paused")
        receipt=fresh.locator('.phone-ballot-receipt').element_handle()
        act(2,'vote',targetId=who)
        fresh.wait_for_function("()=>v.submitted===2")
        assert receipt.evaluate('el=>el.isConnected')
        assert fresh.locator('.phone-vote .phone-progress').get_attribute('aria-valuenow')=='2'
        assert fresh.locator('.phone-vote .phone-count').text_content()=='Голоса 2 из 5'
        assert fresh.evaluate('(id)=>me.voteTargetId===id&&!me.canVote',choice)
        # The returned seat now leaves the bunker but keeps the same device.
        for i in [0,3,4]: view=act(i,'vote',targetId=who)
        assert view['result']['eliminatedId']==who
        fresh.wait_for_function("()=>v.phase==='elimination'&&!me.alive")
        for _ in range(20):
            view=act(0,'advance',confirm=True)
            if view.get('speakerStage')=='speaking': break
        assert view.get('speakerStage')=='speaking'
        speaker=next(i for i in [0,2,3,4] if state(i)['mine']==view['activeId'])
        tv=browser.new_page(viewport={'width':1280,'height':720})
        tv.on('pageerror',lambda e:errors.append(str(e)))
        tv.goto(url+'/tv')
        tv.wait_for_function("()=>typeof v!=='undefined'&&v?.speakerStage==='speaking'")
        assert tv.evaluate("()=>!document.querySelector('[data-live-flip]')"),'replayed an old card on reconnect'
        fresh.wait_for_function("()=>v.speakerStage==='speaking'&&!!me.radio")
        reaction=fresh.locator('[data-key="react:🔥"]')
        pad=reaction.element_handle()
        face=fresh.locator('.phone-revealed-card').element_handle()
        reaction.tap()
        fresh.wait_for_function("()=>document.querySelector('.emotes.is-cooling')!==null")
        assert pad.evaluate("el=>el.isConnected&&el.getAttribute('aria-disabled')==='true'")
        fresh.evaluate("""()=>{
          const box=document.querySelector('#emoji'),first=box.firstElementChild,button=document.querySelector('.emotes button');
          const y=button.getBoundingClientRect().top;
          if(!first)throw Error('missing live reaction');
          clock();clock();
          if(first!==box.firstElementChild||y!==button.getBoundingClientRect().top)throw Error('reaction reset on clock tick')
        }""")
        fresh.wait_for_function("()=>!document.querySelector('.emotes.is-cooling')")
        assert pad.evaluate("el=>el.isConnected&&!el.hasAttribute('aria-disabled')")
        tap(fresh,'radio-menu')
        fresh.wait_for_function("()=>!document.querySelector('#toast').textContent")
        fresh.wait_for_timeout(350)
        snap(fresh,'radio-choices-390')
        prompt=fresh.locator('[data-key="ask:1"]').text_content()
        tap(fresh,'ask:1')
        tv.wait_for_function("()=>v.floor?.support===2")
        assert prompt in tv.locator('.approved-air-question').text_content()
        fresh.wait_for_function("()=>me.radio.chosen===1")
        assert pad.evaluate('el=>el.isConnected') and face.evaluate('el=>el.isConnected')
        assert prompt in fresh.locator('.air-sent').text_content()
        if speaker==0:
            tap(host,'take-question:1')
        else:
            act(speaker,'take-question',value=1)
        tv.wait_for_function("()=>v.floor?.locked")
        fresh.wait_for_function("()=>v.floor?.locked&&me.radio.chosen===1")
        tv.wait_for_timeout(500)
        tv.screenshot(path=str(out/'radio-live-tv.png'))
        assert tv.evaluate('()=>!v.me&&!v.camp&&!v.floor.votes')
        for _ in range(30):
            view=act(0,'advance',confirm=True)
            if view['phase']=='discussion':break
        assert view['phase']=='discussion' and view['hasVote']
        fresh.wait_for_function("()=>v.phase==='discussion'")
        forecast_button=fresh.locator('.camp-pick').element_handle()
        tap(fresh,'forecast-menu')
        target=state(3)['mine']
        fresh.wait_for_timeout(350)
        snap(fresh,'forecast-choices-390')
        tap(fresh,'forecast:'+target)
        fresh.wait_for_function('(p)=>me.camp.pick===p',arg=target)
        assert forecast_button.evaluate("el=>el.isConnected")
        assert 'Сохранено' in fresh.locator('.camp-pick').text_content()
        assert not state(0).get('camp') and not state(0)['me'].get('camp')
        tv.wait_for_function("()=>v.phase==='discussion'")
        assert tv.evaluate('()=>!v.camp&&!v.floor&&!v.picks&&!v.me')
        act(0,'advance',confirm=True)
        fresh.wait_for_function("()=>v.phase==='vote'&&me.camp.pick")
        assert 'Прогноз принят' in fresh.locator('.camp-outcome').text_content()
        snap(fresh,'forecast-pending-390')
        assert not tv.locator('.camp-outcome').count()
        act(0,'vote',targetId=target)
        act(0,'advance',confirm=True)
        fresh.wait_for_function("()=>v.phase==='elimination'&&me.camp.hits===1")
        assert '+1' in fresh.locator('.camp-outcome').text_content()
        assert '1 бюллетень' in fresh.locator('.phone-elimination').text_content()
        assert not fresh.locator('#toast').text_content()
        fresh.wait_for_timeout(650)
        snap(fresh,'correct-forecast-390')
        print('Live surface player asks, speaker locks the question on TV and one private forecast scores.')
        assert not errors,errors
        print('Five players, two touch screen sizes, confirmed return, unchanged hand and secret vote.')
        browser.close()
finally:
    server.communicate(input='\n',timeout=10)
