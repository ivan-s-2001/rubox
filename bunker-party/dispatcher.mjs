import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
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
  const exclusive=Boolean(customDir)||process.env.SHLYUZ_DUTY_ONLY==="1";
  let custom;
  if(customDir)try{
    custom=createVoiceBank({manifestPath:join(customDir,"voice-bank.json"),packPath:customDir});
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
  return {
    available:true,
    line:(key,v)=>lines.get(dispatchLine(key,v)),
    split:text=>audio.has(text)?[{text}]:exclusive?(custom?.split(text)??null):factory.split(text),
    async render(text,opts){
      if(opts?.signal?.aborted)return null;
      if(audio.has(text))return audio.get(text);
      if(custom?.split(text)){
        const recording=await custom.render(text,opts).catch(()=>null);
        if(opts?.signal?.aborted)return null;
        if(recording)return recording;
      }
      return exclusive?null:factory.render(text,opts);
    }
  };
}
