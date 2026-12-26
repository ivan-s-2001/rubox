'use strict';
const {createHash,randomBytes}=require('node:crypto');
const digest=x=>createHash('sha256').update(x).digest('hex');
const TIE_VERSION='rubox-telephone/tie-v1';
const tieCommit=secret=>digest(TIE_VERSION+'|'+secret);
const tieRank=(secret,id)=>digest(TIE_VERSION+'|'+secret+'|'+JSON.stringify(id));
const LIMITS=Object.freeze({text:96,strokes:24,strokePoints:64,points:512});
const COLORS=Object.freeze(['#17202a','#b72b78','#e84b48','#edaf42','#3e8865','#2877bf','#795ab3','#a26446']);
const WIDTHS=Object.freeze([2,4,8,14]);
const TIMING=Object.freeze({phrase:35000,draw:55000,caption:35000,revealMin:1500,revealMax:10000,vote:45000});
const THEMES=Object.freeze(['Кто-то совершил странный поступок на работе','У всех внезапно отказала бытовая техника','Человек придумал совершенно бесполезное изобретение','Неловкий случай на семейном празднике','Слишком серьёзный охранник делает смешную вещь','Нелепая соседская сенсация','Обычный предмет получил повышение','Закончилась самая странная поездка','Что-то ужасно непрактичное доставили курьером','Где-то открылась необычная выставка','Один участник решил стать экспертом во всём','Питомец устроился на человеческую работу']);
const BOT_LINES=Object.freeze(['Суровый кот проверяет пропуск у огурца','Начальник сдал экзамен по лежанию на диване','Курьер доставил одну ложку супа','Бабушка поймала Wi-Fi в кастрюлю','Пылесос получил грамоту за безделье','Жаба организовала корпоратив на гаражах','Утюг ищет квартиру с видом на утюг','Чайник объявил пятиминутку молчания','Робот попросил отпуск от понедельников','Охранник пустил табурет без паспорта','Мандарин обвинил будильник в прогуле','Сосед покупает второй соседский холодильник']);
const clone=x=>JSON.parse(JSON.stringify(x));
const numberTime=(n,fallback=0)=>Number.isFinite(n)?Math.max(fallback,Math.floor(n)):fallback;
function hash(seed){let h=2166136261;for(const c of String(seed)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0||0xa39e7a12}
function rand(s){let x=s.rng>>>0;x^=x<<13;x^=x>>>17;x^=x<<5;s.rng=x>>>0;return(s.rng>>>0)/4294967296}
function shuffle(s,a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rand(s)*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const player=(s,id)=>s.players.find(p=>p.id===id);
const chainFor=(s,i)=>(i-s.step+s.players.length)%s.players.length;
const stepType=s=>s.step===0?'phrase':s.step%2?'draw':'caption';
const own=(map,key)=>Object.prototype.hasOwnProperty.call(map,key);
function cleanText(x){if(typeof x!=='string')return null;const t=x.normalize('NFC').replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/gu,' ').trim();return [...t].length>=2&&[...t].length<=LIMITS.text?t:null}
function cleanDrawing(x){
 if(!Array.isArray(x)||!x.length||x.length>LIMITS.strokes)return null;
 let count=0;const result=[];
 for(const line of x){
  if(!line||typeof line!=='object'||Array.isArray(line)||Object.keys(line).sort().join(',')!=='color,points,width'||!COLORS.includes(line.color)||!WIDTHS.includes(line.width)||!Array.isArray(line.points)||line.points.length<2||line.points.length>LIMITS.strokePoints)return null;
  count+=line.points.length;if(count>LIMITS.points)return null;
  const points=[];for(const p of line.points){if(!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)||v<0||v>1))return null;points.push(p.map(v=>Math.round(v*1000)/1000))}
  result.push({color:line.color,width:line.width,points})
 }
 return result
}
function publicEntry(e,includeAuthor=false){if(!e)return null;const r={kind:e.kind,content:clone(e.content),missed:e.missed};if(includeAuthor)Object.assign(r,{id:e.id,author:e.author,step:e.step});return r}
function init(players,seed=1,now=Date.now()){
 if(!Array.isArray(players)||players.length<4||players.length>10)throw Error('Нужно от 4 до 10 игроков');
 const ps=players.map((p,i)=>{if(!p||typeof p.id!=='string'||p.id.length>64||!p.id.length||!cleanText(p.name))throw Error('Некорректный игрок #'+i);return{id:p.id,name:cleanText(p.name),bot:!!p.bot}});
 if(new Set(ps.map(p=>p.id)).size!==ps.length)throw Error('Повторяющийся ID');
 const start=numberTime(now);
 const s={players:ps,host:(ps.find(p=>!p.bot)||ps[0]).id,rng:hash(seed),seed:String(seed),phase:'input',step:0,turn:1,startedAt:start,now:start,deadline:start+TIMING.phrase,submissions:Object.create(null),votes:Object.create(null),chains:ps.map(()=>[]),revealOrder:[],revealChain:0,revealItem:0,revealStartedAt:0,scores:null,winner:null};
 s.tieSecret=randomBytes(32).toString('hex');s.tieCommit=tieCommit(s.tieSecret);s.themes=shuffle(s,THEMES).slice(0,ps.length);s.revealOrder=shuffle(s,ps.map((_,i)=>i));return s
}
const allInput=s=>s.players.every(p=>own(s.submissions,p.id));
const allVoted=s=>s.players.every(p=>own(s.votes,p.id));
function record(s,p,content,missed,now){const c=chainFor(s,s.players.indexOf(p));Object.defineProperty(s.submissions,p.id,{value:true,enumerable:true,writable:true,configurable:true});s.chains[c][s.step]={id:'c'+c+'s'+s.step,author:p.id,kind:stepType(s),content,missed,step:s.step,elapsed:Math.max(0,now-s.startedAt)}}
function closeInput(s,now){
 for(const p of s.players)if(!own(s.submissions,p.id))record(s,p,stepType(s)==='draw'?[]:'(Ответ не успел родиться)',true,now);
 s.turn++;
 if(s.step+1===s.players.length){s.phase='reveal';s.revealChain=0;s.revealItem=0;s.revealStartedAt=now;s.deadline=now+TIMING.revealMax}
 else{s.step++;s.submissions=Object.create(null);s.startedAt=now;s.deadline=now+TIMING[stepType(s)]}
}
function nextReveal(s,now,skipStory=false){s.turn++;s.revealItem=skipStory?s.players.length:s.revealItem+1;if(s.revealItem===s.players.length){s.revealItem=0;s.revealChain++}if(s.revealChain===s.chains.length){s.phase='vote';s.startedAt=now;s.deadline=now+TIMING.vote;return}s.revealStartedAt=now;s.deadline=now+TIMING.revealMax}
const candidates=(s,id)=>s.chains.flat().filter(e=>e.step!==0&&!e.missed&&e.author!==id);
function tally(s){
 const rows=s.players.map(p=>({id:p.id,name:p.name,points:0,firsts:0,voters:0,onTime:0}));
 const rb=new Map(rows.map(r=>[r.id,r])),eb=new Map(s.chains.flat().map(e=>[e.id,e]));
 for(const e of s.chains.flat())if(!e.missed)rb.get(e.author).onTime++;
 for(const [voter,vote] of Object.entries(s.votes)){const credited=new Set();vote.forEach((eid,i)=>{const e=eb.get(eid);if(!e||e.author===voter||e.missed||e.step===0)return;const r=rb.get(e.author);r.points+=i===0?2:1;if(i===0)r.firsts++;if(!credited.has(r.id)){r.voters++;credited.add(r.id)}})}
 rows.sort((a,b)=>b.points-a.points||b.firsts-a.firsts||b.voters-a.voters||b.onTime-a.onTime||tieRank(s.tieSecret,a.id).localeCompare(tieRank(s.tieSecret,b.id))||a.id.localeCompare(b.id));
 const [top,runner]=rows; s.winner=top.id;s.winnerReason=top.points!==runner.points?'points':top.firsts!==runner.firsts?'firsts':top.voters!==runner.voters?'voters':top.onTime!==runner.onTime?'onTime':'draw';
 if(s.winnerReason==='draw'){const tied=rows.filter(r=>r.points===top.points&&r.firsts===top.firsts&&r.voters===top.voters&&r.onTime===top.onTime);s.tieProof={version:TIE_VERSION,seed:s.tieSecret,commitment:s.tieCommit,candidates:tied.map(r=>({id:r.id,rank:tieRank(s.tieSecret,r.id)})),winner:top.id}}
 s.scores=rows;s.phase='done';s.deadline=null;s.turn++
}
function tick(s,now=Date.now()){now=numberTime(now,s.now);s.now=now;if(s.phase==='input'&&(allInput(s)||now>=s.deadline)){closeInput(s,now);return true}if(s.phase==='reveal'&&now>=s.deadline){nextReveal(s,now);return true}if(s.phase==='vote'&&(allVoted(s)||now>=s.deadline)){tally(s);return true}return false}
const fail=reason=>({ok:false,reason});
function act(s,id,action,payload={},now=Date.now()){
 now=numberTime(now,s.now);tick(s,now);
 const p=player(s,id);if(!p)return fail('unknown_player');if(!payload||typeof payload!=='object'||Array.isArray(payload))return fail('bad_payload');
 if(!['submit','next','next_story','vote'].includes(action))return fail('unknown_action');
 if(payload.turn!==s.turn)return fail('stale_turn');
 if(action==='submit'){if(s.phase!=='input')return fail('wrong_phase');if(own(s.submissions,id))return fail('already_submitted');const k=stepType(s),content=k==='draw'?cleanDrawing(payload.strokes):cleanText(payload.text);if(content===null)return fail(k==='draw'?'bad_drawing':'bad_text');record(s,p,content,false,now);tick(s,now);return{ok:true}}
 if(action==='next'||action==='next_story'){if(s.phase!=='reveal')return fail('wrong_phase');if(id!==s.host)return fail('host_only');if(now-s.revealStartedAt<TIMING.revealMin)return fail('reveal_pause');nextReveal(s,now,action==='next_story');return{ok:true}}
 if(action==='vote'){if(s.phase!=='vote')return fail('wrong_phase');if(own(s.votes,id))return fail('already_voted');const opts=new Map(candidates(s,id).map(e=>[e.id,e])),vs=payload.choices;
  if(!Array.isArray(vs)||vs.length>2||vs.some(v=>typeof v!=='string'||!opts.has(v))||new Set(vs).size!==vs.length||vs.length<Math.min(1,opts.size))return fail('bad_vote');
  if(vs.length===2&&opts.get(vs[0]).author===opts.get(vs[1]).author)return fail('same_author');Object.defineProperty(s.votes,id,{value:vs.slice(),enumerable:true,writable:true,configurable:true});tick(s,now);return{ok:true}}
 return fail('unknown_action')
}
function view(s,id=null){
 const p=id===null?null:player(s,id);if(id!==null&&!p)return null;
 const b={game:'telephone',phase:s.phase,turn:s.turn,step:s.step,totalSteps:s.players.length,deadline:s.deadline,host:s.host,tieCommit:s.tieCommit,players:s.players.map(x=>({...x})),rules:{maxText:LIMITS.text,maxStrokes:LIMITS.strokes,maxPoints:LIMITS.points,colors:[...COLORS],widths:[...WIDTHS]}};
 if(s.phase==='input'){b.kind=stepType(s);b.ready=s.players.map(x=>({id:x.id,submitted:own(s.submissions,x.id)}));if(p){const c=chainFor(s,s.players.indexOf(p));b.submitted=own(s.submissions,p.id);if(!b.submitted){if(s.step===0)b.theme=s.themes[c];else b.previous=publicEntry(s.chains[c][s.step-1])}}}
 else if(s.phase==='reveal'){const c=s.revealOrder[s.revealChain];b.reveal={ordinal:s.revealChain+1,total:s.chains.length,item:s.revealItem+1,chain:s.chains[c].slice(0,s.revealItem+1).map(e=>publicEntry(e,true))};b.nextAllowedAt=s.revealStartedAt+TIMING.revealMin}
 else if(s.phase==='vote'){b.voted=s.players.map(x=>({id:x.id,voted:own(s.votes,x.id)}));if(p){b.options=candidates(s,p.id).map(e=>{const c=Number(e.id.match(/^c(\d+)/)[1]);return{...publicEntry(e,true),previous:publicEntry(s.chains[c][e.step-1])}});b.submitted=own(s.votes,p.id)}}
 else if(s.phase==='done'){b.scores=clone(s.scores);b.winner=s.winner;b.winnerReason=s.winnerReason;if(s.tieProof)b.tieProof=clone(s.tieProof);b.chains=s.revealOrder.map(c=>s.chains[c].map(e=>publicEntry(e,true)))}
 return b
}
function botDrawing(s,id){
 const v=hash(s.seed+':'+id+':'+s.step)%3,color=COLORS[(hash(id)+s.step)%COLORS.length];
 const paths=[[[[.25,.25],[.72,.25],[.72,.62],[.25,.62],[.25,.25]],[[.3,.73],[.7,.73]],[[.42,.4],[.44,.45]],[[.55,.4],[.57,.45]]],[[[.22,.65],[.5,.19],[.77,.65],[.22,.65]],[[.5,.65],[.5,.83]],[[.38,.52],[.63,.52]]],[[[.19,.47],[.35,.2],[.65,.2],[.82,.47],[.65,.75],[.35,.75],[.19,.47]],[[.37,.42],[.4,.48]],[[.6,.42],[.63,.48]],[[.4,.63],[.6,.63]]]];
 return paths[v].map(points=>({color,width:4,points}))
}
function bot(s,id,now=Date.now()){const p=player(s,id);if(!p||!p.bot)return fail('not_bot');const v=view(s,id);
 if(v.phase==='input'&&!v.submitted)return act(s,id,'submit',v.kind==='draw'?{turn:v.turn,strokes:botDrawing(s,id)}:{turn:v.turn,text:BOT_LINES[(hash(s.seed+id)+s.step*7)%BOT_LINES.length]},now);
 if(v.phase==='vote'&&!v.submitted){const opts=v.options.slice().sort((a,b)=>hash(s.seed+id+a.id)-hash(s.seed+id+b.id));const a=opts[0],b=a&&opts.find(x=>x.author!==a.author);return act(s,id,'vote',{turn:v.turn,choices:[a,b].filter(Boolean).map(e=>e.id)},now)}
 if(v.phase==='reveal'&&id===s.host&&numberTime(now,s.now)>=v.nextAllowedAt)return act(s,id,'next',{turn:v.turn},now);
 return fail('waiting')
}
module.exports={init,act,tick,view,bot,LIMITS,COLORS,WIDTHS,TIMING};
