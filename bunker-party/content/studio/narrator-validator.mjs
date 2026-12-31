// Authoring validation only. Server runtime still owns effect execution, privacy
// and actual timing. These helpers cannot execute author data as code.
import {abilityMeta,abilityKinds,powerParams} from '../../ability-catalog.ts';
import directorContract from './narrator-contract.json' with {type:'json'};
import {generatedSpecialAbilities} from './special-template-validator.mjs';
import {familyTextAllowed} from '../family-text.mjs';
import {AUDIO_MANIFEST} from '../../public/audio-manifest.js';
import audioBaseline from './audio-provenance-baseline.json' with {type:'json'};
const own=(o,k)=>Object.hasOwn(o,k);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const categories=['profession','biology','body','health','hobby','phobia','personality','fact','inventory','skill'];
const categoryCues=categories.map(x=>'bunker.reveal.card-open.'+x);
const quietCues=new Set(Object.values(directorContract).filter(x=>x.quiet).map(x=>x.cueKey));
const phaseCues=Object.values(directorContract).map(x=>x.cueKey).filter(x=>!['bunker.reveal.card-open','bunker.reveal.card'].includes(x));
const allCues=new Set([...categoryCues,...phaseCues]);
const abilityCues=new Set(phaseCues.filter(x=>x.startsWith('bunker.ability.')&&x!=='bunker.ability.used'));
const safeId=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,100}$/.test(s);
const validText=(s,max=500)=>typeof s==='string'&&s.trim().length>0&&[...s].length<=max&&!/[<>\p{Cc}\p{Cf}\p{Cs}]/u.test(s);
const asMap=files=>files instanceof Map?files:new Map(Object.entries(files??{}));
const section=(manifest,key)=>manifest?.[key]??manifest;
const issue=(errors,path,message)=>errors.push({path,message});
function listed(files,manifest,key,format,errors){
 const map=asMap(files),meta=section(manifest,key);
 if(!obj(meta)||meta.format!==format||!Array.isArray(meta.files)){issue(errors,'manifest.'+key,'Неверный список файлов');return [];}
 const paths=new Set(),rows=[];
 for(const p of meta.files){
  if(typeof p!=='string'||!/^([a-z0-9-]+\/)+[a-z0-9.-]+\.json$/.test(p)||p.includes('..')||paths.has(p)){issue(errors,'manifest.'+key,'Неверный или повторный путь: '+String(p));continue;}
  paths.add(p);
  if(!map.has(p)){issue(errors,p,'Нет файла каталога');continue;}
  const value=map.get(p);
  if(!obj(value)||value.format!==format||value.version!==1){issue(errors,p,'Неверный формат или версия');continue;}
  rows.push([p,value]);
 }
 return rows;
}
function keys(x,allowed,path,errors){
 if(!obj(x)){issue(errors,path,'Ожидается объект');return false;}
 for(const k of Object.keys(x))if(!allowed.includes(k))issue(errors,path+'.'+k,'Неизвестное поле');
 return true;
}
function textField(x,key,p,errors,{max=500,family=false,spoken=false,template=false}={}){
 const t=x[key];
 if(!validText(t,max)||(!template&&/[{}]/.test(t))){issue(errors,p+'.'+key,'Нужен безопасный текст без HTML/кода/управляющих символов');return;}
 if(family&&!familyTextAllowed(t))issue(errors,p+'.'+key,'Не подходит семейному режиму');
 if(spoken&&/\d/u.test(t))issue(errors,p+'.'+key,'Числа для диктора записывайте словами');
}
function uniqueId(x,seen,p,errors){
 if(!safeId(x.id)||seen.has(x.id)){issue(errors,p+'.id','Неверный или повторный идентификатор');return;}
 seen.add(x.id);
}
export function validateNarrationFiles(files,manifest){
 const errors=[],banks=listed(files,manifest,'narrator','shlyuz-narrator-bank',errors),seen=new Set(),ids=new Set();
 for(const [path,b] of banks){
  keys(b,['format','version','cue','audience','activation','records'],path,errors);
  const wants=quietCues.has(b.cue)?'quiet':'active';
  const bankKey=b.cue+'|'+b.audience;
  if(!allCues.has(b.cue)||!['family','adult'].includes(b.audience)||seen.has(bankKey))issue(errors,path,'Неизвестный или повторный cue/режим');else seen.add(bankKey);
  const category=categoryCues.includes(b.cue)?b.cue.split('.').at(-1):null;
  const wantPath=typeof b.cue==='string'?'narrator/'+(category?'categories/'+category:abilityCues.has(b.cue)?'abilities/'+b.cue.split('.').at(-1):'phases/'+b.cue.replace(/^bunker\./,'').replaceAll('.','-'))+'.'+b.audience+'.json':null;
  if(path!==wantPath)issue(errors,path,'Файл не совпадает с фиксированным cue/режимом');
  if(b.activation!==wants)issue(errors,path+'.activation','Quiet/active определяется движком и не редактируется');
  if(!Array.isArray(b.records)||b.records.length>1000){issue(errors,path+'.records','Ожидается массив не более тысячи записей');continue;}
  if(wants==='active'&&!b.records.length)issue(errors,path+'.records','Активному cue нужна хотя бы одна фраза');
  const phrases=new Set();
  for(const [i,r] of b.records.entries()){
   const p=path+'.records['+i+']';
   if(!keys(r,['id','text','spokenText','placement','conditions'],p,errors))continue;
   uniqueId(r,ids,p,errors);
   textField(r,'text',p,errors,{family:b.audience==='family'});
   textField(r,'spokenText',p,errors,{family:b.audience==='family',spoken:true});
   const norm=typeof r.text==='string'?r.text.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('ru'):'';
   if(phrases.has(norm))issue(errors,p+'.text','Повтор строки в этом режиме');phrases.add(norm);
   if(!['intro','comment','instruction'].includes(r.placement))issue(errors,p+'.placement','Неизвестная роль реплики');
   if(r.conditions!==undefined&&keys(r.conditions,['anonymousVote','hasVote','storyMode'],p+'.conditions',errors)){
    for(const [k,v] of Object.entries(r.conditions)){
     if(typeof v!=='boolean')issue(errors,p+'.conditions.'+k,'Ожидается логическое условие');
     if(k==='anonymousVote'&&!['bunker.vote.open','bunker.vote.tie'].includes(b.cue))issue(errors,p+'.conditions.'+k,'Условие только для голосования');
     if(k==='hasVote'&&b.cue!=='bunker.discussion.ready')issue(errors,p+'.conditions.'+k,'Условие только для готовности к следующему этапу');
     if(k==='storyMode'&&v!==true)issue(errors,p+'.conditions.'+k,'Дополнительная сюжетная реплика только при включённом сюжете');
    }
   }
   if(['bunker.vote.open','bunker.vote.tie'].includes(b.cue)&&typeof r.text==='string'&&/тайн|скрыт|аноним|секрет|не узна|закрытыми|не видит ваш выбор|мнения остаются личными|публичного признания/iu.test(r.text+" "+r.spokenText)&&r.conditions?.anonymousVote!==true)issue(errors,p+'.conditions','Обещание тайны только в тайном режиме');
  }
 }
 for(const cue of allCues)for(const mode of ['family','adult'])if((!abilityCues.has(cue)||seen.has(cue+'|family')||seen.has(cue+'|adult'))&&!seen.has(cue+'|'+mode))issue(errors,'manifest.narrator','Отсутствует банк '+cue+' / '+mode);
 return errors;
}
export function compileNarrator(files,manifest){
 const errors=validateNarrationFiles(files,manifest);if(errors.length)throw Error(errors.map(x=>x.path+': '+x.message).join('\n'));
 const map=asMap(files),out={};
 for(const path of section(manifest,'narrator').files){const b=map.get(path);if(!out[b.cue])out[b.cue]={family:[],adult:[]};if(b.activation==='active')out[b.cue][b.audience]=structuredClone(b.records);}
 return out;
}
export function immutableAbilityEffect(effectId){
 const a=own(abilityMeta,effectId)?abilityMeta[effectId]:null;if(!a)return null;
 const op=a.op;
 if(!abilityKinds.includes(effectId)){
  const timing=op==='cancelSpecial'?'active-before-pending-flush':op==='voteBan'?'discussion-or-story-result-before-ordinary-vote':'discussion-or-story-result-or-round-after-first-before-turn';
  const visibility=op==='grantSpecial'?'private-owner-result-public-ack':['heal','removePhobia','stealInventory','discoverSecret','supplies','roomRepair','roomBreak'].includes(op)?'public-result':'public-effect-no-hidden-values';
  return {kind:op,scope:a.scope,timing,visibility,...powerParams(effectId)};
 }
 return {kind:op,scope:a.scope,timing:op.startsWith('vote')?'discussion-before-ordinary-vote':op==='peek'||op==='reserve'?'active-stage-except-elimination':'discussion-or-round-after-first-before-turn',visibility:['peek','reserve'].includes(op)?'private-owner-result-public-ack':op==='reveal'||op==='discover'?'public-result':'public-effect-no-hidden-values'};
}
export function immutableGoalEffect(id){return ['together','outlast','sponsor'].includes(id)?{kind:id,target:'other-player',timing:'final',visibility:'owner-private-until-final'}:null;}
const eq=(a,b)=>obj(a)&&obj(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>a[k]===b[k]);
const modesFor=a=>a==='both'?['family','adult']:['family','adult'].includes(a)?[a]:[];
export function validateSpecialCardFiles(files,manifest){
 const errors=[],groups=listed(files,manifest,'specialCards','shlyuz-special-card-list',errors),seen=new Set();
 for(const [path,g] of groups){
  keys(g,['format','version','kind','mode','records'],path,errors);
  const ability=g.kind==='abilities',goal=g.kind==='goals';
  if(!ability&&!goal||seen.has(g.kind)){issue(errors,path+'.kind','Неизвестный или повторный тип');continue;}seen.add(g.kind);
  if(path!=='special-cards/'+g.kind+'.json')issue(errors,path,'Неверный путь списка');
  if(!(ability?['enabled','off']:['mixed','off']).includes(g.mode))issue(errors,path+'.mode','Неверный режим');
  if(!Array.isArray(g.records)||g.records.length>200){issue(errors,path+'.records','Ожидается массив до двухсот записей');continue;}
  const ids=new Set(),enabled={family:new Set(),adult:new Set()};
  for(const [i,r] of g.records.entries()){
   const p=path+'.records['+i+']';
   if(!keys(r,ability?['id','effectId','audience','enabled','title','description','effectText','spokenTitle','spokenDescription','spokenEffect','effect']:['id','effectId','audience','enabled','title','descriptionTemplate','spokenTitle','effect'],p,errors))continue;
   uniqueId(r,ids,p,errors);
   const target=ability?immutableAbilityEffect(r.effectId):immutableGoalEffect(r.effectId);
   if(!target)issue(errors,p+'.effectId','Эффект отсутствует в утверждённом реестре движка');
   else if(!eq(r.effect,target))issue(errors,p+'.effect','Вид, область, время и видимость эффекта неизменяемы');
   const modes=modesFor(r.audience);
   if(!modes.length)issue(errors,p+'.audience','Неверная аудитория');
   if(typeof r.enabled!=='boolean')issue(errors,p+'.enabled','Ожидается флаг активности');
   for(const mode of modes)if(r.enabled===true&&target){if(enabled[mode].has(r.effectId))issue(errors,p+'.effectId','Один эффект нельзя повторно выдавать в том же режиме');enabled[mode].add(r.effectId);}
   const family=modes.includes('family');
   textField(r,'title',p,errors,{family,max:90});
   textField(r,'spokenTitle',p,errors,{family,spoken:true,max:120});
   if(ability){
    for(const key of ['description','effectText'])textField(r,key,p,errors,{family});
    for(const key of ['spokenDescription','spokenEffect'])textField(r,key,p,errors,{family,spoken:true});
   }else{
    textField(r,'descriptionTemplate',p,errors,{family,template:true});
    if(typeof r.descriptionTemplate==='string'&&((r.descriptionTemplate.match(/\{targetName\}/g)||[]).length!==1||/[{}]/.test(r.descriptionTemplate.replace('{targetName}',''))))issue(errors,p+'.descriptionTemplate','Разрешён только один приватный placeholder {targetName}');
   }
  }
  if(ability&&g.mode==='enabled'){
   const templates=asMap(files).get('special-cards/templates.json');
   for(const [mode,counts] of Object.entries(enabled)){
    if(templates?.mode==='generated'){
     try{generatedSpecialAbilities(templates,{audience:mode,legacyRecords:g.records,storyMode:false});}
     catch(err){issue(errors,path+'.records',String(err.message)+' Режим: '+mode);}
    }else if([...counts].filter(k=>abilityKinds.includes(k)).length<32)issue(errors,path+'.records','Нужно не менее тридцати двух уникальных активных эффектов для '+mode+' (или явно отключить спецкарты)');
   }
  }
  if(goal&&g.mode==='mixed')for(const [mode,counts] of Object.entries(enabled))if(!counts.size)issue(errors,path+'.records','В режиме целей нужна хотя бы одна цель для '+mode+' или goals.mode=off');
 }
 for(const g of ['abilities','goals'])if(!seen.has(g))issue(errors,'manifest.specialCards','Отсутствует список '+g);
 return errors;
}
export function compileSpecialCards(files,manifest,audience='family'){
 const errors=validateSpecialCardFiles(files,manifest);if(errors.length)throw Error(errors.map(x=>x.path+': '+x.message).join('\n'));
 if(!['family','adult'].includes(audience))throw Error('Неверный режим');
 const map=asMap(files),[abilities,goals]=['abilities','goals'].map(k=>map.get('special-cards/'+k+'.json'));
 const select=g=>g.records.filter(r=>r.enabled&&modesFor(r.audience).includes(audience));
 const templates=map.get('special-cards/templates.json');
 const eligible=abilities.mode==='off'?[]:templates?.mode==='generated'?Object.keys(generatedSpecialAbilities(templates,{audience,legacyRecords:abilities.records,storyMode:false})):abilityKinds;
 return abilities.mode==='off'?{specialMode:'off',abilities:[],goals:[]}:{specialMode:goals.mode==='mixed'?'mixed':'abilities',abilities:structuredClone(select(abilities).filter(r=>eligible.includes(r.effectId))),goals:goals.mode==='mixed'?structuredClone(select(goals)):[]};
}
// Optional import validators: no external URLs or new media binaries accepted.
function expectedProvenance(file){return audioBaseline.assets[file]??null;}
export function validateAudioFiles(files,manifest){
 const errors=[],rows=listed(files,manifest,'audio','shlyuz-audio-catalog',errors);
 if(rows.length!==1){issue(errors,'manifest.audio','Ожидается один аудиокаталог');return errors;}
 const [path,a]=rows[0];keys(a,['format','version','mapping','provenanceDocs','assets'],path,errors);
 if(path!=='audio/manifest.json')issue(errors,path,'Неверное имя аудиокаталога');
 if(!Array.isArray(a.assets)||!Array.isArray(a.provenanceDocs)){issue(errors,path,'Отсутствуют ссылки на ассеты и происхождение');return errors;}
 const ids=new Set(),names=new Set();
 for(const [i,r] of a.assets.entries()){
  const p=path+'.assets['+i+']';if(!keys(r,['id','file','kind','provenance'],p,errors))continue;uniqueId(r,ids,p,errors);
  if(typeof r.file!=='string'||!/^\/audio\/(?:music|amb|sfx)-[a-z0-9-]+\.ogg$/.test(r.file)||!['music','ambience','sfx'].includes(r.kind)||names.has(r.file)){issue(errors,p+'.file','Разрешена только уникальная локальная ссылка на существующий OGG');continue;}
  names.add(r.file);
  if(r.id!==r.file.slice(7,-4)||r.kind!==(r.file.startsWith('/audio/music-')?'music':r.file.startsWith('/audio/sfx-')?'sfx':'ambience'))issue(errors,p,'Идентификатор/тип не совпадает с файлом');
  if(!own(audioBaseline.assets,r.file.slice(7)))issue(errors,p+'.file','Аудиофайл отсутствует в доверенном каталоге');
  if(!obj(r.provenance)||!a.provenanceDocs.includes(r.provenance.sourceRef)||!eq(r.provenance,expectedProvenance(r.file.slice(7))))issue(errors,p+'.provenance','Требуется подтверждённая ссылка на локальное происхождение');
 }
 for(const ref of a.provenanceDocs)if(typeof ref!=='string'||!/^audio-source\/[a-zA-Z0-9/-]+\.json$/.test(ref)||ref.includes('..')||!audioBaseline.provenanceDocs.includes(ref))issue(errors,path+'.provenanceDocs','Неизвестный документ происхождения');
 if(!keys(a.mapping,Object.keys(AUDIO_MANIFEST),path+'.mapping',errors))return errors;
 for(const k of ['enabled','ambienceEnabled','sfxEnabled'])if(typeof a.mapping[k]!=='boolean')issue(errors,path+'.mapping.'+k,'Ожидается переключатель');
 for(const k of ['phaseProfile','effectProfile','musicProfile'])if(a.mapping[k]!==AUDIO_MANIFEST[k])issue(errors,path+'.mapping.'+k,'Неизвестный профиль микшера');
 const knownPhases=new Set([...Object.keys(AUDIO_MANIFEST.phaseMusic),...Object.keys(AUDIO_MANIFEST.phaseMusicV2),...Object.keys(AUDIO_MANIFEST.phaseMusicCinematic)]);
 const knownSfx=new Set([...AUDIO_MANIFEST.sfx,...Object.keys(AUDIO_MANIFEST.sfxVariants),...Object.keys(AUDIO_MANIFEST.sfxVariantsV3)]);
 for(const k of ['phaseMusic','phaseMusicV2','phaseMusicCinematic'])if(obj(a.mapping[k]))for(const id of Object.keys(a.mapping[k]))if(!knownPhases.has(id))issue(errors,path+'.mapping.'+k+'.'+id,'Неизвестная фаза');
 for(const k of ['sfxVariants','sfxVariantsV3'])if(obj(a.mapping[k]))for(const id of Object.keys(a.mapping[k]))if(!knownSfx.has(id))issue(errors,path+'.mapping.'+k+'.'+id,'Неизвестное звуковое событие');
 for(const k of ['sfxDurationSec','sfxDurationSecV3']){
  if(!obj(a.mapping[k])){issue(errors,path+'.mapping.'+k,'Ожидается карта длительностей');continue;}
  for(const [file,x] of Object.entries(a.mapping[k]))if(!names.has('/audio/'+file)||!file.startsWith('sfx-')||typeof x!=='number'||!Number.isFinite(x)||x<=0||x>60)issue(errors,path+'.mapping.'+k+'.'+file,'Неизвестная или неверная длительность SFX');
 }

 // All current logical reference targets must be existing local assets.
 const music=(key,p)=>{if(typeof key!=='string'||!names.has('/audio/music-'+key+'.ogg'))issue(errors,p,'Нет существующего музыкального слоя');};
 for(const k of ['scenarioMusic','phaseMusic','phaseMusicV2'])if(obj(a.mapping[k]))for(const [id,key] of Object.entries(a.mapping[k]))music(key,path+'.mapping.'+k+'.'+id);else issue(errors,path+'.mapping.'+k,'Ожидается карта');
 if(obj(a.mapping.phaseMusicCinematic))for(const [id,v] of Object.entries(a.mapping.phaseMusicCinematic)){if(!obj(v)){issue(errors,path+'.mapping.phaseMusicCinematic.'+id,'Неверный микс');continue;}if(v.key!==undefined)music(v.key,path+'.mapping.phaseMusicCinematic.'+id);for(const n of ['startSec','idleLufs','duckDb','playerDuckDb'])if(typeof v[n]!=='number'||!Number.isFinite(v[n]))issue(errors,path+'.mapping.phaseMusicCinematic.'+id+'.'+n,'Неверное число');}
 for(const [k,v] of Object.entries(a.mapping))if(k.startsWith('sfxVariants')&&obj(v))for(const [id,arr] of Object.entries(v))if(!Array.isArray(arr)||arr.some(x=>!names.has('/audio/'+x)))issue(errors,path+'.mapping.'+k+'.'+id,'Нет существующего варианта SFX');
 if(!Array.isArray(a.mapping.sfx)||a.mapping.sfx.some(x=>!names.has('/audio/sfx-'+x+'.ogg')&&![...(a.mapping.sfxVariants?.[x]??[]),...(a.mapping.sfxVariantsV3?.[x]??[])].some(file=>names.has('/audio/'+file))))issue(errors,path+'.mapping.sfx','Нет существующего события SFX');
 return errors;
}
const ruleKeys=['survival','cards','shelter','discussion','vote'];
const whenValues={specialMode:['off','mixed','abilities'],storyMode:[false,true],anonymousVote:[false,true],campVotes:[false,true],secret:[false,true]};
const slotNames=new Set(['players','capacity','mode','voteSeconds']);
function guideText(s,p,errors,max=500){if(!validText(s,max)||!familyTextAllowed(s)){issue(errors,p,'Нужен читаемый семейный текст');return;}for(const m of s.matchAll(/\{([^{}]*)\}/g))if(!slotNames.has(m[1]))issue(errors,p,'Неизвестный placeholder');if(/[{}]/.test(s.replace(/\{[^{}]*\}/g,'')))issue(errors,p,'Некорректный placeholder');}
function ruleVariants(rows,p,errors){
 if(rows===undefined)return;
 if(!Array.isArray(rows)||!rows.length){issue(errors,p,'Ожидаются варианты текста');return;}
 const seen=new Set(),conditions=[];
 for(const [i,v] of rows.entries()){
  const at=p+'['+i+']';if(!keys(v,['when','text'],at,errors))continue;
  guideText(v.text,at+'.text',errors);
  if(!obj(v.when)||!Object.keys(v.when).length||Object.entries(v.when).some(([k,x])=>!own(whenValues,k)||!whenValues[k].includes(x)))issue(errors,at+'.when','Неизвестное условие');
  else{const k=JSON.stringify(Object.entries(v.when).sort());if(seen.has(k)||conditions.some(prior=>Object.entries(v.when).every(([key,value])=>!own(prior,key)||prior[key]===value)))issue(errors,at+'.when','Повтор или перекрытие условия');seen.add(k);conditions.push(v.when);}
 }
}
export function validateRulesFiles(files,manifest){
 const errors=[],rows=listed(files,manifest,'rules','shlyuz-rules-guide',errors);
 if(rows.length!==1){issue(errors,'manifest.rules','Ожидается один список правил');return errors;}
 const [path,g]=rows[0];keys(g,['format','version','pages'],path,errors);
 if(!Array.isArray(g.pages)||g.pages.map(p=>p?.key).join('|')!==ruleKeys.join('|')){issue(errors,path+'.pages','Сохраняются четыре страницы движка и их порядок');return errors;}
 for(const [i,page] of g.pages.entries()){
  const p=path+'.pages['+i+']';if(!keys(page,['id','key','illustration','title','lead','items','leadVariants','when'],p,errors))continue;
  if(page.id!==page.key||!safeId(page.illustration)||page.key==='shelter'&&(JSON.stringify(page.when)!==JSON.stringify({storyMode:true}))||page.key!=='shelter'&&page.when!==undefined)issue(errors,p,'Неверный идентификатор страницы');
  guideText(page.title,p+'.title',errors,100);guideText(page.lead,p+'.lead',errors);ruleVariants(page.leadVariants,p+'.leadVariants',errors);
  if(!Array.isArray(page.items)||page.items.length!==3){issue(errors,p+'.items','Сохраняются три пункта этой страницы');continue;}
  for(const [j,item] of page.items.entries()){
   const q=p+'.items['+j+']';if(!keys(item,['id','icon','title','text','textVariants','titleVariants'],q,errors))continue;
   if(item.id!==page.key+'-'+(j+1)||!safeId(item.icon))issue(errors,q,'Неверный идентификатор пункта');
   guideText(item.title,q+'.title',errors,100);guideText(item.text,q+'.text',errors);ruleVariants(item.textVariants,q+'.textVariants',errors);ruleVariants(item.titleVariants,q+'.titleVariants',errors);
  }
 }
 return errors;
}
export function renderCatalogRules(file,config,players){
 const substitute=t=>t.replace(/\{([^{}]+)\}/g,(_,k)=>String({players,capacity:Math.floor(players/2),mode:config.audience==='adult'?'18+':'Семейный',voteSeconds:config.pace==='fast'?20:30}[k]));
 const get=(text,variants)=>(variants??[]).find(v=>Object.entries(v.when).every(([k,x])=>config[k]===x))?.text??text;
 const active=file.pages.filter(p=>!p.when||Object.entries(p.when).every(([k,x])=>config[k]===x));
 return active.map(p=>({key:p.key,title:substitute(p.title),illustration:p.illustration,lead:substitute(get(p.lead,p.leadVariants)),items:p.items.map(i=>({icon:i.icon,title:substitute(get(i.title,i.titleVariants)),text:substitute(get(i.text,i.textVariants))}))}));
}
