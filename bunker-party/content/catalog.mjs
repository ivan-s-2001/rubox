#!/usr/bin/env node
// Safe offline authoring CLI. Validation does not install or activate a pack.
import {readFileSync,writeFileSync,statSync,renameSync,unlinkSync} from 'node:fs';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {validateExtension,summarizeExtension} from './catalog-validator.mjs';
import {compileExtension,EMPTY_EXTENSION} from './active-catalog.mjs';
import {familyPack,adultPack} from '../audience.mjs';
import {validatePack} from '../rules.ts';
import {requireFeasibleAgePool} from './card-definitions.mjs';
import classic from '../classic.json' with {type:'json'};
export {validateExtension,summarizeExtension};
const MAX=4*1024*1024;
export function readExtension(file){
 const info=statSync(file);if(!info.isFile()||info.size>MAX)throw Error('Нужен JSON-файл не более 4 МБ');
 try{return JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));}catch(e){throw Error('Не удалось разобрать JSON: '+e.message);}
}
const activePath=fileURLToPath(new URL('./active-extension.json',import.meta.url));
function activate(record){
 // The entire candidate is validated by both real audience deck builders before
 // replacing the active file. Existing process is unchanged until restart.
 requireFeasibleAgePool(validatePack(familyPack(classic,record)));requireFeasibleAgePool(validatePack(adultPack(classic,record)));
 const temp=activePath+'.tmp-'+process.pid;
 try {writeFileSync(temp,JSON.stringify(record,null,2)+'\n',{encoding:'utf8',flag:'wx',mode:0o644});renameSync(temp,activePath);}catch(error){try{unlinkSync(temp)}catch{}throw error;}
}
export function cli(args){
 const [command,input,output,flag]=args;
 if(!command||command==='--help'||command==='-h'){
  console.log('node content/catalog.mjs validate <файл.json>\nnode content/catalog.mjs export <файл.json> <новый-файл.json>\nnode content/catalog.mjs compile <файл.json> <новый-файл.json> [--approve-family]\nnode content/catalog.mjs activate <файл.json> [--approve-family]\nnode content/catalog.mjs deactivate\nActivate заменяет локальное расширение после проверки обоих наборов. Перезапустите игру. Новые события и голосовые записи требуют отдельной реализации. Активированные аватары доступны по дополнительным слотам.');return 0;
 }
 if(command==='deactivate'&&args.length===1){try{activate(EMPTY_EXTENSION);console.log('Расширение отключено. Перезапустите игру.');return 0;}catch(e){console.error(e.message);return 2;}}
 const syntax=command==='validate'&&args.length===2||command==='export'&&args.length===3||command==='compile'&&(args.length===3||args.length===4&&flag==='--approve-family')||command==='activate'&&(args.length===2||args.length===3&&output==='--approve-family');
 if(!syntax||!input){console.error('Неверные аргументы. Используйте --help.');return 2;}
 try{
  const data=readExtension(input),result=summarizeExtension(data);
  if(!result.valid){for(const {path,message} of result.errors)console.error(`${path}: ${message}`);return 1;}
  if(command==='export')writeFileSync(output,JSON.stringify(data,null,2)+'\n',{encoding:'utf8',flag:'wx',mode:0o644});
  if(command==='compile'||command==='activate'){
   const record=compileExtension(data,{approveFamily:args.includes('--approve-family')});
   requireFeasibleAgePool(validatePack(familyPack(classic,record)));requireFeasibleAgePool(validatePack(adultPack(classic,record)));
   if(command==='compile')writeFileSync(output,JSON.stringify(record,null,2)+'\n',{encoding:'utf8',flag:'wx',mode:0o644});else activate(record);
   console.log('Катастрофы, карточки и слоты аватаров проверены. Для активного набора перезапустите игру. Новые события и голосовые cue требуют отдельной интеграции.');
  }
  console.log(JSON.stringify({id:result.id,counts:result.counts,valid:true},null,2));return 0;
 }catch(error){console.error(error.message);return 2;}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)process.exitCode=cli(process.argv.slice(2));
