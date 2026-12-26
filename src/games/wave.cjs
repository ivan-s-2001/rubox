const prompts=[
["Что обычно лежит в ящике, который никто не разбирал годами?","Назови до трёх предметов."],
["Что в России чаще всего покупают к празднику?","Назови до трёх вещей."],
["Какое слово первым приходит на ум при слове «очередь»?","Напиши до трёх ассоциаций."],
["Что чаще всего забывают перед выходом из дома?","Назови до трёх вещей."],
["Что можно найти на даче у бабушки?","Назови до трёх предметов."],
["На что люди вечно жалуются в дороге?","Напиши до трёх коротких ассоциаций."]
];
const normal=v=>v.normalize("NFKC").toLowerCase().replace(/ё/g,"е").replace(/[^\p{L}\p{N}\s-]/gu,"").trim().replace(/\s+/g," ");
module.exports={
 rounds:4,duration:45,
 init(i){let [title,instruction]=prompts[i%prompts.length];return {title,instruction}},
 submit(v){if(!Array.isArray(v)||v.length>3)throw Error("Добавь до трёх слов.");const clean=v.filter(s=>typeof s==="string").map(s=>s.trim().slice(0,35)).filter(Boolean);const seen=new Set(),out=[];for(const s of clean){const n=normal(s);if(n&&!seen.has(n)){seen.add(n);out.push(s)}}if(!out.length)throw Error("Напиши хотя бы одну ассоциацию.");return out},
 matches(r){const groups=new Map();for(const [id,words] of Object.entries(r.answers)){for(const word of words){const k=normal(word);if(!groups.has(k))groups.set(k,{word,ids:[]});groups.get(k).ids.push(id)}}return [...groups.values()]},
 score(r,players){const g=this.matches(r);return Object.fromEntries(players.map(p=>[p.id,g.filter(x=>x.ids.includes(p.id)).reduce((a,x)=>a+Math.max(0,x.ids.length-1)*100,0)]))},
 result(r,players){return {groups:this.matches(r).map(x=>({word:x.word,names:x.ids.map(id=>players.find(p=>p.id===id)?.name),ids:x.ids})),rows:players.map(p=>({id:p.id,name:p.name,points:this.score(r,players)[p.id]}))}},
};
