import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {chatRetentionMs} from '../app/rules.mjs';

// Run against `wrangler dev --test-scheduled` and its local D1 SQLite file.
const filename=process.env.WISH_D1_SQLITE;
test('Worker history paginates, filters expired messages, and Cron purges idle rooms',{skip:!filename},async()=>{
 const origin=process.env.WISH_TEST_ORIGIN||'http://127.0.0.1:8787';
 assert(['127.0.0.1','localhost','[::1]'].includes(new URL(origin).hostname),'Fixtures must only target a local Worker');
 const controller=new AbortController(),db=new DatabaseSync(filename);
 try{
  const post=async(path,data,cookie)=>{
   const response=await fetch(origin+path,{method:'POST',headers:{'content-type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(data)});
   return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
  };
  const created=await post('/api/rooms',{title:'Worker retention fixture'});
  assert.equal(created.status,201);
  const room=created.data.id,cookie=created.cookie,path='/api/rooms/'+room,tab=crypto.randomUUID();
  const command=data=>post(path+'/command',{...data,tab},cookie);
  const stream=await fetch(origin+path+'/events?tab='+tab,{headers:{cookie},signal:controller.signal});
  await stream.body.getReader().read();
  assert.equal((await command({type:'join',nickname:'기록 확인'})).status,200);
  const other=(await post('/api/rooms',{title:'Idle room retention fixture'},cookie)).data.id;
  const insert=db.prepare('INSERT INTO room_chat(room,player,event,nickname,message,created) VALUES(?,?,?,?,?,?)');
  const now=Date.now();
  insert.run(room,'fixture',crypto.randomUUID(),'만료','오래된 대화',now-chatRetentionMs-10);
  for(let i=1;i<=75;i++) insert.run(room,'fixture',crypto.randomUUID(),'친구','대화 '+i,now-(76-i)*1000);
  insert.run(other,'fixture',crypto.randomUUID(),'다른 방','만료',now-chatRetentionMs-10);
  insert.run(other,'fixture',crypto.randomUUID(),'다른 방','최근',now);
  const first=(await command({type:'history'})).data;
  assert.equal(first.messages.length,50);assert(first.hasMore);
  assert.equal(first.messages[0].message,'대화 26');assert.equal(first.messages.at(-1).message,'대화 75');
  const second=(await command({type:'history',before:first.nextBefore})).data;
  assert.equal(second.messages.length,25);assert.equal(second.hasMore,false);
  assert.equal(new Set([...first.messages,...second.messages].map(row=>row.seq)).size,75);
  assert.equal((await command({type:'history',before:-1})).status,400);
  assert.equal(db.prepare('SELECT count(*) n FROM room_chat WHERE room=?').get(room).n,75);
  const reward=(await command({type:'special-reward'})).data;
  assert.equal(reward.special.until-reward.special.now,180000);
  const cron=await fetch(origin+'/cdn-cgi/local/explorer/api/local/scheduled?worker=wish-room',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({cron:'* * * * *'})});
  assert.equal(cron.status,200,await cron.text());
  assert.deepEqual(db.prepare('SELECT message FROM room_chat WHERE room=?').all(other).map(row=>row.message),['최근']);
  await command({type:'close'});
 }finally{controller.abort();db.close();}
});
