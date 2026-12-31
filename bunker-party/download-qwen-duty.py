#!/usr/bin/env python3
"""Download only immutable selected Qwen model. Verify exact selected weights."""
import argparse,hashlib,json
from pathlib import Path
from huggingface_hub import snapshot_download
MODELS={'model.safetensors':'3bd0eb6fe97120d8039a138032f72d238f366f57392a6f99a849103c3839f51b','speech_tokenizer/model.safetensors':'836b7b357f5ea43e889936a3709af68dfe3751881acefe4ecf0dbd30ba571258'}
def digest(path):
 h=hashlib.sha256()
 with path.open('rb') as f:
  for chunk in iter(lambda:f.read(1024*1024),b''):h.update(chunk)
 return h.hexdigest()
def main():
 p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);a=p.parse_args();ref=json.loads((Path(__file__).with_name('content')/'voice-reference'/'profile.json').read_text());snapshot_download(repo_id=ref['modelId'],revision=ref['modelRevision'],local_dir=a.out,allow_patterns=['*.json','*.safetensors','*.txt','*.model','*.tiktoken','speech_tokenizer/*']);
 for name,expected in MODELS.items():
  if digest(a.out/name)!=expected:raise ValueError('Selected model checksum mismatch')
 print('Pinned Qwen model snapshot ready; both safetensors checksums verified.')
if __name__=='__main__':main()
