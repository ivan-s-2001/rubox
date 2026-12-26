"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),{createServer}=require("../src/server.cjs"),fs=require("node:fs"),path=require("node:path"),os=require("node:os");
(async()=>{
 const realNow=Date.now;let now=1000;Date.now=()=>now;const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"rubox-long-")),service=createServer({file:path.join(tmp,"session.json"),port:0}),addr=await service.start(),base="http://127.0.0.1:"+addr.port;
 let browser;const out=path.join(__dirname,"../screens-word-remix");fs.mkdirSync(out,{recursive:true});
 const request=async(token,body)=>{const r=await fetch(base+(body?"/api/action":"/api/state"),{method:body?"POST":"GET",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body?{body:JSON.stringify(body)}:{})});const j=await r.json();assert(r.ok,j.error);return j;};
 const advance=async()=>{const v=await request();now=v.deadline;await request();};
 const send=async(token,action,payload)=>{const v=await request(token);return request(token,{action:"submit",phaseId:v.phaseId,value:{action,payload}});};
 try{
 const code=(await request()).code,tokens=[];for(let i=0;i<10;i++)tokens.push((await request(null,{action:"join",code,name:"ЛисийПисарь"+(i+1)})).token);
 await request(tokens[0],{action:"start",gameId:"word-remix"});for(let i=0;i<10;i++){let v=await request(tokens[i]);await send(tokens[i],"avatar",{avatar:v.wordRemix.me.avatarOptions.find(a=>a.available).avatar});}
 await send(tokens[0],"start",{});await send(tokens[0],"next",{});
 const text="Непредсказуемый волшебник великолепнейший самовар необыкновенный электрифицированный самосовершенствование";
 for(const token of tokens)for(let i=0;i<2;i++)await send(token,"warmup",{index:i,text});await advance();await send(tokens[0],"next",{});
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/tmp/chromium",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 const errors=[];
 async function page(w,h,route,token=null){const p=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1});p.on("pageerror",e=>errors.push(String(e)));if(token)await p.addInitScript(t=>localStorage.setItem("rubox-token",t),token);await p.goto(base+route);return p;}
 const tv=await page(1280,720,"/"),wide=await page(1440,900,"/"),phone=await page(320,640,"/play",tokens[0]);
 const capture=async(p,name)=>{await p.bringToFront();await p.waitForTimeout(1200);await p.screenshot({path:path.join(out,name+".png"),timeout:15000});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+" horizontal overflow")};
 await phone.locator(".word-bank").waitFor();await capture(phone,"13-long-bank-320");
 await tv.locator("#bayun-canvas[data-rig-ready=true]").waitFor({timeout:10000});
 await tv.locator("#bayun-canvas").evaluate(c=>c.dataset.persist="rig");
 const pose1=await tv.locator("#bayun-canvas").evaluate(c=>c.toDataURL());await tv.waitForTimeout(300);const pose2=await tv.locator("#bayun-canvas").evaluate(c=>c.toDataURL());
 assert.notEqual(pose1,pose2,"real rig frames must change");assert(await tv.locator("#bayun-canvas").evaluate(c=>{const x=c.getContext("2d").getImageData(0,0,c.width,c.height).data;return x.some((v,i)=>i%4===3&&v>240);}),"rig is non-transparent");
 await capture(tv,"18-cast-10-720");await capture(wide,"27-cast-10-16x10");
 for(const p of [tv,wide]){const rows=await p.locator('.witch-cast .witch-player figcaption').evaluateAll(nodes=>nodes.map(el=>{const b=el.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom}}));assert.equal(rows.length,10);const pages=await p.locator(".c-work-board").evaluateAll(els=>els.map(e=>({w:e.clientWidth,h:e.clientHeight,sw:e.scrollWidth,sh:e.scrollHeight})));assert.equal(pages.length,1);assert(pages.every(e=>e.sw<=e.w+1&&e.sh<=e.h+1),JSON.stringify(pages));const nicknames=await p.locator(".witch-cast .actor-name").evaluateAll(nodes=>nodes.map(el=>({name:el.textContent,scroll:el.scrollWidth,client:el.clientWidth})));assert(nicknames.every(n=>n.scroll<=n.client+1),JSON.stringify(nicknames));for(const r of rows)assert(r.x>=8&&r.right<=p.viewportSize().width-8&&r.bottom<=p.viewportSize().height-8,JSON.stringify(r));for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){const a=rows[i],b=rows[j],x=Math.min(a.right,b.right)-Math.max(a.x,b.x),y=Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y);assert(!(x>3&&y>3),JSON.stringify({a,b,x,y}));}}
 for(const token of tokens){
 const v=await request(token);
 for(const task of v.wordRemix.me.tasks){
 const sorted=[...task.tokens].sort((a,b)=>b.text.length-a.text.length);let ids=[],words=[],size=0;for(const item of sorted){if(ids.length>=16||size+item.text.length+(ids.length?1:0)>178)continue;ids.push(item.id);words.push(item.text);size+=item.text.length+(ids.length>1?1:0);}
 assert(size>=140&&size<=178);await send(token,"compose",{slot:task.slot,items:[...ids,"p:!"],seq:0});
 }
 }
 await advance();await send(tokens[0],"next",{});await advance();await tv.locator(".duel-world").waitFor();await capture(tv,"14-long-vote-720");await capture(wide,"15-long-vote-16x10");
 const v=await request();assert.equal(v.wordRemix.ballot.length,2);assert(v.wordRemix.ballot.every(a=>a.text.length>=140&&!Object.hasOwn(a,"author")));
 assert.equal(await tv.locator(".anonymous .concealed-figure").count(),2);assert.equal(await tv.locator(".duel-actor .actor-name").count(),0);
 await tv.locator(".duel-words .story-scroll").first().evaluate(el=>el.dataset.keep="sentinel");
 const layout=async p=>await p.locator(".duel-words .story-scroll").evaluateAll(cards=>cards.map(c=>{const box=c.getBoundingClientRect(),style=getComputedStyle(c),top=box.top+parseFloat(style.borderTopWidth)-5,bottom=box.bottom-parseFloat(style.borderBottomWidth)+5,txt=c.querySelector("p").getBoundingClientRect(),score=c.querySelector(".stamp-score")?.getBoundingClientRect();return {textSize:c.querySelector("p").textContent.length,ok:txt.top>=top&&txt.bottom<=bottom&&(!score||score.bottom<=bottom),scrollH:box.height,txtH:txt.height,safe:bottom-top};}));
 for(const p of [tv,wide]){const rows=await layout(p);assert(rows.every(r=>r.ok),JSON.stringify(rows));}
 for(const token of tokens){const p=await request(token);if(p.wordRemix.me.canVote)await send(token,"vote",{key:v.wordRemix.ballot[0].key});}
 await tv.waitForTimeout(700);assert.equal(await tv.locator("[data-keep=sentinel]").count(),1,"poll should preserve scroll");
 await advance();await tv.locator(".duel-actor.witch-player").first().waitFor();await capture(tv,"16-long-reveal-720");await capture(wide,"17-long-reveal-16x10");
 assert.equal(await tv.locator("[data-keep=sentinel]").count(),1,"reveal should preserve scroll");assert.equal(await tv.locator("#bayun-canvas[data-persist=rig]").count(),1,"rig persists across phases");assert.equal(await tv.locator(".anonymous").count(),0);assert.equal(await tv.locator(".duel-actor.witch-player").count(),2);for(const p of [tv,wide]){const rows=await p.locator(".duel-actor .actor-name").evaluateAll(nodes=>nodes.map(el=>({text:el.textContent,scroll:el.scrollWidth,client:el.clientWidth,whiteSpace:getComputedStyle(el).whiteSpace,top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom})));assert(rows.every(r=>r.whiteSpace==="nowrap"&&r.scroll<=r.client+1&&r.bottom<=p.viewportSize().height-8),JSON.stringify(rows));}
 for(const p of [tv,wide]){const rows=await layout(p);assert(rows.every(r=>r.ok),JSON.stringify(rows));}
 assert.equal(errors.length,0,errors.join("\n"));console.log("PASS: 10 реальных сессий через /api/action, 20 ответов 140–178 символов, 320px телефон, 720p/16:10, masked до reveal, морф сохраняет DOM свитка при poll и reveal, без JS ошибок, горизонтальных переполнений и обрезки текста/очков.");
 }finally{if(browser)await browser.close();await new Promise(r=>service.server.close(r));Date.now=realNow;fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
