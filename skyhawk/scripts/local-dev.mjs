import {spawn} from 'node:child_process';
import {build} from 'esbuild';
await build({entryPoints:['server/index.ts'],bundle:true,platform:'node',format:'esm',packages:'external',outfile:'dist/server.mjs'});
const server=spawn(process.execPath,['dist/server.mjs'],{stdio:'inherit'});
const client=spawn(process.execPath,['node_modules/vite/bin/vite.js','--config','vite.local.config.ts'],{stdio:'inherit'});
function stop(){server.kill();client.kill();}process.on('SIGINT',stop);process.on('SIGTERM',stop);process.on('exit',stop);
