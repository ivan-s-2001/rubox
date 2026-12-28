import {readFile,mkdir,writeFile,rename} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {randomBytes} from 'node:crypto';
import {validatePack,type Pack} from '../src/games/na-glaz/rules';
export class PackStore{
 private current!:Pack;
 private writing:Promise<unknown>=Promise.resolve();
 constructor(private readonly file=resolve('data/na-glaz-pack.json'),private readonly defaults=resolve('src/games/na-glaz/content.json')){}
 async init(){
  const initial=validatePack(JSON.parse(await readFile(this.defaults,'utf8')));
  try{this.current=validatePack(JSON.parse(await readFile(this.file,'utf8')))}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT'){console.error('Повреждён пользовательский набор; исходный файл сохранён.',e)}this.current=initial}
 }
 get(){return this.current}
 save(raw:unknown):Promise<Pack>{const safe=validatePack(raw);const next=this.writing.catch(()=>{}).then(async()=>{await mkdir(dirname(this.file),{recursive:true});const tmp=this.file+'.'+randomBytes(8).toString('hex')+'.tmp';await writeFile(tmp,JSON.stringify(safe,null,2)+'\n',{flag:'wx',mode:0o600});await rename(tmp,this.file);this.current=safe;return safe});this.writing=next;return next}
}
