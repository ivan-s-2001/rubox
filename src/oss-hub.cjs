const {spawn}=require('node:child_process'),path=require('node:path'),fs=require('node:fs');
async function startOssHub({packaged=false,resources=process.resourcesPath,userData=path.join(process.cwd(),'data'),port=8787}={}){
 const root=path.resolve(__dirname,'..'),exe=packaged?path.join(resources,'party-hub','party-hub.exe'):(process.platform==='win32'?'python':'python3'),script=path.join(root,'oss-party','server.py');
 fs.mkdirSync(userData,{recursive:true});
 const args=[...(packaged?[]:[script]),'--host','0.0.0.0','--port',String(port),'--no-packs','--no-build','--max-players','10','--state',path.join(userData,'oss-party-state.json')];
 const occupied=await new Promise(resolve=>{const s=require('node:net').connect({host:'127.0.0.1',port});s.once('connect',()=>{s.destroy();resolve(true)});s.once('error',()=>resolve(false));s.setTimeout(800,()=>{s.destroy();resolve(false)})});
 if(occupied)throw Error('Порт '+port+' уже занят. Закройте другой игровой хаб и запустите RuBox заново.');
 const child=spawn(exe,args,{windowsHide:true,stdio:'ignore'});let failed;child.once('error',e=>failed=e);
 const deadline=Date.now()+25000;
 try {while(Date.now()<deadline){if(failed)throw failed;if(child.exitCode!==null)throw Error('Локальный игровой хаб завершился. Проверьте порт '+port);try{const r=await fetch('http://127.0.0.1:'+port+'/health',{signal:AbortSignal.timeout(800)}),v=await r.json();if(v.name==='party-hub'&&v.ok)return {child,port,close(){if(child.exitCode===null)child.kill()}}}catch{}await new Promise(r=>setTimeout(r,200))}throw Error('Игровой хаб не запустился за 25 секунд')}catch(e){if(child.exitCode===null)child.kill();throw e}
}
module.exports={startOssHub};
