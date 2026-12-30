import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { build } from 'esbuild';
import {copyApprovedWeb} from './approved-web.mjs';

// Package the same LAN application launched by npm start, not the archived
// Socket.IO/Vite application that used to occupy this desktop wrapper.
const desktop = dirname(fileURLToPath(import.meta.url)), root = dirname(desktop);
await rm(join(desktop, 'web'), { recursive: true, force: true });
// Only the current CSS game, fonts and effects are included.
await copyApprovedWeb(join(root, 'bunker-party', 'public'),join(desktop, 'web'));
await rm(join(desktop,'voicebank'),{recursive:true,force:true});
await build({
  entryPoints: [join(root, 'bunker-party', 'runtime.mjs')],
  outfile: join(desktop, 'server.cjs'), bundle: true, platform: 'node',
  format: 'cjs', target: 'node24', logLevel: 'info',
});
