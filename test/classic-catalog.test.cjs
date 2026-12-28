const test=require("node:test"),assert=require("node:assert/strict");
const api=import("../public/classic/catalog.js"),data=import("../public/classic/data.js"),engine=import("../public/classic/engine.js");
function large(c,k,n=1000){const seed=c.items[0];return {...c,items:Array.from({length:n},(_,i)=>({...seed,question:"Тестовый вопрос "+i,...(k==="board"?{category:"Тема "+Math.floor(i/50),points:100*(i%5+1)}:{})})),settings:k==="board"?{categoryCount:5,rows:4}:{count:40}}}
test("Все пять каталогов: 1000 заданий, JSON round-trip, engine-compatible unique random draw",async()=>{
 const A=await api,E=await engine,D=await data;
 for(const k of E.KINDS){const legacy=A.catalogFromPack(k,D.defaults[k]);assert.ok(legacy.items.length>0);
 const c=A.validateCatalog(k,large(A.template(k),k));assert.equal(c.items.length,1000);assert.deepEqual(A.validateCatalog(k,JSON.parse(JSON.stringify(c))),c);
 const first=A.sampleCatalog(k,c,{seed:"test"}),same=A.sampleCatalog(k,c,{seed:"test"}),other=A.sampleCatalog(k,c,{seed:"other"});
 assert.deepEqual(first,same);assert.notDeepEqual(first,other);assert.deepEqual(E.validatePack(k,first),first);const q=k==="board"?first.categories.flatMap(x=>x.questions):first.items;
 assert.equal(q.length,k==="board"?20:40);assert.equal(new Set(q.map(x=>x.question)).size,q.length);if(k==="board"){assert.equal(first.categories.length,5);assert.ok(first.categories.every(x=>x.questions.length===4));assert.deepEqual(first.categories[0].questions.map(x=>x.points),first.categories[4].questions.map(x=>x.points))}
 assert.ok(A.aiPrompt(k).includes("1000"));
 }
});
test("Ошибки строки, дубликаты, неправильная игра, недостижимая выборка",async()=>{
 const A=await api;let c=A.template("quiz");
 assert.throws(()=>A.validateCatalog("word",c),/другой игры/);
 assert.throws(()=>A.validateCatalog("quiz",{...c,items:[c.items[0],{...c.items[0],question:c.items[0].question.toLowerCase()}]}),/items\[2\].*Повтор/);
 assert.throws(()=>A.validateCatalog("quiz",{...c,items:[{...c.items[0],correct:4}]}),/items\[1\]/);
 assert.throws(()=>A.sampleCatalog("quiz",c,{count:2}),/нужно больше/);
 assert.throws(()=>A.sampleCatalog("board",A.template("board"),{categoryCount:5,rows:4}),/Для табло/);
});
test("Локальный резерв хранения: отдельные банки / отключение",async()=>{
 const A=await api;const backing=new Map();const old=global.localStorage;
 global.localStorage={getItem:k=>backing.get(k)??null,setItem:(k,v)=>backing.set(k,v),removeItem:k=>backing.delete(k)};
 try{let c=A.validateCatalog("quiz",large(A.template("quiz"),"quiz"));await A.saveCatalog("quiz",c);assert.deepEqual(await A.loadCatalog("quiz"),c);assert.equal(await A.loadCatalog("word"),null);await A.clearCatalog("quiz");assert.equal(await A.loadCatalog("quiz"),null)}
 finally{if(old===undefined)delete global.localStorage;else global.localStorage=old}
});
