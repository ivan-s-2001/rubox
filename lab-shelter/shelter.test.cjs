const test=require("node:test");
const assert=require("node:assert/strict");
const g=require("./shelter.cjs");
const players=n=>Array.from({length:n},(_,i)=>({id:"p"+i,name:"Игрок "+(i+1),bot:i>0}));
const a=(s,id,action,payload={},t=100)=>g.act(s,id,action,{phaseId:s.phaseId,...payload},t);
const host=s=>s.hostId;
const advance=s=>a(s,host(s),"advance");
test("из пяти остаются три; только кандидат голосует; выбывший играет задания",()=>{
 const s=g.init(players(5),41,0);
 assert.equal(s.capacity,3);
 advance(s);for(const p of s.players)a(s,p.id,"reveal",{card:"job"});assert.equal(s.phase,"event");
 advance(s);for(const p of s.players){a(s,p.id,"plan",{domain:"water"});a(s,p.id,"drill",{value:0});}
 assert.equal(s.phase,"discussion");advance(s);
 for(const p of s.players)a(s,p.id,"argument",{text:"Помогу с дежурством"});
 advance(s);
 for(const p of s.players)a(s,p.id,"vote",{target:p.id==="p4"?"p3":"p4"});
 assert.equal(s.round.result.removed,"p4");assert.equal(s.alive.length,4);advance(s);
 advance(s);assert.throws(()=>a(s,"p4","reveal",{card:"skill"}),{code:"forbidden"});
 for(const p of s.players.filter(x=>s.alive.includes(x.id)))a(s,p.id,"reveal",{card:"skill"});
 advance(s);
 assert.throws(()=>a(s,"p4","plan",{domain:"water"}),{code:"forbidden"});a(s,"p4","drill",{value:1});
 assert.equal(g.view(s,"p4").you.drilled,true);
});
test("нет чужих секретов и будущих условий/ответов",()=>{
 const s=g.init(players(5),10,0);
 const tv=g.view(s);
 assert.equal(tv.you,null);assert.equal(tv.event,null);
 for(const p of tv.players)assert.deepEqual(p.revealed,[]);
 assert.equal(g.view(s,"p1").you.role.length,5);
 assert.throws(()=>g.view(s,"unknown"),{code:"forbidden"});
 assert.throws(()=>a(s,"p2","advance"),{code:"forbidden"});
 advance(s);a(s,"p0","reveal",{card:"job"});
 assert.deepEqual(g.view(s).players[0].revealed,[]);
 assert.throws(()=>a(s,"p0","reveal",{card:"trait"}),{code:"duplicate"});
 g.tick(s,40000);assert.equal(g.view(s).players[0].revealed.length,1);
 a(s,"p0","advance",{},40000);assert.ok(g.view(s).drill);assert.equal(g.view(s).drill.correct,undefined);
 assert.ok(g.view(s).players.every(p=>!Object.hasOwn(p,"role")));
 assert.throws(()=>g.act(s,"p0","drill",{phaseId:s.phaseId-1,value:0},41000),{code:"stale"});
 assert.throws(()=>a(s,"p0","drill",{value:"0"},41000),{code:"invalid"});
 assert.throws(()=>a(s,"p0","plan",{domain:"__proto__"},41000),{code:"invalid"});
});
test("105 deterministic mixed-player games, 4–10, disconnect/timeouts, capacity and unique winner",()=>{
 const counts=Array(7).fill(0),winsByCount=Array(7).fill(0);let teamWins=0,teamLosses=0;
 for(let seed=0;seed<105;seed++){
  const n=4+seed%7,s=g.init(players(n),seed,0);let now=0,steps=0;
  const cards=s.players.flatMap(p=>g.view(s,p.id).you.role.map(c=>c.label));assert.equal(new Set(cards).size,cards.length);
  while(s.phase!=="final"&&steps++<100){
   now+=10;
   if(s.deadline===null){a(s,host(s),"advance",{},now);continue;}
   const pid=s.phaseId;
   for(const p of s.players){
    if(s.phaseId!==pid)break;
    if(p.bot){g.bot(s,p.id,now);continue;}
    if(seed%3===0){
     if(s.phase==="reveal"&&s.alive.includes(p.id))a(s,p.id,"reveal",{card:g.view(s,p.id).you.available[0].id},now);
     else if(s.phase==="planning"){a(s,p.id,"drill",{value:seed%3},now);if(s.phaseId===pid&&s.alive.includes(p.id))a(s,p.id,"plan",{domain:"water"},now);}
     else if(s.phase==="argument"&&s.alive.includes(p.id))a(s,p.id,"argument",{text:"Участник предлагает план."},now);
     else if(s.phase==="vote"&&s.alive.includes(p.id))a(s,p.id,"vote",{target:s.alive.find(x=>x!==p.id)},now);
     else if(s.phase==="final-task")a(s,p.id,"final-answer",{value:seed%3},now);
    }
   }
   if(s.phaseId===pid){now=s.deadline;g.tick(s,now);}
  }
  assert.equal(s.phase,"final","seed "+seed+" phase "+s.phase);
  assert.equal(s.alive.length,s.capacity);
  assert.equal(s.archive.length,n-s.capacity);
  assert.equal(new Set(s.archive.map(x=>x.removed)).size,n-s.capacity);
  assert.equal(s.result.ranking.length,n);
  assert.equal(s.result.ranking[0].id,s.result.winner);
  assert.equal(new Set(s.result.ranking.map(r=>r.id)).size,n);
  assert.ok(s.result.teamWin===!s.result.gaps.length);
  assert.ok(s.result.teamWin||s.result.gaps.length);
  assert.equal(g.view(s).result.winner,s.result.winner);
  if(s.result.teamWin){teamWins++;winsByCount[n-4]++;}else teamLosses++;
  counts[n-4]++;
  g.tick(s,now+999999);assert.equal(s.phase,"final");
 }
 console.log({counts,winsByCount,teamWins,teamLosses});
 assert.ok(teamWins>0&&teamLosses>0);assert.ok(winsByCount[1]>=3&&winsByCount[1]<=12);
});
test("таймаут голосования без голосов определяет ровно одного; голос за себя невозможен",()=>{
 const s=g.init(players(5),3,0);advance(s);g.tick(s,s.deadline);
 a(s,"p0","advance",{},50000);g.tick(s,s.deadline);
 a(s,"p0","advance",{},100000);g.tick(s,s.deadline);
 a(s,"p0","advance",{},150000);
 assert.throws(()=>a(s,"p0","vote",{target:"p0"},150001),{code:"invalid"});
 const end=s.deadline;g.tick(s,end);assert.equal(s.alive.length,4);assert.match(s.round.result.tieReason,/Ни одного/);
 g.tick(s,end+1000);assert.equal(s.alive.length,4);
});
