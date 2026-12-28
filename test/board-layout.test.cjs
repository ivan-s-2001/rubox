const test=require("node:test"),assert=require("node:assert/strict");
const get=()=>import("../public/classic/board-layout.js");
const eps=1e-7;
const close=(a,b)=>assert(Math.abs(a-b)<eps,`${a} vs ${b}`);
const contains=(b,r)=>{assert(r.x>=b.x-eps);assert(r.y>=b.y-eps);assert(r.w>0);assert(r.h>0);assert(r.x+r.w<=b.x+b.w+eps);assert(r.y+r.h<=b.y+b.h+eps)};
const overlap=(a,b)=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>eps&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>eps;
const nonOverlap=rects=>rects.forEach((a,i)=>rects.slice(i+1).forEach(b=>assert(!overlap(a,b),JSON.stringify({a,b}))));
const views=[[800,600],[1280,800],[1920,1080]];
test("fitStage is uniform and invertible across 4:3 / 16:10 / FHD",async()=>{
 const L=await get();
 for(const [w,h] of views){const fit=L.fitStage(w,h);close(fit.w/1920,fit.h/1080);close(fit.x*2+fit.w,w);close(fit.y*2+fit.h,h);
 const r=L.mapRect(fit,{x:10,y:15,w:100,h:200});close(r.h/r.w,2);contains({x:0,y:0,w,h},r);const p=L.mapPoint(fit,{x:10,y:15});close(p.x,r.x);close(p.y,r.y)}
 assert.throws(()=>L.fitStage(0,600),RangeError);assert.throws(()=>L.fitStage(Infinity,600),TypeError);
});
for(const [rows,cols] of [[5,4],[6,5]])test(`board ${rows}×${cols}: row themes, price columns, safe ink, no overlapping slots at three displays`,async()=>{
 const L=await get(),g=L.boardGrid(rows,cols);assert.equal(g.cells.length,rows*cols);assert.equal(g.categories.length,rows);assert.equal(g.headers.length,cols);
 const slots=[...g.categories,...g.headers,...g.cells];nonOverlap(slots.map(x=>x.slot));slots.forEach(x=>{contains(g.bounds,x.slot);contains(x.slot,x.label)});
 g.cells.forEach(c=>{assert.equal(c.slot.y,g.categories[c.row].slot.y);assert.equal(c.slot.x,g.headers[c.column].slot.x)});
 for(const [w,h] of views){const f=L.fitStage(w,h),b={x:0,y:0,w,h};slots.forEach(x=>contains(b,L.mapRect(f,x.slot)));assert(L.mapRect(f,g.cells[0].slot).h>=30)}
 assert.deepEqual(g,L.boardGrid(rows,cols));
});
test("board custom bounds rejected before negative cells; no reliance on actual score or labels",async()=>{
 const L=await get();assert.throws(()=>L.boardGrid(0,4));assert.throws(()=>L.boardGrid(5,9));assert.throws(()=>L.boardGrid(5,4,{bounds:{x:0,y:0,w:40,h:40}}));
 assert(Object.keys(L.boardGrid(5,4).cells[0]).every(k=>["row","column","slot","label"].includes(k)));
});
for(let n=4;n<=10;n++)test(`score stands n=${n}: stable index, uniform art, reserved turn and label apertures`,async()=>{
 const L=await get(),g=L.scoreStands(n);assert.equal(g.slots.length,n);nonOverlap(g.slots.map(x=>x.slot));
 for(const [i,s] of g.slots.entries()){assert.equal(s.index,i);contains(g.bounds,s.slot);[s.stand,s.portrait,s.turn].forEach(r=>contains(s.slot,r));[s.name,s.value].forEach(r=>contains(s.stand,r));close(s.stand.w/s.stand.h,652/309);close(s.portrait.w/s.portrait.h,1);assert(!overlap(s.name,s.value));assert(!overlap(s.turn,s.portrait));for(const [w,h] of views){const f=L.fitStage(w,h);contains({x:0,y:0,w,h},L.mapRect(f,s.slot));close(L.mapRect(f,s.portrait).w,L.mapRect(f,s.portrait).h)}}
 assert.deepEqual(g,L.scoreStands(n));
});
for(let n=4;n<=10;n++)test(`auction n=${n}: centered rows, independent envelope and seal, no collisions`,async()=>{
 const L=await get(),slots=L.auctionSlots(n);assert.equal(slots.length,n);const b={x:0,y:0,w:1920,h:1080};
 slots.forEach((s,i)=>{assert.equal(s.index,i);assert(['left','center','right'].includes(s.orientation));contains(b,s.paper);contains(s.paper,s.seal);contains(b,s.label);close(s.paper.w/s.paper.h,640/390);close(s.seal.w/s.seal.h,256/200);close(s.seal.x+s.seal.w/2,s.paper.x+s.paper.w*326/640);close(s.seal.y+s.seal.h/2,s.paper.y+s.paper.h*187/390);assert(s.paper.y>=650);});
 nonOverlap(slots.flatMap(s=>[s.paper,s.label]));
 const back=slots.filter(s=>s.row==='back'),front=slots.filter(s=>s.row==='front');
 if(n>5){assert.equal(back.length,Math.ceil(n/2));assert.equal(front.length,Math.floor(n/2));for(const a of back)for(const z of front)assert(a.label.y+a.label.h<z.paper.y);}
 else assert(slots.every(s=>s.row==='single'));
 for(const [w,h] of views){const f=L.fitStage(w,h),b={x:0,y:0,w,h};slots.forEach(s=>{contains(b,L.mapRect(f,s.paper));contains(b,L.mapRect(f,s.label))})}
 assert.deepEqual(slots,L.auctionSlots(n));
});
test("auction projection whitelists only player id/name and acknowledged boolean; secret content never spreads",async()=>{
 const L=await get(),players=Array.from({length:5},(_,i)=>({id:"id"+i,name:"Игрок "+i,bid:777777,answer:"PRIVATE",secret:"NEVER",score:999999}));
 const copy=structuredClone(players),slots=L.publicEnvelopeSlots(players,['id2','id4']);assert.deepEqual(players,copy);assert.deepEqual(slots.map(s=>s.sealed),[false,false,true,false,true]);
 const json=JSON.stringify(slots);for(const token of ['777777','999999','PRIVATE','NEVER','"bid":','"answer":','"score":'])assert(!json.includes(token));
 assert.throws(()=>L.publicEnvelopeSlots(players,{id2:123}),TypeError);
 assert.throws(()=>L.publicEnvelopeSlots([players[0],players[0],players[2],players[3]],[]),RangeError);
});
test("nine slice uses actual cabinet dimensions, equal corner scale, positive mosaic and complete area",async()=>{
 const L=await get(),src=L.BOARD_METRICS.cabinet;
 for(const d of [{x:100,y:112,w:1720,h:650},{x:0,y:0,w:725,h:255},{x:0,y:0,w:32,h:18}]){
 const plan=L.nineSlicePlan(src,d,{slice:src.slice,cornerScale:.36});assert.equal(plan.pieces.length,9);nonOverlap(plan.pieces.map(p=>p.dest));let area=0;
 for(const p of plan.pieces){contains(d,p.dest);area+=p.dest.w*p.dest.h;contains({x:0,y:0,w:src.width,h:src.height},p.source);
 if(p.mode==='corner'){close(p.dest.w/p.source.w,plan.scale);close(p.dest.h/p.source.h,plan.scale)}
 else if(p.mode==='tile-x')close(p.dest.h/p.source.h,plan.scale);else if(p.mode==='tile-y')close(p.dest.w/p.source.w,plan.scale)}
 close(area,d.w*d.h);
 }
});
test("edge and center tile recipe crops final tile, not stretches; hard tile budget",async()=>{
 const L=await get();
 const cases=[[{x:7,y:11,w:64,h:32},{x:15,y:25,w:83,h:47},{scale:.5}],
 [{x:7,y:11,w:64,h:32},{x:15,y:25,w:83,h:16},{scale:.5,axis:'x'}],
 [{x:7,y:11,w:64,h:32},{x:15,y:25,w:32,h:47},{scale:.5,axis:'y'}]];
 for(const [src,dest,opt] of cases){const tiles=L.tileRegion(src,dest,opt);nonOverlap(tiles.map(t=>t.dest));let area=0;for(const t of tiles){contains(src,t.source);contains(dest,t.dest);close(t.dest.w/t.source.w,.5);close(t.dest.h/t.source.h,.5);area+=t.dest.w*t.dest.h}close(area,dest.w*dest.h)}
 assert.throws(()=>L.tileRegion({x:0,y:0,w:1,h:1},{x:0,y:0,w:100,h:100},{limit:4}),RangeError);
 assert.throws(()=>L.tileRegion({x:0,y:0,w:64,h:32},{x:0,y:0,w:100,h:18},{scale:.5,axis:'x'}),RangeError);
});
test("rigid asset is centered and never stretched",async()=>{
 const L=await get();for(const d of [{x:0,y:0,w:400,h:100},{x:10,y:20,w:100,h:400}]){const r=L.fitAsset(d,768,216);contains(d,r);close(r.w/r.h,768/216);close(r.x+r.w/2,d.x+d.w/2);close(r.y+r.h/2,d.y+d.h/2);}
});
test("label sizing wraps real Cyrillic and preserves raw value; impossible text explicitly overflows",async()=>{
 const L=await get(),measure=(s,f)=>Array.from(s).length*f*.7;const g=L.boardGrid(6,5);
 for(const name of ["ИСТОРИЯ","ИСТОРИЯ ИЗОБРЕТЕНИЙ","ГОРОДСКИЕ ЛЕГЕНДЫ"]){const label=g.categories[0].label,r=L.fitLabel(name,label,{measure,maxFont:36,minFont:20,maxLines:2});assert.equal(r.text,name);assert(!r.overflow);assert(r.lines.every(l=>measure(l,r.fontSize)<=label.w+eps));}
 const long="ОЧЕНЬДЛИННЫЙТЕКСТ".repeat(12),r=L.fitLabel(long,{x:0,y:0,w:80,h:20},{measure,minFont:20,maxFont:20,maxLines:1});assert(r.overflow);assert.equal(r.text,long);assert(r.lines.every(s=>measure(s,20)<=80+eps));
 const impossible=L.fitLabel("Ё",{x:0,y:0,w:2,h:1},{measure,minFont:20,maxFont:20});assert(impossible.overflow);
 assert.throws(()=>L.fitLabel("a".repeat(513),g.categories[0].label),RangeError);
});

test("pathological bounds and font/measure options fail without unbounded work",async()=>{
 const L=await get();
 assert.throws(()=>L.scoreStands(10,{bounds:{x:0,y:0,w:40,h:64}}),RangeError);
 assert.throws(()=>L.scoreStands(5,{bounds:{x:0,y:0,w:800,h:1}}),RangeError);
 assert.throws(()=>L.fitLabel("тест",{x:0,y:0,w:200,h:100},{maxFont:1000000000}),RangeError);
 assert.throws(()=>L.fitLabel("тест",{x:0,y:0,w:200,h:100},{measure:()=>NaN}),TypeError);
 assert.throws(()=>L.publicEnvelopeSlots(Array.from({length:5},(_,i)=>({id:i,name:String(i)})),Array(11).fill(1)),RangeError);
});
