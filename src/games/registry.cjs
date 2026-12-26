const MIN_PLAYERS=4,MAX_PLAYERS=10;
const games = [
  {id:"spoil",name:"Ложка дёгтя",min:MIN_PLAYERS,max:MAX_PLAYERS,minutes:12,theme:"spoil",host:"Надя Негодяева",tag:"Испорть идеальный день",ready:true},
  {id:"year",name:"Это когда было?",min:MIN_PLAYERS,max:MAX_PLAYERS,minutes:10,theme:"year",host:"Семён Хронограф",tag:"Проверь, как давно это было",ready:true},
  {id:"wave",name:"На одной волне",min:MIN_PLAYERS,max:MAX_PLAYERS,minutes:10,theme:"wave",host:"Волна и Искра",tag:"Узнай, кто думает как ты",ready:true},
  {id:"word-remix",name:"Жалобная книга",min:MIN_PLAYERS,max:MAX_PLAYERS,minutes:"15–28",theme:"word-remix",host:"Кот Баюн",tag:"Ответь на сказочные жалобы из чужих слов",ready:true},
  {id:"chat",name:"Ответить всем"},{id:"merch",name:"Шмотки на миллион"},{id:"orchestra",name:"Оркестр ЖКХ"},{id:"cult",name:"Секта совпадений"},{id:"detective",name:"Следствие ведут соседи"},{id:"legend",name:"Быль да небыль"},{id:"pastry",name:"Кондитерский позор"},{id:"dub",name:"Киноозвучка"},{id:"face",name:"Физиономии"},{id:"card",name:"Открыточная паника"},{id:"sort",name:"Сортировка века"},{id:"debate",name:"Круглый стол с табуретками"}
].map(g=>({min:MIN_PLAYERS,max:MAX_PLAYERS,...g}));
module.exports={games,MIN_PLAYERS,MAX_PLAYERS,ready:games.filter(g=>g.ready)};
