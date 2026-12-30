import {bake} from './bake.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {loadPlan} from './duty-catalog.mjs';
import {verifyDuty} from './verify-duty.mjs';
import {publishDuty} from './publish-duty.mjs';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const out=path.resolve('data-1.7b-director-v2'),samplesDir='samples-1.7b-director-v3',mode=process.argv[2];
const spec=()=>loadPlan('voicebank/voice-bank.json','voicebank/event-pools.json');
async function run(){
 const plan=spec(),bank=path.join(out,'bank-'+plan.fingerprint.slice(0,16));
 const repo=path.resolve('rubox-duty-publish');
 if(mode==='push'){console.log(await publishDuty(plan,bank,repo));return}
 if(mode==='verify'){console.log(await verifyDuty(plan,bank));return}
 if(mode==='play'){
   console.log(await verifyDuty(plan,bank));
   const exe=process.argv[3]?.trim();
   const env={...process.env,SHLYUZ_VOICE_BANK:bank,SHLYUZ_DUTY_ONLY:'1'};
   if(exe){
     if(!path.isAbsolute(exe)||!fs.existsSync(exe)||!fs.statSync(exe).isFile()||!exe.toLowerCase().endsWith('.exe'))throw Error('Нужен существующий полный путь к игре .exe');
     console.warn('Для выбора новых вариантов EXE должен быть собран из актуальной ветки. Старый EXE не поддерживает новый каталог событий.');
     const child=spawn(exe,[],{cwd:path.dirname(exe),env,detached:true,stdio:'ignore'});
     await new Promise((ok,fail)=>child.once('spawn',ok).once('error',fail));child.unref();
     console.log('Игра запущена с банком '+bank);return;
   }
   const entry=path.join(repo,'bunker-party','server.mjs');
   if(!fs.existsSync(entry)||!fs.existsSync(path.join(repo,'bunker-party','duty-pools.mjs')))throw Error('Сначала завершите 2-FULL.cmd или 4-PUSH.cmd: нужна актуальная копия игры.');
   console.log('Запускаю актуальную игру из ветки с новым банком. Для остановки нажмите Ctrl+C.');
   const child=spawn(process.execPath,[entry],{cwd:repo,env,stdio:'inherit'});
   await new Promise((ok,fail)=>{child.once('error',fail);child.once('exit',code=>code===0?ok():fail(Error('Сервер завершился с кодом '+code)));});
   return;
 }
 if(mode==='full'&&fs.existsSync(bank)){console.log(await publishDuty(plan,bank,repo));return}
 if(mode==='full'&&(!fs.existsSync(path.join(samplesDir,'06.wav'))||!fs.existsSync(path.join(samplesDir,'fingerprint.txt'))||fs.readFileSync(path.join(samplesDir,'fingerprint.txt'),'utf8')!==plan.fingerprint))throw Error('Сначала выполните 1-TEST.cmd и прослушайте пробы.');
 if(!['test','full'].includes(mode))throw Error('Неизвестный режим');
 const opts={out,create:true,model:"qwen-tts-1.7B",port:Number(process.env.VOICEBOX_PORT||17493)};
 const probes=[];const add=x=>{if(x&&!probes.some(p=>p.audioId===x.audioId))probes.push(x)};
 for(const x of plan.segments.slice(0,3))add(x);
 for(const modes of Object.values(plan.pools)){for(const family of ['family','adult'])add(modes[family][0]);if(probes.length>=6)break;}
 for(const x of plan.segments){if(probes.length>=6)break;add(x);}
 const six=probes.slice(0,6);
 if(mode==='test'){opts.limit=6;opts.sampleAudioIds=six.map(x=>x.audioId);}
 const r=await bake(opts);
 if(r.ready){console.log(await publishDuty(plan,bank,repo));console.log('Готово. Банк и push проверены. Закройте игру и запустите 3-PLAY.cmd.');return}
 const lines=six.map(s=>[s.audioId,s.renderText]);
 fs.mkdirSync(samplesDir,{recursive:true});
 lines.forEach(([id],i)=>fs.copyFileSync(path.join(r.cache,id+'.wav'),path.join(samplesDir,'0'+(i+1)+'.wav')));
 fs.copyFileSync('voicebank/dispatcher/sealed.wav',path.join(samplesDir,'00-original.wav'));
 fs.writeFileSync(path.join(samplesDir,'fingerprint.txt'),plan.fingerprint);
 fs.writeFileSync(path.join(samplesDir,'text.txt'),lines.map(([,t],i)=>(i+1)+'. '+t).join('\r\n'));
 console.log('Сравните 00-original с 01–06 в '+samplesDir+'. Если результат устраивает, запустите 2-FULL.cmd.');
 if(process.platform==='win32')spawn('explorer.exe',[path.resolve(samplesDir)],{stdio:'ignore',detached:true}).unref()
}
run().catch(e=>{console.error(e.message,e.cause?.message||'');console.error('Проверьте Voicebox, модель, свободное место или Git. Сохранённые WAV и готовый банк останутся в '+out+'.');process.exitCode=1});
