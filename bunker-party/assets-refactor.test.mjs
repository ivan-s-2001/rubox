import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {sourceRoot,sourceManifest,readApprovedSources,readPrototypeStyles,readCatastropheStyles} from './approved-source/source-manifest.mjs';
test('every native graphics source has exactly one explicit ordered manifest entry; public bundles are reproducible',()=>{
 const expected=[...sourceManifest.scriptGroups.flat(),...sourceManifest.prototypeStyles,...sourceManifest.catastropheStyles];
 assert.equal(new Set(expected).size,expected.length);
 const fsFiles=readdirSync(sourceRoot,{recursive:true}).map(String).filter(p=>/\.(?:js|css)$/.test(p));
 assert.deepEqual(fsFiles.sort(),expected.slice().sort());
 let code=readApprovedSources();
 for(const f of ["head","bold","body","hand"])code=code.replace(new RegExp("font-family:\\s*"+f+"(?=[;,\\x27\\x22])","g"),"font-family:approved-"+f);
 const pub=p=>readFileSync(new URL('./public/'+p,import.meta.url),'utf8');
 assert.equal(pub('approved-prototype.js'),"/* Approved original CSS art; real public game view only. */\n(()=>{\n"+code+"\n})();\n");
 assert.equal(pub('approved-prototype.css'),readPrototypeStyles());
 assert.equal(pub('approved-catastrophe-intro.css'),readCatastropheStyles());
 for(let i=1;i<=16;i++)assert(expected.includes('assets/avatars/slots/head-'+String(i).padStart(2,'0')+'.js'));
 assert.equal(expected.filter(p=>p.startsWith('assets/catastrophes/')&&/\/(climate|tsunami|ecosystem|solar|oil)\.js$/.test(p)).length,5);
});
