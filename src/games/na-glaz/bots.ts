
/** Server-side, explicitly marked local test bots. No hidden answers used.
 * Only the same player DTO as a real phone is read; no network or timers here. */
import {getPlayerView,MIN_GUESS,MAX_GUESS} from './rules.ts';
import type {Game,Action,Direction} from './rules.ts';
function hash(s:string):number{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function unit01(key:string){return (hash(key)+.5)/4294967296;}
function clamp(n:number,min=MIN_GUESS,max=MAX_GUESS){return Math.max(min,Math.min(max,Math.round(n)));}
function nice(n:number){const magnitude=Math.abs(n);if(magnitude<30)return Math.round(n);const step=10**Math.max(0,Math.floor(Math.log10(magnitude))-1);return Math.round(n/step)*step;}
/** Rough, intentionally fallible estimates based only on human-readable prompt.
 * Broad logarithmic sampling prevents all bots from choosing the same order. */
function estimate(text:string,unit:string,key:string){
 const t=text.toLocaleLowerCase('ru'),u=unit.toLocaleLowerCase('ru').trim();
 if(/температур|мороз|градус/.test(t+' '+u))return clamp(nice(-40+unit01(key)*95));
 let lo=2,hi=1000;
 if(/сердец|сердца|сколько сердец/.test(t+' '+u)){lo=1;hi=6;}
 else if(/ступен/.test(t+' '+u)){lo=70;hi=1800;}
 else if(/детал|элемент|фрагмент/.test(t+' '+u)){lo=100;hi=/рекорд|гигант|пазл/.test(t)?800000:20000;}
 else if(/тонн/.test(u)){lo=20;hi=60000;}
 else if(/грам|мг/.test(u)){lo=10;hi=20000;}
 else if(/кг|килограмм/.test(u)){lo=1;hi=18000;}
 else if(/километр|^км$/.test(u)){lo=5;hi=120000;}
 else if(/сантиметр|^см$/.test(u)){lo=10;hi=3500;}
 else if(/метр|^м$/.test(u)){lo=3;hi=4500;}
 else if(/минут/.test(u)){lo=3;hi=/сут|день|планет/.test(t)?4000:1000;}
 else if(/час/.test(u)){lo=2;hi=/венер|планет/.test(t)?7000:300;}
 else if(/секунд/.test(u)){lo=1;hi=5000;}
 else if(/год|лет/.test(u)){lo=1;hi=2000;}
 else if(/процент|%/.test(u)){lo=1;hi=100;}
 else if(/коллекц|рекорд/.test(t)){lo=100;hi=50000;}
 const sample=Math.exp(Math.log(lo)+unit01(key)*Math.log(hi/lo));return clamp(nice(sample));
}
function viewFor(game:Game,botId:string,now:number){
 if(!Number.isFinite(now)||!game.playerIds.includes(botId)||game.deadlineAt===null||now>=game.deadlineAt)return null;
 if(game.phase!=='prompt'&&game.phase!=='revise')return null;
 const v=getPlayerView(game,botId);return v.canSubmit&&v.question?v:null;
}
export function botDelay(game:Game,botId:string,seat:number,now:number):number|null{
 const v=viewFor(game,botId,now);if(!v)return null;
 // Stable seat staggering plus deterministic jitter. At most ~2.5 seconds,
 // leaves time for the human and never schedules beyond authoritative deadline.
 const safeSeat=Number.isFinite(seat)?Math.max(0,Math.min(9,Math.floor(seat))):0;
 const target=530+safeSeat*145+(hash(game.phaseId+'|'+botId+'|delay')%510);
 return Math.max(0,Math.min(target,game.deadlineAt!-now-25));
}
export function botAction(game:Game,botId:string,now:number):Action|null{
 const v=viewFor(game,botId,now);if(!v)return null;
 const phaseId=v.phaseId,key=game.gameId+'|'+v.round+'|'+v.phase+'|'+botId;
 const question=v.question!;
 if(v.phase==='revise'){
  if(typeof v.firstGuess!=='number')return null;
  const median=v.hint?.median;
  if(median===null||median===undefined||unit01(key+'|keep')<.30)return{type:'keep',phaseId};
  const revised=clamp(nice(v.firstGuess+(median-v.firstGuess)*(.45+.45*unit01(key+'|weight'))));
  return revised===v.firstGuess?{type:'keep',phaseId}:{type:'submit',phaseId,value:revised};
 }
 if(v.roundKind==='difference'){
  if(!question.comparison)return null;
  const left=estimate(question.comparison.leftText,question.unit,key+'|left'),right=estimate(question.comparison.rightText,question.unit,key+'|right');
  const direction:Direction=left>right?'left':left<right?'right':'equal';
  const gap=clamp(Math.abs(left-right),0,MAX_GUESS);
  return{type:'submit',phaseId,value:{direction,gap}};
 }
 const value=estimate(question.text,question.unit,key+'|estimate');
 if(v.roundKind==='range'){
  const half=Math.max(1,Math.round(Math.abs(value)*(.20+.50*unit01(key+'|range'))));
  return{type:'submit',phaseId,value:{lower:clamp(value-half),upper:clamp(value+half)}};
 }
 return{type:'submit',phaseId,value};
}
/** Optional convenience for server schedulers; action must be recomputed at fire,
 * since the returned phase can become stale due to human submissions. */
export function planBotAction(game:Game,botId:string,now:number,seat=game.playerIds.indexOf(botId)){
 const afterMs=botDelay(game,botId,seat,now),action=botAction(game,botId,now);
 return afterMs===null||!action?null:{afterMs,action};
}
