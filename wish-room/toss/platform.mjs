import {User,Storage,Share,Screen,SafeArea,Environment,graniteEvent} from '@apps-in-toss/web-framework';
import {makeEventSource} from './transport.mjs';
const apiOrigin='https://wish-room.com';
const nativeFetch=window.fetch.bind(window);
let state={},storageKey,writeQueue=Promise.resolve();
const persist=()=>{
  const value=JSON.stringify(state);
  writeQueue=writeQueue.catch(()=>{}).then(()=>Storage.setItem(storageKey,value));
  return writeQueue;
};
const platform=window.WishToss={
  storage:{
    getItem:key=>state.preferences?.[key]??null,
    setItem(key,value){state.preferences??={};state.preferences[key]=String(value);void persist().catch(()=>platform.warn('기록을 저장하지 못했어요. 다시 접속하면 일부 설정이 초기화될 수 있어요.'));}
  },
  async fetch(path,options={}){
    const url=new URL(path,location.href);
    if(!url.pathname.startsWith('/api/')) return nativeFetch(path,options);
    const headers=new Headers(options.headers);headers.set('Authorization','Bearer '+state.token);
    return nativeFetch(apiOrigin+url.pathname+url.search,{...options,headers,credentials:'omit'});
  },
  async share(id,title,caption){
    const path='intoss://wish-room?'+new URLSearchParams({room:id,wish:title});
    const link=await Share.createLink({path});
    await Share.sendMessage({message:title+' — '+caption+'\n'+link});
  },
  setNavigation(back,home){
    graniteEvent.addEventListener('backEvent',{onEvent:back});
    graniteEvent.addEventListener('homeEvent',{onEvent:home});
  },
  close:()=>Screen.close(),
  warn(message){const el=document.getElementById('toss-status');el.hidden=false;el.textContent=message;},
  fail(){
    const el=document.getElementById('toss-status');el.hidden=false;
    el.textContent='소원방을 시작하지 못했어요. 토스 앱을 최신 버전으로 업데이트하고 다시 시도해 주세요. ';
    const button=document.createElement('button');button.textContent='다시 시도';button.onclick=()=>location.reload();el.append(button);
  }
};
platform.EventSource=makeEventSource(platform.fetch);
platform.ready=(async()=>{
  const identity=await User.getAnonymousKey();
  if(identity.type!=='HASH'||!identity.hash) throw new Error('사용자 식별키가 없어요.');
  // The public anonymous key is a local namespace, never an authentication credential.
  storageKey='wish-room:v1:'+identity.hash;
  const saved=await Storage.getItem(storageKey);
  state=saved?JSON.parse(saved):{};
  try{
    const initial=new URL(Environment.initialURL),current=new URL(location.href);
    if(initial.searchParams.has('room')&&!current.searchParams.has('room')&&!current.hash){
      current.searchParams.set('room',initial.searchParams.get('room'));
      current.searchParams.set('wish',initial.searchParams.get('wish')||'소원방');
      history.replaceState(null,'',current.href);
    }
  }catch{}
  if(!state.token){
    const response=await nativeFetch(apiOrigin+'/api/toss/session',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',credentials:'omit',signal:AbortSignal.timeout(15000)});
    if(!response.ok) throw new Error('서버에 연결하지 못했어요.');
    state.token=(await response.json()).token;await persist();
  }
  const update=insets=>document.documentElement.style.setProperty('--toss-safe-bottom',insets.bottom+'px');
  try{update(SafeArea.get());SafeArea.subscribe({onEvent:update});}catch{}
})();
