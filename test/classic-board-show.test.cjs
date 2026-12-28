const test=require("node:test"),assert=require("node:assert/strict");
async function setup(n=4){
 const E=await import("../public/classic/engine.js"),B=await import("../public/classic/board-game.js"),P=await import("../public/classic/phone-game.js");
 const pack={title:"Board",categories:[{name:"A",questions:[{points:100,question:"First?",answer:"Yes",aliases:["yeah"]},{points:200,question:"Secret cat?",answer:"Cat",type:"cat",catCategory:"Hidden"}]},{name:"B",questions:[{points:100,question:"Auction?",answer:"Bid",type:"auction"}]}],finalQuestion:{category:"Final",question:"Final Q",answer:"Correct"}};
 const s=E.setup("board",pack,Array.from({length:n},(_,i)=>"Player "+i)),m={epoch:0,ids:s.players.map(p=>"id"+p.id),...P.freshPhoneRound()};let now=10_000;B.newBoardRound(s,m,now);
 const a=(p,kind,value=null,host=false,at=now)=>{const r=B.boardAction(s,m,{playerId:m.ids[p],epoch:m.epoch,kind,value,acceptedAt:at},host,now);if(r?.bump)m.epoch++;return r};
 const tick=(advance=0)=>{now+=advance;const r=B.boardTick(s,m,now);if(r?.bump)m.epoch++;return r};
 const snapshot=()=>P.publicSnapshot({screen:"game",s,m,kind:"board",players:[],pack});
 return {E,B,P,s,m,a,tick,snapshot,now:()=>now}
}
test("board: contend within 300 ms, wrong incurs one penalty and reopens only eligible players; aliases",async()=>{
 const {s,m,a,tick,snapshot}=await setup();
 assert(a(0,"board-select",{category:0,question:0}));assert.equal(m.boardRound.stage,"read");assert.equal(snapshot().result,"");assert.equal(a(1,"board-buzz"),null);
 tick(4000);assert.equal(m.boardRound.stage,"buzz");assert(a(2,"board-buzz"));assert(a(1,"board-buzz"));tick(300);assert.equal(m.boardRound.actor,1);
 assert(a(1,"board-answer","no"));assert.equal(s.players[1].score,-100);assert.equal(snapshot().result,"");tick(1200);assert(!snapshot().boardState.eligible.includes("id1"));assert.equal(a(1,"board-buzz"),null);
 assert(a(2,"board-buzz"));tick(300);assert(a(2,"board-answer","Yeah!"));assert.equal(s.players[2].score,100);assert.equal(s.phase,"revealed");assert.equal(snapshot().result,"Yes");assert(a(0,"next",null,true));assert.equal(s.turn,2);assert.equal(s.used.length,1);
});
test("cat transfer hides theme and prompt until assigned; only recipient can answer; timeout exactly once",async()=>{
 const {s,m,a,tick,snapshot}=await setup();
 assert(a(0,"board-select",{category:0,question:1}));assert.equal(snapshot().question,"");assert.equal(snapshot().boardState.category,"");assert.equal(a(0,"board-transfer","id0"),null);assert.equal(a(1,"board-transfer","id2"),null);
 assert(a(0,"board-transfer","id2"));assert.equal(snapshot().question,"");tick(1300);assert.equal(snapshot().question,"Secret cat?");tick(4000);assert.equal(m.boardRound.actor,2);assert.equal(a(1,"board-answer","Cat"),null);tick(20000);assert.equal(s.players[2].score,-200);assert.equal(s.phase,"revealed");tick(20000);assert.equal(s.players[2].score,-200);
});
test("auction sealed bids, accepted tie order, pass and no-buzz timeout without penalty",async()=>{
 const {s,m,a,tick,snapshot}=await setup(10);s.players[1].score=600;s.players[2].score=600;
 assert(a(0,"board-select",{category:1,question:0}));assert.equal(snapshot().question,"");
 assert(a(2,"board-bid",600));assert(a(1,"board-bid",600));assert.equal(a(1,"board-bid",500),null);assert.equal(a(3,"board-bid",200),null);assert(!JSON.stringify(snapshot()).includes('"600":'));
 for(let i=0;i<10;i++)if(i!==1&&i!==2)assert(a(i,"board-bid",0));
 assert.equal(m.boardRound.actor,1);assert.equal(m.boardRound.stake,600);tick(1300);tick(4000);assert(a(1,"board-answer","Bid"));assert.equal(s.players[1].score,1200);
 const t=await setup();assert(t.a(0,"board-select",{category:1,question:0}));t.tick(15000);assert.equal(t.m.boardRound.kind,"normal");t.tick(4000);t.tick(12000);assert(t.s.players.every(p=>p.score===0));assert.equal(t.s.phase,"revealed")
});
test("final category then private wagers/answers, exact scoring, absent response penalty, no duplicate",async()=>{
 const {s,m,a,tick,snapshot}=await setup(5);
 s.used=["0:0","0:1"];assert(a(0,"board-select",{category:1,question:0}));tick(15000);tick(4000);tick(12000);assert(a(0,"next",null,true));assert.equal(m.boardRound.stage,"final-bid");assert.equal(snapshot().question,"");assert.equal(snapshot().boardState.category,"Final");
 assert(a(0,"board-bid",100));assert(a(1,"board-bid",100));assert(a(2,"board-bid",100));assert(a(3,"board-bid",0));assert(a(4,"board-bid",0));assert.equal(m.boardRound.stage,"final-read");assert.equal(snapshot().question,"Final Q");tick(4500);assert(a(0,"board-answer","Correct"));assert(a(1,"board-answer","wrong"));assert.equal(snapshot().result,"");tick(30000);assert.equal(m.boardRound.stage,"final-review");assert.deepEqual(s.players.map(p=>p.score),[0,0,0,0,0]);assert.equal(snapshot().boardState.outcomes.length,0);assert.equal(a(0,"next",null,true),null);for(let i=0;i<5;i++){tick(1800);assert.equal(snapshot().boardState.outcomes.length,i+1)}tick(1800);assert.deepEqual(s.players.map(p=>p.score),[100,-100,-100,0,0]);assert.equal(snapshot().result,"Correct");assert(a(0,"next",null,true));assert.equal(s.phase,"final");
});
