"""Private offline rendering: exact stress checkpoint, no alternate model."""
import argparse,hashlib,importlib.metadata as md,json,os,random,re,sys,time,wave
from pathlib import Path
MODEL="siriusfreak/qwen3-tts-12hz-1.7b-ru-stress-cf"
REVISION="c16b3af3db3095120efc1ebb73f6522442bcb3b1"
ACUTE="\u0301"; VOWELS="аеёиоуыэюя"
def sha(x):return hashlib.sha256(x if isinstance(x,bytes) else x.encode("utf-8")).hexdigest()
def jsonsha(x):return sha(json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(",",":")))
def atomic(path,x):
    tmp=path.with_suffix(".tmp");tmp.write_text(json.dumps(x,ensure_ascii=False,indent=2)+"\n",encoding="utf-8");tmp.replace(path)
def lower_titles(s):
    # Lowercase only ordinary Russian Title Case; preserve ALL-CAPS acronyms.
    return re.sub(r"\b[А-ЯЁ][а-яё]+\b",lambda m:m.group().lower(),s)
def transfer_stress(original,tagged):
    """Align without permitting textual drift. Preserve casing; allow auto ё."""
    out=[];i=0;j=0
    while j<len(tagged):
        if tagged[j]=='+' and j+1<len(tagged) and tagged[j+1].lower() in VOWELS:
            j+=1;marked=True
        else:marked=False
        ch=tagged[j]
        if i>=len(original):raise ValueError("Text grew during stress annotation")
        o=original[i];a,b=o.lower(),ch.lower()
        if a!=b and not (a=='е' and b=='ё'):raise ValueError(f"Annotation changed source at {i}: {o!r} -> {ch!r}")
        # Restore source casing; preserve correct ё supplied by engine.
        out.append(('Ё' if o.isupper() else 'ё') if a=='е' and b=='ё' else o)
        if marked:out.append(ACUTE)
        i+=1;j+=1
    if i!=len(original):raise ValueError("Text shrank during stress annotation")
    return ''.join(out)
def manual(original,marked):
    bare=marked.replace(ACUTE,'')
    if len(bare)!=len(original):raise ValueError("Manual override changed wording")
    for a,b in zip(original,bare):
        if a!=b and not (a=='е' and b=='ё') and not (a=='Е' and b=='Ё'):raise ValueError("Manual override changed wording")
    for i,c in enumerate(marked):
        if c==ACUTE and (i==0 or marked[i-1].lower() not in VOWELS):raise ValueError("Accent must follow vowel")
    if '+' in marked:raise ValueError("Use combining acute, not +")
    return marked
def wavecheck(path):
    with wave.open(str(path),"rb") as f:
        rate,frames=f.getframerate(),f.getnframes()
        pcm=f.readframes(frames)
        if f.getnchannels()!=1 or f.getsampwidth()!=2 or rate!=24000 or not 0.1*rate<frames<=120*rate or len(pcm)!=2*frames or not any(pcm):raise ValueError("Invalid/empty WAV")
        return {"rate":rate,"frames":frames}
def get_seed(audio_id,seed):return (int(audio_id[:8],16)+seed)&0xFFFFFFFF
def inputs(plan,overrides,config,annotate,normalization=None,prepared=None):
    normalization=normalization or {};prepared=prepared or {}
    result=[];seen=set()
    for s in plan["segments"]:
        text=s["renderText"];aid=s["audioId"]
        if aid in seen:continue
        if sha(text)!=aid:raise ValueError("Canonical renderText hash mismatch")
        seen.add(aid)
        speech=normalization.get(text,text)
        ismanual=text in overrides
        marked=overrides[text] if ismanual else prepared.get(aid)
        if marked is None:marked=transfer_stress(speech,annotate(lower_titles(speech)))
        if prepared and prepared.get(aid)!=marked:raise ValueError("Prepared accent mismatch")
        marked=manual(speech,marked)
        if re.search(r"[0-9A-Za-z/%°×]",speech):raise ValueError("Unspoken number, abbreviation or symbol")
        result.append({"audioId":aid,"renderText":text,**({"speechText":speech} if speech!=text else {}),"stressInput":marked,"stressInputSha256":sha(marked),"source":"manual" if ismanual else "ruaccent","seed":get_seed(aid,config["seed"])})
    return result
def args():
    p=argparse.ArgumentParser()
    p.add_argument("mode",choices=["prepare","render"]);p.add_argument("--source",type=Path,required=True);p.add_argument("--inputs",type=Path,required=True);p.add_argument("--overrides",type=Path,required=True);p.add_argument("--reference",type=Path,required=True);p.add_argument("--cache",type=Path,required=True)
    p.add_argument("--cpu",action="store_true");p.add_argument("--fp32",action="store_true");p.add_argument("--seed",type=int,default=2027);p.add_argument("--threads",type=int,default=6)
    p.add_argument("--sample-ids",type=Path);p.add_argument("--limit",type=int);return p.parse_args()
def config(a,source):
    import torch
    dev="cpu" if a.cpu or not torch.cuda.is_available() else "cuda"
    dtype="float32" if a.fp32 else ("bfloat16" if dev=="cpu" or torch.cuda.is_bf16_supported() else "float16")
    return {"model":MODEL,"revision":REVISION,"sourceFingerprint":source["plan"]["fingerprint"],
      "referenceSha256":sha(a.reference.read_bytes()),"referenceText":source["referenceText"],"seed":a.seed,"device":dev,"dtype":dtype,"threads":a.threads,
      "qwenTts":md.version("qwen-tts"),"torch":torch.__version__,"ruaccent":md.version("ruaccent"),"accentModel":"small/dict-v2",
      "overridesSha256":sha(a.overrides.read_bytes()),"generation":{"do_sample":True,"temperature":0.8,"top_p":0.95}}
def read_overrides(a,source):
    o=json.loads(a.overrides.read_text(encoding="utf-8"))
    if o.get("version") not in (1,2):raise ValueError("Unsupported overrides")
    if o["version"]==2:
        expected={s["audioId"]:s["renderText"] for s in source["plan"]["segments"]}
        if o.get("sourceFingerprint")!=source["plan"]["fingerprint"] or set(o["prepared"])!=set(expected) or not set(o.get("speech",{}))<=set(expected.values()) or not set(o["phrases"])<=set(expected.values()):raise ValueError("Prepared accent manifest does not match script")
    return o
def prepare(a,source,cfg):
    overrides=read_overrides(a,source)
    if a.inputs.exists():
        old=json.loads(a.inputs.read_text(encoding="utf-8"))
        if old.get("config")==cfg and old.get("integrity")==jsonsha({"config":cfg,"entries":old["entries"]}):
            verify_entries(source,old,overrides);print("Reusing reviewed stress inputs",len(old["entries"]),flush=True);return
        raise ValueError("Stress input cache mismatch; select original device/options or move this run directory.")
    annotate=None
    if overrides["version"]==1:
        from ruaccent import RUAccent
        x=RUAccent();x.load(model="small",use_dictionary=True,threads=min(a.threads,4),workdir=os.environ.get("RUACCENT_WORKDIR",str(a.cache.parent/"ruaccent")))
        annotate=x.process_all
    entries=inputs(source["plan"],overrides["phrases"],cfg,annotate,overrides.get("speech"),overrides.get("prepared"))
    d={"config":cfg,"entries":entries};atomic(a.inputs,{**d,"integrity":jsonsha(d)})
    print(f"Prepared {len(entries)} exact stressed inputs",flush=True)
def verify_entries(source,d,overrides=None):
    overrides=overrides or {}
    expected={s["audioId"]:s["renderText"] for s in source["plan"]["segments"]}; seen=set()
    for x in d["entries"]:
        aid=x["audioId"];t=x["renderText"]
        if aid in seen or expected.get(aid)!=t or sha(t)!=aid or sha(x["stressInput"])!=x["stressInputSha256"] or x["seed"]!=get_seed(aid,d["config"]["seed"]):raise ValueError("Input/index mismatch")
        speech=overrides.get("speech",{}).get(t,t)
        if x.get("speechText",t)!=speech or (overrides.get("prepared") and overrides["prepared"].get(aid)!=x["stressInput"]):raise ValueError("Unexpected spoken wording / accent")
        manual(speech,x["stressInput"]);seen.add(aid)
    if seen!=set(expected):raise ValueError("Incomplete stressed inputs")
def render(a,source,cfg):
    import numpy as np
    import torch
    import soundfile as sf
    from huggingface_hub import snapshot_download
    from qwen_tts import Qwen3TTSModel
    d=json.loads(a.inputs.read_text(encoding="utf-8"));verify_entries(source,d,read_overrides(a,source))
    if d["config"]!=cfg or d["integrity"]!=jsonsha({"config":cfg,"entries":d["entries"]}):raise ValueError("Input integrity/config mismatch")
    # Cache shared only for the SAME engine, speaker reference, settings and seed.
    engine={k:v for k,v in cfg.items() if k not in ("sourceFingerprint","overridesSha256")}
    cache=a.cache/jsonsha(engine)[:20];cache.mkdir(parents=True,exist_ok=True)
    selection=set(json.loads(a.sample_ids.read_text(encoding="utf-8"))) if a.sample_ids else None
    pending=[];selected=[]
    for e in d["entries"]:
        if selection is not None and e["audioId"] not in selection:continue
        selected.append(e)
        wav=cache/(e["audioId"]+".wav");meta=cache/(e["audioId"]+".json")
        expected={"entry":e,"engine":engine}
        try:
            old=json.loads(meta.read_text(encoding="utf-8"))
            if old["entry"]==e and old["engine"]==engine and old["wavSha256"]==sha(wav.read_bytes()) and wavecheck(wav)==old["wavInfo"]:continue
        except (OSError,ValueError,KeyError,wave.Error):pass
        pending.append((e,expected,wav,meta))
    if selection is not None and set(e["audioId"] for e in selected)!=selection:raise ValueError("Unknown sample IDs")
    if a.limit is not None:pending=pending[:a.limit]
    if pending:
        torch.set_num_threads(a.threads)
        torch.set_num_interop_threads(2)
        root=snapshot_download(MODEL,revision=REVISION,allow_patterns=["*.json","model.safetensors","merges.txt","vocab.json","speech_tokenizer/*"],ignore_patterns=["lora/*","scripts/*","eval/*","meter/*"])
        model=Qwen3TTSModel.from_pretrained(root,device_map="cpu" if cfg["device"]=="cpu" else "cuda:0",dtype=getattr(torch,cfg["dtype"]),attn_implementation="eager")
        prompt=model.create_voice_clone_prompt(ref_audio=str(a.reference),ref_text=cfg["referenceText"])
        for i,(e,expected,wav,meta) in enumerate(pending):
            seed=e["seed"];random.seed(seed);np.random.seed(seed);torch.manual_seed(seed)
            if cfg["device"]=="cuda":torch.cuda.manual_seed_all(seed);torch.cuda.synchronize()
            print(f"[{i+1}/{len(pending)}] {e['stressInput']}",flush=True);t=time.perf_counter()
            # Long content must never be capped to the 384 token short A/B budget.
            max_tokens=min(8192,max(384,len(e["renderText"])*12))
            with torch.inference_mode():
                wavs,sr=model.generate_voice_clone(text=e["stressInput"],language="Russian",voice_clone_prompt=prompt,max_new_tokens=max_tokens,**cfg["generation"])
            if cfg["device"]=="cuda":torch.cuda.synchronize()
            audio=np.asarray(wavs[0],dtype=np.float32)
            if audio.ndim!=1 or not np.isfinite(audio).all() or len(audio)<sr*.2 or float(np.max(np.abs(audio)))<.001:raise ValueError("Non-audible generation")
            # Refuse suspiciously near-token-limit or implausibly short output; manual listening still required.
            if len(audio)/sr>=max_tokens/12.0*.98 or len(audio)/sr<max(0.2,len(e["renderText"])/40):raise ValueError("Possible truncated line; review text/recording")
            tmp=wav.with_suffix(".tmp.wav");sf.write(tmp,audio,sr,subtype="PCM_16");info=wavecheck(tmp);tmp.replace(wav)
            atomic(meta,{**expected,"wavSha256":sha(wav.read_bytes()),"wavInfo":info,"elapsedSeconds":round(time.perf_counter()-t,3)})
    # Node reads this path and validates every per-clip sidecar before packing.
    atomic(a.inputs.parent/"stress-cache.json",{"cache":str(cache.resolve()),"engine":engine})
def main():
    a=args();source=json.loads(a.source.read_text(encoding="utf-8"))
    if sha(a.reference.read_bytes())!=source["referenceSha256"]:raise ValueError("Reference SHA mismatch")
    cfg=config(a,source)
    if a.mode=="prepare":prepare(a,source,cfg)
    else:render(a,source,cfg)
if __name__=="__main__":main()
