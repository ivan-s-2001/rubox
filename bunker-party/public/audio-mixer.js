// Passive TV only: local assets/voice, one shared Web Audio output. No OS/browser/cloud synthesis.
export const DEFAULT_AUDIO=Object.freeze({muted:false,master:95,music:80,ambience:0,sfx:100,voice:100,voiceSpace:66});
export const BUS_MAX=Object.freeze({music:.42,ambience:.18,sfx:.65,voice:.95});
export const DUCK=Object.freeze({music:.10,ambience:.12,sfx:.08,voice:1});
export const ATTACK_MS=65, RELEASE_MS=450, FADE_MS=650;
const buses=Object.keys(BUS_MAX);
// A dry centered voice plus a parallel filtered announcement branch and dark
// vault early reflections. Dense tail is an impulse response only, never played
// as ambience. Per-cue graph is destroyed immediately on begin/skip.
export function voiceRoomMix(percent){const f=Math.max(0,Math.min(100,Number(percent)||0))/100,band=Math.min(.55,.46*f/.66),wet=Math.min(.34,.255*f/.66);return {dry:1-band,band,wet,reflection:wet*.28};}
export function roomImpulse(rate,channel=0){
  const pre=.072,rt=1.18,ir=new Float32Array(Math.ceil(rate*(pre+rt)));let seed=(5912+channel*173)>>>0;
  const rnd=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return ((seed>>>0)/4294967296)*2-1;};
  for(const [off,g] of [[0,.77],[.016,-.38],[.034,.49],[.053,-.32],[.081,.24],[.108,-.18],[.139,.15]])ir[Math.round(rate*(pre+off+(channel?.0016:0)))]=g;
  const from=Math.round(rate*(pre+.035));for(let i=from;i<ir.length;i++)ir[i]+=rnd()*Math.exp(-6.91*(i-from)/rate/rt)*.067;
  let energy=0;for(const x of ir)energy+=x*x;const norm=Math.sqrt(energy)||1;for(let i=0;i<ir.length;i++)ir[i]/=norm;return ir;
}
export function validatedAudioPatch(value){
  if(!value||Array.isArray(value)||Object.getPrototypeOf(value)!==Object.prototype)throw Error('Неверные настройки звука');
  const keys=Object.keys(value);if(!keys.length||keys.length>7)throw Error('Неверные настройки звука');
  for(const key of keys)if(!Object.hasOwn(DEFAULT_AUDIO,key)||!(key==='muted'?typeof value[key]==='boolean':Number.isInteger(value[key])&&value[key]>=0&&value[key]<=100))throw Error('Неверные настройки звука');
  return {...value};
}
export function audioLevels(settings=DEFAULT_AUDIO,{speaking=false,playerSpeaking=false,conversation=false,paused=false}={}){
  const level={master:settings.muted?0:settings.master/100};
  for(const b of buses){let n=BUS_MAX[b]*settings[b]/100;
    if(speaking)n*=DUCK[b];
    if(conversation&&b==='music')n*=.62;
    if(playerSpeaking&&b!=='voice')n*=b==='sfx'?.55:.55;
    if(paused&&b!=='voice')n*=b==='sfx'?0:.35;
    level[b]=n;
  }
  return level;
}
const file=(kind,k)=>k?'/audio/'+kind+'-'+k+'.ogg':null;
export function sceneAudio(v,manifest={}){
  const phase=v?.phase||'lobby', intro=v?.introBeat, sid=String(v?.scenario?.id??'');
  const phaseKey=phase==='intro'?'shelter':phase;
  const seasonal=v?.winterCatalog?.scenarios?.[sid]?.music;
  const approvedSeason=Object.values(manifest.scenarioMusic??{}).includes(seasonal)?seasonal:null;
  const key=phase==='intro'&&intro==='catastrophe'?(approvedSeason??manifest.scenarioMusic?.[sid]):manifest.phaseMusic?.[phaseKey];
  return {music:manifest.enabled&&key?file('music',key):null,ambience:null,playerSpeaking:phase==='defense'||(phase==='reveal'&&v.speakerStage==='speaking'),conversation:phase==='discussion',paused:!!v?.paused};
}
const CARD_SOUND=Object.freeze({profession:'profession',occupation:'profession',biology:'biology',bio:'biology',health:'health',hobby:'hobby',inventory:'inventory',baggage:'inventory',fact:'fact',facts:'fact'});
const CARD_SOUNDS=new Set(Object.values(CARD_SOUND));
function abilitySound(event){return ({reveal:'ability-reveal',peek:'ability-private',reserve:'ability-private',reroll:'ability-change',swap:'ability-change',voteBoost:'ability-vote',voteShield:'ability-vote',voteDeflect:'ability-vote',voteCancelBoost:'ability-vote',voteBanBoost:'ability-vote',discover:'ability-reveal'})[event?.effectKind]||null;}
export function eventSfx(old,v,visibleAbility=null){
  if(!old||v?.paused||v?.phase==='defense')return null;
  if(v.phase==='reveal'&&['announcing','speaking'].includes(v.speakerStage)){
    const c=v.lastRevealed?.card;
    if(old.speakerStage==='choose'&&old.activeId===v.activeId&&v.lastRevealed?.playerId===v.activeId&&c?.revealed)return CARD_SOUND[c.categoryId]||'dossier';
    if(v.speakerStage==='speaking')return null;
  }
  if(old.phase!==v.phase&&["vote","runoff","elimination","final"].includes(v.phase))return {vote:"vote",runoff:"tally",elimination:"ballot-close",final:"finale"}[v.phase];
  if(old.gameId===v.gameId&&old.phase==="final"&&v.phase==="final"&&old.plans?.closed===false&&v.plans?.closed&&v.plans.submitted)return "tally";
  if(visibleAbility){const k=abilitySound(visibleAbility);if(k)return k;}
  if(old.gameId!==v.gameId&&v.phase==='intro')return 'door';
  if(old.phase===v.phase&&v.phase==='discussion'&&v.eligible>0&&old.submitted!==v.submitted&&v.eligible===v.submitted)return 'ready';
  if(old.phase===v.phase&&old.introBeat===v.introBeat&&old.phaseId===v.phaseId)return null;
  if(v.phase==='rules')return 'dossier';
  if(v.phase==='intro')return v.introBeat==='shelter'?'door':'dossier';
  return {round:'dossier',reveal:null,discussion:null,vote:'vote',runoff:'tally',elimination:'ballot-close',threat:'door',final:'finale'}[v.phase]||null;
}
// Source gain is measured from decoded originals. Limit peak first; raise quiet
// beds/effects only within a conservative bound, never raise silence.
export function assetGain(buffer,kind){
  let peak=0,sum=0,count=0;
  for(let c=0;c<buffer.numberOfChannels;c++){
    const data=buffer.getChannelData(c);
    for(let i=0;i<data.length;i++){const a=Math.abs(data[i]);peak=Math.max(peak,a);sum+=a*a;count++;}
  }
  const rms=Math.sqrt(sum/Math.max(1,count)), target=kind==='music'?Math.pow(10,-19/20):Math.pow(10,-18/20), limit=kind==='music'?.65:.78;
  if(!peak||rms<.001)return 0;
  return Math.min(2.6,target/rms,limit/peak);
}
const allowedPath=/^\/audio\/(music|amb|sfx)-[a-z0-9-]+\.ogg$/;
function ramp(param,value,time,duration){
  if(typeof param.cancelAndHoldAtTime==='function')param.cancelAndHoldAtTime(time);
  else{const current=param.value;param.cancelScheduledValues(time);param.setValueAtTime(current,time);}
  param.linearRampToValueAtTime(value,time+duration);
}
export function createAudioMixer({Context=globalThis.AudioContext||globalThis.webkitAudioContext,fetchAudio=globalThis.fetch,makeAudio=()=>new Audio(),manifest={},wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
  let ctx=null,master=null,compressor=null,closed=false,settings={...DEFAULT_AUDIO},scene=null,previous=null,voiceOwner=null,voiceSeq=0,sceneSeq=0;
  let cacheBytes=0, sfxActive=null,sfxSeq=0,abilityGame="",playedAbilities=new Set(),verdictTimer=0,voiceMix=null,roomIR=null;
  const sourceGains=new WeakMap();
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
    if(voiceMix&&!voiceMix.fading){const m=voiceMix.wet?voiceRoomMix(settings.voiceSpace):{dry:1,band:0,wet:0,reflection:0};ramp(voiceMix.dry.gain,m.dry,t,duration);if(voiceMix.band)ramp(voiceMix.band.gain,m.band,t,duration);if(voiceMix.wet)ramp(voiceMix.wet.gain,m.wet,t,duration);if(voiceMix.reflection)ramp(voiceMix.reflection.gain,m.reflection,t,duration);}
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
        sourceGains.set(buffer,assetGain(buffer,path.includes('/sfx-')?'sfx':'music'));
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
    ramp(l.current.gain.gain,sourceGains.get(buffer)??0,ctx.currentTime,FADE_MS/1000);fadeTrack(l.tail,FADE_MS/1000);
  }
  function stopSfx(){
    sfxSeq++;
    if(sfxActive){fadeTrack(sfxActive,.025);sfxActive=null;}
  }
  // Card and ability cues describe actual visible events. They must not be
  // silently lost if a previous narrator line is still finishing; the SFX
  // bus already applies an extra -22 dB while voice owns the foreground.
  // These are actual visible public state changes, not chatter cues. Readiness
  // and a completed ballot/verdict must survive a prior optional line fading.
  // The SFX bus remains ducked by 22 dB; no simultaneous foreground effects.
  const publicBeats=new Set(["ready","vote","tally","ballot-close","eliminated","dossier","door","finale"]);
  const allowedDuringVoice=name=>publicBeats.has(name)||CARD_SOUNDS.has(name)||String(name).startsWith("ability-");
  async function playEffect(name){
    if(!name||!ctx||closed||scene?.paused||(scene?.playerSpeaking&&!CARD_SOUNDS.has(name))||(voiceOwner&&!allowedDuringVoice(name))||settings.muted)return;
    stopSfx();const ticket=sfxSeq,st=sceneSeq;
    const buffer=await load(file('sfx',name));
    await wait(50); // previous effect's short fade has ended; never stack effects
    if(!buffer||closed||ticket!==sfxSeq||sceneSeq!==st||scene?.paused||(scene?.playerSpeaking&&!CARD_SOUNDS.has(name))||(voiceOwner&&!allowedDuringVoice(name))||settings.muted)return;
    sfxActive=startBuffer('sfx',buffer,sourceGains.get(buffer)??0);
  }
  function setSettings(patch){const clean=validatedAudioPatch(patch);if(Object.entries(clean).every(([k,v])=>settings[k]===v))return;settings={...settings,...clean};applyLevels(.08);if(settings.muted)stopSfx();}
  async function sync(v,visibleAbilityId=null){
    if(closed||!v?.tv)return;
    if(abilityGame!==v.gameId){abilityGame=v.gameId;playedAbilities.clear();}
    const visibleAbility=visibleAbilityId&&!playedAbilities.has(visibleAbilityId)?v.abilityEvents?.find(e=>e.id===visibleAbilityId):null;
    if(visibleAbility)playedAbilities.add(visibleAbility.id);
    const next=sceneAudio(v,manifest),effect=eventSfx(previous,v,visibleAbility);
    if(v.audioSettings)setSettings(v.audioSettings);
    const changed=!scene||scene.music!==next.music||scene.ambience!==next.ambience||scene.playerSpeaking!==next.playerSpeaking||scene.conversation!==next.conversation||scene.paused!==next.paused;
    const shotChanged=!previous||previous.phaseId!==v.phaseId||previous.gameId!==v.gameId;
    if(shotChanged||changed){sceneSeq++;clearTimeout(verdictTimer);verdictTimer=0;}
    const gen=sceneSeq;scene=next;previous=v;
    if((shotChanged||changed)&&(next.playerSpeaking||next.paused))stopSfx();
    if(!(await ensureRunning())||closed||gen!==sceneSeq)return;
    if(changed&&!voiceOwner)applyLevels(.10);
    else if(changed&&voiceOwner)applyLevels(ATTACK_MS/1000);
    void transition('music',next.music);void transition('ambience',next.ambience);
    if(effect&&manifest.sfxEnabled&&manifest.sfx?.includes(effect)){
      void playEffect(effect);
      if(effect==='ballot-close'&&v.phase==='elimination')verdictTimer=setTimeout(()=>{if(!closed&&gen===sceneSeq&&manifest.sfx?.includes('eliminated'))void playEffect('eliminated');},530);
    }
  }
  function releaseVoice(owner){
    if(voiceOwner!==owner)return;voiceOwner=null;applyLevels(RELEASE_MS/1000);
  }
  function createVoiceElement(){
    const a=makeAudio(),originalPlay=a.play.bind(a),originalPause=a.pause.bind(a);
    const owner=++voiceSeq;let source=null,active=false,serial=0,chain=[],tailTimer=0,fadeTimer=0;
    function wire(){
      source=ctx.createMediaElementSource(a);const dry=ctx.createGain(),sum=ctx.createGain();source.connect(dry);dry.connect(sum);sum.connect(nodes.voice);chain=[dry,sum];let wet=null,band=null,reflection=null;
      try{if(ctx.createConvolver&&ctx.createBuffer&&ctx.createBiquadFilter){
        const filter=(type,hz)=>{const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=hz;chain.push(f);return f;};
        const bh=filter('highpass',250),bl=filter('lowpass',3500),peak=filter('peaking',1600);peak.gain.value=2.4;peak.Q.value=1;band=ctx.createGain();chain.push(band);source.connect(bh);bh.connect(bl);bl.connect(peak);peak.connect(band);band.connect(sum);
        if(!roomIR){roomIR=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*1.252),ctx.sampleRate);for(let c=0;c<2;c++)roomIR.copyToChannel(roomImpulse(ctx.sampleRate,c),c);}
        const hp=filter('highpass',150),lp=filter('lowpass',4900),room=ctx.createConvolver();wet=ctx.createGain();room.normalize=false;room.buffer=roomIR;chain.push(room,wet);sum.connect(hp);hp.connect(lp);lp.connect(room);room.connect(wet);wet.connect(nodes.voice);
        if(ctx.createDelay){const rh=filter('highpass',250),rl=filter('lowpass',3100),delay=ctx.createDelay(.2);delay.delayTime.value=.116;reflection=ctx.createGain();chain.push(delay,reflection);sum.connect(rh);rh.connect(rl);rl.connect(delay);delay.connect(reflection);reflection.connect(nodes.voice);}
      }}catch{for(const n of chain.slice(2))try{n.disconnect();}catch{}chain=chain.slice(0,2);wet=null;band=null;reflection=null;}
      voiceMix={owner,dry,band,wet,reflection};
    }
    const cleanup=()=>{clearTimeout(tailTimer);clearTimeout(fadeTimer);tailTimer=fadeTimer=0;serial++;active=false;if(voiceMix?.owner===owner){for(const k of ['dry','band','wet','reflection'])try{if(voiceMix[k])voiceMix[k].gain.value=0;}catch{}voiceMix=null;}try{source?.disconnect();}catch{}for(const n of chain)try{n.disconnect();}catch{}chain=[];source=null;releaseVoice(owner);};
    // Natural speech ending leaves the room response time to decay. Any explicit
    // pause/cancel still disconnects every node immediately, including tail.
    a.addEventListener('ended',()=>{
      if(!active||voiceMix?.owner!==owner||!voiceMix?.wet||settings.voiceSpace<=0){cleanup();return;}
      fadeTimer=setTimeout(()=>{
        if(voiceMix?.owner!==owner)return;
        const t=ctx.currentTime;
        for(const n of [voiceMix.wet,voiceMix.reflection])if(n)ramp(n.gain,0,t,.14);
      },900);
      tailTimer=setTimeout(cleanup,1040);
    },{once:true});a.addEventListener('error',cleanup,{once:true});
    a.play=async()=>{
      const generation=++serial;if(closed||!(await ensureRunning())||generation!==serial)throw Error('Локальный звук недоступен');
      if(!source)wire();
      voiceOwner=owner;active=true;applyLevels(ATTACK_MS/1000); // current event tail ducks; never start new SFX during speech
      await wait(ATTACK_MS+15);
      if(closed||generation!==serial||!active||voiceOwner!==owner)throw Error('Реплика отменена');
      try{return await originalPlay();}catch(e){cleanup();throw e;}
    };
    a.pause=()=>{cleanup();return originalPause();};
    // A public vote may finish before its optional announcement. Fade that
    // obsolete voice's own graph, never a new cue or a critical card readout.
    a.fadeOut=async(ms=120)=>{
      if(!active||a.paused||a.ended||voiceMix?.owner!==owner)return;
      const mix=voiceMix,duration=Math.max(.06,Math.min(.18,ms/1000)),t=ctx.currentTime;
      mix.fading=true;
      for(const k of ['dry','band','wet','reflection'])if(mix[k])ramp(mix[k].gain,0,t,duration);
      await wait(duration*1000+12);
    };
    return a;
  }
  async function unlock(){
    if(!(await ensureRunning())||closed)return;
    applyLevels(.10);
    if(scene){void transition('music',scene.music);void transition('ambience',scene.ambience);}
  }
  function close(){
    if(closed)return;closed=true;clearTimeout(verdictTimer);abort.abort();stopSfx();for(const l of Object.values(loops)){l.seq++;disconnect(l.current);disconnect(l.tail);}
    cache.clear();pending.clear();cacheBytes=0;voiceOwner=null;
    try{void ctx?.close();}catch{}
  }
  return {sync,setSettings,createVoiceElement,unlock,close,state:()=>({running:ctx?.state==='running',settings:{...settings},levels:audioLevels(settings,{speaking:!!voiceOwner,playerSpeaking:scene?.playerSpeaking,conversation:scene?.conversation,paused:scene?.paused}),scene:{...scene},cacheBytes})};
}

