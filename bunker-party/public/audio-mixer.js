import {wireEnergeticVoice,voicePlaybackRate} from './voice-energetic.js';
export {voicePlaybackRate};
// Passive TV only: local assets/voice, one shared Web Audio output. No OS/browser/cloud synthesis.
export const DEFAULT_AUDIO=Object.freeze({muted:false,master:95,music:80,ambience:0,sfx:100,voice:100,voiceSpace:66,voiceMetal:45,voicePresence:40,voiceTempo:100});
export const BUS_MAX=Object.freeze({music:.42,ambience:.18,sfx:.65,voice:.95});
export const DUCK=Object.freeze({music:.20,ambience:.12,sfx:.24,voice:1});
export const VOICE_CORE_GAIN=.88;
export const EFFECT_V3_LIFT=10**(4/20);
export const ATTACK_MS=65, RELEASE_MS=450, FADE_MS=650;
// Integrated LUFS measured on the shipped OGG (EBU R128). Apply exactly once,
// rather than stacking RMS normalization on already calibrated music.
export const MUSIC_TRIM_DB=Object.freeze({anomaly:-5.7,climate:-1,conflict:-2.2,cosmic:1.7,mystery:-.7,technology:-3.8,tension:-.1,'lobby-airlock':0,'shelter-roster':0,'discussion-watch':0,'vote-countdown':0});
const buses=Object.keys(BUS_MAX);
// A dry centered voice plus a parallel filtered announcement branch and dark
// vault early reflections. Dense tail is an impulse response only, never played
// as ambience. Per-cue graph is destroyed immediately on begin/skip.
// Voice treatment is independent of phase music. Older radio profiles remain
// explicit compatibility options; new sessions use the dry service robot.
export function voiceRoomMix(percent,profile='legacy',metalPercent=45){
  const f=Math.max(0,Math.min(100,Number(percent)||0))/100;
  if(profile==='service'){const metal=Math.max(0,Math.min(100,Number(metalPercent)||0))/100,band=.18*metal,wet=.105*f;return {dry:1-band,band,wet,reflection:.036*metal};}
  if(profile==='v2'){const band=Math.min(.38,.25*f/.66),wet=Math.min(.24,.16*f/.66);return {dry:1-band,band,wet,reflection:wet*.22};}
  const band=Math.min(.55,.46*f/.66),wet=Math.min(.34,.255*f/.66);return {dry:1-band,band,wet,reflection:wet*.28};
}
export const SERVICE_VOICE_ROOM_SECONDS=.28;
export function serviceRoomImpulse(rate,channel=0){
  const ir=new Float32Array(Math.ceil(rate*SERVICE_VOICE_ROOM_SECONDS));
  // Sparse short metal enclosure reflections; no continuous noise, pitch
  // shifting, bitcrushing, artificial drop-outs or long cavern tail.
  const taps=[[.011,.75],[.017,-.31],[.024,.29],[.032,-.24],[.045,.19],[.058,-.14],[.076,.115],[.093,-.09],[.128,.065],[.166,-.042],[.208,.023],[.246,-.01]];
  const shift=channel?.00065:0;for(const [offset,gain] of taps)ir[Math.round((offset+shift)*rate)]=gain;
  const norm=Math.sqrt(ir.reduce((n,x)=>n+x*x,0))||1;for(let i=0;i<ir.length;i++)ir[i]/=norm;return ir;
}
export function roomImpulse(rate,channel=0){
  const pre=.072,rt=1.18,ir=new Float32Array(Math.ceil(rate*(pre+rt)));let seed=(5912+channel*173)>>>0;
  const rnd=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return ((seed>>>0)/4294967296)*2-1;};
  for(const [off,g] of [[0,.77],[.016,-.38],[.034,.49],[.053,-.32],[.081,.24],[.108,-.18],[.139,.15]])ir[Math.round(rate*(pre+off+(channel?.0016:0)))]=g;
  const from=Math.round(rate*(pre+.035));for(let i=from;i<ir.length;i++)ir[i]+=rnd()*Math.exp(-6.91*(i-from)/rate/rt)*.067;
  let energy=0;for(const x of ir)energy+=x*x;const norm=Math.sqrt(energy)||1;for(let i=0;i<ir.length;i++)ir[i]/=norm;return ir;
}
export function validatedAudioPatch(value){
  if(!value||Array.isArray(value)||Object.getPrototypeOf(value)!==Object.prototype)throw Error('Неверные настройки звука');
  const keys=Object.keys(value);if(!keys.length||keys.length>Object.keys(DEFAULT_AUDIO).length)throw Error('Неверные настройки звука');
  for(const key of keys)if(!Object.hasOwn(DEFAULT_AUDIO,key)||!(key==='muted'?typeof value[key]==='boolean':Number.isInteger(value[key])&&value[key]>=0&&value[key]<=100))throw Error('Неверные настройки звука');
  return {...value};
}
// Cinematic music is independent of phaseProfile (the approved voice graph).
// Existing source trim normalizes the source to ~-20 LUFS. At default settings
// bus .42 * .80 and master .95 produce approximately -29.92 LUFS before scene
// trim. Small phase-specific boosts/cuts restore musical expressivity.
const levelDb=x=>Math.pow(10,x/20);
const DEFAULT_MUSIC_LU=-20+20*Math.log10(BUS_MAX.music*DEFAULT_AUDIO.music/100*DEFAULT_AUDIO.master/100);
function validatedMusicMix(value){
  if(!value||![value.idleLufs,value.duckDb,value.playerDuckDb].every(Number.isFinite)||value.idleLufs< -38||value.idleLufs> -25||value.duckDb< -18||value.duckDb> -6||value.playerDuckDb< -12||value.playerDuckDb>0)return null;
  return value;
}
export function audioLevels(settings=DEFAULT_AUDIO,{speaking=false,playerSpeaking=false,conversation=false,paused=false,effectEmphasis=false,musicMix=null}={}){
  const level={master:settings.muted?0:settings.master/100};
  for(const b of buses){let n=BUS_MAX[b]*settings[b]/100,f=speaking?DUCK[b]:1;
    if(b==='music'&&validatedMusicMix(musicMix)){
      // Discussion/defense are already deliberately quiet by phase; do not
      // stack the old blanket .35 attenuation on that bed a second time.
      n*=levelDb(musicMix.idleLufs-DEFAULT_MUSIC_LU);
      f=speaking?levelDb(musicMix.duckDb):1;
      if(playerSpeaking)f=Math.min(f,levelDb(musicMix.playerDuckDb));
      if(paused)f=Math.min(f,.35);
      level[b]=Math.min(.65,n*f);continue;
    }
    // Take the strongest attenuation, do not multiply every overlapping
    // context into near silence (discussion + active announcer is common).
    if((conversation||playerSpeaking)&&b!=='voice')f=Math.min(f,b==='sfx'?.25:.35);
    // A significant, actually playing effect receives +4dB only in the
    // discussion bed when neither narrator nor a directed player has the floor.
    // Normal phase effects already have the full SFX level: never boost them.
    if(b==='sfx'&&effectEmphasis&&conversation&&!speaking&&!playerSpeaking&&!paused&&!settings.muted)f=Math.min(1,f*EFFECT_V3_LIFT);
    if(paused&&b!=='voice')f=Math.min(f,b==='sfx'?0:.35);
    level[b]=n*f;
  }
  return level;
}
const file=(kind,k)=>k?'/audio/'+kind+'-'+k+'.ogg':null;
export function sceneAudio(v,manifest={}){
  const phase=v?.phase||'lobby', intro=v?.introBeat, sid=String(v?.scenario?.id??'');
  const phaseKey=phase==='intro'?'shelter':({'story-prepare':'discussion','story-vote':'vote','story-result':'round'}[phase]||phase);
  const phaseMusic=manifest.phaseProfile==='v2'?{...manifest.phaseMusic,...manifest.phaseMusicV2}:manifest.phaseMusic;
  const catastrophe=phase==='intro'&&intro==='catastrophe';
  const authoredMood=v?.scenarioCatalog?.[sid]?.mood;const declared=typeof authoredMood==='string'&&Object.hasOwn(MUSIC_TRIM_DB,authoredMood)?authoredMood:null;
  const mood=manifest.musicProfile==='cinematic'?manifest.phaseMusicCinematic?.[catastrophe?'catastrophe':phaseKey]:null;
  const mix=validatedMusicMix(mood);
  const approvedTrack=typeof mood?.key==='string'&&Object.hasOwn(MUSIC_TRIM_DB,mood.key)?mood.key:null;
  const cinematicFallback=manifest.phaseMusicCinematic?.shelter?.key;
  const fallback=mix&&Object.hasOwn(MUSIC_TRIM_DB,cinematicFallback)?cinematicFallback:phaseMusic?.shelter;
  const key=catastrophe?(manifest.scenarioMusic?.[sid]??declared??fallback):((mix&&approvedTrack)||phaseMusic?.[phaseKey]);
  return {music:manifest.enabled&&key?file('music',key):null,ambience:null,playerSpeaking:phase==='defense'||(phase==='reveal'&&v.speakerStage==='speaking'),conversation:phase==='discussion'||phase==='story-prepare',paused:!!v?.paused,...(mix?{musicMix:mix,musicStartSec:Number.isFinite(mood.startSec)?Math.max(0,Math.min(149,mood.startSec)):0}:{})};
}
// The new card groups reuse the closest existing physical materials, not a
// single generic dossier: measured body sheet, memo, personal file, workbench.
const CARD_SOUND=Object.freeze({profession:'profession',occupation:'profession',biology:'biology',bio:'biology',body:'biology',health:'health',hobby:'hobby',skill:'hobby',inventory:'inventory',baggage:'inventory',fact:'fact',facts:'fact',phobia:'fact',personality:'dossier'});
const CARD_SOUNDS=new Set(Object.values(CARD_SOUND));
// Distinct source-backed foley is opt-in. The original variation registry is
// unchanged so old profiles and missing assets remain safe.
function effectVariants(manifest,name){
  return manifest.effectProfile==='v3'&&Array.isArray(manifest.sfxVariantsV3?.[name])?manifest.sfxVariantsV3[name]:manifest.sfxVariants?.[name];
}
function effectDuration(manifest,name){return manifest.effectProfile==='v3'?(manifest.sfxDurationSecV3?.[name]??manifest.sfxDurationSec?.[name]):manifest.sfxDurationSec?.[name];}
const ABILITY_FALLBACK=Object.freeze({reveal:'ability-reveal',peek:'ability-private',reserve:'ability-private',reroll:'ability-change',swap:'ability-change',voteBoost:'ability-vote',voteShield:'ability-vote',voteDeflect:'ability-vote',voteCancelBoost:'ability-vote',voteBanBoost:'ability-vote',discover:'ability-reveal',heal:'ability-change',removePhobia:'ability-change',stealInventory:'ability-change',voteBan:'ability-vote',grantSpecial:'ability-private',cancelSpecial:'ability-vote',discoverSecret:'ability-reveal',supplies:'ability-change',roomRepair:'ability-change',roomBreak:'ability-change',privateChange:'ability-private'});
// Existing locally authored foley, chosen by physical action. No new or
// private media; older manifests keep the original logical pools.
const ABILITY_PREFERRED=Object.freeze({heal:'health',removePhobia:'ready',stealInventory:'inventory',supplies:'inventory',discoverSecret:'shelter',roomRepair:'shelter',roomBreak:'ballot-close'});
export function abilitySound(event,manifest={}){
  const op=event?.effectKind,preferred=Object.hasOwn(ABILITY_PREFERRED,op)?ABILITY_PREFERRED[op]:null;
  return preferred&&manifest.sfx?.includes(preferred)?preferred:Object.hasOwn(ABILITY_FALLBACK,op)?ABILITY_FALLBACK[op]:null;
}
const BASE_EFFECT_DURATION=Object.freeze({'ability-reveal':1.68,'ability-private':1.09,'ability-change':1.47,'ability-vote':1.28,health:1.22,ready:1.38,inventory:1.28,shelter:1.32,'ballot-close':.57});
// Ability overlays must remain visible long enough for their own authored
// sound, including the 700ms cold-load budget already checked by Chromium.
// This affects only TV presentation; never the server, voting or ability rules.
export function abilityPresentationMs(event,manifest={}){
  const key=abilitySound(event,manifest),floor=1450;
  if(!key)return floor;
  const pool=effectVariants(manifest,key);
  const files=(Array.isArray(pool)?pool:[]).filter(f=>typeof f==='string'&&f.startsWith('sfx-'+key+'-')&&/^sfx-[a-z0-9-]+\.ogg$/.test(f));
  const spans=files.map(f=>effectDuration(manifest,f)).filter(sec=>Number.isFinite(sec)&&sec>=.04&&sec<=2.3);
  // Old installations / a failed variant request may play the original cue.
  // Its measured maximum is included, so the real fallback also completes.
  const legacy=BASE_EFFECT_DURATION[ABILITY_FALLBACK[event?.effectKind]]??.7;
  const soundMs=Math.ceil(1000*Math.max(legacy,BASE_EFFECT_DURATION[key]??.7,...spans));
  return Math.max(floor,soundMs+750);
}

export function eventSfx(old,v,visibleAbility=null,manifest={}){
  if(!old||v?.paused||v?.phase==='defense')return null;
  if(v.phase==='reveal'&&['announcing','speaking'].includes(v.speakerStage)){
    const c=v.lastRevealed?.card;
    if(old.speakerStage==='choose'&&old.activeId===v.activeId&&v.lastRevealed?.playerId===v.activeId&&c?.revealed)return Object.hasOwn(CARD_SOUND,c.categoryId)?CARD_SOUND[c.categoryId]:'dossier';
    if(v.speakerStage==='speaking')return null;
  }
  if(old.phase!==v.phase&&v.phase==='story-prepare')return 'dossier';
  if(old.phase!==v.phase&&v.phase==='story-vote')return 'vote';
  if(old.phase!==v.phase&&v.phase==='story-result')return v.story?.result?.kind==='secret'?'door':'tally';
  if(old.phase!==v.phase&&["vote","runoff","elimination","final"].includes(v.phase))return {vote:"vote",runoff:"tally",elimination:"ballot-close",final:"finale"}[v.phase];
  if(old.gameId===v.gameId&&old.phase==="final"&&v.phase==="final"&&old.plans?.closed===false&&v.plans?.closed&&v.plans.submitted)return "tally";
  if(visibleAbility){const k=abilitySound(visibleAbility,manifest);if(k)return k;}
  if(v.phase==='intro'&&v.introBeat==='catastrophe'&&(old.gameId!==v.gameId||old.phase!=='intro'||old.introBeat!=='catastrophe'))return 'door';
  if(old.gameId!==v.gameId&&v.phase==='intro')return 'door';
  if(old.phase===v.phase&&v.phase==='discussion'&&v.eligible>0&&old.submitted!==v.submitted&&v.eligible===v.submitted)return 'ready';
  if(old.phase===v.phase&&old.introBeat===v.introBeat&&old.phaseId===v.phaseId)return null;
  if(v.phase==='rules')return 'dossier';
  if(v.phase==='intro')return v.introBeat==='shelter'?'door':'dossier';
  return {round:'dossier',reveal:null,discussion:null,vote:'vote',runoff:'tally',elimination:'ballot-close',threat:'door',final:'finale'}[v.phase]||null;
}
// Source gain is measured from decoded originals. Limit peak first; raise quiet
// beds/effects only within a conservative bound, never raise silence.
export function assetGain(buffer,kind,path=''){
  let peak=0,sum=0,count=0;
  for(let c=0;c<buffer.numberOfChannels;c++){
    const data=buffer.getChannelData(c);
    for(let i=0;i<data.length;i++){const a=Math.abs(data[i]);peak=Math.max(peak,a);sum+=a*a;count++;}
  }
  const rms=Math.sqrt(sum/Math.max(1,count)), target=kind==='music'?Math.pow(10,-19/20):Math.pow(10,-18/20), limit=kind==='music'?.65:.78;
  if(!peak||rms<.001)return 0;
  // New authored variants already carry scene-specific relative loudness.
  // Preserve private/ready vs dramatic cues; only attenuate unexpected peaks.
  if(kind==='sfx'&&/^\/audio\/sfx-[a-z0-9-]+-v[1-9][0-9]*\.ogg$/.test(path))return Math.min(1,.56/peak);
  const key=/^\/audio\/music-([a-z0-9-]+)\.ogg$/.exec(path)?.[1];
  const trim=kind==='music'&&Object.hasOwn(MUSIC_TRIM_DB,key)?Math.pow(10,MUSIC_TRIM_DB[key]/20):null;
  return Math.min(2.6,trim??target/rms,limit/peak);
}
// Keep the exact musical period; only repair a discontinuous sample boundary
// on already licensed local music. No added sound, no timer-driven re-trigger.
export function smoothLoopSeam(buffer){
  const n=buffer.length,rate=buffer.sampleRate,z=Math.round(rate*.008);
  if(!Number.isFinite(rate)||!Number.isInteger(n)||z<2||n<rate*2||n<2*z+2)return false;
  let changed=false;
  for(let c=0;c<buffer.numberOfChannels;c++){
    const d=buffer.getChannelData(c);
    if(Math.abs(d[0]-d[n-1])<=.018)continue;
    const a=d[n-z-1],b=d[z];
    for(let i=0;i<2*z;i++){const w=.5-.5*Math.cos(Math.PI*(i+1)/(2*z+1)),v=a*(1-w)+b*w;d[i<z?n-z+i:i-z]=v;}
    changed=true;
  }
  return changed;
}
const allowedPath=/^\/audio\/(music|amb|sfx)-[a-z0-9-]+\.ogg$/;
// Resolve optional new scene cues only if the corresponding logical cue is
// present in the shipped manifest. Legacy installations continue to work.
export function stagedSfx(old,v,ability,manifest={}){
  const first=eventSfx(old,v,ability,manifest),out=[];
  if(!old||v?.paused||v?.phase==='defense')return out;
  let cue=first;
  const phaseChanged=old.phase!==v.phase||old.gameId!==v.gameId;
  if(phaseChanged&&v.phase==='discussion'&&manifest.sfx?.includes('discussion'))cue='discussion';
  if(first==='dossier'&&['rules','round'].includes(v.phase)&&manifest.sfx?.includes(v.phase))cue=v.phase;
  if(first==='door'&&v.phase==='intro'&&v.introBeat==='shelter'&&manifest.sfx?.includes('shelter'))cue='shelter';
  if(phaseChanged&&v.phase==='story-prepare'&&manifest.sfx?.includes('discussion'))cue='discussion';
  if(phaseChanged&&v.phase==='story-result'&&v.story?.result?.kind==='secret'&&manifest.sfx?.includes('shelter'))cue='shelter';
  if(cue)out.push(cue);
  // A composed ballot transition and displayed special-card cue must not
  // silently discard the latter. Play sequentially, not layered.
  if(cue==='ballot-close'&&v.phase==='elimination'&&phaseChanged)out.push('eliminated');
  // Ordinary story decisions receive a physical consequence only if public
  // room state actually changes. Secret discoveries use their own hatch cue.
  if(phaseChanged&&v.phase==='story-result'&&v.story?.result?.kind!=='secret'&&Array.isArray(old.story?.rooms)&&Array.isArray(v.story?.rooms)){
    const prior=new Map(old.story.rooms.map(r=>[r.id,r.status]));
    const changed=v.story.rooms.filter(r=>prior.has(r.id)&&prior.get(r.id)!==r.status);
    if(changed.some(r=>r.status==='disabled'||r.status==='damaged'))out.push('ballot-close');
    else if(changed.some(r=>['available','discovered'].includes(r.status)))out.push('shelter');
  }
  const extra=abilitySound(ability,manifest);if(extra&&!out.includes(extra))out.push(extra);
  return out.filter(x=>manifest.sfx?.includes(x));
}
const variationFile=/^sfx-[a-z0-9-]+\.ogg$/;
export function createSfxPicker(manifest={},random=Math.random){
  const history=new Map();
  return name=>{
    if(!manifest.sfx?.includes(name)||!(/^[a-z0-9-]+$/).test(name))return null;
    const variants=effectVariants(manifest,name);
    const pool=[...new Set((Array.isArray(variants)?variants:[]).filter(x=>typeof x==='string'&&variationFile.test(x)&&x.startsWith('sfx-'+name+'-')))];
    if(!pool.length)return '/audio/sfx-'+name+'.ogg';
    let h=history.get(name);if(!h||!h.bag.length){
      const bag=pool.slice();for(let i=bag.length-1;i>0;i--){const j=Math.min(i,Math.max(0,Math.floor(random()*(i+1))));[bag[i],bag[j]]=[bag[j],bag[i]];}
      if(bag.length>1&&bag[0]===h?.last)[bag[0],bag[1]]=[bag[1],bag[0]];
      h={bag,last:h?.last};history.set(name,h);
    }
    h.last=h.bag.shift();return '/audio/'+h.last;
  };
}

const ballotPhases=new Set(['vote','runoff','story-vote']);
// Compare public state. Neither the voter nor the destination, candidate
// count or visibility of the ballot changes the sound.
export function stageAccent(old,v){
  if(!old||!v||old.paused||v.paused||old.gameId!==v.gameId||old.phase!==v.phase)return null;
  if(v.phase==='reveal'&&old.speakerStage==='announcing'&&v.speakerStage==='speaking'&&
    v.activeId===old.activeId&&v.order?.includes(v.activeId))return 'mic';
  if(old.phaseId!==v.phaseId)return null;
  if(v.phase==='reveal'&&v.speakerStage==='speaking'&&old.speakerStage==='speaking'&&
     old.activeId===v.activeId&&!old.floor&&v.floor)return 'radio';
  if(v.phase==='lobby'&&old.roster&&v.roster){
    const locked=roster=>roster.length>=4&&roster.every(p=>p.ready&&p.online!==false);
    if(locked(v.roster)&&!locked(old.roster))return 'interlock';
    if(v.roster.some(p=>!old.roster.some(o=>o.id===p.id)))return 'join';
    if(v.roster.some(p=>p.online===true&&old.roster.some(o=>o.id===p.id&&o.online===false)))return 'replug';
    if(locked(old.roster)&&!locked(v.roster))return 'release';
    if(v.roster.some(p=>p.ready&&old.roster.some(o=>o.id===p.id&&!o.ready)))return 'switch';
  }
  if(v.submitted>old.submitted){
    if(ballotPhases.has(v.phase))return 'slip';
    if(v.phase==='discussion'&&v.submitted<v.eligible)return 'switch';
  }
  return null;
}

// A tiny dry foley kit. A pair of lowpasses shapes the rubbing surface,
// damped modes give the housing its size. Delays follow the CSS contact
// frames (78% of .66 s for the microphone). No timers or downloaded clips.
export function accentPCM(kind,rate,seed=1){
  const seconds={interlock:.62,release:.29,replug:.27,join:.34,switch:.16,radio:.195,slip:.47,mic:.65,tick:.105,last:.18}[kind];
  if(!Number.isFinite(seconds))throw RangeError('Unknown stage accent');
  const pcm=new Float32Array(Math.ceil(seconds*rate)),tau=Math.PI*2;
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1);
  function strike(at,hz,decay,gain){
    const first=Math.round(at*rate),end=Math.min(pcm.length,first+Math.ceil(7*decay*rate));
    const pitch=hz*(1+.024*noise());
    for(let i=first;i<end;i++){
      const t=(i-first)/rate;
      pcm[i]+=gain*Math.min(1,t*900)*Math.exp(-t/decay)*Math.sin(tau*pitch*t);
    }
  }
  function rub(at,duration,low,high,gain){
    let a=0,b=0;
    const k=1-Math.exp(-tau*high/rate),l=1-Math.exp(-tau*low/rate);
    const first=Math.round(at*rate),n=Math.ceil(duration*rate);
    for(let j=0;j<n&&first+j<pcm.length;j++){
      a+=k*(noise()-a);b+=l*(a-b);
      const envelope=Math.sin(Math.PI*j/n);
      pcm[first+j]+=gain*envelope*envelope*(a-b);
    }
  }
  function latch(at,weight){
    rub(at,.014,900,5200,.28*weight);
    strike(at,1430,.009,.16*weight);strike(at+.003,617,.016,.25*weight);
    strike(at+.011,219,.022,.21*weight);
  }
  switch(kind){
    case 'interlock':
      // Ratchet, sliding bolt, then the contact of the two steel stops.
      // The stop lands with the latches on the lobby's lamp housing.
      latch(0,.69);rub(.018,.226,110,1420,.49);
      for(const [i,t] of [.04,.074,.115,.165].entries())latch(t,.21+i*.055);
      rub(.201,.067,130,3200,.46);latch(.238,1);
      strike(.244,98,.068,.37);strike(.244,274,.047,.22);
      strike(.248,781,.038,.115);strike(.257,1934,.041,.067);
      latch(.313,.37);strike(.318,151,.033,.15);break;
    case 'release':
      latch(0,.63);rub(.012,.172,160,1970,.31);
      strike(.139,312,.026,.21);latch(.161,.42);break;
    case 'replug':
      latch(0,.42);rub(.009,.058,660,3900,.22);latch(.078,.65);
      strike(.082,412,.033,.19);strike(.092,1483,.02,.08);break;
    case 'join':
      strike(0,125,.064,.30);rub(0,.098,170,1150,.38);latch(.056,1);
      strike(.077,906,.043,.15);strike(.077,2313,.023,.09);break;
    case 'switch':
      latch(0,.82);latch(.047,.44);break;
    case 'radio':
      // One quiet squelch when the first question goes on air, no repeat for support.
      latch(.004,.54);rub(.011,.096,820,3580,.36);rub(.036,.103,310,1740,.19);
      strike(.017,1168,.018,.065);latch(.112,.25);break;
    case 'slip':
      rub(.015,.277,500,3700,.19);rub(.15,.16,2200,7100,.12);
      rub(.288,.041,520,2900,.41);strike(.306,172,.029,.28);latch(.31,.53);break;
    case 'mic':
      rub(.048,.36,80,540,.49);rub(.21,.23,400,2210,.16);
      strike(.497,116,.034,.36);latch(.512,.94);rub(.52,.095,940,3160,.18);break;
    case 'tick':
      latch(0,.53);strike(.004,2752,.012,.055);break;
    case 'last':
      latch(0,.71);strike(.006,134,.029,.22);strike(.025,2640,.024,.075);break;
  }
  // Two quiet wall reflections and a tapered release even at 32 kHz.
  const early=Math.round(.019*rate),late=Math.round(.034*rate);
  for(let i=0;i<pcm.length;i++){
    const sample=pcm[i]+.115*(pcm[i-early]||0)-.071*(pcm[i-late]||0);
    pcm[i]=.6*Math.tanh(sample/.6)*Math.min(1,(pcm.length-1-i)/(.012*rate));
  }
  return pcm;
}

function ramp(param,value,time,duration){
  if(typeof param.cancelAndHoldAtTime==='function')param.cancelAndHoldAtTime(time);
  else{const current=param.value;param.cancelScheduledValues(time);param.setValueAtTime(current,time);}
  param.linearRampToValueAtTime(value,time+duration);
}
export function createAudioMixer({Context=globalThis.AudioContext||globalThis.webkitAudioContext,fetchAudio=globalThis.fetch,makeAudio=()=>new Audio(),manifest={},wait=ms=>new Promise(r=>setTimeout(r,ms)),random=Math.random}={}){
  let ctx=null,master=null,compressor=null,speechEQ=null,closed=false,settings={...DEFAULT_AUDIO},scene=null,previous=null,voiceOwner=null,voiceSeq=0,sceneSeq=0,resumeTask=null,activeVoice=null;
  let cacheBytes=0, sfxActive=null,sfxName=null,sfxAbilityId=null,sfxSeq=0,sfxQuietUntil=0,abilityGame="",playedAbilities=new Set(),deferredAbilities=new Map(),voiceMix=null,roomIR=null,previewAudio=null;
  const pickSfx=createSfxPicker(manifest,random);
  const voiceProfile=['legacy','v2','service'].includes(manifest.voiceProfile)?manifest.voiceProfile:'service';
  const serviceVoice=voiceProfile==='service';
  const sourceGains=new WeakMap();
  const nodes={},loops={music:{key:null,seq:0,current:null,tail:null},ambience:{key:null,seq:0,current:null,tail:null}},cache=new Map(),pending=new Map(),failed=new Map(),abort=new AbortController();
  function initialise(){
    if(ctx||closed||!Context)return !!ctx;
    try{
      try{ctx=new Context({sampleRate:32000});}catch{ctx=new Context();}
      master=ctx.createGain();master.gain.value=0;
      compressor=ctx.createDynamicsCompressor();compressor.threshold.value=-2;compressor.knee.value=0;compressor.ratio.value=20;compressor.attack.value=.003;compressor.release.value=.15;
      master.connect(compressor);compressor.connect(ctx.destination);
      for(const b of buses){const n=ctx.createGain();n.gain.value=0;nodes[b]=n;}
      // Leave the selected voice, ambience and dry impacts untouched. Make
      // room for consonants in the backing track while someone is speaking.
      speechEQ=null;
      if(ctx.createBiquadFilter){
        const filter=ctx.createBiquadFilter();
        if(filter?.frequency&&filter.Q&&filter.gain){
          filter.type='peaking';filter.frequency.value=2450;filter.Q.value=.82;filter.gain.value=0;
          filter.connect(master);speechEQ=filter;
        }
      }
      for(const b of buses)nodes[b].connect(b==='music'&&speechEQ?speechEQ:master);
      applyLevels(0);
      return true;
    } catch {try{void ctx?.close();}catch{}ctx=null;return false;}
  }
  async function ensureRunning(){
    if(!initialise()||closed)return false;
    if(ctx.state==='running')return true;
    if(!resumeTask)resumeTask=(async()=>{try{await Promise.race([ctx.resume(),wait(300)]);}catch{}})().finally(()=>{resumeTask=null;});
    await resumeTask;return ctx.state==='running'&&!closed;
  }
  function levels(){return audioLevels(settings,{speaking:!!voiceOwner,playerSpeaking:scene?.playerSpeaking,conversation:scene?.conversation,paused:scene?.paused,effectEmphasis:manifest.effectProfile==='v3'&&!!sfxActive&&importantSfx(sfxName),musicMix:scene?.musicMix});}
  // Only the SFX bus is adjusted by cue start/end. Never re-ramp the approved
  // narrator's dry, radio or room branches, nor restart its duck envelopes.
  function updateEffectLevel(before,duration=.025){
    if(manifest.effectProfile!=='v3'||!ctx||closed)return;
    const after=levels().sfx;
    if(before!==after)ramp(nodes.sfx.gain,after,ctx.currentTime,duration);
  }
  function applyLevels(duration=.08){
    if(!ctx||closed)return;
    const values=levels(),t=ctx.currentTime;
    ramp(master.gain,values.master,t,duration);
    if(speechEQ){
      const db=voiceOwner?-4:scene?.playerSpeaking?-3:scene?.conversation?-2:0;
      ramp(speechEQ.gain,db,t,duration);
    }
    for(const b of buses)ramp(nodes[b].gain,values[b],t,duration);
    if(voiceMix?.energetic&&!voiceMix.fading)voiceMix.energetic.set(settings,t,duration);
    else if(voiceMix&&!voiceMix.fading){const m=voiceMix.wet?voiceRoomMix(settings.voiceSpace,voiceProfile,settings.voiceMetal):{dry:1,band:0,wet:0,reflection:0};ramp(voiceMix.dry.gain,m.dry,t,duration);if(voiceMix.band)ramp(voiceMix.band.gain,m.band,t,duration);if(voiceMix.wet)ramp(voiceMix.wet.gain,m.wet,t,duration);if(voiceMix.reflection)ramp(voiceMix.reflection.gain,m.reflection,t,duration);if(voiceMix.presence)ramp(voiceMix.presence.gain,2.5*settings.voicePresence/100,t,duration);}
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
        if(path.includes('/music-'))smoothLoopSeam(buffer);
        sourceGains.set(buffer,assetGain(buffer,path.includes('/sfx-')?'sfx':'music',path));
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
  function startBuffer(b,buffer,volume=1,loop=false,onend=null,startSec=0){
    const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;source.loop=loop;gain.gain.value=volume;source.connect(gain);gain.connect(nodes[b]);const entry={source,gain};
    source.onended=()=>{try{source.disconnect();gain.disconnect();}catch{}onend?.(entry);};
    const offset=loop&&Number.isFinite(startSec)&&buffer.duration>0?startSec%buffer.duration:0;
    if(offset>0)source.start(0,offset);else source.start();return entry;
  }
  async function transition(b,path,startSec=0){
    const l=loops[b];if(l.key===path&&(l.current||!path||l.loading))return;
    // Once a track is playing, do not restart on lobby->rules, card reveal,
    // discussion->defense or vote->runoff. Only a genuinely new musical cue
    // uses the curated offset. Coalesced loads carry the newest desired offset.
    l.key=path;l.startSec=startSec;++l.seq;
    const fadeSeconds=b==='music'&&manifest.musicProfile==='cinematic'?.85:FADE_MS/1000;
    if(l.loading)return; // only one decode per music bus; coalesce rapid cuts
    l.loading=true;
    try{
      while(!closed){
        const desired=l.key,gen=l.seq,offset=l.startSec??0;
        if(l.current&&l.currentKey===desired)return; // A→cold B→A keeps the live A transport
        if(!desired){if(l.tail)disconnect(l.tail);l.tail=l.current;l.current=null;l.currentKey=null;fadeTrack(l.tail,fadeSeconds);return;}
        const buffer=await load(desired);
        if(closed)return;if(gen!==l.seq)continue;
        if(!buffer){if(l.tail)disconnect(l.tail);l.tail=l.current;l.current=null;l.currentKey=null;fadeTrack(l.tail,fadeSeconds);return;}
        if(l.tail)disconnect(l.tail);
        l.tail=l.current;l.current=startBuffer(b,buffer,0,true,null,offset);l.currentKey=desired;
        const level=sourceGains.get(buffer)??0,t=ctx.currentTime;
        if(l.tail&&b==='music'&&manifest.musicProfile==='cinematic'){
          // Constant power for different beds. Piecewise ramps, so another
          // cut can cancel this envelope at its current value at any time.
          const out=l.tail.gain.gain,into=l.current.gain.gain,from=out.value;
          if(out.cancelAndHoldAtTime)out.cancelAndHoldAtTime(t);
          else{out.cancelScheduledValues(t);out.setValueAtTime(from,t);}
          into.setValueAtTime?.(0,t);
          for(let i=1;i<=16;i++){
            const angle=i*Math.PI/32,when=t+fadeSeconds*i/16;
            into.linearRampToValueAtTime(level*Math.sin(angle),when);
            out.linearRampToValueAtTime(i===16?0:from*Math.cos(angle),when);
          }
          try{l.tail.source.stop(t+fadeSeconds+.02);}catch{}
        }else{
          ramp(l.current.gain.gain,level,t,fadeSeconds);
          fadeTrack(l.tail,fadeSeconds);
        }
        return;
      }
    }finally{l.loading=false;}
  }
  let accent=null,tickPhase=null,lastSecond=Infinity,accentSeed=0;
  function stopAccent(){
    if(accent){fadeTrack(accent,.015);accent=null;}
  }
  function playAccent(kind){
    if(kind==='interlock'||kind==='release')stopAccent();
    if(!kind||!ctx?.createBuffer||ctx.state!=='running'||closed||settings.muted||!settings.sfx||
      !manifest.sfxEnabled||scene?.paused||sfxName||deferredAbilities.size||accent||
      (voiceOwner&&!(kind==='mic'&&activeVoice?.inTail))||
      (scene?.playerSpeaking&&kind!=='mic'&&kind!=='radio'))return;
    const pcm=accentPCM(kind,ctx.sampleRate,++accentSeed);
    const buffer=ctx.createBuffer(1,pcm.length,ctx.sampleRate);
    buffer.copyToChannel(pcm,0);
    const gain=kind==='radio'?.38:kind==='mic'?1:kind==='interlock'?.83:kind==='tick'?.45:.61;
    accent=startBuffer('sfx',buffer,gain,false,entry=>{if(accent===entry)accent=null;});
  }
  // Sample the TV's own corrected clock. Don't schedule a second timer,
  // catch up missed ticks on reconnect or replay one after a clock correction.
  function countdown(view,seconds){
    if(!view?.tv||view.paused||!view.deadline||!ballotPhases.has(view.phase)||
      !previous||!view.phaseId||previous.phaseId!==view.phaseId||previous.gameId!==view.gameId||!Number.isInteger(seconds))return;
    if(tickPhase!==view.phaseId){tickPhase=view.phaseId;lastSecond=Infinity;}
    if(seconds>=lastSecond)return;
    lastSecond=seconds;
    if(seconds>0&&seconds<=5)playAccent(seconds===1?'last':'tick');
  }
  function stopSfx(){
    stopAccent();
    const before=levels().sfx;
    sfxSeq++;sfxName=null;sfxAbilityId=null;
    if(sfxActive){sfxQuietUntil=Math.max(sfxQuietUntil,(ctx?.currentTime??0)+.04);fadeTrack(sfxActive,.018);sfxActive=null;}
    updateEffectLevel(before,.018);
  }
  // Card and ability cues describe actual visible events. They must not be
  // silently lost if a previous narrator line is still finishing; the SFX
  // bus already applies an extra −12.4 dB while voice owns the foreground.
  // These are actual visible public state changes, not chatter cues. Readiness
  // and a completed ballot/verdict must survive a prior optional line fading.
  // The SFX bus remains ducked by 12.4 dB; no simultaneous foreground effects.
  const publicBeats=new Set(["ready","vote","tally","ballot-close","eliminated","dossier","door","finale","rules","round","discussion","shelter"]);
  const majorBeats=new Set(['vote','tally','ballot-close','eliminated','dossier','door','finale','rules','round','discussion','shelter','ability-reveal','ability-change','ability-vote']);
  const importantSfx=name=>majorBeats.has(name)||CARD_SOUNDS.has(name);
  const allowedDuringVoice=name=>publicBeats.has(name)||CARD_SOUNDS.has(name)||String(name).startsWith("ability-");
  const effectAllowed=name=>!!name&&!!ctx&&!closed&&!scene?.paused&&(!scene?.playerSpeaking||CARD_SOUNDS.has(name))&&(!voiceOwner||allowedDuringVoice(name))&&!settings.muted&&settings.sfx>0;
  function consumeAbility(id){
    if(id===null)return;
    deferredAbilities.delete(id);playedAbilities.add(id);
  }
  function flushMutedAbilities(){
    for(const id of deferredAbilities.keys())consumeAbility(id);
  }
  function drainAbilities(){
    if(sfxName||!ctx||closed||scene?.paused||scene?.playerSpeaking||!manifest.sfxEnabled||settings.muted||settings.sfx<=0)return;
    const entry=deferredAbilities.entries().next().value;
    if(entry)void playEffect(entry[1],[],entry[0]);
  }
  async function playEffect(name,after=[],abilityId=null){
    if(!effectAllowed(name)||(abilityId!==null&&scene?.playerSpeaking))return;
    stopSfx();sfxName=name;sfxAbilityId=abilityId;const ticket=sfxSeq,st=sceneSeq,path=pickSfx(name);
    const current=()=>!closed&&ticket===sfxSeq&&sceneSeq===st;
    const next=()=>{if(!current())return;sfxName=null;sfxAbilityId=null;if(after.length)void playEffect(after[0],after.slice(1));else drainAbilities();};
    if(!path){consumeAbility(abilityId);next();return;}
    let buffer=await load(path);
    if(!buffer&&path!=='/audio/sfx-'+name+'.ogg'&&current())buffer=await load('/audio/sfx-'+name+'.ogg');
    if(!current())return;
    // A cold decode cancelled by a new phase has not consumed the ability:
    // its public cue remains deferred. Missing files are terminal for this
    // event, so the queue cannot spin or suppress later valid effects.
    if(!buffer){consumeAbility(abilityId);next();return;}
    const hold=Math.max(0,(sfxQuietUntil-ctx.currentTime)*1000);
    if(hold>0)await wait(Math.min(40,hold));
    if(!current())return;
    if(!effectAllowed(name)||(abilityId!==null&&scene?.playerSpeaking)){sfxName=null;sfxAbilityId=null;return;}
    const before=levels().sfx;
    sfxActive=startBuffer('sfx',buffer,sourceGains.get(buffer)??0,false,entry=>{
      if(sfxActive!==entry)return;
      const prior=levels().sfx;sfxActive=null;updateEffectLevel(prior,.035);next();
    });
    consumeAbility(abilityId);
    updateEffectLevel(before);
  }
  function setSettings(patch){
    const clean=validatedAudioPatch(patch);if(Object.entries(clean).every(([k,v])=>settings[k]===v))return;
    settings={...settings,...clean};applyLevels(.08);
    if(previewAudio&&(settings.muted||!settings.master||!settings.voice))stopVoicePreview();
    if(settings.muted||settings.sfx===0){stopSfx();flushMutedAbilities();}
  }
  async function sync(v,visibleAbilityId=null){
    if(closed||!v?.tv)return;
    if(abilityGame!==v.gameId){abilityGame=v.gameId;playedAbilities.clear();deferredAbilities.clear();}
    if(v.audioSettings)setSettings(v.audioSettings);
    const visibleAbility=visibleAbilityId&&!playedAbilities.has(visibleAbilityId)&&!deferredAbilities.has(visibleAbilityId)?v.abilityEvents?.find(e=>e.id===visibleAbilityId):null;
    if(visibleAbility){
      const cue=abilitySound(visibleAbility,manifest);
      // Only a renderer-visible public event is eligible. Private hand
      // values are not inspected. Muted effects do not leak on later unmute.
      if(cue&&manifest.sfx?.includes(cue)&&manifest.sfxEnabled&&!settings.muted&&settings.sfx>0)deferredAbilities.set(visibleAbility.id,cue);
      else playedAbilities.add(visibleAbility.id);
    }
    const beat=stageAccent(previous,v);
    const next=sceneAudio(v,manifest),effects=stagedSfx(previous,v,null,manifest);
    const changed=!scene||scene.music!==next.music||scene.ambience!==next.ambience||scene.playerSpeaking!==next.playerSpeaking||scene.conversation!==next.conversation||scene.paused!==next.paused||scene.musicMix?.idleLufs!==next.musicMix?.idleLufs||scene.musicMix?.duckDb!==next.musicMix?.duckDb||scene.musicMix?.playerDuckDb!==next.musicMix?.playerDuckDb;
    const shotChanged=!previous||previous.phaseId!==v.phaseId||previous.gameId!==v.gameId;
    // Keep an ordinary card foley across announcing -> speaking; queued
    // ability audio waits through live speech/defense, even when it uses
    // the same physical asset family as an ordinary card.
    const a=previous?.lastRevealed,b=v.lastRevealed;
    const sameReveal=previous?.gameId===v.gameId&&previous?.phase==='reveal'&&v.phase==='reveal'&&previous.speakerStage==='announcing'&&v.speakerStage==='speaking'&&previous.activeId===v.activeId&&a?.playerId===v.activeId&&b?.playerId===v.activeId&&a?.card?.revealed&&b?.card?.revealed&&a.card.id===b.card.id&&a.card.categoryId===b.card.categoryId&&!next.paused&&sfxAbilityId===null&&CARD_SOUNDS.has(sfxName)&&effects.length===0;
    if((shotChanged||changed)&&!sameReveal){sceneSeq++;stopSfx();}
    const gen=sceneSeq;scene=next;previous=v;if(previewAudio&&(next.playerSpeaking||shotChanged&&v.phase!=='lobby'))stopVoicePreview();
    if(!(await ensureRunning())||closed||gen!==sceneSeq)return;
    if(changed&&!voiceOwner)applyLevels(.10);
    else if(changed&&voiceOwner)applyLevels(ATTACK_MS/1000);
    void transition('music',next.music,next.musicStartSec);void transition('ambience',next.ambience);
    if(effects.length&&manifest.sfxEnabled)void playEffect(effects[0],effects.slice(1));
    else {
      drainAbilities();
      if(previous===v)playAccent(beat);
    }
  }
  function releaseVoice(owner){
    if(voiceOwner!==owner)return;voiceOwner=null;applyLevels(RELEASE_MS/1000);
  }
  function createVoiceElement({preview=false}={}){
    const a=makeAudio(),originalPlay=a.play.bind(a),originalPause=a.pause.bind(a);
    const owner=++voiceSeq;let source=null,active=false,serial=0,chain=[],tailTimer=0,fadeTimer=0;
    function wire(){
      source??=ctx.createMediaElementSource(a);if(!manifest.voiceProfile&&ctx.createOscillator&&ctx.createWaveShaper&&ctx.createDelay){try{const energetic=wireEnergeticVoice(ctx,source,nodes.voice);voiceMix={owner,energetic};return;}catch{/* Partial native DSP is disposed; the service graph keeps the line intelligible. */}}const dry=ctx.createGain(),sum=ctx.createGain();sum.gain.value=voiceProfile==='legacy'?1:VOICE_CORE_GAIN;source.connect(dry);dry.connect(sum);sum.connect(nodes.voice);chain=[dry,sum];let wet=null,band=null,reflection=null,presence=null;
      try{if(ctx.createConvolver&&ctx.createBuffer&&ctx.createBiquadFilter){
        const filter=(type,hz)=>{const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=hz;chain.push(f);return f;};
        const bh=filter('highpass',serviceVoice?175:250),bl=filter('lowpass',serviceVoice?5300:3500),peak=filter('peaking',serviceVoice?2100:1600);peak.gain.value=serviceVoice?1.8:2.4;peak.Q.value=1;band=ctx.createGain();chain.push(band);source.connect(bh);bh.connect(bl);bl.connect(peak);peak.connect(band);band.connect(sum);
        if(!roomIR){roomIR=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*(serviceVoice?SERVICE_VOICE_ROOM_SECONDS:1.252)),ctx.sampleRate);for(let c=0;c<2;c++)roomIR.copyToChannel((serviceVoice?serviceRoomImpulse:roomImpulse)(ctx.sampleRate,c),c);}
        const hp=filter('highpass',serviceVoice?210:150),lp=filter('lowpass',serviceVoice?4300:4900),room=ctx.createConvolver();wet=ctx.createGain();room.normalize=false;room.buffer=roomIR;chain.push(room,wet);sum.connect(hp);hp.connect(lp);lp.connect(room);room.connect(wet);wet.connect(nodes.voice);
        if(ctx.createDelay){const rh=filter('highpass',serviceVoice?350:250),rl=filter('lowpass',serviceVoice?4100:3100),delay=ctx.createDelay(.2);delay.delayTime.value=serviceVoice?.034:.116;reflection=ctx.createGain();chain.push(delay,reflection);sum.connect(rh);rh.connect(rl);rl.connect(delay);delay.connect(reflection);reflection.connect(nodes.voice);}
        if(serviceVoice){presence=filter('peaking',2200);presence.gain.value=0;presence.Q.value=.85;sum.disconnect(nodes.voice);sum.connect(presence);presence.connect(nodes.voice);}
      }}catch{for(const n of chain.slice(2))try{n.disconnect();}catch{}chain=chain.slice(0,2);wet=null;band=null;reflection=null;presence=null;if(serviceVoice){try{sum.disconnect();sum.connect(nodes.voice);}catch{}}}
      voiceMix={owner,dry,band,wet,reflection,presence};
    }
    const cleanup=()=>{clearTimeout(tailTimer);clearTimeout(fadeTimer);tailTimer=fadeTimer=0;serial++;active=false;if(voiceMix?.owner===owner){voiceMix.energetic?.stop();for(const k of ['dry','band','wet','reflection'])try{if(voiceMix[k])voiceMix[k].gain.value=0;}catch{}voiceMix=null;}if(chain.length){try{source?.disconnect();}catch{}for(const n of chain)try{n.disconnect();}catch{}chain=[];}if(activeVoice?.owner===owner)activeVoice=null;if(previewAudio===a)previewAudio=null;if(preview){try{a.removeAttribute?.('src');a.load?.();}catch{}}releaseVoice(owner);};
    // Natural speech ending leaves the room response time to decay. Any explicit
    // pause/cancel still disconnects every node immediately, including tail.
    a.addEventListener('ended',()=>{
      if(activeVoice?.owner===owner)activeVoice.inTail=true;
      if(voiceMix?.owner===owner&&voiceMix.energetic){tailTimer=setTimeout(cleanup,100);return;}
      if(!active||voiceMix?.owner!==owner||!voiceMix?.wet||(settings.voiceSpace<=0&&(!serviceVoice||settings.voiceMetal<=0))){cleanup();return;}
      fadeTimer=setTimeout(()=>{
        if(voiceMix?.owner!==owner)return;
        const t=ctx.currentTime;
        for(const n of [voiceMix.wet,voiceMix.reflection])if(n)ramp(n.gain,0,t,serviceVoice?.08:.14);
      },serviceVoice?200:900);
      tailTimer=setTimeout(cleanup,serviceVoice?280:1040);
    });a.addEventListener('error',()=>{if(active||chain.length)cleanup();});
    a.play=async()=>{
      const generation=++serial;if(closed||!(await ensureRunning())||generation!==serial)throw Error('Локальный звук недоступен');
      if(preview&&(settings.muted||!settings.master||!settings.voice||voiceOwner&&!activeVoice?.preview||scene?.playerSpeaking))throw Error('Диктор или игрок уже говорит');
      if(!preview&&previewAudio)stopVoicePreview();
      stopAccent();
      voiceOwner=owner; // claim before cleanup of older tail, never briefly release duck
      if(activeVoice&&activeVoice.owner!==owner)activeVoice.retire();
      clearTimeout(tailTimer);clearTimeout(fadeTimer);tailTimer=fadeTimer=0;
      try{if(!chain.length&&voiceMix?.owner!==owner)wire();}catch(e){cleanup();throw e;}
      activeVoice={owner,preview,retire:()=>{cleanup();try{originalPause();}catch{}}};active=true;applyLevels(ATTACK_MS/1000); // current event tail ducks; never start new SFX during speech
      await wait(ATTACK_MS+15);
      if(closed||generation!==serial||!active||voiceOwner!==owner)throw Error('Реплика отменена');
      try{a.preservesPitch=true;const frozen=a.shlyuzPlaybackRate; a.playbackRate=Number.isFinite(frozen)&&frozen>=1&&frozen<=1.24?frozen:voicePlaybackRate(settings);return await originalPlay();}catch(e){if(generation===serial)cleanup();throw e;}
    };
    a.pause=()=>{cleanup();return originalPause();};
    // A public vote may finish before its optional announcement. Fade that
    // obsolete voice's own graph, never a new cue or a critical card readout.
    a.fadeOut=async(ms=120)=>{
      if(!active||a.paused||a.ended||voiceMix?.owner!==owner)return;
      const mix=voiceMix,duration=Math.max(.06,Math.min(.18,ms/1000)),t=ctx.currentTime;
      mix.fading=true;mix.energetic?.fade(t,duration);
      for(const k of ['dry','band','wet','reflection'])if(mix[k])ramp(mix[k].gain,0,t,duration);
      await wait(duration*1000+12);
    };
    return a;
  }
  function stopVoicePreview(){const a=previewAudio;previewAudio=null;if(a)try{a.pause();}catch{}}
  async function previewVoice(){
    if(closed||settings.muted||!settings.master||!settings.voice||voiceOwner&&!activeVoice?.preview||scene?.playerSpeaking)return false;
    stopVoicePreview();const a=createVoiceElement({preview:true});previewAudio=a;a.src='/tts-preview';
    try{await a.play();return previewAudio===a;}catch{if(previewAudio===a)stopVoicePreview();return false;}
  }
  async function unlock(){
    if(!(await ensureRunning())||closed)return;
    applyLevels(.10);
    if(scene){void transition('music',scene.music,scene.musicStartSec);void transition('ambience',scene.ambience);drainAbilities();}
  }
  function close(){
    if(closed)return;closed=true;stopVoicePreview();activeVoice?.retire();abort.abort();stopSfx();for(const l of Object.values(loops)){l.seq++;disconnect(l.current);disconnect(l.tail);}
    cache.clear();pending.clear();deferredAbilities.clear();playedAbilities.clear();cacheBytes=0;voiceOwner=null;
    try{void ctx?.close();}catch{}
  }
  return {sync,countdown,setSettings,createVoiceElement,previewVoice,stopVoicePreview,unlock,close,state:()=>({running:ctx?.state==='running',settings:{...settings},levels:levels(),scene:{...scene},cacheBytes})};
}
