import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {preflight} from './oneclick-preflight.mjs';
import {sha} from './duty-catalog.mjs';
const go=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const segment=s=>({text:s,renderText:s,id:sha(s),audioId:sha(s),pauseMs:220});
function source(dir,t='Тест.'){
 fs.mkdirSync(join(dir,'voicebank'),{recursive:true});
 fs.writeFileSync(join(dir,'voicebank','voice-bank.json'),JSON.stringify({segments:[segment(t)]}));
 fs.writeFileSync(join(dir,'voicebank','event-pools.json'),JSON.stringify({version:1,pools:{'bunker.discussion.open':{family:[segment('Всем слово.')],adult:[]}}}));
}
test('preflight shallow clone, dry push no changes, safe fast forward, dirty and stale rejection',()=>{
 const root=fs.mkdtempSync(join(tmpdir(),'duty-preflight-')),remote=join(root,'remote.git'),seed=join(root,'seed'),clone=join(root,'clone'),local=join(root,'source'),branch='shlyuz-duty-bank-check',remoteUrl=pathToFileURL(remote).href;
 try{
  source(local);go(root,'init','--bare',remote);go(root,'init','-b',branch,seed);
  go(seed,'config','user.name','Local QA');go(seed,'config','user.email','qa@localhost');source(join(seed,'tools','duty'));
  go(seed,'add','.');go(seed,'commit','-m','Initial');go(seed,'push',remote,'HEAD:refs/heads/'+branch);
  const a=preflight({sourceDir:local,repo:clone,remote:remoteUrl,branch});
  assert.equal(go(clone,'rev-parse','--is-shallow-repository'),'true');
  assert.equal(go(seed,'rev-parse','HEAD'),a.remoteHead);
  assert.equal(go(clone,'status','--porcelain'),'');
  assert.equal(go(clone,'rev-parse','HEAD'),a.remoteHead);
  fs.writeFileSync(join(seed,'README.md'),'new');go(seed,'add','README.md');go(seed,'commit','-m','Update');go(seed,'push',remote,'HEAD:refs/heads/'+branch);
  const b=preflight({sourceDir:local,repo:clone,remote:remoteUrl,branch});
  assert.equal(b.localHead,go(seed,'rev-parse','HEAD'));
  fs.writeFileSync(join(clone,'DIRTY'),'do not delete');
  assert.throws(()=>preflight({sourceDir:local,repo:clone,remote:remoteUrl,branch}),/изменения/);
  assert.equal(fs.readFileSync(join(clone,'DIRTY'),'utf8'),'do not delete');fs.unlinkSync(join(clone,'DIRTY'));
  source(join(seed,'tools','duty'),'Новый текст.');go(seed,'add','.');go(seed,'commit','-m','Change source');go(seed,'push',remote,'HEAD:refs/heads/'+branch);
  assert.throws(()=>preflight({sourceDir:local,repo:clone,remote:remoteUrl,branch}),/Сценарий в Git обновился/);
  assert.equal(go(seed,'rev-parse','HEAD'),go(root,'--git-dir',remote,'rev-parse','refs/heads/'+branch));
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
