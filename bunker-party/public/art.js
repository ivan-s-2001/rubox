// Every existing visual retains its exact relative filename. Only the root
// changes between the neutral and seasonal sets, including CSS-relative art.
let seasonalArt=false,seasonCatalog=null;
const themeAsset=path=>seasonalArt&&/^(?:a\/)?[\w-]+\.(?:webp|png)$/.test(path)?'new/'+path:path;
function setSeasonTheme(enabled,catalog=null){
  seasonalArt=enabled===true;seasonCatalog=seasonalArt?catalog:null;
  const prefix=seasonalArt?'/new/':'/';
  for(const name of ['style','phone']){const link=document.getElementById('theme-'+name);if(link&&link.getAttribute('href')!==prefix+name+'.css')link.setAttribute('href',prefix+name+'.css');}
  const favicon=document.getElementById('theme-icon');if(favicon&&favicon.getAttribute('href')!==prefix+'a/c08.png')favicon.setAttribute('href',prefix+'a/c08.png');
  document.body.dataset.theme=seasonalArt?'new-year':'neutral';
}
const artPath = (k) => themeAsset("a/" + k + ".webp");
const winterStory=id=>seasonCatalog?.scenarios?.[id];
function scenarioDisplayId(id){return /^ny\d{2}$/.test(id)?id.slice(2):id;}
function scenarioTitle(id){return winterStory(id)?.title??titles[+id-1]??'';}
function scenarioPicture(id){return themeAsset(winterStory(id)?.art??(Number.isFinite(+id)?(+id-1)+'.webp':'a/bg_catastrophe_wasteland.webp'));}
function scenarioWordmark(id,cls,title=scenarioTitle(id)){
  const story=winterStory(id);
  if(story?.logoBakedTitle&&story.logo)return art(story.logo,cls,title);
  if(story)return '<span class="'+cls+' winter-text-wordmark'+(story.logo?' winter-sign-wordmark':'')+'">'+(story.logo?art(story.logo,'winter-sign-art',''):'')+'<strong>'+esc(title)+'</strong></span>';
  return art('logo'+id,cls,title);
}
function art(k, cls = "glyph", alt = "") {
  return (
    '<img class="' + cls + '" src="' + artPath(k) + '" alt="' + esc(alt) + '">'
  );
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
];
function reaction(x) {
  let i = rx.indexOf(x);
  return i < 0 ? esc(x) : art("rx" + num(i + 1), "reaction", x);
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
const categoryImages = Object.freeze({ profession: "prop04.webp", biology: "c02.png", health: "c03.png", hobby: "c04.png", baggage: "c05.png", inventory: "c05.png", fact: "c06.png", phobia: "c03.png" });
function cardImage(c) {
  const id = typeof c.id === "string" ? c.id.split(":").at(-1) : "";
  const seasonal=seasonCatalog?.cards?.[id];
  if(seasonal&&seasonal.category===c.categoryId)return seasonal.image;
  const exact = Object.hasOwn(cardIllustrations, id) ? cardIllustrations[id] : null;
  if (exact && typeof c.text === "string" && exact.fingerprint === cardFingerprint(c.text) && exact.category === c.categoryId) return exact.image;
  return Object.hasOwn(categoryImages, c.categoryId) ? categoryImages[c.categoryId] : "c06.png";
}
function cardArt(c) {
  return '<img alt="" class="ico atlas-illustration" src="' + themeAsset('a/'+cardImage(c)) + '">';
}
function trait(n, cls = "glyph") {
  return '<img class="' + cls + '" src="' + themeAsset('a/c'+num(n)+'.png') + '">';
}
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
  const story=winterStory(n);if(story)return art(story.incident||"cat05");
  return art(
    "cat" +
      num(
        [
          10, 1, 15, 7, 5, 15, 15, 13, 8, 13, 9, 3, 4, 6, 5, 8, 11, 16, 8, 15,
          14, 9, 16, 8, 2, 12, 6, 15, 3, 12,
        ][+n - 1],
      ),
  );
}
function chooseStory() {
  show(
    title("Катастрофа") +
      btn("choose:", "Случайная", "wide gold") +
      '<div class="posters">' +
      join(
        (v.scenarioOptions??[]).map(id=>btn("choose:"+id,winterStory(id)?scenarioWordmark(id,"wordmark"):scenarioWordmark(id,"wordmark")+esc(scenarioTitle(id)))),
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
  if (c.categoryId !== "profession") return "";
  let k = cardImage(c).replace(/\.webp$/, "");
  return ["p01", "p07"].includes(k)
    ? art("badge03")
    : ["p02", "p03", "p06", "p10"].includes(k)
      ? art("badge04")
      : "";
}
