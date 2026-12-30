import json, os, re, subprocess, sys
from pathlib import Path
archive = 'archive-branches-2026-12-31'
repo = 'ivan-s-2001/rubox'
manifest=json.loads(Path('branches.json').read_text())
assert os.environ['GITHUB_REPOSITORY']==repo==os.environ['EXPECTED_REPOSITORY']==manifest['repository']
assert os.environ['GITHUB_REF']=='refs/heads/'+archive
commit=subprocess.check_output(['git','cat-file','-p','HEAD'],text=True)
assert 'parent '+os.environ['EXPECTED_ARCHIVE_PARENT'] in commit.splitlines(), 'Unverified archive parent'
keep=set(manifest['keep'])|{'refs/heads/'+archive}
assert 'refs/heads/main' in keep and 'refs/heads/shlyuz-approved-css-next' in keep
def gh(path):
 return json.loads(subprocess.check_output(['gh','api','--paginate','--slurp',path],text=True))
def remote():
 lines=subprocess.check_output(['git','ls-remote','--heads','origin'],text=True).splitlines()
 return {ref:sha for sha,ref in (line.split('\t',1) for line in lines)}
repo_info=json.loads(subprocess.check_output(['gh','api','repos/'+repo],text=True))
keep.add('refs/heads/'+repo_info['default_branch'])
branches={b['name']:b for page in gh('repos/'+repo+'/branches?per_page=100') for b in page}
for page in gh('repos/'+repo+'/pulls?state=open&per_page=100'):
 for pr in page:
  for side in ('head','base'):
   x=pr[side]
   if x.get('repo') and x['repo'].get('full_name')==repo:keep.add('refs/heads/'+x['ref'])
before=remote()
assert before['refs/heads/'+archive]==subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
candidates=[]; skipped={}
for x in manifest['refs']:
 ref,sha=x['ref'],x['sha']
 assert re.fullmatch(r'refs/heads/[A-Za-z0-9._/-]+',ref) and re.fullmatch(r'[0-9a-f]{40}',sha)
 name=ref.removeprefix('refs/heads/')
 if ref in keep: skipped[ref]='kept'
 elif before.get(ref)!=sha: skipped[ref]='changed or missing'
 elif branches.get(name,{}).get('protected') or name not in branches: skipped[ref]='protected or unverified'
 else: candidates.append((ref,sha))
print('Verified candidates:',len(candidates),'skips:',len(skipped))
# Each lease protects the exact archived tip. No force flag, wildcards or new refs.
for at in range(0,len(candidates),15):
 batch=candidates[at:at+15]
 args=['git','push','--porcelain']+['--force-with-lease='+r+':'+s for r,s in batch]+['origin']+[':'+r for r,s in batch]
 p=subprocess.run(args,text=True,capture_output=True)
 print(p.stdout,p.stderr,sep='\n')
 if p.returncode: print('Some targets refused; preserving any remaining refs without retries.')
after=remote()
assert after.get('refs/heads/'+archive)==before['refs/heads/'+archive]
for ref in keep:
 if ref in before:assert after.get(ref)==before[ref], 'Kept branch changed during cleanup: '+ref
deleted=[r for r,s in candidates if r not in after]
failed=[r for r,s in candidates if r in after]
summary={'archived':len(manifest['refs']),'candidates':len(candidates),'deleted':len(deleted),'remainingCandidates':failed,'skipped':skipped,'remainingHeads':len(after)}
print(json.dumps(summary,ensure_ascii=False,indent=2))
Path(os.environ['GITHUB_STEP_SUMMARY']).write_text('### Archive-verified cleanup\n\n'+json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
if failed: sys.exit(1)
