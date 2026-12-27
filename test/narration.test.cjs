const test=require("node:test"),assert=require("node:assert/strict");const modulePromise=import("../public/narration.js");
test("narration cues are event-specific, no startup replay or same-phase polling replay",async()=>{
 const {cueFor}=await modulePromise;const g={id:"spoil"};const old={phase:"instructions",phaseId:"a",game:g};
 assert.equal(cueFor(old,null),null);assert.equal(cueFor(old,old),null);
 assert.deepEqual(cueFor({phase:"answer",phaseId:"b",game:g},old),{game:"spoil",event:"prompt"});
 assert.deepEqual(cueFor({phase:"reveal",phaseId:"b",game:g,result:{rows:[{points:0}]}},old),{game:"spoil",event:"no-votes"});
 assert.deepEqual(cueFor({phase:"reveal",phaseId:"b",game:{id:"year"},result:{correct:2000,rows:[{answer:2000}]}},old),{game:"year",event:"exact"});
 assert.deepEqual(cueFor({phase:"tie-answer",phaseId:"c",game:g,tie:{attempt:1}},old),{game:"spoil",event:"tie"});
 assert.equal(cueFor({phase:"tie-reveal",phaseId:"d",game:g,tie:{attempt:1}},old),null);
});
test("missing manifest stays silent, phases cancel prior sound, timer cue once",async()=>{
 const {Narration}=await modulePromise;const silent=new Narration({makeAudio:()=>{throw Error("must not create")},load:async()=>({ok:false})});await silent.init();assert.equal(silent.available,false);
 let calls=[];const n=new Narration();n.enabled=true;n.manifest={};n.play=c=>calls.push(c);n.cancel=()=>{};
 const game={id:"year"},a={phase:"instructions",phaseId:"a",game,roundIndex:1},b={phase:"answer",phaseId:"b",game,deadline:5000,players:[{answered:false}]};
 n.transition(a);n.transition(b);n.transition(b);n.timer(b,1000);n.timer(b,1200);assert.deepEqual(calls.map(x=>x.event),["prompt","answer-five"]);
});

test('Bayun chooses a real bonus or missing-answer reaction; no false congratulations',async()=>{const {cueFor}=await modulePromise;const g={id:'word-remix'},old={phase:'vote',phaseId:'old',game:g};const make=(duel,result)=>({phase:'duelReveal',phaseId:'new',game:g,wordRemix:{duel,duelResult:result}});assert.deepEqual(cueFor(make(1,{answers:[],cast:0,bonuses:[]}),old),{game:'word-remix',event:'no-answer'});assert.deepEqual(cueFor(make(1,{answers:[{won:true}],cast:3,bonuses:[{id:'p',points:10}]}),old),{game:'word-remix',event:'bonus'});assert.deepEqual(cueFor(make(2,{answers:[{won:true}],cast:3,bonuses:[{id:'p',points:10}]}),old),{game:'word-remix',event:'decision'});assert.deepEqual(cueFor(make(1,{answers:[{won:false}],cast:0,bonuses:[]}),old),{game:'word-remix',event:'no-votes'});});
