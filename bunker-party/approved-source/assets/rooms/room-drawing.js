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

