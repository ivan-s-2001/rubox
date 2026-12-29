const {app,BrowserWindow,dialog,session}=require('electron');
const path=require('node:path');
const {existsSync}=require('node:fs');
let server,window,closing=false;
const lock=app.requestSingleInstanceLock();
if(!lock){app.quit()}else{
 app.on('second-instance',()=>{if(window&&!window.isDestroyed()){if(window.isMinimized())window.restore();window.focus()}});
 app.whenReady().then(async()=>{
  try{
   app.setAppUserModelId('ru.rubox.bunker.lan');
   const {startServer}=require('./server.cjs');
   const packagedVoice=path.join(process.resourcesPath,'voice-runtime');
   const voiceRuntimeDir=process.env.RUBOX_VOICE_RUNTIME_DIR||(existsSync(path.join(packagedVoice,'runtime-version.json'))?packagedVoice:path.join(process.env.LOCALAPPDATA||app.getPath('userData'),'Shlyuz','voice-runtime'));
   server=await startServer({port:8787,root:path.join(__dirname,'web'),voiceRuntimeDir});
   const origin='http://127.0.0.1:'+server.port;
   session.defaultSession.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
   session.defaultSession.setPermissionCheckHandler(()=>false);
   window=new BrowserWindow({title:'Шлюз · локальная игра',width:1440,height:900,minWidth:800,minHeight:600,autoHideMenuBar:true,backgroundColor:'#071b25',show:false,webPreferences:{autoplayPolicy:"no-user-gesture-required",contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,webviewTag:false}});
   const allowed=url=>{try{return new URL(url).origin===origin}catch{return false}};
   window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
   for(const event of ['will-navigate','will-redirect'])window.webContents.on(event,(e,url)=>{if(!allowed(url))e.preventDefault()});
   window.webContents.on('before-input-event',(e,input)=>{if(input.type==='keyDown'&&input.key==='F11'){e.preventDefault();window.setFullScreen(!window.isFullScreen())}});
   window.once('ready-to-show',()=>{window.maximize();window.show()});
   await window.loadURL(origin+'/tv');
  }catch(e){dialog.showErrorBox('Шлюз не запустился',e?.code==='EADDRINUSE'?'Порт 8787 уже занят. Закройте другую копию игры или приложение, использующее этот порт.':String(e?.message||e));app.quit()}
 });
 app.on('window-all-closed',()=>app.quit());
 app.on('before-quit',e=>{
  if(closing||!server)return;
  closing=true;e.preventDefault();
  const watchdog=setTimeout(()=>app.quit(),2500);
  Promise.resolve(server.close()).catch(()=>{}).finally(()=>{clearTimeout(watchdog);app.quit()});
 });
}
