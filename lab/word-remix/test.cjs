"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),E=require("./engine.cjs"),C=require("./content.cjs"),U=require("./controls.cjs");
const ps=n=>Array.from({length:n},(_,i)=>({id:"p"+i,name:"Игрок "+i,bot:true}));
const step=(s,id,action,payload,now=s.clock+1)=>E.act(s,id,action,{phaseId:s.phaseId,...payload},now);
const next=s=>E.tick(s,s.deadline);
const sample=i=>C.FALLBACK[i%C.FALLBACK.length];
function warm(s,except=[]){s=next(s);for(const p of s.players.filter(p=>!except.includes(p.id)))for(let index=0;index<2;index++)s=step(s,p.id,"warmup",{index,text:sample(Number(p.id.slice(1))+index)});return next(s)}
function fill(s,id,task,mode="compose",seq=0){
 const tokens=task.tokens.filter(t=>t.kind==="donated").concat(task.tokens.filter(t=>t.kind==="basic"));
 const items=tokens.slice(0,3).map(t=>t.id).concat("p:!");return step(s,id,mode,{slot:task.slot,items,seq});
}
function finishCompose(s){for(const p of s.players)for(const task of E.view(s,p.id).me.tasks.filter(t=>!t.done))s=fill(s,p.id,task);return next(s)}
test("русские токены, ё, дефис, пунктуация, проверка спама",()=>{
 assert.deepEqual(E.tokenize("Ёжик, северо-запад! Два—три"),["Ёжик",",","северо-запад","!","Два","—","три"]);
 assert.throws(()=>E.validateWarmup("кот кот кот кот кот"));assert.throws(()=>E.validateWarmup("раз два три"));assert.throws(()=>E.validateWarmup("1 2 3 4 5"));
 for(const f of C.FALLBACK)assert(E.validateWarmup(f).length>=5);
 assert.equal(C.PROMPTS.length,36);assert(C.WARMUPS.length>=20);
});
test("цикл пар: каждый дважды участвует и два разных вопроса, в том числе нечётный состав",()=>{
 for(let n=4;n<=10;n++)for(let seed=0;seed<25;seed++){const s=E.init(ps(n),seed,0);for(const edges of s.pairSets){assert.equal(edges.length,n);assert.equal(new Set(edges.map(e=>e.prompt.text)).size,n);assert.equal(new Set(edges.map(e=>[...e.pair].sort().join("|"))).size,n);for(const p of s.players)assert.equal(edges.filter(e=>e.pair.includes(p.id)).length,2);}}
});
test("секретность, свой банк, токен-владение, повтор, черновик, stale",()=>{
 let s=E.init(ps(5),1,0);assert.throws(()=>step(s,"p1","start",{}));s=warm(s);
 const v=E.view(s,"p0"),t=v.me.tasks[0],other=E.view(s,"p1").me.tasks[0];
 assert.equal(E.view(s).me,undefined);assert.equal(E.view(s).prompt,null);
 assert(!JSON.stringify(E.view(s)).includes(t.tokens[0].id));assert(!JSON.stringify(v).includes('"owner"'));assert(!JSON.stringify(v).includes(other.tokens[0].id));
 assert(s.hands.filter(x=>x.id==="p0").every(h=>h.tokens.every(t=>t.owner!=="p0")));
 const ids=t.tokens.slice(0,3).map(t=>t.id);
 assert.throws(()=>step(s,"p0","compose",{slot:t.slot,items:[ids[0],ids[0],ids[1]],seq:0}));
 assert.throws(()=>step(s,"p0","compose",{slot:t.slot,items:[other.tokens[0].id,...ids],seq:0}));
 assert.throws(()=>step(s,"p0","compose",{slot:t.slot,items:["p:!",...ids],seq:0}));
 s=step(s,"p0","draft",{slot:t.slot,items:ids,seq:0});assert.deepEqual(E.view(s,"p0").me.tasks.find(x=>x.slot===t.slot).draft.items,ids);
 assert.throws(()=>step(s,"p0","draft",{slot:t.slot,items:ids,seq:0}));assert.throws(()=>E.act(s,"p0","compose",{phaseId:"old",slot:t.slot,items:ids,seq:1},s.clock+1));
 s=step(s,"p0","compose",{slot:t.slot,items:ids,seq:1});assert.throws(()=>step(s,"p0","compose",{slot:t.slot,items:ids,seq:2}));
});
test("голосование только не-авторы; тайный бюллетень, уникальная оценка, provenance",()=>{
 let s=finishCompose(warm(E.init(ps(5),2,0))),b=s.ballots[0],author=b.pair[0],voter=s.players.find(p=>!b.pair.includes(p.id)).id,key=b.entries[0].key;
 assert.equal(E.view(s).ballot.length,2);assert(E.view(s).ballot.every(a=>Object.keys(a).sort().join(",")==="key,text"));
 assert(!E.view(s,author).me.canVote);assert(E.view(s,voter).me.canVote);
 assert.throws(()=>step(s,author,"vote",{key}));assert.throws(()=>step(s,voter,"vote",{key:"elsewhere"}));
 s=step(s,voter,"vote",{key});assert.throws(()=>step(s,voter,"vote",{key}));assert.equal(E.view(s,voter).me.vote.key,key);assert(!JSON.stringify(E.view(s)).includes('"votes"'));
 s=next(s);const r=E.view(s).duelResult,w=r.answers.find(a=>a.key===key);assert.equal(w.points,150);assert.equal(w.won,true);assert.equal(w.votes,1);
 for(const bonus of r.bonuses){assert(w.sourceIds.includes(bonus.id));assert.equal(bonus.points,10);assert.notEqual(w.id,bonus.id);}
});
test("таймауты: пустые ответы не создаются; один ответ не получает победный бонус; сохранённый черновик публикуется",()=>{
 let s=warm(E.init(ps(4),3,0),ps(4).map(p=>p.id));const t=E.view(s,"p0").me.tasks[0];
 assert(t.tokens.some(t=>t.kind==="stock"));assert(!t.tokens.some(t=>t.kind==="donated"));
 s=fill(s,"p0",t,"draft");s=next(s);assert.equal(s.answers.length,1);assert(s.answers[0].automatic);
 while(s.phase==="duelReveal"&&s.ballots[s.duel].entries.length===0){assert.equal(s.duelResults.at(-1).answers.length,0);s=next(s);}
 const b=s.ballots[s.duel],id=s.players.find(p=>!b.pair.includes(p.id)).id;s=step(s,id,"vote",{key:b.entries[0].key});s=next(s);assert.equal(s.duelResults.at(-1).answers[0].points,100);
});
test("нейтральные связки, точное использование слов запроса, клиентские три слова",()=>{
 const s=warm(E.init(ps(10),4,0));for(const p of s.players)for(const t of E.view(s,p.id).me.tasks){assert(t.tokens.some(t=>t.kind==="basic"&&t.text==="и"));assert(t.tokens.some(t=>t.kind==="prompt"));assert(t.tokens.length<=80);const same=E.view(s,p.id).me.tasks.find(x=>x.slot!==t.slot);assert.deepEqual(t.tokens.filter(x=>x.kind!=="prompt").map(x=>x.text).sort(),same.tokens.filter(x=>x.kind!=="prompt").map(x=>x.text).sort());const xs=U.suggestThree(t.tokens,[t.tokens[0].id],()=>.2);assert.equal(xs.length,3);assert(!xs.some(x=>x.id===t.tokens[0].id));assert.equal(U.sortTokens(t.tokens).length,t.tokens.length);assert.equal(U.shuffleTokens(t.tokens,()=>.5).length,t.tokens.length);}
});
test("полное равенство: единственная победа по открытому жребию",()=>{const s=E.tick(E.init(ps(10),5,0),1e9);assert.equal(s.winner.id,s.priority[0]);assert.equal(s.winner.reason,"Объявленный заранее жребий");});
test("350 партий со случайными пропусками, 4–10, no deadlock, 3 раунда, 2 дуэли на игрока",()=>{
 for(let n=4;n<=10;n++)for(let seed=0;seed<50;seed++){
  let s=E.init(ps(n),seed,0),guard=0;
  while(s.phase!=="complete"&&++guard<500){const before=s.phaseId,now=Math.min(s.deadline,s.startedAt+3000);s=E.tick(s,Math.max(s.clock,now));if(s.phase==="complete")break;
   for(let pass=0;pass<2;pass++)for(const p of s.players){if(seed%7===0&&p.id==="p1")continue;const action=E.botAction(s,p.id,s.clock);if(action)s=E.act(s,p.id,action.action,action.payload,s.clock);}
   if(s.phaseId===before&&s.deadline!==null)s=E.tick(s,s.deadline);
  }
  assert.equal(s.phase,"complete");assert.equal(s.journal.length,3);assert(s.winner);assert.equal(E.view(s).ranking[0].id,s.winner.id);
  for(const p of s.players){let sum=0;for(const j of s.journal){assert.equal(j.duels.length,n);assert(j.duels.reduce((k,d)=>k+d.answers.filter(a=>a.id===p.id).length,0)<=2);const bonus=j.duels.flatMap(d=>d.bonuses).filter(b=>b.id===p.id).reduce((a,b)=>a+b.points,0);assert(bonus<=30);sum+=bonus+j.duels.flatMap(d=>d.answers).filter(a=>a.id===p.id).reduce((a,b)=>a+b.points,0);}
   assert.equal(p.score,sum);
  }
  for(const j of s.journal)for(const d of j.duels){assert(d.cast<=n-2);assert.equal(d.cast,d.answers.reduce((a,b)=>a+b.votes,0));}
 }
});
