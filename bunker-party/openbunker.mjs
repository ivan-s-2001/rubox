import { createGame } from "./rules.ts";
import { lobby } from "./session.mjs";
import { randomUUID } from "node:crypto";
const kinds = {
  profession: "Профессия",
  biology: "Биология",
  hobby: "Хобби",
  phobia: "Фобия",
  baggage: "Багаж",
  fact: "Факт",
};
// Input is a trusted, freshly dealt backend GameRoom, never the masked ClientPlayer.
export function fromOpenBunker(
  room,
  {
    seed = randomUUID(),
    now = Date.now(),
    campVotes = true,
    specialMode = "mixed",
  } = {},
) {
  const ids = room.turnOrder;
  if (
    room.status !== "PLAYING" ||
    room.round !== 1 ||
    room.currentTurnIndex !== 0 ||
    room.cardsRevealedThisTurn !== 0 ||
    !room.catastrophe ||
    !room.bunker ||
    ids.length !== Object.keys(room.players).length
  )
    throw Error("Нужна новая партия до первого раскрытия");
  const players = ids.map((id) => {
    const p = room.players[id];
    if (!p || p.id !== id || p.isExiled || p.hasVoted || p.votesReceived)
      throw Error("Недопустимый состав");
    return p;
  });
  const cat = room.catastrophe,
    b = room.bunker;
  const stages = b.rooms.map((x) =>
    [x.name, x.description].filter(Boolean).join(" — "),
  );
  const slots = Array.from({ length: 5 }, () => []);
  stages.forEach((v, i) => slots[Math.min(i, 4)].push(v));
  const categories = Object.entries(kinds).map(([id, title]) => ({
    id,
    title,
    cards: players.map((p, i) => {
      const c = p.traits[id];
      if (!c || c.isRevealed || !c.name || c.name === "???")
        throw Error("Требуется исходная закрытая раздача");
      return {
        id: "seat" + i,
        text: c.name,
        description: c.description || undefined,
      };
    }),
  }));
  const scenario = {
    id: "openbunker",
    title: cat.title,
    description: cat.description,
    shelter: [
      cat.duration,
      "Мест — " + Math.floor(ids.length / 2),
      "Еда — " + b.food,
      "Вода — " + b.water,
      "Медикаменты — " + b.medicine,
      "Энергия — " + b.power,
    ].join(". "),
    threat: "Оцените запасы обеих групп",
    finalChallenge: "Кто поможет группе пережить катастрофу и каким способом?",
  };
  const s = lobby(room.roomId);
  s.config = { ...s.config, specialMode, campVotes };
  s.roster = players.map((p) => ({ id: p.id, name: p.name, ready: true }));
  const game = createGame({
    gameId: room.roomId + "-initial",
    seed,
    now,
    playerIds: ids,
    campVotes,
    specialMode,
    stages: slots.filter((a) => a.length).map((a) => a.join(" / ")),
    pack: {
      schema: "rubox-bunker-pack",
      version: 1,
      title: "OpenBunker",
      categories,
      scenarios: [scenario],
    },
  });
  game.players.forEach((p, i) => {
    p.cards = categories.map((c) => ({
      ...c.cards[i],
      id: c.id + ":seat" + i,
      title: c.title,
      categoryId: c.id,
      revealed: false,
    }));
  });
  s.game = game;
  return s;
}
