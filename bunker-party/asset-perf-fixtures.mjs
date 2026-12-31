/** Real engine projections for performance fixtures; no fabricated snapshots. */
import {lobby,view,dispatch} from './session.mjs';
const contribution=process.argv.includes('--contribution');
let s=lobby(contribution?'contribution-23-18':'asset-perf'),now=1000;
const host={role:'host',id:'leader'};
const send=(actor,type,x={})=>{s=dispatch(s,actor,{type,phaseId:view(s).phaseId,...x},++now)};
const player=id=>({role:'player',id});
const ids=Array.from({length:16},(_,i)=>'p'+i);
for(const [i,id] of ids.entries())send(player(id),'join',{value:'Участник '+(i+1),avatar:i+1});
send(host,'settings',{value:{rulesGuide:false,specialMode:'off',campVotes:true,audience:'family',storyMode:true,...(contribution?{secret:false,campVotes:false}:{})}});
ids.forEach(id=>send(player(id),'ready',{value:true}));
send(host,'start',{scenarioId:contribution?'23':'05',seed:contribution?18:'asset-perf'});
const frames={};
const keep=(name,v)=>frames[name]??={...v,roomInstanceId:'asset-perf',stamp:'asset-perf-'+name,leader:'p0',urls:['http://127.0.0.1'],narrator:{enabled:false},narration:{enabled:false,state:'off'},tv:true,mine:null,serverNow:1000,clock:1000};
for(let tick=0;tick<800;tick++){
 const v=view(s);
 if(v.phase==='intro'&&v.introBeat==='catastrophe')keep('catastrophe',v);
 if(v.phase==='intro'&&v.introBeat==='shelter')keep('shelter-map',v);
 if(v.phase==='reveal'&&v.speakerStage==='announcing')keep('card-reveal',v);
 if(v.phase==='story-prepare'&&contribution&&v.round===4){keep('story-prepare',v);send(host,'advance',{confirm:true});continue;}
 if(v.phase==='story-vote'){
  if(contribution&&frames['story-prepare']){keep('story-prepared-vote',v);break;}
  keep('story-ballot',v);
  const options=v.story.ballot.options.filter(o=>o.enabled),eligible=v.players.filter(p=>p.alive||v.campVotes);
  for(const [i,p] of eligible.entries())send(player(p.id),'story-vote',{targetId:options[i%options.length].id});continue;
 }
 if(v.phase==='story-result')keep('story-results',v);
 if(v.phase==='vote'||v.phase==='runoff'){
  if(v.phase==='vote')keep('expulsion-ballot',v);
  for(const p of v.players.filter(p=>p.alive||v.campVotes)){if(view(s).phase!==v.phase)break;const own=view(s,p.id);if(own.me.canVote)send(player(p.id),'vote',{targetId:v.candidates.find(id=>id!==p.id)});}
  if(view(s).phase===v.phase)send(host,'advance',{confirm:true});continue;
 }
 if(v.phase==='elimination')keep('elimination',v);
 if(v.phase==='final'){keep('final',v);break;}
 if(v.phase==='reveal'&&v.speakerStage==='choose'){const cards=view(s,v.activeId).me.cards,category=['profession','inventory','skill','hobby'][v.round-1];const card=contribution?(cards.find(c=>c.categoryId===category&&!c.revealed)??cards.find(c=>!c.revealed)):cards.find(c=>!c.revealed&&(v.round!==1||c.categoryId==='profession'));send(player(v.activeId),'reveal',{cardId:card.id,...(!contribution?{announceCard:true}:{})});}
 else if(v.phase==='reveal'&&v.speakerStage==='announcing')send(player(v.activeId),'begin-speech');
 else if(v.phase==='reveal')send(player(v.activeId),'done');
 else send(host,'advance',{confirm:true});
}
for(const id of contribution?['story-prepare','story-prepared-vote']:['catastrophe','shelter-map','card-reveal','story-ballot','story-results','expulsion-ballot','elimination','final'])if(!frames[id])throw Error('Missing fixture '+id);
console.log(JSON.stringify(frames));
