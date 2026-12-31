import test from "node:test";
import assert from "node:assert/strict";
import { table, step, run } from "./demo.mjs";
import { plan } from "./rules.ts";
import { dispatch, lobby, view } from "./session.mjs";
import { scenario } from "./scenario.mjs";
function until(t, phase, round = 1) {
  for (let i = 0; i < 320; i++) {
    if (t.g.phase === phase && t.g.round >= round) return;
    step(t);
  }
  throw Error(phase);
}
const plans = [
  "00011",
  "00111",
  "00111",
  "01111",
  "01111",
  "01112",
  "01112",
  "01122",
  "01122",
  "01222",
  "01222",
  "02222",
  "02222",
];
for (let n = 4; n <= 16; n++)
  test("Полная партия, игроков " + n, () => {
    assert.equal(plan(n).join(""), plans[n - 4]);
    for (const campVotes of [true, false]) {
      const t = table(n, { campVotes }, n),
        speakers = new Set();
      let count = 0;
      const v = run(t, (g) => {
        if (g.phase === "round") {
          count++;
          assert.equal(t.show().discoveries.length, count);
          assert.equal(g.order.length, g.players.filter((x) => x.alive).length);
        }
        if (g.phase === "reveal" && g.speakerStage === "speaking") {
          const k = g.round + "-" + g.activeId;
          assert.ok(!speakers.has(k));
          speakers.add(k);
          if (g.round === 1)
            assert.equal(g.lastRevealed.card.categoryId, "profession");
        }
        if (g.phase === "vote") {
          assert.equal(t.show().eligible, campVotes ? n : n - g.results.length);
          assert(!g.results.some((r) => g.candidates.includes(r.eliminatedId)));
        }
      });
      assert.equal(count, 5);
      assert.equal(v.survivors.length, Math.floor(n / 2));
      assert.equal(v.results.length, Math.ceil(n / 2));
      assert.equal(v.results[0].eliminatedId, "p1");
      assert.equal(
        new Set(v.results.map((x) => x.eliminatedId)).size,
        v.results.length,
      );
      assert.equal(
        v.players.every((x) => x.revealed.length === 10),
        true,
      );
      assert.equal(Object.keys(v.advice).length, n);
      assert.equal(v.highlights.length, n);
      assert.ok(v.goalResults.every((x) => typeof x.achieved === "boolean"));
      t.send(null, "lobby");
      assert.equal(t.s.game, null);
      assert.ok(t.s.roster.every((x) => !x.ready));
    }
  });
test("Лобби, настройки и границы", () => {
  for (const n of [3, 17]) assert.throws(() => table(n));
  let s = lobby();
  assert.throws(() =>
    dispatch(
      s,
      { role: "player", id: "a" },
      { type: "start", phaseId: view(s).phaseId },
    ),
  );
  assert.throws(() => table(5, {}, 123, "99"));
  assert.throws(() => table(5, { bad: true }));
  assert.throws(() => plan(17));
});
test("Сценарии, запасы, 5 × 13 комбинаций", () => {
  for (const id of ["05","13","23","26","28"])
    for (let n = 4; n <= 16; n++) {
      const seed=n*Number(id), v = scenario(n, seed, id);
      assert.deepEqual(v, scenario(n, seed, id));
      assert.equal(v.scenario.id, id);
      assert.equal(v.stages.length, 5);
      assert(!JSON.stringify(v).includes("undefined"));
    }
});
test("Приватность, порядок и реакции", () => {
  const t = table(5);
  assert.equal(t.show("p1").me.cards.length, 0);
  assert(!t.show().scenario.shelter);
  until(t, "reveal");
  const id = t.g.activeId,
    other = "p2";
  assert.throws(() => t.send(other, "reveal", { categoryId: "profession" }));
  assert.throws(() => t.send(id, "reveal", { categoryId: "health" }));
  const stale = t.g.phaseId;
  step(t);
  assert.throws(() => t.send(id, "done", { phaseId: stale }));
  assert.throws(() => t.send(id, "react", { value: "👏" }));
  t.send(other, "react", { value: "👏" });
  assert.throws(() => t.send(other, "react", { value: "👏" }));
  assert.equal(t.show().roundCards.length, 1);
  assert(!("me" in t.show()));
  assert(!t.show(other).players[0].cards);
  assert(!t.show().stages);
  until(t, "discussion");
  t.send(id, "impression", { targetId: other });
  assert.equal(t.show(id).me.firstPick, other);
  assert.equal(t.show(other).me.firstPick, undefined);
  assert.deepEqual(t.show().highlights, []);
  const f = run(t);
  assert.equal(f.highlights[0].applause, 1);
  assert.equal(f.highlights[1].firstPicks, 1);
});
test("Без таймера, снятие готовности и порог 75%", () => {
  const t = table(5);
  until(t, "discussion", 3);
  for (let i = 1; i <= 4; i++) t.send("p" + i, "ready", { value: true });
  assert.equal(t.g.deadline, null);
  t.send("p1", "ready", { value: false });
  assert.throws(() => t.send(null, "advance"));
  t.send("p1", "ready", { value: true });
  t.send(null, "advance");
  t.send("p1", "vote", { targetId: "p2" });
  assert.equal(t.show().submitted, 1);
  assert(!t.show().votes);
  assert.equal(t.show().players.find(p=>p.id==="p1").ballotState,"submitted");
  assert.equal(t.show().players.find(p=>p.id==="p2").ballotState,"pending");
  assert(t.show().players.every(p=>p.ready===false && !Object.hasOwn(p,"voteTargetId")));
  assert.equal(t.show("p2").me.voteTargetId, undefined);
  assert.equal(t.show("p2").players.find(p=>p.id==="p1").ballotState,"submitted");
  assert.throws(() => t.send("p1", "vote", { targetId: "p3" }));
  assert.throws(() => t.send("p3", "vote", { targetId: "p3" }));
});
test("Повтор готовности и повтор настроек не сбрасывают состояние", () => {
  let s = lobby("idempotent-ready");
  const player={role:"player",id:"p1"}, host={role:"host",id:"tv"};
  const act=(actor,type,extra={})=>dispatch(s,actor,{phaseId:view(s).phaseId,type,...extra},1000);
  s=act(player,"join",{value:"Участник"});
  s=act(player,"ready",{value:true});
  assert.equal(act(player,"ready",{value:true}),s);
  assert.equal(act(host,"settings",{value:{audience:s.config.audience}}),s);
  const changed=act(host,"settings",{value:{rulesGuide:!s.config.rulesGuide}});
  assert.equal(changed.roster[0].ready,false);
  assert.notEqual(view(changed).phaseId,view(s).phaseId);
  const t=table(5);
  until(t,"discussion",3);
  const initial=t.g;assert.equal(t.send("p1","ready",{value:false}),initial);
  for(let i=1;i<=5;i++)t.send("p"+i,"ready",{value:true});
  const all=t.g, deadline=all.deadline;
  assert.ok(deadline);
  assert.equal(t.send("p1","ready",{value:true}),all);
  assert.equal(t.g.deadline,deadline);
  t.send("p1","ready",{value:false});
  assert.equal(t.g.deadline,null);
  assert.equal(t.g.readyIds.length,4);
  const waiting=t.g;
  assert.equal(t.send("p1","ready",{value:false}),waiting);
  t.send("p1","ready",{value:true});
  assert.ok(t.g.deadline>deadline);
});
test("Ничья, защита, переголосование и жребий", () => {
  const t = table(4);
  until(t, "vote", 4);
  function equal() {
    for (const [i, j] of [
      [1, 2],
      [2, 1],
      [3, 1],
      [4, 2],
    ])
      t.send("p" + i, "vote", { targetId: "p" + j });
  }
  equal();
  assert.equal(t.g.phase, "defense");
  assert(t.show().players.every(p=>!Object.hasOwn(p,"ballotState")));
  assert.deepEqual(t.g.candidates, ["p1", "p2"]);
  step(t);
  assert.equal(t.g.phase,"runoff");
  assert(t.show().players.every(p=>p.ballotState==="pending"));
  assert.throws(() => t.send("p1", "vote", { targetId: "p3" }));
  equal();
  assert.equal(t.g.result.method, "draw");
  assert.ok(["p1", "p2"].includes(t.g.result.eliminatedId));
});
test("Статус бюллетеня не раскрывает выбор и не выдаёт выбывшего за голосующего",()=>{
  for(const campVotes of [false,true]){
    const t=table(5,{campVotes},42);
    until(t,"elimination",3);
    const outsider=t.g.players.find(p=>!p.alive).id;
    until(t,"vote",4);
    assert.equal(t.show().players.find(p=>p.id===outsider).ballotState,campVotes?"pending":"ineligible");
    const voter=t.g.players.find(p=>p.alive&&t.show(p.id).me.canVote).id;
    const target=t.show().candidates.find(id=>id!==voter);
    t.send(voter,"vote",{targetId:target});
    const pub=t.show(),other=t.g.players.find(p=>p.id!==voter).id;
    assert.equal(pub.players.find(p=>p.id===voter).ballotState,"submitted");
    assert.equal(pub.submitted,1);
    assert(!Object.hasOwn(pub,"votes"));
    assert(!Object.hasOwn(pub.players.find(p=>p.id===voter),"voteTargetId"));
    assert.equal(t.show(other).me.voteTargetId,undefined);
  }
});
test("Пауза, пустое голосование и истечение времени", () => {
  const t = table(5);
  until(t, "vote", 3);
  t.send(null, "pause");
  assert.throws(() => t.send("p1", "vote", { targetId: "p2" }));
  t.send(null, "resume", {}, 50000);
  t.send(null, "tick", {}, 31000);
  assert.equal(t.g.phase, "vote");
  assert.equal(t.g.results.length, 0);
  t.send("p1", "vote", { targetId: "p2" });
  t.send(null, "tick", {}, 31000);
  assert.equal(t.g.result.abstained, 4);
  assert(!t.g.players[1].alive);
});
test("Шесть способностей, повторное применение, приватный просмотр и вес голоса", () => {
  for (const kind of [
    "revealOwn",
    "revealOther",
    "rerollOwn",
    "peekOther",
    "swapHidden",
    "doubleVote",
  ]) {
    let t;
    for(let seed=0;seed<128;seed++){
      const candidate=table(6,{specialMode:"abilities"},seed);
      if(candidate.g.players.some(x=>x.abilities.some(a=>a.kind===kind))){t=candidate;break;}
    }
    assert.ok(t,"Card must be dealt in deterministic seed search");
    until(t, "discussion", 3);
    const p = t.g.players.find(x=>x.abilities.some(a=>a.kind===kind)),
      id = p.id,
      opt = {...t.show(id).me.abilities.find(a=>a.kind===kind).options[0],abilityId:kind};
    assert.ok(opt);
    t.send("p1", "ready", { value: true });
    const before = structuredClone(t.g.players);
    assert.throws(() => t.send(id, "ability", opt));
    t.send(id, "ability", { ...opt, confirm: true });
    assert.throws(() => t.send(id, "ability", { ...opt, confirm: true }));
    assert.equal(t.show(id).me.abilities.find(a=>a.kind===kind).used, true);
    if (kind === "peekOther") {
      assert(t.show(id).me.abilities.find(a=>a.kind===kind).inspected);
      assert(!JSON.stringify(t.show()).includes("inspected"));
      assert.equal(t.g.readyIds.length, 1);
    } else assert.equal(t.g.readyIds.length, 0);
    const card = (a, x) =>
      a
        .find((y) => y.id === x)
        .cards.find((y) => y.categoryId === opt.categoryId);
    if (kind.startsWith("reveal"))
      assert(card(t.g.players, opt.targetId).revealed);
    if (kind === "swapHidden")
      assert.equal(card(before, id).id, card(t.g.players, opt.targetId).id);
    if (kind === "rerollOwn")
      assert.notEqual(card(before, id).id, card(t.g.players, id).id);
    if (kind === "doubleVote") {
      step(t);
      step(t);
      assert.equal(
        Object.values(t.g.result.counts).reduce((a, b) => a + b),
        7,
      );
      assert.equal(t.g.weightBonus, null);
    }
  }
});
import { fromOpenBunker } from "./openbunker.mjs";
test("Импорт GameRoom OpenBunker и полный цикл без повторной раздачи", () => {
  const ids = ["a", "b", "c", "d", "e"];
  const players = Object.fromEntries(
    ids.map((id) => [
      id,
      {
        id,
        name: "Участник " + id,
        isExiled: false,
        traits: Object.fromEntries(
          ["profession", "biology", "hobby", "phobia", "baggage", "fact"].map(
            (k) => [k, { name: k + " " + id, isRevealed: false }],
          ),
        ),
      },
    ]),
  );
  const room = {
    roomId: "a123",
    status: "PLAYING",
    round: 1,
    currentTurnIndex: 0,
    cardsRevealedThisTurn: 0,
    turnOrder: [...ids].reverse(),
    players,
    catastrophe: { title: "Тест", description: "Сценарий", duration: "1 год" },
    bunker: {
      capacity: 3,
      food: 4,
      water: 10,
      medicine: 20,
      power: 40,
      rooms: [{ name: "Первая" }, { name: "Вторая" }],
    },
  };
  let s = fromOpenBunker(room);
  const t = {
    get g() {
      return s.game;
    },
    show: (id) => view(s, id),
    send(id, type, a = {}) {
      s = dispatch(
        s,
        { role: id ? "player" : "host", id: id ?? "tv" },
        { type, ...a, phaseId: s.game.phaseId },
        Date.now(),
      );
    },
  };
  until(t, "reveal");
  assert.equal(t.g.activeId, "e");
  assert.equal(t.show("b").me.cards[3].text, "phobia b");
  assert.equal(t.show("b").me.cards[0].text, "profession b");
  assert.equal(t.g.capacity, 2);
  assert.equal(run(t).survivors.length, 2);
  players.b.traits.fact.isRevealed = true;
  assert.throws(() => fromOpenBunker(room));
});
test("Единогласная готовность, отмена и повторная готовность", () => {
  const t = table(5);
  until(t, "discussion", 3);
  for (let i = 1; i <= 5; i++) t.send("p" + i, "ready", { value: true });
  assert.equal(t.g.deadline, t.now + 3000);
  t.send("p2", "ready", { value: false });
  t.send(null, "tick", {}, 5000);
  assert.equal(t.g.phase, "discussion");
  assert.equal(t.g.deadline, null);
  t.send("p2", "ready", { value: true });
  t.send(null, "tick", {}, 3000);
  assert.equal(t.g.phase, "vote");
});
test("Игроки не перескакивают через этапы, ведущий может провести ход за отключившегося", () => {
  const t = table(16);
  until(t, "reveal");
  assert.throws(() => t.send(null, "advance"));
  assert.throws(() => t.send("p1", "advance", { confirm: true }));
  t.send(null, "advance", { confirm: true });
  assert.equal(t.g.lastRevealed.card.categoryId, "profession");
  assert.throws(() => t.send(null, "advance"), /подтверждения/);
  t.send(null, "advance", { confirm: true });
  assert.equal(t.g.activeId, "p2");
});

test("Пауза только голосования, советы нельзя пропустить без подтверждения", () => {
  const t = table(5);
  until(t, "discussion");
  for (let i=1;i<=5;i++) t.send("p"+i, "ready", {value:true});
  assert.throws(() => t.send(null,"pause"), /только во время голосования/);
  until(t, "threat");
  assert.throws(() => t.send(null,"advance"), /подтверждения/);
  t.send(null,"advance",{confirm:true});
  assert.equal(t.g.phase,"final");
});
