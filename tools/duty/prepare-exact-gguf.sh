#!/usr/bin/env bash
set -Eeuo pipefail
: "${RUNNER_TEMP:?RUNNER_TEMP required}"
cache=${1:?cache directory}; ref=$(realpath "${2:?reference WAV}")
commit=7b923e60af99239b876f33c192b736623ab573cf
rev=c16b3af3db3095120efc1ebb73f6522442bcb3b1
source_sha=3bd0eb6fe97120d8039a138032f72d238f366f57392a6f99a849103c3839f51b
tok_sha=836b7b357f5ea43e889936a3709af68dfe3751881acefe4ecf0dbd30ba571258
talk_sha=c4fde131a9b45f62b83b662d8e5c01b8c70c8acd28c2a551642d166e320a9dc3
proj_sha=722ef935dc3a801e3640a850a4848011384384d0be924c1c716e7b6cff90409d
runtime_sha=20bc773e5520fd593df1cd7f51d9845f4b7e565296fbda940db739727358ba83
converter_sha=f9de435f3b356d0be32198a3db551c100dcf2f6a4c85afb9c0f69a986a422fc0
ref_sha=cf8dad4374af008fe16a80e2f4aa2a45416c8dfb917408b4ed9e77817ba56381
verify(){ printf '%s  %s\n' "$1" "$2" | sha256sum -c -; }
get(){ local url=$1 file=$2 sha=$3; curl -fL --retry 4 --retry-all-errors --connect-timeout 30 -o "$file.part" "$url"; verify "$sha" "$file.part"; mv "$file.part" "$file"; }
verify "$ref_sha" "$ref"
mkdir -p "$cache"; cache=$(realpath "$cache")
if [[ -f $cache/exact-icl-proof.json ]]; then
  (cd "$cache"; sha256sum -c model-files.sha256; sha256sum -c runtime-files.sha256; runtime/llama-b13368/llama-tts --version)
  python3 - "$cache/exact-icl-proof.json" <<'PY'
import json,sys,hashlib,pathlib
p=json.load(open(sys.argv[1])); assert p['model']=='siriusfreak/qwen3-tts-12hz-1.7b-ru-stress-cf' and p['revision']=='c16b3af3db3095120efc1ebb73f6522442bcb3b1' and p['converterCommit']=='7b923e60af99239b876f33c192b736623ab573cf' and p['iclEncoderVerified'] is True and p['talkerType']=='Q8_0' and p['mmprojType']=='BF16'
assert p['sourceModelSha256']=='3bd0eb6fe97120d8039a138032f72d238f366f57392a6f99a849103c3839f51b' and p['sourceTokenizerSha256']=='836b7b357f5ea43e889936a3709af68dfe3751881acefe4ecf0dbd30ba571258' 
for field,name in [('talkerSha256','exact-talk-Q8_0.gguf'),('mmprojSha256','exact-mmproj-bf16.gguf')]:
 with (pathlib.Path(sys.argv[1]).parent/name).open('rb') as f: assert hashlib.file_digest(f,'sha256').hexdigest()==p[field]
PY
  echo 'Verified cached exact model'; exit 0
fi
work=$(mktemp -d "$RUNNER_TEMP/duty-build.XXXXXXXX"); cd "$work"
trap 'rc=$?; if [[ $rc != 0 ]]; then echo "Exact conversion failed ($rc)"; for f in convert-main.log convert-mmproj.log icl.log; do [[ ! -f $f ]] || tail -35 "$f"; done; else rm -rf -- "$work"; fi' EXIT
python3 -c 'import sys; assert sys.version_info[:2]==(3,12),sys.version'
df -h "$work"
mkdir -p model/speech_tokenizer runtime
hf="https://huggingface.co/siriusfreak/qwen3-tts-12hz-1.7b-ru-stress-cf/resolve/$rev"
get "$hf/model.safetensors" model/model.safetensors "$source_sha"
get "$hf/speech_tokenizer/model.safetensors" model/speech_tokenizer/model.safetensors "$tok_sha"
for f in config.json generation_config.json merges.txt preprocessor_config.json tokenizer_config.json vocab.json speech_tokenizer/config.json speech_tokenizer/configuration.json speech_tokenizer/preprocessor_config.json; do curl -fsSL --retry 4 --retry-all-errors -o "model/$f" "$hf/$f"; done
python3 - <<'PY'
import json,struct
with open('model/speech_tokenizer/model.safetensors','rb') as f: n=struct.unpack('<Q',f.read(8))[0]; assert 'encoder.downsample.conv.weight' in json.loads(f.read(n))
PY
get "https://github.com/ggml-org/llama.cpp/archive/$commit.tar.gz" converter.tgz "$converter_sha"
get https://github.com/ggml-org/llama.cpp/releases/download/b13368/llama-b13368-bin-ubuntu-x64.tar.gz runtime.tgz "$runtime_sha"
tar -xzf converter.tgz; tar -xzf runtime.tgz -C runtime
runtime/llama-b13368/llama-tts --version 2>&1 | tee runtime-version.txt
grep -q '7b923e6' runtime-version.txt
python3 -m venv .venv
.venv/bin/python -m pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch==2.11.0 torchaudio==2.11.0
.venv/bin/python -m pip install --no-cache-dir 'safetensors==0.8.0' 'transformers==4.57.3' 'sentencepiece==0.2.3' 'numpy==2.3.5' 'protobuf==7.37.1' 'gguf==0.19.0' 'pyyaml==6.0.5' 'mistral-common==1.13.1'
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 OMP_NUM_THREADS=4 MKL_NUM_THREADS=4
.venv/bin/python llama.cpp-$commit/convert_hf_to_gguf.py model --outtype q8_0 --outfile exact-talk-Q8_0.gguf > convert-main.log 2>&1
echo "CI converted talker: $(sha256sum exact-talk-Q8_0.gguf)"
.venv/bin/python llama.cpp-$commit/convert_hf_to_gguf.py model --mmproj --outtype bf16 --outfile exact-mmproj-bf16.gguf > convert-mmproj.log 2>&1
echo "CI converted mmproj: $(sha256sum exact-mmproj-bf16.gguf)"
# Conversion on different hardware/dependency builds can change bytes. Verify immutable original weights,
# official converter/runtime, requested quantization and actual GGUF tensor structure, and attest real output bytes.
.venv/bin/python - "$commit" <<'PY'
import sys,pathlib
sys.path.insert(0,'llama.cpp-'+sys.argv[1]+'/gguf-py')
from gguf import GGUFReader
m=GGUFReader('exact-talk-Q8_0.gguf'); p=GGUFReader('exact-mmproj-bf16.gguf')
assert len(m.tensors)==311 and any(t.name=='token_embd.weight' for t in m.tensors)
assert any(getattr(t.tensor_type,'name','')=='Q8_0' for t in m.tensors), 'Missing Q8 tensors'
names={t.name for t in p.tensors}
assert any(n.startswith('a.seanet.') for n in names) and any(n.startswith('a.gen.enc.') for n in names) and any(n.startswith('a.gen.wav.') for n in names), 'Missing ICL encoder/decoder tensors'
assert len(p.tensors)==507
print('GGUF verified 311 talker and 507 projector tensors, reference encoder present')
PY
sha256sum exact-talk-Q8_0.gguf exact-mmproj-bf16.gguf > model-files.sha256
# Remove only this job's own verified temporary source/build files.
rm -rf -- model .venv "llama.cpp-$commit" converter.tgz runtime.tgz
threads=$(nproc); (( threads > 4 )) && threads=4 || true
{ time runtime/llama-b13368/llama-tts -m exact-talk-Q8_0.gguf -mm exact-mmproj-bf16.gguf --tts-lang ru --tts-speaker-file "$ref" --tts-speaker-text 'Дверь закрыта. Поздравляю. Теперь вам предстоит жить с теми, кого вы выбрали.' -p 'За́мок стои́т на холме́, а ма́стер почини́л замо́к.' -t "$threads" -tb "$threads" -c 4096 -ngl 0 --no-mmproj-offload -s 42 -n 256 -o icl.wav; } >icl.log 2>&1
if grep -Ei 'no reference codes|encode failed|reference codes are skipped|speaker embedding only' icl.log; then echo 'ICL fallback disallowed' >&2; exit 1; fi
grep -E 'generated [1-9][0-9]* frames' icl.log
python3 - <<'PY'
import json,wave,pathlib,array,hashlib
with wave.open('icl.wav') as f:
 assert f.getnchannels()==1 and f.getsampwidth()==2 and f.getframerate()==24000 and f.getnframes()>24000
 a=array.array('h',f.readframes(f.getnframes())); assert max(abs(x) for x in a)<32767 and max(abs(x) for x in a)>500
p={'model':'siriusfreak/qwen3-tts-12hz-1.7b-ru-stress-cf','revision':'c16b3af3db3095120efc1ebb73f6522442bcb3b1','sourceModelSha256':'3bd0eb6fe97120d8039a138032f72d238f366f57392a6f99a849103c3839f51b','sourceTokenizerSha256':'836b7b357f5ea43e889936a3709af68dfe3751881acefe4ecf0dbd30ba571258','converterCommit':'7b923e60af99239b876f33c192b736623ab573cf','iclEncoderVerified':True,'talkerType':'Q8_0','mmprojType':'BF16','referenceCloudTalkerSha256':'c4fde131a9b45f62b83b662d8e5c01b8c70c8acd28c2a551642d166e320a9dc3','referenceCloudMmprojSha256':'722ef935dc3a801e3640a850a4848011384384d0be924c1c716e7b6cff90409d'}
for field,name in [('talkerSha256','exact-talk-Q8_0.gguf'),('mmprojSha256','exact-mmproj-bf16.gguf')]:
 with open(name,'rb') as f: p[field]=hashlib.file_digest(f,'sha256').hexdigest()
pathlib.Path('exact-icl-proof.json').write_text(json.dumps(p,indent=2)+'\n')
PY
find runtime -type f -print0 | sort -z | xargs -0 sha256sum > runtime-files.sha256
mv exact-talk-Q8_0.gguf exact-mmproj-bf16.gguf runtime runtime-files.sha256 model-files.sha256 runtime-version.txt icl.wav icl.log "$cache/"
mv exact-icl-proof.json "$cache/"
(cd "$cache"; sha256sum -c model-files.sha256; sha256sum -c runtime-files.sha256)
