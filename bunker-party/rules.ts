import {createLiveStory,setupStoryScenario,prepareStoryBallot,storyCast,storyResolve,storyContributionOptions,storyOffer,storyCardTags,finishLiveStory,projectStory} from "./story-design/live.mjs";
import * as storySpecial from "./story-design/live.mjs";
import {normalizedCatalogue,careerStartAge} from "./content/card-definitions.mjs";
import { abilityMeta, abilityKinds, allAbilityKinds, powerParams, type AbilityKind, type PowerOp } from "./ability-catalog.ts";
export type { AbilityKind } from "./ability-catalog.ts";
/** Original secure TypeScript adaptation of the gameplay flow documented by
 * H0-B0/Bunker @777bd180f65ffc18d2e1a5937d665c8bdb39f6bc (MIT).
 * No upstream code, card catalog, artwork or database is copied. */
export type CardDetails = Partial<{occupation:string;experienceYears:number;sex:"male"|"female";age:number;reproductiveStatus:"fertile"|"infertile"|"unknown";heightCm:number;weightKg:number;bodyType:string;condition:string;healthKind:"healthy"|"condition"|"injury"|"dependence";hobby:string;fear:string;trait:string;circumstance:string;item:string;skill:string}>;
export type Card = { id: string; text: string; description?: string; spokenText?:string; illustration?:string; relatedTags?:string[]; details?:CardDetails };
export type Category = { id: string; title: string; cards: Card[] };
export type Scenario = {
  id: string;
  title: string;
  description: string;
  shelter: string;
  shelterDescription?: string;
  threat: string;
  finalChallenge?: string;
  mood?: "climate"|"conflict"|"mystery"|"cosmic"|"technology"|"anomaly"|"final";
};
export type Pack = {
  schema: "rubox-bunker-pack";
  version: 1;
  title: string;
  scenarios: Scenario[];
  categories: Category[];
};
export type Pace = "standard" | "fast";
export type Timing = { speechMs?: number; discussionMs?: number };
export type IntroBeat = "catastrophe" | "shelter" | "briefing";
export type Phase =
  | "round"
  | "defense"
  | "intro"
  | "reveal"
  | "discussion"
  | "vote"
  | "story-prepare"
  | "story-vote"
  | "story-result"
  | "runoff"
  | "elimination"
  | "threat"
  | "final";
export type Actor = { role: "host" | "player"; id: string };
export type GameAction = {
  type:
    | "impression"
    | "ready"
    | "react"
    | "advance"
    | "tick"
    | "pause"
    | "resume"
    | "reveal"
    | "vote"
    | "story-vote"
    | "story-contribute"
    | "advice"
    | "support-plan"
    | "close-plans"
    | "done"
    | "begin-speech"
    | "ability"
    | "cancelAbility";
  confirm?: boolean;
  /** Trusted transport only. LAN callers cannot choose narration stages. */
  announceCard?: boolean;
  /** Trusted transport only: store final submission without cutting active presentation. */
  holdPresentation?: boolean;
  phaseId?: string;
  cardId?: string;
  abilityId?: AbilityKind;
  categoryId?: string;
  targetId?: string;
  value?: unknown;
};
export type DealtCard = Card & {
  categoryId: string;
  title: string;
  revealed: boolean;
};
export type AbilityOption = { targetId?: string; categoryId?: string; cardId?: string; label?: string };
type PrivateInspection = { targetId: string; card: DealtCard; reserve?: boolean };
type PendingPower = { targetId?: string; categoryId?: string; cardId?: string; sequence: number };
export type AbilityEvent = {
  id: string;
  playerId: string;
  kind: AbilityKind | "privateChange";
  effectKind: PowerOp | "privateChange";
  title: string;
  text: string;
  targetId?: string;
  categoryId?: string;
  categoryTitle?: string;
  round: number;
  revealed?: { playerId: string; card: DealtCard }[];
  discovered?: { round:number; text:string }[];
  affectedIds?: string[];
  storyEffect?: {roomId?:string;slotId?:string;resourceId?:string;title?:string;text?:string;available?:boolean;amount?:number;delta?:number};
};
type AbilityState = {
  kind: AbilityKind;
  used: boolean;
  inspected?: PrivateInspection;
  inspectedCards?: PrivateInspection[];
  pending?: PendingPower;
  notice?: string;
};
export type GoalKind = "together" | "outlast" | "sponsor";
type GoalState = { kind: GoalKind; targetId: string };
export type SpecialMode = "abilities" | "mixed" | "off";
type Player = {
  id: string;
  alive: boolean;
  cards: DealtCard[];
  ability: AbilityState | null; // backward-compatible alias to first card
  abilities: AbilityState[];
  goal: GoalState | null;
};
const goalMeta: Record<
  GoalKind,
  { title: string; description: (name: string) => string }
> = {
  together: {
    title: "По одну сторону двери",
    description: (name) => "Вы и «" + name + "» должны попасть в убежище.",
  },
  outlast: {
    title: "Пропуск на одного",
    description: (name) =>
      "Попадите в убежище, а «" + name + "» не должен туда попасть.",
  },
  sponsor: {
    title: "Обещание",
    description: (name) =>
      "Помогите «" +
      name +
      "» попасть в убежище. Ваша собственная судьба не влияет на выполнение цели.",
  },
};
function goalAchieved(g: Game, p: Player): boolean | null {
  if (g.phase !== "final" || !p.goal) return null;
  const target = g.players.find((x) => x.id === p.goal!.targetId);
  if (!target) return false;
  return p.goal.kind === "together"
    ? p.alive && target.alive
    : p.goal.kind === "outlast"
      ? p.alive && !target.alive
      : target.alive;
}
type VoteResult = {
  counts: Record<string, number>;
  abstained: number;
  eliminatedId: string | null;
  tiedIds: string[];
  method: "majority" | "runoff" | "draw";
  ballots: number;
  openBallots?: {voterId:string;targetId:string}[];
  weightBonus?: { playerId: string; applied: boolean };
  shield?: { playerId: string };
  deflection?: { playerId: string; applied: boolean };
  boostBlocked?: boolean;
  bannedIds?: string[];
};
export type Game = {
  story?: ReturnType<typeof createLiveStory>;
  studioCards?: boolean;
  studioSpecial?: {specialMode:SpecialMode;abilities:Partial<Record<AbilityKind,{title:string;description:string;text:string}>>;goals:Partial<Record<GoalKind,{title:string;descriptionTemplate:string}>>};
  impressions: Record<string, string>;
  applause: Record<string, number>;
  schedule: number[];
  ballot: number;
  order: string[];
  readyIds: string[];
  campVotes: boolean;
  anonymousVote: boolean;
  stages: string[];
  stageDetails?: (string|null)[];
  roundCards: { playerId: string; card: DealtCard }[];
  results: (VoteResult & { round: number; ballot: number })[];
  reactions: { playerId: string; emoji: string; at: number }[];
  gameId: string;
  pace: Pace;
  timing: { speechMs: number; discussionMs: number };
  revision: number;
  phaseId: string;
  phase: Phase;
  introBeat: IntroBeat | null;
  round: number;
  rounds: number;
  capacity: number;
  scenario: Scenario;
  players: Player[];
  deadline: number | null;
  paused: boolean;
  remainingMs: number | null;
  revealedThisRound: string[];
  speakerIndex: number;
  activeId: string | null;
  speakerStage: "choose" | "announcing" | "speaking" | null;
  lastRevealed: { playerId: string; card: DealtCard } | null;
  votes: Record<string, string>;
  candidates: string[];
  result: VoteResult | null;
  seed: number;
  advice: Record<string, string>;
  planCards: Record<string, {playerId:string; cardId:string}>;
  endorsements: Record<string, string>;
  plansClosed: boolean;
  abilityEvents: AbilityEvent[];
  unusedCards: Record<string, DealtCard[]>;
  weightBonus: string | null;
  voteShield: string | null;
  voteDeflect: string | null;
  voteBoostBlocked: boolean;
  extraDiscoveries: number[];
  abilityQueueSerial: number;
  voteBannedIds?: string[];
  availableAbilityKinds?: AbilityKind[];
  grantedSpecialCount?: number;
};
export type Roster = readonly {
  id: string;
  name: string;
  online?: boolean;
  seat?: number;
  ready?: boolean;
}[];
const fail = (s: string): never => {
  throw new Error(s);
};
const obj = (x: unknown): Record<string, unknown> =>
  x !== null && typeof x === "object" && !Array.isArray(x)
    ? (x as Record<string, unknown>)
    : fail("Ожидается объект");
function str(x: unknown, name: string, max = 500): string {
  if (typeof x !== "string" || !x.trim() || x.length > max)
    return fail("Некорректное поле: " + name);
  return x.trim();
}
function safeId(x: unknown): string {
  const id = str(x, "id", 80);
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id))
    return fail(
      "Идентификатор: только латинские буквы, цифры, дефис и подчёркивание",
    );
  return id;
}
function uniqueText<T>(xs: T[], key: (x: T) => string, name: string): T[] {
  const norm = (s: string) =>
    s.normalize("NFKC").trim().replace(/\s+/gu, " ").toLocaleLowerCase("ru");
  if (new Set(xs.map((x) => norm(key(x)))).size !== xs.length)
    return fail("Повторяются тексты: " + name);
  return xs;
}
function optional(x: unknown, name: string, max = 500): string | undefined {
  return x === undefined ? undefined : str(x, name, max);
}
function array(x: unknown, min: number, max: number, name: string): unknown[] {
  if (!Array.isArray(x) || x.length < min || x.length > max)
    return fail("Некорректное количество: " + name);
  return x;
}
function unique<T extends { id: string }>(xs: T[], name: string): T[] {
  if (new Set(xs.map((x) => x.id)).size !== xs.length)
    return fail("Повторяются идентификаторы: " + name);
  return xs;
}
// Optional authoring metadata is strictly typed. Legacy packs omit it; the
// owner-only hand/reveal projection already governs all fields of a card.
function detailsFor(category:string,raw:unknown):CardDetails|undefined {
  if(raw===undefined)return undefined;
  const d=obj(raw);
  const integer=(value:unknown,min:number,max:number,name:string)=>{
    if(typeof value!=="number"||!Number.isSafeInteger(value)||value<min||value>max)return fail("Некорректное значение: "+name);return value;
  };
  const keys=Object.keys(d).sort().join(",");
  if(category==="profession"&&keys==="experienceYears,occupation")return {occupation:str(d.occupation,"род деятельности",100),experienceYears:integer(d.experienceYears,0,80,"стаж")};
  if(category==="biology"&&keys==="age,reproductiveStatus,sex"&&["male","female"].includes(String(d.sex))&&["fertile","infertile","unknown"].includes(String(d.reproductiveStatus)))return {sex:d.sex as "male"|"female",age:integer(d.age,18,110,"возраст"),reproductiveStatus:d.reproductiveStatus as "fertile"|"infertile"|"unknown"};
  if(category==="body"&&keys==="bodyType,heightCm,weightKg")return {heightCm:integer(d.heightCm,100,250,"рост"),weightKg:integer(d.weightKg,25,300,"вес"),bodyType:str(d.bodyType,"телосложение",80)};
  if(category==="health"&&keys==="condition,healthKind"&&["healthy","condition","injury","dependence"].includes(String(d.healthKind)))return {condition:str(d.condition,"состояние здоровья",200),healthKind:d.healthKind as "healthy"|"condition"|"injury"|"dependence"};
  if(category==="hobby"&&keys==="experienceYears,hobby")return {hobby:str(d.hobby,"хобби",200),experienceYears:integer(d.experienceYears,0,100,"опыт")};
  const simple:Record<string,"fear"|"trait"|"circumstance"|"item"|"skill">={phobia:"fear",personality:"trait",fact:"circumstance",inventory:"item",skill:"skill"};
  const field=simple[category];if(field&&keys===field)return {[field]:str(d[field],"значение категории",200)};
  return fail("Неизвестные или отсутствующие структурированные поля категории "+category);
}
export function validatePack(raw: unknown): Pack {
  const a = obj(raw);
  if (a.schema !== "rubox-bunker-pack" || a.version !== 1)
    fail("Неподдерживаемый формат набора");
  const categories = unique(
    array(a.categories, 4, 20, "категории").map((v) => {
      const c = obj(v);
      return {
        id: safeId(c.id),
        title: str(c.title, "название", 80),
        cards: uniqueText(
          unique(
            array(c.cards, 4, 10000, "карты").map((w) => {
              const d = obj(w);
              return {
                id: safeId(d.id),
                text: str(d.text, "карта", 200),
                description: optional(d.description, "описание", 500),
                ...(d.spokenText!==undefined?{spokenText:str(d.spokenText,"произносимый текст",500)}:{}),
                ...(d.illustration!==undefined?{illustration:safeId(d.illustration)}:{}),
                ...(d.relatedTags!==undefined?{relatedTags:[...new Set(array(d.relatedTags,0,24,"теги карты").map(safeId))]}:{}),
                ...(d.details!==undefined?{details:detailsFor(String(c.id),d.details)}:{}),
              };
            }),
            "карты",
          ),
          (x) => x.text,
          "карты",
        ),
      };
    }),
    "категории",
  );
  const scenarios = unique(
    array(a.scenarios, 1, 1000, "сценарии").map((v) => {
      const s = obj(v);
      return {
        id: safeId(s.id),
        title: str(s.title, "название", 100),
        description: str(s.description, "катастрофа", 1500),
        shelter: str(s.shelter, "убежище", 1500),
        ...(s.shelterDescription!==undefined?{shelterDescription:str(s.shelterDescription,"описание убежища",600)}:{}),
        threat: str(s.threat, "угроза", 1500),
        finalChallenge: optional(s.finalChallenge, "финальная задача", 1000),
        ...(["climate","conflict","mystery","cosmic","technology","anomaly","final"].includes(String(s.mood))?{mood:s.mood as Scenario["mood"]}:{}),
      };
    }),
    "сценарии",
  );
  return {
    schema: "rubox-bunker-pack",
    version: 1,
    title: str(a.title, "название набора", 120),
    scenarios,
    categories,
  };
}
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++)
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function rng(seed: number) {
  let n = seed >>> 0;
  return () => {
    n = (n + 0x6d2b79f5) >>> 0;
    let t = n;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(xs: readonly T[], random: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const voteDuration: Record<Pace, number> = { standard: 30000, fast: 20000 };
const reactionCooldownMs = 1500;
const alive = (g: Game) => g.players.filter((p) => p.alive);
function phase(g: Game, p: Phase, now: number) {
  g.phase = p;
  g.revision++;
  g.phaseId = g.gameId + ":" + g.revision;
  g.deadline =
    p === "vote" || p === "runoff" || p === "story-vote" ? now + voteDuration[g.pace] : null;
  g.paused = false;
  g.remainingMs = null;
  if (p !== "intro") g.introBeat = null;
  if (p !== "reveal") {
    g.activeId = null;
    g.speakerStage = null;
    g.reactions = [];
  }
  return g;
}
function requiredAge(cards:readonly DealtCard[]){
 const profession=cards.find(c=>c.categoryId==="profession")?.details;
 const prof=profession?.experienceYears;
 const hobby=cards.find(c=>c.categoryId==="hobby")?.details?.experienceYears;
 return Math.max(18,prof===undefined?18:careerStartAge(profession?.occupation??"")+prof,hobby===undefined?18:5+hobby);
}
function compatibleExperience(cards:readonly DealtCard[]){
 const age=cards.find(c=>c.categoryId==="biology")?.details?.age;
 return age===undefined||age>=requiredAge(cards);
}
class IncompatibleCardChange extends Error {}
export function createGame({
  pack,
  playerIds,
  seed,
  now,
  gameId,
  pace = "standard",
  timing = {},
  specialMode = "abilities",
  campVotes = true,
  anonymousVote = true,
  stages = [],
  stageDetails,
  scenarioId,
  randomSource,
  storyMode=false,
  secret=true,
  studioCards=false,
  storyDefinition,
  studioSpecial,
}: {
  pack: unknown;
  playerIds: readonly string[];
  seed: number | string;
  now: number;
  gameId: string;
  pace?: Pace;
  timing?: Timing;
  specialMode?: SpecialMode;
  campVotes?: boolean;
  anonymousVote?: boolean;
  stages?: string[];
  stageDetails?: (string|null)[];
  scenarioId?: string;
  randomSource?: () => number;
  storyMode?: boolean;
  secret?: boolean;
  studioCards?: boolean;
  storyDefinition?: any;
  studioSpecial?: Game["studioSpecial"];
}): Game {
  const bank = studioCards?validatePack(pack):validatePack(normalizedCatalogue(validatePack(pack)));
  if(studioSpecial)specialMode=studioSpecial.specialMode;
  if (!["abilities", "mixed", "off"].includes(specialMode))
    fail("Некорректный набор особых условий");
  if (pace !== "standard" && pace !== "fast") fail("Некорректный темп игры");
  if (
    playerIds.length < 4 ||
    playerIds.length > 16 ||
    new Set(playerIds).size !== playerIds.length ||
    playerIds.some(
      (id) =>
        typeof id !== "string" || !id || Object.hasOwn(Object.prototype, id),
    )
  )
    fail("Нужно от 4 до 16 разных участников");
  if (
    timing.speechMs !== undefined &&
    ![30000, 45000, 60000].includes(timing.speechMs)
  )
    fail("Некорректное время выступления");
  if (
    timing.discussionMs !== undefined &&
    ![45000, 60000, 90000].includes(timing.discussionMs)
  )
    fail("Некорректное время обсуждения");
  // Deprecated timing fields kept in DTO for older local clients; only voting is timed.
  const configured = {
    speechMs: timing.speechMs ?? 45000,
    discussionMs: timing.discussionMs ?? 60000,
  };
  const capacity = Math.floor(playerIds.length / 2),
    rounds = 5;
  if (!bank.categories.some((c) => c.id === "profession"))
    fail("Нужны профессии");
  if (stages.length > 5 || stages.some((x) => typeof x !== "string"))
    fail("Проверьте этапы открытия убежища");
  if (
    scenarioId !== undefined &&
    !bank.scenarios.some((x) => x.id === scenarioId)
  )
    fail("Неизвестный сценарий");
  if (
    bank.categories.length < rounds ||
    bank.categories.some((c) => c.cards.length < playerIds.length)
  )
    fail("В наборе не хватает разных характеристик для этой компании");
  const nseed = typeof seed === "number" ? seed >>> 0 : hash(seed);
  // Live transport supplies cryptographic entropy; offline simulations retain
  // deterministic seeds for reproducible tests without exposing live hands.
  const random = randomSource ?? rng(nseed);
  const story=storyMode&&scenarioId!==undefined?createLiveStory(scenarioId,nseed,{secret,definition:storyDefinition}):null;
  if(story){stages=[];stageDetails=undefined;}
  const reserveSizes = bank.categories.filter(c=>c.id!=="profession"&&!/^професси/iu.test(c.title))
    .map(c=>Math.max(0, c.cards.length-playerIds.length));
  const generated=!!studioSpecial&&allAbilityKinds.some(k=>!abilityKinds.includes(k)&&Object.hasOwn(studioSpecial!.abilities,k));
  const kinds = (generated?allAbilityKinds:abilityKinds).filter(k => {
    if(studioSpecial&&!Object.hasOwn(studioSpecial.abilities,k))return false;
    const {op,scope} = abilityMeta[k];
    if (op === "reroll" || op === "reserve") {
      const positive=reserveSizes.filter(n=>n>0).length;
      const double=reserveSizes.some(n=>n>=2);
      if(!positive)return false;
      if(["selfPair","otherPair"].includes(scope)&&positive<2)return false;
      if(scope==="selfAll"&&positive<3)return false;
      if(["mutualExact","categoryAll","categoryReservePair"].includes(scope)&&!double)return false;
    }
    if(op==="discover"&&stages.length<(scope==="next"?2:3))return false;
    if(["discoverSecret","supplies","roomRepair","roomBreak"].includes(op)&&!storySpecial.storySpecialPossible(story,k))return false;
    return true;
  }).filter(k=>!studioSpecial||!["cancelBoost","banBoost"].includes(k)||["doubleVote","boostOther"].some(id=>Object.hasOwn(studioSpecial.abilities,id)));
  const assigned = specialMode === "off" ? [] : shuffle(kinds, random).slice(0,playerIds.length*2);
  if (specialMode !== "off" && assigned.length < playerIds.length * 2)
    fail("В наборе не хватает разных спецкарт");
  // A pre-emptive or reactive vote counter must have a possible boosted opponent.
  const counters=assigned.flatMap((k,i)=>["cancelBoost","banBoost"].includes(k)?[i]:[]);
  for(const counter of counters){
    const opposingBoost=assigned.some((k,i)=>["doubleVote","boostOther"].includes(k)&&Math.floor(i/2)!==Math.floor(counter/2));
    if(!opposingBoost){
      const available=["doubleVote","boostOther"].find(k=>kinds.includes(k as AbilityKind)&&!assigned.includes(k as AbilityKind)) as AbilityKind|undefined;
      const replace=assigned.findIndex((k,i)=>Math.floor(i/2)!==Math.floor(counter/2)&&
        !["doubleVote","boostOther","cancelBoost","banBoost"].includes(k));
      if(available&&replace>=0)assigned[replace]=available;
    }
  }
  const players: Player[] = playerIds.map((id, i) => {
    const abilities = assigned.slice(i * 2, i * 2 + 2).map(kind => ({kind, used:false}));
    return {id,alive:true,cards:[],ability:abilities[0] ?? null,abilities,goal:null};
  });
  if (specialMode === "mixed") {
    const holders = shuffle(playerIds, random).slice(
      0,
      Math.ceil(playerIds.length / 3),
    );
    const types = shuffle((studioSpecial?Object.keys(studioSpecial.goals):Object.keys(goalMeta)) as GoalKind[], random);
    if(!types.length)fail("В наборе нет доступных личных целей");
    holders.forEach((id, i) => {
      const p = players.find((x) => x.id === id)!;
      const targetIds = playerIds.filter((x) => x !== id);
      p.goal = {
        kind: types[i % types.length],
        targetId: targetIds[Math.floor(random() * targetIds.length)],
      };
    });
  }
  const unusedCards: Record<string, DealtCard[]> = Object.create(null);
  let biologyPool:DealtCard[]|null=null;
  for (const c of bank.categories) {
    const shuffled = shuffle(c.cards, random).map((x) => ({
      ...x,
      id: c.id + ":" + x.id,
      categoryId: c.id,
      title: c.title,
      revealed: false,
    }));
    players.forEach((p, i) => p.cards.push(shuffled[i]));
    unusedCards[c.id] = shuffled.slice(players.length, players.length * 2);
    if(c.id==="biology")biologyPool=shuffled;
  }
  // Every dealt record remains a fixed fact: choose eligible biology cards
  // rather than changing a profession's stated experience after revealing it.
  if(biologyPool&&players.some(p=>!compatibleExperience(p.cards))){
    const source=[...biologyPool],ordered=[...players].sort((a,b)=>requiredAge(b.cards)-requiredAge(a.cards));
    for(const p of ordered){
      const min=requiredAge(p.cards),ix=source.findIndex(c=>c.details?.age===undefined||c.details.age>=min);
      if(ix<0)fail("Не хватает биологических карт, совместимых со стажем профессий и хобби");
      p.cards[p.cards.findIndex(c=>c.categoryId==="biology")]=source.splice(ix,1)[0];
    }
    unusedCards.biology=source.slice(0,players.length);
  }
  return {
    impressions: {},
    applause: {},
    schedule: plan(playerIds.length),
    ballot: 1,
    order: [],
    readyIds: [],
    campVotes,
    anonymousVote: anonymousVote!==false,
    stages: stages.slice(),
    ...(stageDetails?{stageDetails:stageDetails.map(x=>x===null?null:str(x,"описание находки",1500))}:{}),
    roundCards: [],
    results: [],
    reactions: [],
    gameId,
    pace,
    timing: configured,
    revision: 0,
    phaseId: gameId + ":0",
    phase: "intro",
    introBeat: "catastrophe",
    round: 1,
    rounds,
    capacity,
    ...(story?{story}:{}),
    ...(studioCards?{studioCards:true}:{}),
    ...(studioSpecial?{studioSpecial:structuredClone(studioSpecial)}:{}),
    scenario:story?setupStoryScenario(bank.scenarios.find(x=>x.id===scenarioId)!,playerIds.length,story):
      bank.scenarios.find((x) => x.id === scenarioId) ??
      bank.scenarios[Math.floor(random() * bank.scenarios.length)],
    players,
    deadline: null,
    paused: false,
    remainingMs: null,
    revealedThisRound: [],
    speakerIndex: 0,
    activeId: null,
    speakerStage: null,
    lastRevealed: null,
    votes: {},
    candidates: [],
    result: null,
    seed: nseed,
    advice: {},
    planCards: {},
    endorsements: {},
    plansClosed: false,
    abilityEvents: [],
    unusedCards,
    weightBonus: null,
    voteShield: null,
    voteDeflect: null,
    voteBoostBlocked: false,
    extraDiscoveries: [],
    abilityQueueSerial: 0,
    ...(generated?{availableAbilityKinds:kinds,grantedSpecialCount:0,voteBannedIds:[]}:{}),
  };
}
// One ballot per round from the end, then a second in the later rounds.
export function plan(n: number) {
  if (!Number.isInteger(n) || n < 4 || n > 16) throw Error("4–16 игроков");
  const seatsOutside = Math.ceil(n / 2);
  return [
    0,
    ...[3, 2, 1, 0].map(
      (offset) =>
        Number(seatsOutside > offset) + Number(seatsOutside > 4 + offset),
    ),
  ];
}
const electorate = (g: Game) => (g.campVotes ? g.players : alive(g));
const ballotElectorate=(g:Game)=>{const all=electorate(g);if(g.phase!=="vote")return all;const eligible=all.filter(p=>!(g.voteBannedIds??[]).includes(p.id));return eligible.length?eligible:all;};
// Both immediate resolution and the end of a voice hold use the same electorate.
// Checking this on a server tick must not construct a public view of every card.
export function allResponsesIn(g: Game): boolean {
  switch (g.phase) {
    case "vote":
    case "runoff":
      return ballotElectorate(g).every(p => Object.hasOwn(g.votes, p.id));
    case "story-vote": {
      const choices = g.story?.ballot?.choices;
      return !!choices && electorate(g).every(p => Object.hasOwn(choices, p.id));
    }
    case "threat":
      return g.players.every(p => Object.hasOwn(g.advice, p.id));
    default:
      return false;
  }
}
export const hasVote = (g: Game) => g.schedule[g.round - 1] >= g.ballot;
const quorum = (g: Game) =>
  Math.ceil((hasVote(g) ? electorate(g) : alive(g)).length * 0.75);
function voteFinished(g: Game, now: number) {
  const counts: Record<string, number> = Object.fromEntries(
    g.candidates.map((id) => [id, 0]),
  );
  const bonus =
    g.phase === "vote" && g.weightBonus
      ? {
          playerId: g.weightBonus,
          applied: Object.hasOwn(g.votes, g.weightBonus),
        }
      : undefined;
  for (const [voter, id] of Object.entries(g.votes)) {
    if (Object.hasOwn(counts, id))
      counts[id] += bonus?.playerId === voter ? 2 : 1;
  }
  const ballots = Object.keys(g.votes).length;
  const bannedIds=g.phase==="vote"?electorate(g).filter(p=>!ballotElectorate(g).includes(p)).map(p=>p.id):[];
  const abstained = ballotElectorate(g).length - ballots;
  if (!ballots) return phase(g, g.phase, now);
  const shield = g.phase === "vote" && g.voteShield ? {playerId:g.voteShield} : undefined;
  const deflection = g.phase === "vote" && g.voteDeflect ? {
    playerId:g.voteDeflect, applied:(counts[g.voteDeflect] ?? 0) > 0
  } : undefined;
  if (deflection?.applied) counts[deflection.playerId]--;
  const boostBlocked = g.phase === "vote" && g.voteBoostBlocked;
  g.weightBonus = null;
  g.voteShield = null;
  g.voteDeflect = null;
  g.voteBoostBlocked = false;
  const max = Math.max(...Object.values(counts));
  const tiedIds = g.candidates.filter((id) => counts[id] === max);
  g.voteBannedIds=[];
  // In an openly configured game the final submitted ballot is visible too,
  // even when it immediately closes the phase. Stable roster order, no timestamps.
  const openBallots=g.anonymousVote===false ? g.players.filter(p=>Object.hasOwn(g.votes,p.id)).map(p=>({voterId:p.id,targetId:g.votes[p.id]})) : undefined;
  if (tiedIds.length > 1 && g.phase === "vote") {
    g.result = {
      counts,
      abstained,
      eliminatedId: null,
      tiedIds,
      method: "runoff",
      ballots,
      ...(openBallots ? {openBallots} : {}),
      ...(bannedIds.length?{bannedIds}:{}),
      weightBonus: bonus,
      ...(shield ? {shield} : {}),
      ...(deflection ? {deflection} : {}),
      ...(boostBlocked ? {boostBlocked:true} : {}),
    };
    g.votes = {};
    g.candidates = tiedIds;
    return phase(g, "defense", now);
  }
  const winner =
    tiedIds.length === 1
      ? tiedIds[0]
      : shuffle(tiedIds, rng(g.seed ^ hash(g.phaseId)))[0];
  const outside = g.players.find((p) => p.id === winner)!;
  outside.alive = false;
  for (const c of outside.cards) c.revealed = true;
  g.result = {
    counts,
    abstained,
    eliminatedId: winner,
    tiedIds,
    method: tiedIds.length === 1 ? "majority" : "draw",
    ballots,
    ...(openBallots ? {openBallots} : {}),
      ...(bannedIds.length?{bannedIds}:{}),
    weightBonus: bonus,
    ...(shield ? {shield} : {}),
    ...(deflection ? {deflection} : {}),
    ...(boostBlocked ? {boostBlocked:true} : {}),
  };
  g.results.push({ ...g.result, round: g.round, ballot: g.ballot });
  g.votes = {};
  g.candidates = [];
  return phase(g, "elimination", now);
}

function roundStart(g: Game, now: number) {
  const a = alive(g),
    start = g.players.findIndex((x) => x.id === g.order[0]),
    next = Array.from(
      { length: g.players.length },
      (_, i) => g.players[(start + 1 + i) % g.players.length],
    ).find((p) => p.alive)!,
    first = a.indexOf(next);
  g.order = [...a.slice(first), ...a.slice(0, first)].map((p) => p.id);
  g.ballot = 1;
  g.result = null;
  g.revealedThisRound = [];
  g.roundCards = [];
  g.readyIds = [];
  g.lastRevealed = null;
  g.reactions = [];
  return phase(g, "round", now);
}
function speaker(g: Game, now: number, index: number) {
  g.speakerIndex = index;
  g.lastRevealed = null;
  g.reactions = [];
  if (index >= g.order.length) return phase(g, "discussion", now);
  const p = g.players.find((x) => x.id === g.order[index])!;
  g.activeId = p.id;
  g.speakerStage = p.cards.some((c) => !c.revealed) ? "choose" : "speaking";
  return phase(g, "reveal", now);
}
function nextSpeaker(g: Game, now: number) {
  return speaker(g, now, g.speakerIndex + 1);
}
function afterDiscussion(g:Game,now:number) {
  if (!hasVote(g)) {g.round++;return roundStart(g,now);}
  g.votes={};g.candidates=alive(g).filter(p=>p.id!==g.voteShield).map(p=>p.id);g.result=null;
  return phase(g,"vote",now);
}
function storyPublicCards(g:Game){
 return {players:g.players.map(p=>({id:p.id,alive:p.alive,revealed:p.cards.filter(c=>c.revealed).map(c=>({...c,relatedTags:storyCardTags(c,g.studioCards===true)}))}))};
}
function closeStoryVote(g:Game,now:number) {
  if(!g.story?.ballot) return fail("Голосование по истории закрыто");
  storyResolve(g.story,g.round,hash,storyPublicCards(g));
  return phase(g,"story-result",now);
}
function advance(g: Game, now: number, confirm = false, announceCard = false): Game {
  switch (g.phase) {
    case "intro":
      if (g.introBeat === "briefing") return roundStart(g, now);
      g.introBeat = g.introBeat === "catastrophe" ? "shelter" : "briefing";
      return phase(g, "intro", now);
    case "round":
      return speaker(g, now, 0);
    case "reveal":
      if (g.speakerStage === "choose") {
        if (!confirm)
          return fail("Автораскрытие требует подтверждения ведущего");
        const p = g.players.find((x) => x.id === g.activeId)!;
        const card = p.cards.find(
          (c) => !c.revealed && (g.round !== 1 || !nonprofession(c)),
        )!;
        return applyGameAction(
          g,
          { role: "player", id: p.id },
          { type: "reveal", cardId: card.id, phaseId: g.phaseId, announceCard },
          now,
        );
      }
      if (g.speakerStage === "announcing") {
        if (!confirm) return fail("Начало чужой речи требует подтверждения ведущего");
        g.speakerStage = "speaking";
        return phase(g, "reveal", now);
      }
      if (!confirm) return fail("Завершение чужой речи требует подтверждения ведущего");
      return nextSpeaker(g, now);
    case "discussion": {
      if (g.readyIds.length < quorum(g) && !confirm)
        return fail(
          "Недостаточно готовых. Для ручного перехода требуется подтверждение",
        );
      g.readyIds = [];
      if(g.story && prepareStoryBallot(g.story,g.round)){
        const publicCards=storyPublicCards(g);
        const offered=g.players.some(p=>storyContributionOptions(g.story,publicCards,p.id).length>0);
        return phase(g,offered?"story-prepare":"story-vote",now);
      }
      return afterDiscussion(g,now);
    }
    case "story-prepare":
      return phase(g,"story-vote",now);
    case "story-vote":
      if(g.deadline!==null&&now<g.deadline&&!confirm)return fail("Голосование ещё идёт");
      return closeStoryVote(g,now);
    case "story-result":
      return afterDiscussion(g,now);
    case "vote":
    case "runoff":
      if (g.deadline !== null && now < g.deadline && !confirm)
        return fail("Голосование ещё идёт");
      return voteFinished(g, now);
    case "defense":
      return phase(g, "runoff", now);
    case "elimination":
      if (alive(g).length === g.capacity) {
        for (const p of alive(g)) for (const c of p.cards) c.revealed = true;
        if(g.story){const ending=finishLiveStory(g.story);g.scenario.threat=ending.title;g.scenario.finalChallenge=ending.question;}
        return phase(g, "threat", now);
      }
      if (g.ballot < g.schedule[g.round - 1]) {
        g.ballot++;
        g.readyIds = [];
        return phase(g, "discussion", now);
      }
      g.round++;
      return roundStart(g, now);
    case "threat":
      if (!confirm && !g.players.every((p) => Object.hasOwn(g.advice, p.id)))
        return fail("Досрочное завершение советов требует подтверждения ведущего");
      // No ballot needed for fewer than two proposals.
      g.plansClosed=Object.keys(g.advice).length<2;
      return phase(g, "final", now);
    case "final":
      return g;
  }
}
function nonprofession(c: DealtCard) {
  return c.categoryId !== "profession" && !/^професси/iu.test(c.title);
}
function closed(p: Player) {
  // Historical category powers choose one closed card per category. A stolen extra
  // baggage card remains individually openable by the regular reveal action.
  return p.cards.filter((c,i,all) => !c.revealed && nonprofession(c) && all.findIndex(x=>!x.revealed&&x.categoryId===c.categoryId)===i);
}
type Cell = {p: Player; card: DealtCard};
function powers(p:Player):AbilityState[] {
  return p.abilities ?? (p.ability ? [p.ability] : []);
}
function activePowerPhase(g:Game) {
  if(g.phase==="elimination"&&alive(g).length<=g.capacity)return false;
  return (g.phase === "intro" && g.introBeat === "briefing") ||
    ["round","reveal","discussion","vote","runoff","elimination","defense","story-prepare","story-vote","story-result"].includes(g.phase);
}
function powerIsVote(kind:AbilityKind) { return abilityMeta[kind].op.startsWith("vote"); }
function futureOrdinary(g:Game) {
  const passed = ["vote","runoff","defense","elimination"].includes(g.phase) ? 1 : 0;
  const impending = ["vote","runoff","defense"].includes(g.phase)?1:0;
  if(alive(g).length-impending<=g.capacity)return false;
  return g.schedule[g.round-1] >= g.ballot + passed || g.schedule.slice(g.round).some(n=>n>0);
}
function canApplyNow(g:Game,p:Player,kind:AbilityKind) {
  if (g.paused || !p.alive || !activePowerPhase(g)) return false;
  const op = abilityMeta[kind].op;
  if(op==="cancelSpecial")return true; // cancellation must precede automatic queue flush
  if (powerIsVote(kind)) return (g.phase === "discussion" || g.phase === "story-result") && hasVote(g);
  if(g.phase==="story-prepare"||g.phase==="story-vote")return false; // do not mutate a pending story choice
  if (op === "peek" || op === "reserve")
    return g.phase !== "elimination"; // read-only; never changes another player's hand or a vote
  if (g.phase === "discussion" || g.phase === "story-result") return true;
  return g.phase === "round" && g.round > 1; // before anyone selects a card
}
const newStoryOps = new Set(["discoverSecret","supplies","roomRepair","roomBreak"]);
const spentBaggage=(g:Game,c:DealtCard)=>c.categoryId==="inventory"&&(g.story?.state.spentInventory??[]).includes(c.id);
const baggage=(g:Game,p:Player)=>p.cards.filter(c=>c.categoryId==="inventory"&&c.revealed&&!spentBaggage(g,c));
const categoryPermitted=(g:Game,op:PowerOp,c:DealtCard)=>!g.availableAbilityKinds||!(["reroll","swap"].includes(op)&&["biology","health"].includes(c.categoryId));
const healedText=(c:DealtCard)=>c.details?.healthKind==="condition"||c.details?.healthKind==="injury";
const afraid=(c:DealtCard)=>typeof c.details?.fear==="string"&&c.details.fear.trim()&&!/^(нет|без фобий|фобий нет|не выявлено)[.!]?$/iu.test(c.details.fear.trim());
const giftPool=(g:Game,target:Player)=>{
 const issued=new Set(g.players.flatMap(p=>powers(p).map(x=>x.kind)));
 return (g.availableAbilityKinds??[]).filter(k=>!issued.has(k)&&!["grantSpecial","cancelSpecial"].includes(abilityMeta[k].op)&&availablePowerOptions(g,target,k).length>0);
};
function remainingDiscoveries(g:Game) {
  return g.stages.map((_,i)=>i).filter(i=>i >= g.round && !(g.extraDiscoveries??[]).includes(i));
}
function availablePowerOptions(g: Game,p:Player,kind:AbilityKind):AbilityOption[] {
  if (!p.alive || !activePowerPhase(g) || g.paused) return [];
  const {op,scope} = abilityMeta[kind];
  const others = alive(g).filter(t=>t.id!==p.id);
  const own = closed(p).filter(c=>categoryPermitted(g,op,c));
  const params=powerParams(kind);
  if(newStoryOps.has(op)){const options=storySpecial.storySpecialOptions(g.story,kind);return kind==="discoverRoomRandom"?(options.length?[{label:"Открыть случайный закрытый сектор"}]:[]):options;}
  if(op==="heal"||op==="removePhobia"){
    const categoryId=op==="heal"?"health":"phobia",targets=scope==="selfExact"?[p]:others;
    return targets.flatMap(t=>t.cards.filter(c=>c.categoryId===categoryId&&c.revealed&&(op==="heal"?healedText(c)&&c.details?.healthKind===params.healthKind:afraid(c)))
      .map(c=>({targetId:t.id,categoryId,cardId:c.id,label:c.text})));
  }
  if(op==="stealInventory"){
    if(p.cards.filter(c=>c.categoryId==="inventory").length>=2)return [];
    return others.flatMap(t=>scope==="otherRandom"?(baggage(g,t).length?[{targetId:t.id,categoryId:"inventory",label:"Случайный предмет"}]:[]):baggage(g,t).filter(c=>c.revealed).map(c=>({targetId:t.id,categoryId:"inventory",cardId:c.id,label:c.text})));
  }
  if(op==="grantSpecial"){
    if((g.grantedSpecialCount??0)>=Math.min(4,Math.floor(g.players.length/4)))return [];
    return (scope==="selfExact"?[p]:others).filter(t=>powers(t).length<3&&giftPool(g,t).length).map(t=>({targetId:t.id,label:"Выдать одну спецкарту из резерва"}));
  }
  if(op==="cancelSpecial")return others.flatMap(t=>powers(t).filter(x=>x.pending&&!x.used).sort((a,b)=>a.pending!.sequence-b.pending!.sequence).map((x,i,queue)=>({targetId:t.id,cardId:"queued:"+x.pending!.sequence,label:queue.length>1?"Отложенное действие "+(i+1)+" из "+queue.length:"Отменить отложенное действие"})));
  const cards=(t:Player)=>closed(t).filter(c=>categoryPermitted(g,op,c)&&(op!=="reroll"||(g.unusedCards[c.categoryId]?.length??0)>0));
  const same=(t:Player)=>cards(p).filter(c=>cards(t).some(x=>x.categoryId===c.categoryId));
  const categoryTargets=(cat:string,includeSelf:boolean)=>alive(g).filter(t=>(includeSelf||t.id!==p.id)&&cards(t).some(c=>c.categoryId===cat));
  const ownCats=own.map(c=>c.categoryId);
  const allCats=[...new Set(p.cards.filter(c=>nonprofession(c)&&categoryPermitted(g,op,c)).map(c=>c.categoryId))];
  const global=(cat:string,title:string)=>({categoryId:cat,label:title});
  const noTarget=(label:string)=>[{label}];
  const otherCount=(min:number,label:string)=>others.filter(t=>cards(t).length>=min).map(t=>({targetId:t.id,label}));
  const selfCount=(min:number,label:string)=>cards(p).length>=min?[{targetId:p.id,label}]:[];
  if (op==="discover") {
    const hidden=remainingDiscoveries(g);
    if(scope==="next")return hidden.length>=1?noTarget("Открыть следующее условие"):[];
    return hidden.length>=2?noTarget(scope==="all"?"Открыть все оставшиеся условия":"Открыть последнее условие"):[];
  }
  if (powerIsVote(kind)) {
    if (!futureOrdinary(g)) return [];
    // After ballot starts any request is for a later ordinary ballot and cannot alter it.
    const now=canApplyNow(g,p,kind);
    if(op==="voteCancelBoost")return now&&g.weightBonus?noTarget("Отменить объявленный двойной голос"):[];
    if(op==="voteBanBoost")return !now||(!g.weightBonus&&!g.voteBoostBlocked)?noTarget("Обычный вес всех голосов"):[];
    if(op==="voteBoost"&&now&&(g.weightBonus||g.voteBoostBlocked))return [];
    if(op==="voteShield"&&(alive(g).length<3||(now&&g.voteShield)))return [];
    if(op==="voteDeflect"&&now&&g.voteDeflect)return [];
    const choices=scope==="selfVote"?[p]:others;
    if(op==="voteBan"){const banned=g.voteBannedIds??[];return choices.filter(t=>!now||(!banned.includes(t.id)&&g.weightBonus!==t.id&&electorate(g).filter(x=>!banned.includes(x.id)&&x.id!==t.id).length>0)).map(t=>({targetId:t.id,label:"Лишить голоса в ближайшем обычном голосовании"}));}
    return choices.filter(t=> !now || (op!=="voteShield"||g.voteDeflect!==t.id)&&(op!=="voteDeflect"||g.voteShield!==t.id)&&(op!=="voteBoost"||!(g.voteBannedIds??[]).includes(t.id)))
      .map(t=>({targetId:t.id,label:op==="voteBoost"?"Двойной вес":op==="voteShield"?"Не выдвигается":"Снять один входящий голос"}));
  }
  if(op==="reserve") {
    const n=scope==="categoryReservePair"?2:1;
    return own.filter(c=>(g.unusedCards[c.categoryId]?.length??0)>=n)
      .map(c=>({targetId:p.id,categoryId:c.categoryId,label:"Посмотреть запасные карты"}));
  }
  switch(scope) {
    case "selfExact":return cards(p).map(c=>({targetId:p.id,categoryId:c.categoryId}));
    case "otherExact":return others.flatMap(t=>cards(t).map(c=>({targetId:t.id,categoryId:c.categoryId})));
    case "selfRandom":return selfCount(1,"Случайная закрытая карта");
    case "otherRandom":return otherCount(1,"Случайная закрытая карта");
    case "selfPair":return selfCount(2,"Две случайные закрытые карты");
    case "otherPair":return otherCount(2,"Две случайные закрытые карты");
    case "selfAll":return cards(p).length>=3&&(op!=="reroll"||cards(p).length===own.length)
      ?[{targetId:p.id,label:"Все оставшиеся закрытые карты"}]:[];
    case "otherAll":return otherCount(3,"Полное закрытое досье");
    case "mutualExact":return others.flatMap(t=>same(t).filter(c=>op!=="reroll"||(g.unusedCards[c.categoryId]?.length??0)>=2)
      .map(c=>({targetId:t.id,categoryId:c.categoryId})));
    case "mutualRandom":return others.filter(t=>op==="swap"?same(t).length>=1:cards(p).length>=1&&cards(t).length>=1)
      .map(t=>({targetId:t.id,label:op==="swap"?"Одна общая случайная категория":"По одной случайной карте"}));
    case "pairShared":return others.filter(t=>same(t).length>=2).map(t=>({targetId:t.id,label:"Две общие случайные категории"}));
    case "allShared":return others.filter(t=>same(t).length>=3).map(t=>({targetId:t.id,label:"Все общие закрытые категории"}));
    case "categoryOther":return allCats.filter(cat=>categoryTargets(cat,false).length>=2).map(cat=>global(cat,"Категория у остальных участников"));
    case "categoryAll":return ownCats.filter(cat=> {
      const n=categoryTargets(cat,true).length;
      return n>=2&&(op!=="reroll"||(g.unusedCards[cat]?.length??0)>=n);
    }).map(cat=>global(cat,"Категория у всех участников"));
    case "everyoneRandom":return others.filter(t=>cards(t).length>=1).length>=2?noTarget("По одной карте каждого участника"):[];
    case "rotateThree":return others.flatMap(t=>same(t).filter(c=>categoryTargets(c.categoryId,true).length>=3)
      .map(c=>({targetId:t.id,categoryId:c.categoryId,label:"Участник и случайный третий"})));
    case "rotateAll":return ownCats.filter(cat=>categoryTargets(cat,true).length>=4).map(cat=>global(cat,"Перемешать по кругу"));
    case "chosenPlus":return others.filter(t=>cards(t).length>=2).flatMap(t=>cards(t).map(c=>({targetId:t.id,categoryId:c.categoryId,label:"Выбранная и случайная"})));
    default:return [];
  }
}
function abilityOptions(g:Game,p:Player,power:AbilityState):AbilityOption[] {
  return power.used || power.pending ? [] : availablePowerOptions(g,p,power.kind);
}
function chooseCells(g:Game,p:Player,kind:AbilityKind,o:AbilityOption) {
  const {op,scope}=abilityMeta[kind];
  const target=o.targetId?g.players.find(t=>t.id===o.targetId):undefined;
  const others=alive(g).filter(t=>t.id!==p.id);
  const random=rng(g.seed^hash(g.phaseId+":"+p.id+":"+kind+":"+g.abilityEvents.length));
  const cards=(t:Player)=>closed(t).filter(c=>categoryPermitted(g,op,c)&&(op!=="reroll"||(g.unusedCards[c.categoryId]?.length??0)>0));
  const exact=(t:Player|undefined,cat:string|undefined)=> t&&cat?cards(t).find(c=>c.categoryId===cat):undefined;
  const cell=(t:Player|undefined,c:DealtCard|undefined):Cell[]=>t&&c?[{p:t,card:c}]:[];
  const pick=(t:Player|undefined,n:number)=>t?shuffle(cards(t),random).slice(0,n).map(card=>({p:t,card})):[];
  const all=(t:Player|undefined)=>t?cards(t).map(card=>({p:t,card})):[];
  const same=(t:Player|undefined)=>t?cards(p).filter(c=>exact(t,c.categoryId)):[];
  const common=(t:Player|undefined,n:number)=>shuffle(same(t),random).slice(0,n).flatMap(c=>[...cell(p,c),...cell(t,exact(t,c.categoryId))]);
  const catPeople=(includeSelf:boolean)=>alive(g).filter(t=>includeSelf||t.id!==p.id).flatMap(t=>cell(t,exact(t,o.categoryId)));
  switch(scope) {
    case "selfExact":return cell(p,exact(p,o.categoryId));
    case "otherExact":return cell(target,exact(target,o.categoryId));
    case "selfRandom":return pick(p,1);
    case "otherRandom":return pick(target,1);
    case "selfPair":return pick(p,2);
    case "otherPair":return pick(target,2);
    case "selfAll":return all(p);
    case "otherAll":return all(target);
    case "mutualExact":return [...cell(p,exact(p,o.categoryId)),...cell(target,exact(target,o.categoryId))];
    case "mutualRandom":return op==="swap"?common(target,1):[...pick(p,1),...pick(target,1)];
    case "pairShared":return common(target,2);
    case "allShared":return common(target,99);
    case "categoryOther":return catPeople(false);
    case "categoryAll":return catPeople(true);
    case "everyoneRandom":return others.flatMap(t=>pick(t,1));
    case "rotateAll":return catPeople(true);
    case "rotateThree":{
      const third=shuffle(others.filter(t=>t.id!==target?.id&&exact(t,o.categoryId)),random)[0];
      return [...cell(p,exact(p,o.categoryId)),...cell(target,exact(target,o.categoryId)),...cell(third,exact(third,o.categoryId))];
    }
    case "chosenPlus":{
      const chosen=exact(target,o.categoryId);
      const extra=target?shuffle(cards(target).filter(c=>c!==chosen),random)[0]:undefined;
      return [...cell(target,chosen),...cell(target,extra)];
    }
    default:return [];
  }
}
function optionMatch(g:Game,p:Player,kind:AbilityKind,option:{targetId?:string;categoryId?:string;cardId?:string}){
  return availablePowerOptions(g,p,kind).find(o=>o.targetId===option.targetId&&o.categoryId===option.categoryId&&o.cardId===option.cardId);
}
function commitPower(g:Game,p:Player,power:AbilityState,option:AbilityOption) {
  const kind=power.kind,{op,scope}=abilityMeta[kind],{title,text}=g.studioSpecial?.abilities[kind]??abilityMeta[kind];
  const cells=chooseCells(g,p,kind,option);
  const revealed:{playerId:string;card:DealtCard}[]=[];
  const discovered:{round:number;text:string}[]=[];
  let privateChange=false,storyEffect:AbilityEvent["storyEffect"];
  const target=option.targetId?g.players.find(t=>t.id===option.targetId&&t.alive):undefined;
  if(op==="reveal"){
    for(const {p:holder,card} of cells) {
      card.revealed=true;
      const item={playerId:holder.id,card:{...card}};
      g.roundCards.push(item);
      revealed.push(item);
    }
  } else if(op==="reroll"){
    // Options are revalidated immediately before commit. Aggregate reserve checks
    // ensure no partial effects if another action depleted a category pool.
    const needs:Record<string,number>={};
    for(const {card} of cells) needs[card.categoryId]=(needs[card.categoryId]??0)+1;
    if(Object.entries(needs).some(([cat,count])=>(g.unusedCards[cat]?.length??0)<count))
      fail("В резерве недостаточно карт");
    const hands=new Map(g.players.map(p=>[p.id,[...p.cards]]));
    const reserves:Record<string,DealtCard[]>={};
    for(const cat of Object.keys(needs))reserves[cat]=[...g.unusedCards[cat]];
    // Choose a compatible replacement from the declared random reserve, not
    // by rewriting a revealed value. Staged mutation is all-or-nothing.
    for(const {p:holder,card} of cells){
      const hand=hands.get(holder.id)!,at=holder.cards.indexOf(card),pool=reserves[card.categoryId];
      const idx=pool.findIndex(candidate=>{const test=[...hand];test[at]=candidate;return compatibleExperience(test);});
      if(idx<0)throw new IncompatibleCardChange("Выбранное сочетание карт несовместимо. Спецкарта не потрачена.");
      hand[at]=pool.splice(idx,1)[0];
    }
    for(const {p:holder} of cells)holder.cards=hands.get(holder.id)!;
    for(const [cat,pool] of Object.entries(reserves))g.unusedCards[cat]=pool;
  } else if(op==="swap"){
    const categories=[...new Set(cells.map(x=>x.card.categoryId))];
    const hands=new Map(g.players.map(p=>[p.id,[...p.cards]]));
    for(const c of categories){
      const group=cells.filter(x=>x.card.categoryId===c);
      const locations=group.map(x=>x.p.cards.indexOf(x.card));
      group.forEach((x,i)=>hands.get(x.p.id)![locations[i]]=group[(i+1)%group.length].card);
    }
    if(cells.some(x=>!compatibleExperience(hands.get(x.p.id)!)))throw new IncompatibleCardChange("Выбранное сочетание карт несовместимо. Спецкарта не потрачена.");
    for(const {p:holder} of cells)holder.cards=hands.get(holder.id)!;
  } else if(op==="peek"){
    power.inspectedCards=cells.map(({p:holder,card})=>({targetId:holder.id,card:{...card}}));
    power.inspected=power.inspectedCards[0];
  } else if(op==="reserve"){
    power.inspectedCards=(g.unusedCards[option.categoryId!]??[]).slice(0,scope==="categoryReservePair"?2:1)
      .map(card=>({targetId:p.id,card:{...card},reserve:true}));
    power.inspected=power.inspectedCards[0];
  } else if(op==="heal"||op==="removePhobia"){
    const c=target?.cards.find(c=>c.id===option.cardId);if(!c)return fail("Карта больше недоступна");
    if(op==="heal"){c.details={condition:"Здоров",healthKind:"healthy"};c.text="Здоров";c.spokenText="Здоров.";}
    else{c.details={fear:"Фобий нет"};c.text="Фобий нет";c.spokenText="Фобий нет.";}
    delete c.description;delete c.illustration;delete c.relatedTags;privateChange=!c.revealed;
    if(c.revealed){revealed.push({playerId:target!.id,card:{...c}});}
  } else if(op==="stealInventory"){
    if(!target||target===p)return fail("Участник больше недоступен");
    const items=baggage(g,target),random=rng(g.seed^hash(g.phaseId+":"+p.id+":"+kind+":"+g.abilityEvents.length));
    const c=scope==="otherRandom"?shuffle(items,random)[0]:items.find(c=>c.id===option.cardId&&c.revealed);
    if(!c||p.cards.filter(c=>c.categoryId==="inventory").length>=2)return fail("Предмет больше недоступен");
    target.cards=target.cards.filter(x=>x.id!==c.id);p.cards.push(c);
    if(c.revealed)revealed.push({playerId:p.id,card:{...c}});else privateChange=true;
  } else if(op==="voteBan"){g.voteBannedIds=[...new Set([...(g.voteBannedIds??[]),option.targetId!])];}
  else if(op==="grantSpecial"){
    if(!target||powers(target).length>=3)return fail("Лимит дополнительных спецкарт");
    const pool=giftPool(g,target),random=rng(g.seed^hash(g.phaseId+":"+p.id+":gift:"+g.abilityEvents.length));
    const gift=shuffle(pool,random)[0];if(!gift)return fail("Нет доступных карт в резерве");
    target.abilities=[...powers(target),{kind:gift,used:false}];target.ability=target.abilities[0];g.grantedSpecialCount=(g.grantedSpecialCount??0)+1;
  } else if(op==="cancelSpecial"){
    const pending=target&&powers(target).find(x=>x.pending&&"queued:"+x.pending.sequence===option.cardId&&!x.used);
    if(!pending)return fail("Отложенное действие больше недоступно");
    delete pending.pending;pending.used=true;pending.notice="Спецкарта отменена другим участником до применения.";
  } else if(newStoryOps.has(op)){
    if(!g.story)return fail("Условие убежища недоступно");
    const selected=kind==="discoverRoomRandom"?shuffle(storySpecial.storySpecialOptions(g.story,kind),rng(g.seed^hash(g.phaseId+":"+p.id+":"+kind+":"+g.abilityEvents.length)))[0]?.cardId:option.cardId;
    if(!selected)return fail("Условие убежища недоступно");
    storyEffect=storySpecial.applyStorySpecial(g.story,kind,selected);
  } else if(op==="voteBoost")g.weightBonus=option.targetId??p.id;
  else if(op==="voteShield")g.voteShield=option.targetId??p.id;
  else if(op==="voteDeflect")g.voteDeflect=option.targetId??p.id;
  else if(op==="voteCancelBoost"){g.weightBonus=null;g.voteBoostBlocked=true;}
  else if(op==="voteBanBoost")g.voteBoostBlocked=true;
  else if(op==="discover"){
    const hidden=remainingDiscoveries(g);
    const add=scope==="next"?hidden.slice(0,1):scope==="last"?hidden.slice(-1):hidden;
    g.extraDiscoveries.push(...add);
    discovered.push(...add.map(i=>({round:i+1,text:g.stages[i]})));
  }
  // The round summary is current public information, not an immutable event
  // log. A healing or baggage transfer can change a card already displayed
  // earlier this round. Keep exactly one row with its current owner/value.
  // Immutable historical effect events remain below for the replay/takeover.
  if(["heal","removePhobia","stealInventory"].includes(op)){
    for(const entry of revealed){
      const index=g.roundCards.findIndex(r=>r.card.id===entry.card.id);
      if(index<0)g.roundCards.push(entry);
      else {
        g.roundCards[index]=entry;
        g.roundCards=g.roundCards.filter((r,i)=>i===index||r.card.id!==entry.card.id);
      }
    }
  }
  power.used=true;
  delete power.pending;
  delete power.notice;
  if(op!=="peek"&&op!=="reserve"&&g.phase==="discussion"){
    g.deadline=null;g.readyIds=[];
  }
  // Only cards that have actually become public, vote constraints and discoveries
  // carry target/category metadata. Operations on closed cards expose no location or ID.
  const publicEffect=!privateChange&&(op==="reveal" || op==="discover" || powerIsVote(kind)||["heal","removePhobia","stealInventory","grantSpecial","cancelSpecial"].includes(op));
  g.abilityEvents.push({
    id:g.gameId+":ability:"+g.abilityEvents.length,playerId:p.id,kind:privateChange?"privateChange":kind,effectKind:privateChange?"privateChange":op,title:privateChange?"Закрытое распоряжение":title,text:privateChange?"Внесено конфиденциальное изменение. Подробности доступны владельцу.":text,
    ...(storyEffect?{storyEffect}:{}),
    ...(publicEffect&&option.targetId?{targetId:option.targetId}:{}),
    ...(publicEffect&&option.categoryId?{categoryId:option.categoryId,categoryTitle:p.cards.find(c=>c.categoryId===option.categoryId)?.title}:{}),
    ...(revealed.length?{revealed,affectedIds:[...new Set(revealed.map(c=>c.playerId))]}:{}),
    ...(discovered.length?{discovered}:{}),
    round:g.round,
  });
}
function resolvePower(p:Player,a:GameAction) {
  const power=a.abilityId===undefined?p.ability:powers(p).find(x=>x.kind===a.abilityId);
  if(!power) return fail("Этой спецкарты нет в вашем досье");
  return power;
}
function playAbility(g:Game,p:Player,a:GameAction):Game {
  if(a.confirm!==true) return fail("Подтвердите применение способности");
  const power=resolvePower(p,a);
  if(power.used)return fail("Эта спецкарта уже использована");
  if(power.pending)return fail("Эта спецкарта уже ожидает следующего подходящего этапа");
  const option=optionMatch(g,p,power.kind,a);
  if(!option)return fail("Цель больше недоступна на этом этапе. Спецкарта не потрачена.");
  if(canApplyNow(g,p,power.kind)){
    try{commitPower(g,p,power,option);}catch(error){if(!(error instanceof IncompatibleCardChange))throw error;power.notice=error.message;}
  } else {
    power.pending={targetId:option.targetId,categoryId:option.categoryId,cardId:option.cardId,sequence:g.abilityQueueSerial++};
    power.notice="Действие ожидает подходящего этапа. Можно отменить.";
  }
  return g;
}
function cancelPower(g:Game,p:Player,a:GameAction) {
  const power=resolvePower(p,a);
  if(!power.pending)return fail("Нет отложенной спецкарты");
  delete power.pending;
  power.notice="Отложенное действие отменено. Спецкарта сохранена.";
  return g;
}
function flushPowers(g:Game) {
  const queued=g.players.flatMap(p=>powers(p).filter(power=>power.pending).map(power=>({p,power})));
  queued.sort((a,b)=>a.power.pending!.sequence-b.power.pending!.sequence);
  for(const {p,power} of queued){
    if(!p.alive||g.phase==="threat"||g.phase==="final"||(g.phase==="elimination"&&alive(g).length<=g.capacity)){
      delete power.pending;power.notice="Спецкарта не применена: участие в отборе завершено.";continue;
    }
    if(!canApplyNow(g,p,power.kind))continue;
    const option=optionMatch(g,p,power.kind,power.pending!);
    if(!option){
      delete power.pending;power.notice="Цель изменилась или недоступна. Спецкарта не потрачена.";continue;
    }
    try{commitPower(g,p,power,option);}catch(error){if(!(error instanceof IncompatibleCardChange))throw error;delete power.pending;power.notice=error.message;}
  }
}
function cloneGame(state:Game):Game{
 const definition=state.story?.definition;
 if(!definition)return structuredClone(state);
 const copy=structuredClone({...state,story:{...state.story,definition:undefined}});
 copy.story!.definition=definition;
 return copy;
}
function reduceAction(
  state: Game,
  actor: Actor,
  action: GameAction,
  now: number,
): Game {
  if (action.phaseId !== undefined && action.phaseId !== state.phaseId)
    fail("Этот этап уже завершён");
  if (!Number.isFinite(now)) fail("Некорректное время");
  if (actor.role !== "host" && actor.role !== "player") fail("Нет прав");
  if (action.type === "tick") {
    if (actor.role !== "host") fail("Нет прав");
    if (state.paused || state.deadline === null || now < state.deadline)
      return state;
    return advance(cloneGame(state), now);
  }
  const g = cloneGame(state);
  if (actor.role === "host") {
    if (action.type === "pause") {
      if (g.phase !== "vote" && g.phase !== "runoff" && g.phase !== "story-vote") return fail("Пауза только во время голосования");
      if (g.paused || g.deadline === null) return state;
      // The scheduler may still be waiting for the host's line to finish.
      // Once the last millisecond is gone there is no timer left to freeze.
      if (now >= g.deadline) return fail("Время голосования вышло");
      g.paused = true;
      g.remainingMs = g.deadline - now;
      g.deadline = null;
      return g;
    }
    if (action.type === "resume") {
      if (!g.paused) return state;
      g.paused = false;
      g.deadline = now + (g.remainingMs ?? 0);
      g.remainingMs = null;
      return g;
    }
    if (action.type === "close-plans") {
      if(g.phase!=="final"||g.plansClosed||g.paused||action.confirm!==true)
        fail("Подтвердите завершение выбора плана");
      g.plansClosed=true;
      return g;
    }
    if (action.type === "advance") {
      if (g.paused) fail("Сначала снимите паузу");
      return advance(g, now, action.confirm, action.announceCard === true);
    }
    return fail("Команда только для участника");
  }
  const p = g.players.find((x) => x.id === actor.id);
  if (
    !p ||
    (!p.alive && !["advice", "support-plan", "react", "vote", "story-vote", "ready"].includes(action.type))
  )
    return fail("Вы уже не участвуете в отборе");
  if (g.paused) fail("Игра на паузе");
  if (g.deadline !== null && now >= g.deadline) fail("Время вышло");
  switch (action.type) {
    case "impression": {
      if (
        g.phase !== "discussion" ||
        g.round !== 1 ||
        !action.targetId ||
        p.id === action.targetId ||
        !g.players.some((x) => x.id === action.targetId)
      )
        return fail("Выберите другого участника после первого круга");
      g.impressions[p.id] = action.targetId;
      return g;
    }
    case "ready": {
      if (
        g.phase !== "discussion" ||
        typeof action.value !== "boolean" ||
        (!p.alive && (!hasVote(g) || !g.campVotes))
      )
        return fail("Готовность сейчас недоступна");
      // Idempotent readiness retries must not reorder the ready list or
      // generate another public revision (and resulting animation/audio work).
      if(g.readyIds.includes(p.id)===action.value)return state;
      g.readyIds = g.readyIds.filter((id) => id !== p.id);
      if (action.value) g.readyIds.push(p.id);
      const required = hasVote(g) ? electorate(g).length : alive(g).length;
      g.deadline =
        g.readyIds.length === required ? (g.deadline ?? now + 3000) : null;
      return g;
    }
    case "react": {
      if (
        g.phase !== "reveal" ||
        g.speakerStage !== "speaking" ||
        g.activeId === p.id ||
        typeof action.value !== "string" ||
        ![
          "😂",
          "💀",
          "❤️",
          "🔥",
          "👏",
          "😱",
          "🤡",
          "🤮",
          "👎",
          "❓",
          "❗",
          "💡",
          "🤨",
          "💬",
        ].includes(action.value)
      )
        return fail("Недоступная реакция");
      if (g.reactions.some((e) => e.playerId === p.id && now - e.at < reactionCooldownMs))
        return fail("Слишком часто");
      g.reactions = g.reactions.filter((e) => now - e.at < 4000);
      if (action.value === "👏" && g.activeId)
        g.applause[g.activeId] = (g.applause[g.activeId] ?? 0) + 1;
      g.reactions.push({ playerId: p.id, emoji: action.value, at: now });
      return g;
    }
    case "reveal": {
      if (
        g.phase !== "reveal" ||
        g.activeId !== p.id ||
        g.speakerStage !== "choose" ||
        g.revealedThisRound.includes(p.id)
      )
        fail("Сейчас нельзя открывать карту");
      const card = p.cards.find((c) =>
        action.cardId
          ? c.id === action.cardId
          : c.categoryId === action.categoryId,
      );
      if (!card || card.revealed) return fail("Карта недоступна");
      if (g.round === 1 && card.categoryId !== "profession")
        return fail("Сначала профессия");
      card.revealed = true;
      g.roundCards.push({ playerId: p.id, card: { ...card } });
      g.revealedThisRound.push(p.id);
      g.speakerStage = action.announceCard === true ? "announcing" : "speaking";
      g.lastRevealed = { playerId: p.id, card: { ...card } };
      return phase(g, "reveal", now);
    }
    case "ability":
      return playAbility(g, p, action);
    case "cancelAbility":
      return cancelPower(g,p,action);
    case "begin-speech":
      if (g.phase !== "reveal" || g.activeId !== p.id || g.speakerStage !== "announcing")
        return fail("Сейчас нельзя начать речь");
      g.speakerStage = "speaking";
      return phase(g, "reveal", now);
    case "done":
      if (
        g.phase !== "reveal" ||
        g.activeId !== p.id ||
        g.speakerStage !== "speaking"
      )
        fail("Сейчас не ваша очередь");
      return nextSpeaker(g, now);
    case "story-contribute": {
      if(g.phase!=="story-prepare"||!g.story?.ballot||!p.alive||typeof action.targetId!=="string"||typeof action.cardId!=="string")return fail("Вклад сейчас недоступен");
      storyOffer(g.story,storyPublicCards(g),p.id,action.targetId,action.cardId);
      return g;
    }
    case "story-vote": {
      if(g.phase!=="story-vote"||!g.story?.ballot||(!p.alive&&!g.campVotes))return fail("Голосование по истории недоступно");
      storyCast(g.story,p.id,action.targetId);
      return action.holdPresentation!==true && allResponsesIn(g) ? closeStoryVote(g,now) : g;
    }
    case "vote": {
      if (!p.alive && !g.campVotes) return fail("Лагерь не голосует");
      if (g.phase !== "vote" && g.phase !== "runoff")
        fail("Голосование закрыто");
      if(!ballotElectorate(g).some(x=>x.id===p.id))return fail("Вы лишены голоса в этом голосовании");
      if (Object.hasOwn(g.votes, p.id)) fail("Ваш голос уже принят");
      const target = action.targetId;
      if (!target || target === p.id || !g.candidates.includes(target))
        return fail("Нельзя голосовать за этого участника");
      g.votes[p.id] = target;
      return action.holdPresentation!==true && allResponsesIn(g)
        ? voteFinished(g, now)
        : g;
    }
    case "advice":
      if (g.phase !== "threat") fail("Сейчас нельзя отвечать");
      if (Object.hasOwn(g.advice, p.id)) fail("Ответ уже принят");
      if(action.targetId!==undefined||action.cardId!==undefined){
        const owner=g.players.find(x=>x.id===action.targetId);
        const card=owner?.cards.find(c=>c.revealed&&c.id===action.cardId);
        if(!owner||!card)return fail("Выберите открытую карту участника");
        g.planCards[p.id]={playerId:owner.id,cardId:card.id};
      }
      g.advice[p.id] = str(action.value, "совет", 240);
      return action.holdPresentation!==true && allResponsesIn(g)
        ? advance(g, now)
        : g;
    case "support-plan": {
      const target=action.targetId;
      if(g.phase!=="final"||g.plansClosed)return fail("Выбор плана недоступен");
      if(!target||target===p.id||typeof target!=="string"||!Object.hasOwn(g.advice,target))
        return fail("Выберите чужой план");
      if(Object.hasOwn(g.endorsements,p.id))return fail("План уже выбран");
      g.endorsements[p.id]=target;
      g.plansClosed=g.players.every(x=>Object.hasOwn(g.endorsements,x.id));
      return g;
    }
    default:
      return fail("Команда недоступна");
  }
}
// The only public tally before closure is participation. A tie is shared.
function planSummary(g:Game) {
  const authors=g.players.filter(p=>Object.hasOwn(g.advice,p.id));
  const picks=Object.values(g.endorsements);
  const counts=g.plansClosed ? Object.fromEntries(authors.map(p=>[p.id,picks.filter(x=>x===p.id).length])) : {};
  const best=Math.max(0,...Object.values(counts));
  const leaders=best ? authors.filter(p=>counts[p.id]===best).map(p=>p.id) : [];
  return {closed:g.plansClosed,total:authors.length,submitted:picks.length,counts,leaders};
}
export function getPublicView(g: Game, roster: Roster) {
  const threatVisible = g.phase === "threat" || g.phase === "final";
  const votePhase = g.phase === "vote" || g.phase === "runoff";
  const storyEligible=electorate(g).map(p=>p.id);
  const ready = (id: string) =>
    g.phase === "discussion"
      ? g.readyIds.includes(id)
      : g.phase === "reveal"
        ? g.revealedThisRound.includes(id)
        : votePhase
          ? Object.hasOwn(g.votes, id)
          : g.phase === "story-vote"
            ? Boolean(g.story?.ballot&&Object.hasOwn(g.story.ballot.choices,id))
          : g.phase === "threat"
            ? Object.hasOwn(g.advice, id)
            : false;
  const eligible = votePhase ? ballotElectorate(g) :
    g.phase === "story-vote" ? electorate(g) :
    g.phase === "threat" ||
    ((votePhase || (g.phase === "discussion" && hasVote(g))) && g.campVotes)
      ? g.players
      : alive(g);
  return {
    story:g.introBeat==="catastrophe"?null:projectStory(g.story,storyEligible),
    highlights:
      g.phase === "final"
        ? g.players.map((p) => ({
            playerId: p.id,
            firstPicks: Object.values(g.impressions).filter((x) => x === p.id)
              .length,
            applause: g.applause[p.id] ?? 0,
            votesAgainst: g.results.reduce(
              (x, r) => x + (r.counts[p.id] ?? 0),
              0,
            ),
            side: p.alive ? "shelter" : "camp",
          }))
        : [],
    ballot: g.ballot,
    schedule: g.schedule.slice(),
    campVotes: g.campVotes,
    anonymousVote: g.anonymousVote!==false,
    quorum: quorum(g),
    hasVote: hasVote(g),
    roundCards: structuredClone(g.roundCards),
    results: structuredClone(g.results),
    reactions: structuredClone(g.reactions),
    ...(g.speakerStage==="speaking"?{reactionCooldownMs}:{}),
    discoveries: g.phase === "intro" ? [] : g.stages.filter((_,i)=>i < g.round || g.extraDiscoveries.includes(i)),
    discoveryEntries: g.phase === "intro" ? [] : g.stages.flatMap((text,i)=>i < g.round || g.extraDiscoveries.includes(i)?[{round:i+1,text,...(g.stageDetails?.[i]?{description:g.stageDetails[i]}:{})}]:[]),
    order: g.order.slice(),
    gameId: g.gameId,
    pace: g.pace,
    timing: { ...g.timing },
    revision: g.revision,
    phaseId: g.phaseId,
    phase: g.phase,
    introBeat: g.introBeat,
    round: g.round,
    rounds: g.rounds,
    capacity: g.capacity,
    deadline: g.deadline,
    paused: g.paused,
    remainingMs: g.remainingMs,
    activeId: g.activeId,
    speakerStage: g.speakerStage,
    lastRevealed: g.lastRevealed ? structuredClone(g.lastRevealed) : null,
    scenario: {
      id: g.scenario.id,
      title: g.scenario.title,
      description: g.scenario.description,
      ...(g.scenario.mood?{mood:g.scenario.mood}:{}),
      ...(g.introBeat === "catastrophe" ? {} : { shelter: g.scenario.shelter,...(g.scenario.shelterDescription?{shelterDescription:g.scenario.shelterDescription}:{}) }),
      ...(threatVisible
        ? {
            threat: g.scenario.threat,
            finalChallenge: g.scenario.finalChallenge,
          }
        : {}),
    },
    categories: [...new Map(g.players.flatMap(p=>p.cards).map(c=>[c.categoryId,{id:c.categoryId,title:c.title}])).values()],
    players: g.players.map((p) => {
      const r = roster.find((x) => x.id === p.id);
      return {
        id: p.id,
        name: r?.name ?? "Участник",
        online: r?.online ?? true,
        seat: r?.seat,
        alive: p.alive,
        ready: votePhase ? false : ready(p.id),
        // A public readiness indicator is not a ballot. Never expose target,
        // choice, weight or submission order before the aggregate result.
        ...(votePhase ? {ballotState: !eligible.includes(p) || !g.candidates.some(id=>id!==p.id)
          ? "ineligible" : Object.hasOwn(g.votes,p.id) ? "submitted" : "pending",
          ...(g.anonymousVote===false && Object.hasOwn(g.votes,p.id) && g.candidates.includes(g.votes[p.id])
            ? {ballotTargetId:g.votes[p.id]} : {})} : {}),
        revealed: p.cards.filter((c) => c.revealed).map((c) => ({ ...c })),
      };
    }),
    abilityEvents: structuredClone(g.abilityEvents),
    lastAbility: g.abilityEvents.length
      ? structuredClone(g.abilityEvents.at(-1)!)
      : null,
    candidates: votePhase ? [...g.candidates] : [],
    submitted: eligible.filter((p) => ready(p.id)).length,
    eligible: eligible.length,
    result: g.result ? structuredClone(g.result) : null,
    // These are announced public constraints, not private ballot choices.
    voteConstraints: (g.phase==="vote" || (g.phase==="discussion" && hasVote(g))) ? {
      ...(g.voteShield?{shieldId:g.voteShield}:{}),
      ...(g.voteDeflect?{deflectId:g.voteDeflect}:{}),
      ...(g.weightBonus?{boostId:g.weightBonus}:{}),
      ...(g.voteBoostBlocked?{boostBlocked:true}:{}),
      ...((g.voteBannedIds??[]).length?{bannedIds:[...g.voteBannedIds!]}:{})
    } : {},
    survivors: threatVisible ? alive(g).map((p) => p.id) : [],
    goalResults:
      g.phase === "final"
        ? g.players.flatMap((p) =>
            p.goal
              ? [
                  {
                    playerId: p.id,
                    kind: p.goal.kind,
                    title: g.studioSpecial?.goals[p.goal.kind]?.title??goalMeta[p.goal.kind].title,
                    targetId: p.goal.targetId,
                    achieved: goalAchieved(g, p)!,
                  },
                ]
              : [],
          )
        : [],
    advice: g.phase === "final" ? { ...g.advice } : {},
    ...(g.phase==="final" ? {plans:planSummary(g),planCards:structuredClone(g.planCards)} : {}),
  };
}
export function getPlayerView(g: Game, id: string, roster: Roster) {
  const p = g.players.find((x) => x.id === id);
  if (!p) fail("Игрок не найден");
  const submitted = Object.hasOwn(g.votes, id);
  const ability = p!.ability, goal = p!.goal;
  const powerView = (power:AbilityState) => {
    const options = abilityOptions(g,p!,power);
    const copy=g.studioSpecial?.abilities[power.kind]??abilityMeta[power.kind];
    return {id:power.kind,kind:power.kind,effectKind:abilityMeta[power.kind].op,params:powerParams(power.kind),title:copy.title,
      description:copy.description,used:power.used,pending:!!power.pending,
      notice:power.notice??(!power.used&&!power.pending&&newStoryOps.has(abilityMeta[power.kind].op)&&["story-prepare","story-vote"].includes(g.phase)?"Доступно после решения по событию убежища.":undefined),canUse:options.length>0,options,
      inspected:power.inspected ? structuredClone(power.inspected) : undefined,
      inspectedCards:power.inspectedCards ? structuredClone(power.inspectedCards) : undefined,
      timing:power.used?null:power.pending?"queued":canApplyNow(g,p!,power.kind)?"now":"later"
    };
  };
  const visible = g.phase !== "intro" || g.introBeat === "briefing";
  return {
    ...getPublicView(g, roster),
    me: {
      id,
      firstPick: g.impressions[id],
      alive: p!.alive,
      canReady:
        g.phase === "discussion" && (p!.alive || (g.campVotes && hasVote(g))),
      cards:
        g.phase === "intro" && g.introBeat !== "briefing"
          ? []
          : p!.cards.map((c) => ({ ...c })),
      ability:visible && ability ? powerView(ability):null,
      abilities:visible ? powers(p!).map(powerView):[],
      goal:
        visible && goal
          ? {
              kind: goal.kind,
              title: g.studioSpecial?.goals[goal.kind]?.title??goalMeta[goal.kind].title,
              description: g.studioSpecial?.goals[goal.kind]?.descriptionTemplate.replace("{targetName}",()=>roster.find(x=>x.id===goal.targetId)?.name??"назначенный участник")??goalMeta[goal.kind].description(
                roster.find((x) => x.id === goal.targetId)?.name ??
                  "назначенный участник",
              ),
              targetId: goal.targetId,
              achieved: goalAchieved(g, p!),
            }
          : null,
      voteTargetId: g.votes[id],
      storyChoiceId:g.story?.ballot?.choices[id],
      storyContributionOptions:g.phase==="story-prepare"?storyContributionOptions(g.story,storyPublicCards(g),id):[],
      canStoryVote:g.phase==="story-vote"&&!g.paused&&(p!.alive||g.campVotes)&&!!g.story?.ballot&&!Object.hasOwn(g.story.ballot.choices,id),
      canReveal:
        p!.alive &&
        !g.paused &&
        g.phase === "reveal" &&
        g.activeId === id &&
        g.speakerStage === "choose" &&
        !g.revealedThisRound.includes(id),
      canBeginSpeech: p!.alive && !g.paused && g.phase === "reveal" && g.activeId === id && g.speakerStage === "announcing",
      canDone:
        p!.alive &&
        !g.paused &&
        g.phase === "reveal" &&
        g.activeId === id &&
        g.speakerStage === "speaking",
      canVote:
        ballotElectorate(g).includes(p!) &&
        g.candidates.some((x) => x !== id) &&
        !g.paused &&
        (g.phase === "vote" || g.phase === "runoff") &&
        !submitted,
      canAdvise:
        !g.paused && g.phase === "threat" && !Object.hasOwn(g.advice, id),
      advice: g.advice[id],
      planCard: g.planCards[id] && {...g.planCards[id]},
      supportedPlan: g.endorsements[id],
      canSupportPlan: g.phase==="final" && !g.paused && !g.plansClosed && !Object.hasOwn(g.endorsements,id),
    },
  };
}

// Phase IDs reject stale phase commands. Within a phase, serialized special commands revalidate current state and card usage instead of invalidating unrelated simultaneous plays.
export function applyGameAction(
  state: Game,
  actor: Actor,
  action: GameAction,
  now: number,
): Game {
  if (action.type !== "tick" && action.phaseId !== state.phaseId)
    fail("Неверный этап");
  const next = reduceAction(state, actor, action, now);
  if (next === state) return state;
  if (next.phaseId !== state.phaseId) flushPowers(next);
  next.revision = state.revision + 1;
  if (next.phaseId !== state.phaseId)
    next.phaseId = state.gameId + ":" + next.revision;
  return next;
}
