// Local CSS art. The legacy broadcast helpers below are retained for compatibility;
// the active TV and phone renderer does not request bitmap assets.
const artPath = k => "a/" + k + ".webp";
function scenarioDisplayId(id){return id;}
function scenarioTitle(id){const catalogue=typeof v!=='undefined'?v?.scenarioCatalog:null;return catalogue?.[id]?.title??(Array.isArray(catalogue)?catalogue.find(x=>x.id===id)?.title:undefined)??titles[id]??String(id||'');}
function scenarioPicture(id){return Number.isFinite(+id)?(+id-1)+'.webp':'a/bg_catastrophe_wasteland.webp';}
function scenarioWordmark(id,cls,title=scenarioTitle(id)){
  return '<span class="'+cls+' approved-scenario-wordmark"><strong>'+esc(title)+'</strong></span>';
}
function art(k,cls="glyph",alt=""){
  const size=cls.includes("reaction")?48:cls.includes("ico")?104:cls.includes("seal")?46:38;
  return window.ShlyuzApproved.icon(k,size,cls,alt);
}
const rx = [
  "👏",
  "👎",
  "❓",
  "❗",
  "😱",
  "😂",
  "🔥",
  "💀",
  "❤️",
  "💡",
  "🤨",
  "💬",
  "🤡",
  "🤮",
];
const rxNames=['Браво!','Против','Вопрос','Внимание!','Ого!','Ха-ха!','Огонь!','Мрак','Люблю','Идея!','Хм…','Слово!','Клоун','Тошнит'];
function reaction(x) {
  let i = rx.indexOf(x);
  return i < 0 ? esc(x) : art("rx" + num(i + 1), "reaction", rxNames[i]);
}
const lookup = {
  profession: [
    "врач|хирург|медсестр|ветеринар",
    "механик|сантехник",
    "сварщ",
    "фермер|садов|агроном",
    "повар|пекарь",
    "электрик|инженер|программист",
    "фармацевт",
    "связист|радист",
    "учитель|библиотекарь",
    "строитель",
    "пожарн",
    "биолог",
    "геолог",
    "водитель",
    "психолог",
    "спасател",
  ],
  health: [
    "сердц|гипертон",
    "астм",
    "очки|близорук|дальноз",
    "мигрень",
    "травм|перелом",
    "температур",
    "аллерги",
    "зуб",
    "спин|поясниц",
    "терапи|таблет",
    "зрени",
    "слух",
    "пауков",
    "замкнут|клаустро",
    "бессон|темноты",
    "диабет",
  ],
  inventory: [
    "топор",
    "фонар",
    "раци[яию]|радиопри",
    "бинокл",
    "компас",
    "спичк",
    "спальн",
    "нож",
    "консерв",
    "канистр",
    "фляг",
    "семена",
    "медицинск.*книг",
    "атлас|карта мест",
    "верёвк",
    "аккумулят",
  ],
  room: [
    "туалет",
    "(?:^|[^а-яё])душ|(?:^|[^а-яё])ванная(?:$|[^а-яё])",
    "кухн|плит[аы]|посуда",
    "спальн|кроват|матрас",
    "вентиляц|очистка воздуха",
    "генератор",
    "ферм|гидропон|теплиц|аквапон|аэропон",
    "арсенал|оруж",
    "аптеч|медикам|медпункт|операционная|переливания крови",
    "крыс",
    "плесен|грибок|в воздухе споры",
    "труб|протеч|пролом.*вода|водопровод|канализац",
    "ремонт|мастерск|гаечных|кузница",
    "противогаз",
    "компьютер|сервер|электрони",
    "пожар|огонь",
    "холодильник|морозильн",
    "чайник",
    "насос",
    "одеял|покрывал",
    "семян|семена",
    "радиоприемник|радиоприёмник|радиорубк",
    "аккумулят",
    "фляг",
    "карт[аы] местности",
    "фонар",
  ],
};
function matchArt(key, text) {
  // Damage is a separate stamp, not the identity of the broken room. The
  // bath rule also uses Cyrillic boundaries: «оборудованная» is not «ванная».
  const subject = key === "room" ? text.replace(/\s*\(требуется ремонт\)\s*$/iu, "") : text;
  const i = lookup[key].findIndex((x) => new RegExp(x, "iu").test(subject));
  if (i >= 0)
    return (
      { room: "r", health: "h", inventory: "b", profession: "p" }[key] +
      num(i + 1)
    );
}
function cardArt(c){return window.ShlyuzApproved.card(c,112,"ico atlas-illustration");}
function trait(n,cls="glyph"){return art("c"+num(n),cls);}
function sheet(t) {
  let [head, ...rest] = t.split(" — ");
  return (
    '<div class="plans">' +
    tag(esc(head)) +
    rest
      .join(" — ")
      .split(", ")
      .map(
        (x) =>
          '<div class="unit">' +
          (matchArt("room", x)
            ? art(matchArt("room", x))
            : trait(
                /секрет/i.test(head)
                  ? 14
                  : /угроз/i.test(head)
                    ? 16
                    : /продов/i.test(head)
                      ? 11
                      : 8,
              )) +
          esc(x) +
          (/ремонт/i.test(x) ? art("stamp06", "seal") : "") +
          "</div>",
      )
      .join("") +
    "</div>"
  );
}
function shelter() {
  let [place, time, food] = sc.shelter.split(". ");
  let [cap, area] = place.split(", ");
  return (
    '<div class="spec">' +
    [cap, area, time, food]
      .filter(Boolean)
      .map(
        (text, i) => "<div>" + trait([8, 13, 12, 11][i]) + esc(text) + "</div>",
      )
      .join("") +
    "</div>"
  );
}
function poster() {
  return (
    '<div class="poster">' +
    scenarioWordmark(sc.id, "wordmark", sc.title) +
    "<p>" +
    esc(sc.description) +
    "</p></div>"
  );
}
function sceneArt() {
  if (!v.tv) return artPath("bg_phone_clipboard_9x16");
  if (ph === "lobby") return artPath("bg_lobby_entrance");
  if (ph === "rules") return artPath("bg_corkboard");
  if ((ph === "intro" && v.introBeat === "catastrophe") || ph === "threat")
    return scenarioPicture(sc.id);
  if (ph === "round" && currentDiscovery().startsWith("Секрет"))
    return artPath("bg_secret_vault");
  return artPath(
    "bg_" +
      ({
        discussion: "corkboard",
        elimination: "catastrophe_wasteland",
        final: "finale_safe_room",
        intro: "secret_vault",
      }[ph] || "bunker_wall"),
  );
}
function incident(n) {
  const keys={"05":"cat05","13":"cat04","23":"cat16","26":"cat12","28":"cat15"};
  return art(keys[n]??"prop04");
}
function chooseStory() {
  show(
    title("Катастрофа") +
      btn("choose:", "Случайная", "wide gold") +
      '<div class="posters">' +
      join(
        (v.scenarioOptions??[]).map(id=>btn("choose:"+id,incident(id)+scenarioWordmark(id,"wordmark"))),
      ) +
      "</div>",
  );
}
function journal() {
  return (
    title(art("prop03") + "Журнал") +
    join(
      v.results.map(
        (r) =>
          "<article>" +
          tag("Раунд " + r.round + " • Голосование " + r.ballot) +
          nameOf(r.eliminatedId) +
          " — на поверхности" +
          (r.method === "draw" ? " • жребий" : "") +
          (v.config?.anonymousVote===false&&Array.isArray(r.openBallots)?'<details class="journal-open-votes"><summary>Кто за кого голосовал</summary><ul>'+r.openBallots.map(b=>'<li>'+nameOf(b.voterId)+' → '+nameOf(b.targetId)+'</li>').join('')+'</ul></details>':'')+
          "</article>",
      ),
    ) +
    join(
      v.abilityEvents.map(
        (ev) =>
          "<article>" +
          tag("Раунд " + ev.round) +
          nameOf(ev.playerId) +
          " • " +
          esc(ev.title) +
          "</article>",
      ),
    ) +
    (!v.results.length && !v.abilityEvents.length
      ? "<p>Здесь появятся итоги голосований и применения спецкарт.</p>"
      : "")
  );
}
function dossier(p) {
  let rest = v.categories.filter(
    (c) => !p.revealed.some((k) => k.categoryId === c.id),
  );
  return (
    "<details><summary>" +
    row(p, art(p.alive ? "sys09" : "sys14")) +
    "</summary>" +
    cards(p.revealed) +
    join(
      rest.map(
        (c, i) =>
          '<div class="row">' +
          art("sys10") +
          esc(c.title) +
          art(i % 2 ? "stamp07" : "stamp08", "redact") +
          "</div>",
      ),
    ) +
    "</details>"
  );
}
function handles() {
  const next =
    ph === "final"
      ? "badge12"
      : ph === "elimination"
        ? "prop08"
        : ph === "round"
          ? "prop10"
          : ph === "intro"
            ? "badge11"
            : "w08";
  return art(next);
}
function honours() {
  const all=v.highlights||[];
  const max=Math.max(0,...all.map(x=>x.applause));
  const winners=all.filter(x=>x.applause===max);
  if(max>0&&winners.length===1)return tag(art("badge01")+"Аплодисменты • "+nameOf(winners[0].playerId)+" × "+max);
  const trust=Math.max(0,...all.map(x=>x.firstPicks));const trusted=all.filter(x=>x.firstPicks===trust);
  if(trust>0&&trusted.length===1)return tag(art("badge06")+"Доверие в начале • "+nameOf(trusted[0].playerId)+" × "+trust);
  return ""; // A tied result is not an invented individual award.
}
function handbook() {
  const groups = [
    [
      "p",
      "Профессии",
      "Назови конкретную задачу в убежище. Кто поможет тебе с ней?",
      "Медицина|Механика|Сварка|Земледелие|Кухня|Электроника|Фармация|Радиосвязь|Обучение|Строительство|Пожарная охрана|Биология|Геология|Транспорт|Психология|Спасательные работы",
    ],
    [
      "h",
      "Здоровье",
      "Что тебе понадобится на время изоляции? Кто из группы сможет помочь?",
      "Сердце|Астма|Очки|Мигрень|Травмы|Температура|Аллергия|Зубы|Спина|Лекарства|Зрение|Слух|Боязнь пауков|Замкнутые пространства|Ночной отдых|Инъекции",
    ],
    [
      "b",
      "Багаж",
      "Предложи два применения своего предмета. С чем его можно объединить?",
      "Топор|Фонарь|Рация|Бинокль|Компас|Спички|Спальный мешок|Нож|Консервы|Канистра|Фляга|Семена|Медицинский справочник|Карта|Верёвка|Аккумулятор",
    ],
    [
      "r",
      "Убежище",
      "Что в убежище нужно группе прямо сейчас? Какое оборудование ты сможешь обслуживать?",
      "Туалет|Душ|Плита|Кровати|Вентиляция|Генератор|Ферма|Арсенал|Аптечка|Грызуны|Плесень|Утечка|Ремонт|Защита дыхания|Компьютер|Пожар",
    ],
  ];
  return (
    title("Как играть") +
    '<article class="guide">Пять раундов. Сначала открой профессию, потом каждый круг выбирай одну закрытую карту. Объясни, чем пригодишься. Во время обсуждения можно сыграть спецкарту. Когда все готовы, группа переходит дальше. В голосовании выбери, кого оставить снаружи.</article>' +
    tag("Вопрос из зала") +
    "<p>Во время чужой речи выбери один вопрос. Самый популярный увидят все. Выступающий может нажать «Беру вопрос» и ответить вслух.</p>" +
    tag("Лагерь на поверхности") +
    "<p>После изгнания твой вопрос получает два очка поддержки. Во время обсуждения сделай личный прогноз на следующее изгнание. За каждое попадание получишь очко. В финале узнаем, у кого лучшее чутьё. Правила самого голосования не меняются.</p>" +
    tag("Как защитить свою кандидатуру") +
    "<p>Примеры аргументов. Используй только то, что есть на твоих картах и в бункере.</p>" +
    join(
      groups.map(
        ([key, label, hint, items]) =>
          "<details><summary>" +
          art(key + "01") +
          label +
          "</summary><p>" +
          hint +
          '</p><div class="helpgrid">' +
          join(
            items
              .split("|")
              .map((x, i) => "<div>" + art(key + num(i + 1)) + x + "</div>"),
          ) +
          "</div></details>",
      ),
    )
  );
}
function threatIcon(id) {
  if (["01", "03", "04", "23"].includes(id)) return art("badge09");
  if (["02", "15", "26", "30"].includes(id)) return art("badge08");
  return incident(id);
}
function patch(c) {
  if(c?.categoryId!=="profession")return "";
  return /врач|фельдшер|медсестр/i.test(c.text||"")?art("badge03"):/инженер|электрик|механик|сантех/i.test(c.text||"")?art("badge04"):"";
}
