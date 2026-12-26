const content=[
["В каком году Юрий Гагарин совершил первый полёт человека в космос?",1961,"12 апреля 1961 года — полёт корабля «Восток-1»."],
["В каком году прошла Олимпиада в Москве?",1980,"XXII летние Олимпийские игры состоялись в 1980 году."],
["В каком году в России появились рубли с деноминацией в 1000 раз?",1998,"Деноминация началась 1 января 1998 года."],
["В каком году вышел первый фильм «Брат»?",1997,"Фильм Алексея Балабанова вышел в 1997 году."],
["В каком году в Сочи прошли зимние Олимпийские игры?",2014,"Олимпийские игры проходили в феврале 2014 года."],
["В каком году московский метрополитен открыл первую линию?",1935,"Первая очередь метро открылась 15 мая 1935 года."],
["В каком году состоялось Крещение Руси согласно летописной традиции?",988,"Традиционная историческая датировка — 988 год."],
["В каком году был выпущен первый спутник Земли?",1957,"Советский «Спутник-1» запустили 4 октября 1957 года."]
];
module.exports={
 rounds:5,duration:30,
 init(i){const [title,correct,fact]=content[i%content.length];return {title,correct,fact,min:900,max:2026}},
 submit(v,prompt){if(v===""||v===null||typeof v==="boolean")throw Error("Укажи год.");const n=Number(v);if(!Number.isInteger(n)||n<prompt.min||n>prompt.max)throw Error("Укажи год от "+prompt.min+" до "+prompt.max+".");return n},
 score(round,players){return Object.fromEntries(players.map(p=>{const a=round.answers[p.id];return[p.id,a===undefined?0:Math.max(0,1000-Math.abs(a-round.prompt.correct)*25)]}))},
 result(round,players){return {correct:round.prompt.correct,fact:round.prompt.fact,rows:players.map(p=>({id:p.id,name:p.name,answer:round.answers[p.id]??null,points:this.score(round,players)[p.id]}))}},
};
