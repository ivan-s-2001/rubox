const option=(label,adds)=>({label,cost:'Нужно распределить обязанности.',consequence:'Группа согласовала новый порядок.',adds,removes:[]});
export function sixth(pack){
 const root='catastrophes/test-new',id='test-new',shelter='test-new-bunker';
 const scenarios=pack.files['manifest.json'].catastrophes;scenarios.push({id,path:root+'/scenario.json'});
 const paths={events:root+'/events.json',finales:root+'/finales.json',topology:root+'/topology.json'};
 pack.files[root+'/scenario.json']={id,title:'Испытание связи',descriptions:{family:'Связь исчезла. Укрытие помогает договориться.',adult:'Связь исчезла. Укрытие помогает договориться.'},mood:'technology',classic:{duration:'от 1 года до 3 лет',riskGroup:1,secretRooms:{family:['Архив'],adult:['Архив']}},shelters:[{id:shelter,path:root+'/shelters/'+shelter+'.json'}],...paths};
 pack.files[root+'/shelters/'+shelter+'.json']={id:shelter,title:'Радиоузел',initialTags:['communications'],rooms:[{id:'test-living',title:'Жилая секция',description:'Спальные места.'},{id:'test-radio',title:'Радиорубка',description:'Резервная станция.'}],secretRooms:[{id:'test-archive',title:'Архив',description:'Схемы связи.',tags:['test-document']},{id:'test-repair',title:'Мастерская',description:'Стол ремонта.',tags:['workshop']}]};
 pack.files[paths.topology]={version:1,shelters:{[shelter]:{entry:'test-living',rooms:[{id:'test-living',x:0,y:0},{id:'test-radio',x:1,y:0}],passages:[{from:'test-living',to:'test-radio'}],dependencies:[]}}};
 pack.files[paths.events]=['early','late'].map(stage=>({id:'test-event-'+stage,title:'Проверка связи',description:'Нужно договориться о расписании.',stage,shelterIds:[shelter],requires:['communications'],excludes:[],options:[option('Проверять утром',['test-morning-'+stage]),option('Проверять вечером',['test-evening-'+stage])]}));
 pack.files[paths.finales]=[{id:'test-final',requires:[],question:'Как поддерживать связь с лагерем?'}];
 return pack;
}
