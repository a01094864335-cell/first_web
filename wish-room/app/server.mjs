import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {readFileSync,mkdirSync,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {actions,effects,themes,centerpieces,publicRoomsQuery,recentRoomsQuery,recentRoomIds,chatRetentionMs,chatPageSize,specialRewardMs,enhancedEffectMs,specialStatus,roomMilestone} from './rules.mjs';

const filename=process.env.WISH_DB||resolve('data/wish-room.sqlite');
if(filename!==':memory:') mkdirSync(dirname(filename),{recursive:true});
const db=new DatabaseSync(filename);
db.exec(`
  PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS visitors (id TEXT PRIMARY KEY, player TEXT NOT NULL UNIQUE, stars INTEGER NOT NULL DEFAULT 3, earned INTEGER NOT NULL DEFAULT 0, nickname TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, title TEXT NOT NULL, owner TEXT NOT NULL, closed INTEGER NOT NULL DEFAULT 0, pray INTEGER NOT NULL DEFAULT 0, bow INTEGER NOT NULL DEFAULT 0, thumb INTEGER NOT NULL DEFAULT 0, dab INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS kicks (room TEXT NOT NULL, player TEXT NOT NULL, until INTEGER NOT NULL, PRIMARY KEY(room,player));
  CREATE TABLE IF NOT EXISTS taps (room TEXT NOT NULL, player TEXT NOT NULL, event TEXT NOT NULL, PRIMARY KEY(room,player,event));
`);
if(!db.prepare('PRAGMA table_info(rooms)').all().some(column=>column.name==='theme')){
  db.exec("ALTER TABLE rooms ADD COLUMN theme TEXT NOT NULL DEFAULT 'paper'");
}
db.exec(`CREATE TABLE IF NOT EXISTS room_chat (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  room TEXT NOT NULL REFERENCES rooms(id),
  player TEXT NOT NULL,
  event TEXT NOT NULL,
  nickname TEXT NOT NULL,
  message TEXT NOT NULL,
  created INTEGER NOT NULL,
  UNIQUE(room,player,event)
);
CREATE INDEX IF NOT EXISTS room_chat_recent ON room_chat(room,seq DESC);
CREATE INDEX IF NOT EXISTS room_chat_expiry ON room_chat(created);
`);
const purgeChat=()=>db.prepare('DELETE FROM room_chat WHERE created<=?').run(Date.now()-chatRetentionMs);
purgeChat();
setInterval(purgeChat,60000).unref();
const roomColumns=db.prepare('PRAGMA table_info(rooms)').all();
if(!roomColumns.some(column=>column.name==='centerpiece')) db.exec("ALTER TABLE rooms ADD COLUMN centerpiece TEXT NOT NULL DEFAULT 'none'");
if(!roomColumns.some(column=>column.name==='listed')) db.exec("ALTER TABLE rooms ADD COLUMN listed INTEGER NOT NULL DEFAULT 0");
if(!roomColumns.some(column=>column.name==='visits')) db.exec("ALTER TABLE rooms ADD COLUMN visits INTEGER NOT NULL DEFAULT 0");
const visitorColumns=db.prepare('PRAGMA table_info(visitors)').all();
for(const name of ['effect_uses','special_until']){
  if(!visitorColumns.some(column=>column.name===name)) db.exec(`ALTER TABLE visitors ADD COLUMN ${name} INTEGER NOT NULL DEFAULT 0`);
}
const page=readFileSync(new URL('./index.html',import.meta.url));
const infoPages=new Set(['about','guide','contact','privacy']);
const infoFiles=new Map([...infoPages].map(name=>['/'+name,{data:readFileSync(new URL('./pages/'+name+'.html',import.meta.url)),type:'text/html; charset=utf-8'}]));
infoFiles.set('/info.css',{data:readFileSync(new URL('./pages/info.css',import.meta.url)),type:'text/css; charset=utf-8'});
infoFiles.set('/ads.txt',{data:readFileSync(new URL('./ads.txt',import.meta.url)),type:'text/plain; charset=utf-8'});
for(const [name,type] of [['robots.txt','text/plain'],['sitemap.xml','application/xml']]){
  infoFiles.set('/'+name,{data:readFileSync(new URL('./pages/'+name,import.meta.url)),type:type+'; charset=utf-8'});
}
const staticAssets=new Map(readdirSync(new URL('./assets/',import.meta.url)).map(name=>['/assets/'+name,{data:readFileSync(new URL('./assets/'+name,import.meta.url)),type:name.endsWith('.webp')?'image/webp':name.endsWith('.png')?'image/png':name.endsWith('.gif')?'image/gif':name.endsWith('.jpg')?'image/jpeg':name.endsWith('.mp4')?'video/mp4':name.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'}]));
const activeRooms=new Map();
const seats=[[.42,.82],[.59,.76],[.25,.70],[.67,.54],[.32,.47],[.51,.42],[.73,.32],[.24,.33],[.81,.68],[.19,.55],[.51,.66],[.68,.84]];
const colors=['#ab9ae4','#e99185','#a9cde0','#f2c95e','#a4c180'];
const uuid=/^[a-f0-9-]{36}$/;
const getRoom=id=>db.prepare('SELECT * FROM rooms WHERE id=?').get(id);
const getVisitor=id=>db.prepare('SELECT * FROM visitors WHERE id=?').get(id);
function fail(status,message){throw Object.assign(new Error(message),{status});}
function runtime(id){
  if(!activeRooms.has(id)) activeRooms.set(id,{players:new Map(),streams:new Set()});
  return activeRooms.get(id);
}
function cleanup(id,live){
  if(!live.players.size&&!live.streams.size) activeRooms.delete(id);
}
function json(res,status,body){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(body));
}
function emit(res,data){if(!res.destroyed) res.write('data: '+JSON.stringify(data)+'\n\n');}
function broadcast(live,data){for(const stream of live.streams) emit(stream.res,data);}
const records=room=>Object.fromEntries(actions.map(action=>[action,room[action]]));
function publicPlayer(player){
  return {id:player.id,nickname:player.nickname,position:player.position,action:player.action,shirt:player.shirt,
    effect:player.effect?.until>Date.now()?player.effect:null};
}
function kickUntil(room,player){
  return db.prepare('SELECT until FROM kicks WHERE room=? AND player=?').get(room,player)?.until??0;
}
function leave(room,live,id){
  const player=live.players.get(id);
  if(!player) return;
  clearTimeout(player.disconnect);
  clearTimeout(player.starTimer);
  live.players.delete(id);
  broadcast(live,{type:'leave',id});
  cleanup(room,live);
}
function wallet(visitor){return getVisitor(visitor.id).stars;}
function notifyWallet(visitor){
  const stars=wallet(visitor);
  for(const live of activeRooms.values()){
    for(const stream of live.streams) if(stream.id===visitor.player) emit(stream.res,{type:'wallet',stars});
  }
  return stars;
}
function startStarClock(player,visitor){
  clearTimeout(player.starTimer);
  player.starTimer=setTimeout(()=>{
    const now=Date.now();
    const granted=db.prepare('UPDATE visitors SET stars=stars+1, earned=? WHERE id=? AND stars<99 AND earned<=?')
      .run(now,visitor.id,now-5000).changes;
    if(granted) notifyWallet(visitor);
    startStarClock(player,visitor);
  },5000);
  player.starTimer.unref();
}
function identify(req,res){
  const token=req.headers.cookie?.match(/(?:^|;\s*)wish_guest=([a-f0-9-]{36})(?:;|$)/)?.[1];
  if(token){
    const visitor=getVisitor(token);
    if(visitor) return visitor;
  }
  const id=randomUUID(),player=randomUUID();
  const nickname='소원친구 '+player.slice(0,4).toUpperCase();
  db.prepare('INSERT INTO visitors(id,player,nickname) VALUES(?,?,?)').run(id,player,nickname);
  res.setHeader('Set-Cookie',`wish_guest=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${req.socket.encrypted||req.headers['x-forwarded-proto']==='https'?'; Secure':''}`);
  return getVisitor(id);
}
async function payload(req){
  if(!req.headers['content-type']?.startsWith('application/json')) fail(415,'요청 형식을 확인해 주세요.');
  let source='';
  req.setEncoding('utf8');
  for await(const chunk of req){
    source+=chunk;
    if(source.length>4096) fail(413,'요청이 너무 길어요.');
  }
  try{return JSON.parse(source)||{};}catch{fail(400,'요청을 읽을 수 없어요.');}
}
function cleanText(value,max){
  return typeof value==='string'?Array.from(value.replace(/[\u0000-\u001f\u007f]/g,'').trim()).slice(0,max).join(''):'';
}
function requireOpen(room){
  if(room.closed) fail(410,'방장이 닫은 소원방이에요.');
}

const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    if(['GET','HEAD'].includes(req.method)&&url.pathname==='/'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});
      return res.end(req.method==='HEAD'?undefined:page);
    }
    if((req.method==='GET'||req.method==='HEAD')&&infoFiles.has(url.pathname)){
      const file=infoFiles.get(url.pathname);
      res.writeHead(200,{'Content-Type':file.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
      return res.end(req.method==='HEAD'?undefined:file.data);
    }
    if(['GET','HEAD'].includes(req.method)&&staticAssets.has(url.pathname)){
      const file=staticAssets.get(url.pathname);
      const headers={'Content-Type':file.type,'Cache-Control':'no-cache','Content-Length':file.data.length};
      if(file.type==='video/mp4'){
        headers['Accept-Ranges']='bytes';
        const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
        if(range){
          const start=Number(range[1]),end=Math.min(range[2]?Number(range[2]):file.data.length-1,file.data.length-1);
          if(start>end){
            res.writeHead(416,{'Content-Range':'bytes */'+file.data.length});
            return res.end();
          }
          headers['Content-Range']=`bytes ${start}-${end}/${file.data.length}`;
          headers['Content-Length']=end-start+1;
          res.writeHead(206,headers);
          return res.end(req.method==='HEAD'?undefined:file.data.subarray(start,end+1));
        }
      }
      res.writeHead(200,headers);
      return res.end(req.method==='HEAD'?undefined:file.data);
    }
    if(req.method==='GET'&&url.pathname==='/api/rooms'){
      const recent=recentRoomIds(url.searchParams);
      const rows=url.searchParams.has('recent')
        ?(recent.length?db.prepare(recentRoomsQuery(recent.length)).all(...recent):[])
        :db.prepare(publicRoomsQuery).all();
      return json(res,200,{rooms:rows.map(room=>({...room,online:activeRooms.get(room.id)?.players.size??0}))});
    }
    const route=url.pathname.match(/^\/api\/rooms(?:\/([a-f\d-]{36})(?:\/(events|command))?)?$/);
    if(!route) return json(res,404,{error:'페이지를 찾을 수 없어요.'});
    const visitor=identify(req,res);
    if(req.method==='POST'&&!route[1]){
      const data=await payload(req);
      const title=cleanText(data.title,36);
      if(!title) fail(400,'소원 제목을 입력해 주세요.');
      const nickname=data.nickname===undefined?visitor.nickname:cleanText(data.nickname,16);
      if(!nickname) fail(400,'닉네임을 입력해 주세요.');
      const id=randomUUID();
      db.exec('BEGIN');
      try{
        db.prepare('INSERT INTO rooms(id,title,owner,listed) VALUES(?,?,?,?)').run(id,title,visitor.id,data.listed===true?1:0);
        if(nickname!==visitor.nickname) db.prepare('UPDATE visitors SET nickname=? WHERE id=?').run(nickname,visitor.id);
        db.exec('COMMIT');
      }catch(error){
        db.exec('ROLLBACK');
        throw error;
      }
      return json(res,201,{id,nickname});
    }
    const id=route[1];
    const room=getRoom(id);
    if(!room) fail(404,'소원방을 찾을 수 없어요.');
    if(req.method==='GET'&&route[2]==='events'){
      const live=runtime(id);
      res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','X-Accel-Buffering':'no'});
      const stream={res,id:visitor.player,tab:url.searchParams.get('tab')};
      live.streams.add(stream);
      const player=live.players.get(visitor.player);
      if(player&&player.disconnect){
        clearTimeout(player.disconnect);
        player.disconnect=null;
        startStarClock(player,visitor);
      }
      emit(res,{type:'snapshot',self:visitor.player,nickname:visitor.nickname,title:room.title,theme:room.theme,centerpiece:room.centerpiece,owner:room.owner===visitor.id,closed:!!room.closed,
        blockedUntil:kickUntil(id,visitor.player),stars:wallet(visitor),special:specialStatus(getVisitor(visitor.id)),scores:records(room),players:[...live.players.values()].map(publicPlayer)});
      const heartbeat=setInterval(()=>res.write(': ping\n\n'),12000);
      res.on('close',()=>{
        clearInterval(heartbeat);
        live.streams.delete(stream);
        const current=live.players.get(visitor.player);
        if(current&&![...live.streams].some(other=>other.id===visitor.player)){
          clearTimeout(current.disconnect);
          clearTimeout(current.starTimer);
          current.disconnect=setTimeout(()=>leave(id,live,visitor.player),15000);
          current.disconnect.unref();
        }
        cleanup(id,live);
      });
      return;
    }
    if(req.method!=='POST'||route[2]!=='command') fail(405,'지원하지 않는 요청이에요.');
    const data=await payload(req);
    requireOpen(getRoom(id));
    const live=runtime(id);
    const playerId=visitor.player;
    const now=Date.now();
    if(data.type==='centerpiece'){
      if(room.owner!==visitor.id) fail(403,'방장만 소원 대상을 바꿀 수 있어요.');
      if(!centerpieces.includes(data.centerpiece)) fail(400,'소원 대상을 확인해 주세요.');
      db.prepare('UPDATE rooms SET centerpiece=? WHERE id=?').run(data.centerpiece,id);
      broadcast(live,{type:'centerpiece',centerpiece:data.centerpiece});
      return json(res,200,{centerpiece:data.centerpiece});
    }
    if(data.type==='theme'){
      if(room.owner!==visitor.id) fail(403,'방장만 배경을 바꿀 수 있어요.');
      if(!themes.includes(data.theme)) fail(400,'배경을 확인해 주세요.');
      db.prepare('UPDATE rooms SET theme=? WHERE id=?').run(data.theme,id);
      broadcast(live,{type:'theme',theme:data.theme});
      return json(res,200,{theme:data.theme});
    }
    if(data.type==='close'||data.type==='kick'){
      if(room.owner!==visitor.id) fail(403,'방장만 사용할 수 있어요.');
      if(data.type==='close'){
        db.prepare('UPDATE rooms SET closed=1 WHERE id=?').run(id);
        broadcast(live,{type:'closed'});
        for(const member of [...live.players.keys()]) leave(id,live,member);
      }else{
        if(data.target===playerId||!live.players.has(data.target)) fail(404,'참가자를 찾을 수 없어요.');
        const until=now+30*60*1000;
        db.prepare('INSERT OR REPLACE INTO kicks(room,player,until) VALUES(?,?,?)').run(id,data.target,until);
        for(const stream of live.streams) if(stream.id===data.target) emit(stream.res,{type:'kicked',until});
        leave(id,live,data.target);
      }
      return json(res,200,{ok:true});
    }
    if(data.type==='leave'){
      leave(id,live,playerId);
      return json(res,200,{ok:true});
    }
    let player=live.players.get(playerId);
    if(data.type==='join'){
      if(kickUntil(id,playerId)>now) fail(403,'잠시 후 다시 입장할 수 있어요.');
      if(!uuid.test(data.tab??'')||![...live.streams].some(stream=>stream.id===playerId&&stream.tab===data.tab)) fail(409,'실시간 연결 후 다시 입장해 주세요.');
      const nickname=data.nickname===undefined?visitor.nickname:cleanText(data.nickname,16);
      if(!nickname) fail(400,'닉네임을 입력해 주세요.');
      if(!player&&live.players.size>=seats.length) fail(409,'방이 가득 찼어요. 자리가 나면 다시 입장해 주세요.');
      if(nickname!==visitor.nickname) db.prepare('UPDATE visitors SET nickname=? WHERE id=?').run(nickname,visitor.id);
      if(!player){
        const seat=seats.findIndex((_,index)=>![...live.players.values()].some(p=>p.seat===index));
        player={id:playerId,action:'idle',position:seats[seat],shirt:colors[seat%colors.length],seat,nickname,chatTabs:new Set()};
        db.prepare('UPDATE rooms SET visits=visits+1 WHERE id=?').run(id);
        live.players.set(playerId,player);
        startStarClock(player,visitor);
        broadcast(live,{type:'hello',...publicPlayer(player)});
      }else if(player.nickname!==nickname){
        player.nickname=nickname;
        broadcast(live,{type:'nickname',...publicPlayer(player)});
      }
      player.chatTabs.add(data.tab);
      return json(res,200,{player:publicPlayer(player),stars:wallet(visitor),special:specialStatus(getVisitor(visitor.id))});
    }
    if(!player) fail(403,'먼저 소원방에 입장해 주세요.');
    if(['chat','history'].includes(data.type)&&!player.chatTabs.has(data.tab)) fail(403,'먼저 소원방에 입장해 주세요.');
    if(data.type==='special-reward'){
      if(!player.chatTabs.has(data.tab)) fail(403,'먼저 소원방에 입장해 주세요.');
      db.prepare('UPDATE visitors SET special_until=? WHERE id=? AND special_until<=?').run(now+specialRewardMs,visitor.id,now);
      const special=specialStatus(getVisitor(visitor.id),now);
      for(const active of activeRooms.values()) for(const stream of active.streams) if(stream.id===playerId) emit(stream.res,{type:'special',special});
      return json(res,200,{ok:true,special,noAd:true});
    }
    let response={ok:true};
    if(data.type==='move'){
      if(!Array.isArray(data.position)||data.position.length!==2||!data.position.every(Number.isFinite)) fail(400,'이동 위치가 올바르지 않아요.');
      const [x,y]=data.position;
      player.position=[Math.max(.10,Math.min(.90,x)),Math.max(.22,Math.min(.88,y))];
    }else if(data.type==='tap'){
      if(!actions.includes(data.action)||typeof data.event!=='string'||!uuid.test(data.event)) fail(400,'액션을 확인해 주세요.');
      db.exec('BEGIN IMMEDIATE');
      try{
        const fresh=db.prepare('INSERT OR IGNORE INTO taps VALUES(?,?,?)').run(id,playerId,data.event).changes;
        if(fresh){
          db.prepare(`UPDATE rooms SET ${data.action}=${data.action}+1 WHERE id=?`).run(id);
        }
        db.exec('COMMIT');
        if(!fresh) return json(res,200,{ok:true,stars:wallet(visitor)});
      }catch(error){db.exec('ROLLBACK');throw error;}
      player.action=data.action;
      response.stars=notifyWallet(visitor);
    }else if(data.type==='history'){
      const before=data.before===undefined?Number.MAX_SAFE_INTEGER:data.before;
      if(!Number.isSafeInteger(before)||before<=0) fail(400,'채팅 조회 위치를 확인해 주세요.');
      db.prepare('DELETE FROM room_chat WHERE room=? AND created<=?').run(id,now-chatRetentionMs);
      const rows=db.prepare('SELECT seq,player AS id,nickname,message,created FROM room_chat WHERE room=? AND created>? AND seq<? ORDER BY seq DESC LIMIT ?').all(id,now-chatRetentionMs,before,chatPageSize+1);
      const messages=rows.slice(0,chatPageSize);
      const nextBefore=messages.at(-1)?.seq??null;
      return json(res,200,{messages:messages.reverse(),hasMore:rows.length>chatPageSize,nextBefore,now});
    }else if(data.type==='chat'){
      const message=cleanText(data.message,48);
      if(!message||typeof data.event!=='string'||!uuid.test(data.event)) fail(400,'메시지를 확인해 주세요.');
      db.prepare('DELETE FROM room_chat WHERE room=? AND created<=?').run(id,now-chatRetentionMs);
      const find=db.prepare('SELECT seq,player AS id,nickname,message,created FROM room_chat WHERE room=? AND player=? AND event=?');
      const existing=find.get(id,playerId,data.event);
      if(existing) return json(res,200,{entry:existing});
      if(now-(player.lastChat??0)<350) fail(429,'잠깐만요. 메시지를 너무 빠르게 보내고 있어요.');
      db.prepare('INSERT INTO room_chat(room,player,event,nickname,message,created) VALUES(?,?,?,?,?,?)').run(id,playerId,data.event,player.nickname,message,now);
      player.lastChat=now;
      const entry=find.get(id,playerId,data.event);
      for(const stream of live.streams){
        emit(stream.res,live.players.get(stream.id)?.chatTabs.has(stream.tab)
          ?{type:'chat',...entry}:{type:'chat-hint',id:playerId});
      }
      return json(res,200,{entry});
    }else if(data.type==='nickname'){
      const nickname=cleanText(data.message,16);
      if(!nickname) fail(400,'닉네임을 입력해 주세요.');
      player.nickname=nickname;
      db.prepare('UPDATE visitors SET nickname=? WHERE id=?').run(player.nickname,visitor.id);
    }else if(data.type==='effect'){
      const effect=Object.hasOwn(effects,data.message)?effects[data.message]:null;
      if(!effect) fail(400,'효과를 확인해 주세요.');
      if(player.effect?.until>now) fail(409,'효과가 끝나면 다시 쓸 수 있어요.');
      const updated=db.prepare('UPDATE visitors SET stars=stars-CASE WHEN special_until>? THEN 0 ELSE ? END,effect_uses=effect_uses+1 WHERE id=? AND (special_until>? OR stars>=?) RETURNING *').get(now,effect.cost,visitor.id,now,effect.cost);
      if(!updated) fail(409,'별이 부족해요.');
      const enhanced=updated.special_until>now;
      if(effect.action) player.action=effect.action;
      const start=Date.now();
      player.effect={id:data.message,start,until:start+(enhanced?enhancedEffectMs[data.message]:effect.ms),enhanced};
      response.special=specialStatus(updated,now);
      response.stars=notifyWallet(visitor);
      response.effect=player.effect;
      response.action=player.action;
    }else fail(400,'지원하지 않는 동작이에요.');
    const tally=data.type==='tap'?records(getRoom(id)):null;
    broadcast(live,{type:data.type,...publicPlayer(player),message:data.message,...(tally?{scores:tally}:{})});
    const milestone=tally&&roomMilestone(tally);
    if(milestone){
      const event={type:'milestone',score:milestone};
      for(const stream of live.streams){
        if(live.players.get(stream.id)?.chatTabs.has(stream.tab)) emit(stream.res,event);
      }
    }
    return json(res,200,response);
  }catch(error){
    if(!error.status) console.error(error);
    if(!res.headersSent&&!res.destroyed) json(res,error.status||500,{error:error.status?error.message:'잠시 후 다시 시도해 주세요.'});
    else if(!res.writableEnded) res.end();
  }
});
server.listen(Number(process.env.PORT||3000),process.env.HOST||'0.0.0.0',()=>{
  console.log('Wish room listening on '+server.address().port);
});

