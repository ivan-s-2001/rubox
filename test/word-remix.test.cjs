const test=require("node:test"),assert=require("node:assert/strict"),E=require("../src/engine.cjs"),WR=require("../src/games/word-remix/engine.cjs");
function setup(n){const s=E.initial(),players=Array.from({length:n},(_,i)=>E.join(s,"Чародей "+i));E.start(s,players[0].token,"word-remix",100);return{s,players};}
const send=(s,p,action,payload={},now=100)=>E.submit(s,p.token,s.phaseId,{action,payload},now);
test("common RuBox entry, first host, avatar uniqueness, private data, same session after reconnect",()=>{
 const {s,players}=setup(5);assert.equal(E.project(s).game.id,"word-remix");assert.equal(E.project(s,players[0].token).wordRemix.me.host,true);
 send(s,players[0],"avatar",{avatar:"fox"});assert.throws(()=>send(s,players[1],"avatar",{avatar:"fox"}));send(s,players[1],"avatar",{avatar:"witch"});assert.throws(()=>send(s,players[1],"start"));
 send(s,players[0],"start");assert.equal(s.phase,"roundIntro");send(s,players[0],"next");assert.equal(s.phase,"warmup");let w=E.project(s,players[0].token).wordRemix;assert.equal(w.me.avatar,"fox");assert.equal(new Set(w.players.map(p=>p.avatar)).size,5);assert.equal(E.project(s).wordRemix.me,undefined);
 assert.equal(E.project(JSON.parse(JSON.stringify(s)),players[1].token).wordRemix.me.avatar,"witch");assert.throws(()=>E.returnLobby(s,players[1].token,s.phaseId));E.returnLobby(s,players[0].token,s.phaseId);assert.equal(s.phase,"lobby");assert.equal(s.players.length,5);assert.equal(s.wordRemix,null);
});
test("host pause preserves narration (4.8 seconds minimum), nonhost cannot advance",()=>{
 const {s,players}=setup(4);send(s,players[0],"start");for(let i=0;i<6&&s.phase!=="duelReveal";i++)E.tick(s,s.deadline);assert.equal(s.phase,"duelReveal");const start=s.wordRemix.startedAt;
 assert.throws(()=>send(s,players[1],"next",{},start+4800));assert.throws(()=>send(s,players[0],"next",{},start+4799));send(s,players[0],"next",{},start+4800);assert.equal(s.wordRemix.duel,1);assert.equal(s.phase,"letter");E.tick(s,s.deadline);assert.equal(s.phase,"duelReveal");E.tick(s,s.deadline);assert.equal(s.wordRemix.duel,2);
});
test("4–10 with real outer adapter, simulated bot play, unique winner, no stale/secret projection",()=>{
 for(let n=4;n<=10;n++){
 const {s,players}=setup(n);send(s,players[0],"start");let guard=0;
 while(s.phase!=="final"&&guard++<200){const before=s.phaseId,now=Math.max(s.wordRemix.clock,Math.min(s.deadline??(s.wordRemix.startedAt+3000),s.wordRemix.startedAt+3000)-1);for(let pass=0;pass<2;pass++)for(const p of players){const a=WR.botAction(s.wordRemix,p.id,now);if(a)send(s,p,a.action,a.payload,now);}
 assert.equal(E.project(s).wordRemix.me,undefined);if(s.phase==="vote")assert(E.project(s).wordRemix.ballot.every(a=>Object.keys(a).sort().join(",")==="key,text"));
 if(s.phaseId===before)E.tick(s,s.deadline??now);
 }assert.equal(s.phase,"final");assert(s.wordRemix.journal.some(j=>j.duels.some(d=>d.answers.length&&d.cast)));assert.equal(new Set(s.ranking).size,n);assert.equal(E.project(s).winner,s.ranking[0]);E.advance(s,players[0].token,s.phaseId,s.wordRemix.clock+1);assert.equal(s.phase,"lobby");
 }
});
test("all ready shortens only the countdown, preserving a soft transition; incomplete waits full time",()=>{
 const {s,players}=setup(4);send(s,players[0],"start");send(s,players[0],"next");const full=s.deadline;
 for(let i=0;i<players.length;i++)for(let index=0;index<2;index++){send(s,players[i],"warmup",{index,text:"Вчера домовой громко спорил с печкой"},101);if(i<3||index===0)assert.equal(s.deadline,full);}
 assert.equal(s.phase,"warmup");assert.equal(s.deadline,3101);E.tick(s,3100);assert.equal(s.phase,"warmup");E.tick(s,3101);assert.equal(s.phase,"composeIntro");send(s,players[0],"next",{},3101);assert.equal(s.phase,"compose");
});
