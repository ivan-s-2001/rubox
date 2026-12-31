import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {copyApprovedWeb} from '../desktop/approved-web.mjs';
test('CSS-only package excludes all legacy graphics but retains fonts and audio',async()=>{
 const root=await mkdtemp(join(tmpdir(),'approved-package-'));
 const src=join(root,'src'),dst=join(root,'out');
 try{
  await mkdir(join(src,'a'),{recursive:true});await mkdir(join(src,'new','a'),{recursive:true});await mkdir(join(src,'audio'),{recursive:true});
  for(const f of ['a/old.webp','a/OLD.PNG','new/a/old.jpg','old.svg','approved-prototype.css','approved-body.woff','approved-prototype.js','audio/music.ogg','index.html'])await writeFile(join(src,f),'fixture');
  await copyApprovedWeb(src,dst);
  const files=(await readdir(dst,{recursive:true,withFileTypes:true})).filter(x=>x.isFile()).map(x=>join(x.parentPath??x.path,x.name).slice(dst.length+1)).sort();
  assert.deepEqual(files,['approved-body.woff','approved-prototype.css','approved-prototype.js','audio/music.ogg','index.html'].sort());
 }finally{await rm(root,{recursive:true,force:true})}
});
