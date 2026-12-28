import {startServer} from './runtime';
startServer().then(server=>{console.log(`RuBox: http://127.0.0.1:${server.port}`);const close=()=>void server.close().then(()=>process.exit(0));process.on('SIGINT',close);process.on('SIGTERM',close)}).catch(e=>{console.error('Не удалось запустить RuBox:',e);process.exitCode=1});
