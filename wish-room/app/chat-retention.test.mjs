import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {chatRetentionMs} from './rules.mjs';

test('history expires after 30 minutes and paginates without losing messages',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'wish-chat-retention-'));
  const filename=join(directory,'test.sqlite');
  const server=spawn(process.execPath,[fileURLToPath(new URL('./server.mjs',import.meta.url))],{env:{...process.env,HOST:'127.0.0.1',PORT:'0',WISH_DB:filename},stdio:['ignore','pipe','inherit']});
  let db;
  const controller=new AbortController();
  try{
    const port=await new Promise((resolve,reject)=>{
      let output='';
      server.stdout.on('data',chunk=>{output+=chunk;const match=output.match(/listening on (\d+)/);if(match)resolve(match[1]);});
      server.on('error',reject);server.on('exit',code=>reject(new Error('Server exited: '+code)));
    });
    const origin='http://127.0.0.1:'+port;
    const post=async(path,data,cookie)=>{
      const response=await fetch(origin+path,{method:'POST',headers:{'content-type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(data)});
      return {status:response.status,value:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
    };
    const room=await post('/api/rooms',{title:'Retention test'});
    const path='/api/rooms/'+room.value.id;
    const cookie=room.cookie,tab=crypto.randomUUID();
    const stream=await fetch(origin+path+'/events?tab='+tab,{headers:{cookie},signal:controller.signal});
    const reader=stream.body.getReader();await reader.read();
    assert.equal((await post(path+'/command',{type:'join',tab},cookie)).status,200);
    const other=await post('/api/rooms',{title:'Other room'},cookie);
    db=new DatabaseSync(filename);
    const insert=db.prepare('INSERT INTO room_chat(room,player,event,nickname,message,created) VALUES(?,?,?,?,?,?)');
    const now=Date.now();
    insert.run(room.value.id,'fixture',crypto.randomUUID(),'만료','지난 대화',now-chatRetentionMs-1);
    for(let n=1;n<=75;n++) insert.run(room.value.id,'fixture',crypto.randomUUID(),'친구','대화 '+n,now-(76-n)*1000);
    insert.run(other.value.id,'fixture',crypto.randomUUID(),'다른 방','노출되면 안 됨',now);
    const history=data=>post(path+'/command',{type:'history',tab,...data},cookie);
    const first=(await history({})).value;
    assert.equal(first.messages.length,50);assert(first.hasMore);
    assert.equal(first.messages[0].message,'대화 26');assert.equal(first.messages.at(-1).message,'대화 75');
    const second=(await history({before:first.nextBefore})).value;
    assert.equal(second.messages.length,25);assert.equal(second.hasMore,false);
    assert.equal(second.messages[0].message,'대화 1');
    assert.equal(new Set([...second.messages,...first.messages].map(m=>m.seq)).size,75);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM room_chat WHERE room=? AND created<=?').get(room.value.id,Date.now()-chatRetentionMs).count,0);
    assert.equal((await history({before:-1})).status,400);
    assert.equal((await post(path+'/command',{type:'history',tab:crypto.randomUUID()})).status,403);
    db.prepare('UPDATE room_chat SET created=? WHERE room=?').run(Date.now()-chatRetentionMs,room.value.id);
    assert.deepEqual((await history({})).value.messages,[]);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM room_chat WHERE room=?').get(room.value.id).count,0);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM room_chat WHERE room=?').get(other.value.id).count,1);
  }finally{
    controller.abort();db?.close();
    if(server.exitCode===null&&server.signalCode===null){const stopped=new Promise(resolve=>server.once('exit',resolve));server.kill();await stopped;}
    await rm(directory,{recursive:true,force:true});
  }
});
