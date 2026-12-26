const prompts=[
["Отпуск наконец согласовали. Осталась одна проблема…","Сочини неожиданное условие, которое всё испортит."],
["Соседи впервые не шумели всю ночь. Утром выяснилось…","Придумай абсурдное объяснение."],
["Нашёл купюру в старой куртке. Только вот…","Закончи фразу так, чтобы радость мгновенно исчезла."],
["Все родственники наконец собрались за праздничным столом. Но…","Разрушь идиллию одной безобидной шуткой."],
["Взяли лучший номер в гостинице. В описании забыли уточнить…","Придумай один непредвиденный недостаток."],
["Зарплата пришла раньше срока. В сообщении банка…","Добавь смешную неприятность."],
["Пятница. Никто не пишет про работу. Вдруг…","Придумай самый нелепый поворот."],
["Подарили именно то, о чём мечтал. Есть только один нюанс…","Одна шутка, без настоящих оскорблений."]
];
const norm=v=>typeof v==="string"?v.trim().slice(0,160):"";
module.exports={
  rounds:3,duration:40,voteDuration:25,
  init(i){const [title,instruction]=prompts[i%prompts.length];return{title,instruction}},
  submit(v){const s=norm(v);if(!s)throw Error("Напиши хотя бы одну фразу.");return s},
  vote:true,
  options(round){return Object.entries(round.answers).map(([id,text])=>({id,text}))},
  score(round,players){
    const votes=Object.values(round.votes);return Object.fromEntries(players.map(p=>[p.id,votes.filter(v=>v===p.id).length*100]));
  },
  result(round,players){return {rows:this.options(round).map(o=>({...o,name:players.find(p=>p.id===o.id)?.name,points:Object.values(round.votes).filter(v=>v===o.id).length*100}))}},
};
