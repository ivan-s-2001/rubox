import subprocess,time,os
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(__file__)
OUT=os.environ.get("OUT","qa/screens");os.makedirs(OUT,exist_ok=True)
proc=subprocess.Popen(["node","--input-type=module","-e","import {startServer} from './runtime.mjs';const s=await startServer({port:0,root:process.cwd()+'/public'});console.log(s.port);"],cwd=ROOT,stdout=subprocess.PIPE,text=True)
try:
 port=int(proc.stdout.readline().strip());base=f"http://127.0.0.1:{port}"
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get("QA_CHROME") or None,args=["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"])
  phone=b.new_context(viewport={"width":390,"height":844}).new_page()
  tv=b.new_context(viewport={"width":1280,"height":720}).new_page()
  errs=[]
  for p in (phone,tv):p.on("pageerror",lambda e:errs.append(str(e)))
  phone.goto(base);tv.goto(base+"/tv")
  phone.get_by_role("textbox",name="Твоё имя").fill("Тестировщик")
  phone.get_by_role("button",name="Войти в бункер").click()
  phone.get_by_role("button",name="Заполнить до четырёх").click()
  phone.get_by_text("Боты — 3 из 15",exact=False).wait_for()
  tv.get_by_text("Бот 3",exact=True).wait_for()
  assert tv.locator(".broadcast-player").count()==4
  assert tv.title()=="Шлюз" and phone.title()=="Шлюз"
  assert tv.get_by_role("heading",name="ШЛЮЗ").count()==1
  phone.get_by_role("button",name="Обычная пауза ботов").click()
  phone.get_by_role("button",name="Ускоренный тест",exact=False).wait_for()
  phone.get_by_role("button",name="Убрать последнего бота").click()
  phone.get_by_text("Боты — 2 из 15",exact=False).wait_for()
  assert not errs,errs
  phone.screenshot(path=os.path.join(OUT,"bot-lobby-phone.png"))
  tv.screenshot(path=os.path.join(OUT,"bot-lobby-tv.png"))
  b.close()
  print("PASS real browser: 390x844 phone +1280x720 TV, add 3, fast, remove, no JS errors")
finally:
 proc.terminate();proc.wait(timeout=10)
