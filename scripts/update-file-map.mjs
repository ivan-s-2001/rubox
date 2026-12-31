import {readdirSync,writeFileSync} from 'node:fs';
import {join,relative,dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=dirname(dirname(fileURLToPath(import.meta.url)));
const sections=['bunker-party','desktop','scripts','site'];
const excluded=new Set(['node_modules','__pycache__','web','out','voicebank','voice-stage','voice-runtime','server.cjs','studio']);
const artifactNames=new Set(['editor-data.js','compiled.json','approved-prototype.js','approved-layout.css','approved-catastrophe-intro.css']);
const tracked=new Set(execFileSync('git',['ls-files','--cached','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean));
const dirs=new Set([...tracked].flatMap(p=>{const a=p.split('/');return a.slice(0,-1).map((_,i)=>a.slice(0,i+1).join('/'));}));
const keep=(path,entry)=>{
 const rel=relative(root,path).replaceAll('\\','/');
 if(!(entry.isDirectory()?dirs.has(rel):tracked.has(rel)))return false;
 if(entry.name.startsWith('.')||entry.name.startsWith('hybrid-http-')||entry.name.startsWith('test-artifacts'))return false;
 if(rel.startsWith('desktop/')&&excluded.has(entry.name))return false;
 if(entry.name==='__pycache__'||entry.name==='node_modules')return false;
 return !/\.(?:png|webp|jpe?g|gif|ogg|wav|woff2?|ico|bmp|mp4|zip|exe|gz|pyc)$/i.test(entry.name);
};
const lines=['# Карта файлов «Шлюза»','','Генерируется командой `npm run docs:files`. Из файлов, добавленных в Git. Медиа и временные артефакты скрыты; файлы, создаваемые сборкой/компилятором, помечены.','','```text'];
function tree(path,prefix,depth){
 const entries=readdirSync(path,{withFileTypes:true}).filter(e=>keep(join(path,e.name),e)).sort((a,b)=>Number(b.isDirectory())-Number(a.isDirectory())||a.name.localeCompare(b.name,'en'));
 for(let i=0;i<entries.length;i++){
  const e=entries[i],last=i===entries.length-1,child=join(path,e.name);
  const mark=e.isDirectory()?'/':artifactNames.has(e.name)?' [generated]':'';
  lines.push(prefix+(last?'└── ':'├── ')+e.name+mark);
  if(e.isDirectory())tree(child,prefix+(last?'    ':'│   '),depth+1);
 }
}
for(const section of sections){lines.push(section+'/');tree(join(root,section),'',0);}
lines.push('```','');
writeFileSync(join(root,'docs','FILES.md'),lines.join('\n'));
