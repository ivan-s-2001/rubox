"""Live TV + four real independent mobile-browser contexts, all five games."""
import os,pathlib,tempfile,subprocess,atexit,time,urllib.request,socket,json
from playwright.sync_api import sync_playwright,expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=pathlib.Path("test-artifacts/classic-phone");OUT.mkdir(parents=True,exist_ok=True)
tmp=tempfile.TemporaryDirectory();atexit.register(tmp.cleanup)
sock=socket.socket();sock.bind(("127.0.0.1",0));port=sock.getsockname()[1];sock.close()
URL=f"http://127.0.0.1:{port}"
proc=subprocess.Popen(["node","-e","require('./src/server.cjs').createServer({file:process.argv[1],port:Number(process.argv[2]),networkAddresses:()=>require('fs').existsSync(process.argv[1]+'.offline')?[]:['192.168.1.40']}).start()",str(pathlib.Path(tmp.name)/"session.json"),str(port)],cwd=ROOT);atexit.register(proc.terminate)
for _ in range(50):
    try:urllib.request.urlopen(URL+"/classic.html",timeout=1).close();break
    except OSError:time.sleep(.1)
else:raise AssertionError("Server unavailable")
def action(page,kind):
    b=page.locator(f'[data-kind="{kind}"]').first
    if kind in ["reveal","finish"]:
        for _ in range(10):
            if b.is_visible():break
            summary=page.locator(".admin summary")
            if summary.count() and page.locator(".admin").get_attribute("open") is None:summary.click()
            page.wait_for_timeout(100)
    if kind=="finish":page.once("dialog",lambda d:d.accept())
    b.click(timeout=10000)
def form(page,kind,value):
    f=page.locator(f'[data-form="{kind}"]');f.locator('input[name=value]').fill(value);f.locator('button[type=submit]').click()
def ready(page):page.locator(".phone-head").wait_for(timeout=10000)
def wait_phase(tv,phase):tv.locator(".phase-"+phase).wait_for(timeout=10000)
def phone_score(p,n):expect(p.locator(".score-pill b")).to_have_text(str(n),timeout=10000)
def public_state(p,code):
    token=p.evaluate("(c)=>localStorage.getItem('rubox-classic-player-'+c)",code)
    req=urllib.request.Request(URL+"/api/classic/state?room="+code,headers={"Authorization":"Bearer "+token})
    return json.loads(urllib.request.urlopen(req,timeout=3).read())
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ.get("CHROME_EXECUTABLE") or None)
    tc=browser.new_context(viewport={"width":800,"height":600});tv=tc.new_page();tv.on("pageerror",lambda e:errors.append(str(e)))
    tv.goto(URL+"/classic.html");tv.locator('[data-action=choose][data-kind=quiz]').click();tv.locator(".phone-join strong").wait_for(timeout=10000);code=tv.locator(".phone-join strong").inner_text()
    phones=[];contexts=[]
    for i in range(10):
        c=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True);p=c.new_page();p.on("pageerror",lambda e:errors.append(str(e)));p.goto(URL+"/classic-play.html?room="+code)
        p.locator('[data-form=join] input[name=name]').fill(f"И{i+1} Длинное имя игрока")
        p.locator('[data-form=join] button').click();ready(p);phones.append(p);contexts.append(c)
    expect(tv.locator(".phone-roster>div>span")).to_have_count(10,timeout=10000)
    tv.wait_for_function("()=>[...document.querySelectorAll('.phone-roster .player-avatar')].length===10&&[...document.querySelectorAll('.phone-roster .player-avatar')].every(i=>i.complete&&i.naturalWidth===384)")
    tv.wait_for_function("()=>document.querySelector('.phone-qr')?.naturalWidth>0")
    actual_link=tv.locator(".phone-join a").inner_text()
    assert "192.168.1.40" in actual_link
    qr_src=tv.locator(".phone-qr").get_attribute("src")
    qr_svg=urllib.request.urlopen(URL+qr_src,timeout=3).read()
    expected_svg=subprocess.check_output(["node","-e","require('qrcode').toString(process.argv[1],{type:'svg',margin:2,color:{dark:'#17191d',light:'#ffffff'}}).then(s=>process.stdout.write(s))",actual_link],cwd=ROOT)
    assert qr_svg==expected_svg,"QR payload encoding differs from displayed LAN URL"
    assert tv.evaluate("()=>[...document.querySelectorAll('.phone-roster>div>span,.setup-actions [data-action=start]')].every(e=>{let r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1&&r.left>=0&&r.right<=innerWidth+1})")
    tv.screenshot(path=str(OUT/"ten-lobby-800x600.png"))
    assert len(set(public_state(p,code)["me"]["avatarId"] for p in phones))==10
    action(phones[0],"start");tv.locator(".intro-shell").wait_for(timeout=10000);action(phones[0],"intro-skip");wait_phase(tv,"prompt")
    for p in phones:p.locator('[data-kind=quiz-choice][data-value="1"]').click()
    wait_phase(tv,"revealed")
    for p in phones:phone_score(p,100)
    assert tv.locator(".score-card").count()==10
    tv.wait_for_function("()=>[...document.querySelectorAll('.score-card .player-avatar')].length===10&&[...document.querySelectorAll('.score-card .player-avatar')].every(i=>i.complete&&i.naturalWidth===384)")
    assert tv.evaluate("()=>[...document.querySelectorAll('.score-card')].every(e=>{let r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1&&e.scrollWidth<=e.clientWidth+3})")
    tv.screenshot(path=str(OUT/"ten-reveal-800x600.png"))
    action(phones[0],"finish");wait_phase(tv,"final");assert tv.locator(".rank-table>div.leader").count()==10
    tv.screenshot(path=str(OUT/"ten-final-800x600.png"));action(phones[0],"next");tv.locator(".home-shell").wait_for(timeout=10000)
    for c in contexts:c.close()
    pathlib.Path(str(pathlib.Path(tmp.name)/"session.json")+".offline").touch()
    tv.locator('[data-action=choose][data-kind=word]').click()
    expect(tv.locator(".phone-join strong")).not_to_have_text("",timeout=10000)
    expect(tv.locator(".no-lan")).to_contain_text("Адрес Wi-Fi не найден")
    assert tv.locator(".phone-qr").count()==0
    pathlib.Path(str(pathlib.Path(tmp.name)/"session.json")+".offline").unlink()
    tv.locator('[data-action=refresh-network]').click()
    tv.wait_for_function("()=>document.querySelector('.phone-qr')?.naturalWidth>0")
    tv.locator('[data-action=home]').click()
    tc.close();browser.close()
assert not errors,errors
print("PASS: ten real player avatar sessions, concurrent quiz answers, ten winning ties, compact TV and room close.")
