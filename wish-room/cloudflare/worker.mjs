import {DurableObject} from 'cloudflare:workers';
import {actions,effects,themes,centerpieces,publicRoomsQuery,recentRoomsQuery,recentRoomIds,chatRetentionMs,chatPageSize,specialRewardMs,enhancedEffectMs,specialStatus,roomMilestone} from '../app/rules.mjs';

const seats=[[.42,.82],[.59,.76],[.25,.70],[.67,.54],[.32,.47],[.51,.42],[.73,.32],[.24,.33],[.81,.68],[.19,.55],[.51,.66],[.68,.84]];
const colors=['#ab9ae4','#e99185','#a9cde0','#f2c95e','#a4c180'];
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const encoder=new TextEncoder();
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const scores=room=>Object.fromEntries(actions.map(action=>[action,room[action]]));
const clean=(value,limit)=>typeof value==='string' ? Array.from(value.replace(/[\u0000-\u001f\u007f]/g,'').trim()).slice(0,limit).join('') : '';
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function reject(status,message){throw Object.assign(new Error(message),{status});}
function errorResponse(error){
  if(!error.status) console.error(error);
  return json({error:error.status?error.message:'잠시 후 다시 시도해 주세요.'},error.status||500);
}
async function body(request){
  if(!request.headers.get('content-type')?.startsWith('application/json')) reject(415,'요청 형식을 확인해 주세요.');
  const reader=request.body?.getReader();
  if(!reader) reject(400,'요청이 비어 있어요.');
  const decoder=new TextDecoder();
  let size=0, source='';
  while(true){
    const {done,value}=await reader.read();
    if(done) break;
    size+=value.byteLength;
    if(size>4096){await reader.cancel();reject(413,'요청이 너무 길어요.');}
    source+=decoder.decode(value,{stream:true});
  }
  try{
    const data=JSON.parse(source+decoder.decode());
    if(!data||typeof data!=='object'||Array.isArray(data)) reject(400,'요청을 읽을 수 없어요.');
    return data;
  }catch{reject(400,'요청을 읽을 수 없어요.');}
}
async function identify(request,db){
  const id=request.headers.get('cookie')?.match(/(?:^|;\s*)wish_guest=([a-f0-9-]{36})(?:;|$)/)?.[1];
  const existing=id&&await db.prepare('SELECT * FROM visitors WHERE id=?').bind(id).first();
  if(existing) return [existing,null];
  const player=crypto.randomUUID();
  const guest={id:crypto.randomUUID(),player,nickname:'소원친구 '+player.slice(0,4).toUpperCase(),stars:3};
  await db.prepare('INSERT INTO visitors(id,player,nickname) VALUES(?,?,?)').bind(guest.id,player,guest.nickname).run();
  const secure=new URL(request.url).protocol==='https:'?'; Secure':'';
  return [guest,'wish_guest='+guest.id+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000'+secure];
}

export default {
  async scheduled(_event,env){
    await env.DB.prepare('DELETE FROM room_chat WHERE created<=?').bind(Date.now()-chatRetentionMs).run();
  },
  async fetch(request,env){
    try{
      const url=new URL(request.url);
      if(['GET','HEAD'].includes(request.method)&&(url.pathname==='/'||url.pathname.startsWith('/assets/')||['/about','/guide','/contact','/privacy','/info.css','/ads.txt'].includes(url.pathname))) return env.ASSETS.fetch(request);
      if(request.method==='GET'&&url.pathname==='/healthz'){
        await env.DB.prepare('SELECT id FROM rooms LIMIT 1').first();
        return json({ok:true});
      }
      if(request.method==='GET'&&url.pathname==='/api/rooms'){
        const recent=recentRoomIds(url.searchParams);
        if(url.searchParams.has('recent')&&!recent.length) return json({rooms:[]});
        const query=recent.length?env.DB.prepare(recentRoomsQuery(recent.length)).bind(...recent):env.DB.prepare(publicRoomsQuery);
        const {results}=await query.all();
        const rooms=await Promise.all(results.map(async room=>{
          if(room.closed) return {...room,online:0};
          try{
            const response=await env.ROOMS.getByName(room.id).fetch('https://room.internal/presence');
            if(response.ok) return {...room,online:(await response.json()).online};
          }catch(error){console.warn('Room presence unavailable',error);}
          return {...room,online:null};
        }));
        return json({rooms});
      }
      const route=url.pathname.match(/^\/api\/rooms(?:\/([a-f0-9-]{36})\/(events|command))?$/);
      if(!route||(route[1]&&!uuid.test(route[1]))) reject(404,'페이지를 찾을 수 없어요.');
      const create=!route[1]&&request.method==='POST';
      const events=route[2]==='events'&&request.method==='GET';
      const command=route[2]==='command'&&request.method==='POST';
      if(!create&&!events&&!command) reject(405,'지원하지 않는 요청이에요.');
      if(request.method==='POST'&&request.headers.has('origin')&&request.headers.get('origin')!==url.origin) reject(403,'요청 출처를 확인해 주세요.');
      const data=request.method==='POST'?await body(request):null;
      const [visitor,cookie]=await identify(request,env.DB);
      let response;
      if(create){
        const title=clean(data.title,36);
        if(!title) reject(400,'소원 제목을 입력해 주세요.');
        const nickname=data.nickname===undefined?visitor.nickname:clean(data.nickname,16);
        if(!nickname) reject(400,'닉네임을 입력해 주세요.');
        const id=crypto.randomUUID();
        const insert=env.DB.prepare('INSERT INTO rooms(id,title,owner,listed) VALUES(?,?,?,?)').bind(id,title,visitor.id,data.listed===true?1:0);
        if(nickname===visitor.nickname) await insert.run();
        else await env.DB.batch([insert,env.DB.prepare('UPDATE visitors SET nickname=? WHERE id=?').bind(nickname,visitor.id)]);
        response=json({id,nickname},201);
      }else{
        const room=env.ROOMS.getByName(route[1]);
        response=await room.fetch('https://room.internal/'+route[2]+'/'+route[1]+url.search,{
          method:request.method,
          headers:{'x-wish-visitor':visitor.id},
          body:data?JSON.stringify(data):undefined
        });
      }
      if(!cookie) return response;
      const headers=new Headers(response.headers);
      headers.set('Set-Cookie',cookie);
      return new Response(response.body,{status:response.status,headers});
    }catch(error){return errorResponse(error);}
  }
};

export class WishRoom extends DurableObject {
  players=new Map();
  streams=new Set();
  queue=Promise.resolve();

  fetch(request){
    if(request.method==='GET'&&new URL(request.url).pathname==='/presence') return json({online:this.players.size});
    const task=this.queue.then(()=>this.handle(request)).catch(errorResponse);
    this.queue=task.then(()=>{});
    return task;
  }

  publicPlayer(player){
    const {id,nickname,position,action,shirt,effect}=player;
    return {id,nickname,position,action,shirt,effect:effect?.until>Date.now()?effect:null};
  }

  emit(stream,data){
    try{stream.controller.enqueue(encoder.encode('data: '+JSON.stringify(data)+'\n\n'));}
    catch{this.detach(stream);}
  }

  send(data,only){
    for(const stream of this.streams) if(!only||only===stream.id) this.emit(stream,data);
  }

  startStarClock(player,visitor){
    clearTimeout(player.starTimer);
    player.starTimer=setTimeout(()=>{
      const grant=this.queue.then(async()=>{
        if(this.players.get(player.id)!==player||player.disconnect) return;
        const now=Date.now();
        const result=await this.env.DB.prepare('UPDATE visitors SET stars=stars+1,earned=? WHERE id=? AND stars<99 AND earned<=? RETURNING stars')
          .bind(now,visitor.id,now-5000).first();
        if(result) this.send({type:'wallet',stars:result.stars},player.id);
      });
      this.queue=grant.catch(error=>console.error(error)).finally(()=>{
        if(this.players.get(player.id)===player&&!player.disconnect) this.startStarClock(player,visitor);
      });
    },5000);
  }

  depart(id){
    const player=this.players.get(id);
    if(!player) return;
    clearTimeout(player.disconnect);
    clearTimeout(player.starTimer);
    this.players.delete(id);
    this.send({type:'leave',id});
  }

  detach(stream){
    if(!this.streams.delete(stream)) return;
    clearInterval(stream.heartbeat);
    const player=this.players.get(stream.id);
    if(player&&![...this.streams].some(other=>other.id===stream.id)){
      clearTimeout(player.disconnect);
      clearTimeout(player.starTimer);
      player.disconnect=setTimeout(()=>this.depart(stream.id),15000);
    }
  }

  connect(room,visitor,blockedUntil,tab){
    const stream={id:visitor.player,tab};
    const player=this.players.get(stream.id);
    if(player&&player.disconnect){
      clearTimeout(player.disconnect);
      player.disconnect=null;
      this.startStarClock(player,visitor);
    }
    const body=new ReadableStream({
      start:controller=>{
        stream.controller=controller;
        this.streams.add(stream);
        this.emit(stream,{type:'snapshot',self:stream.id,nickname:visitor.nickname,title:room.title,theme:room.theme,centerpiece:room.centerpiece,owner:room.owner===visitor.id,
          closed:!!room.closed,blockedUntil,stars:visitor.stars,special:specialStatus(visitor),scores:scores(room),
          players:[...this.players.values()].map(member=>this.publicPlayer(member))});
        stream.heartbeat=setInterval(()=>{
          try{controller.enqueue(encoder.encode(': ping\n\n'));}catch{this.detach(stream);}
        },12000);
      },
      cancel:()=>this.detach(stream)
    });
    return new Response(body,{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform'}});
  }

  async handle(request){
    const [,,id]=new URL(request.url).pathname.split('/');
    const db=this.env.DB;
    const visitor=await db.prepare('SELECT * FROM visitors WHERE id=?').bind(request.headers.get('x-wish-visitor')).first();
    if(!visitor) reject(403,'소원방 이용자를 확인할 수 없어요.');
    const room=await db.prepare('SELECT * FROM rooms WHERE id=?').bind(id).first();
    if(!room) reject(404,'소원방을 찾을 수 없어요.');
    const who=visitor.player;
    const now=Date.now();
    const restriction=()=>db.prepare('SELECT until FROM kicks WHERE room=? AND player=?').bind(id,who).first('until');
    if(request.method==='GET') return this.connect(room,visitor,(await restriction())??0,new URL(request.url).searchParams.get('tab'));
    if(room.closed) reject(410,'방장이 닫은 소원방이에요.');
    const data=await request.json();
    if(data.type==='centerpiece'){
      if(room.owner!==visitor.id) reject(403,'방장만 소원 대상을 바꿀 수 있어요.');
      if(!centerpieces.includes(data.centerpiece)) reject(400,'소원 대상을 확인해 주세요.');
      await db.prepare('UPDATE rooms SET centerpiece=? WHERE id=?').bind(data.centerpiece,id).run();
      this.send({type:'centerpiece',centerpiece:data.centerpiece});
      return json({centerpiece:data.centerpiece});
    }
    if(data.type==='theme'){
      if(room.owner!==visitor.id) reject(403,'방장만 배경을 바꿀 수 있어요.');
      if(!themes.includes(data.theme)) reject(400,'배경을 확인해 주세요.');
      await db.prepare('UPDATE rooms SET theme=? WHERE id=?').bind(data.theme,id).run();
      this.send({type:'theme',theme:data.theme});
      return json({theme:data.theme});
    }
    if(data.type==='close'||data.type==='kick'){
      if(room.owner!==visitor.id) reject(403,'방장만 사용할 수 있어요.');
      if(data.type==='close'){
        await db.prepare('UPDATE rooms SET closed=1 WHERE id=?').bind(id).run();
        this.send({type:'closed'});
        for(const member of [...this.players.keys()]) this.depart(member);
      }else{
        if(data.target===who||!this.players.has(data.target)) reject(404,'참가자를 찾을 수 없어요.');
        const until=now+1800000;
        await db.prepare('INSERT OR REPLACE INTO kicks VALUES(?,?,?)').bind(id,data.target,until).run();
        this.send({type:'kicked',until},data.target);
        this.depart(data.target);
      }
      return json({ok:true});
    }
    if(data.type==='leave'){
      this.depart(who);
      return json({ok:true});
    }
    let player=this.players.get(who);
    if(data.type==='join'){
      if((await restriction())>now) reject(403,'잠시 후 다시 입장할 수 있어요.');
      if(!uuid.test(data.tab??'')||![...this.streams].some(stream=>stream.id===who&&stream.tab===data.tab)) reject(409,'실시간 연결 후 다시 입장해 주세요.');
      const nickname=data.nickname===undefined?visitor.nickname:clean(data.nickname,16);
      if(!nickname) reject(400,'닉네임을 입력해 주세요.');
      if(!player&&this.players.size>=seats.length) reject(409,'방이 가득 찼어요. 자리가 나면 다시 입장해 주세요.');
      if(nickname!==visitor.nickname) await db.prepare('UPDATE visitors SET nickname=? WHERE id=?').bind(nickname,visitor.id).run();
      if(!player){
        const occupied=new Set([...this.players.values()].map(member=>member.seat));
        const seat=seats.findIndex((_,index)=>!occupied.has(index));
        player={id:who,action:'idle',position:seats[seat],shirt:colors[seat%colors.length],seat,nickname,chatTabs:new Set()};
        await db.prepare('UPDATE rooms SET visits=visits+1 WHERE id=?').bind(id).run();
        this.players.set(who,player);
        this.startStarClock(player,visitor);
        this.send({type:'hello',...this.publicPlayer(player)});
      }else if(player.nickname!==nickname){
        player.nickname=nickname;
        this.send({type:'nickname',...this.publicPlayer(player)});
      }
      player.chatTabs.add(data.tab);
      return json({player:this.publicPlayer(player),stars:visitor.stars,special:specialStatus(visitor)});
    }
    if(!player) reject(403,'먼저 소원방에 입장해 주세요.');
    if(['chat','history'].includes(data.type)&&!player.chatTabs.has(data.tab)) reject(403,'먼저 소원방에 입장해 주세요.');
    if(data.type==='special-reward'){
      if(!player.chatTabs.has(data.tab)) reject(403,'먼저 소원방에 입장해 주세요.');
      await db.prepare('UPDATE visitors SET special_until=? WHERE id=? AND special_until<=?').bind(now+specialRewardMs,visitor.id,now).run();
      const updated=await db.prepare('SELECT effect_uses,special_until FROM visitors WHERE id=?').bind(visitor.id).first();
      const special=specialStatus(updated,now);
      this.send({type:'special',special},who);
      return json({ok:true,special,noAd:true});
    }
    let tally,stars,special;

    if(data.type==='move'){
      if(!Array.isArray(data.position)||data.position.length!==2||!data.position.every(Number.isFinite)) reject(400,'이동 위치가 올바르지 않아요.');
      player.position=[clamp(data.position[0],.10,.90),clamp(data.position[1],.22,.88)];
    }else if(data.type==='tap'){
      if(!actions.includes(data.action)||typeof data.event!=='string'||!uuid.test(data.event)) reject(400,'액션을 확인해 주세요.');
      const [insert,updated,guest]=await db.batch([
        db.prepare('INSERT OR IGNORE INTO taps VALUES(?,?,?,?,?)').bind(id,who,data.event,data.action,now),
        db.prepare('SELECT pray,bow,thumb,dab FROM rooms WHERE id=?').bind(id),
        db.prepare('SELECT stars FROM visitors WHERE id=?').bind(visitor.id)
      ]);
      stars=guest.results[0].stars;
      if(!insert.meta.changes) return json({ok:true,stars});
      tally=scores(updated.results[0]);
      player.action=data.action;
    }else if(data.type==='history'){
      const before=data.before===undefined?Number.MAX_SAFE_INTEGER:data.before;
      if(!Number.isSafeInteger(before)||before<=0) reject(400,'채팅 조회 위치를 확인해 주세요.');
      await db.prepare('DELETE FROM room_chat WHERE room=? AND created<=?').bind(id,now-chatRetentionMs).run();
      const {results}=await db.prepare('SELECT seq,player AS id,nickname,message,created FROM room_chat WHERE room=? AND created>? AND seq<? ORDER BY seq DESC LIMIT ?').bind(id,now-chatRetentionMs,before,chatPageSize+1).all();
      const messages=results.slice(0,chatPageSize);
      const nextBefore=messages.at(-1)?.seq??null;
      return json({messages:messages.reverse(),hasMore:results.length>chatPageSize,nextBefore,now});
    }else if(data.type==='chat'){
      const message=clean(data.message,48);
      if(!message||typeof data.event!=='string'||!uuid.test(data.event)) reject(400,'메시지를 확인해 주세요.');
      await db.prepare('DELETE FROM room_chat WHERE room=? AND created<=?').bind(id,now-chatRetentionMs).run();
      const find=db.prepare('SELECT seq,player AS id,nickname,message,created FROM room_chat WHERE room=? AND player=? AND event=?').bind(id,who,data.event);
      const existing=await find.first();
      if(existing) return json({entry:existing});
      if(now-(player.lastChat??0)<350) reject(429,'잠깐만요. 메시지를 너무 빠르게 보내고 있어요.');
      await db.prepare('INSERT INTO room_chat(room,player,event,nickname,message,created) VALUES(?,?,?,?,?,?)')
        .bind(id,who,data.event,player.nickname,message,now).run();
      player.lastChat=now;
      const entry=await find.first();
      for(const stream of this.streams){
        this.emit(stream,this.players.get(stream.id)?.chatTabs.has(stream.tab)
          ?{type:'chat',...entry}:{type:'chat-hint',id:who});
      }
      return json({entry});
    }else if(data.type==='nickname'){
      const nickname=clean(data.message,16);
      if(!nickname) reject(400,'닉네임을 입력해 주세요.');
      await db.prepare('UPDATE visitors SET nickname=? WHERE id=?').bind(nickname,visitor.id).run();
      player.nickname=nickname;
    }else if(data.type==='effect'){
      const effect=Object.hasOwn(effects,data.message)?effects[data.message]:null;
      if(!effect) reject(400,'효과를 확인해 주세요.');
      if(player.effect?.until>now) reject(409,'효과가 끝나면 다시 쓸 수 있어요.');
      const result=await db.prepare('UPDATE visitors SET stars=stars-CASE WHEN special_until>? THEN 0 ELSE ? END,effect_uses=effect_uses+1 WHERE id=? AND (special_until>? OR stars>=?) RETURNING stars,effect_uses,special_until')
        .bind(now,effect.cost,visitor.id,now,effect.cost).first();
      if(!result) reject(409,'별이 부족해요.');
      stars=result.stars;
      if(effect.action) player.action=effect.action;
      const enhanced=result.special_until>now;
      const start=Date.now();
      player.effect={id:data.message,start,until:start+(enhanced?enhancedEffectMs[data.message]:effect.ms),enhanced};
      special=specialStatus(result,now);
    }else reject(400,'지원하지 않는 동작이에요.');
    if(stars!==undefined) this.send({type:'wallet',stars,...(special?{special}:{})},who);
    this.send({type:data.type,...this.publicPlayer(player),message:data.message,...(tally?{scores:tally}:{})});
    const milestone=tally&&roomMilestone(tally);
    if(milestone){
      const event={type:'milestone',score:milestone};
      for(const stream of this.streams){
        if(this.players.get(stream.id)?.chatTabs.has(stream.tab)) this.emit(stream,event);
      }
    }
    return json({ok:true,...(stars!==undefined?{stars}:{}),...(special?{special}:{}),
      ...(data.type==='effect'?{effect:player.effect,action:player.action}:{})});
  }
}

