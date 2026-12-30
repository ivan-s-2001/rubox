import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { startServer } from "./runtime.mjs";
import { dispatch, lobby, view } from "./session.mjs";

// Real HTTP clients with independent cookie jars: same API as TV and phones.
const bundled = process.env.RUBOX_RUNTIME_BUNDLE ? createRequire(import.meta.url)(fileURLToPath(new URL("../desktop/server.cjs", import.meta.url))).startServer : null;
const entry = bundled || startServer;
const root = fileURLToPath(new URL(bundled ? "../desktop/web/" : "./public/", import.meta.url));
function client(base, screen = "mobile") {
  let cookie = "";
  async function send(action, origin = base, expected = 200) {
    const headers = { "X-Screen": screen };
    if (cookie) headers.Cookie = cookie;
    if (action) { headers.Origin = origin; headers["Content-Type"] = "application/json"; }
    const response = await fetch(base + "/api", { method: action ? "POST" : "GET", headers, body: action ? JSON.stringify(action) : undefined });
    const next = response.headers.get("set-cookie");
    if (next) cookie = next.split(";")[0];
    assert.equal(response.status, expected, await response.clone().text());
    return response.json();
  }
  return { send, get cookie() { return cookie; } };
}
async function run(n, t) {
  const external = process.env.RUBOX_LIVE_BASE;
  const server = external ? null : await entry({ port: 0, root });
  if (server) t.after(() => server.close());
  const base = external ?? `http://127.0.0.1:${server.port}`;
  const tv = client(base, "tv");
  let state = await tv.send();
  assert.equal(state.tv, true);
  assert(!state.me);
  assert.equal(state.phase, "lobby");
  assert.equal(state.roster.length, 0, "Нужна новая партия");const builtInVoice=state.narrator?.enabled===true&&(state.narration?.source==="built-in"||state.narration?.configuredSource==="hybrid");
  const html = await fetch(base + "/tv").then(r => r.text());
  assert.match(html, /approved-prototype\.js/);assert.doesNotMatch(html,/card-art\.js/);
  for (const path of ["/api", "/art.js", "/approved-layout.css", "/approved-prototype.js", "/approved-head.woff", "/qr0"]) {
    const res = await fetch(base + path, {headers: {"X-Screen":"tv"}});
    assert.equal(res.status, 200, path);
    if (path === "/qr0") assert.match(await res.text(), /<svg/);
  }
  const real = state.urls.find(u => !new URL(u).hostname.startsWith("127."));
  if (process.env.RUBOX_REAL_LAN) assert.ok(real, "Нет реального не-loopback адреса");
  const phoneBase = real ?? base;
  const phones = Array.from({length:n}, () => client(phoneBase));
  const byId = new Map();
  const get = c => c.send();
  const update = async () => state = await tv.send();
  const cmd = async (c, type, extra = {}) => {
    const data = await c.send({type, phaseId:state.phaseId, ...(["advance","rule-next"].includes(type)?{skipNarration:true}:{}), ...extra});
    await update();
    return data;
  };
  for (let i=0;i<n;i++) {
    const data = await cmd(phones[i], "join", { value: `Игрок ${i+1}`, avatar:i+1 });
    assert.ok(data.mine); byId.set(data.mine,phones[i]);
    assert.equal(data.tv,false);
  }
  const leader = phones[0];
  assert.equal(state.leader,[...byId.keys()][0]);
  assert.equal(state.roster.length,n);
  assert(state.roster.every(p=>p.online === true));
  assert.equal(new Set(phones.map(p=>p.cookie)).size,n);
  assert.equal((await tv.send({type:"start",phaseId:state.phaseId},base,400)).error,"Только просмотр");
  assert.match((await phones[1].send({type:"settings",phaseId:state.phaseId,value:{risk:false}},phoneBase,400)).error,/недоступна/);
  assert.match((await leader.send({type:"settings",phaseId:state.phaseId,value:{risk:false}},"https://example.invalid",400)).error,/Нет доступа/);
  await cmd(leader,"settings",{value:{storyMode:false}});
  for (const p of phones) await cmd(p,"ready",{value:true});
  const knownSeed="attacker-known-seed";
  const roster=state.roster.map(p=>({id:p.id,name:p.name,ready:true}));
  await cmd(leader,"start",{scenarioId:"05",seed:knownSeed});
  assert.equal(state.phase,"rules"); assert.equal(state.rulesGuide.page,1);assert.equal(state.scenario,null);assert.equal(state.deadline,null);
  assert.equal((await get(phones[1])).me.cards.length,0);
  assert.ok((await phones[1].send({type:"rule-next",phaseId:state.phaseId},phoneBase,400)).error);
  await cmd(leader,"rule-next");assert.equal(state.rulesGuide.page,2);
  if(n===5){await cmd(leader,"rule-next");await cmd(leader,"rule-next");await cmd(leader,"rule-next");}
  else await cmd(leader,"rule-skip");
  assert.equal(state.phase,"intro"); assert.equal(state.introBeat,"catastrophe");
  assert(!state.scenario.shelter);
  assert.equal((await get(phones[1])).me.cards.length,0);
  await cmd(leader,"advance"); await cmd(leader,"advance");
  assert.equal(state.introBeat,"briefing");
  const actual = await Promise.all(phones.map(async p => (await get(p)).me.cards.map(c=>c.id)));
  const simulated=dispatch({...lobby("prediction"),config:{...lobby("prediction").config,storyMode:false},roster}, {role:"host",id:"tv"},{type:"start",phaseId:"prediction:lobby:0",seed:knownSeed,scenarioId:"05"});
  const predicted=simulated.game.players.map(p=>p.cards.map(c=>c.id));
  assert.notDeepEqual(actual,predicted,"Клиентский seed не должен предсказывать закрытые карты");
  assert(actual.every(c=>c.length===10));
  assert(state.players.every(p=>p.revealed.length===0));
  let reveals=0, announcements=0, speeches=0, ballots=0, rounds=0, outside=0, votes=0;
  for (let step=0;step<450 && state.phase!=="final";step++) {
    switch(state.phase) {
      case "round": rounds++; assert.equal(state.deadline,null); await cmd(leader,"advance"); break;
      case "intro": await cmd(leader,"advance"); break;
      case "reveal": {
        assert.equal(state.deadline,null);
        const p=byId.get(state.activeId), me=(await get(p)).me;
        if(state.speakerStage==="choosing"||state.speakerStage==="choose") {
          const c=me.cards.find(c=>!c.revealed&&(state.round!==1||c.categoryId==="profession"));
          await cmd(p,"reveal",{cardId:c.id}); reveals++;
        } else if(state.speakerStage==="announcing") { assert(me.canBeginSpeech);announcements++;await cmd(p,"begin-speech"); } else { await cmd(p,"done"); speeches++; }
        break;
      }
      case "discussion": {
        assert.equal(state.deadline,null);
        for (const p of phones) if ((await get(p)).me.canReady) await cmd(p,"ready",{value:true});
        if(state.phase==="discussion") await cmd(leader,"advance");
        break;
      }
      case "vote": case "runoff": {
        assert.ok(state.deadline); ballots++;
        for (const [id,p] of byId) {
          if (!["vote","runoff"].includes(state.phase)) break;
          if ((await get(p)).me.canVote) {
            await cmd(p,"vote",{targetId:state.candidates.find(x=>x!==id)}); votes++;
            if (["vote","runoff"].includes(state.phase)) {
              assert(!state.votes);
              assert(state.players.every(x=>x.ready===false));
              assert.equal(state.players.find(x=>x.id===id).ballotState,"submitted");
              assert(state.players.every(x=>!Object.hasOwn(x,"voteTargetId")));
            }
          }
        }
        if (["vote","runoff"].includes(state.phase)) await cmd(leader,"advance",{confirm:true});
        break;
      }
      case "defense": await cmd(leader,"advance"); break;
      case "elimination": outside++; assert.equal(state.deadline,null); await cmd(leader,"advance"); break;
      case "threat":
        for (const p of phones) if ((await get(p)).me.canAdvise) await cmd(p,"advice",{value:"Поделим воду и обязанности."});
        break;
      default: assert.fail("Неизвестный этап "+state.phase);
    }
  }
  assert.equal(state.phase,"final");
  assert.equal(rounds,5);if(builtInVoice)assert.equal(announcements,reveals,"Каждая штатная карта получает голосовой этап в установленной игре");
  assert.equal(state.survivors.length,Math.floor(n/2));
  assert.equal(outside,Math.ceil(n/2));
  assert.equal(state.results.length,outside);
  assert.deepEqual(state.advice,{});
  assert.equal(state.planCards,undefined);
  assert.equal(state.plans.total,n);
  const ids=[...byId.keys()];
  for(const p of phones)assert.equal(Object.keys((await get(p)).advice).length,n);
  for(let i=0;i<n;i++){
    const chosen=ids[i?0:1];
    const phone=await cmd(phones[i],"support-plan",{targetId:chosen});
    assert.equal(phone.me.supportedPlan,chosen);
    assert.equal(state.plans.submitted,i+1);
    assert.equal(state.endorsements,undefined);
    if(i<n-1)assert.deepEqual(state.plans.counts,{});
  }
  assert.deepEqual(state.plans.leaders,[ids[0]]);
  assert.equal(state.plans.counts[ids[0]],n-1);
  assert.equal(state.goalResults.length,Math.ceil(n/3));
  assert.equal(state.deadline,null);
  for(const p of phones) assert.equal((await get(p)).goalResults.length,state.goalResults.length);
  await cmd(leader,"lobby");
  assert.equal(state.phase,"lobby"); assert(state.roster.every(p=>!p.ready));
  console.log(`HTTP: ${n} телефонов, ${rounds} раундов, ${reveals} раскрытий, ${announcements} объявлений, ${speeches} выступлений, ${ballots} голосований, ${votes} бюллетеней, ${outside} изгнаний; ${phoneBase===base?"loopback":"не-loopback"}`);
}
for(const n of process.env.RUBOX_LIVE_BASE ? [16] : [5,16]) test(`HTTP партия ${n}`, {timeout: 120000}, t=>run(n,t));
if(!process.env.RUBOX_LIVE_BASE) test("Отсоединение и возврат телефона с прежней сессией", {timeout: 20000}, async t=>{
 const server=await entry({port:0,root}); t.after(()=>server.close());
 const base=`http://127.0.0.1:${server.port}`,tv=client(base,"tv"),p=client(base);
 let v=await tv.send(); const joined=await p.send({type:"join",phaseId:v.phaseId,value:"Телефон",avatar:1});
 assert.equal(joined.roster[0].online,true);
 const deadline=Date.now()+14000;
 do { await new Promise(r=>setTimeout(r,500)); v=await tv.send(); } while(v.roster[0].online && Date.now()<deadline);
 assert.equal(v.roster[0].online,false);
 const resumed=await p.send(); assert.equal(resumed.mine,joined.mine); assert.equal(resumed.roster[0].online,true);
});
