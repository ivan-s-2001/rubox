"""Live host-only TV flow, editor, score, and viewport regression."""
import os,json,pathlib,tempfile,subprocess,atexit,time,urllib.request,socket
from playwright.sync_api import sync_playwright,expect
URL=os.environ.get("RUBOX_TEST_URL","http://127.0.0.1:8877")
OUT=pathlib.Path(os.environ.get("RUBOX_CLASSIC_QA","test-artifacts/classic"));OUT.mkdir(exist_ok=True,parents=True)
if not os.environ.get("RUBOX_TEST_URL"):
    tmp=tempfile.TemporaryDirectory();atexit.register(tmp.cleanup)
    sock=socket.socket();sock.bind(("127.0.0.1",0));port=sock.getsockname()[1];sock.close();URL=f"http://127.0.0.1:{port}"
    host=subprocess.Popen(["node","-e", "require('./src/server.cjs').createServer({file:process.argv[1],port:Number(process.argv[2])}).start()",str(pathlib.Path(tmp.name)/"session.json"),str(port)],cwd=pathlib.Path(__file__).resolve().parents[1]);atexit.register(host.terminate)
    for i in range(50):
        try: urllib.request.urlopen(URL+"/classic.html",timeout=1).close();break
        except OSError: time.sleep(.1)
    else: raise RuntimeError("RuBox server did not start")
EXE=os.environ.get("CHROME_EXECUTABLE") or None
SIZES=[(1920,1080),(1920,1200),(1280,720),(800,600)]
KINDS=["board","word","popular","closest","quiz"]
errors=[]
checks=[]
def wait_images(p):
    for _ in range(50):
        if p.evaluate("() => Array.from(document.querySelectorAll('.host-portrait img')).every(i=>i.complete&&i.naturalWidth===360&&i.naturalHeight===360)"):break
        p.wait_for_timeout(40)
    else:raise AssertionError("host sprites did not decode")
    plate=p.evaluate(r"""() => {const e=document.querySelector('.game-shell,.intro-shell');return e?getComputedStyle(e).getPropertyValue('--painted-stage').match(/url\(['"]?(.*?)['"]?\)/)?.[1]:null}""")
    if p.locator(".game-shell,.intro-shell").count():assert plate,"illustrated stage missing"
    if plate:
        dims=p.evaluate("""async path=>{const i=new Image();i.src=path;await i.decode();return [i.naturalWidth,i.naturalHeight]}""",plate)
        assert dims==[1600,900],(plate,dims)
    if plate:
        kit=p.evaluate(r"""() => {const e=document.querySelector('.game-shell,.intro-shell');return ['--scene-art','--plaque-art'].map(k=>getComputedStyle(e).getPropertyValue(k).match(/url\(['"]?(.*?)['"]?\)/)?.[1])}""")
        assert all(kit),kit
        dims=p.evaluate("""async paths=>Promise.all(paths.map(async path=>{const i=new Image();i.src=path;await i.decode();return [i.naturalWidth,i.naturalHeight]}))""",kit)
        assert dims==[[1600,900],[320,88]],(kit,dims)
    for _ in range(50):
        if p.evaluate("""() => [...document.querySelectorAll('svg.game-icon use')].filter(e=>e.closest('svg').getBoundingClientRect().width>0).every(e=>e.getBBox().width>0)"""):break
        p.wait_for_timeout(40)
    else:raise AssertionError("Native game icon sprite did not decode")
def click(p,act,first=False):
    l=p.locator(f'[data-action="{act}"]')
    (l.first if first else l).click()
def geometry(p,phase):
    issues=p.evaluate("""() => {
      const bad=[]; const w=innerWidth,h=innerHeight;
      const shell=document.querySelector('.game-shell');
      if(!shell) return bad;
      const b=shell.getBoundingClientRect();
      if(b.width>w+1||b.height>h+1)bad.push('shell');
      for(const q of ['.game-header','.stage-layout','.screen-host','.stage','.scores','.host-toolbar']){
        const el=document.querySelector(q); if(!el)continue;const r=el.getBoundingClientRect();
        if(r.left<-.5||r.top<-.5||r.right>w+1||r.bottom>h+1)bad.push(q+' '+[r.left,r.top,r.right,r.bottom].map(Math.round));
        if(el.scrollWidth>el.clientWidth+3)bad.push(q+' horizontal overflow');
      }
      const st=document.querySelector('.stage'),sr=st.getBoundingClientRect();
      const host=document.querySelector('.screen-host'),hr=host.getBoundingClientRect();
      if(Math.min(hr.bottom,sr.bottom)-Math.max(hr.top,sr.top)>1&&Math.min(hr.right,sr.right)-Math.max(hr.left,sr.left)>1)bad.push('host overlaps stage');
      const caption=host.querySelector('.host-caption'),cr=caption.getBoundingClientRect();
      if(cr.top<hr.top-1||cr.bottom>hr.bottom+1||cr.left<hr.left-1||cr.right>hr.right+1||caption.scrollHeight>caption.clientHeight+3||caption.scrollWidth>caption.clientWidth+3)bad.push('host caption overflow');
      const actor=document.querySelector('.scene-actor'),portrait=host.querySelector('.host-portrait')||actor?.querySelector('.host-portrait');if(!portrait)bad.push('missing presenter');else{const pr=portrait.getBoundingClientRect(),ar=actor?.getBoundingClientRect()||hr;if(pr.top<ar.top-1||pr.bottom>ar.bottom+1||pr.left<ar.left-1||pr.right>ar.right+1)bad.push('host portrait overflow');if(actor){if(Math.min(ar.bottom,sr.bottom)-Math.max(ar.top,sr.top)>1&&Math.min(ar.right,sr.right)-Math.max(ar.left,sr.left)>1)bad.push('actor overlaps stage');for(const q of actor.querySelectorAll('.question-text')){const qr=q.getBoundingClientRect();if(qr.top<ar.top-1||qr.bottom>ar.bottom+1||qr.left<ar.left-1||qr.right>ar.right+1)bad.push('announcement question overflow')}}}
      for(const el of st.querySelectorAll('.question-text,.answer-card,.question-board,.word-tiles,.alphabet,.popular-board,.popular-bank,.number-result,.numeric-axis,.numeric-status,.guesses-grid,.quiz-options,.rank-table,.winner-title')){
         const r=el.getBoundingClientRect();
         if(r.top<sr.top-1||r.bottom>sr.bottom+1||r.left<sr.left-1||r.right>sr.right+1)bad.push(el.className+' outside stage '+[r.top,r.bottom,sr.top,sr.bottom].map(Math.round));
         if(el.scrollWidth>el.clientWidth+3)bad.push(el.className+' horizontal overflow');
      }
      const ax=st.querySelector('.numeric-axis');if(ax){const r=ax.getBoundingClientRect();for(const child of ax.children){const c=child.getBoundingClientRect();if(c.top<r.top-1||c.bottom>r.bottom+1)bad.push('numeric axis child outside instrument')}}
      const visible=[...document.querySelectorAll('.board-category h2,.letter-tile,.quiz-option,.popular-row,.score-card')];
      for(const el of visible) if(el.scrollHeight>el.clientHeight+4||el.scrollWidth>el.clientWidth+3)bad.push(el.className+' text overflow');
      return bad;
    }""")
    assert not issues,(phase,p.viewport_size,issues)
    wait_images(p)
    checks.append((phase,p.viewport_size))
def score(p,i):return p.locator('.score-card strong').nth(i).inner_text().replace('\u00a0','').replace('\u202f','').replace(' ','')
def shot(p,name):p.wait_for_timeout(850);p.screenshot(path=str(OUT/(name+'.png')))
def intro_geometry(p,k,step):
    issues=p.evaluate("""() => {
      const bad=[];const a=document.querySelector('.intro-stage'),r=a.getBoundingClientRect(),hr=document.querySelector('.intro-set').getBoundingClientRect(),sr=document.querySelector('.intro-story').getBoundingClientRect();
      if(Math.min(hr.right,sr.right)-Math.max(hr.left,sr.left)>1&&Math.min(hr.bottom,sr.bottom)-Math.max(hr.top,sr.top)>1)bad.push('intro host overlaps rules');
      for(const q of ['.intro-header','.intro-stage','.intro-toolbar','.intro-set','.intro-story']){
        const e=document.querySelector(q),b=e.getBoundingClientRect();if(b.left<-.5||b.top<-.5||b.bottom>innerHeight+1||b.right>innerWidth+1)bad.push(q+' out of viewport');if(q!=='.intro-set'&&(e.scrollWidth>e.clientWidth+3||e.scrollHeight>e.clientHeight+3))bad.push(q+' scroll overflow');
      }
      for(const q of ['.intro-story h1','.intro-line','.rule-art']){
        const e=document.querySelector(q);if(!e)continue;const b=e.getBoundingClientRect();if(b.top<sr.top-1||b.bottom>sr.bottom+1||b.left<sr.left-1||b.right>sr.right+1)bad.push(q+' overflow');
      }
      for(const q of ['.hero-portrait','.intro-host-name']){const el=document.querySelector(q),cb=el.getBoundingClientRect();if(cb.top<hr.top-1||cb.bottom>hr.bottom+1||cb.left<hr.left-1||cb.right>hr.right+1)bad.push(q+' overflow')}
      return bad;
    }""")
    assert not issues,(k,step,p.viewport_size,issues)
    wait_images(p)
    checks.append((k+' intro '+str(step),p.viewport_size))
def start(p,k,players=5):
    p.goto(URL+'/classic.html?practice=1');p.locator(f'[data-kind="{k}"][data-action="choose"]').click()
    while p.locator("[data-name]").count()>players:click(p,"remove-player",True)
    while p.locator("[data-name]").count()<players:click(p,"add-player")
    p.locator('[data-action="start"]').click()
    p.locator('.intro-shell').wait_for()
    for step in range(4):
        intro_geometry(p,k,step)
        if p.viewport_size['width'] in [1920,800] and step in [0,3]:
            shot(p,f"{k}-intro-{step}-{p.viewport_size['width']}x{p.viewport_size['height']}")
        click(p,"intro-next")
    assert p.locator('.score-card').count()==players
    wait_images(p)
    assert not p.locator('.qrcode').count()
def play_one(p,k,full=False,players=5,tag=''):
    geometry(p,k+' opening')
    if k=='board':
        for i in range(20 if full else 1):
            p.locator('.board-cell:not([disabled]):not(.empty)').first.click()
            geometry(p,k+' question')
            assert p.locator('.broadcast[data-event-kind=board-select]').count()==1
            assert p.locator('[data-motion-target=question]').count()==1
            assert not p.locator('.answer-card').count()
            if i==0:
                shot(p,tag+'board-question')
                # A refresh preserves the unanswered question. Keyboard reveals, not the board click.
                p.reload();assert p.locator('.phase-prompt').count()==1
                assert p.locator('.broadcast[data-event-kind=neutral]').count()==1 and p.locator('[data-motion-target]').count()==0
                assert not p.locator('.answer-card').count()
                p.keyboard.press('Space')
            else:click(p,'reveal')
            geometry(p,k+' answer')
            assert p.locator('.broadcast[data-event-kind=board-reveal]').count()==1
            if i==0:shot(p,tag+'board-answer')
            click(p,'award');assert int(score(p,0))>0;assert p.locator('.screen-host.mood-cheer').count()==1
            if i==0 and full:shot(p,tag+'board-award')
            if i==0:
                click(p,'undo');assert score(p,0)=="0"
                click(p,'penalty');assert score(p,0)=="-100";assert p.locator('.screen-host.mood-wrong').count()==1
                click(p,'undo');assert score(p,0)=="0"
                click(p,'award')
            p.keyboard.press('ArrowRight') if i==0 else click(p,'next')
        geometry(p,k+' next')
        if full: assert p.locator('.winner-stage').count()==1
    elif k=='word':
        p.locator('[data-letter="Г"]').click();assert score(p,0)=="100"
        assert p.locator('.letter-tile.open').count()==1;assert p.locator('.screen-host.mood-cheer').count()==1
        assert p.locator('.letter-tile.open[data-motion-target=tile]').count()==1
        assert p.locator('.broadcast[data-event-kind=word-hit]').count()==1
        if full:shot(p,tag+'word-hit')
        p.locator('[data-letter="Б"]').click();assert p.locator('.screen-host.mood-wrong').count()==1
        assert p.locator('.letter-tile[data-motion-target]').count()==0
        if full:shot(p,tag+'word-miss')
        click(p,'undo')
        click(p,'reveal');geometry(p,k+' reveal')
        if full:shot(p,tag+'word-reveal')
        click(p,'award');assert score(p,0)=="600";click(p,'next');geometry(p,k+' next')
    elif k=='popular':
        assert p.locator('.popular-weight-fill').count()==0
        p.locator('#spoken').fill('батон');p.locator('#popular-form button').click();assert score(p,0)=="30"
        assert p.locator('.popular-bank strong').inner_text()=='30'
        assert p.locator('.popular-weight-fill').count()==1
        assert p.locator('.popular-row[data-motion-target=row]').count()==1
        assert p.locator('.popular-weight-fill rect').get_attribute('width')=='30.00'
        assert p.locator('.popular-row.open').count()==1;assert p.locator('.screen-host.mood-cheer').count()==1;geometry(p,k+' guessed')
        if full:shot(p,tag+'popular-hit')
        p.locator('#spoken').fill('нет ответа');p.locator('#popular-form button').click();assert p.locator('.screen-host.mood-wrong').count()==1
        click(p,'reveal');geometry(p,k+' reveal')
        assert p.locator('.word-note').inner_text()=='Все ответы открыты'
        assert p.locator('.popular-row.open').count()==5
        assert p.locator('.popular-row[data-motion-target=row]').count()==4
        assert p.locator('.popular-weight-fill').count()==5
        assert p.locator('.popular-bank strong').inner_text()=='30'
        if full:
            p.screenshot(path=str(OUT/(tag+'popular-reveal-start.png')))
            p.wait_for_timeout(150);p.screenshot(path=str(OUT/(tag+'popular-reveal-mid.png')))
        p.wait_for_timeout(800)
        ratios=p.evaluate("""() => [...document.querySelectorAll('.popular-weight-fill rect')].map(e=>e.getBoundingClientRect().width/e.closest('svg').getBoundingClientRect().width)""")
        assert all(abs(a-b)<.02 for a,b in zip(ratios,[.30,.25,.20,.15,.10])) and len(ratios)==5,ratios
        assert p.evaluate("""() => [...document.querySelectorAll('.popular-weight-fill')].every(e=>getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)')"""),"fill canvas background must be transparent"
        assert p.locator('.score-card.active').count()==0
        if full:
            shot(p,tag+'popular-reveal')
            assert p.evaluate("() => Array.from(document.querySelectorAll('.popular-row')).every(e=>getComputedStyle(e).transform==='none'||getComputedStyle(e).transform==='matrix(1, 0, 0, 1, 0, 0)')")
        click(p,'next')
    elif k=='closest':
        for i in range(players):
            p.locator('#number').fill(str(3600+i*10));p.locator('#numeric-form button').click()
            if i==0:
                click(p,'reveal');p.locator('[data-confirm="no"]').click();assert p.locator('.phase-prompt').count()==1
        assert p.locator('.numeric-status .accepted').count()==players
        click(p,'reveal');assert score(p,0)=="100";geometry(p,k+' reveal')
        if full:shot(p,tag+'closest-reveal')
        assert p.locator('.guesses-grid .near').count()==1
        assert p.locator('.axis-marker').count()==players
        assert p.locator('.axis-marker.near').count()==1
        assert p.locator('.score-card.active').count()==1 and p.locator('.score-card.active .score-name').inner_text()==p.locator('.guesses-grid .near b').inner_text()
        assert p.locator('.score-card.active').get_attribute('aria-disabled')=='true';click(p,'next')
    else:
        click(p,'reveal');geometry(p,k+' reveal')
        if full:shot(p,tag+'quiz-reveal')
        click(p,'award')
        p.locator('.score-card').nth(1).click();assert p.locator('.cue-focus').count()==1 and p.locator('.score-card.impact').count()==0 and p.locator('[data-motion-target]').count()==0;click(p,'award');assert score(p,0)==score(p,1)=="100"
        click(p,'next');geometry(p,k+' next')
    if p.locator('.game-header [data-action="finish"]').count():
        p.locator('.game-header [data-action="finish"]').click()
        p.locator('[data-confirm="yes"]').click()
    assert p.locator('.winner-stage').count()==1
    assert p.locator('.screen-host.mood-cheer').count()==1
    geometry(p,k+' final')
    if full:shot(p,tag+k+'-final')
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=EXE)
    for w,h in SIZES:
        ctx=browser.new_context(viewport={"width":w,"height":h},accept_downloads=True)
        page=ctx.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(URL)
        page.locator('.classic-entry').wait_for()
        page.locator('.classic-entry').click()
        page.goto(URL+'/classic.html?practice=1')
        page.locator('.game-cards').wait_for()
        assert page.locator('.game-card').count()==5
        assert page.locator('.qrcode').count()==0
        wait_images(page)
        shot(page,f"home-{w}x{h}")
        if w==1920 and h==1080:
            page.locator('[data-action="choose"][data-kind="popular"]').click()
            assert page.locator('[data-name]').count()==5
            assert page.locator('[data-name]').nth(0).input_value()=="Игрок 1"
            assert page.locator('[data-name]').nth(1).input_value()=="Игрок 2"
            click(page,'home')
        for k in KINDS:
            start(page,k,4 if w==800 else 5)
            if w==1920 and h==1080:
                click(page,'controls');assert page.locator('.broadcast.utilities-open').count()==1
                click(page,'controls');assert page.locator('.broadcast.utilities-open').count()==0
            shot(page,f"{k}-{w}x{h}")
            play_one(page,k,w==1920 and h==1080,players=4 if w==800 else 5,tag=f"{w}x{h}-")
        # structured editor, save, reload, validate import/export
        if w==1280:
            page.goto(URL+'/classic.html?practice=1');click(page,'editor')
            page.locator('[data-path="title"]').fill("Мой новый набор")
            page.locator('[data-path="categories.0.questions.0.question"]').fill("Тестовый вопрос")
            shot(page,"editor-1280x720")
            click(page,'ed-save');assert not page.locator('#editor').is_visible()
            page.reload();page.locator('[data-kind="board"][data-action="choose"]').click()
            assert page.locator("[data-pack-choice] option:checked").inner_text()=="Мой новый набор"
            page.locator('[data-action="editor"]').click()
            with page.expect_download() as dl:click(page,'ed-export')
            file=pathlib.Path(dl.value.path()); exported=json.loads(file.read_text())
            assert exported['pack']['title']=="Мой новый набор"
            exported['pack']['title']="Импортированный набор"
            with tempfile.NamedTemporaryFile(suffix=".json",mode="w",encoding="utf-8") as new:
                json.dump(exported,new,ensure_ascii=False);new.flush()
                page.locator('#import-file').set_input_files(new.name)
                expect(page.locator('[data-path="title"]')).to_have_value("Импортированный набор",timeout=5000)
                click(page,'ed-save')
            assert page.locator("[data-pack-choice] option:checked").inner_text()=="Импортированный набор"
            assert page.locator("[data-pack-choice] option").count()==3
            page.locator("[data-pack-choice]").select_option("base")
            assert "стандартный" in page.locator("[data-pack-choice] option:checked").inner_text()
        ctx.close()
    teams=browser.new_context(viewport={"width":1920,"height":1080})
    p=teams.new_page();p.goto(URL+'/classic.html?practice=1');p.locator('[data-action="choose"][data-kind="popular"]').click()
    while p.locator('[data-name]').count()>2:p.locator('[data-action=remove-player]').last.click()
    assert p.locator('[data-name]').count()==2
    click(p,'start');click(p,'intro-skip');assert p.locator('.scores.n-2').count()==1
    geometry(p,'popular two teams');shot(p,'popular-teams-1920x1080')
    p.locator('#spoken').fill('батон');p.locator('#popular-form button').click();click(p,'reveal')
    geometry(p,'popular two teams reveal');shot(p,'popular-teams-reveal-1920x1080');teams.close()
    # Maximum editor dimensions, long player names and tied results on every TV ratio.
    question=(("Длинная формулировка вопроса для проверки телепередачи, которую все должны прочитать на общем экране. ")*3)[:240]
    answer=(("Подробный правильный ответ для проверки текста на телевизоре с большим количеством символов, без обрезания и наложений. ")*3)[:280]
    stress_packs={
      "board":{"title":"Испытание","categories":[{"name":f"Категория {i} с длинным названием","questions":[{"points":(j+1)*100,"question":question,"answer":answer} for j in range(6)]} for i in range(1,7)]},
      "word":{"title":"Испытание","items":[{"question":question,"answer":"АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦ"}]},
      "popular":{"title":"Испытание","items":[{"question":question,"answers":[{"text":f"Очень длинный ответ номер {i} из шести","points":10+i,"aliases":""} for i in range(6)]}]},
      "closest":{"title":"Испытание","items":[{"question":question,"answer":12345,"unit":"километров"}]},
      "quiz":{"title":"Испытание","items":[{"question":question,"options":[(f"Вариант {i} с длинной формулировкой ответа, которую должен прочитать игрок. ")[:80] for i in range(4)],"correct":2}]}}
    long_names=[f"И{i+1} Очень длинное имя" for i in range(10)]
    for w,h in SIZES:
        for k,pack in stress_packs.items():
            c=browser.new_context(viewport={"width":w,"height":h});p=c.new_page();p.on("pageerror",lambda e:errors.append(str(e)))
            p.goto(URL+'/classic.html?practice=1')
            p.evaluate('([k,pack,names])=>{localStorage.setItem("rubox-classic-packs-v2",JSON.stringify({active:{[k]:"stress"},libraries:{[k]:[{id:"stress",pack}]}}));localStorage.setItem("rubox-classic-names-v1",JSON.stringify(names));localStorage.setItem("rubox-classic-team-names-v1",JSON.stringify(names))}',[k,pack,long_names]);p.reload()
            p.locator(f'[data-action="choose"][data-kind="{k}"]').click();click(p,'start');click(p,'intro-skip');assert p.locator('.score-card').count()==10;geometry(p,k+' max initial')
            if k=="board":p.locator('.board-cell').first.click();geometry(p,k+' max question')
            if k=="closest":
                for i in range(10):p.locator('#number').fill('12345');p.locator('#numeric-form button').click()
            click(p,'reveal');geometry(p,k+' max reveal');
            if k=='closest':
                assert p.locator('.axis-marker.near').count()==10
                assert len(set(p.locator('.axis-marker').evaluate_all('(xs)=>xs.map(x=>x.dataset.lane)')))==10
            shot(p,f"stress-{k}-reveal-{w}x{h}")
            p.locator('.game-header [data-action="finish"]').click();p.locator('[data-confirm="yes"]').click();geometry(p,k+' max final')
            assert p.locator('.rank-table>div').count()==10
            assert p.locator('.rank-table>div.leader').count()==10;assert "10 лидеров" in p.locator('.winner-title').inner_text()
            shot(p,f"stress-{k}-{w}x{h}");c.close()
    # Numeric precision and readable extreme clusters on the smallest tested TV.
    c=browser.new_context(viewport={"width":800,"height":600});p=c.new_page();p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(URL+'/classic.html?practice=1')
    numeric_extreme={"title":"Точная шкала","items":[{"question":"Назовите большое отрицательное число","answer":-1e12,"unit":""},{"question":"Назовите очень маленькое число","answer":1e-100,"unit":""}]}
    p.evaluate('pack=>{localStorage.setItem("rubox-classic-packs-v2",JSON.stringify({active:{closest:"extreme"},libraries:{closest:[{id:"extreme",pack}]}}));localStorage.setItem("rubox-classic-names-v1",JSON.stringify(["A","B"]))}',numeric_extreme);p.reload()
    p.locator('[data-action="choose"][data-kind="closest"]').click();click(p,'start');click(p,'intro-skip')
    for raw in ['1e12','999999999999.9999']:
        p.locator('#number').fill(raw);p.locator('#numeric-form button').click()
    assert p.locator('.axis-marker').count()==0;click(p,'reveal');geometry(p,'closest extreme large')
    assert score(p,0)=="0" and score(p,1)=="100";assert p.locator('.axis-cluster').count()==1
    assert '2 000 000 000 000' in p.locator('.guesses-grid small span').get_attribute('title')
    shot(p,'closest-extreme-large-800x600');click(p,'next');p.locator('[data-action=numeric-player][data-id="0"]').click()
    for raw in ['5e-324','0']:
        p.locator('#number').fill(raw);p.locator('#numeric-form button').click()
    click(p,'reveal');geometry(p,'closest extreme tiny')
    assert score(p,0)=="100" and score(p,1)=="100";assert len(p.locator('.guesses-grid small span').inner_text())<25
    shot(p,'closest-extreme-tiny-800x600');c.close()
    browser.close()
assert not errors,errors
print(f"PASS: {len(checks)} viewport/phase checks, 20 standard game runs (including whole 20-cell board), 20 maximal custom pack runs with 10 players, editor import/export + reload, no JS errors.")
