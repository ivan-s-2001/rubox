import {cp,mkdir,rm} from 'node:fs/promises';import {join,dirname} from 'node:path';import {fileURLToPath} from 'node:url';
const desktop=dirname(fileURLToPath(import.meta.url)),root=dirname(desktop),dest=join(desktop,'app');await rm(dest,{recursive:true,force:true});await mkdir(dest,{recursive:true});
for(const f of ['index.html','phone.html','party','client','server/util.js','LICENSE','WINTER-LAB.md'])await cp(join(root,f),join(dest,f),{recursive:true});
for(const g of ['sumo','kart','cycles','blaster'])await cp(join(root,'games',g),join(dest,'games',g),{recursive:true});
await mkdir(join(dest,'vendor'),{recursive:true});await cp(join(root,'node_modules/three/build/three.module.js'),join(dest,'vendor/three.module.js'));await cp(join(root,'node_modules/three/LICENSE'),join(dest,'vendor/THREE-LICENSE'));
