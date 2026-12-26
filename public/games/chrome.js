import {esc} from "./common.js";
// Shared structural contract, original diegetic copy and styles scoped by each game.
const identities={
 "word-remix":{title:"ЖАЛОБНАЯ КНИГА",subtitle:"Сказочная приёмная",round:"Выпуск",sound:"Голос Баюна",winner:"Лучший решала",next:"Далее",tie:"Жребий",score:"баллов",phone:"Твои чары"},
 spoil:{title:"ЛОЖКА ДЁГТЯ",subtitle:"Редакция",round:"Выпуск",sound:"Голос редакции",winner:"Главный разрушитель",next:"Следующий выпуск",tie:"Число на полосе",score:"баллов",phone:"Твой черновик"},
 year:{title:"ЭТО КОГДА БЫЛО?",subtitle:"Архив событий",round:"Дело",sound:"Голос архивариуса",winner:"Лучший хронограф",next:"Следующее дело",tie:"Контрольное число",score:"очков",phone:"Твоя карточка"},
 wave:{title:"НА ОДНОЙ ВОЛНЕ",subtitle:"Радиостудия",round:"Эфир",sound:"Голоса в эфире",winner:"Главная частота",next:"Следующая передача",tie:"Частота на бис",score:"очков",phone:"Твой сигнал"}
};
export function identity(s){return identities[s.game?.id]||null;}
export function gameHeader(s,{phone=false,sound=""}={}){
 const x=identity(s),round=Math.min(s.roundIndex,s.rounds),counter=String(round).padStart(2,"0");
 return `<header class="game-chrome ${s.game.id}-chrome"><div class="game-nameplate"><b>${x.title}</b><small>${x.subtitle}</small></div><div class="game-counter"><b>${x.round} ${counter}</b><small>из ${s.rounds}</small></div>${phone?`<span class="game-nick">${esc(s.me.name)}</span>`:sound}</header>`;
}
export function gameScores(s){
 const x=identity(s);
 return `<div class="game-scoreboard ${s.game.id}-scoreboard" data-count="${s.players.length}" aria-label="Очки игроков">${s.players.map((p,i)=>`<div class="game-score ${p.answered?"done":""}" aria-label="${esc(p.name)}, ${p.score} ${x.score}"><span class="score-index">${String(i+1).padStart(2,"0")}</span><b>${esc(p.name)}</b><strong>${p.score}</strong>${p.answered?'<small>Готово</small>':''}</div>`).join("")}</div>`;
}
