import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Rooms} from '../server/rooms';
test('independent tokens, role-filtering, readiness, replay, reconnect, close',()=>{
 const rooms=new Rooms(c=>['http://192.168.1.1:8787/?join='+c]);const h=rooms.create(),auth=rooms.auth(h.code,h.token)!;
 rooms.connect(auth.room,auth.actor,'host');const ps=Array.from({length:5},(_,i)=>rooms.join(h.code,'Игрок '+i));
 assert.equal(new Set([h,...ps].map(x=>x.token)).size,6);
 assert.equal(rooms.auth(h.code,'wrong'),undefined);assert.throws(()=>rooms.join(h.code,'  игрок 0 '));
 const as=ps.map((p,i)=>{const a=rooms.auth(p.code,p.token)!;rooms.connect(a.room,a.actor,'p'+i);return a});
 const snap=rooms.snapshot(auth.room,auth.actor);assert.equal(snap.role,'host');
 assert.ok(!JSON.stringify(snap).includes(h.token));
 for(const a of as){const p=rooms.snapshot(a.room,a.actor);assert.equal(p.role,'player');assert.ok(!('joinUrls'in p));assert.ok(!JSON.stringify(p).includes(a.actor.token));}
 const rev=snap.revision;
 assert.equal(rooms.command(auth.room,auth.actor,{id:'1234567890123456',revision:rev,type:'start'}).ok,false);
 for(const [i,a] of as.entries()){const cmd={id:'ready-command-'+i+'-000',revision:rev,type:'ready',ready:true};const a1=rooms.command(a.room,a.actor,cmd);assert.ok(a1.ok);assert.deepEqual(rooms.command(a.room,a.actor,cmd),a1);}
 const a=as[0];rooms.disconnect(a.room,a.actor,'p0');assert.equal(rooms.snapshot(a.room,a.actor).players[0].online,false);rooms.connect(a.room,a.actor,'new');assert.equal(rooms.snapshot(a.room,a.actor).players[0].ready,true);
 const start={id:'start-command-00001',revision:rooms.snapshot(auth.room,auth.actor).revision,type:'start'};
 assert.equal(rooms.command(a.room,a.actor,start).ok,false);const ack=rooms.command(auth.room,auth.actor,start);assert.ok(ack.ok);assert.deepEqual(rooms.command(auth.room,auth.actor,start),ack);assert.equal(rooms.snapshot(a.room,a.actor).phase,'session');
 assert.throws(()=>rooms.join(h.code,'Новый'));assert.ok(rooms.command(auth.room,auth.actor,{id:'close-command-00001',revision:ack.revision,type:'close'}).ok);assert.equal(rooms.auth(h.code,h.token),undefined);
});
test('stale same-actor readiness cannot reverse a later decision, other players may act concurrently',()=>{
 const rooms=new Rooms(()=>[]);const h=rooms.create();const a=rooms.join(h.code,'А'),b=rooms.join(h.code,'Б');const aa=rooms.auth(a.code,a.token)!,bb=rooms.auth(b.code,b.token)!;
 const revision=rooms.snapshot(aa.room,aa.actor).revision;
 const action=(id:string,revision:number,ready:boolean)=>({id,revision,type:'ready',ready});
 assert.ok(rooms.command(aa.room,aa.actor,action('ready-first-00001',revision,true)).ok);
 assert.ok(rooms.command(bb.room,bb.actor,action('ready-other-00001',revision,true)).ok);
 assert.ok(rooms.command(aa.room,aa.actor,action('ready-later-00001',rooms.snapshot(aa.room,aa.actor).revision,false)).ok);
 assert.equal(rooms.command(aa.room,aa.actor,action('ready-stale-00001',revision,true)).ok,false);
 assert.equal(rooms.command(aa.room,aa.actor,action('ready-negative-01',-1,true)).ok,false);
 assert.equal(rooms.snapshot(aa.room,aa.actor).players[0].ready,false);
 assert.equal(rooms.snapshot(bb.room,bb.actor).players[1].ready,true);
});
