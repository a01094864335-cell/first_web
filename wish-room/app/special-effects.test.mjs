import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {setTimeout as delay} from 'node:timers/promises';
import {enhancedEffectMs} from './rules.mjs';

test('special rewards last three minutes, never stack and are enforced by the server',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'wish-special-'));
 const filename=join(directory,'test.sqlite');
 const server=spawn(process.execPath,[fileURLToPath(new URL('./server.mjs',import.meta.url))],{env:{...process.env,HOST:'127.0.0.1',PORT:'0',WISH_DB:filename},stdio:['ignore','pipe','inherit']});
 const controller=new AbortController();let db;
 try{
  const port=await new Promise((resolve,reject)=>{let output='';server.stdout.on('data',chunk=>{output+=chunk;const match=output.match(/listening on (\d+)/);if(match)resolve(match[1]);});server.on('error',reject);server.on('exit',code=>reject(new Error('Server exited '+code)));});
  const origin='http://127.0.0.1:'+port;
  const post=async(path,data,cookie)=>{const r=await fetch(origin+path,{method:'POST',headers:{'content-type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(data)});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
  const room=await post('/api/rooms',{title:'Special reward test'}),cookie=room.cookie,path='/api/rooms/'+room.data.id,tab=crypto.randomUUID();
  const command=data=>post(path+'/command',{...data,tab},cookie);
  assert.equal((await command({type:'special-reward'})).status,403);
  const stream=await fetch(origin+path+'/events?tab='+tab,{headers:{cookie},signal:controller.signal});await stream.body.getReader().read();
  await command({type:'join'});
  db=new DatabaseSync(filename);
  const visitor=cookie.split('=')[1];
  assert.equal((await command({type:'effect',message:'invalid'})).status,400);
  let result=await command({type:'effect',message:'hearts',enhanced:true});
  assert.equal(result.data.stars,2);assert.equal(result.data.special.uses,1);
  assert.equal(result.data.effect.id,'hearts');
  assert.equal(result.data.effect.enhanced,false);
  assert.equal((await command({type:'effect',message:'hearts'})).status,409);
  assert.equal(db.prepare('SELECT effect_uses FROM visitors WHERE id=?').get(visitor).effect_uses,1);
  const reward=(await command({type:'special-reward'})).data;
  assert.equal(reward.noAd,true);assert.equal(reward.special.until-reward.special.now,180000);
  assert.equal((await command({type:'special-reward'})).data.special.until,reward.special.until);
  db.prepare('UPDATE visitors SET stars=0 WHERE id=?').run(visitor);
  await delay(2550);
  result=await command({type:'effect',message:'wave'});
  assert.equal(result.status,200);assert.equal(result.data.stars,0);assert.equal(result.data.special.uses,2);
  const observer=new AbortController();
  try{
   const snapshot=await fetch(origin+path+'/events?tab='+crypto.randomUUID(),{headers:{cookie},signal:observer.signal});
   const text=new TextDecoder().decode((await snapshot.body.getReader().read()).value);
   const state=JSON.parse(text.split('\n').find(line=>line.startsWith('data: ')).slice(6));
   const effect=state.players[0].effect;
   assert.deepEqual(result.data.effect,effect);
   assert.equal(result.data.action,'bow');
   assert.equal(effect.enhanced,true);assert.equal(effect.until-effect.start,enhancedEffectMs.wave);
  }finally{observer.abort();}
  await delay(enhancedEffectMs.wave+50);
  db.prepare('UPDATE visitors SET stars=0,special_until=? WHERE id=?').run(Date.now()-1,visitor);
  assert.equal((await command({type:'effect',message:'hearts',enhanced:true})).status,409);
  db.prepare('UPDATE visitors SET stars=3 WHERE id=?').run(visitor);
  result=await command({type:'effect',message:'wave',enhanced:true});
  assert.equal(result.data.stars,1);assert.equal(result.data.special.uses,3);
 }finally{
  controller.abort();db?.close();
  if(server.exitCode===null&&server.signalCode===null){const stopped=new Promise(resolve=>server.once('exit',resolve));server.kill();await stopped;}
  await rm(directory,{recursive:true,force:true});
 }
});
