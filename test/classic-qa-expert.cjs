// QA expert regression suite. Standalone: node --test test/classic-qa-expert.cjs
// No browser, temp writes, dependencies, or network needed.
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
async function mod(file){return import("data:text/javascript;base64,"+Buffer.from(fs.readFileSync(path.resolve(__dirname,"../public/classic",file))).toString("base64"))}
const modules=Promise.all([mod("engine.js"),mod("data.js"),mod("narrator.js")]);
const names=["А","Б"];
function setupNearest(E,answer){return E.setup("closest",{title:"Проверка точности",items:[{question:"Число",answer,unit:""}]},names)}
test("closest: whole-number estimates at allowed opposite extremes must not false-tie",async()=>{
 const [E]=await modules,s=setupNearest(E,-1e12);
 assert(E.numericGuess(s,0,"1000000000000"));assert(E.numericGuess(s,1,"999999999999"));
 assert(E.reveal(s));assert.deepEqual(s.awarded,[1]);assert.deepEqual(s.players.map(p=>p.score),[0,100]);
});
test("closest: tiny exact answer wins exclusively OR editor explicitly rejects unsupported precision",async()=>{
 const [E]=await modules;
 let s;try{s=setupNearest(E,1e-10)}catch(e){assert(e instanceof Error);return}
 assert(E.numericGuess(s,0,"0"));assert(E.numericGuess(s,1,"0.0000000001"),"A validated answer must be enterable at the same precision");
 assert(E.reveal(s));assert.deepEqual(s.awarded,[1]);assert.deepEqual(s.players.map(p=>p.score),[0,100]);
});
test("closest: decimal mathematical tie preserved after exactness fix",async()=>{
 const [E]=await modules,s=setupNearest(E,10.5);
 assert(E.numericGuess(s,0,"10,3"));assert(E.numericGuess(s,1,"10.7"));
 assert(E.reveal(s));assert.deepEqual(s.awarded,[0,1]);assert.deepEqual(s.players.map(p=>p.score),[100,100]);
});
test("closest: duplicate values tie; edits replace recorded guess, clear removes it",async()=>{
 const [E]=await modules,s=E.setup("closest",{title:"Тест",items:[{question:"Число",answer:0}]},["А","Б","В","Г"]);
 assert(E.numericGuess(s,0,-12));assert(E.numericGuess(s,0,9));assert(E.numericGuess(s,1,9));
 assert(E.numericGuess(s,2,0));assert(E.clearNumeric(s,2));assert(E.numericGuess(s,3,-10));
 assert(E.reveal(s));assert.deepEqual(s.awarded,[0,1]);assert.deepEqual(s.players.map(p=>p.score),[100,100,0,0]);assert(!E.numericGuess(s,2,0));assert(!E.clearNumeric(s,1));assert(!E.reveal(s));
});
test("popular: equivalent alias cannot score twice or steal another turn",async()=>{
 const [E,D]=await modules,s=E.setup("popular",D.defaults.popular,["А","Б","В","Г"]);
 assert(E.popularGuess(s,"БАТОН!"));let turn=s.turn,misses=s.misses,scores=s.players.map(p=>p.score);
 assert(E.popularGuess(s,"  хлеб  "));assert.equal(s.turn,turn);assert.equal(s.misses,misses);assert.deepEqual(s.players.map(p=>p.score),scores);
 assert(E.popularGuess(s,"совсем другой ответ"));assert.equal(s.misses,misses+1);assert.equal(s.turn,(turn+1)%s.players.length);
 assert(E.reveal(s));assert.deepEqual(s.players.map(p=>p.score),scores);assert(!E.popularGuess(s,"напитки"));
});
test("board: no score before reveal, no double penalty, no scoring after resolved",async()=>{
 const [E,D]=await modules,s=E.setup("board",D.defaults.board,["А","Б","В","Г"]);
 assert(E.select(s,0,0));assert(!E.award(s,0));assert(!E.award(s,0,-1));assert(!E.next(s));assert(E.reveal(s));
 let price=E.current(s).points;assert(E.award(s,0,-1));assert(!E.award(s,0,-1));assert(E.award(s,1));assert(!E.award(s,2,-1));assert(!E.award(s,1));assert(!E.award(s,2));assert.deepEqual(s.players.map(p=>p.score),[-price,price,0,0]);
 assert(E.next(s));assert(!E.select(s,0,0));assert(!E.next(s));
});
test("quiz: score ten participants independently exactly once, including final item",async()=>{
 const [E,D]=await modules,s=E.setup("quiz",D.defaults.quiz,Array.from({length:10},(_,i)=>"Игрок "+i));
 const n=E.count(s);for(let r=0;r<n;r++){
   assert(!E.award(s,0));assert(!E.next(s));assert(E.reveal(s));
   for(let i=0;i<10;i++){assert(E.award(s,i));assert(!E.award(s,i));assert(!E.award(s,i,-1));}
   assert(E.next(s));
 }
 assert.equal(s.phase,"final");assert(s.players.every(p=>p.score===100*n));assert(E.ranking(s).every(p=>p.rank===1));assert(!E.award(s,0));
});
test("all five packs: 3500 full game simulations, 46200 completed rounds, independent score ledger",async()=>{
 const [E,D]=await modules;let games=0,rounds=0,seed=4357465;function rnd(n){seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)%n}
 for(let n=4;n<=10;n++) for(let game of E.KINDS)for(let attempt=0;attempt<100;attempt++){
   let s=E.setup(game,D.defaults[game],Array.from({length:n},(_,i)=>"Игрок "+i)),expected=Array(n).fill(0);
   for(let idx=0;idx<E.count(s);idx++){
     if(game==="board"){
       let all=s.pack.categories.flatMap((c,i)=>c.questions.map((q,j)=>[i,j])).filter(([i,j])=>!s.used.includes(i+":"+j)),[c,q]=all[rnd(all.length)];assert(E.select(s,c,q));assert(!E.select(s,c,q));assert(E.reveal(s));let p=rnd(n);if(rnd(2)){assert(E.award(s,p,-1));expected[p]-=s.pack.categories[c].questions[q].points;assert(!E.award(s,p,-1));}let winner=rnd(n);assert(E.award(s,winner));expected[winner]+=s.pack.categories[c].questions[q].points;assert(!E.award(s,rnd(n)));
     } else if(game==="word"){
       let answer=E.current(s).answer,letters=[...new Set(answer.replaceAll(" ","").replaceAll("-",""))];for(let letter of letters.sort(()=>rnd(3)-1)){let t=rnd(n);E.setTurn(s,t);assert(E.letter(s,letter));expected[t]+=100*[...answer].filter(x=>x===letter).length;assert(!E.letter(s,letter))}assert.equal(s.phase,"revealed");let winner=rnd(n);assert(E.award(s,winner));expected[winner]+=500;assert(!E.award(s,rnd(n)));
     } else if(game==="popular"){
       for(let a of [...E.current(s).answers].sort(()=>rnd(3)-1)){let t=s.turn;assert(E.popularGuess(s,a.text));expected[t]+=a.points;if(s.phase==="prompt"){let old=s.players.map(p=>p.score);assert(E.popularGuess(s,a.text));assert.deepEqual(s.players.map(p=>p.score),old)}}assert.equal(s.phase,"revealed");
     } else if(game==="closest"){
       let q=E.current(s),guesses=[];for(let p=0;p<n;p++){let value=q.answer+rnd(101)-50;guesses.push(value);assert(E.numericGuess(s,p,value))}assert(E.reveal(s));let diff=guesses.map(x=>Math.abs(x-q.answer)),min=Math.min(...diff);diff.forEach((v,p)=>{if(Math.abs(v-min)<1e-10)expected[p]+=100});
     } else if(game==="quiz"){
       assert(E.reveal(s));for(let p=0;p<n;p++){if(rnd(2)){assert(E.award(s,p));expected[p]+=100;assert(!E.award(s,p))}}
     }
     assert.deepEqual(s.players.map(p=>p.score),expected);assert(E.next(s));rounds++;
   }
   assert.equal(s.phase,"final");assert.equal(E.ranking(s)[0].score,Math.max(...expected));games++;
 }
 assert.equal(games,3500);assert.equal(rounds,46200);
});
test("voice: stale cue queued during slow manifest load may not start after newer cue",async()=>{
 const [,,{ClassicNarrator}]=await modules;let provide,files=[];
 const fetcher=()=>new Promise(resolve=>{provide=resolve});class FakeAudio extends EventTarget{play(){files.push(this.src);queueMicrotask(()=>this.dispatchEvent(new Event("ended")));return Promise.resolve()}pause(){}}
 const n=new ClassicNarrator({fetcher,audioFactory:()=>new FakeAudio(),synth:null});n.setEnabled(true);
 const old=n.play([{host:"board",text:"Старая сцена"}]),now=n.play([{host:"quiz",text:"Новая сцена"}]);
 provide({ok:true,json:async()=>({clips:[{host:"board",text:"Старая сцена",file:"old.ogg"},{host:"quiz",text:"Новая сцена",file:"new.ogg"}]})});
 await Promise.all([old,now]);assert.deepEqual(files,["/classic/voice/new.ogg"]);assert.equal(n.status,"ready");
});

test("closest: nonzero scientific exponent may not silently underflow into exact zero",async()=>{
 const [E]=await modules,s=setupNearest(E,0);
 assert(!E.numericGuess(s,0,"1e-99999"));assert(!E.numericGuess(s,0,"-1e-99999"));
 assert(E.numericGuess(s,1,"0"));assert(E.reveal(s));assert.deepEqual(s.awarded,[1]);
});
test("closest: marked axis supports identical, missing and opposite extreme values without overlap or nonfinite ratios",async t=>{
 const [E]=await modules;if(typeof E.numericAxis!=="function")return t.skip("No numeric axis in baseline");
 const s=E.setup("closest",{title:"Шкала",items:[{question:"Число",answer:0}]},Array.from({length:10},(_,i)=>"Игрок "+i));
 for(let i=0;i<10;i++)assert(E.numericGuess(s,i,"0"));assert(E.reveal(s));
 const a=E.numericAxis(s);assert.equal(a.answerRatio,.5);assert.equal(a.marks.length,10);assert(a.marks.every(m=>m.ratio===.5&&m.winner));assert.equal(new Set(a.marks.map(m=>m.lane)).size,10);
 const u=E.setup("closest",{title:"Шкала",items:[{question:"Число",answer:-1e12}]},["А","Б","В","Г"]);
 assert(E.numericGuess(u,0,"-1000000000000"));assert(E.numericGuess(u,1,"1000000000000"));assert(E.numericGuess(u,2,"999999999999.9999"));assert(E.reveal(u));
 const b=E.numericAxis(u);assert.equal(b.marks.length,3);assert.equal(b.answerRatio,0);assert(b.marks.every(m=>Number.isFinite(m.ratio)&&m.ratio>=0&&m.ratio<=1));assert.equal(new Set(b.marks.filter(m=>m.ratio===1).map(m=>m.lane)).size,2);assert.equal(b.marks.filter(m=>m.winner).length,1);
});
test("closest: exact displayed distances distinguish near-adjacent large numbers",async t=>{
 const [E]=await modules;if(typeof E.displayDistance!=="function")return t.skip("No independent display formatter in baseline");
 const normalized=v=>String(v).replace(/[\s\u00a0\u202f]/g,"").replace(",",".");
 assert.equal(normalized(E.displayDistance(1e12,-1e12)),"2000000000000");
 assert.equal(normalized(E.displayDistance(999999999999.9999,-1e12)),"1999999999999.9999");
});

test("closest: compact printed distances remain bounded even for subnormal mixed magnitudes",async t=>{
 const [E]=await modules;if(typeof E.compactDistance!=="function")return t.skip("No compact distance formatter in baseline");
 for(const [a,b] of [[1000,5e-324],[1,5e-324],[1e-8,5e-324],[1e-20,5e-324],[1e-100,5e-324],[1e-200,5e-324]]){
   const d=E.compactDistance(a,b);
   assert.equal(d.exact,E.displayDistance(a,b));
   assert(d.text.length<=24,`visible distance ${d.text.length} chars for ${a} vs ${b}`);
   if(d.exact.length>24)assert(d.text.startsWith("≈"),"Any abbreviation must identify approximation");
 }
 const adjacent=E.compactDistance(999999999999.9999,-1e12);assert.equal(adjacent.text,adjacent.exact);
});
test("closest: clusters preserve exact points but bound labels at ten identical answers",async t=>{
 const [E]=await modules;if(typeof E.numericAxis!=="function")return t.skip("No axis in baseline");
 const s=E.setup("closest",{title:"Шкала",items:[{question:"Число",answer:0}]},Array.from({length:10},(_,i)=>"Игрок "+i));
 for(let i=0;i<10;i++)assert(E.numericGuess(s,i,"0"));assert(E.reveal(s));const a=E.numericAxis(s);
 if(!a.groups)return t.skip("No clustering implementation");
 assert.equal(a.groups.length,1);assert.equal(a.groups[0].marks.length,10);assert.equal(a.groups[0].ratio,.5);
 assert.equal(a.groups[0].marks.filter(m=>m.winner).length,10);assert.deepEqual(a.groups[0].marks.map(m=>m.ratio),Array(10).fill(.5));
});
