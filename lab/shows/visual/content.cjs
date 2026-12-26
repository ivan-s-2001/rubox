'use strict';
const cards={
 ring:'Обручальное кольцо',onionrings:'Луковые кольца',boxing:'Боксёрский ринг',
 key:'Ключ от замка',clef:'Скрипичный ключ',spring:'Ключ-родник',
 leaf:'Лист дерева',sheet:'Лист бумаги',calendar:'Лист календаря',
 taildog:'Хвост собаки',plane:'Хвост самолёта',queue:'Хвост очереди',
 wasp:'Оса',shark:'Акула',juice:'Сок',whale:'Кит',fir:'Ель',
 onion:'Луковица',bow:'Лук со стрелой',outfit:'Образ',
 mouse:'Мышь',pcmouse:'Компьютерная мышь',bat:'Летучая мышь',
 clock:'Часы',compass:'Компас',thermo:'Термометр',
 castle:'Замок-крепость',padlock:'Замок',zipper:'Застёжка-молния'
};
const questions=[
 {id:'a-ring',kind:'common',images:['ring','onionrings','boxing'],answer:'Кольцо',aliases:['кольцо','кольца','колечко'],explain:'Обручальное кольцо, луковые кольца и боксёрский ринг — кольцо.'},
 {id:'a-key',kind:'common',images:['key','clef','spring'],answer:'Ключ',aliases:['ключ','ключи','ключик'],explain:'Ключ от замка, скрипичный ключ и ключ-родник.'},
 {id:'a-sheet',kind:'common',images:['leaf','sheet','calendar'],answer:'Лист',aliases:['лист','листы','листок','листья'],explain:'Лист дерева, лист бумаги и лист календаря.'},
 {id:'a-tail',kind:'common',images:['taildog','plane','queue'],answer:'Хвост',aliases:['хвост','хвосты','хвостик'],explain:'Хвост собаки, самолёта и хвост очереди.'},
 {id:'r-kosa',kind:'rebus',images:['wasp'],left:'К +',right:'',answer:'Коса',choices:['Коса','Коза','Касса','Куст'],explain:'К + ОСА = КОСА.'},
 {id:'r-mak',kind:'rebus',images:['shark'],left:'М +',right:'− УЛА',answer:'Мак',choices:['Мак','Мула','Маяк','Мука'],explain:'М + (АКУЛА − УЛА) = МАК.'},
 {id:'r-som',kind:'rebus',images:['juice'],left:'',right:'− К + М',answer:'Сом',choices:['Сом','Сон','Сам','Сок'],explain:'СОК − К + М = СОМ.'},
 {id:'r-kitel',kind:'rebus',images:['whale','fir'],between:'+',left:'',right:'',answer:'Китель',choices:['Китель','Китёнок','Кирасир','Кительник'],explain:'КИТ + ЕЛЬ = КИТЕЛЬ, предмет формы.'},
 {id:'m-onion',kind:'match',images:['onion','bow','outfit'],prompt:'У всех трёх разный лук. Что к чему?',labels:['Слёзы','Стрела','Мода'],match:['Слёзы','Стрела','Мода'],answer:'Три вида лука',explain:'Луковица вызывает слёзы, лук стреляет стрелой, а «лук» в моде — образ.'},
 {id:'m-mouse',kind:'match',images:['mouse','pcmouse','bat'],prompt:'Три «мышки»: подбери их признаки.',labels:['Сыр','Курсор','Эхолокация'],match:['Сыр','Курсор','Эхолокация'],answer:'Мышиные дела',explain:'Грызун ассоциируется с сыром, компьютерная мышь управляет курсором, летучая мышь использует эхолокацию.'},
 {id:'m-device',kind:'match',images:['clock','compass','thermo'],prompt:'Что показывают эти приборы?',labels:['Время','Направление','Температуру'],match:['Время','Направление','Температуру'],answer:'Приборы',explain:'Часы показывают время, компас — направление, термометр — температуру.'},
 {id:'m-lock',kind:'match',images:['castle','padlock','zipper'],prompt:'Три предмета, которые можно назвать замком. Где они?',labels:['Крепость','Дверь','Куртка'],match:['Крепость','Дверь','Куртка'],answer:'Три замка',explain:'Замок-крепость, дверной замок и замок застёжки-молнии.'}
];
module.exports={cards,questions};
