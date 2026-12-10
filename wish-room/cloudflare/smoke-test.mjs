import assert from 'node:assert/strict';
const origin=process.env.WISH_TEST_ORIGIN || 'http://127.0.0.1:8787';
const root=await fetch(origin);
const markup=await root.text();
assert(markup.includes('class="star-sheet"'));
assert(markup.includes('google-adsense-account'));
for(const page of ['about','guide','contact','privacy']){
 const response=await fetch(origin+'/'+page);
 assert.equal(response.status,200);assert.equal(response.headers.get('set-cookie'),null);
 const html=await response.text();assert(html.includes('google-adsense-account'));assert(html.includes('jiohn123@naver.com'));
 const head=await fetch(origin+'/'+page,{method:'HEAD'});assert.equal(head.status,200);assert.equal(await head.text(),'');
}
assert.equal((await fetch(origin+'/info.css')).status,200);
async function post(path,data,cookie,status=200){
  const res=await fetch(origin+path,{method:'POST',headers:{'content-type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(data)});
  const value=await res.json();
  assert.equal(res.status,status,JSON.stringify(value));
  return {value,cookie:res.headers.get('set-cookie')?.split(';')[0]};
}
const make=await post('/api/rooms',{title:'친구와 함께 🙏',listed:true},null,201);
const room=make.value.id;
const path='/api/rooms/'+room;
const streams=[];
async function connect(path,cookie){
  const controller=new AbortController();
  streams.push(controller);
  const tab=crypto.randomUUID();
  const res=await fetch(origin+path+'/events?tab='+tab,{headers:cookie?{cookie}:{},signal:controller.signal});
  assert.equal(res.status,200);
  const reader=res.body.getReader(), decoder=new TextDecoder();
  let buffer='';
  const next=async()=>{
    while(!buffer.includes('\n\n')){const read=await reader.read();assert(!read.done);buffer+=decoder.decode(read.value,{stream:true});}
    const end=buffer.indexOf('\n\n');
    const line=buffer.slice(0,end);buffer=buffer.slice(end+2);
    return line.startsWith('data: ')?JSON.parse(line.slice(6)):next();
  };
  return {snapshot:await next(),next,tab,cookie:cookie||res.headers.get('set-cookie').split(';')[0],controller};
}
const a=await connect(path,make.cookie);
const b=await connect(path);
const other=(await post('/api/rooms',{title:'두 번째 방'},a.cookie,201)).value.id;
const otherPipe=await connect('/api/rooms/'+other,a.cookie);
try{
 const command=(session,data,status)=>post(path+'/command',{...data,tab:session.tab},session.cookie,status);
 assert.equal(a.snapshot.title,'친구와 함께 🙏');
 assert.equal(a.snapshot.owner,true);assert.equal(b.snapshot.owner,false);
 assert.equal(a.snapshot.theme,'paper');
 await command(b,{type:'theme',theme:'night'},403);
 await command(a,{type:'theme',theme:'invalid'},400);
 await command(a,{type:'theme',theme:'night'});
 for(const guest of [a,b]) assert.deepEqual(await guest.next(),{type:'theme',theme:'night'});
 assert.equal(a.snapshot.centerpiece,'none');
 await command(b,{type:'centerpiece',centerpiece:'moon'},403);
 await command(a,{type:'centerpiece',centerpiece:'invalid'},400);
 for(const centerpiece of ['tree','star','moon','box']){
   await command(a,{type:'centerpiece',centerpiece});
   for(const guest of [a,b]) assert.deepEqual(await guest.next(),{type:'centerpiece',centerpiece});
 }
 await command(a,{type:'join'});await command(b,{type:'join'});
 await command(b,{type:'join'});
 const joinedRoom=(await fetch(origin+'/api/rooms').then(r=>r.json())).rooms.find(row=>row.id===room);
 assert.equal(joinedRoom.online,2);
 assert.equal(joinedRoom.visits,2);
 assert.equal((await a.next()).type,'hello');
 const bJoined=await a.next();assert.equal(bJoined.id,b.snapshot.self);
 await command(b,{type:'effect',message:'invalid'},400);
 await command(b,{type:'move',position:[5,.4]});
 assert.deepEqual((await a.next()).position,[.9,.4]);
 const event=crypto.randomUUID();
 await command(b,{type:'tap',action:'thumb',event});
 await command(b,{type:'tap',action:'thumb',event});
 const tap=await a.next();assert.deepEqual(tap.scores,{pray:0,bow:0,thumb:1,dab:0});
 await command(b,{type:'tap',action:'pray',event:crypto.randomUUID()});
 assert.equal((await a.next()).action,'pray');
 assert.equal((await command(b,{type:'effect',message:'rocket'})).value.stars,0);
 const rocket=await a.next();assert.equal(rocket.effect.id,'rocket');assert.equal(rocket.action,'thumb');
 await command(b,{type:'effect',message:'hearts'},409);
 const preview=await connect(path,b.cookie);
 await command(preview,{type:'history'},403);
 const message={type:'chat',message:'같이 빌자!',event:crypto.randomUUID()};
 const sent=await command(b,message);
 await command(b,{type:'chat',message:'연타',event:crypto.randomUUID()},429);
 assert.equal((await a.next()).message,'같이 빌자!');
 assert.equal((await command(b,message)).value.entry.seq,sent.value.entry.seq);
 assert.equal((await command(a,{type:'history'})).value.messages.length,1);
 await command(b,{type:'nickname',message:'소원 친구'});
 assert.equal((await a.next()).nickname,'소원 친구');
 assert.deepEqual(await preview.next(),{type:'chat-hint',id:b.snapshot.self});
 assert.equal((await preview.next()).type,'nickname');
 await command(b,{type:'kick',target:a.snapshot.self},403);
 await command(a,{type:'kick',target:b.snapshot.self});
 let kicked;for(let i=0;i<12;i++){const data=await b.next();if(data.type==='kicked'){kicked=data;break;}}
 assert(kicked.until-Date.now()>29*60000);
 await command(b,{type:'join'},403);
 const reopened=await connect(path,b.cookie);
 assert.equal(reopened.snapshot.scores.thumb,1);
 assert.equal(reopened.snapshot.theme,'night');
 assert.equal(reopened.snapshot.centerpiece,'box');
 const directory=await fetch(origin+'/api/rooms').then(r=>r.json());
 const rankedRoom=directory.rooms.find(r=>r.id===room);
 assert.equal(rankedRoom?.total,2);
 assert.equal(rankedRoom.online,1);
 assert.equal(rankedRoom.visits,2);
 const recent=await fetch(origin+'/api/rooms?recent='+other).then(r=>r.json());
 assert.deepEqual(recent.rooms.map(row=>[row.id,row.total,row.online,row.visits]),[[other,0,0,0]]);
 assert(!directory.rooms.some(r=>r.id===other));
 assert.equal(reopened.snapshot.stars,0);
 assert.equal(await command(a,{type:'leave'}).then(r=>r.value.ok),true);
 const empty=await connect(path,a.cookie);
 assert.equal(empty.snapshot.players.length,0);
 assert.equal(empty.snapshot.scores.thumb,1);
 await command(empty,{type:'history'},403);
 await command(empty,{type:'join'});
 const rejoined=(await fetch(origin+'/api/rooms?recent='+room).then(r=>r.json())).rooms[0];
 assert.equal(rejoined.visits,3);
 assert.equal(rejoined.online,1);
 assert.equal((await command(empty,{type:'history'})).value.messages[0].message,'같이 빌자!');
 await command(empty,{type:'leave'});
 const otherFromB=await connect('/api/rooms/'+other,b.cookie);
 assert.equal(otherFromB.snapshot.stars,0);
 await post('/api/rooms/'+other+'/command',{type:'join',tab:otherFromB.tab},otherFromB.cookie);
 const joinedAt=Date.now();
 let earned;
 while(!earned){
   const data=await otherFromB.next();
   if(data.type==='wallet') earned=data;
 }
 assert(Date.now()-joinedAt>=4700);
 assert.equal(earned.stars,1);
 assert.equal(otherPipe.snapshot.scores.thumb,0);
 assert.equal(otherPipe.snapshot.theme,'paper');
 await command(a,{type:'close'});
 assert.equal((await connect(path,b.cookie)).snapshot.closed,true);
 assert(!(await fetch(origin+'/api/rooms').then(r=>r.json())).rooms.some(r=>r.id===room));
 await command(b,{type:'join'},410);
 console.log('HTTP/SSE passed: anonymous guests, room isolation, movement, deduped tally, effects, chat, nickname, kick, wallet, empty-room history and closure');
}finally{for(const stream of streams)stream.abort();}
