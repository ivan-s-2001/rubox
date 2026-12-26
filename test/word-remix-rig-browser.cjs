"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),{createServer}=require("../src/server.cjs"),fs=require("node:fs"),path=require("node:path"),os=require("node:os");
(async()=>{const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"rubox-rig-")),service=createServer({file:path.join(tmp,"session.json"),port:0}),addr=await service.start(),base="http://127.0.0.1:"+addr.port;let browser;
const get=async(token,body)=>{const r=await fetch(base+(body?"/api/action":"/api/state"),{method:body?"POST":"GET",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body?{body:JSON.stringify(body)}:{})});const j=await r.json();assert(r.ok,j.error);return j;};
try{
 const code=(await get()).code,tokens=[];for(let i=0;i<4;i++)tokens.push((await get(null,{action:"join",code,name:"Риг "+i})).token);
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--autoplay-policy=no-user-gesture-required"]});
 const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];p.on("pageerror",e=>errors.push(String(e)));await p.addInitScript(()=>{const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(this.src.includes("/assets/voice/"))window.qaAudio=this;return play.call(this);};});await p.goto(base);await p.getByRole("button",{name:"Включить звук"}).click();await get(tokens[0],{action:"start",gameId:"word-remix"});
 await p.locator('#bayun-canvas[data-rig-ready=true][data-head-atlas=true][data-rig-version="cartoon-vector"][data-bones="shoulder-elbow-wrist"]').waitFor({timeout:10000});
 const cues=JSON.parse(fs.readFileSync(path.resolve(__dirname,"../public/assets/voice/manifest.json"),"utf8")).mouthCues["bayun-office-story-intro"];
 await p.evaluate(cues=>{window.qaCues=cues;},cues);await p.waitForFunction(()=>window.qaAudio?.src.endsWith("bayun-office-story-intro.ogg")&&!window.qaAudio.paused,{timeout:10000});
 const observed=[];for(let i=0;i<36;i++){await p.waitForTimeout(85);observed.push(await p.evaluate(()=>{const t=window.qaAudio.currentTime,c=document.querySelector("#bayun-canvas"),v=window.qaCues.find(x=>t>=x.start&&t<x.end);return {t,frame:Number(c.dataset.frame),expected:v?.frame??0,state:c.dataset.rigState};}));}
 const active=observed.filter(x=>x.state==="talk"),matches=active.filter(x=>x.frame===x.expected);assert(active.length>=25);assert(new Set(active.map(x=>x.frame)).size>=3);assert(matches.length/active.length>.65,JSON.stringify(active));
 await p.screenshot({path:path.resolve(__dirname,"../screens-word-remix/20-bayun-rig-actual-intro.png"),timeout:15000});
 await p.evaluate(()=>window.qaAudio.pause());await p.waitForTimeout(250);assert.notEqual(await p.locator("#bayun-canvas").getAttribute("data-rig-state"),"talk");assert.equal(errors.length,0);console.log(`PASS: actual RuBox sound toggle → verified Qwen story-intro → Rhubarb cues, ${active.length} active samples, ${matches.length} exact frame matches (asynchronous frame time), frames ${[...new Set(active.map(x=>x.frame))].join(",")}, pause stops mouth motion.`);
 }finally{if(browser)await browser.close();await new Promise(r=>service.server.close(r));fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
