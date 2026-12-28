/** Release gate: every canonical default cue has its own matching, intact Ogg. */
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),assert=require("node:assert/strict");
const dir=path.resolve(__dirname,"../public/classic");
const dataURL=p=>"data:text/javascript;base64,"+Buffer.from(fs.readFileSync(path.join(dir,p))).toString("base64");
(async()=>{
 const D=await import(dataURL("data.js")),source=fs.readFileSync(path.join(dir,"narration-cues.js"),"utf8").replace('"./direction.js"',JSON.stringify(dataURL("direction.js"))),N=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
 const expected=[...N.staticClips(),...N.packClips(D.defaults)],manifest=JSON.parse(fs.readFileSync(path.join(dir,"voice/manifest.json"),"utf8"));
 assert.equal(manifest.version,1);const entries=Array.isArray(manifest.clips)?new Map(manifest.clips.map(c=>[c.id||N.voiceId(c.host,c.cue),c])):new Map(Object.entries(manifest.clips));let seconds=0;
 for(const c of expected){let v=entries.get(c.id);assert(v,"Missing "+c.id);assert.equal(v.text,c.text,c.id);assert(/^[a-z0-9][a-z0-9_.-]{0,120}\.ogg$/i.test(v.file),c.id+" filename");const b=fs.readFileSync(path.join(dir,"voice",v.file));assert(b.length>400,c.id);assert.equal(b.subarray(0,4).toString(),"OggS",c.id);assert.equal(crypto.createHash("sha256").update(b).digest("hex"),v.sha256,c.id);assert(Number.isFinite(v.seconds)&&v.seconds>0&&v.seconds<=120,c.id+" duration");seconds+=v.seconds}
 console.log("Classic voice assets PASS:",expected.length,"exact cues;",seconds.toFixed(1),"seconds; all SHA256 hashes match.");
})().catch(err=>{console.error(err);process.exit(1)});
