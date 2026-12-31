const {app,BrowserWindow,dialog,session,Menu,nativeImage}=require('electron');
const path=require('node:path');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {pathToFileURL}=require('node:url');
const {startWithAvailablePort}=require('./launch-port.cjs');
let server,window,editorWindow,closing=false,contentApi,activePath;
const appIcon=()=>{const png=path.join(process.resourcesPath,'icon.png');return nativeImage.createFromPath(fs.existsSync(png)?png:path.join(process.resourcesPath,'icon.ico'));};
const legacyUserData=app.getPath('userData');
app.setName('Шлюз');
app.setPath('userData',legacyUserData);
const activeFile=()=>activePath;
function readActivePack(){
 try{
  const stat=fs.lstatSync(activeFile());
  if(!stat.isFile()||stat.isSymbolicLink()||stat.size>16*1024*1024)throw Error('Некорректный файл каталога');
  return contentApi.validateActiveStudioRecord(JSON.parse(fs.readFileSync(activeFile(),'utf8')));
 }catch(error){if(error.code==='ENOENT')return null;throw error;}
}
function safeWrite(target,text){
 const tmp=path.join(path.dirname(target),'.shlyuz-'+randomUUID()+'.tmp');
 fs.mkdirSync(path.dirname(target),{recursive:true});
 try{fs.writeFileSync(tmp,text,{flag:'wx',mode:0o600});fs.renameSync(tmp,target);}
 finally{if(fs.existsSync(tmp))fs.rmSync(tmp);}
}
async function restartConfirm(message){
 const r=await dialog.showMessageBox(window,{type:'warning',title:'Применить каталог',message,detail:'Игра перезапустится. Текущая комната и незавершённая партия будут закрыты.',buttons:['Отмена','Применить и перезапустить'],defaultId:0,cancelId:0});
 return r.response===1;
}
function restart(){app.relaunch();app.quit();}
async function openStudio(){
 if(editorWindow&&!editorWindow.isDestroyed()){editorWindow.focus();return;}
 editorWindow=new BrowserWindow({title:'Шлюз · мастерская контента',icon:appIcon(),width:1360,height:880,minWidth:650,minHeight:520,autoHideMenuBar:true,backgroundColor:'#18202c',webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,webviewTag:false}});
 const file=path.join(__dirname,'studio','editor.html'),allowed=pathToFileURL(file).href;
 editorWindow.on('page-title-updated',e=>{e.preventDefault();editorWindow.setTitle('Шлюз · мастерская контента');});
 editorWindow.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 editorWindow.webContents.on('will-navigate',(e,url)=>{if(url!==allowed)e.preventDefault()});
 editorWindow.on('closed',()=>{editorWindow=null;});
 await editorWindow.loadFile(file);
 const active=readActivePack();
 if(active?.pack&&editorWindow&&!editorWindow.isDestroyed()){
   // Strict JSON is loaded as data, and the renderer retains its own validation
   // and unsaved-edit confirmation. No arbitrary HTML or JS is executed.
   await editorWindow.webContents.executeJavaScript('window.ShlyuzStudio?.loadFromDesktop('+JSON.stringify(active.pack)+')');
 }
}
async function importStudio(){
 const picked=await dialog.showOpenDialog(window,{title:'Импорт каталога Шлюза',properties:['openFile'],filters:[{name:'Каталог JSON',extensions:['json']}]});
 if(picked.canceled||!picked.filePaths[0])return;
 const file=picked.filePaths[0],stat=fs.statSync(file);
 if(!stat.isFile()||stat.size>16*1024*1024)throw Error('Выберите каталог JSON размером до 16 МБ.');
 const value=JSON.parse(fs.readFileSync(file,'utf8'));
 if(value.format!=='shlyuz-studio-pack')throw Error('Нужен JSON, экспортированный мастерской контента.');
 // Validate before asking the user to close the current game. Approval is
 // recorded only after the owner confirms the reviewed family composition.
 const candidate=contentApi.createActiveStudioRecord(value,{approveFamily:true});
 if(!await restartConfirm('Каталог прошёл проверку. Вы подтверждаете, что ознакомились с содержимым, включая семейный режим?'))return;
 safeWrite(activeFile(),JSON.stringify(candidate,null,2)+'\n');
 restart();
}
async function exportStudio(){
 const active=readActivePack();
 if(!active?.pack){await dialog.showMessageBox(window,{type:'info',message:'Сейчас используется базовый каталог. Откройте мастерскую и нажмите «Экспорт».'});return;}
 const picked=await dialog.showSaveDialog(window,{title:'Экспорт активного каталога',defaultPath:'shlyuz-studio-pack.json',filters:[{name:'JSON',extensions:['json']}]});
 if(picked.canceled||!picked.filePath)return;
 safeWrite(picked.filePath,JSON.stringify(active.pack,null,2)+'\n');
}
async function resetStudio(){
 const active=readActivePack();
 if(!active?.pack){await dialog.showMessageBox(window,{type:'info',message:'Базовый каталог уже активен.'});return;}
 if(!await restartConfirm('Вернуть базовый каталог игры? Сделайте экспорт своих изменений, если хотите их сохранить.'))return;
 if(fs.existsSync(activeFile()))fs.rmSync(activeFile());
 restart();
}
async function showNetworkHelp(){
 const urls=(server?.urls||[]).filter(url=>!url.startsWith('http://127.'));
 await dialog.showMessageBox(window,{type:'info',title:'Подключение телефонов',message:'Откройте QR или один из адресов в браузере телефона',detail:
   (urls.length?urls.join('\n'):'IP-адрес локальной сети не найден. Подключите ПК к Wi-Fi или Ethernet.')+'\n\nТелефон и компьютер должны быть в одной обычной сети, не гостевой. Адрес должен начинаться с http://. Если не открывается, в параметрах Windows разрешите «Шлюз» через брандмауэр только для частной сети. Не отключайте брандмауэр. Если включён VPN, временно отсоедините его.',buttons:['Понятно'],defaultId:0});
}
function setMotion(mode){return ()=>{if(window&&!window.isDestroyed())void window.webContents.executeJavaScript('window.ShlyuzMotion?.select('+JSON.stringify(mode)+')').catch(()=>{});};}
function menuAction(action){return ()=>Promise.resolve().then(action).catch(e=>dialog.showErrorBox('Мастерская контента',String(e?.message||e)));}
const lock=app.requestSingleInstanceLock();
if(!lock){app.quit()}else{
 app.on('second-instance',()=>{if(window&&!window.isDestroyed()){if(window.isMinimized())window.restore();window.focus()}});
 app.whenReady().then(async()=>{
  try{
   app.setAppUserModelId('ru.rubox.bunker.lan');
   contentApi=require('./server.cjs');
   activePath=path.join(app.getPath('userData'),'catalog-active.json');
   let voiceBank=null;
   const dutyDir=path.join(process.resourcesPath,'voicebank');
   if(fs.existsSync(path.join(dutyDir,'runtime-profile.json'))){try{voiceBank=contentApi.loadVerifiedDutyBank(dutyDir);}catch(e){dialog.showErrorBox('Дежурный: голосовой банк','Голосовой банк не прошёл проверку. Игра запустится с текстовыми репликами.');}}
   server=await startWithAvailablePort(contentApi.startServer,{voiceBank,root:path.join(__dirname,'web'),studioCatalogPath:activePath});
   const origin='http://127.0.0.1:'+server.port;
   session.defaultSession.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
   session.defaultSession.setPermissionCheckHandler(()=>false);
   Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Игра',submenu:[{label:'Подключение телефонов',click:menuAction(showNetworkHelp)},{type:'separator'},{label:'Мастерская контента',click:menuAction(openStudio)},{label:'Импортировать и применить каталог…',click:menuAction(importStudio)},{label:'Экспорт активного каталога…',click:menuAction(exportStudio)},{type:'separator'},{label:'Вернуть базовый каталог…',click:menuAction(resetStudio)},{type:'separator'},{label:'Выход',role:'quit'}]},{label:'Вид',submenu:[{label:'Полноэкранный режим',accelerator:'F11',role:'togglefullscreen'},{type:'separator'},{label:'Анимации ТВ',submenu:[{label:'Автоматически',click:setMotion('auto')},{label:'Облегчённые',click:setMotion('light')},{label:'Полные',click:setMotion('full')}]}]}]));
   window=new BrowserWindow({title:'Шлюз · локальная игра',icon:appIcon(),width:1440,height:900,minWidth:800,minHeight:600,autoHideMenuBar:true,backgroundColor:'#071b25',show:false,webPreferences:{autoplayPolicy:"no-user-gesture-required",contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,webviewTag:false}});
   const allowed=url=>{try{return new URL(url).origin===origin}catch{return false}};
   window.on('page-title-updated',e=>{e.preventDefault();window.setTitle('Шлюз');});
   window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
   for(const event of ['will-navigate','will-redirect'])window.webContents.on(event,(e,url)=>{if(!allowed(url))e.preventDefault()});
   window.webContents.on('before-input-event',(e,input)=>{if(input.type==='keyDown'&&input.key==='F11'){e.preventDefault();window.setFullScreen(!window.isFullScreen())}else if(input.type==='keyDown'&&input.key==='Escape'&&window.isFullScreen()){e.preventDefault();window.setFullScreen(false)}});
   window.once('ready-to-show',()=>{window.maximize();window.show()});
   const gpu=app.getGPUFeatureStatus();
   const software=/disabled|software|unavailable/.test(gpu.gpu_compositing||'');
   await window.loadURL(origin+'/tv'+(software?'?motionGpu=software':''));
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
