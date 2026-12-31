import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readApprovedSources} from './approved-source/source-manifest.mjs';
const sandbox=vm.createContext({window:{},document:{querySelector(){return null},querySelectorAll(){return []}},console});
vm.runInContext(readApprovedSources(),sandbox);
const render=sandbox.window.ShlyuzApproved.render;
const players=[{id:'p1',name:'Действующий <script>',avatar:1,alive:true,online:true},{id:'p2',name:'Получатель',avatar:2,alive:true,online:true},{id:'p3',name:'Игрок 3',avatar:3,alive:true,online:true},{id:'p4',name:'Игрок 4',avatar:4,alive:true,online:true}];
const publicRoom={id:'room-1',title:'Радиорубка',status:'available',available:true};
const hiddenRoom={id:'secret-slot-2',title:'DO_NOT_SHOW_SECRET',status:'locked',available:false,slot:1};
const base={tv:true,phase:'discussion',players,roster:players,story:{rooms:[publicRoom,hiddenRoom]},config:{},round:2,capacity:2};
const options=[
 {effectKind:'heal',title:'Полевой медик',text:'Открытая травма участника вылечена.',targetId:'p2',revealed:[{playerId:'p2',card:{revealed:true,title:'Здоровье',text:'Травма вылечена'}},{playerId:'p2',card:{revealed:false,text:'PRIVATE_CARD_SENTINEL'}}]},
 {effectKind:'removePhobia',title:'Без паники',text:'Открытая фобия участника снята.',targetId:'p2',revealed:[{playerId:'p2',card:{revealed:true,title:'Фобия',text:'Без открытой фобии'}}]},
 {effectKind:'stealInventory',title:'Перераспределение',text:'Открытый предмет передан другому владельцу.',targetId:'p2',revealed:[{playerId:'p1',card:{revealed:true,title:'Багаж',text:'Фонарь'}}]},
 {effectKind:'voteBan',title:'Отведённый бюллетень',text:'Участник пропустит ближайшее обычное голосование.',targetId:'p2'},
 {effectKind:'grantSpecial',title:'Поручение союзнику',text:'Из резерва выдана дополнительная спецкарта.',targetId:'p2',private:{title:'PRIVATE_POWER_SENTINEL'},revealed:[{playerId:'p2',card:{revealed:true,text:'PRIVATE_POWER_SENTINEL'}}]},
 {effectKind:'cancelSpecial',title:'Отзыв распоряжения',text:'Ожидающий специальный эффект отменён.',targetId:'p2',cancelledKind:'PRIVATE_POWER_SENTINEL'},
 {effectKind:'discoverSecret',title:'Секретный отсек',text:'Открыт дополнительный сектор убежища.',storyEffect:{roomId:'room-1',title:'Радиорубка',text:'Открыт сектор Радиорубка',available:true}},
 {effectKind:'supplies',title:'Утечка запаса',text:'Доступный запас воды уменьшен.',storyEffect:{resourceId:'water',title:'Вода',text:'Запас воды уменьшен',delta:-1,amount:0}},
 {effectKind:'roomRepair',title:'Связь восстановлена',text:'Оборудование связи восстановлено.',storyEffect:{roomId:'room-1',title:'Радиорубка',text:'Радиорубка доступна',available:true}},
 {effectKind:'roomBreak',title:'Потеря связи',text:'Оборудование связи отключено.',storyEffect:{roomId:'room-1',title:'Радиорубка',text:'Радиорубка отключена',available:false}},
 {effectKind:'privateChange',title:'Досье переписано',text:'Закрытая карта изменена.',revealed:[{playerId:'p1',card:{revealed:false,text:'PRIVATE_CARD_SENTINEL'}}]}
];
function renderEffect(effect,phase='discussion'){
 return render({...base,phase,activeId:'p1',speakerStage:'choose',order:players.map(p=>p.id)},{players,ability:{id:'effect-'+effect.effectKind,playerId:'p1',round:2,...effect}});
}
for(const e of options)test('new special scene '+e.effectKind,()=>{
 const h=renderEffect(e);
 assert.equal(typeof h,'string');assert(h.includes('data-special-effect="new"'));assert(h.includes('data-effect-kind="'+e.effectKind+'"'));
 assert(h.includes(e.title));assert(h.includes('data-ability-id="effect-'+e.effectKind+'"'));
 assert(h.includes('&lt;script&gt;'));assert(!h.includes('<script>'));assert(!/PRIVATE_CARD_SENTINEL|PRIVATE_POWER_SENTINEL|DO_NOT_SHOW_SECRET/.test(h));
 assert(!/<(?:svg|img)\b|(?:NaN|undefined)px/.test(h));
 if(e.targetId==='p2')assert(h.includes('Получатель'));
 if(['heal','removePhobia','stealInventory'].includes(e.effectKind))assert(h.includes(e.revealed[0].card.text));
 if(e.storyEffect){assert(h.includes(e.storyEffect.title));assert(h.includes(e.storyEffect.text));}
});
test('new effects in reveal preserve existing screen and use compact motif',()=>{
 const h=renderEffect(options[0],'reveal');
 assert(!h.includes('data-special-effect="new"'));
 assert(h.includes('data-art="special-heal"'));assert(h.includes('Спецкарта'));
});
test('older effect still uses original scene',()=>{
 const h=renderEffect({effectKind:'reveal',title:'Козырь на стол',text:'Открыта дополнительная карта',revealed:[{playerId:'p1',card:{revealed:true,title:'Факт',text:'Знает пароль'}}]});
 assert(!h.includes('data-special-effect="new"'));assert(h.includes('approved-ability-emblem'));assert(h.includes('Знает пароль'));
});
test('phone reuses the same CSS motifs for each new effect; unknown stays fallback',()=>{
 for(const e of options){const h=sandbox.window.ShlyuzApproved.specialIcon(e.effectKind,e.storyEffect||{},62,'special');assert.match(h,/data-art="special-/);assert(!/<(?:svg|img)\b|(?:NaN|undefined)px/.test(h));}
 assert.equal(sandbox.window.ShlyuzApproved.specialIcon('invented'), '');
});
