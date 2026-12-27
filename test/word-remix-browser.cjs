"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),{createServer}=require("../src/server.cjs"),fs=require("node:fs"),path=require("node:path"),os=require("node:os");
(async()=>{
 const realNow=Date.now;let now=1000;Date.now=()=>now;
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"rubox-wr-")),service=createServer({file:path.join(tmp,"session.json"),port:0}),addr=await service.start(),base="http://127.0.0.1:"+addr.port;
 let browser;const out=path.join(__dirname,"../screens-word-remix");fs.mkdirSync(out,{recursive:true});
 try{
 const fallback=process.env.CHROMIUM_PATH||"/tmp/chromium";
 browser=await chromium.launch({executablePath:fallback,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 const errors=[];
 async function page(w,h,route){const p=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1});p.on("pageerror",e=>errors.push(String(e)));await p.goto(base+route);return p;}
 const tv=await page(1280,720,"/"),tv2=await page(1440,900,"/"),tv3=await page(1920,1080,"/"),phone=await page(320,640,"/play"),phone2=await page(390,844,"/play");
 const wait=async(p,text)=>p.getByText(text,{exact:false}).first().waitFor({timeout:10000});
 const get=async()=>await (await fetch(base+"/api/state")).json();
 const advance=async()=>{const v=await get();now=v.deadline;await get();await tv.waitForTimeout(650);};
 const capture=async(p,name)=>{await p.bringToFront();await p.waitForTimeout(1400);await p.screenshot({path:path.join(out,name+".png"),timeout:15000});const d=await p.evaluate(()=>({w:innerWidth,sw:document.documentElement.scrollWidth,h:innerHeight,sh:document.documentElement.scrollHeight}));assert(d.sw<=d.w+1,name+" horizontal");return d;};
 for(const [p,name] of [[phone,"ЛисийПисарь"],[phone2,"Наташа"]]){await p.locator('input[name=name]').fill(name);await p.getByRole("button",{name:"Войти в игру"}).click();await wait(p,"Комната");}
 for(let i=0;i<3;i++){await phone.getByRole("button",{name:"Добавить бота"}).click();await phone.waitForTimeout(400)}
 await phone.getByRole("button",{name:"Жалобная книга",exact:true}).click();
 await wait(phone,"Твой помощник");await phone.getByRole("button",{name:"Лис",exact:true}).click();await phone.waitForTimeout(500);await phone2.getByRole("button",{name:"Колдунья",exact:true}).click();await phone2.waitForTimeout(500);
 await capture(phone,"01-avatars-320");await capture(tv2,"02-initiation-16x10");await phone.getByRole("button",{name:"Начать",exact:true}).click();
 await wait(phone,"Пропустить объяснение");await phone.getByRole("button",{name:"Пропустить объяснение"}).click();await wait(phone,"Книга регистрации");await capture(tv,"33-warmup-720");await capture(tv2,"34-warmup-16x10");assert.equal(await tv.locator('.c-player-status').count(),5);assert(await tv.locator('.c-writing-mark .c-quill').first().evaluate(e=>getComputedStyle(e).animationName==='c-quill-three'));assert(await tv.locator('.c-staff-person').filter({hasText:'ЛисийПисарь'}).locator('.c-player-status').textContent()==='Пишет');for(const p of [tv,tv2]){const pages=await p.locator('.c-work-board').evaluateAll(els=>els.map(e=>({w:e.clientWidth,h:e.clientHeight,sw:e.scrollWidth,sh:e.scrollHeight})));assert.equal(pages.length,1);assert(pages.every(e=>e.sw<=e.w+1&&e.sh<=e.h+1),JSON.stringify(pages));}
 for(const [p,text] of [[phone,"Домовой ночью варил гороховый суп в огромном горшке"],[phone2,"Леший спрятал пироги в сапоги и уснул под дубом"]]){for(const i of [0,1]){await p.locator(`textarea[data-warm="${i}"]`).fill(text);await p.locator(`button[data-action="warmup"][data-index="${i}"]`).click();await p.waitForTimeout(600);}if(p===phone){await tv.waitForFunction(()=>[...document.querySelectorAll('.c-staff-person')].some(e=>e.querySelector('.actor-name')?.textContent==='ЛисийПисарь'&&e.querySelector('.c-player-status')?.textContent==='Готов'&&e.classList.contains('charged')));assert.equal(await tv.locator('.c-staff-person').filter({hasText:'Наташа'}).locator('.c-player-status').textContent(),'Пишет');await capture(tv,'35-writing-ready-720');}}
 now+=4000;await get();await capture(tv3,"03-warmup-1080");await advance();await wait(phone,"Пропустить объяснение");await tv.locator(".compose-demo").waitFor();await capture(tv,"29-compose-tutorial-720");await capture(tv2,"30-compose-tutorial-16x10");await phone.getByRole("button",{name:"Пропустить объяснение"}).click();await wait(phone,"Ответ 1");
 for(const p of [phone,phone2]){await p.getByRole("button",{name:"А–Я",exact:true}).click();await p.getByRole("button",{name:"3 слова",exact:true}).click();for(const name of ["пусть","и","в"]){const b=p.locator(".word-bank").getByRole("button",{name,exact:true});if(await b.count())await b.first().click();}
 for(let j=0;j<2;j++)await p.locator(".word-bank .chip").first().click();await p.locator(".phrase .chip").first().click();await p.getByRole("button",{name:"→",exact:true}).click();await p.locator(".punct").getByRole("button",{name:"!",exact:true}).click();}
 await capture(phone,"04-compose-320");await capture(phone2,"05-compose-390");await capture(tv,"06-compose-720");await capture(tv2,"28-compose-5-16x10");
 for(const p of [phone,phone2]){await p.getByRole("button",{name:"Отправить ответ"}).click();await p.waitForTimeout(650);for(let j=0;j<4;j++)await p.locator(".word-bank .chip").first().click();await p.getByRole("button",{name:"Отправить ответ"}).click();await p.waitForTimeout(650);}
 now+=4000;await get();await advance();await wait(phone,"Пропустить объяснение");await phone.getByRole("button",{name:"Пропустить объяснение"}).click();await phone.waitForTimeout(500);await advance();await wait(tv,"Дуэль");
 const publicV=await get();assert.equal(publicV.phase,"vote");assert.equal(publicV.wordRemix.ballot.length,2);assert(publicV.wordRemix.ballot.every(a=>Object.keys(a).sort().join(",")==="key,text"));
 await capture(tv,"07-duel-720");await capture(tv2,"08-duel-16x10");await capture(tv3,"09-duel-1080");
 for(const p of [phone,phone2])if(await p.locator(".vote-answer").count()){await p.locator(".vote-answer").first().click();await wait(p,"Голос принят");}
 now+=3000;await get();await advance();await tv.locator(".duel-actor.witch-player").first().waitFor({timeout:8000});await capture(tv,"10-reveal-720");await capture(tv2,"11-reveal-16x10");
 assert.equal(await tv.locator(".duel-actor img").count(),2);assert.equal(await phone2.getByRole("button",{name:"Далее",exact:true}).count(),0);
 now=(await get()).wordRemix.revealAdvanceAt;await get();await phone.waitForTimeout(500);await phone.getByRole("button",{name:"Далее",exact:true}).click();await phone.waitForTimeout(500);assert.equal((await get()).wordRemix.duel,2);
 now=1e9;await get();await tv.waitForTimeout(800);await wait(tv,"ЛУЧШИЙ РЕШАЛА");await tv2.waitForTimeout(1000);await capture(tv2,"12-final-16x10");
 assert.equal(errors.length,0,errors.join("\n"));console.log("PASS: реальный основной / + /play RuBox, 5 участников, 2 телефона, 3 ТВ, host/avatar/compose/vote/reveal/next/complete, 320/390, 720p/16:10/1080p, без JS ошибок, горизонтальных переполнений");
 }finally{if(browser)await browser.close();await new Promise(r=>service.server.close(r));Date.now=realNow;fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
