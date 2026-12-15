import test from 'node:test';
import assert from 'node:assert/strict';
import {makeEventSource} from './transport.mjs';
import {tossOrigins,withCors,tokenHash} from '../cloudflare/toss-transport.mjs';
test('CORS only exposes this mini-app; tokens are hashed',async()=>{
  assert.equal(tossOrigins.size,2);
  const allowed=withCors(new Response('ok'),'https://wish-room.apps.tossmini.com');
  assert.equal(allowed.headers.get('Access-Control-Allow-Origin'),'https://wish-room.apps.tossmini.com');
  assert.equal(withCors(new Response('no'),'https://evil.example').headers.get('Access-Control-Allow-Origin'),null);
  assert.equal((await tokenHash('secret')).length,64);
  assert.notEqual(await tokenHash('secret'),await tokenHash('other'));
});
test('SSE reassembles split UTF-8, ignores heartbeats and cancels on close',async()=>{
  const encoder=new TextEncoder();let cancelled=false,controller;
  const body=new ReadableStream({start(c){controller=c;},cancel(){cancelled=true;}});
  const EventSource=makeEventSource(async()=>new Response(body));
  const stream=new EventSource('/api/rooms/example/events');
  const received=[];
  const finished=new Promise(resolve=>{stream.onmessage=event=>{received.push(JSON.parse(event.data));if(received.length===2){stream.close();resolve();}};});
  const data=encoder.encode(': ping\n\ndata: {"text":"안녕하세요"}\n\ndata: {"text":"다음"}\n\n');
  for(let i=0;i<data.length;i+=3)controller.enqueue(data.slice(i,i+3));
  await finished;await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(received,[{text:'안녕하세요'},{text:'다음'}]);
  assert.equal(stream.readyState,2);assert(cancelled);
});
test('terminal authentication errors do not retry forever',async()=>{
  let calls=0;const EventSource=makeEventSource(async()=>{calls++;return new Response('',{status:401});});
  const stream=new EventSource('/api/rooms/example/events');
  await new Promise(resolve=>{stream.onerror=resolve;});
  assert.equal(stream.readyState,2);assert.equal(calls,1);
});
