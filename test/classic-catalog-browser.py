"""Independent editor browser regression; no network services or AI calls."""
import os,json,pathlib,tempfile,subprocess,atexit,time,urllib.request,socket
from playwright.sync_api import sync_playwright,expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/"test-artifacts"/"classic-catalog";OUT.mkdir(parents=True,exist_ok=True)
URL=os.environ.get("RUBOX_TEST_URL")
if not URL:
    tmp=tempfile.TemporaryDirectory();atexit.register(tmp.cleanup)
    sock=socket.socket();sock.bind(("127.0.0.1",0));port=sock.getsockname()[1];sock.close()
    URL=f"http://127.0.0.1:{port}"
    host=subprocess.Popen(["node","-e","require('./src/server.cjs').createServer({file:process.argv[1],port:Number(process.argv[2])}).start()",str(pathlib.Path(tmp.name)/"catalog-session.json"),str(port)],cwd=ROOT);atexit.register(host.terminate)
    for i in range(50):
        try: urllib.request.urlopen(URL+"/classic-content.html",timeout=1).close();break
        except OSError: time.sleep(.1)
    else: raise RuntimeError("RuBox server did not start")
KINDS=["board","word","popular","closest","quiz"]
EXAMPLES={
"board":{"category":"Тема","points":100,"answer":"Верный ответ"},
"word":{"answer":"СНЕГ"},
"popular":{"answers":[{"text":"А","points":50,"aliases":""},{"text":"Б","points":30,"aliases":""},{"text":"В","points":20,"aliases":""}]},
"closest":{"answer":123.5,"unit":"см"},
"quiz":{"options":["Первый","Второй","Третий","Четвёртый"],"correct":2}}
def make(k):
    items=[]
    for i in range(1000):
        v=dict(EXAMPLES[k],question=f"Тестовый вопрос {i}")
        if k=="board":v.update(category=f"Тема {i//50}",points=(i%5+1)*100)
        items.append(v)
    return dict(schema="rubox-classic-catalog",version=1,kind=k,title="Банк 1000",items=items,settings={"categoryCount":5,"rows":4} if k=="board" else {"count":40})
def upload(page,data):
    page.locator("#import-file").set_input_files({"name":"bank.json","mimeType":"application/json","buffer":json.dumps(data,ensure_ascii=False).encode()})
def geom(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+2"),"horizontal overflow"
    assert page.locator("#items li").count()<=24
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ.get("CHROME_EXECUTABLE") or None)
    cx=browser.new_context(viewport={"width":1280,"height":720},accept_downloads=True)
    page=cx.new_page();failures=[];page.on("pageerror",lambda e:failures.append(str(e)))
    for k in KINDS:
        page.goto(URL+"/classic-content.html?kind="+k)
        expect(page.locator("#item-form")).to_be_visible(timeout=5000)
        data=make(k);upload(page,data)
        expect(page.locator("#bank-count")).to_have_text("1 000",timeout=5000)
        geom(page);page.screenshot(path=str(OUT/(k+"-1000.png")))
        page.locator("#search").fill("Тестовый вопрос 999")
        expect(page.locator("#items li")).to_have_count(1)
        page.locator("#items li button").click()
        expect(page.locator('[name=question]')).to_have_value("Тестовый вопрос 999")
        page.locator('[name=question]').fill("Исправленный вопрос")
        page.get_by_role("button",name="Применить задание").click()
        page.locator("#save").click()
        expect(page.locator("#save-status")).to_have_text("Банк активен",timeout=8000)
        page.reload();expect(page.locator("#save-status")).to_have_text("Банк активен",timeout=8000)
        expect(page.locator("#bank-count")).to_have_text("1 000")
        with page.expect_download() as di:page.locator("#export").click()
        dl=di.value
        with open(dl.path(),encoding="utf-8") as f:actual=json.load(f)
        assert len(actual["items"])==1000
        assert actual["items"][999]["question"]=="Исправленный вопрос"
        # Reject the invalid import without replacing the active bank.
        bad=make(k);bad["items"][1]["question"]=bad["items"][0]["question"];upload(page,bad)
        expect(page.locator("#bank-error")).to_contain_text("items[2]")
        expect(page.locator("#bank-count")).to_have_text("1 000")
        page.set_viewport_size({"width":800,"height":600});geom(page);page.screenshot(path=str(OUT/(k+"-invalid-800x600.png")))
        page.set_viewport_size({"width":1280,"height":720})
    assert not failures,failures
    browser.close()
print("Five game catalogs: 1000-row import, manual edit, persisted reload, export, invalid import, pagination and compact layout PASS")
