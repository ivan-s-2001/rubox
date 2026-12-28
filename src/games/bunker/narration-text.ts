/** Pure public-only narration vocabulary. No bank or unrevealed data imported. */
import type {getPublicView} from './rules';
export type NarrationView=ReturnType<typeof getPublicView>;
export type NarrationCue={id:string;text:string};
const fixed:Record<string,string>={
 'phase-discussion':'Время обсудить выбор. Кто поможет группе? У кого есть скрытые преимущества?',
 'phase-vote':'Голосуем. Выберите того, кому не достанется место в убежище. Чужие голоса пока скрыты.',
 'phase-runoff':'Голоса разделились. Повторное голосование между претендентами.',
 'phase-elimination':'Решение принято. Состав убежища изменился.',
 'phase-threat':'Впереди последнее испытание. Предложите план действий.',
 'phase-final':'Отбор завершён. Вместе вы составили план. Посмотрим, кто оказался в убежище.',
 'goals-reveal':'Пора открыть тайные цели и проверить, кому удалось их выполнить.',
 'intro-briefing':'В каждом раунде откройте одну закрытую характеристику и объясните её пользу. После знакомства начнётся голосование. Голосуйте с телефона. Убежище вместит не всех.',
 'capacity-2':'В убежище два места.','capacity-3':'В убежище три места.','capacity-4':'В убежище четыре места.','capacity-5':'В убежище пять мест.',
 'speaker-choose':'Откройте одну характеристику.',
 'speaker-speaking':'Теперь объясните, чем вы будете полезны.',
 'round-1':'Первый раунд. Познакомимся.',
 'round-2':'Второй раунд. Пора принимать решения.',
 'round-3':'Третий раунд. Мест становится меньше.',
 'round-4':'Четвёртый раунд. Слушайте друг друга.',
 'round-5':'Пятый раунд. Решающий выбор.',
 'round-6':'Шестой раунд. Последний выбор.'
};
export const abilityVoice:Record<string,string>={"ability-revealOwn-played":"Разыграна способность «Козырь на стол». Дополнительную характеристику теперь видят все.","ability-revealOther-played":"Разыграна способность «Без секретов». Теперь все видят дополнительную характеристику участника.","ability-rerollOwn-played":"Разыграна способность «Переписать досье». Одна закрытая характеристика заменена.","ability-peekOther-played":"Разыграна способность «Чужой секрет». Участник получил конфиденциальную информацию.","ability-swapHidden-played":"Разыграна способность «Секретный обмен». Две закрытые характеристики обменялись владельцами.","ability-doubleVote-played":"Разыграна способность «Весомый голос». Один голос в предстоящем голосовании будет иметь двойной вес."};
export function narrationAbilityCues(v:NarrationView):Array<{eventId:string;cue:NarrationCue}>{if(v.phase!=='discussion')return[];return (v.abilityEvents??[]).filter(e=>e.round===v.round&&Object.hasOwn(abilityVoice,'ability-'+e.kind+'-played')).map(e=>{const id='ability-'+e.kind+'-played';return{eventId:e.id,cue:{id,text:abilityVoice[id]}}})}
const cue=(id:string):NarrationCue=>({id,text:fixed[id]});
export function narrationCues(v:NarrationView):NarrationCue[]{
 const s=v.scenario;
 switch(v.phase){
 case'intro':if(v.introBeat==='catastrophe')return[{id:'scenario-'+s.id+'-catastrophe',text:s.title+'. '+s.description}];if(v.introBeat==='shelter'&&s.shelter)return[{id:'scenario-'+s.id+'-shelter',text:'Ваше убежище. '+s.shelter},...(fixed['capacity-'+v.capacity]?[cue('capacity-'+v.capacity)]:[])];return[cue('intro-briefing')];
 case'reveal':if(v.speakerStage==='speaking'&&v.lastRevealed){const c=v.lastRevealed.card;return[{id:'card:'+c.id,text:c.title+'. '+c.text+(c.description?'. '+c.description:'')+'.'},cue('speaker-speaking')]}return [...(v.activeId===v.players.find(p=>p.alive)?.id&&fixed['round-'+v.round]?[cue('round-'+v.round)]:[]),cue('speaker-choose')];
 case'discussion':return[cue('phase-discussion'),...narrationAbilityCues(v).map(e=>e.cue)];case'vote':return[cue('phase-vote')];case'runoff':return[cue('phase-runoff')];case'elimination':return[cue('phase-elimination')];
 case'threat':return s.threat?[{id:'scenario-'+s.id+'-threat',text:'Новая задача. '+s.threat+(s.finalChallenge?' '+s.finalChallenge:'')}]:[cue('phase-threat')];
 case'final':return[cue('phase-final'),...(v.goalResults.length?[cue('goals-reveal')]:[])];default:return[]
 }
}
export function narrationCue(v:NarrationView){return narrationCues(v)[0]??null}
export function estimateSpeechMs(text:string){return Math.max(1000,Math.ceil(text.length/12)*1000+1800)}
