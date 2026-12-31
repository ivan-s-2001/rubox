"""Actual WebAudio impulse/voice graph; CHROMIUM must point to a local binary."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).parent/'public'
with sync_playwright() as w:
    browser=w.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
    page=browser.new_page()
    page.route('http://voice.test/**',lambda r:r.fulfill(content_type='text/javascript' if r.request.url.endswith('.js') else 'text/html',body=(root/r.request.url.rsplit('/',1)[1]).read_bytes() if r.request.url.endswith('.js') else '<html></html>'))
    page.goto('http://voice.test/')
    results=page.evaluate('''async()=>{const {wireEnergeticVoice,voicePlaybackRate}=await import('/voice-energetic.js');const R=32000;async function run(p){const ctx=new OfflineAudioContext(1,R*2,R),src=ctx.createBufferSource(),buf=ctx.createBuffer(1,R,R),x=buf.getChannelData(0);for(let i=0;i<x.length;i++){const t=i/R;x[i]=.22*Math.sin(2*Math.PI*200*t)*(t<.08?t/.08:t>.85?(1-t)/.15:1);}src.buffer=buf;const g=wireEnergeticVoice(ctx,src,ctx.destination);g.set(p,0,.001);src.start(.1);const y=(await ctx.startRendering()).getChannelData(0);let peak=0,rms=0,tail=0;for(let i=0;i<y.length;i++){if(!Number.isFinite(y[i]))throw Error('non-finite sample');peak=Math.max(peak,Math.abs(y[i]));rms+=y[i]*y[i];if(i>R*1.6)tail=Math.max(tail,Math.abs(y[i]));}const mag=f=>{let a=0,b=0;for(let i=R*.2;i<R*.85;i++){a+=y[i]*Math.cos(2*Math.PI*f*i/R);b+=y[i]*Math.sin(2*Math.PI*f*i/R);}return Math.hypot(a,b);};let best={f:0,a:0};for(let f=130;f<=215;f++){const a=mag(f);if(a>best.a)best={f,a};}return{peak,rms:Math.sqrt(rms/y.length),tail,dominant:best.f};}const dry=await run({voicePresence:0,voiceMetal:0,voiceSpace:0}),pitch=await run({voicePresence:40,voiceMetal:0,voiceSpace:0}),normal=await run({voicePresence:40,voiceMetal:45,voiceSpace:66}),max=await run({voicePresence:100,voiceMetal:100,voiceSpace:100});return{dry,pitch,normal,max,rate:[0,50,100].map(voiceTempo=>voicePlaybackRate({voiceTempo}))};}''')
    browser.close()
    print(results)
    assert results['rate']==[1,1.12,1.24]
    assert results['dry']['dominant']==200
    assert 148<=results['pitch']['dominant']<=180,results['pitch']
    for key in ['dry','pitch','normal','max']:
        q=results[key];assert .025<q['rms']<.5 and q['peak']<1 and q['tail']<1e-4,(key,q)
