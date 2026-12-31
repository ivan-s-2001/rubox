import baseSc from "./sc.json" with { type: "json" };
import {adultScenarioVariants} from "./adult-content.mjs";
import { rng, hash } from "./rules.ts";
import {familyDescriptions,familyScenarioIds,familySecretRooms,familyRooms,familyRisks,scenarioIdsFor} from "./audience.mjs";
import {ACTIVE_EXTENSION,approvedPack,customScenario,compatibleShelters,availableCustomScenarios} from "./content/active-catalog.mjs";
// Author-defined catastrophe is a separate generator so that fixed-seed base
// scenarios retain their existing random streams and established room logic.
function authoredScenario(n,seed,story,options,extension){
 const audience=options.audience==='family'?'family':'adult';
 const rngLocal=rng(hash('shelter:'+seed)), pick=a=>a[Math.floor(rngLocal()*a.length)], int=(a,b)=>a+Math.floor(rngLocal()*(b-a+1));
 const candidates=compatibleShelters(approvedPack(extension),story,audience);
 if(!candidates.length)throw Error('Для катастрофы не найдено совместимое убежище');
 const {shelter,rooms,hazards}=pick(candidates),cap=Math.floor(n/2),area=5*int(6*cap,14*cap);
 const months=int(story.isolationMonths.min,story.isolationMonths.max),food=Math.max(1,Math.round(months*int(55,125)/100));
 const hidden=options.secret!==false?pick(rooms):null;
 const risk=options.risk!==false?pick(hazards):null;
 const damage=options.damage!==false&&rngLocal()<.35;
 const span=m=>{const y=Math.floor(m/12),r=m%12;return [y?y+' '+(y%100>=11&&y%100<=14?'лет':y%10===1?'год':[2,3,4].includes(y%10)?'года':'лет'):'',r?r+' мес.':''].filter(Boolean).join(' ')};
 const visibleRoomEntries=rooms.filter(r=>r.id!==hidden?.id).slice(0,3);
 const visibleRooms=visibleRoomEntries.map(r=>r.title);
 const engineering='Очистка воздуха, резервный источник энергии';
 const equipment=(visibleRooms.length?visibleRooms:['Запас инструментов и расходных материалов']).join(', ');
 // Descriptions are authored public readouts; actual private discovery names
 // are introduced only by the generated round stages, never catalogue metadata.
 const description=shelter.descriptions[audience];
 const publicDescription=hidden&&description.includes(hidden.title)?'Убежище: '+shelter.title+'. Состав секторов уточняется по мере открытия.':description;
 return {scenario:{id:story.id,title:story.title,description:story.descriptions[audience],shelter:cap+(cap<5?' места, ':' мест, ')+area+' м². Изоляция — '+span(months).replace(/\.$/,'')+'. Еда на всех — '+span(food),shelterDescription:publicDescription,threat:risk?.title||'Проверка автономности обеих групп',finalChallenge:story.finalQuestion[audience],mood:story.mood},stages:[
  'Жилой сектор — Общая спальня, туалет, оборудование кухни',
  hidden?'Секретная комната — '+hidden.title+(damage?' (требуется ремонт)':''):'Инженерный сектор — '+engineering,
  'Угрозы — '+(risk?.title||'не обнаружены'),
  'Оснащение — '+equipment,
  hidden?'Инженерный сектор — '+engineering:'Резерв продовольствия — '+span(food)
 ],stageDetails:[null,hidden?hidden.descriptions[audience]:null,risk?risk.descriptions[audience]:null,visibleRoomEntries[0]?.descriptions[audience]??null,null]};
}
export function scenario(n, seed, scenarioId, options = {}, extension=ACTIVE_EXTENSION, studioScenario=null) {
  const sc=studioScenario?baseSc.map(x=>x.id===studioScenario.id?{...x,title:studioScenario.title,intro:studioScenario.descriptions.adult,duration:studioScenario.classic.duration,riskGroup:studioScenario.classic.riskGroup,secret_rooms:studioScenario.classic.secretRooms.adult,mood:studioScenario.mood}:x):baseSc;
  const random = rng(hash("shelter:" + seed));
  if (options.newYear===true) throw Error("Неверная настройка");
  const audience=options.audience==='family'?'family':'adult';
  const custom=availableCustomScenarios(audience,extension);
  if(scenarioId==null&&custom.length){const ids=scenarioIdsFor(audience,extension);scenarioId=ids[Math.floor(random()*ids.length)];}
  const authored=customScenario(scenarioId,audience,extension);
  if(authored)return authoredScenario(n,seed,authored,options,extension);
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
    let special = studioScenario?studioScenario.classic.secretRooms[family?"family":"adult"]:family?(familySecretRooms[sc[i].id]||[]):opt.audience==='adult'?(adultScenarioVariants[sc[i].id]?.secret_rooms||sc[i].secret_rooms):sc[i].secret_rooms,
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
    // Stable story IDs, not array offsets: removing or reordering catalogue
    // entries must not change the risk group of a retained catastrophe.
    const affinity = sc[i].riskGroup;
    if (!Number.isInteger(affinity) || !groups[affinity])
      throw Error("Неизвестная группа угроз для сценария " + sc[i].id);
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

  const chosenId=scenarioId==null?(family?pick(familyScenarioIds):null):scenarioId;
  const i = chosenId==null ? int(0,sc.length-1) : sc.findIndex(o=>o.id===chosenId);
  if (i < 0) throw Error("Неизвестный сценарий");
  if(family&&!familyScenarioIds.includes(sc[i].id))throw Error("Этот сценарий доступен только в режиме 18+");
  const c = sc[i],
    s = generate(i, n, { secret: true, risk: true, damage: true, ...options });
  const describe = (a) =>
    a.map((x) => x + (s.broken === x ? " (требуется ремонт)" : "")).join(", ");
  return {
    scenario: {
      id: c.id,
      title: c.title,
      description: studioScenario?studioScenario.descriptions[audience]:family?familyDescriptions[c.id]:options.audience==='adult'?(adultScenarioVariants[c.id]?.intro||c.intro):c.intro,
      shelter:
        s.cap +
        (s.cap < 5 ? " места, " : " мест, ") +
        s.area +
        " м². Изоляция — " +
        span(s.months).replace(/\.$/, "") +
        ". Еда на всех — " +
        span(s.food),
      threat: s.threats[0] || "Проверка автономности обеих групп",
      finalChallenge: "Как группа в убежище и лагерь на поверхности справятся с условиями? Назовите конкретного человека и его ресурс.",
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
