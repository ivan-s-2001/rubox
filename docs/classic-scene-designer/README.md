# RuBox — независимая постановка (арт-дизайн, не игровая сборка)

**Visual gate:** пять игр распознаются по геометрии и главному действию даже без цвета, названия и аватара. Не переносить общий шаблон «title left, host right, footer». Этот storyboard — предложение композиции, не доказательство готовой реализации. В нём использованы настоящие оригинальные позы ведущих и модульные SVG `classic-art-stage-expert` (d1072c44642d3179963ddd6c0451812bb3aea9e7). Текст, имена и числа — демонстрационные плейсхолдеры, в игре всегда реальные значения из state. Не встраивать текст в production art.

![Все пять игр, три кадра каждой](contact-sheet.svg)

| Игра | Главный силуэт | Кадр |
|---|---|---|
| Своя игра | Плотная матрица 5×4, один выбранный ценник | [board.svg](board.svg) |
| Поле слов | Длинная низкая деревянная планка литер, бумага, штамп | [word.svg](word.svg) |
| Сто ответов | Высокая вертикальная рейка рейтинга слева, отдельные радиомикрофон/банк справа | [popular.svg](popular.svg) |
| Ближе всех | Круглый прибор в прологе, табло «?», реальная горизонтальная измерительная ось с пинами | [closest.svg](closest.svg) |
| Большой квиз | Диагональная хлопушка и четыре крупные карточки, одна карточка победно выходит на первый план | [quiz.svg](quiz.svg) |

## Инженерный layout contract

Все координаты в `960×540` reference units (не жёсткие пиксели). На 1920×1080 базово ×2. Layout должен быть grid/flex/container-based, не абсолютный canvas текста: числовые координаты здесь нужны для кадрирования, масштабов, safe areas. Пропсы могут быть absolute/camera layers. Текст и кнопки — живой DOM, реальный focus/labels/click. Сохранять existing accessibility. Долгое имя должно быть обрезано с безопасным полным текстом в tooltip/host, никогда посреди персонажа; центральные вопросы/ответы wrap по словам, не растрируются.

### 01 Своя игра
- Заставка: слева отдельно стоящий Аркадий (23,140,258²), сцена-проcцениум (258,57,665,320), заголовок/объяснение внутри открытого пространства. Свет рамки соответствует переходу к табло.
- Табло: accepted board geometry сохраняется, сетка [161,129]..[895,386], 5 колонок по ~149, 4 ряда по ~65, маленький ведущий слева не перекрывает клетки. Заголовки категорий живые; стоимость лежит в `tile-*` content anchors. Пройденное не кликается, выделенное не обнуляется при раскрытии.
- Question/reveal: выбранная стоимость живёт как tab (385,75,190,75). В aperture [115,156]..[845,335] вопрос/ответ, score coin появляется рядом с персонажем/реальной дельтой. Позднее удаление слоя не меняет engine score.
- Очки: нижняя rail, baseline y=430, высота 45–62. При 10 players распределить 2×5 либо уменьшить gap — не накрывать host-action. Primary action y=486. Никакой игры с непонятным счётом.

### 02 Поле слов
- Заставка читается как типографская мастерская: бумага с лёгким наклоном, реальная горизонтальная длинная планка, Лекса ведёт процесс, штамп с ink-dab. Не наклонять читаемые длинные строки.
- Question: бумага [73,40]..[878,173], буквенная касса [142,146]..[877,414], letter blocks внутри aperture. Не накладывать question поверх литер. В примере 8 букв; production 1–24: до 12 в ряд, дальше 2 ряда, размер по контенту. 24 буквы должны быть читаемы (минимум 18px 800×600) и не перекрывать подсказку. Пропсы сохраняют пропорцию; не делить одного символа между строками.
- Ход: имя активного + понятный «Назовите букву». Алфавит — доступный secondary host drawer / клавиатура, не конкурирует с полем. На compact reflow можно 2 ряда, targets ≥44px при расширенном drawer, клавиатура остаётся доступна. Панель не перекрывает литеры. Открытые/пропущенные буквы состояния distinguish shape + text.
- Reveal: физический `paper-ticket` как штамп, только новые литеры flip; full word в поле всегда whole visible. +500 за слово начисляется только действием хоста, не анимацией. Очки живой DOM на нижней бумажной/деревянной rail.

### 03 Сто ответов
- Заставка: асимметричный высокий radio ranking слева, ведущая/микрофон справа, команды на отдельных нижних трибунах. Вместо общего hero-card используют вертикальные закрытые рейки и `popular/asymmetric-ranking-canopy.svg` только в заставке.
- Question сверху слева [52,38]..[709,103], ranking [55,148]..[710,402]. 5–6 рядов; при 6 уменьшить gap и height по 8–10 units (без скрытия строк) или использовать 4:3 extra space. Rank circle width 35, name zone [128,338], bar [338,576], number [600,625], hit mark x647. Правое пространство [748,77]..[940,382] ведущая/банк.
- Закрытые рейки всегда идентичны; hidden weights не присутствуют в aria/text/width. После открытия proportional bars reflect actual game weights divided by total, scale marked in help. Пример 30/25/20/15/10, не реальный опрос. Bank (764,270,158,112) reflects earned scores; reveal all не начисляет деньги. Видимые ✓ угадано и — показано различают смысл, не только цвет. Ошибка X отдельно, не закрывает вопрос.
- 2–10 players: команда1/2 tri-badge на y=432, развёрнутые имена в score rail по ситуации. Input host всегда доступен, «Ответ», «Промах», «Открыть все» при допустимом state; не помещать под микрофоном. На compact правая колонка сужается до 18–23% и сохраняется банк; если длинный вопрос, аватар снимается первым, ranking остаётся центральным.

### 04 Ближе всех
- Intro: круглый прибор `closest/round-dial-open.svg` справа (center 749,218 r=201), title left в вертикальной ступени; robot lower left. Это единственный круглый dominant silhouette; в игре прибор может использовать новый `round-dial` при наличии.
- Question: text at x=595, y=89; instrument readout [315,194]..[863,303] содержит один «?», не реальные догадки. Player ready lamps at 400, stable identities and labels. Actual guess entry only active control; no leaks. Missing answers allowed only by actual game rules.
- Reveal: correct value big top-left; real line x=116..840 y=294, pins anchored at each *actual* coordinate, collisions resolved by vertical lanes and leader lines; equal/near values should remain truthful, never fake spacing. For 10 guesses with high collisions, shared anchor and numbered pins/legend; text exact decimals in rank/distance list, never overflow. Axis source is current engine data; target always on axis.
- Use `ruler-track.svg` and modular marker symbols; x mapping to anchor interval [30,1170], marker point local x50 y104 (players) and y137 (target). No linear x movement before reveal. In example axis 3580..3660; real domain min/max of actual target+guesses (precision from engine). 
- Separate distance ledger below axis [55,369]..[910,443], exact per-player delta, true tie and winner(s) from engine. For 10 players use two rows or paged legend of all players only if TV safe; no one disappears silently. No truncation of exact distance.

### 05 Большой квиз
- Intro tilted clapper frame, presenter enters below-left, title central diagonal, not another banner. Art tilt only; text remains readable.
- Question [193,43]..[916,131]. Answer grid 2×2 [188,155]..[915,375] (neutral props). Real letters А/Б/В/Г and texts legible; long choices up to 2–3 lines, grow stage rather than clip. At 800×600 stack 2×2 if fits, otherwise 2-column with controlled height using additional vertical space; no hidden answer.
- Reveal correct answer becomes hero plaque [206,156,704,150], correct mark shape/color, burst behind (never over text). Three incorrect options recede lower, remain readable; if long, retain 2×2 geometry and correct card highlight instead of compressing them. +100 only after explicit adjudication. Actual controls label «Открыть ответ» / «Далее», not fake timers.
- Score rail lowest active zone in quiz (y=413); motion foreground props only (clapper/correct cue/burst). Use different silhouettes rather than common clean box.

## Responsive and state acceptance

1. **16:10, 4:3:** stage fills available viewport, extend illustrated scene vertically (no black letterboxing). Use proportional width + additional vertical space for score rail/control rows. At 800×600 prioritize query/answer/score/controls over giant presenter: omit inactive ornament first, retain actual numbers and names. At 1920×1080 safe area ~40–60 ref px (80–120 physical px); safe area 16:10/4:3 ≥24 ref px. Controls focus-visible and keyboard accessible; reveal/next/score controls never hover-only.
2. **Grayscale test:** read each main geometry at 160×90 thumbnail: matrix, long letterpress row, tall rank tower, instrument axis/circle, 2×2 cards. No two share identical intro silhouette or scoring panel.
3. **Dynamic text:** maximum 5–6 question lines only after responsive layout; no clipping/overflow; text minimum 36–42 px typical FHD answers, 20–24 compact; small secondary status/score ≥14 px compact; preserve names and exact numbers, use tabular figures.
4. **8–10 players:** 2×5 score cards or alternate compact legend; active turn distinguished by label/shape and contrast, not colour alone.
5. Motion contract: see `classic-motion-expert` 4e70258; fresh `data-event-kind` / `data-event-epoch` on stage, exact targets only, restore/undo static truth. Respect reduce motion. 240–380ms main prop movement, stagger ≤150ms. No decorative replay on neutral focus.
6. 15 sketch frames here are **not** validated browser shots. Engineer must render actual 5 games intro/question/reveal/final at 1920×1080, 1920×1200, 1280×720, 800×600, compare both states and reduced-motion; QA independently checks logic. 
7. No third-party copyrighted art in these mockups; existing RuBox original mascot assets and production SVG props reused. Reference principles only: [Wheel of Enormous Proportions](https://www.jackboxgames.com/games/the-wheel-of-enormous-proportions), [Quixort](https://www.jackboxgames.com/games/quixort), [TimeJinx](https://www.jackboxgames.com/de/games/timejinx), [Fibbage 4](https://www.jackboxgames.com/games/fibbage-4), [Job Job](https://www.jackboxgames.com/games/job-job). 
