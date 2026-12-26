# Перекосило! — экспериментальная игра RuBox
4–10 участников, общий ТВ и индивидуальные пульты. Изолированный движок CommonJS, без npm-зависимостей. 
Эта ветка восстановлена по собственным исходникам из контекста после сброса workspace; не является релизом, не объединена с main. Снимки браузера прежней сессии утрачены. Восстановлены также сам fixture и сценарии проверок; результаты прежних 44 проверок относятся к версии до восстановления.

## Сценарий
1. Каждый получает собственную тему для короткой смешной сцены (35 сек, 96 символов). Секретная фраза передаётся по кольцу.
2. Каждый видит только предыдущую часть нужной цепочки: рисунок (55 сек) или описание (35 сек). Все участники по одному разу появляются в каждой истории. Число шагов равно числу участников.
3. ТВ раскрывает один фрагмент за раз. Прежняя часть уходит влево, новая появляется справа; сохраняется авторство, задаётся пауза минимум 1.5 сек. Хост «Далее» или «Следующая история»; без действия через 10 сек. Все цепочки доступны в архиве финала.
4. Голосование за самый смешной неожиданный поворот (2 очка) и необязательный второй (1 очко, другой автор), без самоголосования. 45 сек. Исходная фраза и пропущенные части не участвуют.
5. Победитель по очкам, затем количеству первых голосов, числу уникальных голосовавших и своевременным ответам. Никакого сравнения скорости печати/сетевой задержки. При полном равенстве — заранее зафиксированный случайный жребий с SHA-256-коммитментом 256-битного seed. Коммитмент виден с начала; seed только при жребии. 
Ведущий — Телефончик, оригинальная мультяшная трубка/база. Бумажная композиция, бирюза/оранжевый/тёмная тушь. Ввод, время, состояние игроков и голосование раздельны; телевизор не показывает секретные ответы.

## API
`const game=require('./index')`, `state=game.init([{id,name,bot},...],seed,serverNow)`.
- `game.act(state,authenticatedPlayerId,action,payload,serverNow)` → {ok:boolean,reason?:string}. `game.tick(state,serverNow)` → boolean: был переход. `game.bot(state,id,serverNow)` → действие только бота. `game.view(state,id|null)` → личный или ТВ view. 
- State изменяемый, строго серверный. Никогда не сериализовать raw state клиенту. ID и время — из привязанного соединения, не из недоверенного пакета. 
- Каждому действию обязательно поле `turn` текущего server view. submit {turn,text} или {turn,strokes}, vote {turn,choices:[entryId,...]}, next {turn}, next_story {turn}. 
- strokes: массив до 24 объектов {color,width,points}, цвета из rules.colors, ширины 2/4/8/14, 2–64 нормализованных точек [x,y] от 0 до 1 на линию, всего до 512. Отображать рисунок Canvas API, текст через textContent/escape, никогда не принимать SVG-строку или HTML. Ограничить сетевой payload до 32 КБ.

### View
Общие поля: game:'telephone', phase:'input'|'reveal'|'vote'|'done', turn, step, totalSteps, deadline, host, tieCommit, players:[{id,name,bot}], rules:{maxText,maxStrokes,maxPoints,colors,widths}.
- input на ТВ: kind, ready [{id,submitted}], без ответов. Личный view дополнительно submitted и theme либо previous:{kind,content,missed} без автора, если ещё не отправлено.
- reveal: reveal:{ordinal,total,item,chain:[{kind,content,missed,id,author,step}]}, nextAllowedAt; только уже открытые элементы.
- vote на ТВ: voted:[{id,voted}]; личный view дополнительно options:[{kind,content,missed,id,author,step,previous}], submitted.
- done: scores:[{id,name,points,firsts,voters,onTime}], winner, winnerReason, chains, при ничьей tieProof:{version,seed,commitment,candidates:[{id,rank}],winner}.
Tie commitment = SHA256(UTF8 строки "rubox-telephone/tie-v1|<seed>"). Ранг каждого равного кандидата = SHA256("rubox-telephone/tie-v1|<seed>|<JSON.stringify(id)>"), минимальный ранг выигрывает; tieProof даёт проверяемое доказательство.

## UI
Подключить `ui/telephone.css`, перенести `ui/telephone.js` и каталог `ui/assets` вместе. Импорт `import * as telephone from './telephone.js'`. 
`root.innerHTML=telephone.tv(view,ctx)` или `telephone.phone(view,ctx)`; `const dispose=telephone.bind(root,view,send)`. ctx={me:{id,name,host}|null,now:serverNow,players}. 
send(action,payload) адаптер добавляет turn, возвращает Promise<{ok:boolean,reason?:string}>. Не передавать ошибочный ID из телефона. При выходе dispose(); следующий bind на том же корне убирает таймеры и слушателей. TV родитель должен иметь определённую ширину/высоту, не узкую карточку. 
Canvas с pointer events, undo/clear и undo после clear, черновик текста/рисунка/голосования и раскрытых групп в памяти на один turn. Архив всех цепочек телефона; группировка голосов по историям. Сценические переходы один раз на turn, не от polling. CSP без inline scripts/styles. 
Код восстановлен, оригинальная SVG-иллюстрация восстановлена из собственного исходника. Новые ассеты не генерировались.
`node test.js` — 100 полных программных партий 4–10, приватность, проверки валидации, таймаутов и жребия, запрет самоголосования. 

## Повторная проверка восстановленного исходника
После сохранения в GitHub полностью вычитаны index.js и test.js из ветки и повторно выполнены: 100/100 симуляций зелёные; 16 проверенных криптографических ничьих. ES-модуль UI успешно прошёл node --input-type=module --check. Браузерный fixture восстановлен: `CHROMIUM_PATH=/path/to/chromium CAPTURE_DIR=/tmp/telephone-previews node ui/fixture.cjs` (требуется Playwright отдельно). После сброса workspace визуальная проверка не повторена.
