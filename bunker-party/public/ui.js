const $ = (q) => document.querySelector(q),
  esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;"),
  num = (n) => String(n).padStart(2, "0"),
  assets = window.files || {},
  img = (k) => assets[k] || k,
  photo = (n, c = "") =>
    '<img class="pic ' + c + '" src="' + img("a/" + num(n) + ".png") + '">',
  icon = cardArt;
const main = $("main"),
  modal = $("dialog"),
  screenTV = location.pathname === "/tv",
  btn = (k, t, c = "", off = false) =>
    '<button data-key="' +
    k +
    '" class="' +
    c +
    '" ' +
    (off ? "disabled" : "") +
    ">" +
    t +
    "</button>",
  tag = (t) => "<small>" + t + "</small>",
  title = (t) => "<h2>" + t + "</h2>",
  join = (a) => a.join(""),
  logo = '<b class="brand"><i>☢</i> RU<span>BOX</span></b>';
let v,
  me,
  boss,
  ph,
  ps,
  sc,
  chosen = "",
  av = 1,
  busy = false,
  tab = "",
  offset = 0,
  toastTimer,
  network = 0,
  draft = "",
  seq = 0;
function note(t) {
  $("#toast").textContent = t;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").textContent = ""), 3200);
}
const person = (id) => v.roster.find((p) => p.id === id) || {},
  nameOf = (id) => esc(person(id).name),
  avatar = (id) => photo(person(id).avatar || 1),
  ready = (id) => ps.find((p) => p.id === id)?.ready;
function lineup(list, sub = () => "", cls = "") {
  return (
    '<div class="line ' +
    cls +
    '" style="--cols:' +
    Math.min(8, list.length > 8 ? Math.ceil(list.length / 2) : list.length) +
    '">' +
    join(
      list.map(
        (p, i) =>
          '<div class="passport" style="--r:' +
          [-4, 2, -2, 4, -3, 3, 1, -1][i % 8] +
          'deg">' +
          '<div class="portrait">' +
          avatar(p.id) +
          (p.id === v.leader ? art("badge02", "crest") : "") +
          "</div>" +
          "<strong>" +
          nameOf(p.id) +
          "</strong>" +
          tag(sub(p)) +
          "</div>",
      ),
    ) +
    "</div>"
  );
}
function show(t) {
  modal.innerHTML = btn("close", "×", "close") + t;
  modal.showModal();
  modal.scrollTop = 0;
}
function info() {
  return (
    title(threatIcon(sc.id) + esc(sc.title)) +
    "<p>" +
    esc(sc.description) +
    "</p><h3>" +
    esc(sc.shelter) +
    "</h3>" +
    join(
      v.discoveries.map(
        (d, i) => "<p>" + tag("Раунд " + (i + 1)) + sheet(d) + "</p>",
      ),
    )
  );
}
function row(p, x = "") {
  return (
    '<div class="row">' +
    avatar(p.id) +
    "<b>" +
    nameOf(p.id) +
    "</b>" +
    x +
    "</div>"
  );
}
function settings() {
  return (
    title(art("w05") + "Настройки") +
    join(
      Object.entries({
        campVotes: "Голос изгнанных",
        secret: "Секретные комнаты",
        risk: "Угрозы",
        damage: "Повреждения",
        pace: "Быстрый режим",
        specialMode: "Только способности",
      }).map(([k, t]) =>
        btn(
          "set:" + k,
          t +
            "　" +
            art(
              [true, "fast", "abilities"].includes(v.config[k]) ? "w02" : "w03",
            ),
          "wide",
        ),
      ),
    ) +
    "<p>Изменения сбросят готовность.</p>" +
    manage()
  );
}
function manage() {
  return (
    "<h3>Передать ведение</h3>" +
    join(
      v.roster
        .filter((p) => p.id !== v.mine)
        .map((p) =>
          row(
            p,
            btn("transfer:" + p.id, "Передать") +
              (ph === "lobby"
                ? btn(
                    "kick:" + p.id,
                    art("sys16", "glyph", "Удалить"),
                    "danger",
                  )
                : ""),
          ),
        ),
    )
  );
}
function lobbyUI() {
  if (v.tv)
    return (
      '<section class="home"><div><div class="stripe">ПРОТОКОЛ ВЫЖИВАНИЯ</div><h1>БУНКЕР</h1>' +
      tag(
        art("sys04") +
          "Лобби　 /　<span class=counter>" +
          num(ps.length) +
          "</span>" +
          " ИЗ 16　 •　 от 4 игроков",
      ) +
      "</div>" +
      ('<aside><img src="/qr' +
        network +
        '"><b>Войти в игру</b>' +
        esc(v.urls[network]?.replace("http://", "")) +
        "</aside>") +
      "</section>" +
      (ps.length
        ? lineup(
            ps,
            (p) =>
              (v.leader === p.id ? "★ " : "") +
              (p.ready ? "✓ Готов" : "Ожидание"),
            ps.length > 8 ? "many" : "",
          )
        : "<h3>Сканируйте QR-код камерой телефона в той же сети Wi-Fi</h3>") +
      "<footer>" +
      tag(
        art(
          ps.length >= 4 && ps.every((p) => p.ready)
            ? "lamp_green_caged"
            : "bulb_tungsten_off",
        ) +
          "Готовы　" +
          ps.filter((p) => p.ready).length +
          " / " +
          ps.length,
      ) +
      '<div class="hazard"></div>' +
      tag("RuBox　 /　 01") +
      "</footer>"
    );
  if (!v.mine) {
    if (ps.some((p) => p.avatar === av))
      av = Array.from({ length: 16 }, (_, i) => i + 1).find(
        (n) => !ps.some((p) => p.avatar === n),
      );
    return (
      "<h1>БУНКЕР</h1>" +
      tag(art("sys05") + "Выбери портрет") +
      '<div class="pick">' +
      join(
        Array.from({ length: 16 }, (_, i) =>
          btn(
            "av:" + (i + 1),
            photo(i + 1),
            av === i + 1 ? "sel" : "",
            ps.some((p) => p.avatar === i + 1),
          ),
        ),
      ) +
      '</div><input maxlength="20" placeholder="Твоё имя" value="' +
      esc(draft) +
      '">' +
      btn("join", "Войти в бункер", "gold wide", !av)
    );
  }
  return (
    tag(art("sys06") + "Лобби   /   " + ps.length + " из 16") +
    title("Бункер") +
    join(
      ps.map((p) =>
        row(
          p,
          tag(
            (v.leader === p.id ? art("sys11") : "") +
              art(p.ready ? "bulb_green" : "bulb_off") +
              (p.ready ? "готов" : "…"),
          ),
        ),
      ),
    ) +
    btn(
      "ready",
      art(ready(v.mine) ? "w07" : "w06") +
        (ready(v.mine) ? "Отменить готовность" : "Я готов"),
      "wide " + (!ready(v.mine) ? "gold" : ""),
    ) +
    (boss
      ? btn(
          "stories",
          chosen
            ? incident(chosen) + esc(titles[+chosen - 1])
            : art("sys12") + "Случайная катастрофа",
          "wide",
        ) +
        btn("settings", art("sys08") + "Настройки партии", "wide") +
        btn(
          "start",
          "Начать игру →",
          "wide gold",
          ps.length < 4 || ps.some((p) => !p.ready),
        )
      : "") +
    btn("help", art("sys05") + "Как играть", "wide")
  );
}
function cards(cs, play = false) {
  return join(
    cs.map((c) => {
      let ok =
        play &&
        me.canReveal &&
        !c.revealed &&
        (v.round !== 1 || c.categoryId === "profession");
      let text =
        icon(c) +
        "<div>" +
        tag(
          esc(c.title) + (c.revealed ? "　✓" : "") + (ok ? "　ОТКРЫТЬ →" : ""),
        ) +
        "<b>" +
        esc(c.text) +
        "</b></div>";
      return ok
        ? btn("reveal:" + c.id, text, "row open")
        : '<div class="row">' + text + "</div>";
    }),
  );
}
function hand() {
  const a = me.ability || me.goal;
  return (
    cards(me.cards, true) +
    (a
      ? "<article>" +
        art(me.goal ? "prop09" : "badge07", "special") +
        art("stamp04", "classified") +
        tag(me.goal ? "Личная цель" : a.used ? "Использовано" : "Спецкарта") +
        "<h3>" +
        esc(a.title) +
        "</h3>" +
        esc(a.description) +
        (a.canUse
          ? '<select id="power">' +
            join(
              a.options.map(
                (o, i) =>
                  '<option value="' +
                  i +
                  '">' +
                  (o.targetId
                    ? nameOf(o.targetId) +
                      " · " +
                      esc(
                        v.categories.find((c) => c.id === o.categoryId)?.title,
                      )
                    : "Удвоить голос") +
                  "</option>",
              ),
            ) +
            "</select>" +
            btn("ability", trait(7) + "Применить", "gold wide")
          : "") +
        (a.inspected ? cards([a.inspected.card]) : "") +
        "</article>"
      : "")
  );
}
function summary() {
  return (
    '<div class="grid ' +
    (ps.length > 8 ? "dense" : "") +
    '">' +
    join(
      ps
        .filter((p) => p.alive)
        .map((p) => {
          let cs = v.roundCards
            .filter((c) => c.playerId === p.id)
            .map((c) => c.card);
          return (
            '<div class="summary">' +
            avatar(p.id) +
            "<div>" +
            tag(nameOf(p.id) + (p.ready ? "　✓" : "")) +
            join(cs.map((c) => "<div>" + icon(c) + esc(c.text) + "</div>")) +
            "</div></div>"
          );
        }),
    ) +
    "</div>"
  );
}
const labels = {
  catastrophe: "Катастрофа",
  shelter: "Убежище",
  briefing: "Задача группы",
  round: "Новый раунд",
  reveal: "Раскрытие",
  discussion: "Обсуждение",
  vote: "Голосование",
  defense: "Последнее слово",
  runoff: "Переголосование",
  elimination: "Решение группы",
  threat: "Последнее испытание",
  final: "Итоги партии",
};
function stage() {
  const a = v.activeId,
    r = v.result,
    e = r?.eliminatedId,
    ids = v.phase === "defense" ? r.tiedIds : v.candidates;
  switch (ph) {
    case "intro":
      return v.introBeat === "catastrophe"
        ? poster()
        : v.introBeat === "shelter"
          ? title(art("badge11") + "Бункер № " + sc.id) + shelter()
          : title(art("prop07") + "Мест всего " + v.capacity) +
            "<p>В первом раунде откройте профессию. Затем каждый круг выбирайте по одной карте и убеждайте остальных оставить вас в бункере.</p>" +
            tag(trait(15) + "Изгнания по раундам　" + v.schedule.join("　/　"));
    case "round":
      return (
        title(
          (v.round === 3
            ? trait(10)
            : art(
                v.discoveries.at(-1).startsWith("Секрет") ? "prop06" : "prop10",
              )) +
            "Раунд " +
            num(v.round),
        ) +
        sheet(v.discoveries.at(-1)) +
        tag(
          v.hasVote
            ? "Изгнаний в раунде　" + v.schedule[v.round - 1]
            : "Без изгнаний",
        )
      );
    case "reveal":
      return (
        '<div class="focus">' +
        avatar(a) +
        "<div>" +
        tag(art("sys03") + (v.mine === a ? "Твой ход" : nameOf(a))) +
        (v.speakerStage === "speaking" && v.lastRevealed
          ? title(esc(v.lastRevealed.card.text)) +
            tag(
              patch(v.lastRevealed.card) +
                icon(v.lastRevealed.card) +
                esc(v.lastRevealed.card.title),
            ) +
            art("stamp05", "seal")
          : title(
              v.speakerStage === "speaking"
                ? "Все карты открыты"
                : v.round === 1
                  ? "Профессия"
                  : "Выбор карты",
            )) +
        '</div></div><div id="emoji"></div>' +
        (me?.canDone
          ? btn("done", art("sys15") + "Завершить речь", "wide gold")
          : me && v.speakerStage === "speaking"
            ? '<div class="emotes">' +
              join(rx.map((x) => btn("react:" + x, reaction(x)))) +
              "</div>"
            : "")
      );
    case "discussion":
      return (
        title(art("prop04") + "Обсуждение") +
        tag(
          v.hasVote
            ? "Голосование " + v.ballot + " из " + v.schedule[v.round - 1]
            : "Без голосования",
        ) +
        (me?.canReady
          ? btn(
              "ready",
              ready(v.mine)
                ? "Отменить готовность"
                : v.hasVote
                  ? "Готов голосовать"
                  : "Готов продолжать",
              "wide gold",
            )
          : "") +
        (v.lastAbility?.round === v.round
          ? "<p>" +
            nameOf(v.lastAbility.playerId) +
            " • " +
            esc(v.lastAbility.title) +
            "</p>"
          : "") +
        summary() +
        (me && v.round === 1
          ? btn("impression", "Кому доверяешь?", "wide")
          : "")
      );
    case "defense":
    case "vote":
    case "runoff":
      return (
        title(
          (ph === "defense"
            ? art("badge10")
            : ph === "runoff"
              ? art("stamp03", "verdict")
              : art("prop01")) +
            (ph === "defense"
              ? "Ничья"
              : ph === "runoff"
                ? "Повторный выбор"
                : "Кого изгнать?"),
        ) +
        (ph === "defense" ? "<p>У кандидатов есть последнее слово.</p>" : "") +
        (me?.canVote
          ? join(
              ids
                .filter((id) => id !== v.mine)
                .map((id) =>
                  row(
                    { id },
                    btn("vote:" + id, art("w01") + "Изгнать", "danger"),
                  ),
                ),
            )
          : lineup(
              ps.filter((p) => ids.includes(p.id)),
              (p) =>
                ph === "defense"
                  ? r.counts[p.id] + " гол."
                  : p.ready
                    ? "✓"
                    : "",
              ids.length > 8 ? "many" : "",
            ) + (me?.voteTargetId ? tag(art("prop02") + "Голос принят") : ""))
      );
    case "elimination":
      return (
        '<div class="focus">' +
        avatar(e) +
        "<div>" +
        art("stamp01", "verdict") +
        tag(r.method === "draw" ? "Решил жребий" : "Уходит на поверхность") +
        title(nameOf(e)) +
        "</div></div><p>" +
        Object.entries(r.counts)
          .map(([id, n]) => nameOf(id) + " · " + n)
          .join("　 ") +
        "</p>"
      );
    case "threat":
      return (
        title(art("alarm_siren_red_caged") + "Последний совет") +
        "<p>" +
        esc(sc.finalChallenge) +
        "</p>" +
        (me?.canAdvise
          ? '<textarea maxlength="240" placeholder="Как поступить группе?">' +
            esc(draft) +
            "</textarea>" +
            btn("advice", "Отправить совет", "gold wide")
          : "")
      );
    case "final":
      return (
        title(art("badge12") + "В бункере" + art("stamp02", "verdict")) +
        honours() +
        lineup(
          ps.filter((p) => p.alive),
          () => "✓ внутри",
        ) +
        "<p>На поверхности　" +
        ps
          .filter((p) => !p.alive)
          .map((p) => nameOf(p.id))
          .join(" · ") +
        "</p>" +
        join(
          v.goalResults.map((g) =>
            tag(
              nameOf(g.playerId) +
                " • " +
                esc(g.title) +
                (g.achieved ? " ✓" : " ×"),
            ),
          ),
        ) +
        (me
          ? join(
              v.highlights.map(
                (h) =>
                  "<article>" +
                  tag(
                    nameOf(h.playerId) +
                      "　👏 " +
                      h.applause +
                      "　 Голосов против " +
                      h.votesAgainst,
                  ) +
                  esc(v.advice[h.playerId]) +
                  "</article>",
              ),
            )
          : "")
      );
  }
}
function controls() {
  return (
    (ph === "final"
      ? btn("lobby", art("sys13") + "В лобби", "gold wide")
      : btn(
          "advance",
          handles() +
            (ph === "reveal" && v.speakerStage === "choose"
              ? "Открыть за игрока"
              : ph === "vote" || ph === "runoff"
                ? "Завершить голосование"
                : ph === "threat"
                  ? "Показать итог"
                  : "Дальше"),
          "wide " +
            (["intro", "round", "elimination", "defense"].includes(ph)
              ? "gold"
              : ""),
          v.paused,
        )) +
    (v.deadline || v.paused
      ? btn(
          v.paused ? "resume" : "pause",
          art(v.paused ? "bulb_green" : "bulb_amber") +
            (v.paused ? "Продолжить" : "Пауза"),
          "wide",
        )
      : "") +
    btn("manage", "Передать ведение", "wide")
  );
}
function render() {
  ph = v.phase;
  ps = v.players || v.roster;
  me = v.me;
  boss = v.mine && v.mine === v.leader;
  sc = v.scenario;
  document.body.className = (v.tv ? "tv" : "phone") + " " + ph;
  const bg = sceneArt();
  if ($("#scene").dataset.id !== bg) {
    $("#scene").style.backgroundImage = 'url("' + bg + '")';
    $("#scene").dataset.id = bg;
  }
  document.body.dataset.beat = v.introBeat || "";
  let header =
    "<header>" +
    logo +
    tag(ph === "lobby" ? "Зона сбора" : labels[v.introBeat || ph]) +
    (v.tv
      ? tag(
          ph === "lobby"
            ? art("bulb_tungsten_on") + "В эфире"
            : art(
                v.paused
                  ? "bulb_red"
                  : ph === "vote"
                    ? "bulb_amber"
                    : "bulb_green",
              ) +
                "Раунд　<span class=counter>" +
                num(v.round) +
                "</span> / 5",
        )
      : v.mine
        ? "<b>" + nameOf(v.mine) + (boss ? art("sys11") : "") + "</b>"
        : "") +
    (!v.tv ? ear() : "") +
    "</header>";
  if (!v.tv && ph !== "lobby" && !me) {
    main.innerHTML =
      header + title("Игра уже идёт") + "Дождитесь следующей партии.";
    return;
  }
  let body = "";
  if (ph === "lobby") body = lobbyUI();
  else {
    let stat =
      tag(
        ["discussion", "threat", "vote", "runoff"].includes(ph)
          ? (ph === "discussion" ? "Готовы" : "Ответы") +
              "　" +
              v.submitted +
              " / " +
              v.eligible
          : "В отборе　" + ps.filter((p) => p.alive).length + " / " + ps.length,
      ) + '<b id="timer"></b>';
    let brief =
      esc(sc.title) +
      "　 /　 " +
      "Мест " +
      v.capacity +
      (sc.shelter
        ? "　·　" + esc(sc.shelter.split(". ").slice(1, 2).join(""))
        : "");
    if (v.tv)
      body =
        '<section class="story">' +
        stage() +
        "</section><footer>" +
        tag(incident(sc.id) + brief) +
        stat +
        "</footer>";
    else
      body =
        btn("info", incident(sc.id) + brief + "　ⓘ", "brief") +
        '<div class="status">' +
        stat +
        "</div>" +
        (me.alive
          ? ""
          : tag(
              art("sys14") + "Лагерь на поверхности" + art("stamp09", "seal"),
            )) +
        stage() +
        (me.canReveal ? hand() : "") +
        (me.cards.length
          ? "<nav>" +
            btn("hand", art("prop04") + "Мои карты") +
            btn("list", art("sys06") + "Игроки") +
            btn("info", trait(8) + "Бункер") +
            btn("journal", trait(15) + "Журнал") +
            "</nav>"
          : "") +
        (boss
          ? '<div class="host">' +
            tag(art("badge05") + "Ведущий") +
            controls() +
            "</div>"
          : "");
  }
  main.innerHTML = header + body;
  if (
    v.tv &&
    ph !== "lobby" &&
    ["discussion", "vote", "runoff", "threat"].includes(ph)
  ) {
    const meter = document.createElement("div");
    meter.className = "progress";
    meter.innerHTML =
      '<div style="width:' + (100 * v.submitted) / v.eligible + '%"></div>';
    main.querySelector("footer").before(meter);
  }

  adjustTV();
  clock();
}
function clock() {
  if (!v) return;
  const now = Date.now() + offset;
  if (v.tv && ph === "lobby" && v.urls?.length > 1) {
    let i = Math.floor(now / 15000) % v.urls.length;
    if (i !== network) {
      network = i;
      render();
      return;
    }
  }
  if ($("#timer"))
    $("#timer").innerHTML = v.paused
      ? art("sys07") + "Пауза"
      : v.deadline
        ? '<span class="dial"><img src="a/timer_hand_red.webp" style="transform:rotate(' +
          (360 -
            (360 * Math.max(0, v.deadline - now)) /
              (ph === "discussion"
                ? 3000
                : v.config.pace === "fast"
                  ? 20000
                  : 30000)) +
          'deg)"></span>' +
          Math.max(0, Math.ceil((v.deadline - now) / 1000)) +
          " сек"
        : "";
  if ($("#emoji"))
    $("#emoji").innerHTML = v.reactions
      .filter((r) => now - r.at < 3800)
      .map((r) => reaction(r.emoji))
      .join(" ");
}
async function request(action) {
  if (busy && !action) return;
  let n = ++seq;
  try {
    if (action) busy = true;
    let data;
    {
      let res = await fetch("/api" + (!action && v ? "?" + v.stamp : ""), {
        method: action ? "POST" : "GET",
        headers: { "X-Screen": screenTV ? "tv" : "mobile" },
        body: action ? JSON.stringify(action) : undefined,
      });
      if (res.status === 204) return;
      data = await res.json();
      if (data.error) throw Error(data.error);
    }
    if (n !== seq || !data) return;
    if (
      v?.phaseId !== data.phaseId ||
      v?.mine !== data.mine ||
      v?.leader !== data.leader ||
      action ||
      v?.abilityEvents?.length !== data.abilityEvents?.length
    ) {
      modal.close();
      if (v?.phaseId !== data.phaseId || action?.type === "join") draft = "";
      if (v?.phaseId !== data.phaseId || v?.mine !== data.mine)
        window.scrollTo(0, 0);
    }
    if (
      v &&
      v.phaseId !== data.phaseId &&
      (data.me?.canReveal || data.me?.canVote || data.phase === "discussion")
    )
      cue();
    offset = data.clock - Date.now();
    v = data;
    render();
  } catch (e) {
    note(e.message);
    console.warn(e);
  } finally {
    if (action) busy = false;
  }
}
document.oninput = (e) => {
  if (e.target.matches("input,textarea")) draft = e.target.value;
  if (e.target.id === "scenario") chosen = e.target.value;
};
document.onclick = (e) => {
  let b = e.target.closest("button[data-key]");
  if (!b || busy) return;
  let [type, ...xs] = b.dataset.key.split(":"),
    x = xs.join(":"),
    a = { type, phaseId: v.phaseId };
  switch (type) {
    case "help":
      return show(handbook());
    case "journal":
      return show(journal());
    case "sound":
      audioCtx ??= new AudioContext();
      audioCtx.resume();
      sound = !sound;
      cue();
      return render();
    case "stories":
      return chooseStory();
    case "choose":
      chosen = x;
      modal.close();
      return render();
    case "close":
      return modal.close();
    case "av":
      av = +x;
      return render();
    case "join":
      a.value = draft;
      a.avatar = av;
      break;
    case "settings":
      return show(settings());
    case "manage":
      return show(manage());
    case "info":
      return show(info());
    case "hand":
      return show(title(art("prop05") + "Мои карты") + hand());
    case "list":
      return show(title(art("badge06")+"Игроки") + join(ps.map(dossier)));
    case "set":
      a.type = "settings";
      a.value = {
        [x]:
          x === "pace"
            ? v.config.pace === "fast"
              ? "standard"
              : "fast"
            : x === "specialMode"
              ? v.config.specialMode === "mixed"
                ? "abilities"
                : "mixed"
              : !v.config[x],
      };
      break;
    case "ready":
      a.value = !ready(v.mine);
      break;
    case "start":
      a.scenarioId = chosen || undefined;
      break;
    case "reveal":
      if (
        !confirm(
          "Раскрыть карту «" + me.cards.find((c) => c.id === x).text + "»?",
        )
      )
        return;
      a.cardId = x;
      break;
    case "react":
      a.value = x;
      break;
    case "impression":
      if (!x)
        return show(
          title("Кому доверяешь?") +
            join(
              ps
                .filter((p) => p.id !== v.mine)
                .map((p) => row(p, btn("impression:" + p.id, "Выбрать"))),
            ),
        );
      a.targetId = x;
      note("Выбор сохранён");
      break;
    case "kick":
    case "transfer":
    case "vote":
      if (
        !confirm(
          {
            vote: "Голос против",
            kick: "Удалить из лобби",
            transfer: "Передать ведение игроку",
          }[type] +
            " «" +
            person(x).name +
            "»?",
        )
      )
        return;
      a.targetId = x;
      break;
    case "ability":
      if (!confirm("Потратить спецкарту?")) return;
      Object.assign(a, me.ability.options[+$("#power").value], {
        confirm: true,
      });
      break;
    case "advice":
      a.value = draft;
      break;
    case "advance":
      if (
        (ph === "discussion" && v.submitted < v.quorum) ||
        ["vote", "runoff", "threat"].includes(ph) ||
        (ph === "reveal" && v.speakerStage === "choose")
      ) {
        if (
          !confirm(
            ph === "reveal"
              ? "Автоматически раскрыть карту за игрока?"
              : "Завершить этап досрочно?",
          )
        )
          return;
        a.confirm = true;
      }
      break;
  }
  request(a);
};
setInterval(clock, 250);
setInterval(() => request(), 550);
request();

function adjustTV() {
  if (!v?.tv) return;
  main.style.zoom = "";
  main.style.minHeight = "100vh";
  if (main.offsetHeight > innerHeight + 2) {
    let scale = Math.min(1, (innerHeight - 4) / main.offsetHeight);
    main.style.zoom = scale;
    main.style.minHeight = 100 / scale + "vh";
  }
}
window.addEventListener("resize", adjustTV);
document.fonts.ready.then(adjustTV);
main.addEventListener(
  "load",
  (e) => {
    if (e.target.tagName === "IMG") adjustTV();
  },
  true,
);
