"""Real Chromium Ogg playback, cue cancellation, mute/volume, and no early answer audio."""
import json,os,pathlib,socket,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
manifest=json.loads((ROOT/'public/classic/voice/manifest.json').read_text())
raw=manifest['clips']
entries={x.get('id',f"classic-{x.get('host')}-{x.get('cue')}"):x for x in raw} if isinstance(raw,list) else raw
def clip(k,cue):return entries[f'classic-{k}-{cue}']['file']
def question_file(k,text,prefix):
    return next(v['file'] for key,v in entries.items() if key.startswith(f"classic-{k}-{prefix}-") and v['text']==text)
INIT="""() => {
 const A=window.Audio,records=[],active=()=>records.filter(r=>!r.audio.paused&&!r.audio.ended&&r.playing);
 window.__classicAudioRecords=records;window.__classicMaxActive=0;
 window.Audio=function(...args){const a=new A(...args),r={audio:a,playing:false,started:false};records.push(r);
 a.addEventListener('playing',()=>{r.playing=true;r.started=true;window.__classicMaxActive=Math.max(window.__classicMaxActive,active().length)});
 a.addEventListener('pause',()=>{r.playing=false});a.addEventListener('ended',()=>{r.playing=false});return a};
 window.Audio.prototype=A.prototype;
}"""
def wait_play(page,file,timeout=14000):
    deadline=time.monotonic()+timeout/1000
    while time.monotonic()<deadline:
        found=page.evaluate("""file=>window.__classicAudioRecords.some(r=>r.audio.src.endsWith('/'+file)&&r.started&&r.audio.duration>0&&r.audio.currentTime>.035)""",file)
        if found:return
        page.wait_for_timeout(75)
    raise AssertionError("Voice did not play: "+file+"; "+str(page.evaluate("()=>window.__classicAudioRecords.map(r=>({src:r.audio.src,started:r.started,paused:r.audio.paused,current:r.audio.currentTime}))")))
def reached(page,file):return page.evaluate("file=>window.__classicAudioRecords.some(r=>r.audio.src.endsWith('/'+file))",file)
def active(page):return page.evaluate("()=>window.__classicAudioRecords.filter(r=>!r.audio.paused&&!r.audio.ended).length")
def click(page,a):page.locator('[data-action="'+a+'"]').first.click()
with tempfile.TemporaryDirectory() as d:
    sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close()
    host=subprocess.Popen(['node','-e',f'require("./src/server.cjs").createServer({{file:{json.dumps(d+"/session.json")},port:{port}}}).start()'],cwd=ROOT)
    try:
        base=f'http://127.0.0.1:{port}'
        for _ in range(50):
            try:urllib.request.urlopen(base+'/classic.html?practice=1',timeout=1).close();break
            except OSError:time.sleep(.1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,executable_path=os.environ.get("CHROME_EXECUTABLE") or None)
            ctx=b.new_context(viewport={'width':1280,'height':720});ctx.add_init_script(script=f"({INIT})()")
            p=ctx.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
            p.goto(base+'/classic.html?practice=1')
            p.locator('[data-action="choose"][data-kind="board"]').click();click(p,'start')
            p.locator('.intro-shell').wait_for()
            assert p.locator('.sound-toggle').get_attribute('aria-pressed')=='true'
            wait_play(p,clip('board','welcome'))
            assert p.locator('.broadcast-intro').get_attribute('data-voice-active')=='true'
            assert p.locator('.production-talk').evaluate('(e)=>getComputedStyle(e).animationName')=='rb-real-mouth'
            assert p.locator('.production-talk').evaluate('(e)=>Number(getComputedStyle(e).opacity)')==1
            click(p,'intro-next');wait_play(p,clip('board','rules-0'))
            assert p.evaluate("()=>window.__classicAudioRecords[0].audio.paused")
            p.locator('[data-sound-volume]').evaluate("(e)=>{e.value='25';e.dispatchEvent(new Event('input',{bubbles:true}))}")
            assert p.evaluate("()=>window.__classicAudioRecords.at(-1).audio.volume") == .25
            click(p,'sound');p.wait_for_timeout(80);assert active(p)==0
            assert p.locator('.broadcast-intro').get_attribute('data-voice-active')=='false'
            assert p.locator('.production-talk').evaluate('(e)=>Number(getComputedStyle(e).opacity)')==0
            click(p,'sound');wait_play(p,clip('board','rules-0'))
            click(p,'intro-skip');wait_play(p,clip('board','open'))
            p.locator('.board-cell:not([disabled]):not(.empty)').first.click()
            qfile=question_file('board','Как называют последний день года?','q')
            afile=question_file('board','Правильный ответ: 31 декабря, канун Нового года.','a')
            wait_play(p,qfile);assert not reached(p,afile),"answer audio before reveal"
            click(p,'reveal');wait_play(p,afile)
            click(p,'award');wait_play(p,clip('board','award'))
            assert p.evaluate("()=>window.__classicMaxActive")<=1
            click(p,'sound');p.wait_for_timeout(80);assert active(p)==0
            click(p,'exit');p.locator('[data-confirm="yes"]').click();click(p,'home')
            for k in ['word','popular','closest','quiz']:
                p.locator(f'[data-action="choose"][data-kind="{k}"]').click();click(p,'start');p.locator('.intro-shell').wait_for();click(p,'sound');wait_play(p,clip(k,'welcome'));click(p,'sound');p.wait_for_timeout(50);assert active(p)==0;click(p,'setup');click(p,'home')
            assert not errs,errs;assert p.evaluate("()=>window.__classicMaxActive")<=1
            print("Classic voice browser PASS: 5 hosts actually played; exact question/answer; cancellation, no early answer, volume/mute, max simultaneous audio=1.")
            b.close()
    finally:host.terminate();host.wait()
