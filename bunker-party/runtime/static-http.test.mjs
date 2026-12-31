import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import http from 'node:http';
import {startServer} from '../runtime.mjs';
import {AUDIO_MANIFEST} from '../public/audio-manifest.js';
const root=fileURLToPath(new URL('../public/',import.meta.url));
test('same static path whitelist, error pages, cache headers, QR and local TV-only audio through actual LAN server',async t=>{
 const server=await startServer({port:0,root,ip:'127.0.0.1',voiceConfig:null,narratorSelector:null});t.after(()=>server.close());
 const request=(path,{method='GET',screen='mobile',accept='*/*',host='127.0.0.1:'+server.port}={})=>new Promise((resolve,reject)=>{
  const req=http.request({hostname:'127.0.0.1',port:server.port,path,method,headers:{Host:host,'X-Screen':screen,Accept:accept}},res=>{const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}));});
  req.on('error',reject);req.end();
 });
 const home=await request('/');assert.equal(home.status,200);assert.equal(home.headers['content-type'],'text/html');assert.equal(home.headers['x-frame-options'],'DENY');assert.match(home.headers['content-security-policy'],/frame-ancestors 'none'/);
 const tv=await request('/tv');assert.equal(tv.status,200);assert.deepEqual(tv.body,home.body);
 const missing=await request('/does-not-exist',{accept:'text/html'});assert.equal(missing.status,404);assert.equal(missing.headers['content-type'],'text/html; charset=utf-8');assert.equal(missing.headers['cache-control'],'no-store');assert.equal(missing.headers['x-content-type-options'],'nosniff');assert.match(missing.body.toString(),/Ссылка не найдена/);
 for(const path of ['/does-not-exist.js','/../content/studio/compiled.json','/%2e%2e/content/studio/active.json','/a/../../classic.json','/new/index.html','/approved-unknown.woff']){
  const res=await request(path);assert.equal(res.status,404,path);assert.equal(res.headers['content-type'],'text/plain; charset=utf-8');assert.equal(res.body.toString(),'Ресурс не найден');
 }
 const post=await request('/does-not-exist',{method:'POST',accept:'text/html'});assert.equal(post.status,404);assert.equal(post.headers['content-type'],'text/plain; charset=utf-8');
 const fav=await request('/favicon.ico');assert.equal(fav.status,204);assert.equal(fav.body.length,0);
 const qr=await request('/qr0');assert.equal(qr.status,200);assert.equal(qr.headers['content-type'],'image/svg+xml');assert.equal(qr.headers['cache-control'],'no-store');assert.match(qr.body.toString(),/<svg/);
 const missingQR=await request('/qr999');assert.equal(missingQR.status,404);assert.equal(missingQR.body.length,0);
 const font=await request('/approved-head.woff');assert.equal(font.status,200);assert.equal(font.headers['content-type'],'font/woff');assert.equal(font.headers['cache-control'],'private, max-age=3600');
 const audioFile='/audio/music-'+Object.values(AUDIO_MANIFEST.scenarioMusic)[0]+'.ogg';
 const audio=await request(audioFile,{screen:'tv'});assert.equal(audio.status,200);assert.equal(audio.headers['content-type'],'audio/ogg');assert.equal(audio.headers['cache-control'],'private, max-age=3600');assert.equal(audio.headers['x-content-type-options'],'nosniff');assert.equal(Number(audio.headers['content-length']),audio.body.length);
 const forbidden=await request(audioFile);assert.equal(forbidden.status,404);assert.equal(forbidden.body.length,0);
 const postAudio=await request(audioFile,{screen:'tv',method:'POST'});assert.equal(postAudio.status,404);
 const manifest=await request('/audio-manifest.js');assert.equal(manifest.status,200);assert.equal(manifest.headers['cache-control'],'no-store');assert.match(manifest.body.toString(),/^export const AUDIO_MANIFEST=Object.freeze\(/);
 const foreign=await request('/qr0',{host:'evil.invalid'});assert.equal(foreign.status,403);
});
