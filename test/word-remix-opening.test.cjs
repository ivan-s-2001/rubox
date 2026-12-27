const {test}=require('node:test'),assert=require('node:assert/strict'),E=require('../src/games/word-remix/engine.cjs');
const players=n=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'Помощник '+i}));
const act=(s,id,action,payload={},t=s.clock)=>E.act(s,id,action,{phaseId:s.phaseId,...payload},t);
test('optional first-round sample letter is idempotent, private questions stay hidden and there is no gate or score',()=>{
 for(const n of [4,5,10]){let b=act(E.init(players(n),42,0),'p0','start'),a=b;const start=b.startedAt,deadline=b.deadline,rng=b.rng,phase=b.phaseId;
 for(let i=0;i<n;i++)a=act(a,'p'+i,'receiveIntro',{},start+1);a=act(a,'p0','receiveIntro',{},start+1);assert.equal(a.introReceipts.length,n);assert.equal(a.deadline,deadline);assert.equal(a.phaseId,phase);assert.equal(a.rng,rng);assert.deepEqual(a.players.map(x=>x.score),Array(n).fill(0));assert.equal(E.view(a).players.filter(x=>x.introReceived).length,n);assert.equal(E.view(a,'p0').me.warmups.length,0);assert.equal(E.view(JSON.parse(JSON.stringify(a)),'p0').me.introReceived,true);assert.throws(()=>act(a,'unknown','receiveIntro'));assert.throws(()=>act(a,'p1','next'));
 a=E.tick(a,deadline);b=E.tick(b,deadline);assert.equal(a.phase,'warmup');assert.equal(b.phase,'warmup');assert.equal(a.deadline,b.deadline);assert.deepEqual(a.questions,b.questions);assert.equal(E.view(a,'p0').me.warmups.length,2);assert.throws(()=>act(a,'p0','receiveIntro'));
 const phrase='Я вчера спрятал холодильник под старой лестницей';a=act(a,'p0','warmup',{index:0,text:phrase});assert.equal(E.view(a).players[0].warmProgress,1);assert(!E.view(a).players[0].ready);assert(!JSON.stringify(E.view(a)).includes('холодильник'));assert.throws(()=>act(a,'p0','warmup',{index:0,text:phrase}));a=act(a,'p0','warmup',{index:1,text:'Старый кот танцевал возле большого чайника'});assert.equal(E.view(a).players[0].warmProgress,2);assert(E.view(a).players[0].ready);
 }
});
test('host can intentionally skip optional tutorial with no receipts',()=>{let s=act(E.init(players(5),'skip',0),'p0','start');s=act(s,'p0','next');assert.equal(s.phase,'warmup');assert.equal(s.deadline-s.startedAt,55000);assert.equal(E.view(s).submitted,0);});
