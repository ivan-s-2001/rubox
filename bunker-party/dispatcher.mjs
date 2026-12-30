import {createHash} from "node:crypto";
import {existsSync,readFileSync} from "node:fs";
import {loadDutySelector,composeCardReadout} from "./duty-pools.mjs";
import {join} from "node:path";
import {createVoiceBank, readPCM16} from "./voice-bank.mjs";
import clips from "./dispatcher.json" with {type:"json"};
import challenges from "./winter-challenges.json" with {type:"json"};

// Only public scene identifiers enter this selector. Players' words never do.
export function dispatchLine(key,v){
  const turn = Math.max(0,(v.round||1)-1)+Math.max(0,(v.ballot||1)-1);
  switch(key){
    case "bunker.intro.briefing": return v.config?.newYear ? "new-year" : "brief";
    case "bunker.discussion.open": {
      const lines=["talk-1","talk-2","talk-3","talk-4","talk-5"];
      const id=lines[turn%lines.length];
      // A round without a ballot is not a last chance to stay.
      return id==="talk-4"&&!v.hasVote ? "talk-5" : id;
    }
    case "bunker.vote.open": return "vote-"+(1+((v.results?.length??turn)%3));
    case "bunker.vote.tie": return "tie";
    case "bunker.final.threat": {
      const id=v.scenario?.id;
      if(v.config?.newYear && Object.hasOwn(challenges,id) && v.scenario.finalChallenge===challenges[id])return id;
      return v.players?.length>8?"last-2":"last";
    }
    case "bunker.final.result": return "sealed";
    default: return null;
  }
}

// A selected replacement must never mix with the legacy actor.
export function withDispatcher(factory,dir,customDir){
  // A complete published Duty bank is the new default, without an env var.
  // An explicit path remains authoritative. Never blend in the old actor.
  const published=join(dir,"duty");
  const selected=customDir||(existsSync(join(published,"voice-bank.json"))?published:undefined);
  const exclusive=Boolean(selected)||process.env.SHLYUZ_DUTY_ONLY==="1";
  let custom;
  if(selected)try{
    custom=createVoiceBank({manifestPath:join(selected,"voice-bank.json"),packPath:selected});
  }catch{ console.warn("Банк Voicebox недоступен. Остаются Дежурный и титры."); }
  const lines=new Map(),audio=new Map();
  for(const [id,{text,sha256}] of Object.entries(clips)){
    try{
      const data=readFileSync(join(dir,"dispatcher",id+".wav"));
      if(createHash("sha256").update(data).digest("hex")!==sha256)continue;
      if(readPCM16(data).rate!==24000)continue;
      lines.set(id,text);
      audio.set(text,data);
    }catch{ /* an incomplete update falls back one line at a time */ }
  }
  const choose=loadDutySelector(selected,custom);
  return {
    available:true,
    line:(key,v,naturalText,fallbackText,cardVoice,rawFallback)=>{
      const cardLine=composeCardReadout({key,v,card:cardVoice,bank:custom,choose,naturalText,rawFallback});
      if(cardLine)return cardLine;
      const picked=choose(key,v);
      if(picked)return picked;
      // Use the full recorded factual readout when the replacement has it.
      // Keep short vetted dispatcher recordings as a last resort only.
      if(custom&&((typeof naturalText==="string"&&custom.split(naturalText))||
                 (typeof fallbackText==="string"&&custom.split(fallbackText))))return undefined;
      return lines.get(dispatchLine(key,v));
    },
    split:text=>custom?.split(text)??(audio.has(text)?[{text}]:exclusive?null:factory.split(text)),
    async render(text,opts){
      if(opts?.signal?.aborted)return null;
      if(custom?.split(text)){
        const recording=await custom.render(text,opts).catch(()=>null);
        if(opts?.signal?.aborted)return null;
        if(recording)return recording;
      }
      if(audio.has(text))return audio.get(text);
      return exclusive?null:factory.render(text,opts);
    }
  };
}
