/** Local CLI. Loading/validation does not mutate live game; activation is atomic
 * and must be applied by runtime on restart, never by a remote player. */
import fs from 'node:fs/promises';
import {resolve,dirname,join,relative} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {validateAudioFilesOnDisk} from './audio-disk-validator.mjs';
import {EMPTY_STUDIO_RECORD,reviewedHash,createActiveStudioRecord,validateActiveStudioRecord} from './active-record.mjs';
export {EMPTY_STUDIO_RECORD,reviewedHash,createActiveStudioRecord,validateActiveStudioRecord};
import {safePath,canonical,validateStudioPack,compileStudioPack} from './validator.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
export const CATALOG_DIR=resolve(HERE,'../catalog'),ACTIVE_PATH=join(HERE,'active.json');
const LIMIT=16*1024*1024;
async function readJson(path){const stat=await fs.lstat(path);if(!stat.isFile()||stat.size>LIMIT)throw Error('Неверный или слишком большой JSON: '+path);return JSON.parse(await fs.readFile(path,'utf8'));}
export async function loadStudioPack(source=CATALOG_DIR){
 const root=resolve(source),stat=await fs.lstat(root);
 if(stat.isSymbolicLink())throw Error('Ссылки на файлы не поддерживаются');
 if(stat.isFile())return readJson(root);
 if(!stat.isDirectory())throw Error('Нужен JSON или каталог');
 let bytes=0,count=0;const files=Object.create(null);
 async function walk(dir){
  for(const entry of await fs.readdir(dir,{withFileTypes:true})){
   const path=join(dir,entry.name),rel=relative(root,path).split(/[\\/]/).join('/');
   if(entry.isSymbolicLink())throw Error('Символическая ссылка запрещена: '+rel);
   if(entry.isDirectory()){await walk(path);continue;}
   if(!entry.isFile()||!safePath(rel))throw Error('Небезопасный файл: '+rel);
   const st=await fs.stat(path);bytes+=st.size;count++;
   if(bytes>LIMIT||count>2000)throw Error('Каталог превышает допустимый размер');
   files[rel]=await readJson(path);
  }
 }
 await walk(root);
 return {format:'shlyuz-studio-pack',version:1,files};
}
async function atomicJson(path,data,{overwrite=true}={}){
 const dest=resolve(path),tmp=join(dirname(dest),'.studio-'+randomUUID()+'.tmp');
 const value=JSON.stringify(canonical(data),null,2)+'\n';if(Buffer.byteLength(value)>LIMIT)throw Error('JSON превышает размер 16 МБ');
 await fs.writeFile(tmp,value,{flag:'wx',mode:0o600});
 try{if(overwrite)await fs.rename(tmp,dest);else{await fs.link(tmp,dest);await fs.unlink(tmp);}}
 catch(e){await fs.rm(tmp,{force:true});throw e;}
}
export async function activateStudioPack(pack,opts={},path=ACTIVE_PATH){const record=createActiveStudioRecord(pack,opts);const errors=validateAudioFilesOnDisk(pack.files,pack.files['manifest.json']);if(errors.length)throw Error(errors.map(x=>x.path+': '+x.message).join('\n'));await atomicJson(path,record);return record;}
export async function readActiveStudio(path=ACTIVE_PATH){return validateActiveStudioRecord(await readJson(path));}
export async function exportStudioPack(pack,path){const result=validateStudioPack(pack);if(!result.valid)throw Error(result.errors.map(x=>x.path+': '+x.message).join('\n'));await atomicJson(path,pack,{overwrite:false});}
async function cli(){
 const [command,...args]=process.argv.slice(2),flags=args.filter(x=>x.startsWith('--')),pos=args.filter(x=>!x.startsWith('--'));
 if(command==='deactivate'){await atomicJson(ACTIVE_PATH,EMPTY_STUDIO_RECORD);console.log('Каталог отключён. Перезапустите игру.');return;}
 if(!['validate','compile','export','activate'].includes(command)){throw Error('Использование: node content/studio/catalog.mjs validate|compile|export|activate [каталог или JSON] [выходной JSON] [--approve-family]');}
 const source=pos[0]??CATALOG_DIR,pack=await loadStudioPack(source),result=validateStudioPack(pack);
 if(!result.valid)throw Error(result.errors.map(x=>x.path+': '+x.message).join('\n'));
 if(command==='validate'){console.log('Каталог корректен:',result.catalog.categories.length,'категорий,',result.catalog.catastrophes.length,'катастроф');return;}
 if(command==='export'){await exportStudioPack(pack,pos[1]??resolve('studio-pack.json'));console.log('Экспорт создан.');return;}
 if(command==='compile'){await atomicJson(pos[1]??join(HERE,'compiled.json'),compileStudioPack(pack));console.log('Компиляция выполнена; активный каталог не изменён.');return;}
 let baselineHash=null;try{baselineHash=(await readJson(join(HERE,'baseline-review.json'))).reviewedFamilyHash;}catch{}
 await activateStudioPack(pack,{approveFamily:flags.includes('--approve-family'),baselineHash});console.log('Активный каталог записан. Для применения нужен перезапуск после подключения загрузчика.');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)cli().catch(error=>{console.error(error.message);process.exitCode=1;});
