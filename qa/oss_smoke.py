#!/usr/bin/env python3
"""Independent integrated OSS smoke. Start Node + shared Party Hub first.

python qa/oss_smoke.py --base http://127.0.0.1:8765 --hub http://<LAN_IP>:8787
Set --chromium for a system Chromium executable. --game repeatable.
Real mouse/touch browser contexts and actual import/export downloads; no state writes
from the harness except normal UI operations. This is a launch/first-action smoke,
not a substitute for each adapter's complete gameplay/finale tests.
"""
import argparse, json, re, time
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

GAME = {
    'quizboard': ('[data-id="phones"]', '.sv-qr-code', '.sv-qr-img svg', '[data-id="start"]'),
    'doodle': ('[data-id="mode-classic"]', '.join-code', '.join-qr svg', '[data-id="start"]'),
    'baloney': ('[data-id="play"]', '.bn-code', '.bn-qr svg', '[data-id="start"]'),
    'whoami': ('[data-id="mode-classic"]', '.qr-code', '.qr-img svg', '[data-id="start"]'),
    'timeline': ('[data-id="party"]', '.pt-code', '.pt-qr svg', '[data-id="main"]'),
}
NAMES = ['Игрок01', 'Игрок02', 'Игрок03', 'Игрок04', 'Игрок05']

def until(fn, timeout=15):
    end = time.monotonic() + timeout
    last = None
    while time.monotonic() < end:
        try:
            last = fn()
            if last:
                return last
        except Exception as e:
            last = str(e)
        time.sleep(.10)
    raise AssertionError('condition timed out: '+repr(last))

def alive(page, selector):
    return page.locator(selector).count() and page.locator(selector).first.is_visible()

def visible(page, selector):
    return page.locator(selector).filter(visible=True)

def request_guard(ctx, allowed, errors, name):
    def handle(route):
        u=urlparse(route.request.url)
        if u.scheme in ('data','blob','about') or (u.scheme in ('http','https') and u.netloc in allowed):
            route.continue_()
        else:
            errors.append({'where':name, 'external_request':u.scheme+'://'+u.netloc})
            route.abort()
    ctx.route('**/*',handle)

def watch(p,errors,name):
    p.on('pageerror',lambda e: errors.append({'where':name,'pageerror':str(e)}))
    p.on('console',lambda m: errors.append({'where':name,'console':m.text[:240]}) if m.type=='error' else None)

def get_download(p,sel):
    with p.expect_download(timeout=10000) as dl:
        p.locator(sel).click()
    return json.loads(Path(dl.value.path()).read_text(encoding='utf-8'))

def import_pack(p,obj):
    data=obj if isinstance(obj,bytes) else json.dumps(obj,ensure_ascii=False).encode()
    p.locator('#import').set_input_files({'name':'test.json','mimeType':'application/json','buffer':data})

def editor(ctx,tv,args,game,result):
    tv.locator(f'.game[data-game="{game}"] .edit').click()
    tv.locator('[data-a="export"]').wait_for()
    tv.on('dialog',lambda d:d.accept())
    baseline=get_download(tv,'[data-a="export"]')
    assert baseline.get('schema')=='rubox-oss-pack' and baseline.get('version')==1 and baseline.get('game')==game
    assert isinstance(baseline.get('items'),list) and len(baseline['items'])>0
    before=baseline['items']
    import_pack(tv,b'{ malformed JSON')
    until(lambda:'Импорт отклонен' in tv.locator('[role=status]').inner_text())
    assert get_download(tv,'[data-a="export"]')['items']==before
    cross={**baseline,'game':'wrong-game'}
    import_pack(tv,cross)
    until(lambda:'Импорт отклонен' in tv.locator('[role=status]').inner_text())
    assert get_download(tv,'[data-a="export"]')['items']==before
    invalid={**baseline,'items':None}
    import_pack(tv,invalid)
    until(lambda:'Импорт отклонен' in tv.locator('[role=status]').inner_text())
    assert get_download(tv,'[data-a="export"]')['items']==before
    accepted={**baseline,'title':'QA — '+game}
    import_pack(tv,accepted)
    until(lambda:'Сохранено' in tv.locator('[role=status]').inner_text())
    exported=get_download(tv,'[data-a="export"]')
    assert exported['title']==accepted['title'] and exported['items']==before
    tv.locator('[data-edit]').first.click()
    tv.locator('form button[type=submit]').click()
    until(lambda:'Запись применена' in tv.locator('[role=status]').inner_text())
    tv.locator('[data-a="save"]').click()
    until(lambda:'Сохранено' in tv.locator('[role=status]').inner_text())
    tv.reload()
    tv.locator('[data-a="export"]').wait_for()
    after=get_download(tv,'[data-a="export"]')
    assert after['items']==before and after['title']==accepted['title']
    result['editor']={'items':len(before),'malformed_rejected':True,'cross_game_rejected':True,'null_items_rejected':True,'roundtrip':True,'form_edit_save_reload':True}
    tv.screenshot(path=str(args.out/game/'editor.png'))

def launcher(tv,args):
    tv.goto(args.base.rstrip('/')+'/oss-games/')
    until(lambda:tv.locator('.game[data-game]').count()==5)
    if args.hub:
        tv.locator('#hub').select_option(args.hub.rstrip('/'))
    hub=tv.locator('#hub').input_value().rstrip('/')
    assert urlparse(hub).scheme=='http' or urlparse(hub).scheme=='https',hub
    return hub

def qr_match(tv,qr,hub,code):
    # Compare visible SVG path, not merely existence, against the independently
    # expected local URL. This is not a camera decode; label it accordingly.
    for loc in tv.locator(qr).all():
        if not loc.is_visible(): continue
        r=loc.bounding_box()
        if not r or min(r['width'],r['height']) < 100: continue
        actual=loc.evaluate("e=>e.querySelector('path')?.getAttribute('d')||''")
        for lang in ('&l=ru',''):
            expected=hub+'/?r='+code+lang
            if tv.evaluate("""([d,url])=>[2,4,0,1,3].some(m=>Party.qr(url,300,{margin:m}).querySelector('path').getAttribute('d')===d)""",[actual,expected]):
                return expected
    raise AssertionError('visible QR path differs from selected local hub/room URL')

def room_count(tv,hub,code):
    res=tv.request.get(hub+'/api/rooms/'+code,timeout=5000)
    assert res.ok,res.status
    return res.json()['players']

def creds(p,code):
    c=p.evaluate("(code)=>JSON.parse(localStorage.getItem('party:room:'+code)||'null')",code)
    assert c and c.get('id') and c.get('name')
    return c['id']

def mobile_layout(p):
    return p.evaluate("""()=>{const v=document.querySelector('#view');return {viewport:innerWidth, document:document.documentElement.scrollWidth, view:v?.scrollWidth||0, client:v?.clientWidth||0}}""")

def tv_layout(tv):
    return tv.evaluate("""()=>{const s=document.querySelector('.tv-stage');if(!s)return null;const r=s.getBoundingClientRect();return {w:innerWidth,h:innerHeight,x:r.x,y:r.y,right:r.right,bottom:r.bottom}}""")

def phase(tv,expr):
    return tv.evaluate(expr)

def first_action(game,tv,phones,result):
    if game=='quizboard':
        until(lambda:phase(tv,'()=>!!SVOYA.G()&&SVOYA.G().phase==="board"'))
        picker=until(lambda:next((p for p in phones if alive(p,'#view .opts .btn')),None))
        cell=phase(tv,"""()=>{let G=SVOYA.G(),R=G.rounds[G.round];for(let row of R.rows){let c=row.cells.find(x=>!x.done&&!x.kind);if(c)return [row.title,String(c.price),c.a]}}""")
        assert cell
        picker.locator('#view .opts .btn').get_by_text(cell[0],exact=True).first.click() if picker.locator('#view .opts .btn').get_by_text(cell[0],exact=True).count() else picker.locator('#view .opts .btn').filter(has_text=cell[0]).first.click()
        until(lambda:'цен' in picker.locator('#view').inner_text().lower())
        picker.locator('#view .opts .btn').filter(has_text=re.compile('^'+re.escape(cell[1])+'$')).first.click()
        until(lambda:phase(tv,'()=>!!SVOYA.G().cur'))
        assert cell[2] not in tv.locator('.tv-stage').inner_text()
        assert all(cell[2] not in p.locator('#view').inner_text() for p in phones),'private answer visible to player'
        result['first_action']='phone selected ordinary question; answer hidden'
    elif game=='doodle':
        artist=until(lambda:next((p for p in phones if alive(p,'#view .opts .btn')),None))
        artist.locator('#view .opts .btn').first.click()
        until(lambda:alive(artist,'#view canvas'))
        word=phase(tv,'()=>RisoApp.state().turn.word.split("|")[0]')
        assert word and word not in tv.locator('.tv-stage').inner_text()
        others=[p for p in phones if p is not artist]
        assert all(word not in p.locator('#view').inner_text() for p in others)
        can=artist.locator('#view canvas').first.bounding_box()
        artist.mouse.move(can['x']+can['width']*.25,can['y']+can['height']*.25)
        artist.mouse.down(); artist.mouse.move(can['x']+can['width']*.75,can['y']+can['height']*.75,steps=10); artist.mouse.up()
        until(lambda:tv.locator('.sheet--big path').count()>=1)
        for p in others:
            p.locator('#view input.input').fill(word); p.locator('#view input.input').press('Enter')
        until(lambda:phase(tv,'()=>RisoApp.state().turn.phase==="reveal"'))
        tv.wait_for_timeout(350)
        short=tv.evaluate('''()=>[...document.querySelectorAll('.feed-line')].filter(e=>e.getBoundingClientRect().height>0&&e.getBoundingClientRect().height+2<parseFloat(getComputedStyle(e).lineHeight)).map(e=>({text:e.innerText,height:e.getBoundingClientRect().height,line:getComputedStyle(e).lineHeight}))''')
        assert not short,('Doodle feed text vertically clipped',short)
        result['first_action']='live touch/pointer stroke, private word, four guesses, reveal'
    elif game=='baloney':
        until(lambda:phase(tv,'()=>Brek.party.state().phase==="pick"') or phase(tv,'()=>Brek.party.state().phase==="write"'))
        if phase(tv,'()=>Brek.party.state().phase==="pick"'):
            chooser=until(lambda:next((p for p in phones if alive(p,'#view .opts .btn')),None))
            chooser.locator('#view .opts .btn:not([disabled])').first.click()
        until(lambda:phase(tv,'()=>Brek.party.state().phase==="write"'))
        for i,p in enumerate(phones):
            f=p.locator('#view form input.input'); f.fill('Выдумка номер '+str(i+1)); p.locator('#view form .btn.primary').click()
        until(lambda:phase(tv,'()=>Brek.party.state().phase==="vote"'))
        result['first_action']='five distinct submitted lies, voting opened'
    elif game=='whoami':
        until(lambda:phase(tv,'()=>!!WhoApp.state()'))
        if alive(tv,'[data-id="deal-go"]'):tv.locator('[data-id="deal-go"]').click()
        until(lambda:phase(tv,'()=>WhoApp.state().phase==="play"'),timeout=35)
        cards=phase(tv,'()=>Object.values(WhoApp.state().P).map(p=>[p.name,p.card.t])')
        assert len(cards)==5 and all(c[1] for c in cards)
        for p,(name,word) in zip(phones,cards):
            assert word not in tv.locator('.tv-stage').inner_text(),('Whoami card exposed on TV',word)
        until(lambda:all(p.locator('#view').inner_text().strip() for p in phones))
        result['first_action']='all five secret cards dealt; names hidden on TV during play'
    elif game=='timeline':
        until(lambda:all(p.locator('.row .lbl').count()>=4 for p in phones))
        assert not tv.evaluate("()=>[...document.querySelectorAll('.pt-card-year')].some(e=>e.textContent.trim())")
        for p in phones:
            assert p.locator('.row .lbl').count()>=4
            p.locator('#view > .btn.primary').click()
        until(lambda:phase(tv,'()=>Timeline.party().phase==="reveal"'))
        until(lambda:tv.evaluate("()=>[...document.querySelectorAll('.pt-card-year')].length>=4&&[...document.querySelectorAll('.pt-card-year')].every(e=>e.textContent.trim())"),timeout=10)
        tv.wait_for_timeout(350)
        result['first_action']='five independent orders submitted, years hidden until reveal'

def run(browser,args,game):
    result={'game':game,'pass':False}
    (args.out/game).mkdir(parents=True,exist_ok=True)
    errors=[];contexts=[]
    try:
        # base/hub are both local services. Guard actual renderer against external HTTP.
        allowed={urlparse(args.base).netloc,urlparse(args.hub).netloc} if args.hub else {urlparse(args.base).netloc}
        ctx=browser.new_context(viewport={'width':1920,'height':1080},device_scale_factor=1,accept_downloads=True)
        contexts.append(ctx)
        tv=ctx.new_page(); watch(tv,errors,'tv')
        request_guard(ctx,allowed,errors,'tv')
        hub=launcher(tv,args);allowed.add(urlparse(hub).netloc)
        editor(ctx,tv,args,game,result)
        hub=launcher(tv,args)
    except Exception as e:
        result['failure']=str(e);result['errors']=errors
        try: tv.screenshot(path=str(args.out/game/'failed.png'))
        except Exception: pass
        for c in contexts:c.close()
        return result
    try:
        tv.locator(f'.game[data-game="{game}"] .play').click()
        tv.locator('.tv-stage').wait_for()
        result['home_layout']=tv_layout(tv)
        tv.screenshot(path=str(args.out/game/'home.png'))
        mode,code_sel,qr_sel,start=GAME[game]
        tv.locator(mode).click()
        def find_code():
            for e in tv.locator(code_sel).all():
                if e.is_visible() and re.fullmatch(r'[A-Z0-9]{4}',e.inner_text().strip()):
                    return e.inner_text().strip()
        code=until(find_code)
        url=until(lambda:qr_match(tv,qr_sel,hub,code))
        assert url.startswith(hub+'/?r='+code)
        result['qr_expected_url_match']=True
        phones=[];ids=[]
        for i,name in enumerate(NAMES):
            c=browser.new_context(viewport={'width':320 if i%2==0 else 360,'height':700},device_scale_factor=1,is_mobile=True,has_touch=True)
            contexts.append(c);request_guard(c,allowed,errors,'phone'+str(i+1))
            p=c.new_page();phones.append(p);watch(p,errors,'phone'+str(i+1))
            p.goto(url);p.locator('#name').fill(name);p.locator('#go').click()
            until(lambda:p.locator('#game').is_visible());ids.append(creds(p,code))
        assert len(set(ids))==5 and room_count(tv,hub,code)==5,(ids,room_count(tv,hub,code))
        until(lambda:all(name in tv.locator('.tv-stage').inner_text() for name in NAMES))
        result['players']=5
        tv.screenshot(path=str(args.out/game/'lobby.png'))
        phones[0].screenshot(path=str(args.out/game/'phone-lobby.png'))
        tv.locator(start).click()
        first_action(game,tv,phones,result)
        phones[0].reload();until(lambda:phones[0].locator('#game').is_visible())
        assert creds(phones[0],code)==ids[0] and room_count(tv,hub,code)==5
        result['rejoin_same_id']=True
        result['phone_layouts']=[mobile_layout(p) for p in phones]
        assert all(x['document']<=x['viewport']+1 for x in result['phone_layouts']),result['phone_layouts']
        result['game_layout']=tv_layout(tv)
        t=result['game_layout'];assert t and t['x']>=-1 and t['y']>=-1 and t['right']<=t['w']+1 and t['bottom']<=t['h']+1,t
        tv.screenshot(path=str(args.out/game/'game.png'))
        phones[0].screenshot(path=str(args.out/game/'phone-game.png'))
        result['errors']=errors
        # Some engines may log expected pack 404 when --no-packs is used.
        # Report all console messages; pageerrors and attempted external requests block.
        assert not any('pageerror' in e or 'external_request' in e for e in errors),errors
        result['pass']=True
    except Exception as e:
        result['failure']=str(e);result['errors']=errors
        try: tv.screenshot(path=str(args.out/game/'failed.png'))
        except Exception:pass
    finally:
        for c in contexts:c.close()
    return result

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:8765')
    parser.add_argument('--hub',required=True,help='Exact local hub URL selected in launcher; use LAN IP for QR tests')
    parser.add_argument('--out',type=Path,default=Path('qa-evidence'))
    parser.add_argument('--chromium')
    parser.add_argument('--game',action='append',choices=GAME,help='Repeat to run selected games')
    args=parser.parse_args();args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium or None,args=['--no-sandbox'])
        results=[]
        for game in args.game or list(GAME):
            r=run(browser,args,game);results.append(r)
            print(json.dumps(r,ensure_ascii=False),flush=True)
        browser.close()
    (args.out/'report.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
    return 0 if all(x['pass'] for x in results) else 1

if __name__=='__main__':raise SystemExit(main())
