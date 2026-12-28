/** Original, short mechanical SFX. No music, recordings, network or answer data.
 * TV only: create once, unlock during a host gesture, update with public snapshots.
 */
export type SfxPhase='lobby'|'prompt'|'question'|'answer'|'hint'|'revise'|'reveal'|'score'|'final';
export type SfxCue='startup'|'typing'|'ready'|'tick'|'urgent'|'reveal'|'score'|'victory'|'hint'|'foot-left'|'foot-right'|'ui-press'|'ui-back'|'ui-accepted'|'ui-rejected';
export type SfxBus='room'|'machinery'|'foley'|'ui'|'countdown'|'results';
export type BedLayer='room'|'machinery';
export interface SfxView {gameEpoch?:string;phase:SfxPhase;phaseId?:string|number;round?:number;roundKind?:string;revision?:number;resync?:boolean;deadlineAt?:number|null;players?:ReadonlyArray<{id:string;submitted?:boolean;ready?:boolean}>}
export interface SfxEvent {key:string;cue:SfxCue}
const INPUT=new Set<SfxPhase>(['prompt','revise','question','answer']);
const positive=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>0;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const phaseKey=(v:SfxView)=>`${v.gameEpoch||'lobby'}|${v.phase}|${String(v.phaseId??v.round??'')}`;
const cueFor=(p:SfxPhase):SfxCue|undefined=>p==='hint'?'hint':p==='reveal'?'reveal':p==='score'?'score':p==='final'?'victory':undefined;
/** Pure event gate: consumes events even when inaudible, so no queue/replay. */
export function createSfxGate(){
 let current:SfxView|undefined,key='',seen=new Set<string>(),visible=true,maxRevision=-1,tickLeft=Infinity,allowActor=true,actorKey='',actorSeen=new Set<string>();
 function mark(k:string,cue:SfxCue,allowed=true):SfxEvent|undefined{
  if(seen.has(k))return;seen.add(k);return allowed&&visible?{key:k,cue}:undefined;
 }
 function baseline(v:SfxView,now:number){
  for(const p of v.players||[]){if(p.submitted){actorSeen.add(actorKey+'|typing|'+p.id);actorSeen.add(actorKey+'|ready|'+p.id);}if(p.ready)seen.add(key+'|ready|'+p.id);}
  if(positive(v.deadlineAt))tickLeft=Math.ceil((v.deadlineAt-now)/1000);
  seen.add(key+'|phase');allowActor=false;
 }
 function update(v:SfxView,now=Date.now()):SfxEvent[]{
  if(!v||!v.phase)return [];
  const n=phaseKey(v),changed=key!==n,old=current;
  // A resync or different epoch may legitimately restart revision numbering.
  if(!v.resync&&old&&v.gameEpoch===old.gameEpoch&&typeof v.revision==='number'&&v.revision<maxRevision)return [];
  if(changed){key=n;seen=new Set();tickLeft=Infinity;allowActor=true;if(INPUT.has(v.phase)){actorKey=n;actorSeen=new Set();}else if(old?.gameEpoch!==v.gameEpoch||v.phase==='lobby'){actorKey='';actorSeen=new Set();}}
  if(typeof v.revision==='number')maxRevision=v.resync||old?.gameEpoch!==v.gameEpoch?v.revision:Math.max(v.revision,maxRevision);
  current=v;
  if(!old||v.resync||!visible){baseline(v,now);return [];}
  allowActor=true;
  const events:SfxEvent[]=[];
  if(changed){
   const cue=cueFor(v.phase);
   if(cue){const e=mark(key+'|phase',cue);if(e)events.push(e);}
   // Never schedule missed second-boundary ticks when joining a phase late.
   if(positive(v.deadlineAt))tickLeft=Math.ceil((v.deadlineAt-now)/1000)+1;
  }
  if(v.phase==='lobby'){
   const prev=new Map((old.players||[]).map(p=>[p.id,p.ready]));
   for(const p of v.players||[]){if(p.ready&&!prev.get(p.id)){const e=mark(key+'|ready|'+p.id,'ready');if(e)events.push(e);}}
  }
  return events;
 }
 function actor(id:string,stage:'typing'|'ready'):SfxEvent|undefined{
  if(!current||!actorKey||!allowActor||!current.players?.some(p=>p.id===id&&p.submitted)||!['prompt','revise','question','answer','hint','reveal'].includes(current.phase))return;
  const k=actorKey+'|'+stage+'|'+id;if(actorSeen.has(k))return;actorSeen.add(k);return visible?{key:k,cue:stage}:undefined;
 }
 function tick(now=Date.now()):SfxEvent|undefined{
  if(!current||!INPUT.has(current.phase)||!positive(current.deadlineAt))return;
  const left=Math.ceil((current.deadlineAt-now)/1000);
  if(left>5||left<=0||left>=tickLeft)return;
  tickLeft=left;return mark(key+'|tick|'+left,left<=2?'urgent':'tick');
 }
 function setVisible(v:boolean,now=Date.now()){if(visible===v)return;visible=v;if(current)baseline(current,now);}
 return {update,actor,tick,setVisible,allowsMotion:(id:string)=>!!current&&!!actorKey&&allowActor&&visible&&['prompt','revise','question','answer','hint','reveal'].includes(current.phase)&&!!current.players?.some(p=>p.id===id&&p.submitted),motionKey:()=>actorKey,phase:()=>current?.phase};
}
/** Aperiodic material impulses, generated locally. No sequenced notes or music.
 * Each waveform is finite and peak-limited. Sample rate is the AudioContext's.
 */
const DURATION:Record<SfxCue,number>={startup:.72,typing:.36,ready:.16,tick:.08,urgent:.10,reveal:.42,score:.52,victory:.80,hint:.24,'foot-left':.13,'foot-right':.13,'ui-press':.065,'ui-back':.09,'ui-accepted':.13,'ui-rejected':.15};
export function synthesizeFactorySfx(cue:SfxCue,sampleRate=48000,variation=0):Float32Array{
 if(!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000)throw Error('Unsupported sample rate');
 const len=Math.ceil(DURATION[cue]*sampleRate),a=new Float32Array(len);
 let seed=([...'rubox:'+cue].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),0x45d9f3b),20261228^((Math.trunc(variation)||0)*0x9e3779b9)))>>>0;
 const noise=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/2147483648-1;};
 const impulse=(start:number,duration:number,amp:number,cutoff:number,rough=.4)=>{
  const begin=Math.floor(start*sampleRate),end=Math.min(len,begin+Math.ceil(duration*sampleRate));
  let prev=0,low=0;const k=1-Math.exp(-2*Math.PI*cutoff/sampleRate);
  for(let i=begin;i<end;i++){const t=(i-begin)/sampleRate,raw=noise();low+=k*(raw-low);const high=raw-prev;prev=raw;
   const attack=Math.min(1,t/.0018),tail=Math.exp(-t/(duration*.17));
   a[i]+=amp*attack*tail*(low*(1-rough)+high*.43*rough);
  }
 };
 const air=(start:number,duration:number,amp:number,from:number,to:number)=>{
  const b=Math.floor(start*sampleRate),e=Math.min(len,b+Math.ceil(duration*sampleRate));let lp=0,lp2=0;
  for(let i=b;i<e;i++){const t=(i-b)/sampleRate,u=t/duration,c=from+(to-from)*u,k=1-Math.exp(-2*Math.PI*c/sampleRate);lp+=k*(noise()-lp);lp2+=.08*(lp-lp2);
   a[i]+=amp*Math.sin(Math.PI*u)**2*(lp-lp2*0.55);}
 };
 switch(cue){
  case 'startup':air(0,.61,.32,160,970);impulse(.04,.16,.68,260,.18);impulse(.47,.13,.43,1850,.55);break;
  case 'typing':for(const [i,t] of [.012,.086,.165,.266].entries()){impulse(t,.05,.65-(i%2)*.12,2300+(i%2)*420,.75);impulse(t+.006,.04,.22,405,.16);}break;
  case 'ready':impulse(.002,.09,.75,2100,.45);impulse(.042,.10,.46,680,.15);break;
  case 'tick':impulse(.002,.065,.63,1900,.7);break;
  case 'urgent':impulse(.002,.073,.74,2900,.8);impulse(.028,.052,.28,850,.24);break;
  case 'hint':air(0,.20,.53,320,3500);impulse(.125,.075,.42,1400,.67);break;
  case 'reveal':air(0,.27,.68,260,4200);impulse(.255,.12,.87,1250,.19);impulse(.279,.11,.44,280,.13);break;
  case 'score':for(const [i,t] of [.00,.085,.170,.255,.340].entries())impulse(t,.075,.55+(i===4?.14:0),1600,.6);impulse(.403,.11,.48,350,.16);break;
  case 'victory':air(0,.58,.54,750,4500);impulse(.21,.21,.78,410,.13);impulse(.36,.14,.56,2800,.55);impulse(.51,.21,.72,610,.19);break;
  case 'foot-left':impulse(.004,.099,.60,190,.18);impulse(.016,.09,.38,1650,.36);break;
  case 'foot-right':impulse(.004,.104,.57,220,.15);impulse(.014,.09,.38,1280,.38);break;
  case 'ui-press':impulse(.003,.060,.51,1800,.62);break;
  case 'ui-back':impulse(.002,.070,.46,950,.45);break;
  case 'ui-accepted':impulse(.003,.095,.64,1900,.56);impulse(.036,.073,.22,480,.18);break;
  case 'ui-rejected':impulse(.002,.09,.50,420,.15);impulse(.052,.09,.34,680,.24);break;
 }
 // Guaranteed headroom, an exact fade at both edges, no DC or clipping.
 let peak=0;for(let i=0;i<len;i++){const ramp=Math.min(1,i/(.004*sampleRate),(len-1-i)/(.012*sampleRate));a[i]*=Math.max(0,ramp);peak=Math.max(peak,Math.abs(a[i]));}
 if(peak>.60)for(let i=0;i<len;i++)a[i]*=.60/peak;
 return a;
}
/** Seam-safe, quiet loops: filtered aperiodic noise; no music. */
export function synthesizeFactoryBed(layer:BedLayer,sampleRate=48000,duration=4):Float32Array{
 if(!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000||!Number.isFinite(duration)||duration<1||duration>12)throw Error('Unsupported bed format');
 const n=Math.floor(sampleRate*duration),fade=Math.floor(sampleRate*.09),raw=new Float32Array(n+fade);
 let seed=layer==='room'?0x1289bfe:0x79a5122,slow=0,mid=0,rumble=0;
 const k=(f:number)=>1-Math.exp(-2*Math.PI*f/sampleRate),k1=k(110),k2=k(layer==='room'?480:1450),k3=k(45);
 for(let i=0;i<raw.length;i++){
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;const noise=(seed>>>0)/2147483648-1,t=i/sampleRate;
  slow+=k1*(noise-slow);mid+=k2*(noise-mid);rumble+=k3*(noise-rumble);
  raw[i]=layer==='room'?(.37*slow+.13*mid-.30*rumble):(.30*slow+.22*(mid-slow))*(.84+.16*Math.sin(t*2*Math.PI*.71));
 }
 const out=raw.slice(0,n);for(let i=0;i<fade;i++){const u=i/(fade-1);out[i]=raw[n+i]*(1-u)+raw[i]*u;}
 let mean=0;for(const x of out)mean+=x;mean/=n;let peak=0;for(let i=0;i<n;i++){out[i]-=mean;peak=Math.max(peak,Math.abs(out[i]));}
 if(peak>.25)for(let i=0;i<n;i++)out[i]*=.25/peak;return out;
}
const BUS:Record<SfxCue,SfxBus>={startup:'machinery',typing:'foley',ready:'ui',tick:'countdown',urgent:'countdown',reveal:'results',score:'results',victory:'results',hint:'results','foot-left':'foley','foot-right':'foley','ui-press':'ui','ui-back':'ui','ui-accepted':'ui','ui-rejected':'ui'};
export const FACTORY_BUS_LEVELS:Record<SfxBus,number>={room:.36,machinery:.36,foley:.72,ui:.82,countdown:.86,results:.96};
export const FACTORY_MASTER_LEVEL=.46;
export const FACTORY_BED_LEVELS=(phase:SfxPhase):{room:number;machinery:number}=>phase==='lobby'?{room:0,machinery:0}:phase==='reveal'?{room:.27,machinery:.20}:phase==='score'||phase==='final'?{room:.42,machinery:.16}:phase==='hint'?{room:.45,machinery:.46}:{room:.62,machinery:.72};
const PRIORITY=(cue:SfxCue)=>cue==='reveal'||cue==='victory'?5:cue==='score'||cue==='hint'?4:cue==='urgent'||cue==='tick'?3:cue==='ready'||cue.startsWith('ui-')?2:cue==='typing'||cue==='startup'?1:0;
const PREF='rubox.na-glaz.sfx';
function preferences(){try{const p=JSON.parse(localStorage.getItem(PREF)||'{}');return {muted:p.muted===true,volume:typeof p.volume==='number'&&Number.isFinite(p.volume)?clamp(p.volume,0,1):.78};}catch{return {muted:false,volume:.78};}}
type Voice={source:AudioBufferSourceNode;nodes:AudioNode[];cue:SfxCue;priority:number};
type Bed={source:AudioBufferSourceNode;gain:GainNode};
export function createFactorySfx(options:{enabled?:boolean;volume?:number}={}){
 const pref=preferences(),gate=createSfxGate(),buffers=new Map<string,AudioBuffer>(),beds=new Map<BedLayer,Bed>(),buses=new Map<SfxBus,GainNode>();
 let context:AudioContext|undefined,master:GainNode|undefined,limiter:DynamicsCompressorNode|undefined,filter:BiquadFilterNode|undefined,timer:ReturnType<typeof setInterval>|undefined,muted=options.enabled===false||pref.muted,volume=clamp(Number.isFinite(options.volume)?options.volume!:pref.volume,0,1),dead=false,visible=typeof document==='undefined'||!document.hidden,active=true,phase:SfxPhase='lobby',unlocked=false,played=0,suppressed=0,lastTyping=-Infinity,lastFoot=-Infinity,lastUi=-Infinity,sequence=0,duckUntil=0,duckTimer:ReturnType<typeof setTimeout>|undefined;
 const voices=new Set<Voice>(),motions=new Map<string,{key:string;stage:string;distance:number;step:number;last:number}>(),uiKeys=new Set<string>();
 const counts:Record<SfxBus,number>={room:0,machinery:0,foley:0,ui:0,countdown:0,results:0};gate.setVisible(visible);
 function persist(){try{localStorage.setItem(PREF,JSON.stringify({muted,volume}));}catch{}}
 function remove(v:Voice){try{v.source.stop();}catch{}for(const n of v.nodes)try{n.disconnect();}catch{}voices.delete(v);}
 function stop(){for(const v of voices)remove(v);}
 function clearBeds(){for(const b of beds.values()){try{b.source.stop();}catch{}b.source.disconnect();b.gain.disconnect();}beds.clear();}
 function gain(){if(master&&context){master.gain.cancelScheduledValues(context.currentTime);master.gain.setTargetAtTime(muted||!visible||!active?0:FACTORY_MASTER_LEVEL*volume,context.currentTime,.018);}}
 function canPlay(){return !dead&&visible&&active&&!muted&&unlocked&&context?.state==='running'&&!!master;}
 function bedSync(){
  if(!canPlay()||phase==='lobby'){clearBeds();return;}const ctx=context!,target=FACTORY_BED_LEVELS(phase),duck=performance.now()<duckUntil ? .35 : 1;
  for(const name of ['room','machinery']as const){let bed=beds.get(name);if(!bed){try{const data=synthesizeFactoryBed(name,ctx.sampleRate),buf=ctx.createBuffer(1,data.length,ctx.sampleRate);buf.getChannelData(0).set(data);const source=ctx.createBufferSource(),g=ctx.createGain();g.gain.value=0;source.buffer=buf;source.loop=true;source.connect(g);g.connect(buses.get(name)!);source.start();bed={source,gain:g};beds.set(name,bed);}catch{continue;}}bed.gain.gain.cancelScheduledValues(ctx.currentTime);bed.gain.gain.setTargetAtTime(target[name]*duck,ctx.currentTime,.30);}
 }
 function duck(){duckUntil=performance.now()+850;if(duckTimer)clearTimeout(duckTimer);bedSync();duckTimer=setTimeout(()=>{duckUntil=0;bedSync();},870);}
 function play(cue:SfxCue,worldX=0,variant?:number){
  if(!canPlay()){suppressed++;return;}
  const now=performance.now(),bus=BUS[cue];
  if(cue==='typing'){if(now-lastTyping<145){suppressed++;return;}lastTyping=now;}
  if(cue.startsWith('foot-')){if(now-lastFoot<62){suppressed++;return;}lastFoot=now;}
  if(cue.startsWith('ui-')){if(now-lastUi<52){suppressed++;return;}lastUi=now;}
  const priority=PRIORITY(cue),same=[...voices].filter(v=>BUS[v.cue]===bus);
  if((bus==='foley'&&same.length>=3)||(bus==='ui'&&same.length>=2)||voices.size>=7){
   const pool=(bus==='foley'&&same.length>=3||bus==='ui'&&same.length>=2)?same:[...voices];const weakest=pool.sort((a,b)=>a.priority-b.priority)[0];if(!weakest||weakest.priority>priority||(weakest.priority===priority&&priority<=1)){suppressed++;return;}remove(weakest);
  }
  try{
   const ctx=context!,v=variant??(sequence++%4),id=cue+'|'+v;let b=buffers.get(id);
   if(!b){const data=synthesizeFactorySfx(cue,ctx.sampleRate,v);b=ctx.createBuffer(1,data.length,ctx.sampleRate);b.getChannelData(0).set(data);buffers.set(id,b);}
   const src=ctx.createBufferSource(),g=ctx.createGain(),nodes:AudioNode[]=[src,g];src.buffer=b;g.gain.value=cue.startsWith('foot-')?.62:1;src.connect(g);
   if(typeof ctx.createStereoPanner==='function'){const pan=ctx.createStereoPanner();pan.pan.value=clamp(Number.isFinite(worldX)?worldX/11:0,-.72,.72);g.connect(pan);pan.connect(buses.get(bus)!);nodes.push(pan);}else g.connect(buses.get(bus)!);
   const voice:Voice={source:src,nodes,cue,priority};voices.add(voice);src.onended=()=>{for(const n of nodes)n.disconnect();voices.delete(voice);};src.start();played++;counts[bus]++;if(bus==='results')duck();
  }catch{suppressed++;}
 }
 const emit=(e:SfxEvent|undefined,x=0)=>{if(e)play(e.cue,x);};
 function setVisible(v:boolean){visible=v;gate.setVisible(v);if(!v){stop();clearBeds();motions.clear();}gain();if(v)bedSync();}
 const visibility=()=>setVisible(!document.hidden);
 if(typeof document!=='undefined')document.addEventListener('visibilitychange',visibility);
 async function unlock(){
  if(dead)return false;
  try{
   if(!context){const C=globalThis.AudioContext||(globalThis as typeof globalThis & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!C)return false;
    context=new C();master=context.createGain();master.gain.value=muted||!visible||!active?0:FACTORY_MASTER_LEVEL*volume;
    filter=context.createBiquadFilter();filter.type='highpass';filter.frequency.value=55;filter.Q.value=.707;
    limiter=context.createDynamicsCompressor();limiter.threshold.value=-12;limiter.knee.value=6;limiter.ratio.value=12;limiter.attack.value=.003;limiter.release.value=.13;
    for(const name of Object.keys(FACTORY_BUS_LEVELS)as SfxBus[]){const node=context.createGain();node.gain.value=FACTORY_BUS_LEVELS[name];node.connect(filter);buses.set(name,node);}filter.connect(master);master.connect(limiter);limiter.connect(context.destination);
   }
   if(context.state!=='running')await context.resume();
   if(dead||context.state!=='running')return false;
   if(!unlocked){unlocked=true;play('startup');}
   if(!timer)timer=setInterval(()=>emit(gate.tick()),100);
   bedSync();return true;
  }catch{return false;}
 }
 function setState(v:SfxView){const before=gate.motionKey();gate.update(v).forEach(e=>emit(e));const next=gate.phase();if(v.resync||gate.motionKey()!==before)motions.clear();if(next&&(phase!==next||v.resync)){phase=next;bedSync();}}
 function actorStage(id:string,stage:'typing'|'ready',worldX=0){emit(gate.actor(id,stage),worldX);}
 function actorMotion(id:string,stage:'walk'|'leaving',distance:number,worldX=0){
  if(!Number.isFinite(distance)||distance<0||!gate.allowsMotion(id))return;
  const key=gate.motionKey(),old=motions.get(id);const stride=.52;
  if(!old||old.key!==key||old.stage!==stage||distance<old.distance){motions.set(id,{key,stage,distance,step:Math.floor(distance/stride),last:0});return;}
  old.distance=distance;const n=Math.floor(distance/stride);if(n<=old.step)return;old.step=n;
  // At most one step for a delayed/large frame, never catch-up bursts.
  const now=performance.now();if(now-old.last<115)return;old.last=now;play(n%2?'foot-left':'foot-right',worldX,n%4);
 }
 function ui(cue:'press'|'back'|'accepted'|'rejected',eventId?:string){if(eventId){if(uiKeys.has(eventId))return;uiKeys.add(eventId);if(uiKeys.size>128)uiKeys.delete(uiKeys.values().next().value!);}play(('ui-'+cue)as SfxCue);}
 function setMuted(v:boolean){muted=v;persist();if(v){stop();clearBeds();}gain();if(!v)bedSync();}
 function setVolume(v:number){if(!Number.isFinite(v))return;volume=clamp(v,0,1);persist();gain();}
 function setActive(v:boolean){active=v;if(!v){stop();clearBeds();motions.clear();}gain();if(v)bedSync();}
 function dispose(){if(dead)return;dead=true;stop();clearBeds();if(timer)clearInterval(timer);if(duckTimer)clearTimeout(duckTimer);if(typeof document!=='undefined')document.removeEventListener('visibilitychange',visibility);for(const n of buses.values())n.disconnect();buses.clear();filter?.disconnect();master?.disconnect();limiter?.disconnect();if(context&&context.state!=='closed')void context.close().catch(()=>{});buffers.clear();}
 return {unlock,setState,actorStage,actorMotion,ui,setActive,setVisible,setMuted,isMuted:()=>muted,setVolume,dispose,diagnostics:()=>({muted,volume,unlocked,visible,active,phase,played,suppressed,voices:voices.size,beds:beds.size,counts:{...counts},state:context?.state||'uninitialized'})};
}
