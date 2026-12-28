// Independent pure TV-side phone action regression; no network or disk writes.
// Node 22+ (ES module source is loaded from the actual integrated project).
const test=require("node:test");
const assert=require("node:assert/strict");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const source=process.env.RUBOX_CLASSIC_GAME_DIR||path.resolve(__dirname,"../public/classic");
const imp=f=>import(pathToFileURL(path.resolve(source,f)).href);
const modules=Promise.all([imp("engine.js"),imp("phone-game.js"),imp("data.js")]);
test("all five phone-driven classic games, complete default packs, 4/5/10 players and replay safety",async()=>{
 const [E,P,{defaults}]=await modules;let sessions=0,rounds=0,actions=0,stale=0;
 for(let n of [4,5,10])for(const kind of E.KINDS){
  const ids=Array.from({length:n},(_,i)=>"phone-"+i),names=ids.map((_,i)=>"Игрок "+(i+1)),s=E.setup(kind,defaults[kind],names),m={ids,epoch:1,...P.freshPhoneRound()},expect=Array(n).fill(0);
  function apply(i,k,v,host=i===0){const old=m.epoch,a={playerId:ids[i],kind:k,value:v,epoch:old},r=P.applyPhoneAction(s,m,a,host);assert(r,kind+" "+k);if(r.bump)m.epoch++;actions++;if(r.bump){assert.equal(P.applyPhoneAction(s,m,a,host),null);stale++;}return r}
  function snap(){return P.publicSnapshot({screen:"game",s,m,kind,players:[],pack:s.pack})}
  for(let r=0;r<E.count(s);r++){
   if(kind==="board"){
    const [c,q]=s.pack.categories.flatMap((x,i)=>x.questions.map((_,j)=>[i,j])).find(([i,j])=>!s.used.includes(i+":"+j)),price=s.pack.categories[c].questions[q].points;
    apply(s.turn,"board-select",{category:c,question:q});assert.equal(snap().result,"");assert.equal(snap().board[c].questions[q].answer,undefined);
    const p=(r+1)%n;apply(p,"board-buzz");apply(p,"board-answer","QA response");assert.equal(s.phase,"revealed");
    const correct=r%3!==0;apply(0,"board-judge",{correct});expect[p]+=correct?price:-price;
   } else if(kind==="word"){
    const q=E.current(s);assert.equal(snap().result,"");assert(!snap().wordMask.includes(q.answer));
    if(r%2){let i=s.turn;apply(i,"solve",q.answer);expect[i]+=500}
    else for(const ch of [...new Set(q.answer.split("").filter(x=>E.ALPHABET.includes(x)))]){let i=s.turn;apply(i,"letter",ch);expect[i]+=100*q.answer.split("").filter(x=>x===ch).length}
   } else if(kind==="popular"){
    for(const a of E.current(s).answers){assert(snap().popularRows.filter(x=>!x.revealed).every(x=>!x.text&&!x.points));let i=s.turn;apply(i,"popular",a.text);expect[i]+=a.points;if(s.phase==="prompt"){let old=s.players.map(p=>p.score);apply(s.turn,"popular",a.text);assert.deepEqual(s.players.map(p=>p.score),old)}}
   } else if(kind==="closest"){
    let epoch=m.epoch,q=E.current(s),winner=r%n;for(let i=0;i<n;i++){assert.equal(m.epoch,epoch);assert.equal(snap().result,"");assert.equal(snap().guesses,undefined);apply(i,"numeric",String(q.answer+(i===winner?0:100+i)));if(i<n-1)assert.equal(m.epoch,epoch)}
    expect[winner]+=100;
   } else if(kind==="quiz"){
    let epoch=m.epoch,q=E.current(s);for(let i=0;i<n;i++){assert.equal(m.epoch,epoch);let snapshot=snap();assert.equal(snapshot.result,"");assert.equal(snapshot.correct,undefined);let correct=(i+r)%2===0;apply(i,"quiz-choice",correct?q.correct:(q.correct+1)%4);if(correct)expect[i]+=100}
   }
   assert.equal(s.phase,"revealed",kind);assert.deepEqual(s.players.map(p=>p.score),expect,kind+" round "+r);apply(0,"next");rounds++;
  }
  assert.equal(s.phase,"final",kind);sessions++;
 }
 assert.equal(sessions,15);assert.equal(rounds,198);assert.equal(actions,1306);assert.equal(stale,858);
});
test("host can reveal incomplete simultaneous round; absent entries never score, duplicate and unauthorized reveal rejected",async()=>{
 const [E,P]=await modules;const ids=["p0","p1","p2","p3"],names=["А","Б","В","Г"];
 for(const kind of ["closest","quiz"]){
  const item=kind==="closest"?{question:"Число",answer:0}:{question:"Вопрос",options:["А","Б","В","Г"],correct:1};
  const s=E.setup(kind,{title:"QA",items:[item]},names),m={ids,epoch:1,...P.freshPhoneRound()};
  const a=(i,action,value,host=false)=>P.applyPhoneAction(s,m,{playerId:ids[i],kind:action,value,epoch:m.epoch},host);
  const k=kind==="closest"?"numeric":"quiz-choice",v=kind==="closest"?"0":1;
  assert(a(1,k,v));assert.equal(a(1,k,v),null);assert.equal(a(2,"reveal"),null);assert(a(0,"reveal",null,true));
  assert.equal(s.phase,"revealed");assert.deepEqual(s.players.map(p=>p.score),[0,100,0,0]);assert.equal(a(3,k,v),null);
 }
});
