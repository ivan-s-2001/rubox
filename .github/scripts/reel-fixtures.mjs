/** Real deterministic public/private projections for promotional gameplay replay. */
import {lobby,view,dispatch} from '../../bunker-party/session.mjs';
let s=lobby('reel-fixture'),now=1000;
const host={role:'host',id:'leader'},player=id=>({role:'player',id});
const send=(actor,type,x={})=>{s=dispatch(s,actor,{type,phaseId:view(s).phaseId,...x},++now)};
const ids=['p0','p1','p2','p3','p4'],names=['Лёша','Ника','Дима','Соня','Миша'],frames={};
const keep=(name,pid,force=false)=>{
 if(frames[name]&&!force)return;
 const v=view(s),seat=pid??v.activeId??ids[0],local=view(s,seat);
 const base={roomInstanceId:'reel-fixture',stamp:'reel-fixture-'+name,leader:'p0',urls:['http://127.0.0.1'],narrator:{enabled:false},narration:{enabled:false,state:'off'},serverNow:1000,clock:1000};
 frames[name]={tv:{...v,...base,tv:true,mine:null},phone:{...local,...base,tv:false,mine:(local.me||v.roster.some(p=>p.id===seat))?seat:null}};
};
for(let i=0;i<4;i++){send(player(ids[i]),'join',{value:names[i],avatar:i+1});send(player(ids[i]),'ready',{value:i!==3});}
send(host,'settings',{value:{rulesGuide:false,specialMode:'off',campVotes:true,audience:'family',storyMode:true,anonymousVote:false}});
for(let i=0;i<3;i++)send(player(ids[i]),'ready',{value:true});
keep('lobby-join','p4');
send(player('p4'),'join',{value:names[4],avatar:5});keep('lobby-wait','p4');
ids.forEach(id=>send(player(id),'ready',{value:true}));keep('lobby-ready','p4');
send(host,'start',{scenarioId:'05',seed:'reel-fixture'});
for(let tick=0;tick<800;tick++){
 const v=view(s);
 if(v.phase==='intro'&&v.introBeat==='catastrophe')keep('catastrophe');
 if(v.phase==='intro'&&v.introBeat==='shelter')keep('shelter-map');
 if(v.phase==='round')keep('round-1');
 if(v.phase==='reveal'&&v.speakerStage==='choose')keep('reveal-choose');
 if(v.phase==='reveal'&&v.speakerStage==='announcing')keep('reveal-announce');
 if(v.phase==='reveal'&&v.speakerStage==='speaking')keep('reveal-speak');
 if(v.phase==='discussion')keep('discussion');
 if(v.phase==='story-prepare')keep('story-prepare');
 if(v.phase==='story-vote'){
  keep('story-ballot');
  const options=v.story.ballot.options.filter(o=>o.enabled),eligible=v.players.filter(p=>p.alive||v.campVotes);
  for(const [i,p] of eligible.entries())send(player(p.id),'story-vote',{targetId:options[i%options.length].id});continue;
 }
 if(v.phase==='story-result')keep('story-results');
 if(v.phase==='vote'||v.phase==='runoff'){
  if(v.phase==='vote')keep('vote-start',v.players.find(p=>view(s,p.id).me?.canVote)?.id);
  let count=0;
  for(const p of v.players.filter(p=>p.alive||v.campVotes)){
   if(view(s).phase!==v.phase)break;
   const own=view(s,p.id);
   if(own.me.canVote){
    send(player(p.id),'vote',{targetId:v.candidates.find(id=>id!==p.id)});
    count++;
    if(v.phase==='vote'&&view(s).phase==='vote'&&count===2)keep('vote-mid','p0');
    if(v.phase==='vote'&&view(s).phase==='vote'&&count===4)keep('vote-near','p0');
   }
  }
  if(view(s).phase===v.phase)send(host,'advance',{confirm:true});continue;
 }
 if(v.phase==='elimination'){keep('elimination');keep('elimination-last',undefined,true);}
 if(v.phase==='final'){keep('final');break;}
 if(v.phase==='reveal'&&v.speakerStage==='choose')send(player(v.activeId),'reveal',{cardId:view(s,v.activeId).me.cards.find(c=>!c.revealed&&(v.round!==1||c.categoryId==='profession')).id,announceCard:true});
 else if(v.phase==='reveal'&&v.speakerStage==='announcing')send(player(v.activeId),'begin-speech');
 else if(v.phase==='reveal')send(player(v.activeId),'done');
 else send(host,'advance',{confirm:true});
}
for(const id of ['lobby-join','lobby-wait','lobby-ready','catastrophe','shelter-map','round-1','reveal-choose','reveal-announce','reveal-speak','discussion','story-ballot','story-results','vote-start','vote-mid','elimination','final'])if(!frames[id])throw Error('Missing fixture '+id);
if(frames['vote-mid'].tv.anonymousVote!==false)throw Error('Expected actual open ballot');
console.log(JSON.stringify(frames));
