import fs from 'node:fs';
import path from 'node:path';
import {canonicalHash} from './stress-run.mjs';
const root=process.argv[2];if(!root)throw Error('Missing sample run');
const dirs=fs.readdirSync(root,{withFileTypes:true}).filter(x=>x.isDirectory()&&/^[a-f0-9]{20}$/.test(x.name));
if(dirs.length!==1)throw Error('Expected single exact-engine run');const dir=path.join(root,dirs[0].name);
const p=JSON.parse(fs.readFileSync(path.join(dir,'sample-proof.json'),'utf8'));
if(p.version!==1||p.clips.length!==3||p.engineHash.slice(0,20)!==dirs[0].name)throw Error('Expected 3 verified samples');
const a={approved:true,proofHash:canonicalHash(p),reviewNote:'User approved exact-source Q8_0/BF16 RU-Stress ICL cloud sample on 2026-12-30 14:13 MSK. User explicitly authorized public GitHub Actions results at 14:31 MSK. Three same-engine resident technical sample checks passed; no new subjective listening claimed.'};
const f=path.join(dir,'approval.json');if(fs.existsSync(f)){const old=JSON.parse(fs.readFileSync(f,'utf8'));if(old.approved===true&&old.proofHash===a.proofHash&&old.reviewNote===a.reviewNote){console.log('Approval unchanged');process.exit(0)}throw Error('Conflicting sample approval');}
fs.writeFileSync(f+'.tmp',JSON.stringify(a,null,2)+'\n');fs.renameSync(f+'.tmp',f);console.log('Verified sample proof:',a.proofHash);
