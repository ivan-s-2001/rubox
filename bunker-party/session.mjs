// Transport authenticates the host and player IDs before calling this module.
import {
  createGame,
  applyGameAction,
  getPublicView,
  getPlayerView,
} from "./rules.ts";
import { scenario } from "./scenario.mjs";
import classic from "./classic.json" with { type: "json" };
import { randomUUID } from "node:crypto";
import {familyPack,adultPack,familyTextAllowed,scenarioIdsFor} from "./audience.mjs";
import {ACTIVE_EXTENSION,publicScenarioCatalog,publicContentArt,publicContentAvatars,allowedAvatarSlots} from "./content/active-catalog.mjs";
import {rulesGuidePages} from "./rules-guide.mjs";
export function lobby(id = randomUUID(), extension=ACTIVE_EXTENSION) {
  return {
    id,
    ...(extension!==ACTIVE_EXTENSION?{extension}:{}),
    roster: [],
    game: null,
    tutorialPage: null,
    revision: 0,
    serial: 0,
    config: {
      audience: "family",
      rulesGuide: true,
      specialMode: "mixed",
      campVotes: true,
      anonymousVote: true,
      pace: "standard",
      storyMode: true,
      secret: true,
      risk: true,
      damage: true,
    },
  };
}
export const phaseIdFor=s=>Number.isInteger(s.tutorialPage)?s.id+":rules:"+s.serial+":"+s.tutorialPage:(s.game?.phaseId??s.id+":lobby:"+s.serial);
export function view(s, viewer = null) {
  const active=s.extension??ACTIVE_EXTENSION,contentArt=publicContentArt(s.config.audience,active),contentAvatars=publicContentAvatars(active);
  const shared = {
    revision: s.revision,
    config: { ...s.config },
    scenarioOptions: scenarioIdsFor(s.config.audience,s.extension??ACTIVE_EXTENSION),
    scenarioCatalog: publicScenarioCatalog(s.config.audience,active),
    ...(contentArt?{contentArt}:{}),
    ...(contentAvatars?{contentAvatars}:{}),
    roster: structuredClone(s.roster),
  };
  if (!s.game)
    return { ...shared, phase: "lobby", phaseId: s.id + ":lobby:" + s.serial };
  if(Number.isInteger(s.tutorialPage)) {
    const pages=rulesGuidePages(s.config,s.roster.length),i=s.tutorialPage;
    const players=s.roster.map(p=>({...p,alive:true,revealed:[]}));
    const self=viewer!==null&&players.find(p=>p.id===viewer);
    // The cards are dealt internally but no scenario or private hand is projected here.
    return {...shared,phase:"rules",phaseId:phaseIdFor(s),gameId:s.game.gameId,round:0,rounds:5,
      capacity:Math.floor(players.length/2),players,scenario:null,introBeat:null,deadline:null,paused:false,reactions:[],
      rulesGuide:{...pages[i],page:i+1,total:pages.length},
      ...(self?{me:{id:self.id,alive:true,cards:[],canReveal:false,canVote:false,canReady:false,canAdvise:false}}:{})};
  }
  const game =
    viewer === null
      ? getPublicView(s.game, s.roster)
      : getPlayerView(s.game, viewer, s.roster);
  return { ...game, ...shared };
}
export function dispatch(s, actor, a, now = Date.now(), randomSource) {
  const host = actor.role === "host",
    p = s.roster.find((x) => x.id === actor.id);
  if (!host && actor.role !== "player") throw Error("Недопустимая роль");
  if (a.phaseId !== phaseIdFor(s))
    throw Error("Этот этап завершён");
  if(s.config.audience==="family"&&["join","advice"].includes(a.type)&&!familyTextAllowed(a.value))throw Error("Семейный режим: выберите выражение без ненормативной лексики и откровенных тем");
  const next = { ...s, revision: s.revision + 1 };
  // A profile belongs to its authenticated human session, not to the leader.
  // Keep the seat, identity and all other players' readiness untouched.
  if (a.type === "profile") {
    if (host || !p || p.bot === true || s.game)
      throw Error("Профиль можно изменить только лично в лобби");
    const value=a.value;
    if (!value || typeof value !== "object" || Array.isArray(value) ||
          Object.keys(value).length !== 2 ||
          !Object.hasOwn(value,"name") || !Object.hasOwn(value,"avatar") ||
          ["targetId","playerId","id"].some(k=>Object.hasOwn(a,k)))
      throw Error("Недопустимый профиль");
    const name=typeof value.name==="string" ? value.name.trim() : "";
    if (!name || name.length>32)
      throw Error("Недопустимое имя");
    if (s.config.audience==="family"&&!familyTextAllowed(name))
      throw Error("Семейный режим: выберите выражение без ненормативной лексики и откровенных тем");
    const avatar=value.avatar;
    if (!allowedAvatarSlots(s.extension??ACTIVE_EXTENSION).includes(avatar) ||
          s.roster.some(x=>x.id!==p.id && x.avatar===avatar))
      throw Error("Выберите свободный портрет");
    if (p.name===name && p.avatar===avatar) return s;
    return {...next,roster:s.roster.map(x=>x.id===p.id?{...x,name,avatar,ready:false}:x)};
  }
  if (host && a.type === "lobby" && s.game?.phase === "final")
    return {
      ...next,
      game: null,
      tutorialPage:null,
      serial: s.serial + 1,
      roster: s.roster.map((x) => ({ ...x, ready: false })),
    };
  if(s.game&&Number.isInteger(s.tutorialPage)){
    if(!host||!["rule-next","rule-skip"].includes(a.type))throw Error("Правила переключает ведущий");
    const nextPage=s.tutorialPage+1;
    return {...next,tutorialPage:a.type==="rule-skip"||nextPage>=rulesGuidePages(s.config,s.roster.length).length?null:nextPage};
  }
  if (s.game) {
    const game = applyGameAction(s.game, actor, a, now);
    return game === s.game ? s : { ...next, game };
  }
  if (!host && a.type === "join" && !p) {
    if(a.avatar!==undefined&&(!allowedAvatarSlots(s.extension??ACTIVE_EXTENSION).includes(a.avatar)||s.roster.some(x=>x.avatar===a.avatar)))throw Error("Выберите свободный портрет");
    const name = typeof a.value === "string" ? a.value.trim() : "";
    if (
      !name ||
      name.length > 32 ||
      !/^[-a-zA-Z0-9_]{1,80}$/.test(actor.id) ||
      Object.hasOwn(Object.prototype, actor.id) ||
      s.roster.length >= 16
    )
      throw Error("Недопустимое имя, ID или нет места");
    return {
      ...next,
      roster: [...s.roster, { id: actor.id, name, ready: false,...(a.avatar!==undefined?{avatar:a.avatar}:{}) }],
    };
  }
  if (!host && a.type === "ready" && p && typeof a.value === "boolean")
    return {
      ...next,
      roster: s.roster.map((x) => (x === p ? { ...p, ready: a.value } : x)),
    };
  if (host && a.type === "settings") {
    const config = { ...s.config };
    for (const [key, value] of Object.entries(a.value)) {
      if (
        !Object.hasOwn(config, key) ||
        !(key === "audience"
          ? ["family","adult"].includes(value)
          : key === "specialMode"
          ? ["abilities", "mixed", "off"].includes(value)
          : key === "pace"
            ? ["fast", "standard"].includes(value)
            : typeof value === "boolean")
      )
        throw Error("Неверная настройка");
      config[key] = value;
    }
    if(config.audience==="family"&&s.roster.some(p=>!familyTextAllowed(p.name)))throw Error("Семейный режим: сначала удалите участника с неподходящим именем, он сможет войти снова");
    return {
      ...next,
      config,
      serial: s.serial + 1,
      roster: s.roster.map((x) => ({ ...x, ready: false })),
    };
  }
  if (host && a.type === "kick" && s.roster.some((x) => x.id === a.targetId))
    return { ...next, roster: s.roster.filter((x) => x.id !== a.targetId) };
  if (host && a.type === "start") {
    if (s.roster.length < 4 || s.roster.some((x) => !x.ready))
      throw Error("Ожидаем готовности всех участников");
    const seed = a.seed ?? randomUUID(),
      { scenario: cat, stages, stageDetails } = scenario(
        s.roster.length,
        seed,
        a.scenarioId,
        s.config,
        s.extension??ACTIVE_EXTENSION,
      );
    const pack=s.config.audience==="family"?familyPack(classic,s.extension??ACTIVE_EXTENSION):adultPack(classic,s.extension??ACTIVE_EXTENSION);
    const game = createGame({
      ...s.config,
      pack: { ...pack, scenarios: [cat] },
      playerIds: s.roster.map((x) => x.id),
      gameId: s.id + "-" + s.serial,
      seed,
      scenarioId: cat.id,
      now,
      stages,
      stageDetails,
      randomSource,
    });
    return { ...next, game, tutorialPage:s.config.rulesGuide?0:null };
  }
  throw Error("Команда недоступна");
}
