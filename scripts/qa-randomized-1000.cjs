// Независимый тест: 1000 программных партий со случайными пропусками и тайм-аутами.
// Запуск из корня: node scripts/qa-randomized-1000.cjs
const assert=require('node:assert/strict');
const WR=require('../src/games/word-remix/engine.cjs');
let rng=0x9fe7862a;function random(){rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296}function shuffled(arr){arr=[...arr];for(let i=arr.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}return arr}
const totals={matches:0,rounds:0,ballots:0,empty:0,single:0,votes:0,autocompleted:0,allTimedOut:0,draws:0,maxScore:0,byN:{},failures:[]};let checks=0;
const initialText=['Вчера нашёл большой смешной арбуз около крыльца','Я всегда забываю весёлого лешего после праздника','Сначала нужно отправить дракона за горячими пельменями','В старом сундуке спряталась странная деревянная ложка','Моя кошка громко читает сказочное письмо ночью'];
for(let run=0;run<1000;run++){
 const n=4+run%7,players=Array.from({length:n},(_,i)=>({id:`p${i}`,name:`Игрок ${i+1}`,bot:false}));let s=WR.init(players,'seed'+run,1000),guard=0,all=run%27===0;
 const active=()=>s.phaseId; const act=(id,a,data)=>{s=WR.act(s,id,a,{phaseId:active(),...data},s.clock+1)};
 while(s.phase!=='complete'&&guard++<150){const step=s.phase,pre=s.phaseId;
   if(step==='warmup'&&!all){for(const p of players){for(let i=0;i<2;i++)if(random()>.18)act(p.id,'warmup',{index:i,text:initialText[(run+i+Number(p.id.slice(1)))%initialText.length]});}}
   if(step==='compose'){for(const p of players){const v=WR.view(s,p.id);assert.equal(v.me.tasks.length,2);checks++;if(!all)for(const task of v.me.tasks){if(random()<.18)continue;const tokens=shuffled(task.tokens);const count=3+Math.floor(random()*6);const items=tokens.slice(0,count).map(t=>t.id);const kind=random()<.25?'draft':'compose';act(p.id,kind,{slot:task.slot,seq:1,items});}}}
   if(step==='vote'){const v=WR.view(s);assert(v.ballot.every(a=>Object.keys(a).sort().join(',')==='key,text'));checks++;if(!all)for(const p of shuffled(players)){const self=WR.view(s,p.id);if(!self.me.canVote||random()<.2)continue;const choices=self.ballot.filter(a=>a.key!==self.me.ownKey);if(choices.length)act(p.id,'vote',{key:choices[Math.floor(random()*choices.length)].key});}}
   assert(s.deadline!==null);s=WR.tick(s,s.deadline);assert.notEqual(s.phaseId,pre);checks++;
 }
 assert.equal(s.phase,'complete');const v=WR.view(s);assert(v.winner?.id);assert.equal(v.ranking.length,n);assert.equal(v.ranking[0].id,v.winner.id);assert.equal(v.history.length,3);assert.equal(new Set(v.ranking.map(p=>p.id)).size,n);checks+=5;
 let scored=new Map(players.map(p=>[p.id,0]));for(const [r,round] of v.history.entries()){assert.equal(round.duels.length,r===2?2:n);totals.rounds++;checks++;let donor=new Map();for(const d of round.duels){totals.ballots++;if(!d.answers.length)totals.empty++;if(d.answers.length===1){totals.single++;assert(d.answers[0].points<=150);assert(!d.answers[0].won);checks+=2}for(const a of d.answers){assert(a.points>=0&&Number.isInteger(a.points));assert(a.votes>=0);assert(a.share<=(d.isReport?420:d.pool));assert(a.sourceIds.every(x=>x!==a.id));scored.set(a.id,scored.get(a.id)+a.points);totals.votes+=a.votes;if(a.automatic)totals.autocompleted++;checks+=4}for(const b of d.bonuses){assert.equal(b.points,10);donor.set(b.id,(donor.get(b.id)||0)+10);scored.set(b.id,scored.get(b.id)+b.points);checks++;}}assert([...donor.values()].every(x=>x<=30));checks++;}
 for(const p of v.ranking){assert.equal(p.score,scored.get(p.id));checks++}if(all){assert(v.ranking.every(p=>p.score===0));totals.allTimedOut++}if(v.winner.reason==='Объявленный заранее жребий')totals.draws++;
 totals.matches++;totals.byN[n]=(totals.byN[n]||0)+1;totals.maxScore=Math.max(totals.maxScore,v.ranking[0].score);
}
console.log(JSON.stringify({...totals,checks},null,2));
