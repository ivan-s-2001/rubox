/** Only a verified Qwen RU-Stress dry bank from the current source is eligible. Old
 * recordings or arbitrary environment paths never enable this automatically. */
import {createHash} from 'node:crypto';
import {readFileSync,lstatSync} from 'node:fs';
import {join} from 'node:path';
import {createVoiceBank} from './voice-bank.mjs';
import compiled from './content/studio/compiled.json' with {type:'json'};
const hash=b=>createHash('sha256').update(b).digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
import reference from "./content/voice-reference/profile.json" with {type:"json"};
export function currentDutyCatalogSha(){return hash(JSON.stringify(compiled,null,2)+'\n');}
function regular(dir,name,max){const path=join(dir,name),s=lstatSync(path);if(!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>max)throw Error('Некорректный файл банка: '+name);return path;}
export function inspectVerifiedDutyBank(dir,{catalogSha=currentDutyCatalogSha(),minimum=4000}={}){
 const info=lstatSync(dir);if(!info.isDirectory()||info.isSymbolicLink())throw Error('Нужна папка банка Дежурного');
 const profile=JSON.parse(readFileSync(regular(dir,'runtime-profile.json',32768),'utf8'));
 if(profile.format!=='shlyuz-duty-qwen-rustress-dry'||profile.version!==1||profile.verified!==true||profile.voice!==reference.voice||profile.profile!==reference.profile||profile.modelId!==reference.modelId||profile.modelRevision!==reference.modelRevision||profile.referenceSha256!==reference.referenceSha256||profile.compiledSha256!==catalogSha||!hex(profile.workerSha256)||!hex(profile.normalizationSha256)||!['bf16','fp32'].includes(profile.dtype)||!hex(profile.planSha256)||!hex(profile.bankIndexSha256)||!Number.isInteger(profile.count)||profile.count<minimum||profile.count>10000||profile.rate!==reference.sampleRate||typeof profile.sourceCommit!=='string'||!/^[a-f0-9]{40}$/.test(profile.sourceCommit))throw Error('Банк не соответствует выбранному сухому голосу или текущему каталогу');
 const manifestPath=regular(dir,'voice-bank.json',8*1024*1024),raw=readFileSync(manifestPath);
 if(hash(raw)!==profile.bankIndexSha256)throw Error('Индекс банка Дежурного повреждён');
 const m=JSON.parse(raw);if(m.codec!=='gzip-pcm16le-mono-shards'||m.clips?.length!==profile.count||m.sampleRate!==profile.rate||!Array.isArray(m.shards))throw Error('Количество/формат клипов не соответствует проверке');
 const files=['runtime-profile.json','voice-bank.json'];for(const [i,s] of m.shards.entries()){
  const name='voice-'+String(i).padStart(4,'0')+'.bin';if(s.file!==name)throw Error('Неверное имя части');regular(dir,name,1536*1024);files.push(name);
 }
 // Production loader checks exact shard sizes, offsets, every segment ID, and
 // each decrypted PCM checksum as it is played. Actions verified every clip.
 const bank=createVoiceBank({manifestPath,packPath:dir});
 return {profile,files,bank};
}
export function loadVerifiedDutyBank(dir,opts){return inspectVerifiedDutyBank(dir,opts).bank;}
