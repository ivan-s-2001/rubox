// A protocol fixture ONLY. Produces a short non-speech PCM waveform to verify transport.
// This is not a voice model and must never be shipped as one.
import readline from 'node:readline';
const mode=process.argv[2]||'ok';
const say=x=>console.log(JSON.stringify(x));
if(mode==='startup-timeout')setInterval(()=>{},1000);
else say({type:'ready',protocol:1});
const line=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
for await(const s of line){
  const r=JSON.parse(s); if(mode==='timeout')continue;
  if(mode==='crash')process.exit(1);
  if(mode==='bad') {say({type:'speech',id:r.id,ok:true,wav:'AAAA'});continue;}
  if(mode==='spoof') {say({type:'speech',id:'not-request-id',ok:false});continue;}
  if(r.text.startsWith('slow')) await new Promise(resolve=>setTimeout(resolve,150));
  const rate=16000,n=mode==='long'?32000:1600, b=Buffer.alloc(44+2*n);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVE',8);b.write('fmt ',12);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(2*n,40);
  for(let i=0;i<n;i++) b.writeInt16LE((i%31-15)*100,44+2*i);
  say({type:'speech',id:r.id,ok:true,wav:b.toString('base64')});
}
