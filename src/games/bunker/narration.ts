import {narrationCues,narrationAbilityCues,type NarrationView,type NarrationCue} from './narration-text';
type Credential={code:string;token:string};
export class Narration{
 private audio:HTMLAudioElement|null=null;private request:AbortController|null=null;private objectUrl='';private serial=0;private eventKey='';private unlocked=false;private status='';private muted=false;private volume=.8;private finishCurrent:(()=>void)|null=null;private pendingCues:NarrationCue[]=[];private seenAbilities=new Set<string>();
 constructor(){try{const p=JSON.parse(localStorage.getItem('rubox-bunker-narration')||'{}');this.muted=p.muted===true;this.volume=Number.isFinite(p.volume)?Math.max(0,Math.min(1,p.volume)):.8}catch{}document.addEventListener('visibilitychange',this.visibility)}
 private visibility=()=>{if(document.hidden)this.cancel()};
 private persist(){try{localStorage.setItem('rubox-bunker-narration',JSON.stringify({muted:this.muted,volume:this.volume}))}catch{}}
 unlock(){this.unlocked=true}
 isMuted(){return this.muted}
 getVolume(){return this.volume}
 getStatus(){return this.status}
 setMuted(m:boolean){this.muted=m;this.persist();if(m)this.cancel();else this.unlock()}
 setVolume(v:number){if(!Number.isFinite(v))return;this.volume=Math.max(0,Math.min(1,v));this.persist();if(this.audio)this.audio.volume=this.volume}
 private cleanup(){if(this.audio){this.audio.pause();this.audio.src='';this.audio=null}if(this.objectUrl){URL.revokeObjectURL(this.objectUrl);this.objectUrl=''}}
 private cancel(){this.serial++;this.pendingCues=[];this.request?.abort();this.request=null;this.finishCurrent?.();this.finishCurrent=null;this.cleanup();try{speechSynthesis.cancel()}catch{}this.status=''}
 reset(){this.cancel();this.eventKey='';this.seenAbilities.clear()}
 dispose(){this.reset();document.removeEventListener('visibilitychange',this.visibility)}
 update(v:NarrationView|undefined,c:Credential|null,resync=false){
  if(!v||!c){this.reset();return}const key=v.gameId+':'+v.phaseId;
  if(v.paused){this.cancel();this.eventKey=key;return}
  const changed=key!==this.eventKey;if(changed){this.cancel();this.eventKey=key;this.seenAbilities.clear()}
  const abilityEvents=narrationAbilityCues(v);const newAbilityCues=abilityEvents.filter(e=>!this.seenAbilities.has(e.eventId));for(const e of newAbilityCues)this.seenAbilities.add(e.eventId);
  if(resync||!this.unlocked||this.muted||document.hidden)return;
  const cues=[...(changed?narrationCues(v).filter(cue=>!cue.id.startsWith('ability-')):[]),...newAbilityCues.map(e=>e.cue)];if(!cues.length)return;
  this.pendingCues.push(...cues);if(this.request)return;const serial=this.serial,controller=new AbortController();this.request=controller;void this.run(c,v.phaseId,serial,controller)
 }
 private current(serial:number,controller:AbortController){return serial===this.serial&&!controller.signal.aborted&&!this.muted&&!document.hidden}
 private async run(c:Credential,phaseId:string,serial:number,controller:AbortController){while(this.pendingCues.length&&this.current(serial,controller)){const cue=this.pendingCues.shift()!;await this.play(c,phaseId,cue,serial,controller)}if(this.current(serial,controller)){this.request=null;this.finishCurrent=null}}
 private async play(c:Credential,phaseId:string,cue:NarrationCue,serial:number,controller:AbortController){try{const url='/api/voice?code='+encodeURIComponent(c.code)+'&phaseId='+encodeURIComponent(phaseId)+'&cue='+encodeURIComponent(cue.id);const r=await fetch(url,{headers:{Authorization:'Bearer '+c.token},signal:controller.signal});if(!r.ok)throw Error('voice unavailable');const blob=await r.blob();if(!this.current(serial,controller))return;this.objectUrl=URL.createObjectURL(blob);const a=new Audio(this.objectUrl);this.audio=a;a.volume=this.volume;this.status='Запись';await new Promise<void>((resolve,reject)=>{this.finishCurrent=resolve;a.onended=()=>resolve();a.onerror=()=>reject(Error('audio'));a.play().catch(reject)});if(this.current(serial,controller)){this.cleanup();this.finishCurrent=null;this.status=''}return}catch{if(!this.current(serial,controller))return;this.cleanup();this.finishCurrent=null}
  // Offline only: never choose a network-backed system voice.
  try{const synth=window.speechSynthesis,voice=synth.getVoices().find(v=>v.localService&&/^ru(?:-|$)/i.test(v.lang));if(!voice){this.status='Русский локальный голос недоступен';return}const u=new SpeechSynthesisUtterance(cue.text);u.voice=voice;u.lang=voice.lang;u.rate=1;u.volume=this.volume;this.status='Локальный голос';await new Promise<void>(resolve=>{this.finishCurrent=resolve;u.onend=()=>resolve();u.onerror=()=>resolve();synth.speak(u)});if(this.current(serial,controller)){this.finishCurrent=null;this.status=''}}catch{this.status='Озвучка недоступна'}
 }
}
