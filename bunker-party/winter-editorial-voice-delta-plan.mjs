import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const [bankPath,contentPath,outDir]=process.argv.slice(2);if(!bankPath||!contentPath||!outDir)throw Error('Usage: bank-manifest winter-content outputDir');
const old=JSON.parse(readFileSync(bankPath,'utf8')),winter=JSON.parse(readFileSync(contentPath,'utf8'));const sha=t=>createHash('sha256').update(t,'utf8').digest('hex');
const normalize=t=>String(t??'').normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Cs}<>]/gu,' ').replace(/\s+/gu,' ').trim().replace(/м²/gu,'квадратных метров').replace(/°C/gu,'градусов Цельсия');
const sentence=t=>/[.!?…]$/u.test(t)?t:t+'.';
const entries=new Map(old.segments.map(s=>[s.id,{...s}])),renders=new Map(old.segments.map(s=>[s.audioId,{id:s.audioId,text:s.renderText,kind:'existing'}]));
if(renders.size!==old.clips.length||old.clips.some(c=>!renders.has(c.id)))throw Error('Old render coverage mismatch');
function add(value,kind){const text=normalize(value),id=sha(text);if(!text||text.length>1600)throw Error('Invalid text');if(entries.has(id))return;let renderText=kind==='room'?text.replace(/[,.]$/u,''):text;const audioId=sha(renderText),pauseMs=/[.!?…]$/u.test(text)?140:/,$/u.test(text)?65:/—$/u.test(text)?50:35;entries.set(id,{id,text,kind,audioId,renderText,pauseMs});if(!renders.has(audioId))renders.set(audioId,{id:audioId,text:renderText,kind});}
// Append only new editorial narration, not a second render of the 0.7.0 title/card bank.
for(const cards of Object.values(winter.categories))for(const c of cards)add(sentence(c.description),'card-description');
for(const mode of ["family","adult"])for(const line of winter.greeting[mode])add(sentence(line),'greeting');
for(const s of winter.scenarios){const e=s.editorial;add(sentence(e.shelterDescription),'shelter-context');for(const line of Object.values(e.hooks))add(sentence(line),'shelter-hook');for(const line of Object.values(e.rooms))add(sentence(line),'room-description');for(const line of Object.values(e.catastropheRemarks))add(sentence(line),'catastrophe-remark');}
add(sentence(winter.damagedRoomRemark),'room-damage-note');
const sorted=(m)=>[...m.values()].sort((a,b)=>a.id.localeCompare(b.id));const plan={version:1,segments:sorted(entries),renders:sorted(renders)};const oldIds=new Set(old.clips.map(x=>x.id)),newRenders=plan.renders.filter(r=>!oldIds.has(r.id));const oldSegIds=new Set(old.segments.map(x=>x.id)),newSegments=plan.segments.filter(s=>!oldSegIds.has(s.id));
for(const s of old.segments)if(JSON.stringify(entries.get(s.id))!==JSON.stringify(s))throw Error('Old segment changed');
mkdirSync(outDir,{recursive:true});writeFileSync(join(outDir,'combined-plan.json'),JSON.stringify(plan,null,2)+'\n');writeFileSync(join(outDir,'segments.json'),JSON.stringify({version:1,renders:newRenders,segments:newSegments},null,2)+'\n');console.log({old:old.clips.length,newRenders:newRenders.length,newSegments:newSegments.length,totalRenders:plan.renders.length,chars:newRenders.reduce((a,b)=>a+b.text.length,0),byKind:Object.fromEntries([...new Set(newRenders.map(x=>x.kind))].map(k=>[k,newRenders.filter(x=>x.kind===k).length]))});
