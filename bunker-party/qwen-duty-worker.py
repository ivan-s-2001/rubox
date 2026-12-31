#!/usr/bin/env python3
"""Persistent exact Qwen RU-Stress dry bank worker; JSONL protocol 1."""
from __future__ import annotations
import argparse, base64, hashlib, io, json, os, random, re, signal, sys, unicodedata, wave
from pathlib import Path
from contextlib import contextmanager

MODEL = "siriusfreak/qwen3-tts-12hz-1.7b-ru-stress-cf"
REVISION = "c16b3af3db3095120efc1ebb73f6522442bcb3b1"
PROFILE = "A-dry-slower"
REFERENCE_SHA = "c930da3f71bb871d23f20474c81f8a636100b0bf4bc258bc38e5dd5ecac6271a"
REFERENCE_TEXT = "Внимание! Шлюз открыт. Вижу новую компанию! Подключайтесь и приготовьтесь."
MODEL_HASHES = {
 "model.safetensors":"3bd0eb6fe97120d8039a138032f72d238f366f57392a6f99a849103c3839f51b",
 "speech_tokenizer/model.safetensors":"836b7b357f5ea43e889936a3709af68dfe3751881acefe4ecf0dbd30ba571258",
 "config.json":"b4f01752d15a488abde3e1ab44723ae4f4b9e68a4037257b098b3737893cc1f9",
 "tokenizer_config.json":"dc3c31c3bdaedd5016382bb3cbe07323026775ad51f5a4fb564505992ae4a670",
 "generation_config.json":"f1b90b4513f3b34c62851049e2492d7b4c5940daf1276f89c82b8ef04127f3aa",
 "speech_tokenizer/config.json":"ee65bb901c876664ab8707c487157aa1a6ee57c65969b28fb5ec9dc211e68167",
 "speech_tokenizer/configuration.json":"6bc26d64eb5024b4d1dab5a52371958b429256d6c9d59787f1f5294a54e0cebd",
 "speech_tokenizer/preprocessor_config.json":"fcb3805e597e786d4067706e602f6688524640f8d3396790e2e09b5942fcbdfb",
 "merges.txt":"599bab54075088774b1733fde865d5bd747cbcc7a547c5bc12610e874e26f5e3",
 "vocab.json":"ca10d7e9fb3ed18575dd1e277a2579c16d108e32f27439684afa0e10b1440910",
}
ACUTE = "\u0301"
VOWELS = "АЕЁИОУЫЭЮЯаеёиоуыэюя"
MAX_INPUT = 16384
MAX_TEXT = 1600
MAX_TOKENS = 1440  # 12 Hz codec, 120-second transport ceiling


def sha_file(path):
    with Path(path).open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def sha(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def seed_for(audio_id):
    return (int(audio_id[:8], 16) + 2027) & 0xffffffff


def check_request(req):
    if not isinstance(req, dict) or set(req) != {"type", "id", "text", "settings"} or req["type"] != "speak":
        raise ValueError("unsupported request")
    rid=req["id"]
    if not isinstance(rid,str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,200}",rid):
        raise ValueError("invalid id")
    settings=req["settings"]
    if not isinstance(settings,dict) or set(settings)-{"profile","audioId","attempt"}:
        raise ValueError("unapproved setting")
    if "profile" in settings and settings["profile"]!=PROFILE or "audioId" in settings and settings["audioId"]!=rid:
        raise ValueError("unapproved setting")
    attempt=settings.get("attempt",0)
    if type(attempt) is not int or not 0<=attempt<=2:
        raise ValueError("unapproved attempt")
    text=req["text"]
    if not isinstance(text,str) or not 1 <= len(text) <= MAX_TEXT or not text.strip():
        raise ValueError("invalid text")
    if any(unicodedata.category(x) in {"Cc","Cf","Cs"} and not x.isspace() for x in text):
        raise ValueError("invalid character")
    if re.search(r"[0-9+/%°×]|\[\[|\]\]",text):
        raise ValueError("unprepared spoken input")
    text=" ".join(unicodedata.normalize("NFC",text).split())
    for i,x in enumerate(text):
        if x==ACUTE and (i==0 or text[i-1] not in VOWELS):
            raise ValueError("invalid stress")
    # Shards use canonical raw audio-id in request.id; local dynamic requests
    # use a random UUID, so derive a reproducible seed from their exact text.
    aid=rid if re.fullmatch(r"[a-f0-9]{64}",rid) else sha(text)
    return rid,text,(seed_for(aid)+attempt*0x9E3779B9)&0xffffffff


@contextmanager
def deadline(seconds):
    if not hasattr(signal,"SIGALRM"):
        yield
        return
    def timeout(*_):
        raise TimeoutError("generation timed out")
    old=signal.signal(signal.SIGALRM,timeout);signal.alarm(seconds)
    try:yield
    finally:signal.alarm(0);signal.signal(signal.SIGALRM,old)


def choose_dtype(torch,device,requested):
    if device=="cuda":
        if not torch.cuda.is_available():raise ValueError("CUDA unavailable")
        bf16=torch.cuda.is_bf16_supported()
    else:
        bf16=getattr(torch.cpu,"_is_avx512_bf16_supported",lambda:False)()
    if requested=="bf16" and not bf16:raise ValueError("BF16 hardware support required")
    return torch.bfloat16 if requested=="bf16" or requested=="auto" and bf16 else torch.float32


def validate_source(model_dir,reference):
    if sha_file(reference)!=REFERENCE_SHA:raise ValueError("reference hash mismatch")
    for name,digest in MODEL_HASHES.items():
        path=model_dir/name
        if not path.is_file() or sha_file(path)!=digest:raise ValueError("pinned model hash mismatch")


def render(model,prompt,text,seed,device,max_seconds):
    import numpy as np
    import torch
    random.seed(seed);np.random.seed(seed);torch.manual_seed(seed)
    if device=="cuda":torch.cuda.manual_seed_all(seed)
    tokens=min(MAX_TOKENS,max(384,len(text)*12))
    with deadline(max_seconds),torch.inference_mode():
        wavs,sr=model.generate_voice_clone(text=text,language="Russian",voice_clone_prompt=prompt,
            max_new_tokens=tokens,do_sample=True,temperature=.8,top_p=.95)
    audio=np.asarray(wavs[0],dtype=np.float32)
    if sr!=24000 or audio.ndim!=1 or not np.isfinite(audio).all() or not sr*.2<=len(audio)<=sr*120:
        raise ValueError("invalid audio")
    peak=float(np.max(np.abs(audio)))
    duration=len(audio)/sr
    if peak<.001 or duration>=tokens/12*.98 or duration<max(.2,len(text.replace(ACUTE,""))/40):
        raise ValueError("silent or truncated audio")
    # Dry audio only; prevent clipping solely if model exceeds full scale.
    if peak>.999:audio=audio*(.999/peak)
    pcm=np.rint(np.clip(audio,-1,1)*32767).astype("<i2")
    buf=io.BytesIO()
    with wave.open(buf,"wb") as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes(pcm.tobytes())
    return buf.getvalue()


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--model-dir",type=Path,required=True)
    refs=p.add_mutually_exclusive_group(required=True);refs.add_argument("--reference",type=Path);refs.add_argument("--reference-dir",type=Path)
    p.add_argument("--device",choices=["cpu","cuda"],default="cpu")
    p.add_argument("--dtype",choices=["auto","fp32","bf16"],default="auto")
    p.add_argument("--threads",type=int,choices=range(1,9),default=4)
    p.add_argument("--timeout-seconds",type=int,choices=range(30,601),default=300)
    a=p.parse_args()
    reference=a.reference or a.reference_dir/"duty-a.wav"
    # Preserve stdout exclusively for protocol. Older Qwen dependencies print
    # warnings/diagnostics to stdout on import and generation.
    protocol=sys.stdout
    sys.stdout=sys.stderr
    def emit(x):protocol.write(json.dumps(x,ensure_ascii=False,separators=(",",":"))+"\n");protocol.flush()
    try:
        os.environ["HF_HUB_OFFLINE"]="1";os.environ["TRANSFORMERS_OFFLINE"]="1";os.environ["ORT_DISABLE_TELEMETRY"]="1";os.environ["HF_HUB_DISABLE_TELEMETRY"]="1";os.environ["DO_NOT_TRACK"]="1"
        validate_source(a.model_dir,reference)
        import torch
        from qwen_tts import Qwen3TTSModel
        torch.set_num_threads(a.threads);torch.set_num_interop_threads(min(2,a.threads))
        dtype=choose_dtype(torch,a.device,a.dtype)
        model=Qwen3TTSModel.from_pretrained(str(a.model_dir),device_map="cpu" if a.device=="cpu" else "cuda:0",
            dtype=dtype,attn_implementation="eager")
        prompt=model.create_voice_clone_prompt(ref_audio=str(reference),ref_text=REFERENCE_TEXT)
    except Exception:
        print("Qwen RU-Stress worker initialization failed.",file=sys.stderr,flush=True)
        return 2
    emit({"type":"ready","protocol":1})
    while True:
        raw=sys.stdin.buffer.readline(MAX_INPUT+1)
        if not raw:return 0
        if len(raw)>MAX_INPUT or not raw.endswith(b"\n"):return 3
        rid=None
        try:
            req=json.loads(raw.decode("utf-8"));rid=req.get("id") if isinstance(req,dict) else None
            rid,text,seed=check_request(req)
            audio=render(model,prompt,text,seed,a.device,a.timeout_seconds)
            emit({"type":"speech","id":rid,"ok":True,"wav":base64.b64encode(audio).decode("ascii")})
        except Exception:
            if not isinstance(rid,str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,200}",rid):return 3
            emit({"type":"speech","id":rid,"ok":False})


if __name__=="__main__":
    raise SystemExit(main())
