import {cp,rm,copyFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';
import {build} from 'esbuild';
const desktop=dirname(fileURLToPath(import.meta.url)),root=dirname(desktop);
await rm(join(desktop,'web'),{recursive:true,force:true});
await cp(join(root,'dist'),join(desktop,'web'),{recursive:true});
await copyFile(join(root,'src/games/na-glaz/content.json'),join(desktop,'defaults.json'));
await build({entryPoints:[join(root,'server/runtime.ts')],outfile:join(desktop,'server.cjs'),bundle:true,platform:'node',format:'cjs',target:'node24',external:['bufferutil','utf-8-validate'],logLevel:'info'});
