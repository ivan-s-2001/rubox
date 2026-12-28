const {app,BrowserWindow,dialog}=require("electron");const path=require("node:path");const {createServer}=require("./src/server.cjs");
const {startOssHub}=require("./src/oss-hub.cjs");
let server,win,hub;
if(!app.requestSingleInstanceLock())app.quit();
app.on("second-instance",()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
app.whenReady().then(async()=>{
 try{server=createServer({file:path.join(app.getPath("userData"),"session.json")});let a;try{a=await server.start()}catch(e){if(e.code!=="EADDRINUSE")throw e;server=createServer({file:path.join(app.getPath("userData"),"session.json"),port:0});a=await server.start()}
 hub=await startOssHub({packaged:app.isPackaged,userData:app.getPath("userData")});
 win=new BrowserWindow({title:"RuBox",width:1440,height:900,minWidth:800,minHeight:600,autoHideMenuBar:true,backgroundColor:"#18212b",webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
 win.webContents.setWindowOpenHandler(()=>({action:"deny"}));win.webContents.on("will-navigate",(ev,url)=>{if(!url.startsWith("http://127.0.0.1:"+a.port+"/"))ev.preventDefault()});
 await win.loadURL("http://127.0.0.1:"+a.port+"/oss-games/");win.maximize();
 win.webContents.on("before-input-event",(e,input)=>{if(input.type==="keyDown"&&input.key==="F11"){e.preventDefault();win.setFullScreen(!win.isFullScreen())}});
 }catch(e){dialog.showErrorBox("RuBox не запустился",e.message);app.quit()}
});
app.on("window-all-closed",()=>app.quit());app.on("before-quit",()=>{server?.server.close();hub?.close()});
