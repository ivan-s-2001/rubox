// Passive TV only: local assets/voice, one shared Web Audio output. No OS/browser/cloud synthesis.
export const DEFAULT_AUDIO=Object.freeze({muted:false,master:85,music:65,ambience:0,sfx:70,voice:100});
export const BUS_MAX=Object.freeze({music:.34,ambience:.28,sfx:.34,voice:.82});
export const DUCK=Object.freeze({music:.10,ambience:.12,sfx:.08,voice:1});
export const ATTACK_MS=65, RELEASE_MS=450, FADE_MS=650;
const buses=Object.keys(BUS_MAX);
export function validatedAudioPatch(value){
  if(!value||Array.isArray(value)||Object.getPrototypeOf(value)!==Object.prototype)throw Error('Неверные настройки звука');
  const keys=Object.keys(value);if(!keys.length||keys.length>6)throw Error('Неверные настройки звука');
  for(const key of keys)if(!Object.hasOwn(DEFAULT_AUDIO,key)||!(key==='muted'?typeof value[key]==='boolean':Number.isInteger(value[key])&&value[key]>=0&&value[key]<=100))throw Error('Неверные настройки звука');
  return {...value};
}
export function audioLevels(settings=DEFAULT_AUDIO,{speaking=false,playerSpeaking=false,conversation=false,paused=false}={}){
  const level={master:settings.muted?0:settings.master/100};
  for(const b of buses){let n=BUS_MAX[b]*settings[b]/100;
    if(speaking)n*=DUCK[b];
    if(conversation&&b==='music')n*=.62;
    if(playerSpeaking&&b!=='voice')n*=b==='sfx'?.12:.55;
    if(paused&&b!=='voice')n*=b==='sfx'?0:.35;
    level[b]=n;
  }
  return level;
}
const file=(kind,k)=>k?'/audio/'+kind+'-'+k+'.ogg':null;
export function sceneAudio(v,manifest={}){
  const phase=v?.phase||'lobby', intro=v?.introBeat, sid=String(v?.scenario?.id??'');
  const phaseKey=phase==='intro'?'shelter':phase;
  const key=phase==='intro'&&intro==='catastrophe'?manifest.scenarioMusic?.[sid]:manifest.phaseMusic?.[phaseKey];
  return {music:manifest.enabled&&key?file('music',key):null,ambience:null,playerSpeaking:phase==='defense'||(phase==='reveal'&&v.speakerStage==='speaking'),conversation:phase==='discussion',paused:!!v?.paused};
}
function eventSfx(old,v){
  if(!old||v?.paused||v?.phase==='defense')return null;
  if(v.phase==='reveal'&&v.speakerStage==='speaking')return old.speakerStage==='choose'&&old.activeId===v.activeId&&v.lastRevealed?.playerId===v.activeId&&v.lastRevealed?.card?'reveal':null;
  if(old.gameId!==v.gameId&&v.phase==='intro')return 'door';
  if(old.phase===v.phase&&old.lastAbility?.id!==v.lastAbility?.id&&v.lastAbility?.id)return 'card';
  if(old.phase===v.phase&&v.phase==='discussion'&&v.eligible>0&&old.submitted!==v.submitted&&v.eligible===v.submitted)return 'ready';
  if(old.phase===v.phase&&old.introBeat===v.introBeat&&old.phaseId===v.phaseId)return null;
  if(v.phase==='rules')return 'dossier';
  if(v.phase==='intro')return v.introBeat==='shelter'?'door':'dossier';
  return {round:'dossier',reveal:'card',discussion:'ready',vote:'vote',runoff:'tally',elimination:'eliminated',threat:'door',final:'finale'}[v.phase]||null;
}
const allowedPath=/^\/audio\/(music|amb|sfx)-[a-z0-9-]+\.ogg$/;
function ramp(param,value,time,duration){
  if(typeof param.cancelAndHoldAtTime==='function')param.cancelAndHoldAtTime(time);
  else{const current=param.value;param.cancelScheduledValues(time);param.setValueAtTime(current,time);}
  param.linearRampToValueAtTime(value,time+duration);
}
export function createAudioMixer({Context=globalThis.AudioContext||globalThis.webkitAudioContext,fetchAudio=globalThis.fetch,makeAudio=()=>new Audio(),manifest={},wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
  let ctx=null,master=null,compressor=null,closed=false,settings={...DEFAULT_AUDIO},scene=null,previous=null,voiceOwner=null,voiceSeq=0,sceneSeq=0;
  let cacheBytes=0, sfxActive=null,sfxSeq=0;
  const nodes={},loops={music:{key:null,seq:0,current:null,tail:null},ambience:{key:null,seq:0,current:null,tail:null}},cache=new Map(),pending=new Map(),failed=new Map(),abort=new AbortController();
  function initialise(){
    if(ctx||closed||!Context)return !!ctx;
    try{
      try{ctx=new Context({sampleRate:32000});}catch{ctx=new Context();}
      master=ctx.createGain();master.gain.value=0;
      compressor=ctx.createDynamicsCompressor();compressor.threshold.value=-2;compressor.knee.value=0;compressor.ratio.value=20;compressor.attack.value=.003;compressor.release.value=.15;
      master.connect(compressor);compressor.connect(ctx.destination);
      for(const b of buses){const n=ctx.createGain();n.gain.value=0;n.connect(master);nodes[b]=n;}
      applyLevels(0);
      return true;
    } catch {ctx=null;return false;}
  }
  async function ensureRunning(){
    if(!initialise()||closed)return false;
    if(ctx.state==='running')return true;
    try {await Promise.race([ctx.resume(),wait(300)]);}catch{}
    return ctx.state==='running'&&!closed;
  }
  function applyLevels(duration=.08){
    if(!ctx||closed)return;
    const values=audioLevels(settings,{speaking:!!voiceOwner,playerSpeaking:scene?.playerSpeaking,conversation:scene?.conversation,paused:scene?.paused}),t=ctx.currentTime;
    ramp(master.gain,values.master,t,duration);
    for(const b of buses)ramp(nodes[b].gain,values[b],t,duration);
  }
  async function load(path){
    if(!path||!allowedPath.test(path)||!ctx||closed)return null;
    if(cache.has(path)){const item=cache.get(path);cache.delete(path);cache.set(path,item);return item.buffer;}
    if(failed.get(path)>Date.now()-30000)return null;
    if(pending.has(path))return pending.get(path);
    const task=(async()=>{
      try{
        const res=await fetchAudio(path,{cache:'force-cache',signal:abort.signal,headers:{'X-Screen':'tv'}});
        if(!res.ok||!/^audio\/ogg(?:;|$)/i.test(res.headers.get('Content-Type')||''))return null;
        const bin=await res.arrayBuffer();if(bin.byteLength>4*1024*1024||closed)return null;
        const buffer=await ctx.decodeAudioData(bin);
        if(closed||buffer.duration<.04||buffer.duration>(path.includes('/sfx-')?8:150)||buffer.numberOfChannels>2)return null;
        const bytes=buffer.length*buffer.numberOfChannels*4;
        if(bytes>48*1024*1024)return null;
        while(cacheBytes+bytes>48*1024*1024||cache.size>=18){const [k,v]=cache.entries().next().value;cacheBytes-=v.bytes;cache.delete(k);}
        cache.set(path,{buffer,bytes});cacheBytes+=bytes;return buffer;
      }catch{return null;}
    })().then(buffer=>{if(!buffer)failed.set(path,Date.now());return buffer;}).finally(()=>pending.delete(path));
    pending.set(path,task);return task;
  }
  function disconnect(entry){if(!entry)return;try{entry.source.stop();}catch{}try{entry.source.disconnect();entry.gain.disconnect();}catch{}}
  function fadeTrack(entry,seconds=.65){
    if(!entry||!ctx)return;
    const t=ctx.currentTime;ramp(entry.gain.gain,0,t,seconds);
    try{entry.source.stop(t+seconds+.02);}catch{}
  }
  function startBuffer(b,buffer,volume=1,loop=false){
    const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;source.loop=loop;gain.gain.value=volume;source.connect(gain);gain.connect(nodes[b]);const entry={source,gain};
    source.onended=()=>{try{source.disconnect();gain.disconnect();}catch{}};
    source.start();return entry;
  }
  async function transition(b,path){
    const l=loops[b];if(l.key===path&&(l.current||!path))return;
    if(l.key===path&&l.loading)return;
    l.key=path;const gen=++l.seq;l.loading=true;
    if(!path){if(l.tail)disconnect(l.tail);l.tail=l.current;l.current=null;fadeTrack(l.tail);l.loading=false;return;}
    const buffer=await load(path);
    if(closed||gen!==l.seq)return;l.loading=false;
    // Keep established ambience on decode failure only until the replacement request completes.
    // Avoid re-running a stale scene indefinitely.
    if(!buffer){if(l.tail)disconnect(l.tail);l.tail=l.current;l.current=null;fadeTrack(l.tail);return;}
    if(l.tail)disconnect(l.tail);
    l.tail=l.current;l.current=startBuffer(b,buffer,0,true);
    ramp(l.current.gain.gain,1,ctx.currentTime,FADE_MS/1000);fadeTrack(l.tail,FADE_MS/1000);
  }
  function stopSfx(){
    sfxSeq++;
    if(sfxActive){fadeTrack(sfxActive,.025);sfxActive=null;}
  }
  async function playEffect(name){
    if(!name||!ctx||closed||scene?.paused||(scene?.playerSpeaking&&name!=='reveal')||voiceOwner||settings.muted)return;
    stopSfx();const ticket=sfxSeq,st=sceneSeq;
    const buffer=await load(file('sfx',name));
    await wait(50); // previous effect's short fade has ended; never stack effects
    if(!buffer||closed||ticket!==sfxSeq||sceneSeq!==st||scene?.paused||(scene?.playerSpeaking&&name!=='reveal')||voiceOwner||settings.muted)return;
    sfxActive=startBuffer('sfx',buffer);
  }
  function setSettings(patch){const clean=validatedAudioPatch(patch);if(Object.entries(clean).every(([k,v])=>settings[k]===v))return;settings={...settings,...clean};applyLevels(.08);if(settings.muted)stopSfx();}
  async function sync(v){
    if(closed||!v?.tv)return;
    const next=sceneAudio(v,manifest),effect=eventSfx(previous,v);
    if(v.audioSettings)setSettings(v.audioSettings);
    const changed=!scene||scene.music!==next.music||scene.ambience!==next.ambience||scene.playerSpeaking!==next.playerSpeaking||scene.conversation!==next.conversation||scene.paused!==next.paused;
    sceneSeq++;const gen=sceneSeq;scene=next;previous=v;
    if(next.playerSpeaking||next.paused)stopSfx();
    if(!(await ensureRunning())||closed||gen!==sceneSeq)return;
    if(changed&&!voiceOwner)applyLevels(.10);
    else if(changed&&voiceOwner)applyLevels(ATTACK_MS/1000);
    void transition('music',next.music);void transition('ambience',next.ambience);
    if(effect&&manifest.sfxEnabled&&manifest.sfx?.includes(effect))void playEffect(effect);
  }
  function releaseVoice(owner){
    if(voiceOwner!==owner)return;voiceOwner=null;applyLevels(RELEASE_MS/1000);
  }
  function createVoiceElement(){
    const a=makeAudio(),originalPlay=a.play.bind(a),originalPause=a.pause.bind(a);
    const owner=++voiceSeq;let source=null,active=false,serial=0;
    const cleanup=()=>{serial++;active=false;releaseVoice(owner);try{source?.disconnect();}catch{}source=null;};
    a.addEventListener('ended',cleanup,{once:true});a.addEventListener('error',cleanup,{once:true});
    a.play=async()=>{
      const generation=++serial;if(closed||!(await ensureRunning())||generation!==serial)throw Error('Локальный звук недоступен');
      if(!source){source=ctx.createMediaElementSource(a);source.connect(nodes.voice);}
      voiceOwner=owner;active=true;stopSfx();applyLevels(ATTACK_MS/1000);
      await wait(ATTACK_MS+15);
      if(closed||generation!==serial||!active||voiceOwner!==owner)throw Error('Реплика отменена');
      try{return await originalPlay();}catch(e){cleanup();throw e;}
    };
    a.pause=()=>{cleanup();return originalPause();};
    return a;
  }
  async function unlock(){
    if(!(await ensureRunning())||closed)return;
    applyLevels(.10);
    if(scene){void transition('music',scene.music);void transition('ambience',scene.ambience);}
  }
  function close(){
    if(closed)return;closed=true;abort.abort();stopSfx();for(const l of Object.values(loops)){l.seq++;disconnect(l.current);disconnect(l.tail);}
    cache.clear();pending.clear();cacheBytes=0;voiceOwner=null;
    try{void ctx?.close();}catch{}
  }
  return {sync,setSettings,createVoiceElement,unlock,close,state:()=>({running:ctx?.state==='running',settings:{...settings},levels:audioLevels(settings,{speaking:!!voiceOwner,playerSpeaking:scene?.playerSpeaking,conversation:scene?.conversation,paused:scene?.paused}),scene:{...scene},cacheBytes})};
}
