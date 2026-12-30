import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,cpSync,readdirSync,lstatSync,rmSync,readFileSync,renameSync,mkdtempSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {verifyDuty} from './verify-duty.mjs';
import {loadPlan,sha} from './duty-catalog.mjs';
export const REMOTE='https://github.com/ivan-s-2001/rubox.git', BRANCH='shlyuz-duty-bank-check', TARGET='bunker-party/voicebank/duty';
const output=(cmd,args,cwd)=>execFileSync(cmd,args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const git=(cwd,...args)=>output('git',args,cwd);
function files(root,rel=''){
 const values=[];for(const basename of readdirSync(root)){const p=join(root,basename),name=rel+basename,st=lstatSync(p);if(st.isSymbolicLink())throw Error('Ссылки запрещены: '+name);
 if(st.isDirectory())values.push(...files(p,name+'/'));else if(st.isFile()&&st.size>0&&st.size<95*1024*1024 && /^(?:voice-bank\.json|voice-pools\.json|stress-provenance\.json|voice-\d{4}\.bin|events\/index\.json|events\/bunker\.[a-z0-9.-]+\/(?:family|adult)\/[a-f0-9]{64}\.wav)$/.test(name))values.push(name);
 else throw Error('Файл банка не разрешён: '+name);
 }return values;
}
export async function publishDuty(plan,bank,repo,{remoteUrl=REMOTE,branch=BRANCH}={}){
 const summary=await verifyDuty(plan,bank);files(bank);
 mkdirSync(dirname(repo),{recursive:true});
 if(!existsSync(repo))git(dirname(repo),'clone','--depth','1','--single-branch','--branch',branch,remoteUrl,repo);
 if(git(repo,'remote','get-url','origin')!==remoteUrl||git(repo,'branch','--show-current')!==branch)throw Error('Ожидается только '+REMOTE+' / '+BRANCH);
 if(git(repo,'status','--porcelain','--untracked-files=all'))throw Error('Репозиторий не чист; проверьте изменения, ничего не перезаписываю');
 git(repo,'fetch','origin',branch);
 let head=git(repo,'rev-parse','HEAD');const remote=git(repo,'rev-parse','FETCH_HEAD');
 if(head!==remote){let behind=false;try{git(repo,'merge-base','--is-ancestor',head,remote);behind=true;}catch{}
  if(behind){git(repo,'merge','--ff-only','FETCH_HEAD');head=git(repo,'rev-parse','HEAD');if(head!==remote)throw Error('Не удалось получить точную удалённую ветку');}
 }
 // The local generation may have taken hours. Refuse to publish an older
 // text plan over a newer source checkout, even after a safe fast-forward.
 const sourceManifest=join(repo,'tools','duty','voicebank','voice-bank.json');
 const sourceCatalog=join(repo,'tools','duty','voicebank','event-pools.json');
 if(remoteUrl===REMOTE||existsSync(sourceManifest)||existsSync(sourceCatalog)){
  if(!existsSync(sourceManifest)||!existsSync(sourceCatalog))throw Error('В ветке отсутствует актуальный сценарий голосового банка');
  if(loadPlan(sourceManifest,sourceCatalog).fingerprint!==plan.fingerprint)
    throw Error('Тексты в ветке обновились. Скачайте новый комплект и продолжите с прежнего кэша; старый банк не отправлен.');
  const accents=join(repo,'tools','duty','stress-overrides.json'), provenance=join(bank,'stress-provenance.json');
  if(existsSync(accents)&&existsSync(provenance)&&JSON.parse(readFileSync(accents,'utf8')).version>=2){
    if(JSON.parse(readFileSync(provenance,'utf8')).overridesSha256!==sha(readFileSync(accents)))throw Error('Ударения в ветке обновились. Скачайте новый комплект.');
  }
 }
 const dest=join(repo,TARGET);
 if(head!==remote){
  // Recover a failed network push of exactly our own prior one-commit publish.
  let parent='';try{parent=git(repo,'rev-parse','HEAD^');}catch{}
  const subject=git(repo,'log','-1','--format=%s');
  if(parent!==remote||subject!=='Install complete Shlyuz Duty voice bank '+plan.fingerprint.slice(0,12))throw Error('Локальная ветка не равна удалённой. Сначала вручную синхронизируйте без force');
  const paths=git(repo,'diff','--name-only',remote,head).split('\n').filter(Boolean);
  if(!paths.length||paths.some(p=>!p.startsWith(TARGET+'/')))throw Error('Непроверенный локальный коммит');
  await verifyDuty(plan,dest);
  const local=files(dest).sort(),source=files(bank).sort();
  if(JSON.stringify(local)!==JSON.stringify(source)||local.some(p=>!readFileSync(join(dest,p)).equals(readFileSync(join(bank,p)))))throw Error('Локальный коммит не соответствует готовому банку');
  git(repo,'push','origin','HEAD:refs/heads/'+branch);
  if(!git(repo,'ls-remote','--heads','origin','refs/heads/'+branch).startsWith(head+'\t'))throw Error('Повторный push не подтверждён');
  return {...summary,commit:head,pushed:true};
 }

 // No symlink traversal even if repository has a manipulated directory.
 let parent=repo;for(const element of TARGET.split('/')){parent=join(parent,element);if(existsSync(parent)&&(!lstatSync(parent).isDirectory()||lstatSync(parent).isSymbolicLink()))throw Error('Небезопасный путь '+parent);}
 if(existsSync(dest))files(dest);
 // Stage into a sibling temporary directory, then replace only our target.
 mkdirSync(dirname(dest),{recursive:true});
 const stage=mkdtempSync(join(dirname(dest),'.duty-staging-'));
 try { cpSync(bank,stage,{recursive:true});files(stage);
   if(existsSync(dest))rmSync(dest,{recursive:true});renameSync(stage,dest);
 }finally{if(existsSync(stage))rmSync(stage,{recursive:true});}
 git(repo,'add','--',TARGET);
 const changed=git(repo,'diff','--cached','--name-only').split('\n').filter(Boolean);
 if(changed.some(x=>!x.startsWith(TARGET+'/')))throw Error('Изменения вне каталога банка');
 if(!changed.length)return {...summary,commit:head,pushed:false};
 git(repo,'commit','-m','Install complete Shlyuz Duty voice bank '+plan.fingerprint.slice(0,12));
 const commit=git(repo,'rev-parse','HEAD');
 // Explicit source and destination; non-fast-forward race is rejected.
 git(repo,'push','origin','HEAD:refs/heads/'+branch);
 const line=git(repo,'ls-remote','--heads','origin','refs/heads/'+branch);
 if(!line.startsWith(commit+'\t'))throw Error('Push не подтверждён: локальный коммит '+commit);
 return {...summary,commit,pushed:true};
}
