/*
 * Story field — approved original CSS visual language, backed only by public
 * story projection. No client-side decisions, fabricated paths or secret data.
 * This module owns only TV scenes; the game transport, clock and audio mixer
 * are owned by the real UI. Re-rendering a ballot preserves DOM order/identity.
 */
function approvedStoryWords(s){return esc(String(s??''))}
function approvedStoryStatus(r){
  if(r.status==='locked')return {key:'locked',label:'Закрыто',color:'#4f5269',ink:P,mark:'▣'};
  if(r.status==='disabled'||r.available===false)return {key:'disabled',label:'Недоступно',color:'#4f5269',ink:P,mark:'×'};
  if(r.status==='damaged'||r.status==='damage')return {key:'damaged',label:'Повреждено',color:Y,ink:I,mark:'!'};
  if(r.status==='discovered')return {key:'discovered',label:'Обнаружено',color:M,ink:I,mark:'✓'};
  return {key:'available',label:'Доступно',color:M,ink:I,mark:'✓'};
}
function approvedStoryWrap(s,x,y,w,h,sz,color=P,angle=0,style=''){
  return center(x,y,w,h,'display:grid;place-items:center;overflow:hidden;text-align:center;overflow-wrap:anywhere;white-space:normal;font-family:head;font-size:'+sz+'px;line-height:1.04;text-transform:uppercase;color:'+color+';'+rot(angle)+style,
    '<span>'+approvedStoryWords(s)+'</span>');
}
function approvedStoryAuto(s,width,max,min=18){
  const words=String(s??'').split(/\s+/), longest=Math.max(1,...words.map(w=>w.length));return Math.max(min,Math.min(max,Math.floor(width/(longest*.53))));
}
function approvedStoryPlant(x,y,s=.8){
 const stem=box(37,34,8,66,bg(I)+'border-radius:8px;')+
 center(25,49,39,20,bk+bg(M)+'border-radius:85% 20% 85% 20%;'+rot(38)+anim('bob 2.4s ease-in-out infinite'))+
 center(55,30,39,26,bk+bg('#adcd52')+'border-radius:85% 20% 85% 20%;'+rot(-52)+anim('bob 2.4s -.4s infinite'));
 return place(stem,x,y,83,100,s,0)
}
function approvedStoryPlants(){
 const bed=(y,x)=>box(x,y,92,32,bk+bg('#c77535')+'border-radius:7px;box-shadow:inset -13px -7px #7f4a32;',
 box(2,0,76,15,bg('#382c35')+'border-bottom:5px solid var(--i);')+approvedStoryPlant(22,0,.50)+approvedStoryPlant(63,0,.55));
 return box(13,11,220,123,bk+bg('#233d46')+'border-radius:35px 35px 5px 5px;',box(6,5,196,105,'border:7px solid #728d8a;border-radius:22px 22px 3px 3px;')+
 many(3,i=>box(14+i*81,24,7,67,bg(I)))+bed(71,12)+bed(71,105))+box(9,124,230,13,bk+bg('#445764')+'border-radius:4px;')
}
function approvedStoryStore(seeds=false){
 const jar=(x,y,j)=>box(x,y,37,44,bk+bg([R,Y,M][j%3])+'border-radius:6px;box-shadow:inset -6px -4px #3216284a;',box(0,8,25,15,bg(P)+'border-top:3px solid var(--i);border-bottom:3px solid var(--i);')+box(-4,-5,33,10,bk+bg('#8f9b9b')+'border-radius:4px;'));
 return box(35,12,174,128,bk+bg('#566a77')+'border-radius:5px;box-shadow:inset -8px -6px #27313f;',many(2,i=>box(7,51+i*56,148,8,bg(I)))+many(2,i=>many(3,j=>seeds?jar(12+46*j,6+55*i,j+i):box(7+52*j,12+56*i,48,33,bk+bg('#c77535')+'border-radius:5px;'))))+box(27,128,191,10,bk+bg('#8e8d7b')+'border-radius:4px;')
}
function approvedStoryService(){
 return box(7,16,230,123,bk+bg('#344452')+'border-radius:15px;box-shadow:inset 4px 5px #61757e;',box(7,12,203,19,bk+bg('#89999c')+'border-radius:7px;')+box(13,25,22,82,bk+bg('#89999c')+'border-radius:9px;')+box(180,27,22,80,bk+bg('#89999c')+'border-radius:9px;')+box(109,68,0,0,'',fan(.23))+box(161,47,38,44,bk+bg(Y)+'border-radius:5px;',zig(13,16,24,28,4,I,'')))
}
function approvedStoryTank(){
 return many(2,i=>box(37+i*93,24,83,110,bk+bg('#6b98a4')+'border-radius:38px 38px 13px 13px;box-shadow:inset -13px -9px #3d6270;',box(5,-9,59,12,bk+bg('#8fadaf')+'border-radius:7px;')+box(10,42,18,44,bg('#66edce')+'border-radius:6px;border:4px solid var(--i);')+disc(50,32,28,27,P,bk,box(6,0,5,10,bg(R)+rot(-27)))) )+box(19,128,213,10,bk+bg('#48475b')+'border-radius:7px;');
}
function approvedStoryPower(){
 return box(53,15,144,122,'border:7px solid var(--i);background:#486c7a;border-radius:14px;box-shadow:inset -14px -9px #2b4350;',
 box(18,16,93,30,bk+bg('#ffdf9a')+'border-radius:6px;',many(5,i=>box(7+i*14,4,4,12,bg(I))))+
 zig(68,78,50,62,-5,Y,'')+disc(109,98,15,15,M,bk+anim('lamp 1.8s infinite')))+box(46,125,158,13,bk+bg('#485a65')+'border-radius:6px;');
}
function approvedStoryRadio(){
 return box(25,45,200,89,'border:7px solid var(--i);background:#e95c2b;border-radius:13px;box-shadow:inset -15px -9px #a33925;',
 box(11,10,102,36,bk+bg('#ffdf9a')+'border-radius:4px;',many(6,i=>box(8+i*12,6,3,14,bg(I))))+
 box(12,48,98,18,bk+bg('#384a52')+'border-radius:4px;')+disc(150,44,55,55,Y,bk,box(21,5,5,18,bg(I)+rot(15))))+
 box(182,3,12,49,bk+bg('#7c8e8e')+'border-radius:6px;'+rot(16))+disc(195,8,17,17,R,bk+anim('lamp 2s infinite'));
}
function approvedStoryLock(){
 return box(91,24,67,70,'border:12px solid var(--i);border-bottom:0;border-radius:36px 36px 0 0;box-shadow:inset 0 6px #abb1b5;')+
 box(68,67,113,63,bk+bg(Y)+'border-radius:12px;box-shadow:inset -15px -9px #c78424;',disc(50,23,23,23,I)+box(46,27,9,17,bg(I)));
}
function approvedStoryWorkshop(){
 const peg=box(19,12,212,80,bk+bg('#8f7a58')+'border-radius:8px;box-shadow:inset -10px -8px #5c5145;','', 'shade');
 const hammer=box(55,21,15,51,bk+bg('#c77535')+rot(-28)+'border-radius:5px;')+box(46,15,43,23,bk+bg('#8fa3a5')+rot(-28)+'border-radius:5px;');
 const spanner=box(111,19,17,52,bk+bg('#80999c')+rot(26)+'border-radius:5px;')+disc(132,19,29,25,'#80999c',bk,disc(9,8,12,11,I));
 const saw=box(161,20,28,47,bk+bg('#a5b0aa')+rot(30)+'clip-path:polygon(0 0,100% 0,100% 100%,69% 86%,37% 100%,0 86%);')+box(178,13,28,22,bk+bg(R)+rot(30)+'border-radius:5px;');
 return peg+hammer+spanner+saw+
 box(13,88,225,19,bk+bg('#c77535')+'border-radius:5px;')+
 box(27,102,72,37,bk+bg('#486c7a')+'border-radius:4px;',box(17,9,24,7,bg(Y)+'border-radius:3px;'))+
 box(163,102,65,37,bk+bg('#486c7a')+'border-radius:4px;',box(14,9,22,7,bg(Y)+'border-radius:3px;'))+
 box(111,100,14,39,bg(I))+box(35,103,10,37,bg(I));
}
function approvedStoryTunnel(stair=false){
 const arch=box(26,12,198,130,'border:10px solid var(--i);border-radius:78px 78px 7px 7px;background:#4f626d;box-shadow:inset 0 0 0 5px #8e9ba1;',box(17,13,144,106,'border:8px solid var(--i);background:#19232e;border-radius:56px 56px 1px 1px;')+many(3,i=>disc(13+i*74,14,12,12,Y,bk)));
 const route=stair?many(4,i=>box(58+i*18,106-i*13,91,16,bk+bg('#8f978c')+'border-radius:3px;')):
 box(56,102,137,24,'background:#93876c;border:5px solid var(--i);transform:perspective(130px) rotateX(38deg);');
 return arch+route+box(20,132,211,12,bk+bg('#58636d')+'border-radius:5px;')
}
function approvedStoryTrolley(){
 return box(16,123,220,18,bk+bg('#94866b')+'border-radius:5px;',many(6,i=>box(8+i*34,3,7,9,bg(I))))+
 many(2,i=>disc(57+133*i,109,38,38,'#4c545f',bk,disc(12,12,13,13,Y)))+
 box(30,87,187,22,bk+bg('#6d8793')+'border-radius:6px;')+
 box(42,54,164,45,bk+bg('#f64a28')+'border-radius:10px;box-shadow:inset -18px -8px #a33925;',box(11,10,77,14,bg('#ff9064')+'border-radius:4px;'))+
 box(76,24,17,43,bk+bg('#889b9f')+rot(-22)+'border-radius:5px;')+
 box(65,19,57,15,bk+bg('#889b9f')+rot(-6)+'border-radius:5px;')+
 box(162,37,29,27,bk+bg(Y)+'border-radius:5px;');
}
function approvedStoryArchive(herbarium=false){
 const book=(x,y,j)=>box(x,y,28,55,bk+bg([R,Y,M,'#778a9a'][j%4])+'border-radius:4px;',box(3,10,10,24,bg(P)+'border-radius:2px;'));
 const shelf=box(15,9,135,130,bk+bg('#54636c')+'border-radius:5px;',many(2,i=>box(4,58+i*54,114,7,bg(I)))+many(2,i=>many(4,j=>book(5+27*j,2+54*i,j+i))));
 const paper=box(132,28,91,103,bk+bg(P)+rot(8)+'border-radius:5px;box-shadow:4px 5px var(--i);',herbarium?approvedStoryPlant(37,54,.73,'#adcd52'):many(4,i=>box(10,12+i*16,60-i*6,5,bg('#536977')+'border-radius:2px;'))+box(62,81,16,7,bg(R)));
 return shelf+paper;
}
function approvedStoryBeacon(){
 return box(27,10,191,126,'border:8px solid var(--i);background:#6e8d92;border-radius:11px;box-shadow:inset -10px -8px #465469;',
 box(10,9,156,80,bk+bg('#172a38')+'border-radius:4px;',
 box(0,39,144,8,bg('#38636e'))+disc(111,16,26,26,Y)+many(3,i=>box(4+i*48,41-i%2*13,30,27+i%2*13,bg('#364f5a')+'border:4px solid var(--i);')))+
 box(84,11,7,75,bg(I)))+
 box(50,101,154,20,bk+bg('#c77535')+'border-radius:5px;')+
 many(2,i=>disc(98+i*51,96,44,32,'#486c7a',bk+rot(-8),disc(14,10,16,14,M)));
}
function approvedStoryPump(){
 return box(19,15,209,121,bk+bg('#3e5969')+'border-radius:13px;',
 box(5,14,187,24,bk+bg('#889b9f')+'border-radius:13px;')+
 box(18,30,27,64,bk+bg('#889b9f')+'border-radius:8px;')+
 box(157,27,26,67,bk+bg('#889b9f')+'border-radius:8px;')+
 box(62,54,90,52,bk+bg('#adcd52')+'border-radius:22px;box-shadow:inset -14px -9px #617945;',many(4,i=>box(8+i*14,8,6,26,bg(I))))+
 disc(102,52,54,54,R,bk,disc(20,20,31,31,I,'',disc(10,10,18,18,R)))+
 disc(167,20,33,33,P,bk,box(9,3,5,14,bg(R)+rot(-27))))+
 box(8,128,231,13,bk+bg('#485a65')+'border-radius:5px;')
}
function approvedStoryFilter(){
 return box(16,18,218,117,bk+bg('#344f60')+'border-radius:11px;',
  box(9,8,186,19,bk+bg('#90a1a1')+'border-radius:8px;')+
  many(3,i=>box(15+i*58,24,52,77,bk+bg('#70959d')+'border-radius:17px 17px 8px 8px;',box(5,25,30,31,bk+bg('#66edce')+'border-radius:8px;',many(3,k=>box(3,3+k*6,13,3,bg('#3a5660'))))+box(12,-5,14,16,bk+bg('#8f9b9b')+'border-radius:3px;')))+
  disc(180,19,31,31,P,bk,box(8,3,5,14,bg(R)+rot(-27))))+box(8,128,234,13,bk+bg('#53606b')+'border-radius:5px;')
}
function approvedStoryBattery(){
 return many(2,i=>box(28+i*102,32,93,99,bk+bg('#486c7a')+'border-radius:12px;box-shadow:inset -12px -8px #2b4350;',
 box(12,-13,22,18,bk+bg('#aab7b4')+'border-radius:4px;')+box(53,-13,22,18,bk+bg('#aab7b4')+'border-radius:4px;')+
 box(12,22,57,24,bk+bg('#ffdf9a')+'border-radius:4px;',box(6,5,32,6,bg(M)))+zig(41,63,38,42,-5,Y,'')))+
 box(14,124,224,13,bk+bg('#89999c')+'border-radius:5px;');
}
function approvedStoryGenerator(){
 return box(23,38,207,96,bk+bg('#d9942d')+'border-radius:12px;box-shadow:inset -15px -9px #a85e24;',
 box(6,9,113,61,bk+bg('#3f505b')+'border-radius:8px;',many(6,i=>box(7+i*14,7,6,35,bg(I)+'border-radius:3px;')))+
 disc(157,41,57,57,'#74858c',bk,disc(22,22,27,27,I))+disc(157,41,12,12,Y))+
 box(31,23,26,26,bk+bg('#71878c')+'border-radius:5px;')+
 box(164,19,40,26,bk+bg('#627c83')+'border-radius:7px;')+
 box(12,126,230,13,bk+bg('#53606b')+'border-radius:5px;')
}
function approvedStoryLightRack(){
 return box(17,17,216,114,bk+bg('#486c7a')+'border-radius:8px;',
 many(3,i=>box(12+i*63,9,57,92,bk+bg('#526774')+'border-radius:8px;',
 disc(22,31,42,45,Y,bk+'box-shadow:inset -6px -5px #db8627;',disc(12,9,11,11,P))+box(13,47,19,28,bk+bg('#9da7a3')+'border-radius:4px;'))))+
 box(9,126,231,13,bk+bg('#7c8e8e')+'border-radius:5px;')
}
function approvedStoryPress(){
 return box(18,20,210,111,bk+bg('#506770')+'border-radius:9px;box-shadow:inset -12px -6px #344550;',
 box(8,10,180,22,bk+bg('#c77535')+'border-radius:5px;')+box(8,42,180,24,bk+bg('#8d9da1')+'border-radius:5px;')+
 box(27,33,139,58,bk+bg(P)+rot(-2),many(4,i=>box(9,13+i*10,102-i*8,4,bg(I))))+disc(158,12,22,22,Y,bk))+
 box(12,127,226,11,bk+bg('#778b95')+'border-radius:5px;')
}
function approvedStoryCold(){
 return box(48,9,156,126,'border:8px solid var(--i);background:#788b92;border-radius:12px;box-shadow:inset -15px -9px #475864;',
 box(9,12,123,49,bk+bg('#b1c9c4')+'border-radius:6px;',box(14,12,77,18,bg('#6c99a3')+'border-radius:6px;'))+
 box(9,63,123,39,bk+bg('#a0b7b4')+'border-radius:5px;',many(4,i=>box(12+i*23,8,13,6,bg(I))))+
 box(9,21,7,27,bg(I))+box(9,69,7,19,bg(I)))+
 many(3,i=>center(214,49,7,38,bg(M)+rot(i*60)+'border-radius:3px;'))
}
function approvedStoryCable(){
 return box(25,107,198,27,bk+bg('#486c7a')+'border-radius:8px;')+
 disc(97,67,113,106,'#47376f',bk,disc(49,50,78,73,'#788b92',bk,disc(32,32,25,25,I)))+
 many(3,i=>disc(97,67,88-i*17,83-i*15,'transparent','border:5px solid var(--i);'))+
 box(152,72,75,17,bk+bg('#c77535')+rot(22)+'border-radius:8px;')+
 box(200,88,22,22,bk+bg(Y)+rot(22)+'border-radius:4px;');
}
function approvedStoryRoomKind(r){
 if(r.status==='locked')return 'lock';
 const raw=String(r.id+' '+r.title).toLowerCase();
 if(/террариум|symbiont/.test(raw))return 'terrarium';
 if(/теплиц|оранжере|гидропони|greenhouse|grow-room|грибн.*ферм|mycelium/.test(raw))return 'plants';
 if(/семен|семян|seedbank|seed-bank/.test(raw))return 'seeds';
 if(/жил[аыо]|living/.test(raw))return 'living';
 if(/радиоруб|радиостанц|комната связи|radio-room|signal-room|radio_station|radio-mast|приёмник|радиоприёмник|receiver|radio-kit/.test(raw))return 'radio';
 if(/дрезин|rail-trolley/.test(raw))return 'trolley';
 if(/лестничн|stairwell/.test(raw))return 'stairs';
 if(/тоннел|коридор|верхний проход|service-tunnel|service_tunnel|dry-corridor|high-passage|loading-tunnel/.test(raw))return 'tunnel';
 if(/мастерск|ремонтн.*(стол|цех)|workshop|repair-bench|repair_bay|maintenance_bench|механик/.test(raw))return 'workshop';
 if(/насос|pump|компрессор/.test(raw))return 'pump';
 if(/фильтр|фильтрац|лаборатория воды|water-filter|desalination|очистки.*вод/.test(raw))return 'filter';
 if(/воздух|вентиля|service-duct|сервисная галерея|микроклимат/.test(raw))return 'service';
 if(/резервуар|водонакоп|цистерн|water-tanks|water_tank|скважин|водоснабжения/.test(raw))return 'tank';
 if(/аккумулятор|battery|зарядк|hand-charger/.test(raw))return 'battery';
 if(/генератор|generator/.test(raw))return 'generator';
 if(/электро|силовой шкаф|power-panel/.test(raw))return 'power';
 if(/склад ламп|grow-light/.test(raw))return 'lights';
 if(/холодильн|cold-store/.test(raw))return 'cold';
 if(/печатн|пресс|printing|hand-press/.test(raw))return 'press';
 if(/наблюдательн|lookout|обзорная|маяк|beacon/.test(raw))return 'beacon';
 if(/кабель|cable/.test(raw))return 'cable';
 if(/гербарий|herbarium/.test(raw))return 'herbarium';
 if(/архив|схем|журнал|карт|словар|библиотек|диспетчер|directory|notes|map/.test(raw))return 'archive';
 if(/подъёмник/.test(raw))return 'workshop';
 if(/склад|кладов|хранилищ|store|storage/.test(raw))return 'storage';
 return 'dossier';
}
function approvedStoryRoomArt(r){
 switch(approvedStoryRoomKind(r)){
 case 'lock':return approvedStoryLock();
 case 'terrarium':return box(40,18,168,113,bk+bg('#537d83')+'border-radius:67px 67px 8px 8px;box-shadow:inset -13px -8px #2b4350;',disc(78,75,84,47,M,bk,disc(36,7,31,23,Y))+box(65,13,9,62,bg(I))+disc(59,28,31,26,M,bk,disc(10,9,8,8,I))+disc(92,30,31,26,M,bk,disc(10,9,8,8,I))+zig(130,20,34,42,-5,Y,''))+box(28,123,192,21,bk+bg('#6b6a61')+'border-radius:4px;');
 case 'plants':return approvedStoryPlants();
 case 'seeds':return approvedStoryStore(true);
 case 'living':return deco(125,77,.31,'bunk');
 case 'radio':return approvedStoryRadio();
 case 'trolley':return approvedStoryTrolley();
 case 'stairs':return approvedStoryTunnel(true);
 case 'tunnel':return approvedStoryTunnel();
 case 'workshop':return approvedStoryWorkshop();
 case 'pump':return approvedStoryPump();
 case 'filter':return approvedStoryFilter();
 case 'service':return approvedStoryService();
 case 'tank':return approvedStoryTank();
 case 'battery':return approvedStoryBattery();
 case 'generator':return approvedStoryGenerator();
 case 'power':return approvedStoryPower();
 case 'lights':return approvedStoryLightRack();
 case 'cold':return approvedStoryCold();
 case 'press':return approvedStoryPress();
 case 'beacon':return approvedStoryBeacon();
 case 'cable':return approvedStoryCable();
 case 'herbarium':return approvedStoryArchive(true);
 case 'archive':return approvedStoryArchive();
 case 'storage':return approvedStoryStore();
 default:return folder(125,78,.43,-7,'',0);
 }
}

function approvedStoryLine(a,b,w,color,dependency=false,disabled=false){
 if(!a||!b)return '';
 const dx=b.cx-a.cx,dy=b.cy-a.cy,len=Math.hypot(dx,dy);if(!len)return '';
 const off=dependency?13:0,x=(a.cx+b.cx)/2-dy/len*off,y=(a.cy+b.cy)/2+dx/len*off;
 const angle=Math.atan2(dy,dx)*180/Math.PI;
 return center(x,y,len,w,(dependency?'border-top:5px dashed '+color+';opacity:.94;': 'border:5px solid var(--i);border-radius:5px;'+(disabled?'background:repeating-linear-gradient(120deg,var(--i) 0 14px,var(--y) 15px 28px);':'background:repeating-linear-gradient(90deg,#98876b 0 28px,#6d6554 29px 32px);box-shadow:inset 0 4px #b4a58c;'))+rot(angle),'','story-link','data-story-link="'+(dependency?'dependency':'passage')+'" data-from="'+esc(a.r.id)+'" data-to="'+esc(b.r.id)+'" data-available="'+(!disabled)+'"');
}
function approvedStoryMap(story,x,y,w,h,options={}){
 const rooms=(Array.isArray(story.rooms)?story.rooms:[]).filter(r=>r&&typeof r.id==='string'&&typeof r.title==='string');
 const regular=rooms.filter(r=>!Number.isInteger(r.slot)),secret=rooms.filter(r=>Number.isInteger(r.slot)).sort((a,b)=>a.slot-b.slot);
 const mapped=regular.length>0&&regular.every(r=>Number.isInteger(r.x)&&Number.isInteger(r.y)&&r.x>=0&&r.y>=0&&r.x<=20&&r.y<=20)&&story.topology;
 const cols=mapped?1+Math.max(...regular.map(r=>r.x)):Math.min(3,Math.max(1,regular.length));
 const rows=mapped?1+Math.max(...regular.map(r=>r.y)):Math.max(1,Math.ceil(regular.length/cols));
 const compact=h<520,margin=20,gap=18,bottom=secret.length?(compact?105:122):0;
 const knownHeight=h-2*margin-bottom-(secret.length?16:0);
 const rw=(w-2*margin-(cols-1)*gap)/cols,rh=(knownHeight-(rows-1)*gap)/rows;
 const position=new Map();let nodes=[];
 regular.forEach((r,i)=>{
  const col=mapped?r.x:i%cols,row=mapped?r.y:Math.floor(i/cols);
  const a={r,x:margin+col*(rw+gap),y:margin+row*(rh+gap),w:rw,h:rh};a.cx=a.x+a.w/2;a.cy=a.y+a.h/2;position.set(r.id,a);nodes.push(a);
 });
 secret.forEach((r,i)=>{
  const sw=Math.min(Math.max(180,(w-2*margin-28)/secret.length),w-2*margin),sx=(w-secret.length*sw-(secret.length-1)*18)/2+i*(sw+18);
  const a={r,x:sx,y:h-margin-bottom,w:sw,h:bottom};a.cx=a.x+a.w/2;a.cy=a.y+a.h/2;position.set(r.id,a);nodes.push(a);
 });
 const link=(l,dep=false)=>approvedStoryLine(position.get(l.from),position.get(l.to),dep?7:38,l.available===false?Y:M,dep,l.available===false);
 const paths=mapped?(story.topology.passages||[]).map(l=>link(l)).join(''):'';
 const dependencies=mapped?(story.topology.dependencies||[]).map(l=>link(l,true)).join(''):'';
 const changed=new Set(Array.isArray(options.changed)?options.changed:[]);
 const spotlight=options.spotlight||'';
 const markup=nodes.map(a=>{
    const r=a.r,status=approvedStoryStatus(r),locked=status.key==='locked';
    const title=locked?'Закрытый сектор '+(Number.isInteger(r.slot)?r.slot+1:''):r.title;
    const frame=locked?'border:6px dashed var(--i);':'border:6px solid var(--i);';
    // The condensed Cyrillic font still wraps long compound room names.
    // Allocate the second line from measured character budget, not raw title length.
    const maxRoomFont=compact?23:26, widthRoom=a.w-28;
    const titleFont=Math.max(15,Math.min(approvedStoryAuto(title,widthRoom,maxRoomFont,15),Math.floor(widthRoom*1.93/Math.max(1,title.length*.57))));
    const wraps=title.length*titleFont*.59>widthRoom;
    const labelH=wraps?Math.max(compact?42:48,Math.ceil(titleFont*2.08+8)):(compact?32:38),statusH=compact?28:31;
    const area=Math.max(24,a.h-labelH-statusH-14),artScale=Math.min((a.w-12)/250,area/129,.92);
    const art=place(approvedStoryRoomArt(r),a.w/2-6,labelH+area/2,250,155,artScale,0,'',0,status.key==='disabled'?'opacity:.23;filter:grayscale(.82);':'');
    const active=changed.has(r.id)||spotlight===r.id;
    return box(a.x,a.y,a.w,a.h,frame+'background:'+(locked?'repeating-linear-gradient(120deg,#45475a 0 16px,#353748 17px 32px)':status.key==='damaged'?'#765f39':'#426270')+';border-radius:13px;overflow:hidden;box-shadow:3px 5px var(--i),inset 0 0 0 5px #70838a;'+(active?'outline:5px solid var(--y);outline-offset:3px;'+anim('pop .55s .22s both'):''),
     box(0,labelH,a.w-12,area,'background:repeating-linear-gradient(90deg,transparent 0 65px,#182d39 66px 68px);border-bottom:4px solid #20303e;',many(4,k=>disc(9+(a.w-30)*(k%2),9+Math.max(0,area-22)*Math.floor(k/2),8,8,'#74868a','border:2px solid var(--i);')))+box(0,0,a.w-12,labelH,bg('#192934')+'border-bottom:4px solid var(--i);',
      approvedStoryWrap(title,(a.w-12)/2,labelH/2,a.w-20,labelH-5,titleFont,P),'story-room-title')+
     art+(status.key==='disabled'?box(0,labelH,a.w-12,area,'background:repeating-linear-gradient(0deg,transparent 0 17px,#100f18aa 18px 24px);'):'')+
     box(0,a.h-statusH-12,a.w-12,statusH,bg(status.color)+'border-top:4px solid var(--i);',
      approvedStoryWrap(status.mark+' '+status.label,(a.w-12)/2,statusH/2,a.w-17,statusH-6,approvedStoryAuto(status.label,a.w-38,compact?20:22,15),status.ink))+
     (mapped&&story.topology.entry===r.id?box(5,labelH+3,57,22,bg(Y)+'border:3px solid var(--i);',approvedStoryWrap('Вход',25,8,51,16,14,I)):''),'story-room-node',
     'data-story-room="'+esc(r.id)+'" data-story-status="'+status.key+'" data-story-art-kind="'+approvedStoryRoomKind(r)+'"'+(active?' data-story-changed="true"':''));
 }).join('');
 const panel=box(x,y,w,h,'background:repeating-linear-gradient(0deg,#172b3b 0 2px,transparent 3px 35px),repeating-linear-gradient(90deg,#172b3b 0 2px,transparent 3px 35px),#2c4655;border:9px solid var(--i);border-radius:26px;box-shadow:9px 10px var(--i),inset 0 0 0 6px #74868a;',
  box(8,8,w-34,h-34,'border:3px solid var(--i);border-radius:16px;pointer-events:none;')+paths+dependencies+markup,
  'story-field','data-story-field="true"');
 return panel;
}
function approvedStoryHeading(title,small,desc=''){
 const words=String(title||'').trim();
 return tag(small,800,48,28,M,-2,0,Math.min(660,Math.max(340,small.length*16+40)),'')+
  approvedStoryWrap(words,800,116,1460,97,Math.min(approvedStoryAuto(words,1390,75,37),Math.max(31,Math.floor(1390/Math.max(1,words.length*.54)))),P,-2,'-webkit-text-stroke:.08em var(--i);paint-order:stroke fill;text-shadow:4px 5px var(--i);')+
  (desc?copy(approvedStoryWords(desc),800,188,1390,65,Math.max(22,Math.min(32,Math.floor(2300/Math.max(1,desc.length)))),  'line-height:1.22;text-shadow:2px 3px var(--i);',''): '');
}
function approvedStoryRoster(v,ctx,ballot){
 const players=ctx.players||v.players||v.roster||[];
 const submitted=new Set(Array.isArray(ballot?.submittedIds)?ballot.submittedIds:[]);
 const eligibleIds=Array.isArray(ballot?.eligibleIds)?new Set(ballot.eligibleIds):null;
 const rows=Math.ceil(players.length/8),slots=Math.min(8,players.length)||1,step=Math.min(175,1440/slots);
 const headLine=box(0,703,1600,197,'background:#11101be8;border-top:6px solid var(--i);');
 const yBase=rows>1?764:794, rowGap=83, s=rows>1?.31:.56;
 return headLine+copy('Выбор тайный',800,716,380,26,21,'','')+
  players.map((p,i)=>{
    const row=Math.floor(i/8),len=Math.min(8,players.length-row*8),x=800+(i%8-(len-1)/2)*step,y=yBase+row*rowGap;
    const ix=ctx.index(p.id), done=submitted.has(p.id), off=p.online===false, no=eligibleIds&&!eligibleIds.has(p.id);
    // Always retain badge node count and position on polls.
    const color=done?M:off||no?'#4f5269':Y,mark=done?'✓':off||no?'×':'···';
    return box(x-76,y-36,152,80,'',
      head(ix,76,26,s,i%2?5:-5,'',0,'mini')+
      disc(111,38,30,30,color,'border:4px solid var(--i);box-shadow:2px 3px var(--i);',approvedStoryWrap(mark,11,11,25,23,18,done||!off&&!no?I:P))+
      approvedStoryWrap(p.name,76,64,152,22,approvedStoryAuto(p.name,125,20,13),P,0,'text-shadow:2px 2px var(--i);'),
      'story-voter','data-story-voter="'+esc(p.id)+'" data-submitted="'+(done?'true':'false')+'"');
  }).join('');
}
function approvedStoryOptions(options,x,y,w,h,ballotResult=null){
 const list=Array.isArray(options)?options:[];
 const compact=list.length>=3,step=h/Math.max(1,list.length);
 return list.map((o,i)=>{
   const active=o.enabled!==false, chosen=ballotResult&&ballotResult.optionId===o.id;
   const body=String(active?o.cost||'':'Недоступно. '+(o.reason||o.cost||'')), label=String(o.label||'Решение');
   const color=chosen?M:active?(i%2?Y:P):'#a0a1a1', count=ballotResult?.counts?.[o.id];
   const labelSize=approvedStoryAuto(label,w-38,compact?(label.length>36?22:26):(label.length>45?26:label.length>35?29:35),compact?18:23);
   const detailSize=Math.max(compact?14:20,Math.min(compact?19:24,Math.floor((compact?1850:1900)/Math.max(1,body.length))));
   return box(x,y+i*step,w,step-13,'border:7px solid var(--i);border-radius:12px;box-shadow:6px 7px var(--i);'+bg(color)+rot(i%2?1:-1)+
      'display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:'+(compact?5:12)+'px;padding:'+(compact?'5px 13px':'11px 16px')+';color:var(--i);',
      div('story-option-label',approvedStoryWords(label),'font-family:head;text-transform:uppercase;font-size:'+labelSize+'px;line-height:1.04;overflow-wrap:anywhere;max-width:100%;')+
      (body?div('story-option-detail',approvedStoryWords(body),'font-size:'+detailSize+'px;line-height:1.05;max-width:100%;overflow-wrap:anywhere;'):'')+
      (Number.isFinite(count)?tag(String(count),w-70,step-50,30,I,3,0,75,''):''),
      'story-option','data-story-option="'+esc(o.id)+'"'+(!active?' data-disabled="true"':''));
 }).join('');
}
function approvedStory(v,ctx){
 const story=v.story;if(!story||!Array.isArray(story.rooms))return null;
 const intro=v.phase==='intro'&&v.introBeat==='shelter',vote=v.phase==='story-vote',prepare=v.phase==='story-prepare',result=v.phase==='story-result';
 if(!intro&&!vote&&!prepare&&!result)return null;
 const ballot=story.ballot||{},pending=story.pending||{},out=story.result||{},isSecret=(vote?ballot.kind:out.kind)==='secret';
 const roomTitle=String(story.shelterTitle||v.scenario?.shelterTitle||'Убежище');
 const base=room(vote||prepare?'blue':'green')+all('','background:#10182085;');
 if(intro){
  const desc=String(v.scenario?.shelterDescription||v.scenario?.shelter||'');
  return base+approvedStoryHeading(roomTitle,'Ваше убежище')+
   approvedStoryMap(story,74,181,1050,583)+
   tag('Мест в укрытии',1350,242,31,P,2,0,300,'')+
   txt(String(v.capacity??'—'),1350,385,176,Y,-6,'punch',.36,360)+
   copy(approvedStoryWords(desc),1350,575,361,240,Math.max(20,Math.min(29,Math.floor(2400/Math.max(1,desc.length)))),'line-height:1.2;','')+
   copy('Коридоры — проходы; пунктир — связь помещений.',800,813,1240,50,30,'','');
 }
 if(vote||prepare){
  const title=isSecret?'Какой сектор открыть?':String(pending.title||'Выберите решение');
  const desc=isSecret?'Содержимое двух секторов пока неизвестно. Обследовать можно только один.':String(pending.description||'');
  const opts=Array.isArray(ballot.options)?ballot.options:(pending.options||[]);
  return base+approvedStoryHeading(title,isSecret?'Разведка убежища':'Событие убежища',desc)+
   approvedStoryMap(story,42,227,920,459)+
   approvedStoryOptions(opts,1001,234,555,opts.length>=3?408:382)+
   (vote?tag('Голоса  '+(Number(ballot.submitted)||0)+' / '+(Array.isArray(ballot.eligible)?ballot.eligible.length:Number(ballot.eligible)||0),1139,opts.length>=3?667:653,29,Y,-2,0,244,'')+center(1440,opts.length>=3?662:640,170,61,'display:grid;place-items:center;font-family:head;font-size:'+(opts.length>=3?43:49)+'px;line-height:1;color:var(--p);paint-order:stroke fill;-webkit-text-stroke:5px var(--i);text-shadow:4px 5px var(--i);','<span id="timer" aria-label="Время голосования"></span>')+approvedStoryRoster(v,ctx,ballot):
    box(0,703,1600,197,'background:#11101be8;border-top:6px solid var(--i);',
      pending.contribution?
      tag('Предложена открытая карта',390,55,33,M,-2,0,490,'')+
      copy(approvedStoryWords(pending.contribution.text),1080,99,890,136,35,'line-height:1.2;','')+
      copy('Вклад подтвердил '+approvedStoryWords((ctx.players||[]).find(p=>p.id===pending.contribution.playerId)?.name||'участник'),390,132,650,55,25,'',''):
      tag('Обсудите решение',800,61,38,Y,-2,0,440,'')+copy('Подходящие открытые карты можно предложить с телефона.',800,134,1420,62,32,'','')));
 }
 const title=String(out.label||'Результат решения'),consequence=String(out.consequence||'');
 const changed=story.rooms.filter(r=>(isSecret&&Number.isInteger(r.slot)&&r.status==='discovered')||r.status==='disabled'||r.status==='damaged').map(r=>r.id);
 const options=Array.isArray(out.options)?out.options:Array.isArray(ballot.options)?ballot.options:[];
 const summary=options.filter(o=>Number.isFinite(out.counts?.[o.id])).map(o=>String(o.label)+' — '+Number(out.counts[o.id]));
 return base+approvedStoryHeading(title,isSecret?'Сектор открыт':'Решение принято',consequence)+
  approvedStoryMap(story,42,240,1020,501,{changed})+
  star(1320,383,390,300,I,13,.72,4)+star(1320,383,358,267,M,13,.72,4)+
  txt(out.method==='tie'?'Жребий':out.method==='abstained'?'Без голосов':'Принято',1320,390,out.method==='abstained'?47:58,I,5,'punch',.3,380,'-webkit-text-stroke:0;text-shadow:none;')+
  (summary.length?summary.map((line,i)=>copy(approvedStoryWords(line),1320,(summary.length>=3?548:567)+i*53,446,50,Math.max(17,Math.min(summary.length>=3?22:25,Math.floor(460/Math.max(1,line.length*.52)))),'line-height:1.05;','')).join(''):'')+
  (out.rationale?copy(approvedStoryWords(out.rationale),1320,716,450,69,21,'line-height:1.2;',''):'')+
  tag('План обновлён',800,801,35,Y,-3,.3,420,'punch')+
  copy('Далее — следующий этап партии.',800,864,1410,35,29,'','');
}
