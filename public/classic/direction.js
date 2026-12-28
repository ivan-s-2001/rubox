/**
 * The presenter is a projection of actual game events, never a second rules engine.
 * A cue carries only public text; no hidden answer escapes into the prompt.
 */
export const hosts={
 board:{name:"Аркадий",role:"Ведущий зала",welcome:"Добрый вечер! Раскроем табло. Кто рискнёт начать с дорогого вопроса?",rules:[
  {title:"Выбираем тему",text:"Выбирайте тему и стоимость. Когда я разрешу, нажимайте кнопку ответа. Успевший игрок вводит ответ.",art:"board"},
  {title:"Отвечаем на телефоне",text:"Верно — плюс очки. Ошибка — минус. Остальные получают шанс на перехват. В коте в мешке передайте вопрос сопернику, в аукционе сделайте тайную ставку.",art:"award"},
  {title:"Играем до итога",text:"Закрываем табло и играем финал: тайная ставка, один общий вопрос, затем итог. Побеждает лучший счёт.",art:"finish"}
 ],open:"Табло ваше. Выберите тему и стоимость.",next:"Следующий вопрос — выбирайте!",reveal:"Пора проверить ответ.",finish:"Вот это был вечер знатоков!"},
 word:{name:"Лекса",role:"Мастер слов",welcome:"Здравствуйте! Слово зашифровано, но буквы никуда не делись.",rules:[
  {title:"Называем букву",text:"Когда ваш ход, выберите букву на телефоне. За каждое совпадение — 100 очков.",art:"word"},
  {title:"Передаём ход",text:"Нет такой буквы? Возможность назвать следующую переходит к соседу.",art:"turn"},
  {title:"Угадываем целиком",text:"Знаете слово? Введите его целиком. Верный ответ приносит 500 очков.",art:"award"}
 ],open:"Первая загадка. Начинаем с одной буквы.",next:"Теперь другое слово.",reveal:"Открываем слово. Что же получилось?",finish:"Я запомню этот словарь!"},
 popular:{name:"Мила",role:"Знаток ответов",welcome:"Посмотрим, насколько хорошо вы знаете мысли друг друга!",rules:[
  {title:"Предлагаем вариант",text:"Когда ваш ход, введите на телефоне первое, что пришло в голову.",art:"popular"},
  {title:"Открываем совпадения",text:"Если ответ есть на табло, вы получаете его очки. Очередь переходит дальше.",art:"award"},
  {title:"Доигрываем табло",text:"Это авторские игровые баллы, а не реальные результаты опросов. Можно раскрыть оставшиеся варианты.",art:"finish"}
 ],open:"Что первым приходит в голову?",next:"А теперь совершенно другая ситуация.",reveal:"Покажем, что ещё было на табло.",finish:"Вот так думает наша компания!"},
 closest:{name:"Профессор Мерный",role:"Специалист по числам",welcome:"В этой игре даже неидеальное число может оказаться лучшим.",rules:[
  {title:"Прикидываем число",text:"Подумайте и запишите свою оценку. Точный ответ знать не обязательно.",art:"closest"},
  {title:"Сдаём ответы",text:"Каждый вводит число на своём телефоне. Оно появится на общем экране только после раскрытия.",art:"turn"},
  {title:"Сравниваем",text:"У ближайшего ответа плюс 100 очков. Если расстояния равны, баллы получают оба.",art:"award"}
 ],open:"Первая оценка. Только без калькулятора, если договорились так играть!",next:"Следующее число. Доверяйте чутью.",reveal:"Число принято. Сравним с верным ответом.",finish:"Чутьё сегодня работало не хуже вычислений."},
 quiz:{name:"Рита",role:"Ведущая квиза",welcome:"Четыре варианта, один правильный. Проверим, что вы знаете!",rules:[
  {title:"Читаем вопрос",text:"На общем экране четыре варианта ответа. Выберите один.",art:"quiz"},
  {title:"Фиксируем ответы",text:"Выберите вариант на телефоне. Ответ откроется, когда все игроки закончат.",art:"turn"},
  {title:"Начисляем очки",text:"Каждому, кто ответил правильно, плюс 100. В финале сравним результаты.",art:"award"}
 ],open:"Внимание, первый вопрос.",next:"Вопрос меняется. Готовы?",reveal:"Давайте посмотрим на верный вариант.",finish:"Спасибо за отличный квиз!"}
};
const PLAYER=(s,id)=>s.players.find(p=>p.id===id)?.name||"Игрок";
const n=(s,d)=>PLAYER(s,d??s.turn);
export function baseCue(s){
 const h=hosts[s.kind];
 if(s.phase==="final")return cue("final",h.finish,"cheer","ИТОГ ИГРЫ");
 if(s.phase==="revealed")return cue("reveal",h.reveal,"think","ОТВЕТ");
 if(s.kind==="board"&&s.phase==="prompt"&&s.current){const [ci,qi]=s.current,q=s.pack.categories[ci].questions[qi];return cue("question",s.pack.categories[ci].name+" за "+q.points+". Слушаем!","talk","ВОПРОС")}
 if(s.kind!=="board"&&s.phase==="prompt"&&s.index>0)return cue("next",h.next,"talk","СЛЕДУЮЩИЙ ВОПРОС");
 return cue(s.phase==="board"?"board":"prompt",h.open,"talk",s.phase==="board"?"ТАБЛО":"ВОПРОС");
}
function cue(key,line,mood="talk",label="В ЭФИРЕ",actor=null){return {key,line,mood,label,actor}}
export function eventCue(s,before,action,detail={}){
 const h=hosts[s.kind];
 if(s.phase==="final")return cue("final",h.finish,"cheer","АПЛОДИСМЕНТЫ");
 if(action==="select"){
  const [ci,qi]=s.current,q=s.pack.categories[ci].questions[qi];return cue("question",s.pack.categories[ci].name+" за "+q.points+". Слушаем!","talk","ВОПРОС");
 }
 if(action==="reveal"){
  if(s.kind==="closest"){
    const leaders=s.awarded.map(id=>n(s,id));
    return cue("closest-result",leaders.length?"Ближе всех: "+(leaders.length>2?leaders.length+" игроков":leaders.join(", "))+". По 100 очков!":"Сравним оценки с правильным ответом.",leaders.length?"cheer":"talk","РЕЗУЛЬТАТ");
  }
  return cue("reveal",h.reveal,"think","ОТВЕТ");
 }
 if(action==="award"){const p=s.players.find(p=>p.id===before.turn),old=before.players.find(p=>p.id===before.turn);const delta=p.score-old.score;return cue("award",p.name+", верно! Плюс "+delta+".","cheer","+"+delta+" ОЧКОВ",before.turn)}
 if(action==="penalty"){const p=s.players.find(p=>p.id===before.turn),old=before.players.find(p=>p.id===before.turn),delta=old.score-p.score;return cue("penalty",p.name+", не в этот раз. Минус "+delta+".","wrong","−"+delta+" ОЧКОВ",before.turn)}
 if(action==="letter"){
  const p=s.players.find(p=>p.id===before.turn),old=before.players.find(p=>p.id===before.turn),delta=p.score-old.score;
  if(delta>0)return cue("letter-hit",p.name+", есть такая буква! Плюс "+delta+".","cheer","+"+delta+" ОЧКОВ",before.turn);
  return cue("letter-miss","Такой буквы нет. "+n(s)+", ваш ход.","wrong","НЕТ БУКВЫ",before.turn);
 }
 if(action==="popular"){
  if(s.matched.length>before.matched.length){const p=s.players.find(p=>p.id===before.turn),old=before.players.find(p=>p.id===before.turn),delta=p.score-old.score;return cue("answer-hit","Есть на табло! "+p.name+" получает "+delta+".","cheer","+"+delta+" ОЧКОВ",before.turn)}
  if(s.misses>before.misses)return cue("answer-miss","Не совпало. "+n(s)+", ваш вариант.","wrong","НЕТ НА ТАБЛО",before.turn);
  return cue("answer-repeat","Такой ответ уже открыт. Пробуем ещё!","talk","ПОВТОР");
 }
 if(action==="numeric")return cue("number-in","Оценка принята. "+(Object.keys(s.guesses).length===s.players.length?"Все ответы собраны.":"Ждём остальные."),"talk","ПРИНЯТО");
 if(action==="numeric-clear")return cue("number-cleared","Оценка удалена. Можно записать новую.","idle","ИЗМЕНЕНИЕ");
 if(action==="next")return cue("next",h.next,"talk",s.phase==="board"?"ТАБЛО":"СЛЕДУЮЩИЙ ВОПРОС");
 if(action==="undo")return cue("undo","Предыдущее действие отменено.","idle","НАЗАД");
 if(action==="turn"&&(s.kind==="word"||s.kind==="popular"))return cue("turn",n(s)+", ваш ход.","talk","ХОД ИГРОКА");
 return baseCue(s);
}
export function sceneKey(s){return [s.kind,s.phase,s.index,s.current?.join(":")||""].join("/")}
