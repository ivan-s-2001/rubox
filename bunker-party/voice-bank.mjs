import {createHash,randomUUID} from "node:crypto";
import {readFileSync,statSync} from "node:fs";
import {open} from "node:fs/promises";
import {join,dirname} from "node:path";
import {gunzip} from "node:zlib";
import {promisify} from "node:util";
const unzip=promisify(gunzip);
const MAX_TEXT=1600,MAX_WAV=8*1024*1024,MAX_PACK=1024*1024*1024,MAX_MANIFEST=8*1024*1024,MAX_SHARD=1536*1024;
const sha=b=>createHash("sha256").update(b).digest("hex");
const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
export const normalize=t=>String(t??"").normalize("NFC").replace(/[\p{Cc}\p{Cf}\p{Cs}<>]/gu," ").replace(/\s+/gu," ").trim().replace(/м²/gu,"квадратных метров").replace(/°C/gu,"градусов Цельсия");
function splitFactory(segments){
 const tree=new Map();
 for(const entry of segments){let node=tree;for(const word of entry.text.split(" ")){if(!node.has(word))node.set(word,new Map());node=node.get(word);}node.set(null,entry);}
 return text=>{
  const full=normalize(text);if(!full||full.length>MAX_TEXT)return null;
  const words=full.split(" "),memo=new Map();
  function walk(i){if(i===words.length)return [];if(memo.has(i))return memo.get(i);let node=tree,matches=[];
   for(let j=i;j<words.length;j++){node=node.get(words[j]);if(!node)break;if(node.has(null))matches.push([node.get(null),j+1]);}
   for(const [entry,j] of matches.reverse()){const rest=walk(j);if(rest){const result=[entry,...rest];memo.set(i,result);return result;}}
   memo.set(i,null);return null;
  }
  const result=walk(0);
  return result&&result.length<=64?result:null;
 };
}
export function readPCM16(wav){
 if(!Buffer.isBuffer(wav)||wav.length<44||wav.length>MAX_WAV||wav.toString("ascii",0,4)!=="RIFF"||wav.toString("ascii",8,12)!=="WAVE"||wav.readUInt32LE(4)!==wav.length-8)throw Error("Некорректный WAV");
 let fmt,data;
 for(let i=12;i+8<=wav.length;){const kind=wav.toString("ascii",i,i+4),size=wav.readUInt32LE(i+4),start=i+8,end=start+size;if(end>wav.length)throw Error("Некорректный WAV");
  if(kind==="fmt "){if(fmt||size<16)throw Error("Некорректный PCM");fmt={format:wav.readUInt16LE(start),channels:wav.readUInt16LE(start+2),rate:wav.readUInt32LE(start+4),bytes:wav.readUInt32LE(start+8),align:wav.readUInt16LE(start+12),bits:wav.readUInt16LE(start+14)};}
  if(kind==="data"){if(data)throw Error("Повтор PCM");data=wav.subarray(start,end);}
  i=end+size%2;
 }
 if(!fmt||!data||fmt.format!==1||fmt.channels!==1||fmt.bits!==16||fmt.align!==2||fmt.bytes!==2*fmt.rate||fmt.rate<8000||fmt.rate>48000||data.length%2||data.length<fmt.rate*.12||data.length>fmt.rate*2*120||!data.some(x=>x!==0))throw Error("Требуется слышимый mono PCM16");
 return {rate:fmt.rate,pcm:data};
}
export function wavPCM16(pcm,rate){
 if(!Buffer.isBuffer(pcm)||pcm.length+44>MAX_WAV||pcm.length%2||pcm.length>rate*2*120||!Number.isInteger(rate)||rate<8000||rate>48000)throw Error("Неверный PCM");
 const header=Buffer.alloc(44);header.write("RIFF",0);header.writeUInt32LE(pcm.length+36,4);header.write("WAVEfmt ",8);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write("data",36);header.writeUInt32LE(pcm.length,40);return Buffer.concat([header,pcm]);
}
function loadIndex(manifestPath,packPath){
 if(statSync(manifestPath).size>MAX_MANIFEST)throw Error("Слишком большой индекс речи");
 const m=JSON.parse(readFileSync(manifestPath,"utf8")),sharded=m.codec==="gzip-pcm16le-mono-shards";
 if(m.version!==1||(!sharded&&m.codec!=="gzip-pcm16le-mono")||!Number.isInteger(m.sampleRate)||m.sampleRate<8000||m.sampleRate>48000||!Array.isArray(m.segments)||m.segments.length<1||m.segments.length>10000||!Array.isArray(m.clips)||m.clips.length<1||m.clips.length>10000)throw Error("Неверный индекс");
 const clips=new Map(),segments=new Map(),shards=new Map(),cursor=new Map();
 let total=0;
 if(sharded){
  if(!Array.isArray(m.shards)||m.shards.length<1||m.shards.length>1024)throw Error("Неверный список частей банка");
  for(let i=0;i<m.shards.length;i++){
   const x=m.shards[i],file="voice-"+String(i).padStart(4,"0")+".bin";
   if(x.file!==file||!Number.isInteger(x.bytes)||x.bytes<1||x.bytes>MAX_SHARD||statSync(join(packPath||dirname(manifestPath),file)).size!==x.bytes)throw Error("Неверная часть банка");
   shards.set(file,{size:x.bytes,path:join(packPath||dirname(manifestPath),file)});cursor.set(file,0);total+=x.bytes;
  }
 }else{
  const size=statSync(packPath).size;if(size<1||size>MAX_PACK)throw Error("Некорректный банк речи");
  shards.set("",{size,path:packPath});cursor.set("",0);total=size;
 }
 if(total>MAX_PACK)throw Error("Банк речи превышает предел");
 for(const c of m.clips){
  if(!hex(c.id)||clips.has(c.id)||!hex(c.sha256)||!Number.isSafeInteger(c.length)||c.length<1||c.length>MAX_WAV||!Number.isSafeInteger(c.pcmBytes)||c.pcmBytes<2||c.pcmBytes%2||c.pcmBytes>MAX_WAV)throw Error("Неверный индекс клипа");
  const parts=sharded?c.parts:[{file:"",offset:c.offset,length:c.length}];
  if(!Array.isArray(parts)||parts.length<1||parts.length>16)throw Error("Некорректные части клипа");
  let sum=0;
  for(const p of parts){
   if(!shards.has(p.file)||!Number.isSafeInteger(p.offset)||p.offset!==cursor.get(p.file)||!Number.isSafeInteger(p.length)||p.length<1||p.offset+p.length>shards.get(p.file).size)throw Error("Неверный индекс клипа");
   cursor.set(p.file,p.offset+p.length);sum+=p.length;
  }
  if(sum!==c.length)throw Error("Длина клипа не совпадает");
  clips.set(c.id,{...c,parts});
 }
 for(const [file,x] of shards)if(cursor.get(file)!==x.size)throw Error("Размер части банка не совпадает с индексом");
 for(const e of m.segments){
  if(typeof e.text!=="string"||e.text.length<1||e.text.length>MAX_TEXT||normalize(e.text)!==e.text||sha(e.text)!==e.id||segments.has(e.id)||typeof e.renderText!=="string"||e.renderText.length<1||e.renderText.length>MAX_TEXT||sha(e.renderText)!==e.audioId||!clips.has(e.audioId)||!Number.isInteger(e.pauseMs)||e.pauseMs<0||e.pauseMs>500)throw Error("Неверный идентификатор фразы");
  segments.set(e.id,e);
 }
 return {m,clips,shards,segments:[...segments.values()]};
}
// New Year cards/scenes can use the installed live narrator before a delta
// speech bank is available. If live speech cannot run, use only a truthful,
// exact recorded announcement; never substitute a neutral card/catastrophe.
// This helper is called only for the separate seasonal mode.
export function winterFallbackText(cue,bank){
 const full=cue?.fallbackText;
 if(!bank||typeof full!=="string"||bank.split(full))return full;
 if(bank.exclusive)return full; // selected Duty cannot silently drop visible seasonal facts
 if(typeof cue?.baseFallbackText==="string"&&bank.split(cue.baseFallbackText))return cue.baseFallbackText;
 let options=[];
 switch(cue?.cueKey){
  case "bunker.intro.catastrophe":options=["Катастрофа объявлена."];break;
  case "bunker.intro.shelter":{
   const first=/^Убежище рассчитано на \d+ из \d+ участников\./u.exec(full)?.[0];
   if(first)options=[first];break;
  }
  case "bunker.round.open":{
   const first=/^Раунд [1-5] из 5\./u.exec(full)?.[0],votes=/(?:Изгнаний в этом раунде: \d+\.|В этом раунде никого не изгоняют\.)/u.exec(full)?.[0];
   if(first)options=[votes?first+" "+votes:first,first];break;
  }
  case "bunker.reveal.card-open":case "bunker.reveal.card":{
   const category=/^Характеристика: (Профессия|Биология|Здоровье|Увлечение|Багаж|Личный факт)\./u.exec(full)?.[1];
   if(category)options=["Открыта карта «"+category+"»."];break;
  }
  case "bunker.final.threat":options=["Последнее испытание. Отправьте свой совет с телефона."];break;
 }
 return options.find(text=>bank.split(text))??full;
}
export function createVoiceBank({manifestPath,packPath}={}){
 const idx=loadIndex(manifestPath,packPath),split=splitFactory(idx.segments),rate=idx.m.sampleRate;
 return {available:true,split,async render(text,{signal}={}){
  const entries=split(text);if(!entries)return null;
  let bytes=0;
  for(let i=0;i<entries.length;i++)bytes+=idx.clips.get(entries[i].audioId).pcmBytes+(i<entries.length-1?Math.round(rate*entries[i].pauseMs/1000)*2:0);
  if(bytes+44>MAX_WAV||bytes>rate*2*120)return null;
  const chunks=[],files=new Map();
  try{
   for(let i=0;i<entries.length;i++){
    if(signal?.aborted)return null;
    const e=entries[i],c=idx.clips.get(e.audioId),compressed=Buffer.alloc(c.length);
    let dst=0;
    for(const part of c.parts){
      let f=files.get(part.file);if(!f){f=await open(idx.shards.get(part.file).path,"r");files.set(part.file,f);}
      let loaded=0;while(loaded<part.length){const got=await f.read(compressed,dst+loaded,part.length-loaded,part.offset+loaded);if(!got.bytesRead)throw Error("Банк речи повреждён");loaded+=got.bytesRead;}dst+=part.length;
    }
    const pcm=await unzip(compressed,{maxOutputLength:c.pcmBytes});
    if(pcm.length!==c.pcmBytes||sha(pcm)!==c.sha256)throw Error("Банк речи повреждён");
    chunks.push(pcm);if(i<entries.length-1)chunks.push(Buffer.alloc(Math.round(rate*e.pauseMs/1000)*2));
   }
   if(signal?.aborted)return null;
   return wavPCM16(Buffer.concat(chunks,bytes),rate);
  }finally{await Promise.all([...files.values()].map(f=>f.close()));}
 }};
}
// Same internal interface as createLocalTTS, with no executable or network.
export function createBankTTS({bank=null}={}){
 let enabled=false,state="off",revision=0,active=null,controller=null,closed=false;
 const update=s=>{state=s;revision++;};
 function clear(){controller?.abort();controller=null;active=null;revision++;if(enabled)state="ready";}
 function setEnabled(on,isHost){if(isHost!==true||typeof on!=="boolean")throw Error("Только ведущий");if(!bank||closed)return false;enabled=on;clear();update(on?"ready":"off");return true;}
 function offer(cue){
  if(!enabled||closed||!bank||!cue||typeof cue.id!=="string"||!cue.id||cue.id.length>200||typeof cue.phaseId!=="string"||!cue.phaseId||cue.phaseId.length>200||typeof cue.text!=="string"||cue.text.length>MAX_TEXT)return false;
  if(active?.cueId===cue.id&&active.phaseId===cue.phaseId)return false;
  clear();const ctrl=controller=new AbortController(),q=active={cueId:cue.id,phaseId:cue.phaseId,mediaId:randomUUID(),wav:null,captionText:normalize(cue.text)};
  update("loading");
  void bank.render(cue.text,{signal:ctrl.signal}).then(wav=>{if(controller!==ctrl||closed||!enabled)return;if(wav){q.wav=wav;update("ready");}else{active=null;update("caption");}}).catch(()=>{if(controller===ctrl){active=null;update("error");}});
  return true;
 }
 function status({tv=false}={}){return {available:Boolean(bank),enabled,state,revision,source:"built-in",...(tv&&active&&enabled?{captionCueId:active.cueId,captionPhaseId:active.phaseId,captionText:active.captionText}:{}),...(tv&&active?.wav&&enabled?{mediaId:active.mediaId,cueId:active.cueId,phaseId:active.phaseId}:{})};}
 function media(id,{tv=false}={}){return tv&&enabled&&active?.mediaId===id&&active.wav instanceof Buffer?active.wav:null;}
 return {preload:async()=>Boolean(bank),setEnabled,offer,clear,status,media,readyForSpeech:()=>Boolean(bank&&enabled&&!closed&&state!=="error"),close:()=>{closed=true;enabled=false;clear();update("off");}};
}
