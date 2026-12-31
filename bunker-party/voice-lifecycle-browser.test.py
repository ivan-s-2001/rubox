"""Real browser MediaElement+native DSP disposal, no protected/remote media."""
import io, math, os, struct, wave
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).parent/'public'
media=io.BytesIO()
with wave.open(media,'wb') as f:
    f.setnchannels(1); f.setsampwidth(2); f.setframerate(16000)
    f.writeframes(b''.join(struct.pack('<h',int(3000*math.sin(2*math.pi*220*i/16000))) for i in range(48000)))
with sync_playwright() as w:
    browser=w.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    page=browser.new_page()
    page.route('http://voice.test/**',lambda r:r.fulfill(content_type='application/javascript' if r.request.url.endswith('.js') else 'audio/wav' if r.request.url.endswith(('.wav','/tts-preview')) else 'text/html',body=(root/r.request.url.rsplit('/',1)[1]).read_bytes() if r.request.url.endswith('.js') else media.getvalue() if r.request.url.endswith(('.wav','/tts-preview')) else '<html></html>'))
    page.goto('http://voice.test/')
    result=page.evaluate('''async()=>{const {createAudioMixer}=await import('/audio-mixer.js');let started=0,stopped=0,fail=false,attempted=false,audios=[];class Context extends AudioContext{track(n){const start=n.start.bind(n),stop=n.stop.bind(n);n.start=(...a)=>{started++;return start(...a)};n.stop=(...a)=>{stopped++;return stop(...a)};return n}createOscillator(){return this.track(super.createOscillator())}createBufferSource(){return this.track(super.createBufferSource())}createWaveShaper(){if(fail&&!attempted){attempted=true;throw Error('fixture: a partial native DSP graph failed');}return super.createWaveShaper()}}const m=createAudioMixer({Context,makeAudio:()=>{const a=new Audio();audios.push(a);return a}});await m.unlock();const a=m.createVoiceElement();a.src='/dry.wav';await a.play();const first=started;await a.play();const repeated=started;a.pause();const afterPause=stopped;await a.play();a.pause();const afterReplay={started,stopped};await m.previewVoice();const preview=audios.at(-1),previewStarts=started;m.setSettings({muted:true});const muted={paused:preview.paused,src:preview.getAttribute('src'),started,stopped};const blocked=await m.previewVoice();m.setSettings({muted:false});fail=true;const bad=m.createVoiceElement();bad.src='/dry.wav';await bad.play();const fallback={attempted,paused:bad.paused,started,stopped};bad.pause();m.close();return{first,repeated,afterPause,afterReplay,previewStarts,muted,blocked,fallback,closed:m.state().running,disposed:{started,stopped}};}''')
    print(result);browser.close()
    assert result['first']>0
    assert result['repeated']==result['first']==result['afterPause'],result
    assert result['afterReplay']['started']==result['afterReplay']['stopped']==result['first']*2,result
    assert result['muted']['paused'] and result['muted']['src'] is None and result['muted']['started']==result['muted']['stopped'],result
    assert result['blocked'] is False
    assert result['fallback']['attempted'] and result['fallback']['paused'] is False and result['fallback']['started']==result['fallback']['stopped'],result
    assert result['disposed']['started']==result['disposed']['stopped'] and not result['closed'],result
