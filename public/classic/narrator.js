/**
 * Local prerecorded voice bank, exact host/text matching. An unavailable
 * or outdated recording is never silently substituted with the wrong words.
 * An installed Russian system voice is the only fallback.
 */
const safeFile=/^[a-z0-9][a-z0-9_.-]{0,120}\.(ogg|wav|mp3)$/i;
const HOSTS=["board","word","popular","closest","quiz"];
const settings={
 board:{rate:.98,pitch:.91},word:{rate:1.04,pitch:1.14},popular:{rate:1.01,pitch:.93},closest:{rate:.95,pitch:.88},quiz:{rate:1.07,pitch:1.15}
};
export function buildVoiceIndex(manifest){
 const out=new Map();if(!manifest||typeof manifest!=="object")return out;
 let entries=Array.isArray(manifest.clips)?manifest.clips:Object.entries(manifest.clips||{}).map(([id,v])=>({id,...v}));
 for(const v of entries.slice(0,2000)){
  let host=v.host||v.kind||(typeof v.id==="string"?v.id.match(/^classic-(board|word|popular|closest|quiz)-/)?.[1]:null);
  if(!HOSTS.includes(host)||typeof v.text!=="string"||!v.text.trim()||v.text.length>4000||typeof v.file!=="string"||!safeFile.test(v.file))continue;
  const seconds=Number.isFinite(v.seconds)&&v.seconds>0&&v.seconds<=120?v.seconds:null;
  out.set(host+"\u0000"+v.text,{file:v.file,seconds,host,text:v.text});
 }return out
}
export function russianVoice(voices,host){const ru=(voices||[]).filter(v=>/^ru(?:[-_]|$)/i.test(v.lang||"")&&v.localService===true);if(!ru.length)return null;
 const n=HOSTS.indexOf(host);return ru[Math.max(0,n)%ru.length]
}
export class ClassicNarrator{
 constructor({onStatus=()=>{},fetcher=globalThis.fetch?.bind(globalThis),audioFactory=()=>new Audio(),synth=globalThis.speechSynthesis,Utterance=globalThis.SpeechSynthesisUtterance,base="/classic/voice/"}={}){
  this.onStatus=onStatus;this.fetcher=fetcher;this.audioFactory=audioFactory;this.synth=synth;this.Utterance=Utterance;this.base=base;this.bank=new Map();this.enabled=false;this.volume=.7;this.generation=0;this.cancelCurrent=null;this.audio=null;this.status="off";this.playing=false;try{this.synth?.getVoices?.()}catch{}this.ready=this.load();
 }
 notify(status){this.status=status;this.onStatus(this)}
 async load(){if(!this.fetcher)return;try{const r=await this.fetcher(this.base+"manifest.json",{cache:"no-cache"});if(r.ok)this.bank=buildVoiceIndex(await r.json())}catch{}if(this.enabled&&this.status==="loading")this.notify("ready")}
 setEnabled(value){const on=!!value;if(on===this.enabled)return;this.enabled=on;this.stop();this.notify(on?"ready":"off")}
 setVolume(value){this.volume=Math.max(0,Math.min(1,Number(value)||0));if(this.audio)this.audio.volume=this.volume}
 stop(){this.generation++;this.playing=false;const cancel=this.cancelCurrent;this.cancelCurrent=null;if(cancel)cancel();if(this.audio){try{this.audio.pause()}catch{}this.audio=null}try{this.synth?.cancel()}catch{}}
 clear(){this.stop();if(this.enabled)this.notify("ready")}
 async play(items){this.stop();if(!this.enabled||!items?.length){if(this.enabled)this.notify("ready");return}const gen=this.generation;
 this.notify("loading");await this.ready;if(gen!==this.generation||!this.enabled)return;
 let spoken=false,missing=false;for(const item of items){if(gen!==this.generation||!this.enabled)return;
 const recording=this.bank.get(item.host+"\u0000"+item.text);
 let played=false;if(recording){this.notify("recorded");played=await this.playAudio(recording,gen)}
 if(gen!==this.generation||!this.enabled)return;
 if(!played){const voice=russianVoice(this.synth?.getVoices?.(),item.host);if(voice&&this.Utterance){this.notify("system");played=await this.playSpeech(item,voice,gen)}}
 spoken=spoken||played;missing=missing||!played;
 }
 if(gen===this.generation&&this.enabled)this.notify(spoken?(missing?"partial":"ready"):"silent")
 }
 playAudio(clip,gen){return new Promise(resolve=>{
  if(gen!==this.generation)return resolve(false);let a;try{a=this.audioFactory()}catch{return resolve(false)}this.audio=a;
  let closed=false,timer;const done=(success)=>{if(closed)return;closed=true;clearTimeout(timer);a.removeEventListener?.("ended",ended);a.removeEventListener?.("error",failed);a.removeEventListener?.("playing",started);a.removeEventListener?.("pause",paused);this.playing=false;this.onStatus(this);if(this.cancelCurrent===cancel)this.cancelCurrent=null;if(this.audio===a)this.audio=null;if(!success)try{a.pause()}catch{}resolve(success)};
  const started=()=>{if(gen===this.generation){this.playing=true;this.onStatus(this)}},paused=()=>{if(gen===this.generation){this.playing=false;this.onStatus(this)}};const ended=()=>done(true),failed=()=>done(false),cancel=()=>done(false);this.cancelCurrent=cancel;
  a.addEventListener("playing",started);a.addEventListener("pause",paused);a.addEventListener("ended",ended,{once:true});a.addEventListener("error",failed,{once:true});a.volume=this.volume;a.src=this.base+clip.file;
  timer=setTimeout(()=>done(false),Math.max(7000,Math.min(125000,((clip.seconds||25)+5)*1000)));
  try{const p=a.play();if(p?.catch)p.catch(failed)}catch{failed()}
 })}
 playSpeech(item,voice,gen){return new Promise(resolve=>{
  if(gen!==this.generation)return resolve(false);let utterance;
  try{utterance=new this.Utterance(item.fallbackText||item.text)}catch{return resolve(false)}
  const p=settings[item.host]||settings.board;utterance.lang=voice.lang||"ru-RU";utterance.voice=voice;utterance.volume=this.volume;utterance.rate=p.rate;utterance.pitch=p.pitch;
  let closed=false,timer;const done=(success)=>{if(closed)return;closed=true;clearTimeout(timer);if(this.cancelCurrent===cancel)this.cancelCurrent=null;utterance.onend=null;utterance.onerror=null;utterance.onstart=null;this.playing=false;this.onStatus(this);if(!success)try{this.synth.cancel()}catch{}resolve(success)};
  const cancel=()=>done(false);this.cancelCurrent=cancel;utterance.onstart=()=>{if(gen===this.generation){this.playing=true;this.onStatus(this)}};utterance.onend=()=>done(true);utterance.onerror=()=>done(false);
  timer=setTimeout(()=>done(false),Math.max(8000,Math.min(125000,((utterance.text?.length||40)/12+5)*1000)));
  try{this.synth.speak(utterance)}catch{done(false)}
 })}
}
