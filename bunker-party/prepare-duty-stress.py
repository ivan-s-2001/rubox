#!/usr/bin/env python3
"""Prepare exact Qwen RU-Stress inputs; preserve raw lookup/render IDs."""
from __future__ import annotations
import argparse, collections, hashlib, importlib.util, json, os, re, sys
from pathlib import Path
# Official ORT runtime switch must precede importing its package at all.
os.environ["ORT_DISABLE_TELEMETRY"]="1"
os.environ["HF_HUB_DISABLE_TELEMETRY"]="1"
os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"]="1"
os.environ["DO_NOT_TRACK"]="1"
spec=importlib.util.spec_from_file_location("voice_accent",Path(__file__).with_name("voice-accent.py"))
accent=importlib.util.module_from_spec(spec);spec.loader.exec_module(accent)
ACUTE=accent.ACUTE
ACCENT_REPO="ruaccent/accentuator-v2"
ACCENT_REVISION="570b67d7dd5f76feeccaee992aada4b3cd7aac3a"
ACCENT_PATTERNS=["homograph_small/**","stress_small/**","dictionary/accents.json.gz","stress_patch.json.gz"]
def sha(s):return hashlib.sha256(s.encode("utf-8")).hexdigest()
def lower_titles(s):
    return re.sub(r"\b[А-ЯЁ][а-яё]+\b",lambda m:m.group().lower(),s)
def marks(s):
    positions=set();i=-1
    for c in s:
        if c==ACUTE:positions.add(i)
        else:i+=1
    return positions
def apply_marks(text,positions):
    return accent.validate_marks("".join(c+(ACUTE if i in positions else "") for i,c in enumerate(text)))
def prepare_text(text,analyze,stats,review,audio_id,threshold=.95):
    reviewed=accent.reviewed_stress(text)
    source=accent.bare(reviewed)
    if not source or re.search(r"[0-9+/%°×A-Za-z]|\[\[|\]\]",source):
        raise ValueError("Unprepared number/abbreviation/symbol in "+audio_id)
    explicit=marks(reviewed);chosen=set(explicit)
    for row in analyze(lower_titles(source)):
        start,end=row.get("start"),row.get("end")
        if not isinstance(start,int) or not isinstance(end,int) or not 0<=start<end<=len(source):
            stats["badOffsets"]+=1;continue
        original=source[start:end]
        suggested=row.get("out")
        if not isinstance(suggested,str):continue
        stats["tokens"]+=1
        if not re.search("[А-Яа-яЁё]",original):continue
        # Explicit authored/context marks win over every automatic candidate.
        if any(start<=i<end for i in explicit):stats["explicitKept"]+=1;continue
        try: candidate=accent.plus_to_acute(suggested)
        except ValueError:stats["invalidCandidate"]+=1;continue
        if accent.bare(candidate).casefold()!=original.casefold():
            stats["wordingRejected"]+=1
            if len(review)<200:review.append({"audioId":audio_id,"offset":start,"word":original,"suggested":suggested,"reason":"wording"})
            continue
        positions=marks(candidate)
        if not positions:continue
        probability=row.get("prob")
        kind=row.get("source")
        if kind=="homograph":stats["homographs"]+=1
        # Homographs below a conservative confidence threshold are review-only.
        # Ordinary words marked with lower confidence also remain unmarked.
        if not isinstance(probability,(float,int)) or probability<threshold:
            stats["lowConfidence"]+=1
            if len(review)<200:review.append({"audioId":audio_id,"offset":start,"word":original,"suggested":suggested,"prob":probability,"reason":"confidence"})
            continue
        chosen.update(start+i for i in positions)
        stats["autoApplied"]+=1
    result=apply_marks(source,chosen)
    if accent.bare(result)!=source:raise ValueError("Stress changed words")
    stats["markedVowels"]+=len(chosen);stats["explicitMarkedVowels"]+=len(explicit)
    return result
def prepare_plan(plan,analyze,threshold=.95,overrides=None):
    if plan.get("version")!=1 or not isinstance(plan.get("renders"),list) or not isinstance(plan.get("segments"),list):
        raise ValueError("Unsupported voice plan")
    stats=collections.Counter();review=[];renders={};overrides=overrides or {}
    for row in plan["renders"]:
        aid,text=row["id"],row["text"]
        if sha(text)!=aid or aid in renders:raise ValueError("Raw render hash mismatch or duplicate")
        if aid in overrides:
            marked=accent.approved_override(text,overrides[aid]);stats["reviewedOverrides"]+=1
        else:marked=prepare_text(text,analyze,stats,review,aid,threshold)
        row["stressInput"]=marked;row["stressInputSha256"]=sha(marked);row["seed"]=(int(aid[:8],16)+2027)&0xffffffff
        renders[aid]=row
    if set(overrides)-set(renders):raise ValueError("Unknown reviewed override ID")
    seen=set()
    for row in plan["segments"]:
        if sha(row["text"])!=row["id"] or row["id"] in seen or sha(row["renderText"])!=row["audioId"]:
            raise ValueError("Raw lookup hash mismatch")
        seen.add(row["id"]);r=renders.get(row["audioId"])
        if not r or r["text"]!=row["renderText"]:raise ValueError("Missing raw render")
        for key in ("stressInput","stressInputSha256","seed"):row[key]=r[key]
    stats["renders"]=len(renders);stats["segments"]=len(seen)
    plan["stressPreparation"]={"version":1,"model":"ruaccent-v2-small","dependency":"ruaccent==2.0.0","confidenceThreshold":threshold,"stats":dict(sorted(stats.items())),"reviewCandidates":review,"reviewCandidateLimit":200}
    return plan
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--plan",type=Path,required=True);p.add_argument("--out",type=Path,required=True)
    p.add_argument("--workdir",type=Path);p.add_argument("--overrides",type=Path)
    p.add_argument("--threshold",type=float,default=.95);p.add_argument("--threads",type=int,choices=range(1,5),default=2)
    a=p.parse_args()
    if not .9<=a.threshold<=1.:raise ValueError("Unsafe stress confidence threshold")
    plan=json.loads(a.plan.read_text(encoding="utf-8"))
    overrides=json.loads(a.overrides.read_text(encoding="utf-8")) if a.overrides else None
    # Model downloads and setup happen once here, never in the game worker.
    import onnxruntime as ort
    ort.disable_telemetry_events()
    from ruaccent import RUAccent
    from huggingface_hub import snapshot_download
    # Explicit local snapshot allowed for offline operator testing; otherwise
    # use pinned revision rather than RUAccent's mutable main downloader.
    local=a.workdir if a.workdir and (a.workdir/"homograph_small"/"ctx_multi.onnx").is_file() and (a.workdir/"stress_small"/"model.onnx").is_file() and (a.workdir/"dictionary"/"accents.json.gz").is_file() else None
    if local is None:
        local=Path(snapshot_download(ACCENT_REPO,revision=ACCENT_REVISION,allow_patterns=ACCENT_PATTERNS,
            local_dir=str(a.workdir) if a.workdir else None,max_workers=4))
    model=RUAccent();model.load(model="small",use_dictionary=True,threads=a.threads,workdir=str(local))
    prepared=prepare_plan(plan,model.analyze,a.threshold,overrides)
    files={}
    for path in sorted(local.rglob("*")):
        key=path.relative_to(local).as_posix()
        if not path.is_file() or not (key.startswith(("homograph_small/","stress_small/","dictionary/")) or key=="stress_patch.json.gz"):continue
        with path.open("rb") as f:files[key]=hashlib.file_digest(f,"sha256").hexdigest()
    # Record actual assets as well as revision; model lineage can be checked
    # against every output plan hash, independent of local file paths.
    prepared["stressPreparation"]["modelRepository"]=ACCENT_REPO
    prepared["stressPreparation"]["modelRevision"]=ACCENT_REVISION
    prepared["stressPreparation"]["modelFiles"]=files
    a.out.parent.mkdir(parents=True,exist_ok=True)
    tmp=a.out.with_suffix(a.out.suffix+".tmp");tmp.write_text(json.dumps(prepared,ensure_ascii=False,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8");tmp.replace(a.out)
    print(json.dumps(prepared["stressPreparation"]["stats"],ensure_ascii=False),flush=True)
if __name__=="__main__":main()
