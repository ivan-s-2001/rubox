/** Only original pre-rendered voice clips from a local optional manifest. */
export function cueFor(s,previous){
 if(!previous||s.phaseId===previous.phaseId)return null;
 if(s.phase==="lobby")return previous.phase==="final"&&previous.game?{game:previous.game.id,event:"return"}:null;
 const game=s.game?.id;if(!game)return null;
 let event=null;
 if(game==="word-remix"){
 const w=s.wordRemix;if(!w)return null;
 if(s.phase==="briefing")event="story-intro";
 else if(s.phase==="roundIntro")event=w.round===3?"round-final":w.round===2?"round-next":"intro";
 else if(s.phase==="composeIntro")event=w.isReport?"report-compose":"compose";
 else if(s.phase==="voteIntro")event="vote";
 else if(s.phase==="letter")return {game,event:"prompt",prompt:w.prompt};
 else if(s.phase==="vote"&&!w.isReport&&w.duel>1&&w.duel%3===1)event="duel";
 else if(s.phase==="duelReveal"){const r=w.duelResult,won=r?.answers?.some(a=>a.won);event=!r?.answers?.length?"no-answer":won?(w.duel===1&&r.bonuses?.length?"bonus":"decision"):r?.cast?"duel-tie":"no-votes";}
 else if(s.phase==="reveal")event="reveal";
 else if(s.phase==="final")event="title-final";
 return event?{game,event}:null;
 }

 if(s.phase==="instructions")event=s.roundIndex===1?"intro":game==="wave"?null:"round-next";
 else if(s.phase==="answer")event="prompt";
 else if(s.phase==="vote")event="vote";
 else if(s.phase==="tie-answer")event=s.tie?.attempt===1?"tie":null;
 else if(s.phase==="tie-reveal")event=null;
 else if(s.phase==="final")event="final";
 else if(s.phase==="reveal"){
  const r=s.result;
  if(game==="spoil"){
   const points=(r?.rows||[]).map(x=>x.points);const top=Math.max(0,...points);
   event=top===0?"no-votes":points.filter(n=>n===top).length>1?"tie":"reveal";
  }else if(game==="year"){
   const rows=r?.rows||[];
   event=rows.every(x=>x.answer===null)?"no-answers":rows.some(x=>x.answer===r.correct)?"exact":"close";
  }else if(game==="wave")event=(r?.groups||[]).some(x=>x.ids.length>1)?"reveal":"no-matches";
 }
 return event?{game,event}:null;
}
export class Narration{
 constructor({makeAudio=()=>new Audio(),load=()=>fetch("/assets/voice/manifest.json",{cache:"no-cache"}),onStatus=()=>{},onClip=()=>{}}={}){
  this.makeAudio=makeAudio;this.load=load;this.onStatus=onStatus;this.onClip=onClip;this.enabled=false;this.volume=.7;this.available=null;this.manifest=null;this.previous=null;this.phase=null;this.serial=0;this.last=null;this.warned=null;this.audio=null;this.wait=null;this.playing=false;
 }
 async init(){try{const r=await this.load();if(!r.ok)throw Error("no manifest");const m=await r.json();if(m.schema!==1||!m.cues)throw Error("invalid manifest");this.manifest=m;this.available=true}catch{this.available=false}this.onStatus()}
 setEnabled(v){this.enabled=!!v;if(!this.enabled)this.cancel();else if(!this.audio){try{this.audio=this.makeAudio();this.audio.volume=this.volume}catch{}}this.onStatus()}
 setVolume(v){v=Number(v);this.volume=Number.isFinite(v)?Math.max(0,Math.min(1,v)):.7;if(this.audio)this.audio.volume=this.volume;this.onStatus()}
 cancel(){this.serial++;this.playing=false;if(this.wait)clearTimeout(this.wait);this.wait=null;if(this.audio){this.audio.onended=null;this.audio.onerror=null;this.audio.pause();this.audio.removeAttribute?.("src")}}
 transition(s){
  if(s.phaseId===this.phase)return;
  const previous=this.previous;this.previous=s;this.phase=s.phaseId;this.warned=null;
  this.cancel();const next=cueFor(s,previous);
  if(next){
    const same=!(next.game==="word-remix"&&next.event==="prompt")&&this.last&&this.last.game===next.game&&this.last.event===next.event;
    if(!same){const delay=next.game==="word-remix"?(next.event==="prompt"?750:next.event==="bonus"?2400:0):0;if(delay){const generation=this.serial;this.wait=setTimeout(()=>{if(this.serial===generation)this.play(next)},delay);}else this.play(next);}
    this.last=next;
  }else this.last=null;
 }
 timer(s,now=Date.now()){
  if(!this.enabled||!this.manifest||!s?.deadline||this.warned===s.phaseId||!["answer","vote","warmup","compose"].includes(s.phase))return;
  const second=(s.deadline-now)/1000;if(second>5||second<=1)return;
  if(s.game?.id==="word-remix"&&s.wordRemix){const w=s.wordRemix;if(w.submitted>=(s.phase==="vote"?w.eligible:s.players.length*2))return;}else if(!s.players.some(p=>!p.answered))return;
  this.warned=s.phaseId;
  // Do not speak over previous prompt. A missed warning is better than disrupting a phase.
  if(!this.playing)this.play({game:s.game.id,event:s.phase==="vote"?"vote-five":s.game?.id==="word-remix"?s.phase+"-five":"answer-five"});
 }
 play({game,event,prompt}){
  if(!this.enabled||!this.manifest)return;
  if(game==="word-remix"&&event==="prompt"){event=this.manifest.promptLookup?.[(prompt?.sender||"")+"\n"+prompt?.text];if(!event)return;}
  const cue=this.manifest.cues?.[game]?.[event];
  if(!Array.isArray(cue)||!cue.length)return;
  const files=cue.filter(p=>typeof p.file==="string"&&/^[a-z0-9][a-z0-9-]*\.ogg$/i.test(p.file)).sort((a,b)=>(a.part||0)-(b.part||0));
  if(!files.length)return;
  this.cancel();const generation=this.serial;
  let index=0;
  const next=()=>{
   if(!this.enabled||generation!==this.serial)return;
   if(index>=files.length){this.playing=false;return}
   const part=files[index++];try{
    if(!this.audio)this.audio=this.makeAudio();
    const audio=this.audio;audio.volume=this.volume;this.playing=true;
    let ended=false;const finish=()=>{if(ended||generation!==this.serial)return;ended=true;clearTimeout(this.wait);audio.onended=null;audio.onerror=null;audio.pause();this.wait=setTimeout(next,200)};
    audio.onended=finish;audio.onerror=finish;audio.src="/assets/voice/"+part.file;
    // Clip load errors/timeouts cannot impede the game or stack multiple voices.
    this.wait=setTimeout(finish,(Math.max(0,Math.min(30,Number(part.seconds)||0))+3)*1000);
    if(game==="word-remix")this.onClip(audio,part,this.manifest);
    const playing=audio.play();if(playing?.catch)playing.catch(finish);
   }catch{this.playing=false}
  };next();
 }
}
