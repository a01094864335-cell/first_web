// Fetch-based SSE keeps the session secret out of URLs and works without third-party cookies.
export function makeEventSource(apiFetch){
  return class WishEventSource {
    static CONNECTING=0;static OPEN=1;static CLOSED=2;
    readyState=0;onmessage=null;onerror=null;closed=false;attempt=0;
    constructor(url){this.url=url;queueMicrotask(()=>this.connect());}
    close(){this.closed=true;this.readyState=2;clearTimeout(this.timer);this.controller?.abort();}
    async connect(){
      if(this.closed) return;
      this.controller=new AbortController();
      try{
        const response=await apiFetch(this.url,{signal:this.controller.signal});
        if(!response.ok){
          if([401,403,404,410].includes(response.status)){this.close();this.onerror?.(new Error('연결할 수 없어요.'));return;}
          throw new Error('연결을 다시 시도해요.');
        }
        if(!response.body) throw new Error('실시간 연결을 지원하지 않는 환경이에요.');
        this.readyState=1;this.attempt=0;
        const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='';
        try{
          while(!this.closed){
            const {value,done}=await reader.read();if(done) break;
            buffer+=decoder.decode(value,{stream:true});
            let end;
            while((end=buffer.indexOf('\n\n'))>=0){
              const frame=buffer.slice(0,end);buffer=buffer.slice(end+2);
              const data=frame.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');
              if(data) this.onmessage?.({data});
            }
            if(buffer.length>1000000) throw new Error('응답이 너무 커요.');
          }
        }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
      }catch(error){if(this.closed)return;}
      if(this.closed)return;
      this.readyState=0;this.onerror?.(new Error('연결을 복구하고 있어요.'));
      this.timer=setTimeout(()=>this.connect(),Math.min(30000,1000*2**this.attempt++)+Math.random()*500);
    }
  };
}
