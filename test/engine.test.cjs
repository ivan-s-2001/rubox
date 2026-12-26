const test=require("node:test"),assert=require("node:assert/strict");const E=require("../src/engine.cjs");
const setup=n=>{const s=E.initial();const players=Array.from({length:n},(_,i)=>E.join(s,"Игрок "+i));return {s,players,host:players[0].token}};
test("first phone is host, hidden tokens, join caps and authorization",()=>{const {s,players,host}=setup(2);assert.equal(E.project(s,host).me.host,true);assert.equal(E.project(s,players[1].token).me.host,false);assert.equal(JSON.stringify(E.project(s)).includes(host),false);assert.throws(()=>E.addBot(s,players[1].token));assert.throws(()=>E.join(s,"Игрок 1"));for(let i=0;i<6;i++)E.addBot(s,host);assert.equal(s.players.length,8);assert.throws(()=>E.addBot(s,host));assert.throws(()=>E.join(s,"Новый"));});
for(const id of ["spoil","year","wave"]){for(const count of [2,3,5,8]){
 if(id==="spoil"&&count===2)continue;
 test(id+" full session "+count+" peers and one winner",()=>{let {s,players,host}=setup(count);E.start(s,host,id,100);for(let i=0;i<E.plugins[id].rounds;i++){
 const before=E.project(s);assert.equal(before.phase,"instructions");if(id==="year"){assert.equal("correct" in before.prompt,false);assert.equal("fact" in before.prompt,false)}
 E.advance(s,host,s.phaseId,200);let pid=s.phaseId;
 for(let j=0;j<count;j++){let v=id==="spoil"?"Шутка "+j:id==="year"?2000+j:["чай","слово "+j];E.submit(s,players[j].token,pid,v,201);if(j===0&&count>1)assert.throws(()=>E.submit(s,players[j].token,pid,v,202))}
 if(id==="spoil"){
 assert.equal(s.phase,"vote");const p=E.project(s,players[0].token);assert.equal(p.options.filter(o=>o.self).length,1);assert.equal(p.options.some(o=>"author" in o),false);assert.throws(()=>E.vote(s,players[0].token,s.phaseId,p.options.find(o=>o.self).key,203));
 for(let j=0;j<count;j++){let x=E.project(s,players[j].token);E.vote(s,players[j].token,s.phaseId,x.options.find(o=>!o.self).key,204)}
 }
 assert.equal(s.phase,"reveal");assert(s.round.result);assert.equal(E.project(s,players[1].token).me.id,players[1].id);assert.throws(()=>E.advance(s,players[1].token,s.phaseId));E.advance(s,host,s.phaseId,300)
 }
 while(s.phase.startsWith("tie-")){
 if(s.phase==="tie-answer"){const ids=[...s.tie.contenders],pid=s.phaseId;for(let j=0;j<ids.length;j++){const v=players.find(p=>p.id===ids[j]);E.submit(s,v.token,pid,s.tie.prompt.correct+j,301)}}
 else E.advance(s,host,s.phaseId,302)
 }
 assert.equal(s.phase,"final");const proj=E.project(s);assert.equal(proj.ranking.length,count);assert.equal(new Set(proj.ranking).size,count);assert.equal(proj.winner,proj.ranking[0]);E.advance(s,host,s.phaseId,400);assert.equal(s.phase,"lobby");assert.equal(s.players.length,count);
 });}}
test("timeout advances no-response round without hanging",()=>{const {s,host}=setup(3);E.start(s,host,"spoil",0);E.advance(s,host,s.phaseId,0);assert(E.tick(s,40001));assert.equal(s.phase,"reveal");assert.equal(s.round.result.rows.length,0);});
test("wave deduplicates ё/е punctuation/case and scores one pair once",()=>{const {s,players,host}=setup(2);E.start(s,host,"wave",0);E.advance(s,host,s.phaseId,0);const phase=s.phaseId;E.submit(s,players[0].token,phase,["Ёлка","елка","Чай"],1);E.submit(s,players[1].token,phase,["ЕЛКА!","другое"],1);assert.equal(s.scores[players[0].id],100);assert.equal(s.scores[players[1].id],100)});
test("one real person plus bots completes all games, reconnect secret preserved",()=>{for(const id of ["spoil","year","wave"]){const {s,players,host}=setup(1);E.addBot(s,host);E.addBot(s,host);E.start(s,host,id,0);E.advance(s,host,s.phaseId,0);E.submit(s,host,s.phaseId,id==="spoil"?"Шутка":id==="year"?2000:["чай"],1);if(s.phase==="vote")E.vote(s,host,s.phaseId,E.project(s,host).options.find(o=>!o.self).key,2);assert.equal(s.phase,"reveal");const restored=JSON.parse(JSON.stringify(s));assert.equal(E.project(restored,host).me.id,players[0].id);assert.equal(E.project(restored,host).phase,"reveal")}});
test("invalid years and stale phase rejected",()=>{const {s,host}=setup(2);E.start(s,host,"year",0);let stale=s.phaseId;E.advance(s,host,s.phaseId,0);assert.throws(()=>E.submit(s,host,stale,1999,1));assert.throws(()=>E.submit(s,host,s.phaseId,"",1));assert.throws(()=>E.submit(s,host,s.phaseId,2999,1));});

test("three identical tie attempts and precommitted draw select one winner",()=>{const {s,players,host}=setup(2);E.start(s,host,"wave",0);const commitment=E.project(s).drawCommitment;assert.equal(E.project(s).drawSeed,undefined);for(let i=0;i<4;i++){E.advance(s,host,s.phaseId,1);const pid=s.phaseId;for(const p of players)E.submit(s,p.token,pid,["чай"],2);E.advance(s,host,s.phaseId,3)}for(let i=0;i<3;i++){assert.equal(s.phase,"tie-answer");assert.equal(E.project(s).tie.prompt.correct,undefined);const pid=s.phaseId;for(const p of players)E.submit(s,p.token,pid,123,4);assert.equal(s.phase,"tie-reveal");E.advance(s,host,s.phaseId,5)}const result=E.project(s);assert.equal(result.phase,"final");assert(result.drawUsed);assert.equal(require("node:crypto").createHash("sha256").update(result.drawSeed).digest("hex"),commitment);assert(players.some(p=>p.id===result.winner));assert.equal(result.ranking.length,2)});
test("safe host return preserves participants and token, rejects stale/non-host",()=>{const {s,players,host}=setup(2);E.start(s,host,"year",0);const pid=s.phaseId;assert.throws(()=>E.returnLobby(s,players[1].token,pid));assert.throws(()=>E.returnLobby(s,host,"stale"));E.returnLobby(s,host,pid);assert.equal(s.phase,"lobby");assert.equal(s.players.length,2);assert.equal(E.project(s,host).me.host,true);E.start(s,host,"wave",0);assert.equal(s.gameId,"wave")});
