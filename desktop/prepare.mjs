import { cp, rm, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { build } from 'esbuild';

// Package the same LAN application launched by npm start, not the archived
// Socket.IO/Vite application that used to occupy this desktop wrapper.
const desktop = dirname(fileURLToPath(import.meta.url)), root = dirname(desktop);
await rm(join(desktop, 'web'), { recursive: true, force: true });
await cp(join(root, 'bunker-party', 'public'), join(desktop, 'web'), { recursive: true });
await rm(join(desktop,'voicebank'),{recursive:true,force:true});
const bankRoot=join(root,'bunker-party','voicebank');
let hasBank=false;for(const relative of ['voice-bank.json','duty/voice-bank.json']){try{await access(join(bankRoot,relative));hasBank=true;}catch(e){if(e.code!=='ENOENT')throw e;}}
if(hasBank)await cp(bankRoot,join(desktop,'voicebank'),{recursive:true});
await build({
  entryPoints: [join(root, 'bunker-party', 'runtime.mjs')],
  outfile: join(desktop, 'server.cjs'), bundle: true, platform: 'node',
  format: 'cjs', target: 'node24', logLevel: 'info',
});
