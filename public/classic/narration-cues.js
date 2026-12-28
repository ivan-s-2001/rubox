import {hosts} from "./direction.js";

// Canonical short voice copy. Dynamic names/numbers stay in captions and can use
// a Russian system voice only when no matching offline clip is installed.
const eventTexts={
 board:{select:"Выбран вопрос. Слушаем!","s-cat":"Кот в мешке! Передайте вопрос сопернику.","s-auction":"Аукцион! Сделайте тайную ставку.","s-transfer":"Кот достался новому владельцу.","s-auction-winner":"Аукцион закрыт. Победитель отвечает.","s-auction-pass":"Ставок нет. Обычный вопрос.","s-buzz":"Кто знает? Нажимайте!","s-answer":"Право ответа получено.","s-retry":"Ответ не принят. Остальные могут перехватить.","s-no-answer":"Время вышло. Открываем ответ.","s-final-bid":"Финальный вопрос! Сначала сделайте тайную ставку.","s-final-answer":"Пора записать финальный ответ.","s-final-result":"Открываем правильный ответ и подводим итоги.",award:"Верно! Очки заслужены.",penalty:"Ответ не принят.",undo:"Отменяем последнее действие."},
 word:{"letter-hit":"Есть такая буква!","letter-miss":"Такой буквы нет. Ход переходит дальше.",award:"Слово угадано! Отлично!",turn:"Следующий ход за вами.",undo:"Отменяем последнее действие."},
 popular:{"answer-hit":"Есть на табло!","answer-miss":"Такого ответа на табло нет.","answer-repeat":"Этот ответ уже открыт. Пробуем ещё!",turn:"Следующий ход за вами.",undo:"Отменяем последнее действие."},
 closest:{"number-in":"Оценка принята.","number-cleared":"Число удалено. Можно записать новое.","closest-result":"Сравним числа. Кто оказался ближе?",undo:"Отменяем последнее действие."},
 quiz:{award:"Правильно! Плюс сто очков.",undo:"Отменяем последнее действие."}
};
export const voiceId=(host,cue)=>"classic-"+host+"-"+cue;
export function hashText(text){let n=2166136261;for(const byte of new TextEncoder().encode(text)){n=Math.imul(n^byte,16777619)>>>0}return n.toString(16).padStart(8,"0")}
function clip(host,cue,text,fallbackText){return {id:voiceId(host,cue),host,kind:host,cue,text,...(fallbackText?{fallbackText}:{})}}
export function staticClips(){return Object.entries(hosts).flatMap(([k,h])=>[
 clip(k,"welcome",h.welcome),...h.rules.map((r,i)=>clip(k,"rules-"+i,r.text)),
 ...["open","next","reveal","finish"].map(key=>clip(k,key,h[key])),
 ...Object.entries(eventTexts[k]).map(([key,text])=>clip(k,key,text))
])}
export function questionClip(host,item){const text=typeof item==="string"?item:item?.question;if(!text)return null;return clip(host,"q-"+hashText(text),text)}
export function answerClip(host,item){if(!item)return null;let text="";
 if(host==="popular")text="На табло: "+item.answers.map(a=>a.text).join(", ")+".";
 else if(host==="word")text="Загаданное слово: "+item.answer.toLowerCase()+".";
 else if(host==="closest")text="Правильный ответ: "+String(item.answer).replace(".",",")+(item.unit?" "+item.unit:"")+".";
 else if(host==="quiz")text="Правильный ответ: "+item.options[item.correct]+".";
 else if(host==="board")text="Правильный ответ: "+item.answer;
 return text?clip(host,"a-"+hashText(text),text):null;
}
export function packClips(defaults){const result=[];for(const [host,pack] of Object.entries(defaults)){const items=host==="board"?[...pack.categories.flatMap(c=>c.questions),...(pack.finalQuestion?[pack.finalQuestion]:[])]:pack.items;for(const q of items){const a=answerClip(host,q),v=questionClip(host,q);if(v)result.push(v);if(a)result.push(a)}}return result}
export function introClip(host,step){const h=hosts[host];return step===0?clip(host,"welcome",h.welcome):clip(host,"rules-"+(step-1),h.rules[step-1].text)}
const cueKeys={board:"open",prompt:"open",question:"select",final:"finish",next:"next",reveal:"reveal"};
export function voiceSequence(s,cue,item){
 if(s.kind==="board"&&cue.key.startsWith("board-")){
 const map={"board-open-type":cue.boardStage==="transfer"?"s-cat":cue.boardStage==="bid"?"s-auction":"select","board-transfer":"s-transfer","board-question-read":"select","board-auction-winner":"s-auction-winner","board-auction-pass":"s-auction-pass","board-buzz-open":"s-buzz","board-answer-open":"s-answer","board-correct":"award","board-retry":"s-retry","board-wrong":"penalty","board-no-answer":"s-no-answer","board-final-bid":"s-final-bid","board-final-read":"select","board-final-answer":"s-final-answer","board-final-reveal":"s-final-result"};
 const key=map[cue.key];if(key){const lines=[clip("board",key,eventTexts.board[key])];if(["read","final-read"].includes(cue.boardStage))lines.push(questionClip("board",item));if(cue.boardStage==="result"||cue.key==="board-final-reveal")lines.push(answerClip("board",item));return lines.filter(Boolean)}
 }

 const host=s.kind,key=cueKeys[cue.key]||cue.key,h=hosts[host],text=h[key]||eventTexts[host]?.[key]||cue.line;
 const lines=[clip(host,key,text, cue.line!==text&&eventTexts[host]?.[key]?cue.line:undefined)];
 if(s.phase==="prompt"&&["prompt","question","next"].includes(cue.key)){const q=questionClip(host,item);if(q)lines.push(q)}
 if(s.phase==="revealed"&&["reveal","closest-result","letter-hit","answer-hit"].includes(cue.key)){const a=answerClip(host,item);if(a)lines.push(a)}
 return lines.filter(c=>c.text);
}
