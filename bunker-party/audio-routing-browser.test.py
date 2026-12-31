"""Actual Chromium WebAudio decode/start/end for local authored foley, never an audition.
Requires QA_CHROME or Playwright default Chromium. No remote downloads.
"""
import json,os,pathlib,subprocess
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent
script="import {startServer} from './runtime.mjs';const s=await startServer({port:0,root:process.cwd()+'/public',ip:'127.0.0.1'});console.log('URL='+s.port);process.stdin.resume();"
proc=subprocess.Popen(['node','--input-type=module','-e',script],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,stdin=subprocess.PIPE)
try:
 url=None
 for line in proc.stdout:
  if line.startswith('URL='):url='http://127.0.0.1:'+line.strip().split('=')[1];break
 assert url,'local server failed'
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
  page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  # Disable the page's ordinary poll-driven mixer; this probe owns the graph.
  page.route('**/api*',lambda route:route.fulfill(status=204))
  page.goto(url+'/tv')
  # A passive real TV page imports the local mixer; a separate instance is
  # instrumented to record actual decoded AudioBufferSourceNode timing.
  result=page.evaluate("""async()=>{
    const {createAudioMixer}=await import('/audio-mixer.js'),{AUDIO_MANIFEST}=await import('/audio-manifest.js');
    const events=[],inputPaths=new WeakMap(),decodedPaths=new WeakMap();
    class Context extends AudioContext{
      async decodeAudioData(bin){const path=inputPaths.get(bin),buf=await super.decodeAudioData(bin);decodedPaths.set(buf,path);events.push({event:'decoded',path,duration:buf.duration});return buf}
      createBufferSource(){const node=super.createBufferSource(),start=node.start.bind(node);node.start=(...args)=>{const path=decodedPaths.get(node.buffer);events.push({event:'started',path,time:this.currentTime,duration:node.buffer.duration});node.addEventListener('ended',()=>events.push({event:'ended',path,time:this.currentTime}));return start(...args)};return node}
    }
    const manifest={...AUDIO_MANIFEST,enabled:false};
    const m=createAudioMixer({Context,manifest,random:()=>.1,fetchAudio:async(path,options)=>{const r=await fetch(path,options);return{ok:r.ok,headers:r.headers,arrayBuffer:async()=>{const bin=await r.arrayBuffer();inputPaths.set(bin,path);events.push({event:'fetched',path});return bin}}}});
    const wait=ms=>new Promise(r=>setTimeout(r,ms)),started=()=>events.filter(e=>e.event==='started'), until=async f=>{let start=performance.now();while(!f()){if(performance.now()-start>6000)throw Error('audio cue timeout');await wait(25)}};
    await m.unlock();
    const base={tv:true,gameId:'routing-browser',phase:'reveal',phaseId:'choose',activeId:'p',speakerStage:'choose'};
    await m.sync(base);
    const opened={...base,phaseId:'announcing',speakerStage:'announcing',lastRevealed:{playerId:'p',card:{id:'b',categoryId:'body',revealed:true}}};
    await m.sync(opened);await until(()=>started().length===1);await m.sync(opened);
    await until(()=>events.some(e=>e.event==='ended'&&e.path.includes('biology')));
    if(!started()[0].path.includes('biology'))throw Error('body did not route to body-sheet material');
    const e={id:'heal-1',effectKind:'heal'},e2={id:'secret-2',effectKind:'discoverSecret'},speaking={...opened,phaseId:'speech',speakerStage:'speaking'};
    await m.sync({...speaking,abilityEvents:[e]},e.id);
    await m.sync({...speaking,abilityEvents:[e,e2]},e2.id);
    await m.sync({...speaking,phase:'defense',phaseId:'def',abilityEvents:[e,e2]},e.id);await wait(300);
    if(started().length!==1)throw Error('special foley interrupted player speech');
    const safe={...speaking,phase:'discussion',phaseId:'d',abilityEvents:[e,e2]};
    await m.sync(safe);await until(()=>started().length===4);await until(()=>events.filter(e=>e.event==='ended').length>=4);
    await m.sync(safe,e.id);await m.sync(safe,e2.id);await wait(200);
    const order=started().map(e=>e.path.match(/sfx-([a-z-]+?)-v\\d+\\.ogg$/)?.[1]);
    if(order.join(',')!=='biology,discussion,health,shelter')throw Error('unexpected order '+order);
    const sequence=events.filter(e=>e.event==='started'||e.event==='ended');
    if(sequence.map(e=>e.event).join(',')!=='started,ended,started,ended,started,ended,started,ended')throw Error('overlapping effects');
    m.close();return{events,order,running:m.state().running};
  }""")
  assert not errors,errors
  print(json.dumps(result,ensure_ascii=False,indent=2));b.close()
finally:
 proc.terminate();proc.wait(timeout=5)
