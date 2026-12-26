"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {init,act,tick,view,bot}=require("../src/games/cipher.cjs");
const P=(n,bots=true)=>Array.from({length:n},(_,i)=>({id:"guest-"+(i+1),name:"Игрок "+(i+1),bot:bots,token:"PRIVATE-TOKEN-"+i}));
const a=(s,id,action,payload,now)=>act(s,id,action,{...payload,turn:s.turn},now);
const clues=(s,t)=>s.current[t].code.map(n=>s.secret[t].hints[n-1].find(v=>!s.secret[t].words.includes(v)));
function play(seed,n,human=false){
 let now=1000,players=P(n);if(human)players[0].bot=false;
 const s=init(players,seed,now);let guard=0,reveals=new Set();
 while(s.phase!=="complete"){
  assert.ok(++guard<5000,"stalled "+seed+" "+s.phase);now+=200;tick(s,now);
  if(human){const id=players[0].id;assert.equal(bot(s,id,now),false);const v=view(s,id);if(v.me.canAct){let body=s.phase==="clue"?{clues:clues(s,v.me.team)}:s.phase==="tiebreak"?{value:0}:{code:[1,2]};a(s,id,s.phase,body,now);}}
  for(const p of s.players)bot(s,p.id,now);
  const v=view(s);assert.equal(v.players.length,n);assert.ok(v.teams.every(x=>Number.isInteger(x.score)&&x.score>=0));assert.ok(!JSON.stringify(v).includes("PRIVATE-TOKEN"));
  if(s.phase==="reveal"){reveals.add(s.round);for(const x of v.result.entries)assert.equal(x.delta,(x.decoded?2:0)+(x.intercepted?2:0)+x.timeoutBonus);}
 }
 assert.equal(reveals.size,6);assert.equal(s.history.length,6);assert.ok(["amber","violet"].includes(s.winner));
 return{winner:s.winner,scores:s.teams.map(x=>x.score),ties:s.tie?.attempt??0,history:s.history};
}
test("100 полных программных партий 4–10, единственный победитель, очки и детерминизм",()=>{
 const wins=new Set(),scores=new Set();let ties=0;
 for(let i=0;i<100;i++){const r=play("sim:"+i,4+i%7);wins.add(r.winner);scores.add(JSON.stringify(r.scores));if(r.ties)ties++;}
 assert.equal(wins.size,2);assert.ok(scores.size>20&&ties>0);assert.deepEqual(play("same",5),play("same",5));
});
test("5 игроков: команды 2+3, одинаковые роли и права по раундам",()=>{
 let s=init(P(5,false),"roles",1000),now=1000;assert.deepEqual(s.teams.map(t=>t.members.length),[2,3]);const counts=new Map(s.players.map(p=>[p.id,{captain:0,decoder:0,interceptor:0}]));
 for(let i=1;i<=6;i++){assert.equal(s.round,i);for(const t of s.teams){const r=s.current[t.id].roles;assert.notEqual(r.captain,r.decoder);assert.equal(r.decoder===r.interceptor,t.members.length===2);for(const role of Object.keys(r))counts.get(r[role])[role]++;}
 now=s.deadline;tick(s,now);
 for(const t of s.teams)a(s,s.current[t.id].roles.captain,"clue",{clues:clues(s,t.id)},++now);
 for(const t of s.teams)a(s,s.current[t.id].roles.decoder,"decode",{code:s.current[t.id].code},++now);
 for(const t of s.teams)a(s,s.current[t.id].roles.interceptor,"intercept",{code:s.current[s.teams.find(x=>x.id!==t.id).id].code},++now);
 assert.equal(s.phase,"reveal");assert.deepEqual(s.teams.map(t=>t.score),[4*i,4*i]);now=s.deadline;tick(s,now);}
 assert.equal(s.phase,"tiebreak");for(const t of s.teams)assert.ok(t.members.every(id=>Object.values(counts.get(id)).every(x=>x===6/t.members.length)));
});
test("Приватная проекция телевизора и телефонов, скрытые слова/код/токены",()=>{
 const s=init(P(5,false),"privacy",1000);let now=s.deadline;
 assert.equal(view(s).secret,undefined);assert.equal(view(s).seed,undefined);assert.equal(view(s,"unknown").me,null);tick(s,now);
 const allWords=s.teams.flatMap(t=>s.secret[t.id].words);
 for(const t of s.teams){const d=s.current[t.id],me=view(s,d.roles.captain).me;assert.deepEqual(me.code,d.code);assert.deepEqual(me.words,s.secret[t.id].words);assert.equal(view(s,d.roles.decoder).me.words,undefined);assert.ok(allWords.every(w=>!JSON.stringify(view(s)).includes('"'+w+'"')));a(s,d.roles.captain,"clue",{clues:clues(s,t.id)},++now);}
 for(const t of s.teams){const d=s.current[t.id],me=view(s,d.roles.decoder).me;assert.deepEqual(me.words,s.secret[t.id].words);assert.equal(me.code,undefined);assert.equal(view(s,d.roles.captain).me.code,undefined);a(s,d.roles.decoder,"decode",{code:d.code},++now);}
 for(const t of s.teams){const d=s.current[t.id],me=view(s,d.roles.interceptor).me;assert.equal(me.words,undefined);assert.equal(me.code,undefined);assert.ok(!view(s).transmissions.some(x=>"code" in x||"decode" in x||"intercept" in x));a(s,d.roles.interceptor,"intercept",{code:s.current[s.teams.find(x=>x.id!==t.id).id].code},++now);}
 const v=view(s);assert.equal(v.phase,"reveal");assert.ok(v.result.entries.every(x=>x.code.length===2));assert.ok(!JSON.stringify(v).includes('"words":'));v.teams[0].members.pop();v.history[0].teams[0].code[0]=99;assert.ok(s.teams[0].members.length>=2);assert.notEqual(s.history[0].teams[0].code[0],99);
});
test("Старые ходы, роли, дубли, прямые номера и инъекции блокируются",()=>{
 const s=init(P(5,false),"auth",1000);let now=s.deadline;tick(s,now);const t=s.teams[0].id,d=s.current[t],c=d.roles.captain,dec=d.roles.decoder,valid=clues(s,t);
 assert.throws(()=>a(s,dec,"clue",{clues:valid},now),{status:403});assert.throws(()=>act(s,c,"clue",{turn:s.turn-1,clues:valid},now),{status:409});
 for(const bad of [[s.secret[t].words[0],"слово"],["номер один","слово"],["12","слово"],["<script>","слово"],["Одинаково","одинаково"],["ч".repeat(43),"слово"]])assert.throws(()=>a(s,c,"clue",{clues:bad},now),{status:400});
 a(s,c,"clue",{clues:valid},now);assert.throws(()=>a(s,c,"clue",{clues:valid},now),{status:409});
 now=s.deadline;tick(s,now);assert.equal(s.phase,"decode");assert.throws(()=>a(s,dec,"decode",{code:[1,1]},now),{status:400});assert.throws(()=>a(s,c,"decode",{code:[1,2]},now),{status:403});
 const old=s.turn;assert.throws(()=>act(s,dec,"decode",{turn:old,code:[1,2]},s.deadline),{status:409});assert.notEqual(s.turn,old);
});
test("Потерянная передача не блокирует игру и приносит другой команде компенсацию",()=>{
 const s=init(P(4,false),"timeout",1000);let now=s.deadline;tick(s,now);const [x,y]=s.teams.map(t=>t.id);
 a(s,s.current[x].roles.captain,"clue",{clues:clues(s,x)},++now);now=s.deadline;tick(s,now);assert.equal(view(s,s.current[y].roles.decoder).me.canAct,false);
 a(s,s.current[x].roles.decoder,"decode",{code:s.current[x].code},++now);assert.equal(view(s,s.current[x].roles.interceptor).me.canAct,false);
 a(s,s.current[y].roles.interceptor,"intercept",{code:s.current[x].code},++now);assert.equal(s.phase,"reveal");assert.deepEqual(s.teams.map(t=>t.score),[3,2]);
});
test("Честный тай-брейк: одинаковая публичная задача, равенство повторяет попытку",()=>{
 const s=init(P(5,false),"tie",1000);let now=1000;while(s.phase!=="tiebreak"){now=s.deadline;tick(s,now);}const [x,y]=s.teams.map(t=>t.id);
 assert.deepEqual(view(s,s.tie.submitters[x]).tie,view(s,s.tie.submitters[y]).tie);assert.equal(view(s).tie.target,undefined);
 a(s,s.tie.submitters[x],"tiebreak",{value:s.tie.target},++now);assert.equal(view(s).tie.result,null);a(s,s.tie.submitters[y],"tiebreak",{value:s.tie.target},++now);assert.equal(s.tie.result.winner,null);
 now=s.deadline;tick(s,now);assert.equal(s.tie.attempt,2);a(s,s.tie.submitters[x],"tiebreak",{value:s.tie.target},++now);a(s,s.tie.submitters[y],"tiebreak",{value:0},++now);
 now=s.deadline;tick(s,now);assert.equal(s.phase,"complete");assert.equal(s.winner,x);assert.equal(s.teams[0].score,s.teams[1].score);
});
test("1 телефон + 4 бота, реальные игроки не управляются ботом",()=>assert.ok(play("mixed",5,true).winner));
test("9/10 игроков: каждый хотя бы раз в каждой роли, одинаковое число действий на команду",()=>{
 for(const n of [9,10]){let s=init(P(n,false),"large:"+n,1000),now=1000;assert.deepEqual(s.teams.map(t=>t.members.length),n===9?[4,5]:[5,5]);const counts=new Map(s.players.map(p=>[p.id,{captain:0,decoder:0,interceptor:0}]));
 while(s.phase!=="tiebreak"){if(s.phase==="intro")for(const t of s.teams){const r=s.current[t.id].roles;assert.equal(new Set(Object.values(r)).size,3);for(const role of Object.keys(r))counts.get(r[role])[role]++;}now=s.deadline;tick(s,now);}
 for(const t of s.teams){const m=t.members.map(id=>counts.get(id));assert.ok(m.every(r=>Object.values(r).every(count=>count>=1)));for(const role of ["captain","decoder","interceptor"])assert.equal(m.reduce((sum,r)=>sum+r[role],0),6);}}
});
