// Local UI testing only. Never included by build.mjs or uploaded in a .ait file.
export const User={getAnonymousKey:async()=>({type:'HASH',hash:'local-preview'})};
export const Storage={getItem:async key=>localStorage.getItem(key),setItem:async(key,value)=>localStorage.setItem(key,value)};
export const Share={createLink:async({path})=>path,sendMessage:async({message})=>alert('미리보기 공유: '+message)};
export const Screen={close:async()=>alert('미리보기: 앱 닫기')};
export const SafeArea={get:()=>({top:0,bottom:0,left:0,right:0}),subscribe:()=>()=>{}};
export const Environment={initialURL:location.href};
export const graniteEvent={addEventListener:()=>()=>{}};
