import {setPublicState} from './stage.js';
const prompt='Сколько минут в сутках?',unit='мин';const players=['Участник 1','Участник 2','Участник 3','Участник 4','Участник 5'].map(name=>({name,ready:true}));let reveal=false;const btn=document.querySelector('#advance');
function collect(){setPublicState({phase:'collect',prompt,unit,players});btn.textContent='Раскрыть ответы';reveal=false;}
btn.addEventListener('click',()=>{if(reveal){collect();return;}
// Intentionally public, synthetic fixture. A real network host must send reveal data only after lock.
const values=[1200,1360,1480,1600,1800];setPublicState({phase:'reveal',prompt,unit,answer:1440,players:players.map((p,i)=>({...p,value:values[i]}))});btn.textContent='Снова скрыть';reveal=true;});collect();
