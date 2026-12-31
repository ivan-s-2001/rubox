// A presentation receipt, never a game timer. Only exact current local TV audio
// may acknowledge playback; unknown, stale and duplicate events cannot stop
// another cue. Explicit user skip remains available at every active cue.
export function createVoiceGate({now=Date.now,loadTimeoutMs=12000,startTimeoutMs=7000,tailGraceMs=3500}={}){
 let active=null,revision=0;
 const update=()=>{revision++;};
 function begin(cue,offered){
  active={id:cue.id,phaseId:cue.phaseId,key:cue.cueKey,state:offered?'waiting':'done',at:now(),readyAt:null,mediaId:null,durationMs:null,startedAt:null,playbackId:null,restarts:0,reason:offered?null:'unavailable'};update();
 }
 function clear(){if(active){active=null;update();}}
 function finish(reason){if(!active||active.state==='done')return null;active.state='done';active.reason=reason;update();return {...active};}
 function snapshot(phaseId){const a=active&&active.phaseId===phaseId?active:null;return {state:a?.state??'none',cueId:a?.id??null,active:!!a&&a.state!=='done',canSkip:!!a&&a.state!=='done',phaseId,revision,reason:a?.state==='done'?a.reason:null};}
 function tick(phaseId,status,duration){
  if(!active)return null;if(active.phaseId!==phaseId){clear();return null;}if(active.state==='done')return null;
  if(!status?.enabled||!status?.available||['error','caption','off'].includes(status.state))return finish('unavailable');
  const t=now();
  if(status.state==='ready'&&status.cueId===active.id&&status.phaseId===active.phaseId&&status.mediaId){
   if(active.mediaId!==status.mediaId){active.mediaId=status.mediaId;active.readyAt=t;active.durationMs=duration;update();}
   if(active.state==='waiting'&&t-active.readyAt>=startTimeoutMs)return finish('no-playback');
  }else if(active.state==='waiting'&&t-active.at>=loadTimeoutMs)return finish('unavailable');
  if(active.state==='playing'&&t-active.startedAt>=Math.max(3000,(active.durationMs??120000)+tailGraceMs))return finish('playback-timeout');
  return null;
 }
 function ack(message,phaseId,status,duration){
  if(!active||active.state==='done'||!message||!['started','ended','error'].includes(message.event)||message.cueId!==active.id||message.phaseId!==phaseId||phaseId!==active.phaseId||message.mediaId!==status?.mediaId||message.cueId!==status?.cueId||status?.phaseId!==phaseId||status?.state!=='ready'||status?.enabled!==true)return {ok:false,done:null};
  // An opaque Audio-element instance differentiates a real TV reload from
  // duplicate network receipts. Legacy test/operator clients without an ID
  // retain the original one-playback behavior.
  const playbackId=message.playbackId??null;
  if(playbackId!==null&&(typeof playbackId!=='string'||!/^[-a-zA-Z0-9_]{1,64}$/.test(playbackId)))return {ok:false,done:null};
  const t=now();if(active.mediaId!==message.mediaId){active.mediaId=message.mediaId;active.readyAt=t;active.durationMs=duration;update();}
  if(message.event==='started'){
   if(active.state==='playing'){
    if(active.playbackId===playbackId)return {ok:true,done:null};
    if(!active.playbackId||!playbackId||active.restarts>=1)return {ok:false,done:null};
    active.restarts++;active.playbackId=playbackId;active.startedAt=t;update();return {ok:true,done:null};
   }
   active.state='playing';active.playbackId=playbackId;active.startedAt=t;update();return {ok:true,done:null};
  }
  if(active.state==='playing'&&active.playbackId!==playbackId)return {ok:false,done:null};
  if(message.event==='error')return {ok:true,done:finish('unavailable')};
  if(active.state!=='playing'||t-active.startedAt<Math.max(0,(active.durationMs??0)-250))return {ok:false,done:null};
  return {ok:true,done:finish('ended')};
 }
 return {begin,clear,snapshot,tick,ack,current:()=>active?{...active}:null};
}
