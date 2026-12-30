/** Pure Node record boundary: no paths, filesystem or CLI side effects. */
import {createHash} from 'node:crypto';
import {canonical,compileStudioPack} from './validator.mjs';
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x)),'utf8').digest('hex');
export const EMPTY_STUDIO_RECORD=Object.freeze({format:'shlyuz-studio-active',version:1,reviewedFamilyHash:null,pack:null,compiled:null});
export function reviewedHash(pack){return digest(pack);}
export function createActiveStudioRecord(pack,{approveFamily=false,baselineHash=null}={}){
 const compiled=compileStudioPack(pack),hash=reviewedHash(pack);
 if(!approveFamily&&hash!==baselineHash)throw Error('Сначала проверьте весь семейный контент и явно укажите --approve-family');
 return {format:'shlyuz-studio-active',version:1,reviewedFamilyHash:hash,pack:canonical(pack),compiled};
}
export function validateActiveStudioRecord(value){
 if(!value||value.format!==EMPTY_STUDIO_RECORD.format||value.version!==1||Object.keys(value).sort().join(',')!==Object.keys(EMPTY_STUDIO_RECORD).sort().join(','))throw Error('Неверный активный каталог');
 if(value.pack===null){if(value.compiled!==null||value.reviewedFamilyHash!==null)throw Error('Некорректный пустой каталог');return structuredClone(EMPTY_STUDIO_RECORD);}
 if(typeof value.reviewedFamilyHash!=='string'||value.reviewedFamilyHash!==reviewedHash(value.pack))throw Error('Содержимое каталога изменилось после проверки');
 const compiled=compileStudioPack(value.pack);
 if(digest(compiled)!==digest(value.compiled))throw Error('Скомпилированный каталог не соответствует источнику');
 return {...value,compiled};
}
