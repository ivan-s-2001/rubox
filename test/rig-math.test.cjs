const test=require("node:test"),assert=require("node:assert/strict");
test("FK bone lengths, elbow and wrist constrained across both sides and full range",async()=>{
 const {solveArm,textureRotation}=await import("../public/games/word-remix/rig-math.js");
 for(const bendSign of [-1,1])for(let a=-180;a<=180;a+=10)for(let f=-10;f<=145;f+=5){const r=solveArm({shoulder:[40,50],upperLength:80,foreLength:64,shoulderAngle:a,elbowFlex:f,wristFlex:70,bendSign});assert(Math.abs(Math.hypot(r.elbow[0]-40,r.elbow[1]-50)-80)<1e-10);assert(Math.abs(Math.hypot(r.wrist[0]-r.elbow[0],r.wrist[1]-r.elbow[1])-64)<1e-10);assert(r.relative.elbow>=15&&r.relative.elbow<=110);assert.equal(r.relative.wrist,30);assert(Math.abs(textureRotation(r.angles.upper,[.2,.3],[.8,.3],100,100)-r.angles.upper)<1e-10);}
});
test("continuous normalized sleeve weights and common elbow vertices for full flex range",async()=>{
 const {solveArm,skinSleeve}=await import("../public/games/word-remix/rig-math.js");
 for(const sign of [-1,1])for(let flex=15;flex<=110;flex+=5){const r=solveArm({shoulder:[50,50],upperLength:80,foreLength:64,shoulderAngle:20,elbowFlex:flex,wristFlex:0,bendSign:sign}),mesh=skinSleeve(r);assert.equal(mesh.triangles.length,176);for(const row of mesh.dst)for(const d of row){assert(Math.abs(d.weights[0]+d.weights[1]-1)<1e-12);assert(d.weights.every(x=>x>=0&&x<=1));assert(d.point.every(Number.isFinite));}const a=mesh.deform(.51*549-1e-4,.53*183),b=mesh.deform(.51*549+1e-4,.53*183);assert(Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1])<.001);}
});
test("corrective fabric does not fold triangles at 15–110 degrees, 640 representative poses",async()=>{
 const {solveArm,correctiveSleeve,skinSleeve}=await import("../public/games/word-remix/rig-math.js"),area=p=>(p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0]);let count=0;
 for(const bendSign of [-1,1])for(const upperLength of [50,70,80,100])for(const foreLength of [45,64,80,100])for(let flex=15;flex<=110;flex+=5){const r=solveArm({shoulder:[0,0],upperLength,foreLength,shoulderAngle:35,elbowFlex:flex,wristFlex:0,bendSign}),m=correctiveSleeve(r);assert(m.triangles.every(t=>area(t.dst)*area(t.src)>0),JSON.stringify({bendSign,upperLength,foreLength,flex}));count++;}
 assert.equal(count,640);const control=skinSleeve(solveArm({shoulder:[0,0],upperLength:80,foreLength:64,shoulderAngle:0,elbowFlex:110,wristFlex:0}));assert(control.triangles.some(t=>area(t.dst)*area(t.src)<=0),"legacy negative control");
});
test("independent painter slots: shoulder under torso, cuff inner then palm then cuff lip at the same wrist",async()=>{
 const {prepareArm}=await import("../public/games/word-remix/rig-math.js"),spec={upperLength:80,foreLength:64,bendSign:1,fabric:{part:"cloth",width:550,height:184,shoulder:.09,elbow:.51,wrist:.91,centerY:.53,blend:42,thickness:1.08,columns:22,rows:4},palm:{part:"hand",scale:.5,pivot:[.2,.7]},cuffBack:{part:"inside",scale:.5,pivot:[.5,.5]},cuffFront:{part:"lip",scale:.5,pivot:[.5,.5]}},r=prepareArm(spec,{shoulder:[10,20],shoulderAngle:35,elbowFlex:95,wristFlex:100});
 assert.deepEqual(r.slots.map(x=>x.slot),["shoulder-back","sleeve-front","cuff-inner","palm","cuff-front"]);assert.equal(r.slots[0].triangles.length+r.slots[1].triangles.length,176);for(const slot of r.slots.slice(2))assert.deepEqual(slot.anchor,r.joint.wrist);assert.equal(r.joint.relative.wrist,30);assert.equal(r.slots[2].angle,r.slots[4].angle);
});
