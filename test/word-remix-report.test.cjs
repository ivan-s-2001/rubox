"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),E=require("../src/games/word-remix/engine.cjs");
const ps=n=>Array.from({length:n},(_,i)=>({id:"p"+i,name:"Игрок "+i,bot:true}));
const step=(s,id,action,payload={},now=s.clock+1)=>E.act(s,id,action,{phaseId:s.phaseId,...payload},now);
function reach(s,phase,round=0){for(let i=0;i<120&&(s.phase!==phase||s.round!==round);i++)s=E.tick(s,s.deadline);assert.equal(s.phase,phase);assert.equal(s.round,round);return s}
test("every round has a hidden instruction before each timed stage, exactly two report tasks for everybody",()=>{
 let s=E.init(ps(5),1,0);s=step(s,"p0","start");assert.equal(s.phase,"roundIntro");assert(E.view(s).tutorial);assert.throws(()=>step(s,"p1","next"));s=step(s,"p0","next");assert.equal(s.deadline-s.startedAt,55000);s=reach(s,"composeIntro");assert(E.view(s).tutorial);assert.equal(E.view(s,"p0").me.tasks.length,0);s=reach(s,"compose");assert.equal(s.deadline-s.startedAt,80000);s=reach(s,"voteIntro");assert(E.view(s).tutorial);s=reach(s,"letter");assert.equal(E.view(s).ballot.length,0);assert(E.view(s).prompt.sender);
 s=reach(s,"compose",2);const a=E.view(s,"p0").me.tasks,b=E.view(s,"p1").me.tasks;assert.deepEqual(a.map(x=>x.prompt.text),b.map(x=>x.prompt.text));assert.equal(a.length,2);assert.equal(s.pairSets[2].length,2);assert(s.pairSets[2].every(e=>e.pair.length===5));
});
test("report ballot own card rejected, anonymous until reveal, one vote each, capped pool",()=>{
 let s=reach(E.init(ps(10),"report",0),"compose",2);
 for(const p of s.players)for(const task of E.view(s,p.id).me.tasks)s=step(s,p.id,"compose",{slot:task.slot,items:task.tokens.slice(0,3).map(t=>t.id),seq:0});
 s=reach(s,"vote",2);const v=E.view(s),first=s.ballots[0].entries[0],author=s.players.find(p=>p.id===first.id);
 assert.equal(v.ballot.length,10);assert(v.ballot.every(a=>Object.keys(a).sort().join(",")==="key,text"));assert.equal(E.view(s,author.id).me.ownKey,first.key);assert.throws(()=>step(s,author.id,"vote",{key:first.key}));
 for(const p of s.players){const choices=v.ballot.filter(x=>x.key!==E.view(s,p.id).me.ownKey);s=step(s,p.id,"vote",{key:choices[0].key});assert.throws(()=>step(s,p.id,"vote",{key:choices[0].key}));}
 s=E.tick(s,s.deadline);const r=E.view(s).duelResult;assert.equal(r.cast,10);assert.equal(r.pool,1800);assert(r.answers.every(a=>a.share<=420));assert.equal(r.answers.find(a=>a.id===first.id).votes,9);assert.equal(r.answers.find(a=>a.id===first.id).share,420);
});
test("empty, tied and abstained sessions finish with exactly one winner",()=>{
 for(let n=4;n<=10;n++){const s=E.tick(E.init(ps(n),"empty",0),1e9);assert.equal(s.phase,"complete");assert.equal(s.winner.id,s.priority[0]);assert.equal(s.journal[0].duels.length,n);assert.equal(s.journal[1].duels.length,n);assert.equal(s.journal[2].duels.length,2);assert(s.players.every(p=>p.score===0));}
});
test("early duel pool and majority points; no winner bonus with one answer",()=>{
 let s=reach(E.init(ps(5),7,0),"compose");const e=s.pairSets[0][0];for(const id of e.pair){const t=E.view(s,id).me.tasks.find(t=>t.slot===e.slot);s=step(s,id,"compose",{slot:t.slot,items:t.tokens.slice(0,3).map(t=>t.id),seq:0});}
 s=reach(s,"vote");const key=E.view(s).ballot[0].key,eligible=s.players.filter(p=>!s.ballots[0].pair.includes(p.id));for(let i=0;i<eligible.length;i++)s=step(s,eligible[i].id,"vote",{key:i===2?E.view(s).ballot[1].key:key});
 s=E.tick(s,s.deadline);const r=E.view(s).duelResult,a=r.answers.find(a=>a.key===key);assert.equal(r.pool,300);assert.equal(a.share,200);assert.equal(a.victory,40);assert.equal(a.unanimity,0);assert.equal(r.answers.reduce((n,a)=>n+a.share,0),300);
});

test("single answer from three different donors cannot earn more than 150, even on report",()=>{
 for(const round of [0,2]){let s=reach(E.init(ps(5),"single",0),"warmup",round);for(const p of s.players)for(let i=0;i<2;i++)s=step(s,p.id,"warmup",{index:i,text:"Домовой варит прекрасный чай в лесном доме"});s=reach(s,"compose",round);const pair=s.pairSets[round][0],id=pair.pair[0],hand=s.hands.find(h=>h.id===id&&h.slot===pair.slot),seen=new Set(),items=[];for(const t of hand.tokens)if(t.owner&&!seen.has(t.owner)&&items.length<3){seen.add(t.owner);items.push(t.id)}assert.equal(items.length,3);s=step(s,id,"compose",{slot:pair.slot,items,seq:0});s=reach(s,"vote",round);const key=E.view(s).ballot[0].key;for(const p of s.players)if(E.view(s,p.id).me.canVote)s=step(s,p.id,"vote",{key});s=E.tick(s,s.deadline);const r=E.view(s).duelResult,a=r.answers[0];assert.equal(a.sourceIds.length,3);assert.equal(r.pool,150);assert.equal(a.points,150);assert.equal(a.diversity,0);assert.equal(a.victory,0);assert.equal(a.won,false);assert.equal(r.bonuses.length,3);}
});

// The countdown must cover the real narration file plus the TV polling/decoder reserve.
test("all voiced letters preserve a playback and reaction reserve",()=>{
 const voice=require("../public/assets/voice/manifest.json"),seen=new Set();
 for(let seed=0;seed<12;seed++){let s=E.init(ps(10),"audio-reserve-"+seed,0);let guard=0;
  while(s.phase!=="complete"&&guard++<200){
   if(s.phase==="letter"){const {prompt}=E.view(s),event=voice.promptLookup[(prompt.sender||"")+"\n"+prompt.text],part=voice.cues["word-remix"][event][0];assert(part.seconds>0);seen.add(event);assert(s.deadline-s.startedAt>=Math.ceil((part.seconds+3.2)*1000));assert.equal(E.tick(s,s.deadline-1).phase,"letter");}
   s=E.tick(s,s.deadline);
  }assert.equal(s.phase,"complete");
 }assert.equal(seen.size,Object.keys(voice.promptLookup).length);
});

test("borrowed words retain exact punctuation and real authors, revealed only after voting",()=>{
 let s=reach(E.init(ps(5),"ink-proof",0),"warmup");
 for(const [i,p] of s.players.entries())for(let index=0;index<2;index++)s=step(s,p.id,"warmup",{index,text:["Вчера кошка украла огромную колбасу ночью","Музыка испортила настроение соседскому начальнику утром","В подвале неожиданно нашли сладкую морковь","Дедушка случайно продал старую гармошку другу","Смешная лягушка громко танцевала возле озера"][i]});
 s=reach(s,"compose");const edge=s.pairSets[0][0],authors=edge.pair,expected=new Map();
 for(const id of authors){const hand=s.hands.find(h=>h.id===id&&h.slot===edge.slot),by=new Map();for(const t of hand.tokens)if(t.owner&&!by.has(t.owner))by.set(t.owner,t);const words=[...by.values()].slice(0,3);assert.equal(words.length,3);const items=[words[0].id,"p:,",words[1].id,"p:—",words[2].id,"p:!"];const b=E.build(s,id,edge.slot,items);assert.equal(b.parts.map(p=>p.text).join(""),b.text);assert.deepEqual(b.parts.filter(p=>p.sourceId).map(p=>p.sourceId),words.map(t=>t.owner));assert(b.parts.every(p=>p.sourceId!==id));expected.set(id,b.parts);s=step(s,id,"compose",{slot:edge.slot,items,seq:0});}
 s=reach(s,"vote");const v=E.view(s);assert(v.ballot.every(a=>Object.keys(a).sort().join(",")==="key,text"));assert.equal(v.duelResult,null);for(const p of s.players)if(E.view(s,p.id).me.canVote)s=step(s,p.id,"vote",{key:v.ballot[0].key});
 s=E.tick(s,s.deadline);const reveal=E.view(s).duelResult;assert.equal(reveal.answers.length,2);for(const a of reveal.answers){assert.deepEqual(a.parts,expected.get(a.id));assert.equal(a.parts.map(p=>p.text).join(""),a.text);assert(a.parts.every(p=>p.sourceId===null||a.sourceIds.includes(p.sourceId)));}const winner=reveal.answers.find(a=>a.won);assert(winner);assert(reveal.bonuses.every(b=>winner.parts.some(p=>p.sourceId===b.id)));assert.equal(reveal.bonuses.length,3);const advanceAt=E.view(s).revealAdvanceAt;assert.equal(advanceAt,s.startedAt+8300);assert.throws(()=>step(s,"p0","next",{},s.startedAt+8000));assert.equal(step(s,"p0","next",{},advanceAt).phase,"letter");
});

test('public compose progress is count-only and host cannot skip unseen report pages',()=>{
 let s=reach(E.init(ps(10),'report-read-all',0),'compose',2);
 const first=E.view(s,'p0').me.tasks[0];s=step(s,'p0','compose',{slot:first.slot,items:first.tokens.slice(0,3).map(t=>t.id),seq:0});let v=E.view(s);assert.equal(v.players.find(p=>p.id==='p0').answerProgress,1);assert.equal(v.players.find(p=>p.id==='p0').ready,false);assert.equal(v.ballot.length,0);assert(!('hands' in v));assert(!('answers' in v));
 for(const p of s.players)for(const task of E.view(s,p.id).me.tasks.filter(t=>!t.done))s=step(s,p.id,'compose',{slot:task.slot,items:task.tokens.slice(0,3).map(t=>t.id),seq:0});
 s=reach(s,'vote',2);s=E.tick(s,s.deadline);v=E.view(s);assert.equal(v.duelResult.answers.length,10);assert(v.revealAdvanceAt>=s.startedAt+21400);assert(v.revealAdvanceAt<s.deadline);assert.throws(()=>step(s,'p0','next',{},v.revealAdvanceAt-1));assert.throws(()=>step(s,'p1','next',{},v.revealAdvanceAt));const next=step(s,'p0','next',{},v.revealAdvanceAt);assert.equal(next.phase,'letter');assert.equal(next.duel,1);
});

test('all player counts get six distinct warmups and bots use legal helper words',()=>{
 for(let n=4;n<=10;n++){let s=E.init(ps(n),'six-prompts',0);for(let i=0;i<n;i++){const q=s.questions.flatMap(row=>[row[2*i],row[2*i+1]]);assert.equal(new Set(q).size,6);}s=reach(s,'compose',0);for(const p of s.players){const v=E.view(s,p.id);assert(v.me.tasks.every(t=>t.tokens.filter(x=>x.kind==='stock'&&/(ть|чь|ти)$/.test(x.text)).length>=4));const a=E.botAction(s,p.id,s.startedAt+3000);assert(a);const r=E.build(s,p.id,a.payload.slot,a.payload.items);assert(r.valid&&r.words<=16);}}
});
