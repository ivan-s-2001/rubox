'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),art=path.join(root,'public/assets/word-remix/cartoon');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'docs/word-remix-cartoon-assets.json'),'utf8'));
test('native cartoon SVG resources match manifest and include every avatar pose offline',()=>{
 const files=fs.readdirSync(art).filter(f=>f.endsWith('.svg')).sort();assert.deepEqual(files,Object.keys(manifest.assets).sort());
 const sw=fs.readFileSync(path.join(root,'public/sw.js'),'utf8');
 for(const name of files){const data=fs.readFileSync(path.join(art,name)),s=data.toString('utf8');assert.equal(data.length,manifest.assets[name].bytes,name);assert.equal(crypto.createHash('sha256').update(data).digest('hex'),manifest.assets[name].sha256,name);assert(s.includes('<svg')&&!/<image[\s>]/i.test(s),name);if(name!=='host-preview.svg')assert(sw.includes('/assets/word-remix/cartoon/'+name),name+' missing in cache');}
 for(const id of ['fox','leshy','witch','bear','domovoy','raven','vasilisa','frog','mermaid','hare'])for(const pose of ['','-work','-win','-loss'])assert(files.includes('avatar-'+id+pose+'.svg'));
 for(const name of ['room.svg','table-close.svg','desk.svg','presentation-screen.svg','cover.svg','host-body.svg','host-head.svg','host-upper-arm.svg','host-forearm.svg','doorframe.svg','door-leaf.svg',...Array.from({length:5},(_,i)=>'host-mouth-'+i+'.svg')])assert(files.includes(name),name);
});

test('original menu audio source and integrity are present',()=>{const p=path.join(root,'public/assets/menu'),m=JSON.parse(fs.readFileSync(path.join(p,'manifest.json'),'utf8'));assert.equal(m.files.length,2);for(const row of m.files){const d=fs.readFileSync(path.join(p,row.file));assert.equal(row.bytes,d.length);assert.equal(row.sha256,crypto.createHash('sha256').update(d).digest('hex'));assert.equal(d.subarray(0,4).toString(),'OggS')}assert(fs.existsSync(path.join(root,'scripts/generate-menu-audio.py')))});
