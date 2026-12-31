/** Build a self-contained offline browser data bundle from the active JSON
 * catalog directory and the exact portable validator. No runtime activation. */
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {loadStudioPack} from './catalog.mjs';
import {validateStudioPack} from './validator.mjs';
const dir=fileURLToPath(new URL('.',import.meta.url));
const pack=await loadStudioPack();
const result=validateStudioPack(pack);
if(!result.valid){console.error(result.errors.slice(0,8));throw Error('Встроенный каталог не проходит проверку. Исправьте источник до сборки редактора.');}
await build({
 stdin:{contents:'import {validateStudioPack,safePath} from "./validator.mjs";import {detailsByCategory} from "../catalog-validator.mjs"; const defaultPack='+JSON.stringify(pack)+';window.ShlyuzStudioData=Object.freeze({defaultPack,validateStudioPack,safePath,detailsByCategory});',resolveDir:dir,sourcefile:'editor-data-entry.js'},
 bundle:true,format:'iife',platform:'browser',target:'es2022',minify:true,outfile:fileURLToPath(new URL('editor-data.js',import.meta.url)),legalComments:'none'
});
console.log('Готово: editor-data.js, файлов:',Object.keys(pack.files).length);
