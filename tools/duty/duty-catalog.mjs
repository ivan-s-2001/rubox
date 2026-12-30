import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,readdirSync,lstatSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {normalize,readPCM16} from './voice-bank.mjs';
export const sha=x=>createHash('sha256').update(x).digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const key=x=>typeof x==='string'&&/^bunker\.[a-z][a-z0-9.-]{0,80}$/.test(x)&&!x.includes('..');
function checked(s) {
  if(typeof s.text!=='string'||!s.text||s.text.length>1600||normalize(s.text)!==s.text||
     typeof s.renderText!=='string'||!s.renderText||s.renderText.length>1600||normalize(s.renderText)!==s.renderText||
     s.id!==sha(s.text)||s.audioId!==sha(s.renderText)||!Number.isInteger(s.pauseMs)||s.pauseMs<0||s.pauseMs>500)throw Error('Неверная запись: '+s.text);
  return {id:s.id,text:s.text,renderText:s.renderText,audioId:s.audioId,pauseMs:s.pauseMs};
}
export function loadPlan(manifest,catalog){
 const base=JSON.parse(readFileSync(manifest,'utf8')).segments;
 if(!Array.isArray(base)||!base.length)throw Error('Пустой основной банк');
 const segments=new Map();
 for(const s of base){const x=checked(s);if(segments.has(x.id))throw Error('Повтор основного ID');segments.set(x.id,x);}
 const c=JSON.parse(readFileSync(catalog,'utf8'));
 if(c.version!==1||!c.pools||Array.isArray(c.pools))throw Error('Неверный формат каталога событий');
 const pools={};
 for(const [cue,modes] of Object.entries(c.pools).sort(([a],[b])=>a.localeCompare(b,'en'))){
  if(!key(cue)||!modes||Object.keys(modes).some(m=>m!=='family'&&m!=='adult'))throw Error('Неверное событие '+cue);
  pools[cue]={};
  for(const mode of ['family','adult']){
   if(!Array.isArray(modes[mode])||modes[mode].length>80)throw Error('Неверный пул '+cue+'/'+mode);
   const seen=new Set(),audios=new Set();pools[cue][mode]=modes[mode].map(v=>{
    const x=checked({id:sha(v.text??''),text:v.text,renderText:v.renderText,audioId:sha(v.renderText??''),pauseMs:v.pauseMs??220});
    if(v.id!==undefined&&v.id!==x.id)throw Error('Неверный ID '+v.text);
    if(v.audioId!==undefined&&v.audioId!==x.audioId)throw Error('Неверный audio ID '+v.text);
    if(seen.has(x.id)||audios.has(x.audioId))throw Error('Повтор в '+cue+'/'+mode);seen.add(x.id);audios.add(x.audioId);
    const old=segments.get(x.id);
    if(old&&old.audioId!==x.audioId)throw Error('Конфликт произношения '+v.text);
    if(!old)segments.set(x.id,x);
    return {...(old??x),file:cue+'/'+mode+'/'+x.audioId+'.wav'};
   });
  }
 }
 if(!Object.keys(pools).length)throw Error('Нет событий в каталоге');
 const list=[...segments.values()],fingerprint=sha(JSON.stringify({segments:list,pools}));
 return {version:1,fingerprint,segments:list,pools};
}
export function pickVariant(catalog,cueKey,{mode,recentIds=[],rng=Math.random}={}){
 if(!['family','adult'].includes(mode))return null;
 const variants=catalog.pools?.[cueKey]?.[mode];if(!variants?.length)return null;
 const recent=new Set(recentIds),fresh=variants.filter(v=>!recent.has(v.id));
 const pool=fresh.length?fresh:variants.filter(v=>v.id!==recentIds.at(-1));
 const selected=pool.length?pool:variants;
 return selected[Math.floor(Math.max(0,Math.min(.999999999,rng()))*selected.length)];
}
export function exportEvents(plan,cache,stage){
 const root=join(stage,'events'),pools={};
 mkdirSync(root,{recursive:true});
 for(const [cue,modes] of Object.entries(plan.pools)){
  pools[cue]={};
  for(const mode of ['family','adult']){
   pools[cue][mode]=modes[mode].map(v=>{
    const source=join(cache,v.audioId+'.wav'),dest=join(root,v.file),wav=readFileSync(source),{rate,pcm}=readPCM16(wav);
    mkdirSync(dirname(dest),{recursive:true});copyFileSync(source,dest);
    return {...v,wavSha256:sha(wav),sampleRate:rate,pcmBytes:pcm.length};
   });
  }
 }
 const index=JSON.stringify({version:1,fingerprint:plan.fingerprint,pools},null,2)+'\n';
 writeFileSync(join(root,'index.json'),index);writeFileSync(join(stage,'voice-pools.json'),index);
}
export function verifyEvents(plan,bank){
 const root=join(bank,'events'),m=JSON.parse(readFileSync(join(root,'index.json'),'utf8'));
 if(readFileSync(join(bank,'voice-pools.json'),'utf8')!==readFileSync(join(root,'index.json'),'utf8')||m.version!==1||m.fingerprint!==plan.fingerprint)throw Error('Банк создан для другой версии текста');
 const expected=new Set(['index.json']);let count=0;
 if(JSON.stringify(Object.keys(m.pools))!==JSON.stringify(Object.keys(plan.pools)))throw Error('Неверные события');
 for(const [cue,modes] of Object.entries(plan.pools))for(const mode of ['family','adult']){
  const actual=m.pools[cue][mode];
  if(!Array.isArray(actual)||actual.length!==modes[mode].length)throw Error('Неполный пул');
  for(let i=0;i<actual.length;i++){
   const v=actual[i],x=modes[mode][i];
   for(const k of Object.keys(x))if(v[k]!==x[k])throw Error('Смещена привязка '+x.text);
   const f=join(root,x.file),st=lstatSync(f);if(!st.isFile()||st.isSymbolicLink())throw Error('Не файл WAV');
   const wav=readFileSync(f),{rate,pcm}=readPCM16(wav);
   if(!hex(v.wavSha256)||sha(wav)!==v.wavSha256||rate!==v.sampleRate||pcm.length!==v.pcmBytes)throw Error('Повреждён WAV: '+x.file);
   expected.add(x.file);count++;
  }
 }
 function scan(dir,rel=''){for(const name of readdirSync(dir)){const f=join(dir,name),r=rel+name,st=lstatSync(f);if(st.isSymbolicLink())throw Error('Ссылка в банке');if(st.isDirectory())scan(f,r+'/');else if(!expected.delete(r))throw Error('Лишний файл '+r);}}
 scan(root);if(expected.size)throw Error('Не хватает WAV');
 return count;
}
