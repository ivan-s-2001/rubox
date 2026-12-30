// Operator-only batch job. The LAN server never imports this file.
import {mkdirSync,readFileSync,writeFileSync,renameSync,mkdtempSync,existsSync} from "node:fs";
import {join,resolve} from "node:path";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {fileURLToPath,pathToFileURL} from "node:url";
import {parseArgs} from "node:util";
import {readPCM16,createVoiceBank} from "./voice-bank.mjs";
import {loadPlan,exportEvents,verifyEvents} from "./duty-catalog.mjs";
import clips from "./dispatcher.json" with {type:"json"};

const here=fileURLToPath(new URL(".",import.meta.url));
const sha=x=>createHash("sha256").update(x).digest("hex");
const sampleId="sealed";
const sample=clips[sampleId];

export async function bake({out,profile,create=false,port=17493,model="qwen-tts-1.7B",limit,sampleAudioIds,manifest=join(here,"voicebank","voice-bank.json"),catalog=join(here,"voicebank","event-pools.json")}){
  if(!out||!!profile===!!create||!Number.isInteger(port)||port<1||port>65535||
     (limit!==undefined&&(!Number.isSafeInteger(limit)||limit<1)))throw Error("Укажите --out и один вариант --create или --profile ID. Порт и лимит должны быть положительными числами.");
  const spec=loadPlan(manifest,catalog),{segments}=spec;
  const dest=join(out,"bank-"+spec.fingerprint.slice(0,16));
  const lines=new Map();
  for(const s of segments){
    if(sha(s.renderText)!==s.audioId||sha(s.text)!==s.id)throw Error("Неверный индекс фразы");
    lines.set(s.audioId,s.renderText);
  }
  if(!lines.size)throw Error("Пустой сценарий");
  const api=async (route,body)=>{
    const form=body instanceof FormData;
    const r=await fetch("http://127.0.0.1:"+port+route,{
      redirect:"error",signal:AbortSignal.timeout(600000),method:body?"POST":"GET",
      headers:body&&!form?{"content-type":"application/json"}:{},
      body:form?body:JSON.stringify(body)
    });
    if(!r.ok){throw Error("Voicebox "+route+" • HTTP "+r.status+" "+(await r.text()).slice(0,400));}
    if(route!=="/v1/audio/speech")return r.json();
    const parts=[];let size=0;
    for await(const part of r.body){
      size+=part.length;
      if(size>8*1024*1024)throw Error("Слишком длинная запись");
      parts.push(part);
    }
    const b=Buffer.concat(parts);readPCM16(b);return b;
  };
  mkdirSync(out,{recursive:true});
  if(existsSync(join(out,"voice-bank.json")))throw Error("Готовый банк уже есть. Укажите новую папку.");
  const name="Шлюз · Дежурный "+sample.sha256.slice(0,8);
  const profiles=await api("/profiles");
  if(create){
    const matches=profiles.filter(x=>x.name===name);
    if(matches.length>1)throw Error("Найдено несколько профилей. Укажите --profile ID.");
    let chosen=matches[0];
    const wav=readFileSync(join(here,"voicebank","dispatcher",sampleId+".wav"));
    if(sha(wav)!==sample.sha256)throw Error("Изменён образец");
    if(!chosen || (chosen.voice_type==="cloned" && chosen.sample_count===0)){
      if(!chosen)
      chosen=await api("/profiles",{name,language:"ru",voice_type:"cloned",default_engine:"qwen"});
      const form=new FormData();
      form.set("file",new Blob([wav],{type:"audio/wav"}),sampleId+".wav");
      form.set("reference_text",sample.text);
      await api("/profiles/"+encodeURIComponent(chosen.id)+"/samples",form);
    }else if(!chosen.sample_count||chosen.voice_type!=="cloned")throw Error("У найденного профиля нет образца или другой тип голоса. Проверьте профиль в Voicebox.");
    profile=chosen.id;
  }else if(!profiles.some(x=>x.id===profile))throw Error("Профиль Voicebox не найден");
  if(!profile)throw Error("Нет ID профиля");
  const cache=join(out,"wav-"+sha(JSON.stringify([profile,model])).slice(0,12));
  mkdirSync(cache,{recursive:true});
  let rate=0,rendered=0;
  const renders=[];
  const selected=sampleAudioIds===undefined?lines:new Map(sampleAudioIds.map(id=>{if(!lines.has(id))throw Error("Неизвестный пробный клип");return [id,lines.get(id)];}));
  for(const [id,text] of selected){
    if(limit!==undefined&&renders.length>=limit)break;
    const path=join(cache,id+".wav");
    let audio;
    try{audio=readFileSync(path);readPCM16(audio);}catch{
      if(limit!==undefined&&renders.length>=limit)break;
      console.log("["+ (renders.length+1)+"/"+lines.size+"]",text);
      audio=await api("/v1/audio/speech",{voice:profile,model,input:text,response_format:"wav"});
      writeFileSync(path+".tmp",audio);renameSync(path+".tmp",path);
      rendered++;
    }
    const hz=readPCM16(audio).rate;
    if(rate&&hz!==rate)throw Error("Разные частоты звука. Используйте один профиль и одну модель.");
    rate=hz;renders.push({id,text});
    if(rendered&&renders.length%5===0)console.log(renders.length,"/",lines.size);
  }
  if(sampleAudioIds!==undefined||renders.length<lines.size)return {ready:false,rendered,total:lines.size,cache};
  if(existsSync(dest)){verifyEvents(spec,dest);return {ready:true,rendered,total:lines.size,bank:dest};}
  const stage=mkdtempSync(join(out,"pack-"));
  const plan=join(stage,"plan.json");
  writeFileSync(plan,JSON.stringify({segments,renders}));
  const cmd=spawnSync(process.execPath,[join(here,"pack-voice-bank.mjs"),plan,cache,stage],{encoding:"utf8"});
  if(cmd.status!==0)throw Error(cmd.stderr||"Ошибка упаковки");
  const bank=createVoiceBank({manifestPath:join(stage,"voice-bank.json"),packPath:stage});
  const verified=new Set();
  for(const {text,audioId} of segments){
    const parts=bank.split(text);
    if(parts?.length!==1||parts[0].audioId!==audioId)throw Error("Ошибка привязки записи: "+text);
    if(verified.has(audioId))continue;
    const wav=await bank.render(text);
    if(!wav||!readPCM16(wav).pcm.length)throw Error("Не читается запись: "+text);
    verified.add(audioId);
  }
  if(verified.size!==lines.size)throw Error("Банк озвучки неполный");
  exportEvents(spec,cache,stage);verifyEvents(spec,stage);
  const {unlinkSync}=await import("node:fs");unlinkSync(plan);
  if(existsSync(dest))throw Error("Папка bank уже есть. Сборка сохранена в "+stage);
  renameSync(stage,dest);
  return {ready:true,rendered,total:lines.size,bank:dest};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const {values:v}=parseArgs({options:{out:{type:"string"},profile:{type:"string"},create:{type:"boolean"},model:{type:"string"},port:{type:"string"},limit:{type:"string"}}});

  console.log(await bake({...v,port:v.port===undefined?undefined:Number(v.port),limit:v.limit===undefined?undefined:Number(v.limit)}));
}
