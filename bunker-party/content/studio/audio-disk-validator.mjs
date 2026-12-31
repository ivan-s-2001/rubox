import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {validateAudioFiles} from './narrator-validator.mjs';
export function validateAudioFilesOnDisk(files,manifest){
 const errors=validateAudioFiles(files,manifest);if(errors.length)return errors;
 const a=files instanceof Map?files.get('audio/manifest.json'):files['audio/manifest.json'];
 for(const [i,row] of a.assets.entries())if(!existsSync(fileURLToPath(new URL('../../public'+row.file,import.meta.url))))errors.push({path:'audio/manifest.json.assets['+i+'].file',message:'Файл отсутствует на диске'});
 for(const ref of a.provenanceDocs)if(!existsSync(fileURLToPath(new URL('../../'+ref,import.meta.url))))errors.push({path:'audio/manifest.json.provenanceDocs',message:'Документ отсутствует на диске: '+ref});
 return errors;
}
