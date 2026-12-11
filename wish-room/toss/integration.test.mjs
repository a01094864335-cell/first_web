import test from 'node:test';
import assert from 'node:assert/strict';
const base=process.env.WISH_TEST_ORIGIN;
test('Toss sessions, live chat, report and persistent block work together',{skip:!base},async()=>{
  assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
  const origin='https://wish-room.private-apps.tossmini.com';
  const call=async(path,data,token,requestOrigin=origin)=>{
    const response=await fetch(base+path,{method:'POST',headers:{Origin:requestOrigin,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});
    return {status:response.status,data:await response.json(),headers:response.headers};
  };
  const make=async()=>{const r=await call('/api/toss/session',{});assert.equal(r.status,201);return r.data.token;};
  assert.equal((await call('/api/toss/session',{},null,'https://other.apps.tossmini.com')).status,403);
  assert.equal((await call('/api/rooms',{title:'unauthenticated'})).status,401);
  const preflight=await fetch(base+'/api/rooms',{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Headers':'authorization,content-type'}});
  assert.equal(preflight.status,204);assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),origin);
  const alice=await make(),bob=await make();assert.notEqual(alice,bob);
  const created=await call('/api/rooms',{title:'토스 통합 검증',nickname:'앨리스'},alice);assert.equal(created.status,201);
  const path='/api/rooms/'+created.data.id;
  const controllers=[];
  const connect=async token=>{
    const tab=crypto.randomUUID(),abort=new AbortController();controllers.push(abort);
    const response=await fetch(base+path+'/events?tab='+tab,{headers:{Origin:origin,Authorization:'Bearer '+token},signal:abort.signal});
    assert.equal(response.status,200);const reader=response.body.getReader();
    let text='';while(!text.includes('\n\n'))text+=new TextDecoder().decode((await reader.read()).value);
    const snapshot=JSON.parse(text.split('\n').find(line=>line.startsWith('data:')).slice(5));
    return {snapshot,command:data=>call(path+'/command',{...data,tab},token)};
  };
  try{
    const a=await connect(alice),b=await connect(bob);
    assert.equal((await a.command({type:'join',nickname:'앨리스'})).status,200);
    assert.equal((await b.command({type:'join',nickname:'밥'})).status,200);
    const message=await b.command({type:'chat',event:crypto.randomUUID(),message:'신고와 차단 검증'});assert.equal(message.status,200);
    assert.equal((await a.command({type:'history'})).data.messages.length,1);
    const report=await a.command({type:'report',target:b.snapshot.self,seq:message.data.entry.seq,reason:'기타'});assert.equal(report.status,200);assert(report.data.reportId);
    assert.equal((await a.command({type:'report',target:b.snapshot.self,seq:999999999,reason:'기타'})).status,404);
    assert.equal((await a.command({type:'block',target:b.snapshot.self})).status,200);
    assert.equal((await a.command({type:'history'})).data.messages.length,0);
    const again=await connect(alice);assert.equal(again.snapshot.self,a.snapshot.self);assert.deepEqual(again.snapshot.blocked,[b.snapshot.self]);
    assert.equal((await a.command({type:'unblock',target:b.snapshot.self})).status,200);
    assert.equal((await a.command({type:'history'})).data.messages.length,1);
    assert.equal((await b.command({type:'close'})).status,403);
    await a.command({type:'close'});
    const web=await call('/api/rooms',{title:'기존 웹 호환'},null,new URL(base).origin);
    assert.equal(web.status,201);assert(web.headers.get('Set-Cookie')?.includes('HttpOnly'));
  }finally{controllers.forEach(controller=>controller.abort());}
});
