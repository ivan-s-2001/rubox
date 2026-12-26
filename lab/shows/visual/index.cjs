'use strict';
const {createHash,randomBytes}=require('node:crypto'),{cards,questions}=require('./content.cjs');
const VERSION='rubox-visual/v1',hash=x=>createHash('sha256').update(x).digest('hex');
const TIMING=Object.freeze({intro:12000,common:30000,rebus:28000,match:35000,revealMin:1500,reveal:10000});
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),fail=reason=>({ok:false,reason}),clone=x=>JSON.parse(JSON.stringify(x));
const time=(x,min=0)=>Number.isFinite(x)?Math.max(Math.floor(x),min):min;
function norm(x){return typeof x==='string'?x.normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/[^\p{L}\p{N}\s-]+/gu,' ').replace(/\s+/gu,' ').trim().replace(/^это\s+/,''):''}
function safeText(x,max=96){if(typeof x!=='string')return null;const t=x.normalize('NFC').replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/gu,' ').trim();return [...t].length>=1&&[...t].length<=max?t:null}
function rand(s){let x=s.rng>>>0;x^=x<<13;x^=x>>>17;x^=x<<5;s.rng=x>>>0;return(s.rng>>>0)/4294967296}
function shuffle(s,a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rand(s)*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function phase(s,name,now,ms){s.phase=name;s.phaseId++;s.startedAt=now;s.deadline=ms===null?null:now+ms}
function init(players,seed='visual',now=Date.now()){
 if(!Array.isArray(players)||players.length<4||players.length>10)throw Error('Нужно от четырёх до десяти игроков');
 const ps=players.map((p,i)=>{if(!p||typeof p.id!=='string'||p.id.length<1||p.id.length>64||!safeText(p.name,48))throw Error('Некорректный игрок '+i);return{id:p.id,name:safeText(p.name,48),bot:!!p.bot}});
 if(new Set(ps.map(p=>p.id)).size!==ps.length)throw Error('Повторяющийся ID');
 const start=time(now),tieSecret=randomBytes(32).toString('hex');
 const s={game:'visual',players:ps,host:(ps.find(p=>!p.bot)||ps[0]).id,seed:String(seed),rng:parseInt(hash(String(seed)).slice(0,8),16)||1,now:start,startedAt:start,deadline:start+TIMING.intro,phase:'intro',phaseId:1,round:-1,questions:[],answers:Object.create(null),scores:ps.map(p=>({id:p.id,name:p.name,points:0,solved:0})),history:[],result:null,winner:null,tieSecret,tieCommit:hash(VERSION+'|'+tieSecret)};
 const sets=['common','rebus','match'].map(k=>shuffle(s,questions.filter(q=>q.kind===k)).slice(0,3));
 for(let i=0;i<3;i++)for(const g of sets){const q=clone(g[i]);if(q.choices)q.choices=shuffle(s,q.choices);if(q.labels)q.labels=shuffle(s,q.labels);s.questions.push(q)}
 return s
}
const current=s=>s.questions[s.round];
function nextQuestion(s,now){s.round++;s.answers=Object.create(null);s.result=null;phase(s,'question',now,TIMING[current(s).kind])}
function submission(q,payload){
 if(!payload||typeof payload!=='object'||Array.isArray(payload))return null;
 const value=payload.value;
 if(q.kind==='common'){const x=safeText(value,96);return x?{value:x}:null}
 if(q.kind==='rebus')return typeof value==='string'&&q.choices.includes(value)?{value}:null;
 if(q.kind==='match'){if(!Array.isArray(value)||value.length!==q.images.length||value.some(x=>typeof x!=='string'||!q.labels.includes(x))||new Set(value).size!==value.length)return null;return{value:value.slice()}}
 return null
}
function grade(q,entry){
 if(!entry)return{points:0,correct:false,answer:null,missed:true};
 const answer=entry.value;
 if(q.kind==='match'){const matches=answer.map((x,i)=>x===q.match[i]);const n=matches.filter(Boolean).length;return{answer:answer.slice(),matches,correct:n===q.match.length,points:n*30+(n===q.match.length?10:0),missed:false}}
 const correct=q.kind==='common'?q.aliases.some(a=>norm(a)===norm(answer)):answer===q.answer;
 return{answer,correct,points:correct?100:0,missed:false}
}
function closeQuestion(s,now){
 const q=current(s),rows=s.players.map(p=>({id:p.id,name:p.name,...grade(q,s.answers[p.id])}));
 for(const row of rows){const total=s.scores.find(r=>r.id===row.id);total.points+=row.points;if(row.correct)total.solved++}
 s.result={questionId:q.id,answer:q.answer,explain:q.explain,imageLabels:q.images.map(k=>cards[k]),correctMatch:q.match||null,rows};
 s.history.push({question:clone(q),result:clone(s.result)});
 phase(s,'reveal',now,TIMING.reveal)
}
const rank=(s,id)=>hash(VERSION+'|'+s.tieSecret+'|'+JSON.stringify(id));
function finish(s,now){
 const rows=s.scores.slice().sort((a,b)=>b.points-a.points||b.solved-a.solved||rank(s,a.id).localeCompare(rank(s,b.id))||a.id.localeCompare(b.id));
 const [top,second]=rows;s.ranking=rows;s.winner=top.id;s.winnerReason=top.points!==second.points?'points':top.solved!==second.solved?'solved':'draw';
 if(s.winnerReason==='draw')s.tieProof={version:VERSION,seed:s.tieSecret,commitment:s.tieCommit,candidates:rows.filter(r=>r.points===top.points&&r.solved===top.solved).map(r=>({id:r.id,rank:rank(s,r.id)})),winner:top.id};
 phase(s,'done',now,null)
}
function advance(s,now){if(s.phase==='intro')nextQuestion(s,now);else if(s.phase==='reveal'){if(s.round+1===s.questions.length)finish(s,now);else nextQuestion(s,now)}}
function tick(s,now=Date.now()){now=time(now,s.now);s.now=now;if(s.phase==='intro'&&now>=s.deadline){advance(s,now);return true}
 if(s.phase==='question'&&(now>=s.deadline||s.players.every(p=>own(s.answers,p.id)))){closeQuestion(s,now);return true}
 if(s.phase==='reveal'&&now>=s.deadline){advance(s,now);return true}return false}
function act(s,id,action,payload={},now=Date.now()){now=time(now,s.now);tick(s,now);
 const p=s.players.find(x=>x.id===id);if(!p)return fail('unknown_player');if(!payload||typeof payload!=='object'||Array.isArray(payload))return fail('bad_payload');if(payload.phaseId!==s.phaseId)return fail('stale_phase');
 if(action==='start'||action==='next'){if(id!==s.host)return fail('host_only');if(action==='start'&&s.phase!=='intro'||action==='next'&&s.phase!=='reveal')return fail('wrong_phase');if(s.phase==='reveal'&&now-s.startedAt<TIMING.revealMin)return fail('reveal_pause');advance(s,now);return{ok:true}}
 if(action!=='submit')return fail('unknown_action');if(s.phase!=='question')return fail('wrong_phase');if(own(s.answers,id))return fail('already_answered');
 const x=submission(current(s),payload);if(!x)return fail('invalid_answer');Object.defineProperty(s.answers,id,{value:x,enumerable:true,writable:true,configurable:true});tick(s,now);return{ok:true}
}
function publicQuestion(q,show=false){if(!q)return null;const v={kind:q.kind,images:q.images.map(k=>'v'+(Object.keys(cards).indexOf(k)+1))};if(show)v.id=q.id;for(const k of ['left','right','between','prompt','choices','labels'])if(q[k]!==undefined)v[k]=clone(q[k]);if(show){v.imageLabels=q.images.map(k=>cards[k]);v.answer=q.answer;v.explain=q.explain;if(q.match)v.correctMatch=q.match.slice()}return v}
function view(s,id=null){
 const p=id===null?null:s.players.find(x=>x.id===id);if(id!==null&&!p)return null;
 const v={game:'visual',phase:s.phase,phaseId:s.phaseId,round:s.round+1,rounds:s.questions.length,deadline:s.deadline,host:s.host,tieCommit:s.tieCommit,players:s.players.map(x=>({...x})),scores:s.scores.map(x=>({...x})),me:p?{id:p.id,name:p.name,host:p.id===s.host}:null};
 if(s.phase==='question'){v.question=publicQuestion(current(s));v.ready=s.players.map(x=>({id:x.id,answered:own(s.answers,x.id)}));if(p)v.answered=own(s.answers,p.id)}
 if(s.phase==='reveal'){v.question=publicQuestion(current(s),true);v.result=clone(s.result);v.nextAllowedAt=s.startedAt+TIMING.revealMin}
 if(s.phase==='done'){v.ranking=clone(s.ranking);v.winner=s.winner;v.winnerReason=s.winnerReason;if(s.tieProof)v.tieProof=clone(s.tieProof)}
 return v
}
function botAction(s,id,now=Date.now()){
 const p=s.players.find(x=>x.id===id);if(!p||!p.bot)return fail('not_bot');
 if(s.phase==='intro'&&id===s.host)return act(s,id,'start',{phaseId:s.phaseId},now);
 if(s.phase==='reveal'&&id===s.host&&time(now,s.now)>=s.startedAt+TIMING.revealMin)return act(s,id,'next',{phaseId:s.phaseId},now);
 if(s.phase!=='question'||own(s.answers,id))return fail('waiting');
 const q=current(s),r=parseInt(hash(s.seed+'|'+id+'|'+q.id).slice(0,8),16),correct=r%10<6;
 const value=q.kind==='common'?(correct?q.answer:'Не понял связь'):q.kind==='rebus'?(correct?q.answer:q.choices.find(x=>x!==q.answer)):correct?q.match.slice():q.match.slice(1).concat(q.match[0]);
 return act(s,id,'submit',{phaseId:s.phaseId,value},now)
}
module.exports={init,act,tick,view,botAction,TIMING};
