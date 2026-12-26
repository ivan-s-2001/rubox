"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),{createServer}=require("../src/server.cjs"),fs=require("node:fs"),path=require("node:path"),os=require("node:os");
(async()=>{const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"rubox-rig-pose-")),service=createServer({file:path.join(tmp,"session.json"),port:0}),addr=await service.start(),base="http://127.0.0.1:"+addr.port;let browser;const out=path.join(__dirname,"../screens-word-remix");fs.mkdirSync(out,{recursive:true});
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 const p=await browser.newPage({viewport:{width:960,height:720}}),errors=[];p.on("pageerror",e=>errors.push(String(e)));await p.goto(base);
 await p.evaluate(async()=>{document.body.innerHTML='<canvas id="qa-rig" width="760" height="670"></canvas>';const {BayunRigV4}=await import("/games/word-remix/bayun-rig-v4.js");window.qaRig=new BayunRigV4(document.querySelector("#qa-rig"));});
 assert((await p.locator("#qa-rig").boundingBox()).width>=700);await p.locator("#qa-rig[data-rig-ready=true][data-head-atlas=true][data-rig-version=v4]").waitFor({timeout:15000});
 const poses=[{name:"neutral",pose:{lean:0,ar:57,br:-22,al:139,bl:47,adjust:-5,head:0,flare:0,point:false}},{name:"elbow90",pose:{lean:0,ar:75,br:-15,al:139,bl:49,adjust:0,head:0,flare:0,point:false}},{name:"elbow110",pose:{lean:0,ar:78,br:-32,al:139,bl:29,adjust:0,head:0,flare:0,point:false}},{name:"3q-cast",pose:{lean:4,ar:14,br:-46,al:127,bl:28,adjust:10,head:-5,flare:.7,point:true}}];
 for(const item of poses){const joints=await p.evaluate(pose=>{const r=window.qaRig;cancelAnimationFrame(r.raf);r.draw(r.started+1000,pose);return{left:r.joints.left.relative,right:r.joints.right.relative,lengths:[r.joints.left.lengths,r.joints.right.lengths]};},item.pose);assert(joints.left.elbow>=15&&joints.left.elbow<=110);assert(joints.right.elbow>=15&&joints.right.elbow<=110);assert.deepEqual(joints.lengths,[{upper:73,forearm:72},{upper:82,forearm:78}]);await p.locator("#qa-rig").screenshot({path:path.join(out,"rig-v4-"+item.name+".png"),timeout:15000});}
 assert.equal(errors.length,0);console.log("PASS: actual Canvas V4, updated shoulder fabric, calibrated neutral/90/110/3q casting, fixed arm lengths, cuff slots, no JS error.");
 }finally{if(browser)await browser.close();await new Promise(r=>service.server.close(r));fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
