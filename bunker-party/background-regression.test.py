"""Real LAN TV decode-before-swap regression: hold one actual image GET, never fake state."""
import asyncio, json, os, subprocess, time
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(os.environ.get('ROOT',str(Path(__file__).resolve().parents[1]))).resolve()
OUT=Path(os.environ.get('OUT','qa/background-regression')).resolve();OUT.mkdir(parents=True,exist_ok=True)
PORT=int(os.environ.get('QA_PORT','8948')); CHROME=os.environ.get('QA_CHROME') or None
async def test(browser, stale, reduced=False, abort_first=False):
 port=PORT+int(stale)+2*int(reduced)+3*int(abort_first);base=f'http://127.0.0.1:{port}';headers={'X-Screen':'mobile','Origin':base};label=('abort-recover' if abort_first else 'stale' if stale else 'cold')+('-reduced' if reduced else '')
 cmd=f'import {{startServer}} from "./bunker-party/runtime.mjs";await startServer({{port:{port},root:{json.dumps(str(ROOT/"bunker-party/public"))},voiceConfig:null,narratorSelector:null}});process.stdin.resume();'
 proc=subprocess.Popen(['node','--input-type=module','-e',cmd],cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
 ctx=await browser.new_context(viewport={'width':1280,'height':720},reduced_motion='reduce' if reduced else 'no-preference');tv=await ctx.new_page();release=asyncio.Event();requested=asyncio.Event();errors=[];cs=[]
 tv.on('pageerror',lambda e:errors.append(str(e)))
 attempts=0
 async def delay(route):
  nonlocal attempts
  attempts+=1
  if abort_first and attempts==1:
   await route.abort('failed');return
  requested.set()
  await asyncio.wait_for(release.wait(),timeout=20)
  await route.continue_()
 await ctx.route('**/new/4.webp',delay)
 if os.environ.get('QA_UI'):
  await ctx.route('**/ui.js',lambda route:route.fulfill(status=200,content_type='application/javascript',path=os.environ['QA_UI']))
 if os.environ.get('QA_STYLE'):
  await ctx.route('**/new/style.css',lambda route:route.fulfill(status=200,content_type='text/css',path=os.environ['QA_STYLE']))
 try:
  for _ in range(100):
   assert proc.poll() is None
   try:await tv.goto(base+'/tv',timeout=1000);break
   except:await asyncio.sleep(.15)
  else:raise AssertionError('local server unavailable')
  cs=[await pw.request.new_context(extra_http_headers=headers) for _ in range(5)]
  async def get(i=0):return await (await cs[i].get(base+'/api',headers=headers)).json()
  async def act(i,t,**kw):
   s=await get(i);r=await cs[i].post(base+'/api',headers=headers,data={'type':t,'phaseId':s['phaseId'],**kw});assert r.status==200,await r.text();return await r.json()
  for i in range(5):await act(i,'join',avatar=i+1,value=f'Игрок {i+1}')
  await act(0,'settings',value={'newYear':True,'rulesGuide':False})
  for i in range(5):await act(i,'ready',value=True)
  bg='()=>getComputedStyle(document.querySelector("#scene")).backgroundImage'
  await tv.wait_for_function("()=>v?.phase==='lobby'&&v.config.newYear===true&&getComputedStyle(document.querySelector('#scene')).backgroundImage.includes('/new/')")
  await tv.wait_for_timeout(800);before=await tv.evaluate(bg);assert 'bg_lobby_entrance.webp' in before,before
  await act(0,'start',scenarioId='ny01');await tv.wait_for_function("()=>v?.introBeat==='catastrophe'");await asyncio.wait_for(requested.wait(),timeout=5)
  await tv.wait_for_timeout(700);held=await tv.evaluate(bg);await tv.screenshot(path=str(OUT/(label+'-held.png')))
  assert held==before,('undecoded background replaced current scene',before,held)
  assert 'Белая ночь' in await tv.locator('header').inner_text(),'authoritative catastrophe not displayed while image pending'
  if stale:
   await act(0,'advance',skipNarration=True);await tv.wait_for_function("()=>v?.introBeat==='shelter'&&getComputedStyle(document.querySelector('#scene')).backgroundImage.includes('bg_secret_vault.webp')",timeout=5000)
   current=await tv.evaluate(bg);release.set();await tv.wait_for_timeout(1000);after=await tv.evaluate(bg);assert after==current,('stale catastrophe replaced current shelter',current,after)
  else:
   release.set();await tv.wait_for_function("()=>getComputedStyle(document.querySelector('#scene')).backgroundImage.includes('/new/4.webp')",timeout=5000);after=await tv.evaluate(bg);assert '4.webp' in after
  await tv.screenshot(path=str(OUT/(label+'-after.png')));assert not errors,errors
  if reduced:assert await tv.evaluate('()=>document.getAnimations().length===0'),'reduced-motion animation leak'
  result={'mode':label,'before':before,'held':held,'after':after,'jsErrors':errors,'requests':attempts};(OUT/(label+'.json')).write_text(json.dumps(result,ensure_ascii=False));print('PASS',result,flush=True)
 finally:
  release.set()
  for c in cs:
   if hasattr(c,'dispose'):await c.dispose()
  await ctx.close();proc.terminate();proc.wait(timeout=5)
async def main():
 global pw
 async with async_playwright() as pw:
  browser=await pw.chromium.launch(executable_path=CHROME,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
  for stale,reduced,abort_first in ((False,False,False),(True,False,False),(False,True,False),(False,False,True)):await test(browser,stale,reduced,abort_first)
  await browser.close()
asyncio.run(main())
