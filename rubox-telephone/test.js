'use strict';
const assert=require('node:assert/strict'),G=require('./index'),{createHash}=require('node:crypto');
const P=n=>Array.from({length:n},(_,i)=>({id:'player-'+i,name:'Игрок '+(i+1),bot:true}));
const D=()=>[{color:G.COLORS[0],width:4,points:[[.2,.3],[.4,.6],[.8,.2]]}];
assert.throws(()=>G.init(P(3)));assert.throws(()=>G.init(P(11)));assert.throws(()=>G.init([P(4)[0],...P(4).slice(0,3)]));
function submitAll(s,now){const turn=s.turn;for(const p of s.players){const v=G.view(s,p.id);assert.equal(v.turn,turn);assert.equal(G.act(s,p.id,'submit',v.kind==='draw'?{turn,strokes:D()}:{turn,text:'Секрет '+p.id+' '+s.step},now).ok,true)}}
{
const s=G.init(P(4),38,0);assert.equal(G.view(s,'alien'),null);assert.equal(G.view(s,null).theme,undefined);assert.equal(G.view(s,null).previous,undefined);assert.match(G.view(s,null).tieCommit,/^[0-9a-f]{64}$/);assert.equal(G.view(s,null).tieSecret,undefined);
assert.notEqual(G.view(s,'player-0').theme,G.view(s,'player-1').theme);
assert.equal(G.act(s,'player-1','submit',{turn:0,text:'Привет'},0).reason,'stale_turn');
assert.equal(G.act(s,'alien','submit',{turn:1,text:'Тест'},0).reason,'unknown_player');
assert.equal(G.act(s,'player-0','submit',{turn:1,text:'Мой секрет'},1).ok,true);assert.equal(G.act(s,'player-0','submit',{turn:1,text:'подмена'},1).reason,'already_submitted');
assert.ok(!JSON.stringify(G.view(s,null)).includes('Мой секрет'));assert.ok(!JSON.stringify(G.view(s,'player-1')).includes('Мой секрет'));
for(const p of s.players.slice(1))assert.equal(G.act(s,p.id,'submit',{turn:1,text:'Секрет '+p.id},3).ok,true);
assert.equal(G.view(s,'player-1').previous.content,'Мой секрет');assert.equal(G.view(s,'player-1').previous.author,undefined);
let v2=G.view(s,'player-1');v2.previous.content='взлом';assert.equal(G.view(s,'player-1').previous.content,'Мой секрет');
for(const strokes of ['<svg onload="evil"/>',[],[{...D()[0],color:'#evil'}],[{...D()[0],width:Infinity}],[{...D()[0],extra:'bad'}],[{...D()[0],points:[[.1,.2],[2,0]]}],[{...D()[0],points:[[NaN,.2],[.3,.4]]}],[{...D()[0],points:[[.1,.2]]}],Array.from({length:25},()=>D()[0]),Array.from({length:10},()=>({...D()[0],points:Array.from({length:64},()=>[.1,.1])}))])assert.equal(G.act(s,'player-0','submit',{turn:s.turn,strokes},4).reason,'bad_drawing');
submitAll(s,5);submitAll(s,10);submitAll(s,20);assert.equal(s.phase,'reveal');assert.equal(G.view(s,null).reveal.chain.length,1);
assert.equal(G.act(s,'player-1','next',{turn:s.turn},21).reason,'host_only');assert.equal(G.act(s,s.host,'next',{turn:s.turn},21).reason,'reveal_pause');
let now=s.now+1600,shown=1;while(s.phase==='reveal'){assert.equal(G.act(s,s.host,'next',{turn:s.turn},now).ok,true);now+=1600;shown++}assert.equal(shown,17);
const p='player-0',opts=G.view(s,p).options;assert.ok(opts.every(e=>e.author!==p));const self=s.chains.flat().find(e=>e.author===p&&e.step>0);assert.equal(G.act(s,p,'vote',{turn:s.turn,choices:[self.id]},now).reason,'bad_vote');const a=opts[0],b=opts.find(e=>e.author===a.author&&e.id!==a.id);if(b)assert.equal(G.act(s,p,'vote',{turn:s.turn,choices:[a.id,b.id]},now).reason,'same_author')
}
let simulations=0,fallback=0;const digest=x=>createHash('sha256').update(x).digest('hex');
for(let seed=1;seed<=100;seed++){const n=4+seed%7,s=G.init(P(n),seed,1000);let now=1000,guard=0;const manual=seed%4===0,dropout=seed%3===0;
 while(s.phase!=='done'&&guard++<350){const before=s.turn;
 if(s.phase==='input'||s.phase==='vote'){for(const p of s.players){if(s.turn!==before)break;if(dropout&&(seed+s.step+p.id.charCodeAt(p.id.length-1))%5===0)continue;
 if(manual&&s.phase==='input'){const v=G.view(s,p.id);assert.equal(G.act(s,p.id,'submit',v.kind==='draw'?{turn:v.turn,strokes:D()}:{turn:v.turn,text:'Ручной '+p.name+s.step},now).ok,true)}else G.bot(s,p.id,now)}
 if(s.turn===before){now=s.deadline;G.tick(s,now)}}else{now=Math.max(now,s.revealStartedAt+G.TIMING.revealMin);
 if(seed%5===0&&s.revealItem>0)assert.equal(G.act(s,s.host,'next_story',{turn:s.turn},now).ok,true);else if(seed%2)G.bot(s,s.host,now);else{now=s.deadline;G.tick(s,now)}}now+=25}
 assert.equal(s.phase,'done','seed '+seed);assert.equal(s.scores.length,n);assert.equal(s.scores[0].id,s.winner);assert.equal(new Set(s.scores.map(x=>x.id)).size,n);assert.ok(s.scores.every(x=>Number.isFinite(x.points)&&x.points>=0));
 if(s.winnerReason==='draw'){fallback++;const proof=G.view(s,null).tieProof;assert.equal(digest(proof.version+'|'+proof.seed),proof.commitment);assert.equal(proof.commitment,s.tieCommit);assert.equal(proof.candidates[0].id,s.winner);assert.ok(proof.candidates.every(x=>digest(proof.version+'|'+proof.seed+'|'+JSON.stringify(x.id))===x.rank));assert.deepEqual(proof.candidates.map(x=>x.rank),proof.candidates.map(x=>x.rank).sort())}else assert.equal(G.view(s,null).tieProof,undefined);
 assert.equal(s.chains.length,n);for(const c of s.chains){assert.equal(c.length,n);assert.equal(new Set(c.map(e=>e.author)).size,n);assert.deepEqual(c.map(e=>e.kind),Array.from({length:n},(_,i)=>i===0?'phrase':i%2?'draw':'caption'))}
 for(const[id,vs]of Object.entries(s.votes)){const entries=vs.map(x=>s.chains.flat().find(e=>e.id===x));assert.ok(entries.every(e=>e.author!==id&&!e.missed&&e.step>0));assert.equal(new Set(entries.map(e=>e.author)).size,entries.length)}
 assert.equal(G.view(s,null).winner,s.winner);assert.equal(G.view(s,null).chains.length,n);assert.equal(G.act(s,s.host,'submit',{turn:s.turn,text:'late'},now).reason,'wrong_phase');simulations++
}
console.log('PASS '+simulations+' complete simulations 4–10 players; privacy, validation, stale/duplicate actions, host gate, timing; committed cryptographic draw '+fallback+' times.');
