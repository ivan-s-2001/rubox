const test=require("node:test"),assert=require("node:assert/strict");
test("FK bone lengths, elbow and wrist constrained across both sides and full range",async()=>{
 const {solveArm,textureRotation}=await import("../public/games/word-remix/rig-math.js");
 for(const bendSign of [-1,1])for(let a=-180;a<=180;a+=10)for(let f=-10;f<=145;f+=5){const r=solveArm({shoulder:[40,50],upperLength:80,foreLength:64,shoulderAngle:a,elbowFlex:f,wristFlex:70,bendSign});assert(Math.abs(Math.hypot(r.elbow[0]-40,r.elbow[1]-50)-80)<1e-10);assert(Math.abs(Math.hypot(r.wrist[0]-r.elbow[0],r.wrist[1]-r.elbow[1])-64)<1e-10);assert(r.relative.elbow>=15&&r.relative.elbow<=110);assert.equal(r.relative.wrist,30);assert(Math.abs(textureRotation(r.angles.upper,[.2,.3],[.8,.3],100,100)-r.angles.upper)<1e-10);}
});
test("continuous normalized sleeve weights and common elbow vertices for full flex range",async()=>{
 const {solveArm,skinSleeve}=await import("../public/games/word-remix/rig-math.js");
 for(const sign of [-1,1])for(let flex=15;flex<=110;flex+=5){const r=solveArm({shoulder:[50,50],upperLength:80,foreLength:64,shoulderAngle:20,elbowFlex:flex,wristFlex:0,bendSign:sign}),mesh=skinSleeve(r);assert.equal(mesh.triangles.length,176);for(const row of mesh.dst)for(const d of row){assert(Math.abs(d.weights[0]+d.weights[1]-1)<1e-12);assert(d.weights.every(x=>x>=0&&x<=1));assert(d.point.every(Number.isFinite));}const a=mesh.deform(.51*549-1e-4,.53*183),b=mesh.deform(.51*549+1e-4,.53*183);assert(Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1])<.001);}
});
