import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import sample from './content/extension.example.json' with {type:'json'};
const context=()=>{const c=vm.createContext({window:{},document:{querySelector(){return null},querySelectorAll(){return []}},console});vm.runInContext(readFileSync(new URL('./public/approved-prototype.js',import.meta.url),'utf8'),c);return c.window.ShlyuzApproved;};
test('authored CSS geometry and named animations render through shared TV and phone components',()=>{
 const e=context(),art=Object.fromEntries(sample.art.map(({id,description,...spec})=>[id,spec])),s=sample.catastrophes[0],card=sample.cards.find(x=>x.categoryId==='profession');e.setContentArt(art,{[s.id]:{title:s.title,art:s.scene}});
 let html=e.card(card,112);assert.match(html,/data-authored-art="art-filter"/);assert.match(html,/data-css-drawing="authored"/);assert(!/<(?:img|svg)\b|\burl\(/i.test(html));
 html=e.scenario({id:s.id,title:s.title},300);assert.match(html,/data-authored-art="art-pump-station"/);assert.match(html,/animation:pop 450ms/);
 assert(!/<(?:img|svg)\b|\burl\(/i.test(html));
 // Biology stays M/F even if an author attaches a different art ID.
 assert.match(e.card({categoryId:'biology',text:'Мужчина, 38 лет',illustration:card.illustration},112),/data-css-drawing="biology-m"/);
});
test('authored drawing accepts no raw URL, unsafe color, shape or dynamic code; conservative fallback',()=>{
 const e=context();const s=structuredClone(sample.art.find(x=>x.kind==='prop'));s.layers[0].fill='url(https://example.invalid/x.png)';e.setContentArt({[s.id]:s},{});const out=e.card({categoryId:'skill',text:'Тест',illustration:s.id},112);assert.match(out,/data-css-drawing="skill"/);assert(!out.includes('example.invalid'));
 s.layers[0].fill='cream';s.layers[0].x='0; color:red';e.setContentArt({[s.id]:s},{});assert.match(e.card({categoryId:'fact',text:'Тест',illustration:s.id}),/data-art-fallback="true"/);
 e.setContentArt({},{});assert.match(e.card({categoryId:'skill',text:'Тест',illustration:s.id}),/data-css-drawing="skill"/);
});
test('custom avatar slot 17 uses declared idle/mini/ready/eliminated layers; default 16 untouched',()=>{
 const e=context(),art=Object.fromEntries(sample.art.map(({id,...spec})=>[id,spec])),a=sample.avatars[0];
 const states=Object.fromEntries(a.states.map(s=>[s.id,{art:s.art,animation:s.animation}]));
 const reg={17:{title:a.title,states}};
 e.setContentArt(art,{},reg,[{avatar:17,ready:true}]);
 assert.match(e.portrait(17,72),/data-authored-art="art-otter-mini"/);
 assert(e.portrait(1,72).includes('head-01-mini'));
 assert.equal(e.portrait(18,72),'');
 const view={tv:true,phase:'lobby',config:{audience:'family'},roster:[{id:'p1',name:'Тест',avatar:17,ready:true,online:true}],contentArt:art,contentAvatars:reg};
 const html=e.render(view,{players:view.roster});assert.match(html,/data-authored-art="art-otter-ready"/);
 e.setContentArt({},{});assert.equal(e.portrait(17),'');
});
