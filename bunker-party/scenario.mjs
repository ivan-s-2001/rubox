import winterChallenges from "./winter-challenges.json" with {type:"json"};
import sc from "./sc.json" with { type: "json" };
import {winterScenarios,winterScenarioIds,winterReplacedScenarioIds} from "./winter.mjs";
import {adultScenarioVariants} from "./adult-content.mjs";
import { rng, hash } from "./rules.ts";
import {familyDescriptions,familyScenarioIds,familySecretRooms,familyRooms,familyRisks} from "./audience.mjs";
export function scenario(n, seed, scenarioId, options = {}) {
  const random = rng(hash("shelter:" + seed));
  const source=options.newYear?[...sc,...winterScenarios]:sc;
  const isWinter=i=>i>=sc.length;
  let pool =
    "Арсенал|Герметичный изолятор|Запас медикаментов|Учебный центр|Инструментальная мастерская|Бар|Кинозал|Прачечная|Склад электроники|Тренажёрный зал|Гидропонная ферма|Химическая лаборатория|Четыре мотоцикла с топливом|Шахтёрское снаряжение|Операционная с роботом|Массажный кабинет|Зал медитации|Комната для интимных игр|Пост видеонаблюдения|Бассейн с имитацией солнца|Коллекция аниме|Компьютерный клуб|Архив сети с 2015 года|Выход в городские тоннели|Цех 3D-печати|Сервер с ИИ и ограниченным доступом|Разведывательные дроны|Подземная часовня|VR-зал на четверых|Кухня с роботами|Столярная мастерская|Кузница|Пивоварня|Синтезатор медикаментов|Искусственное звёздное небо|Зал единоборств|Студия звукозаписи|Ферма съедобных насекомых|Радиостанция|Пульт защитных турелей|Криокамера|Ремонтная станция|Спасательное снаряжение|Гараж с амфибией|Стоматологический робот|Пункт переливания крови".split(
      "|",
    );
  const family=options.audience==="family";
  if(family)pool=pool.filter(x=>familyRooms.has(x));
  const farms =
    "Гидропонная ферма|Грибная ферма|Ферма съедобных насекомых|Аквапоника|Рыбная ферма|Картофельная ферма|Аэропонная ферма|Теплица с подсветкой|Вертикальная овощная ферма|Ферма карликовых злаков|Ферма сверчков|Белковый биореактор|Культивируемое мясо".split(
      "|",
    );
  const base = [
    ["", "", "Туалет", "Компостный туалет"],
    ["", "", "Душ с холодной водой", "Душ с горячей водой", "Общая ванная"],
    ["", "", "Плита и базовая посуда", "Оборудованная кухня"],
    [
      "",
      "",
      "Общая спальня",
      "Матрасы на полу",
      "Спальные капсулы",
      "Отдельные спальни",
    ],
    ["", "", "Очистка воздуха"],
    [
      "",
      "",
      "Дизельный генератор",
      "Солнечные панели и батареи",
      "Геотермальная станция",
    ],
  ];
  const risks =
    "Засорена вентиляция|Нет сменных фильтров для воды|Гнездо ядовитых насекомых|Грибок на стенах|Плесень в помещениях|Разрушается стена|Коррозия труб|Прорыв канализации|Неисправная проводка|Крысы в бункере|Бактерии в питьевой воде|Температура ниже 15 °C|Ложные тревоги|Холодильник работает с перебоями|Клещи в матрасах|Нет внутренних дверей|Трещины на стенах|Через пролом поступает вода|В воздухе споры|Проходы завалены обломками|Промерзает водопровод|Не работает пожаротушение|Змеи в бункере|Семена испорчены".split(
      "|",
    );
  const pick = (a) => a[Math.floor(random() * a.length)],
    int = (a, b) => a + Math.floor(random() * (b - a + 1)),
    sample = (a, n) => {
      let r = [],
        p = [...new Set(a)];
      while (p.length && r.length < n)
        r.push(p.splice(int(0, p.length - 1), 1)[0]);
      return r;
    };
  function term(i) {
    if(isWinter(i))return int(...source[i].duration);
    let [a, b] = sc[i].duration.match(/\d+/g).map(Number);
    return a === 60 ? int(2, 12) : int(a, b) * 12;
  }
  function span(m) {
    let y = Math.floor(m / 12),
      r = m % 12;
    return [
      y
        ? y +
          " " +
          (y % 100 >= 11 && y % 100 <= 14
            ? "лет"
            : y % 10 === 1
              ? "год"
              : [2, 3, 4].includes(y % 10)
                ? "года"
                : "лет")
        : "",
      r ? r + " мес." : "",
    ]
      .filter(Boolean)
      .join(" ");
  }
  function generate(i, n, opt, months = term(i)) {
    let cap = Math.floor(n / 2),
      area = 5 * int(6 * cap, 14 * cap),
      food = Math.max(
        1,
        Math.round(
          (months * (months > 120 ? int(22, 80) : int(55, 125))) / 100,
        ),
      ),
      needs = food < months || months >= 120;
    let rooms = base.map((a, j) => {
      let x = pick(a.slice(2)),
        qty = [0, 1].includes(j)
          ? Math.ceil(cap / 4)
          : j === 3
            ? x === "Отдельные спальни"
              ? cap
              : Math.ceil(cap / 4)
            : 1;
      return x + (qty > 1 ? " × " + qty : "");
    });
    let special = isWinter(i)?(family?source[i].family.secret_rooms:source[i].adult.secret_rooms):family?(familySecretRooms[sc[i].id]||[]):opt.audience==='adult'?(adultScenarioVariants[sc[i].id]?.secret_rooms||sc[i].secret_rooms):sc[i].secret_rooms,
      gear = needs ? [pick(farms)] : [],
      slots = Math.ceil(cap / 3) + (needs ? 1 : 0);
    let hidden = opt.secret
      ? pick(
          (special.length && random() < 0.66 ? special : pool).filter(
            (x) => !gear.includes(x) && !rooms.includes(x),
          ),
        )
      : null;
    let eligible = pool.filter(
      (x) => x !== hidden && !gear.includes(x) && !(needs && farms.includes(x)),
    );
    gear.push(...sample(eligible, slots - gear.length));
    let options = risks.filter(
      (x, k) =>
        (k !== 14 ||
          rooms[3].toLowerCase().includes("матрас") ||
          rooms[3].includes("Общая")) &&
        (k !== 23 || !needs),
    );
    options.push(
      "Высота потолка всего " + int(177, 189) + " см",
      "Радиационный фон в 4 раза выше нормы",
    );
    if (!rooms[3].includes("Матрас") && !rooms[3].includes("Общая"))
      options = options.filter((x) => x !== risks[14]);
    if (rooms[5].includes("Дизель"))
      options.push(
        "Генератор выдаёт " + pick([35, 55, 60, 65, 70]) + "% мощности",
      );
    if(family)options=options.filter(x=>familyRisks.has(x)||x.startsWith("Высота потолка")||x.startsWith("Генератор выдаёт"));
    const groups = [
      [1, 3, 4, 10, 16, 18],
      [8, 11, 13, 16, 25],
      [1, 6, 7, 10, 17, 20],
      [2, 9, 15, 19, 22],
    ];
    const affinity = isWinter(i)?source[i].riskGroup:[
      0, 1, 0, 3, 2, 3, 3, 1, 1, 3, 0, 0, 2, 2, 1, 1, 3, 3, 1, 3, 1, 3, 0, 1, 1,
      1, 3, 2, 0, 1,
    ][i];
    const relevant = groups[affinity]
      .map((k) => risks[k])
      .filter((x) => options.includes(x));
    let amount = opt.risk ? pick([0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 4]) : 0;
    let threats = amount && relevant.length && random() < 0.7 ? [pick(relevant)] : [];
    threats.push(
      ...sample(
        options.filter((x) => !threats.includes(x)),
        amount - threats.length,
      ),
    );

    let broken =
      opt.damage && random() < 0.35
        ? pick(
            [...rooms, ...gear, hidden].filter(
              (x) =>
                x &&
                !(needs && x === gear[0]) &&
                !(needs && x === rooms[5]) &&
                !(
                  x === rooms[5] &&
                  threats.some((y) => y.startsWith("Генератор"))
                ) &&
                !(x === rooms[4] && threats.includes(risks[0])),
            ),
          )
        : null;
    return {
      i,
      n,
      opt,
      months,
      cap,
      area,
      food,
      rooms,
      gear,
      threats,
      hidden,
      broken,
      open: false,
    };
  }

  const replaced=options.newYear?winterReplacedScenarioIds(options.audience??"adult"):[];
  const allowedFamily=options.newYear?[...familyScenarioIds.filter(id=>!replaced.includes(id)),...winterScenarioIds("family")]:familyScenarioIds;
  const allowedAdult=options.newYear?[...sc.map(x=>x.id).filter(id=>!replaced.includes(id)),...winterScenarioIds("adult")]:null;
  const chosenId=scenarioId==null?(family?pick(allowedFamily):allowedAdult?pick(allowedAdult):null):scenarioId;
  const i = chosenId==null ? int(0,source.length-1) : source.findIndex(o=>o.id===chosenId);
  if (i < 0) throw Error("Неизвестный сценарий");
  if(replaced.includes(source[i].id))throw Error("Этот сценарий заменён новогодним");
  if(family&&!allowedFamily.includes(source[i].id))throw Error("Этот сценарий доступен только в режиме 18+");
  const c = source[i],
    s = generate(i, n, { secret: true, risk: true, damage: true, ...options });
  const describe = (a) =>
    a.map((x) => x + (s.broken === x ? " (требуется ремонт)" : "")).join(", ");
  return {
    scenario: {
      id: c.id,
      title: c.title,
      description: isWinter(i)?(family?c.family.intro:c.adult.intro):family?familyDescriptions[c.id]:options.audience==='adult'?(adultScenarioVariants[c.id]?.intro||c.intro):c.intro,
      shelter:
        s.cap +
        (s.cap < 5 ? " места, " : " мест, ") +
        s.area +
        " м². Изоляция — " +
        span(s.months).replace(/\.$/, "") +
        ". Еда на всех — " +
        span(s.food),
      ...(isWinter(i)?{shelterDescription:c.editorial.shelterDescription+" "+c.editorial.hooks[s.food<s.months?"shortage":"reserve"]}:{}),
      threat: s.threats[0] || "Проверка автономности обеих групп",
      finalChallenge: isWinter(i) ? winterChallenges[c.id] :
        "Как группа в убежище и лагерь на поверхности справятся с условиями? Назовите конкретного человека и его ресурс.",
    },
    stages: [
      "Жилой сектор — " + describe(s.rooms.slice(0, 4)),
      s.hidden
        ? "Секретная комната — " + describe([s.hidden])
        : "Инженерный сектор — " + describe(s.rooms.slice(4)),
      "Угрозы — " + (s.threats.join(", ") || "не обнаружены"),
      "Оснащение — " + describe(s.gear),
      s.hidden
        ? "Инженерный сектор — " + describe(s.rooms.slice(4))
        : "Резерв продовольствия — " + span(s.food),
    ],
  };
}
