/* Public card and prop routing. Registered editor illustrations always win.
   Only the supplied words are inspected, never a hidden or opaque card ID. */
const inkProps=Object.freeze({...inkField,...inkWork,...inkCare,...inkLeisure,...inkShelter});
function inkDrawing(key,x,y,s=1){
 return place(fullArt('prop-'+key,inkProps[key]()),x,y,200,200,s,-4);
}
const inkOccupation=[
 [/театральных кукол/,'tumbler'],[/мотеля/,'house'],[/инкассатор/,'coin'],[/патологоанатом/,'stethoscope'],[/мясник/,'knife'],
 [/цирковых крыс/,'rat'],[/костюмер/,'sewing'],[/канализации/,'pipe'],[/выведению пятен/,'soap'],[/клоун/,'balloon'],
 [/дегустатор крепких напитков/,'flask'],[/дрессировщик/,'paw'],[/колбасного цеха/,'soup'],[/критик фильмов/,'clapper'],
 [/сборщик реквизита/,'roll'],[/писатель/,'book'],[/мастер памятников/,'skill'],[/в театре/,'theatre'],
 [/риелтор/,'house'],[/продавец обуви/,'boot'],[/модель/,'camera'],[/учитель/,'board'],[/сурдопереводчик/,'whisper'],[/стример/,'pad'],
 [/ветеринар/, 'paw'],[/фельдшер|терапевт|хирург|медик|санитар морга/,'stethoscope'],[/фармацевт/,'rxBottle'],
 [/пожарн/,'fire'],[/сварщик/,'welding'],[/водитель/,'steering'],[/автомеханик|механик|мастер по ремонту/,'wrench'],
 [/электрик/,'electric'],[/инженер очистных/,'tap'],[/инженер(?:[ ·]|$)|токарь/,'gear'],[/строител/,'hardhat'],[/столяр/,'saw'],
 [/ученый|биолог|лаборант/,'lab'],[/пекарь/,'bread'],[/повар|пищевого|критик ресторан/,'soup'],[/бариста/,'coffee'],
 [/фермер/,'seeds'],[/садовник/,'plant'],[/флорист/,'flower'],[/рыбак/,'fish'],[/программист/,'pc'],[/студент|библиотекарь/,'book'],
 [/картог|экскурсовод/,'map'],[/переводчик/,'globe'],[/геолог/,'compass'],[/бухгалтер/,'abacus'],[/кассир/,'coin'],
 [/психолог/,'brain'],[/швея|портной/,'sewing'],[/парикмахер/,'scissors'],[/дворник/,'broom'],[/тренер/,'weights'],
 [/фотограф|блогер/,'camera'],[/юрист|адвокат/,'judge'],[/комик|тамада|ведущий|певец|стендап/,'microphone'],
 [/кладовщик|инвентаризатор|реквизитор|оценщик вторсырья/,'roll'],[/актер|гример|сценограф/,'theatre'],[/режиссер/,'clapper'],
 [/фокусник/,'hatTrick'],[/диджей/,'record'],[/художник/,'palette'],[/метеоролог/,'weather'],
 [/котельной/,'thermometer'],[/почтальон/,'mail'],[/детектив/,'lens'],[/охранник/,'torch'],[/ассенизатор/,'plunger'],
 [/дезинфектор|инспектор санитар/,'mask'],[/буфетчик|бармен/,'coffee'],[/корректор|составитель|редактор/,'ledger']
];
const inkHealth=[
 [/полностью здоров/,'clear'],[/зуб/,'tooth'],[/астм/,'inhaler'],[/сниж.*слух|слухо|ушах|гиперакуз/,'hearing'],
 [/очк[иа]|близорук|дальнозор|миопи/,'glasses'],[/зрени|амблиоп|глаз/,'eye'],[/серд|давлен|гипертен|гипертон/,'pulse'],
 [/мигрен|головн.*бол/,'migraine'],[/аллерг|непереносимость/,'allergy'],[/легк[иое]х|трахеит|бронхит/,'lungs'],
 [/анеми|кровотеч|диабет/,'blood'],[/бессон|апноэ|нарушени.*сна/,'sleep'],[/травм|растяжен|перелом|повязк/,'bandage'],
 [/эпилеп|паническ|тревожн/,'brain'],[/терапи|таблет|назначенн.*препарат/,'pills'],[/температур/,'thermometer'],
 [/морская болезнь|укачиван/,'wave']
];
const inkInventory=[
 [/армированного скотч/,'tape'],[/^кукла /,'tumbler'],[/наждачн/,'toolbox'],[/доска и маркер/,'board'],[/рулон.*бумаг/,'paper'],
 [/спальн.*мешок/,'sleepingBag'],[/фонар/,'torch'],[/бинокл/,'binoculars'],[/кистей/,'brush'],[/компас/,'compass'],
 [/радиоприемник/,'receiver'],[/(?:^| )раци[ияю]/,'radio'],[/солнечн.*панел/,'solarPanel'],[/^аккумулят/,'battery'],[/термос/,'thermos'],
 [/верев|шпагат/,'rope'],[/канистр/,'can'],[/насос/,'pump'],[/топор/,'axe'],[/спичк/,'matches'],[/^нож/,'knife'],[/фляг/,'flask'],
 [/гаечных|отверток|пассатиж/,'toolbox'],[/паяльник/,'electric'],[/книг/,'book'],[/атлас|карта мест/,'map'],[/будильник/,'alarmClock'],
 [/семена/,'seeds'],[/риса|гороха|дрожжей|специй|сухарик/,'grain'],[/иголок|швейн/,'sewing'],[/кофе|кружек|стаканчик/,'coffee'],
 [/упаков.*огурц|банок/,'jar'],[/посуд|мясорубк|кухонных форм/,'soup'],[/кухонные весы/,'body'],[/колонк/,'soundBox'],
 [/термометр/,'thermometer'],[/туалетн.*бумаг/,'paper'],[/мыла|мыло/,'soap'],[/ткани|одеял|мешковин|коврик/,'blanket'],
 [/лейк/,'watering'],[/пластинк/,'record'],[/театральн|карнавал/,'theatre'],[/игральн/,'cards'],[/головолом/,'puzzle'],
 [/гитар/,'guitar'],[/зеркал/,'mirror'],[/мелков/,'palette'],[/табурет/,'stool'],[/складной таз/,'basin'],[/пуговиц/,'buttons'],
 [/тетрад|блокнот|бумаги|документ/,'ledger'],[/холодильн/,'bag'],[/контейнер|коробк|ящик|упаковок бумаг/,'carton'],[/резиновая утка/,'bathDuck'],
 [/наручник/,'cuff'],[/копилк/,'coin'],[/соус/,'sauce'],[/чемодан/,'bag'],[/зубных протез/,'tooth'],[/деда мороза/,'snow'],
 [/аптечн|анализов/,'prop-med'],[/перчаток/,'gloves']
];
const inkLeisureWords=[
 [/первую помощ|аптечк|санитаром/,'prop-med'],[/повязк/,'bandage'],[/пазл|квесте/,'puzzle'],[/кровь/,'blood'],
 [/сигналы для связи|(?:^| )раци[юя]|радиосвяз/,'radio'],[/карту местности|заблудил|схему маршрут/,'map'],[/обратный путь|знакомой улице/,'compass'],
 [/сигнал.*фонар/,'torch'],[/указател/,'sign'],[/проводов/,'electric'],[/аналогов.*час/,'watch'],[/коробк|упаковывает|упаковку/,'carton'],
 [/продукт.*хранени|признаки порчи/,'jar'],[/план.*помещ|план.*местнос/,'map'],[/печет хлеб|выпечка хлеб/,'bread'],
 [/блюд|кафе/,'soup'],[/стулья|мебель/,'stool'],[/одежд|швы|молнию на/,'sewing'],[/картон|вырезает/,'scissors'],
 [/запас[ыо]|расходник|учет вещей/,'roll'],[/часы|сменами|график дежур/,'clockCard'],[/поездк.*налегке/,'pack'],[/глухому|слышит|на слух/,'hearing'],
 [/переговор|собеседник|уладить|разговар|бытовые споры|молчани/,'whisper'],[/стирал|выводить стойкие/,'soap'],[/мелоди/,'headset'],
 [/табличк|обучает|объясняет правила/,'board'],[/суммы|устному счету/,'abacus'],[/рассортировать мелк|сортирует мелк/,'screws'],
 [/сводк|письма|сообщени|жалобу/,'mail'],[/список|договор|инструкци[юи]|книгу расход/,'ledger'],[/выиграл конкурс|победил в конкурсе/,'trophy'],
 [/ночью|не спал|ночные смены/,'sleep'],[/праздник|корпоративе/,'balloon'],[/съемк/,'clapper'],[/горячей лини/,'headset'],
 [/резьба по дерев/,'knife'],[/воздушных зме/,'kite'],[/оригами/,'paperBird'],[/йога/,'cushion'],[/из глины/,'pot'],
 [/генеалоги/,'houseTree'],[/игрушек/,'tumbler'],[/коллекционирование марок/,'mail'],[/коллекционирование (?!марок)/,'roll'],[/моделей|гравировк/,'screws'],[/гербар/,'plant'],
 [/видеоигр|игровых автомат/,'pad'],[/фокус.*карт|покер/,'cards'],[/настольн.*игр|настольн.*головолом/,'dice'],[/шахмат/,'chess'],
 [/кроссворд|викторин/,'puzzle'],[/велосипед|велоспорт/,'cycle'],[/фотограф/,'camera'],[/гитар/,'guitar'],[/караоке|пение|стендап/,'microphone'],
 [/астроном/,'telescope'],[/рыбал|рыболов|аквариум/,'fish'],[/плавани/,'wave'],
 [/вязание|вяжет|плетени/,'yarn'],[/вышив|рукодел|зашив|ниток|швейн|шов/,'sewing'],[/ремонт электрон|электриче/,'electric'],
 [/театр|спектакл|пантомим/,'theatre'],[/садовод|рассад|растени|зелень|теплиц/,'plant'],[/пчел/,'bee'],
 [/собак/,'paw'],[/путеводител|схему маршрут/,'map'],[/туризм|лагере|похода/,'tent'],[/прогулк|путешеств/,'pack'],[/ориентирован/,'compass'],
 [/танц|музыкальн/,'record'],[/каллиграфи|открыток|записок|дневник|журнал|завещани/,'ledger'],[/полк[ауи]|реставрация мебели/,'saw'],
 [/рисован|живопис/,'palette'],[/кулинар|столово|ужин|кухн/,'soup'],[/хранени.*продукт|варень/,'jar'],[/пивовар/,'coffee'],
 [/история|реставрация книг|сказок|чтение/,'book'],[/психологи/,'brain'],[/изучение языков/,'globe'],[/наблюдение за птицами/,'binoculars'],
 [/будильник/,'alarmClock'],[/часов/,'watch'],[/свечей/,'candle'],[/скакалк|узлы/,'rope'],[/погоды|метеоролог/,'weather'],[/соуса/,'sauce'],
 [/зубов/,'tooth'],[/наручник/,'cuff'],[/первой помощи/,'prop-med'],[/бюджет|расходов|деньг/,'coin'],[/выступал|выступление/,'microphone'],
 [/паводк|затоплен/,'wave'],[/переезд|переезж/,'bag'],[/голосован/,'ballot'],[/телефон/,'phone'],[/спорт|мяча/,'ball'],[/автомобил/,'car'],
 [/термометр/,'thermometer'],[/ножниц/,'scissors'],[/заклинивший кран/,'tap'],[/конденсат|техническую воду/,'drops'],[/фильтра для воды/,'room-tank'],
 [/пуговиц/,'buttons'],[/схему дежурств|расписани/,'calendar'],[/заряд|батаре/,'battery'],[/измеря.*детал/,'ruler'],[/радиолюбит/,'radio']
];
const inkFears=[
 [/пауков/,'spider-fear'],[/мышей|крыс/,'rat'],[/крови/,'blood'],[/глубокой воды|плавани/,'wave'],[/пчел/,'bee'],
 [/собак/,'paw'],[/зеркал/,'mirror'],[/стоматолог/,'tooth'],[/сирен/,'alarm'],[/грозы/,'weather'],[/шариков/,'balloon'],[/повязк/,'bandage']
];
function approvedCardSubject(card){
 const base=approvedCardKind(card);
 if(card.illustration||!['skill','phobia','dossier'].includes(base))return base;
 const id=card.categoryId||card.category, value=String(card.text||'').trim().toLowerCase().replace(/ё/g,'е');
 if(!value)return base;
 const list=id==='profession'?inkOccupation:id==='health'?inkHealth:id==='inventory'?inkInventory:id==='phobia'?inkFears:
   ['fact','skill','hobby'].includes(id)?inkLeisureWords:null;
 const found=list?.find(([regex])=>regex.test(value));
 if(found)return found[1];
 // A medical record, a bag and a notebook are category marks, never an
 // invented symptom or item. Custom or empty fields retain the neutral dossier.
 if(id==='health')return 'chart';
 if(id==='inventory')return 'bags';
 if(id==='hobby')return 'medal';
 if(id==='profession'&&value.includes('стаж'))return 'pass';
 if(id==='fact'&&value.length>19&&!/^(?:неизвестн|нет сведений)/.test(value))return 'memo';
 return base;
}

/* Legacy UI keys are translated once. The same silhouette works in room
   reports, the phone controller and the TV close-up. */
const inkGlyphs=Object.freeze({
 ...Object.fromEntries(['toilet','shower','cooker','prop-bunk','fan','generator','plant','lock','prop-med','rat','mould','pipe','toolbox','mask','pc','fire','freezer','kettle','pump','blanket','seeds','receiver','battery','flask','map','torch'].map((k,i)=>['r'+String(i+1).padStart(2,'0'),k])),
 ...Object.fromEntries(['axe','torch','radio','binoculars','compass','matches','sleepingBag','knife','prop-food','can','flask','seeds','chart','map','rope','battery'].map((k,i)=>['b'+String(i+1).padStart(2,'0'),k])),
 ...Object.fromEntries(['pulse','inhaler','glasses','migraine','bandage','thermometer','allergy','tooth','bandage','pills','eye','hearing','spider-fear','vaultDoor','sleep','blood'].map((k,i)=>['h'+String(i+1).padStart(2,'0'),k])),
 ...Object.fromEntries(['prop-med','wrench','welding','plant','soup','electric','rxBottle','radio','book','hardhat','fire','lab','compass','steering','brain','mask'].map((k,i)=>['p'+String(i+1).padStart(2,'0'),k])),
 cat05: 'weather',cat04:'wave',cat16:'plant',cat12:'solar',cat15:'oil',
 sys01:'signal',sys02:'muteBox',sys05:'book',sys10:'lock',sys04:'phone',
 prop04:'memo',prop07:'target',prop09:'target',badge07:'special',badge10:'scales',badge11:'map',badge12:'trophy',
 w01:'ballot',c07:'special',c08:'seat',c11:'prop-food',c12:'calendar',c13:'ruler',c14:'vaultDoor',c16:'alarm',
 stamp06:'wrench',bulb_off:'wait'
});
function inkGlyph(raw){
 const key=Object.hasOwn(inkGlyphs,raw)?inkGlyphs[raw]:raw;
 if(Object.hasOwn(inkProps,key))return {key,html:inkDrawing(key,100,100,.95)};
 if(key==='generator')return {key,html:place(approvedStoryGenerator(),100,100,250,156,.78)};
 if(raw!==key&&approvedStaticCardKinds.has(key))return {key,html:approvedOriginalCardProp(key,100,100,.71)};
 return null;
}
