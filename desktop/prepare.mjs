import { rm, mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { build } from 'esbuild';
import {copyApprovedWeb} from './approved-web.mjs';
import {inspectVerifiedDutyBank} from '../bunker-party/duty-bank-loader.mjs';
import {verifyReusedDutyBank} from '../bunker-party/duty-bank-reuse.mjs';

// Package the same LAN application launched by npm start, not the archived
// Socket.IO/Vite application that used to occupy this desktop wrapper.
const desktop = dirname(fileURLToPath(import.meta.url)), root = dirname(desktop);
await rm(join(desktop, 'web'), { recursive: true, force: true });
// Only the current CSS game, fonts and effects are included.
await copyApprovedWeb(join(root, 'bunker-party', 'public'),join(desktop, 'web'));
const bankDir=join(desktop,'voicebank');
await rm(bankDir,{recursive:true,force:true});await mkdir(bankDir,{recursive:true});
if(process.env.SHLYUZ_DUTY_BANK_DIR){
 const input=process.env.SHLYUZ_DUTY_BANK_DIR,checked=inspectVerifiedDutyBank(input);
 if(process.env.GITHUB_SHA&&checked.profile.sourceCommit!==process.env.GITHUB_SHA){
  await verifyReusedDutyBank({dir:input,sourceRoot:join(root,'bunker-party'),checked,expectedSource:process.env.SHLYUZ_DUTY_BANK_SOURCE_COMMIT});
 }
 for(const name of checked.files)await copyFile(join(input,name),join(bankDir,name));
 console.log('Verified new Duty bank:',checked.profile.count,'clips');
}
await rm(join(desktop,'studio'),{recursive:true,force:true});
await mkdir(join(desktop,'studio'),{recursive:true});
for(const name of ['editor.html','editor.css','editor.js','editor-data.js'])await copyFile(join(root,'bunker-party','content','studio',name),join(desktop,'studio',name));
await build({
  entryPoints: [join(root, 'bunker-party', 'runtime.mjs')],
  outfile: join(desktop, 'server.cjs'), bundle: true, platform: 'node',
  format: 'cjs', target: 'node24', logLevel: 'info',
});
