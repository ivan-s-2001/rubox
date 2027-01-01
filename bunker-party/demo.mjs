import { lobby, view, dispatch } from "./session.mjs";
import { pathToFileURL } from "node:url";
export function table(n, settings = {}, seed = 42, scenarioId, sessionId = "sim") {
  let s = lobby(sessionId),
    clock = 1000;
  function send(id, type, a = {}, ms = 1) {
    const actor =
      id === null ? { role: "host", id: "tv" } : { role: "player", id };
    s = dispatch(
      s,
      actor,
      { phaseId: s.game?.phaseId ?? view(s).phaseId, type, ...a },
      (clock += ms),
    );
    return s.game;
  }
  send(null, "settings", { value: {rulesGuide:false,storyMode:false,...settings} });
  for (let i = 1; i <= n; i++) {
    send("p" + i, "join", { value: "Участник " + i });
    send("p" + i, "ready", { value: true });
  }
  send(null, "start", { seed, scenarioId });
  return {
    send,
    get g() {
      return s.game;
    },
    get s() {
      return s;
    },
    get now() {
      return clock;
    },
    show: (id) => view(s, id),
  };
}
export function step(t) {
  let { g, send } = t;
  switch (g.phase) {
    case "reveal": {
      const p = g.players.find((x) => x.id === g.activeId);
      if (g.speakerStage === "announcing") return send(p.id, "begin-speech");
      if (g.speakerStage === "speaking") return send(p.id, "done");
      const c = p.cards.find(
        (c) => !c.revealed && (g.round !== 1 || c.categoryId === "profession"),
      );
      return send(p.id, "reveal", { cardId: c.id });
    }
    case "discussion":
      for (const p of g.players)
        if (t.show(p.id).me.canReady) send(p.id, "ready", { value: true });
      return send(null, "advance");
    case "vote":
    case "runoff":
      for (const p of g.players)
        if (t.show(p.id).me.canVote)
          send(p.id, "vote", {
            targetId: g.candidates.find((x) => x !== p.id),
          });
      return t.g;
    case "threat":
      for (const p of g.players)
        send(p.id, "advice", {
          value: "Предлагаю использовать " + p.cards[0].text,
        });
      return t.g;
    default:
      return send(null, "advance");
  }
}
export function run(t, report = () => {}) {
  for (let i = 0; i < 350; i++) {
    report(t.g);
    if (t.g.phase === "final") return t.show();
    step(t);
  }
  throw Error("Партия не завершилась");
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  let n = Number(process.argv[2] ?? 5);
  if (!Number.isInteger(n) || n < 4 || n > 16) throw Error("4–16 игроков");
  const t = table(n, {}, process.argv[4] ?? "party", process.argv[3]);
  console.log(t.g.scenario.title, t.g.scenario.shelter);
  const end = run(t, (g) => {
    if (g.phase === "round")
      console.log("\nРаунд", g.round, g.stages[g.round - 1]);
    if (g.phase === "reveal" && g.speakerStage === "speaking")
      console.log(g.activeId, g.lastRevealed?.card.text);
    if (g.phase === "elimination")
      console.log(
        "Голосование",
        g.ballot,
        "→ на поверхность",
        g.result.eliminatedId,
      );
    if (g.phase === "threat")
      console.log("Финальный совет:", g.scenario.finalChallenge);
  });
  console.log(
    "Внутри:",
    end.survivors.join(", "),
    "Снаружи:",
    end.players
      .filter((x) => !x.alive)
      .map((x) => x.id)
      .join(", "),
  );
  console.table(end.goalResults);
}
