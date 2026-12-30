import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {loadPlan,sha} from './duty-catalog.mjs';
import {REMOTE,BRANCH,TARGET} from './publish-duty.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
function git(cwd,args,{silent=false,allowFail=false}={}){
 const r=spawnSync('git',args,{cwd,encoding:'utf8',stdio:['inherit','pipe',silent?'pipe':'inherit']});
 if(r.status!==0&&!allowFail)throw Error('Git команда не выполнена: '+args[0]+'. Проверьте авторизацию/ветку.');
 return r.status===0?r.stdout.trim():null;
}
const planAt=dir=>loadPlan(path.join(dir,'voicebank','voice-bank.json'),path.join(dir,'voicebank','event-pools.json'));
function config(repo,name,value){if(!git(repo,['config','--get',name],{silent:true,allowFail:true}))git(repo,['config','--local',name,value]);}
export function preflight({sourceDir=here,repo=path.join(here,'rubox-duty-publish'),remote=REMOTE,branch=BRANCH,authorName='Shlyuz Duty Renderer',authorEmail='shlyuz-duty@localhost'}={}){
 const plan=planAt(sourceDir);
 if(!fs.existsSync(repo)){
  console.log('Клонирую отдельную рабочую копию в rubox-duty-publish…');
  git(path.dirname(repo),['clone','--depth','1','--single-branch','--branch',branch,remote,repo]);
 }
 if(fs.lstatSync(repo).isSymbolicLink()||!fs.statSync(repo).isDirectory())throw Error('Рабочая копия — ссылка или не папка');
 if(git(repo,['rev-parse','--show-toplevel']).replace(/\\/g,'/').toLowerCase()!==path.resolve(repo).replace(/\\/g,'/').toLowerCase())throw Error('Это не отдельная рабочая копия');
 if(git(repo,['remote','get-url','origin'])!==remote||git(repo,['branch','--show-current'])!==branch)throw Error('Не та рабочая копия / ветка; ничего не меняю');
 if(git(repo,['status','--porcelain','--untracked-files=all']))throw Error('В рабочей копии есть изменения; не перезаписываю их');
 git(repo,['fetch','origin',branch]);
 let head=git(repo,['rev-parse','HEAD']);const remoteHead=git(repo,['rev-parse','FETCH_HEAD']);
 if(head!==remoteHead){
   const behind=git(repo,['merge-base','--is-ancestor',head,remoteHead],{allowFail:true,silent:true})!==null;
   if(behind){git(repo,['merge','--ff-only','FETCH_HEAD']);head=git(repo,['rev-parse','HEAD']);}
 }
 if(head!==remoteHead){
   const parent=git(repo,['rev-parse','HEAD^'],{allowFail:true,silent:true});
   const subject=git(repo,['log','-1','--format=%s']);
   const paths=git(repo,['diff','--name-only',remoteHead,head]).split('\n').filter(Boolean);
   if(parent!==remoteHead||subject!=='Install complete Shlyuz Duty voice bank '+plan.fingerprint.slice(0,12)||!paths.length||paths.some(p=>!p.startsWith(TARGET+'/')))throw Error('Ветка разошлась; не запускаю долгую генерацию');
 }
 const branchPlan=planAt(path.join(repo,'tools','duty'));
 if(branchPlan.fingerprint!==plan.fingerprint)throw Error('Сценарий в Git обновился. Нужен свежий комплект; старые фразы не записываю');
 const localAccent=path.join(sourceDir,'stress-overrides.json'),branchAccent=path.join(repo,'tools','duty','stress-overrides.json');
 if(fs.existsSync(localAccent)&&(!fs.existsSync(branchAccent)||sha(fs.readFileSync(localAccent))!==sha(fs.readFileSync(branchAccent))))throw Error('Ударения в Git обновились. Нужен свежий комплект.');
 config(repo,'user.name',authorName);config(repo,'user.email',authorEmail);
 git(repo,['push','--dry-run','origin','HEAD:refs/heads/'+branch]);
 return {sourceFingerprint:plan.fingerprint,localHead:head,remoteHead,repo};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 try{
   const r=preflight({authorName:process.env.DUTY_AUTHOR_NAME||'Shlyuz Duty Renderer',authorEmail:process.env.DUTY_AUTHOR_EMAIL||'shlyuz-duty@localhost'});
   console.log('Git preflight OK: '+r.sourceFingerprint.slice(0,16)+'; тестовый push без изменений.');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
