/** Pure markup generation benchmark, isolated from Chromium painting/DOM. */
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {performance} from 'node:perf_hooks';
const bundle=process.argv[2]||new URL('./public/approved-prototype.js',import.meta.url);
const fixture=JSON.parse(execFileSync(process.execPath,[new URL('./asset-perf-fixtures.mjs',import.meta.url).pathname],{encoding:'utf8'}));
const env=vm.createContext({window:{},document:{},console});
vm.runInContext(readFileSync(bundle,'utf8'),env);
const render=env.window.ShlyuzApproved.render;
const stats=Object.fromEntries(Object.entries(fixture).map(([name,v])=>{
 const players=v.players||v.roster||[],ctx={players,index:id=>players.findIndex(p=>p.id===id),name:id=>players.find(p=>p.id===id)?.name||'',urls:v.urls,rules:v.rulesGuide,narration:{text:'',active:false},metrics:[]};
 for(let i=0;i<30;i++)render(v,ctx);
 const times=[];let html='';for(let i=0;i<200;i++){const t=performance.now();html=render(v,ctx);times.push(performance.now()-t);}
 times.sort((a,b)=>a-b);
 return[name,{medianMs:times[100],p95Ms:times[190],htmlBytes:Buffer.byteLength(html)}];
}));
console.log(JSON.stringify(stats,null,2));
