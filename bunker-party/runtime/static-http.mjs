import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import QR from "../qr/index.js";

// Called only after the runtime's single LAN/Host authorization and CSP
// headers. Does not read client paths other than the existing public allowlist.
// A mistyped LAN link is a navigation error, not an API failure. Never leak
// filesystem paths or serve user-provided HTML in this response.
const ROOM_NOT_FOUND_HTML=`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Шлюз · Ссылка не найдена</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:20px;background:radial-gradient(ellipse at 50% 15%,#2e5265,#12111c 68%);color:#f3eee1;font:16px/1.5 system-ui,sans-serif}main{width:min(100%,36rem);padding:24px;border:1px solid #ad956b;background:#152027e8;box-shadow:0 12px 40px #0008}small{color:#ffdc8c;font-weight:800;letter-spacing:.14em}h1{font-size:clamp(24px,6vw,36px);line-height:1.15;margin:12px 0}p{margin:0 0 20px}a{display:block;padding:12px;text-align:center;background:#ffbf36;color:#1b1810;font-weight:800;text-decoration:none;border:1px solid #ffd370;border-radius:3px}a:focus-visible{outline:2px solid #fff;outline-offset:3px}</style><main><small>ШЛЮЗ</small><h1>Ссылка не найдена</h1><p>Проверь ссылку или снова отсканируй QR-код на телевизоре.</p><a href="/">Открыть вход в игру</a></main></html>`;
function routeNotFound(req,res){
  const page=req.method==='GET' && /\btext\/html\b/i.test(req.headers.accept||'');
  res.writeHead(404,{'Content-Type':page?'text/html; charset=utf-8':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  return res.end(page?ROOM_NOT_FOUND_HTML:'Ресурс не найден');
}
function qr(url) {
  const q = new QR(4, 0);
  q.addData(url);
  q.make();
  return (
    '<svg viewBox="-4 -4 41 41" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect x="-4" y="-4" width="41" height="41" fill="white"/><path d="' +
    q.modules
      .map((row, y) =>
        row.map((v, x) => (v ? "M" + x + " " + y + "h1v1h-1z" : "")).join(""),
      )
      .join("") +
    '"/></svg>'
  );
}
function readPublicAsset(req,res,root,file){
  try{return readFileSync(resolve(root,file.slice(1)));}
  catch(error){
    if(error?.code==='ENOENT'||error?.code==='ENOTDIR')routeNotFound(req,res);
    else{
      res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
      res.end('Не удалось открыть ресурс');
    }
    return null;
  }
}
export function serveStaticHttp(req,res,{path,root,tv,urls,studio,audioManifest}){
  if(path==="/favicon.ico"){res.writeHead(204);return res.end();}
  if(/^\/audio\/(music|amb|sfx)-[a-z0-9-]+\.ogg$/.test(path)){
    if(req.method!=="GET"||!tv){res.writeHead(404);return res.end();}
    const bytes=readPublicAsset(req,res,root,path);if(bytes===null)return;
    if(bytes.length>4*1024*1024)throw Error("Неверный размер звукового ресурса");
    res.writeHead(200,{"Content-Type":"audio/ogg","Content-Length":bytes.length,"Cache-Control":"private, max-age=3600","X-Content-Type-Options":"nosniff"});
    return res.end(bytes);
  }
  if (/^\/qr\d+$/.test(path)) {
    const current=urls[+path.slice(3)];
    if(!current){res.writeHead(404);return res.end();}
    res.setHeader("Content-Type","image/svg+xml");
    res.setHeader("Cache-Control","no-store");
    return res.end(qr(current));
  }
  // Active catalog publishes only its validated audio mapping.
  if(studio&&path==="/audio-manifest.js"&&req.method==="GET"){
    res.writeHead(200,{"Content-Type":"text/javascript; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
    return res.end("export const AUDIO_MANIFEST=Object.freeze("+JSON.stringify(audioManifest)+");");
  }
  const file=["/","/tv"].includes(path)?"/index.html":path;
  if(!/^\/(?:a\/)?[\w-]+\.(css|js|html|png|webp)$/.test(file)&&!/^\/new\/(?:a\/)?[\w-]+\.(png|webp)$/.test(file)&&!/^\/approved-(?:head|bold|body|hand)\.woff$/.test(file))return routeNotFound(req,res);
  const bytes=readPublicAsset(req,res,root,file);if(bytes===null)return;
  if(/\.(webp|png|woff)$/.test(file))res.setHeader("Cache-Control","private, max-age=3600");
  const contentTypes={js:"text/javascript",html:"text/html",css:"text/css",png:"image/png",webp:"image/webp",woff:"font/woff"};
  res.setHeader("Content-Type",contentTypes[file.split(".").pop()]);
  return res.end(bytes);
}
