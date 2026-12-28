/** Original, short mechanical SFX. No music, recordings, network or answer data.
 * TV only: create once, unlock during a host gesture, update with public snapshots.
 */
export type SfxPhase='lobby'|'prompt'|'question'|'answer'|'hint'|'revise'|'reveal'|'score'|'final';
export type SfxCue='startup'|'typing'|'ready'|'tick'|'urgent'|'reveal'|'score'|'victory'|'hint';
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
 return {update,actor,tick,setVisible};
}
/** Aperiodic material impulses, generated locally. No sequenced notes or music.
 * Each waveform is finite and peak-limited. Sample rate is the AudioContext's.
 */
const DURATION:Record<SfxCue,number>={startup:.72,typing:.36,ready:.16,tick:.08,urgent:.10,reveal:.42,score:.52,victory:.80,hint:.24};
export function synthesizeFactorySfx(cue:SfxCue,sampleRate=48000):Float32Array{
 if(!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000)throw Error('Unsupported sample rate');
 const len=Math.ceil(DURATION[cue]*sampleRate),a=new Float32Array(len);
 let seed=([...'rubox:'+cue].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),0x45d9f3b),20261228))>>>0;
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
 }
 // Guaranteed headroom, an exact fade at both edges, no DC or clipping.
 let peak=0;for(let i=0;i<len;i++){const ramp=Math.min(1,i/(.004*sampleRate),(len-1-i)/(.012*sampleRate));a[i]*=Math.max(0,ramp);peak=Math.max(peak,Math.abs(a[i]));}
 if(peak>.60)for(let i=0;i<len;i++)a[i]*=.60/peak;
 return a;
}
const PREF='rubox.na-glaz.sfx';
function preferences(){try{const p=JSON.parse(localStorage.getItem(PREF)||'{}');return {muted:p.muted===true,volume:typeof p.volume==='number'&&Number.isFinite(p.volume)?clamp(p.volume,0,1):.68};}catch{return {muted:false,volume:.68};}}
export function createFactorySfx(options:{enabled?:boolean;volume?:number}={}){
 const pref=preferences(),gate=createSfxGate(),buffers=new Map<SfxCue,AudioBuffer>();
 let context:AudioContext|undefined,master:GainNode|undefined,timer:ReturnType<typeof setInterval>|undefined,muted=options.enabled===false||pref.muted,volume=clamp(Number.isFinite(options.volume)?options.volume!:pref.volume,0,1),dead=false,visible=typeof document==='undefined'||!document.hidden,unlocked=false,played=0,suppressed=0,lastTyping=-Infinity;
 const voices=new Set<AudioBufferSourceNode>();gate.setVisible(visible);
 function persist(){try{localStorage.setItem(PREF,JSON.stringify({muted,volume}));}catch{/* preferences are optional */}}
 function stop(){for(const voice of voices){try{voice.stop();}catch{}voice.disconnect();}voices.clear();}
 function gain(){if(master&&context){master.gain.cancelScheduledValues(context.currentTime);master.gain.setTargetAtTime(muted||!visible?0:.30*volume,context.currentTime,.012);}}
 function play(cue:SfxCue){
  if(dead||!visible||muted||!unlocked||!context||context.state!=='running'||!master){suppressed++;return;}
  if(cue==='typing'){const now=performance.now();if(now-lastTyping<155){suppressed++;return;}lastTyping=now;}
  // Four peak-limited voices at master <=.30 cannot exceed .72 even coherently.
  if(voices.size>=4){if(cue==='typing'||cue==='tick'){suppressed++;return;}const oldest=voices.values().next().value as AudioBufferSourceNode|undefined;if(oldest){try{oldest.stop();}catch{}oldest.disconnect();voices.delete(oldest);}}
  try{let b=buffers.get(cue);if(!b){const data=synthesizeFactorySfx(cue,context.sampleRate);b=context.createBuffer(1,data.length,context.sampleRate);b.getChannelData(0).set(data);buffers.set(cue,b);}
   const src=context.createBufferSource();src.buffer=b;src.connect(master);voices.add(src);src.onended=()=>{src.disconnect();voices.delete(src);};src.start();played++;
  }catch{suppressed++;}
 }
 const emit=(e:SfxEvent|undefined)=>{if(e)play(e.cue);};
 function setVisible(v:boolean){visible=v;gate.setVisible(v);if(!v)stop();gain();}
 const visibility=()=>setVisible(!document.hidden);
 if(typeof document!=='undefined')document.addEventListener('visibilitychange',visibility);
 async function unlock(){
  if(dead)return false;
  try{if(!context){const C=globalThis.AudioContext||(globalThis as typeof globalThis & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!C)return false;context=new C();master=context.createGain();master.gain.value=muted||!visible?0:.30*volume;master.connect(context.destination);}
   if(context.state!=='running')await context.resume();
   if(dead||context.state!=='running')return false;
   if(!unlocked){unlocked=true;play('startup');}
   if(!timer)timer=setInterval(()=>emit(gate.tick()),100);
   return true;
  }catch{return false;}
 }
 function setMuted(v:boolean){muted=v;persist();if(v)stop();gain();}
 function setVolume(v:number){if(!Number.isFinite(v))return;volume=clamp(v,0,1);persist();gain();}
 function dispose(){if(dead)return;dead=true;stop();if(timer)clearInterval(timer);if(typeof document!=='undefined')document.removeEventListener('visibilitychange',visibility);master?.disconnect();if(context&&context.state!=='closed')void context.close().catch(()=>{});buffers.clear();}
 return {unlock,setState:(v:SfxView)=>gate.update(v).forEach(emit),actorStage:(id:string,stage:'typing'|'ready')=>emit(gate.actor(id,stage)),setVisible,setMuted,isMuted:()=>muted,setVolume,dispose,diagnostics:()=>({muted,volume,unlocked,visible,played,suppressed,voices:voices.size,state:context?.state||'uninitialized'})};
}
