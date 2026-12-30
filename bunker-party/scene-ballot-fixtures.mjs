// Real engine transitions. Public snapshot and two player projections.
// The fixture varies secrecy, camp voter eligibility, winter and 5/16-player sizes.
import assert from 'node:assert/strict';
import { step } from './demo.mjs';
import { lobby,view,dispatch,phaseIdFor } from './session.mjs';
const names=['Александр Константинопольский','КонстантинопольскийАлександрXX','Надежда','Елизавета','Владимир','Валентина','Семён','Анастасия','Дмитрий','Полина','Наталья','Екатерина','Михаил','Сергей','Варвара','Геннадий'];
function table(n,config,seed){let s=lobby('ballotqa'),clock=1000;function send(id,type,a={}){const who=id===null?{role:'host',id:'tv'}:{role:'player',id};s=dispatch(s,who,{phaseId:phaseIdFor(s),type,...a},++clock);return s.game;}
 send(null,'settings',{value:{rulesGuide:false,...config}});for(let i=1;i<=n;i++){send('p'+i,'join',{value:names[i-1]});Object.assign(s.roster.at(-1),{avatar:i,online:true});send('p'+i,'ready',{value:true});}send(null,'start',{seed});return {send,get g(){return s.game;},get s(){return s;},show:id=>view(s,id)};}
let cases=[],serial=0;
function until(t,phase){for(let i=0;i<350;i++){if(t.g.phase===phase)return;step(t)}throw Error('Missing phase '+phase)}
function eligible(t){return t.g.players.filter(p=>t.show(p.id).me.canVote).map(p=>p.id)}
function solveTie(t){
 const ids=eligible(t), c=t.show().candidates.slice(0,3), goal=ids.length%2?[Math.floor(ids.length/2),Math.floor(ids.length/2),1]:[ids.length/2,ids.length/2,0], out=[];
 function dfs(i){if(i===ids.length)return true;for(let j=0;j<c.length;j++)if(goal[j]&&ids[i]!==c[j]){goal[j]--;out.push([ids[i],c[j]]);if(dfs(i+1))return true;out.pop();goal[j]++}return false}
 assert(dfs(0),'tie assignments');return out;
}
for(const n of [5,16])for(const winter of [false,true])for(const anonymousVote of [true,false])for(const campVotes of [true,false]){
 const t=table(n,{anonymousVote,campVotes,newYear:winter,audience:'family',specialMode:'off'},42),states=[];
 const sentinel='QA_HIDDEN_BALLOT_'+(++serial),host=t.g.players[0].id;
 for(const [i,p] of t.s.roster.entries())p.avatar=i+1;
 function add(tag){
  const v=t.show(), active=v.candidates?.[0]??host, use=active===host?t.g.players[1].id:active;
  const base={roomInstanceId:'ballot-'+serial,stamp:'ballot-'+serial+'-'+tag,leader:host,urls:['http://127.0.0.1'],narrator:{enabled:false},narration:{enabled:false,state:'off'},serverNow:1000,clock:1000};
  const tv={...v,...base,tv:true,mine:null};assert(!Object.hasOwn(tv,'votes'));
  if(['vote','runoff'].includes(v.phase)){
   assert.equal(v.players.length,n);assert(v.players.every(p=>['pending','submitted','ineligible'].includes(p.ballotState)));
   if(anonymousVote)assert(v.players.every(p=>!Object.hasOwn(p,'ballotTargetId')));
   else assert.equal(v.players.filter(p=>Object.hasOwn(p,'ballotTargetId')).length,v.submitted);
  }
  states.push({tag,tv,phone:{...t.show(use),...base,tv:false,mine:use},phoneHost:{...t.show(host),...base,tv:false,mine:host},phoneId:use,hostId:host});
 }
 until(t,'vote');add('vote-empty');const ties=solveTie(t);
 for(const [i,[id,targetId]] of ties.entries()){
  t.send(id,'vote',{targetId});if(i===0)add('vote-one');if(i===ties.length-2)add('vote-partial');
 }
 assert.equal(t.g.phase,'defense');add('defense');step(t);assert.equal(t.g.phase,'runoff');add('runoff-empty');
 const target=t.show().candidates[0], ids=eligible(t), alternative=t.show().candidates[1];
 // Submit everyone except the target to one candidate, to stress the 15-head cluster.
 for(const id of ids.filter(id=>id!==target))t.send(id,'vote',{targetId:target});
 add('runoff-concentrated');assert.equal(t.show().submitted,ids.length-1);
 t.send(target,'vote',{targetId:alternative});assert.equal(t.g.phase,'elimination');
 until(t,'vote');add('vote-outsider-empty');
 const outside=t.g.players.find(p=>!p.alive),outsideState=t.show().players.find(p=>p.id===outside.id).ballotState;
 assert.equal(outsideState,campVotes?'pending':'ineligible');
 const voter=campVotes?outside.id:eligible(t)[0],next=t.show().candidates.find(id=>id!==voter);
 t.send(voter,'vote',{targetId:next});add('vote-outsider-partial');
 cases.push({n,winter,audience:'family',anonymousVote,campVotes,sentinel,owner:host,states});
}
console.log(JSON.stringify(cases));
