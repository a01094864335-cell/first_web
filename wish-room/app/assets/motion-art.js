/* Imagegen sprite poses; load each sheet independently and prepare colors off the draw path. */
window.WishMotionArt={create(onReady=()=>{},sources=null,anchors=null){
 const ids=['hearts','wave','rocket','confetti','spotlight'];
 const loaded=new Map(),loading=new Map(),cache=new Map(),queued=new Set(),unavailable=new Set(),jobs=[];
 let metadata=anchors?Promise.resolve(anchors):null,workerScheduled=false;
 const api={has:id=>ids.includes(id)};
 function load(id){
  if(!loading.has(id)){
   metadata??=fetch('/assets/motion-frames.json').then(response=>{
    if(!response.ok)throw Error('Motion metadata unavailable');
    return response.json();
   });
   const img=new Image();
   img.src=sources?.[id]||'/assets/'+id+'-v1.webp';
   loading.set(id,Promise.all([img.decode(),metadata]).then(([,frames])=>{
    const sheet={img,frames:frames[id]};
    if(!Array.isArray(sheet.frames)||sheet.frames.length!==16)throw Error('Motion frames unavailable: '+id);
    loaded.set(id,sheet);
    return sheet;
   }).catch(error=>{console.warn('Using standard pose for '+id,error);return null;}));
  }
  return loading.get(id);
 }
 function schedule(){
  if(workerScheduled||!jobs.length)return;
  workerScheduled=true;
  const work=()=>{
   try{jobs.shift()();}
   finally{workerScheduled=false;schedule();}
  };
  if(window.requestIdleCallback)window.requestIdleCallback(work,{timeout:450});
  else setTimeout(work,0);
 }
 function prepareOne(id,shirt){
  if(!ids.includes(id))return;
  const key=id+shirt;
  if(cache.has(key)||queued.has(key)||unavailable.has(id))return;
  queued.add(key);
  void load(id).then(sheet=>{
   if(!sheet){unavailable.add(id);queued.delete(key);return;}
   jobs.push(()=>{
    try{
     const {img}=sheet,canvas=document.createElement('canvas');
     // Each frame is drawn near avatar size. A smaller tint sheet keeps the per-color cache compact.
     canvas.width=canvas.height=Math.min(512,img.width);
     const c=canvas.getContext('2d');
     c.drawImage(img,0,0,canvas.width,canvas.height);
     const pixels=c.getImageData(0,0,canvas.width,canvas.height);
     const color=[1,3,5].map(i=>parseInt(shirt.slice(i,i+2),16));
     for(let i=0;i<pixels.data.length;i+=4){
      const r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2];
      if(pixels.data[i+3]&&r>105&&b>g+12&&r>g+6&&b>=r){
       const light=(r+g+b)/3-185;
       for(let j=0;j<3;j++)pixels.data[i+j]=color[j]+light;
      }
     }
     c.putImageData(pixels,0,0);
     if(cache.size>=25)cache.delete(cache.keys().next().value);
     cache.set(key,canvas);
     onReady();
    }catch(error){unavailable.add(id);console.warn('Using standard pose for '+id,error);}
    finally{queued.delete(key);}
   });
   schedule();
  });
 }
 api.prepare=(shirt,id)=>{
  if(id)prepareOne(id,shirt);
  else for(const effect of ids)prepareOne(effect,shirt);
 };
 const bowTimes=[.16,.16,.16,.16,.16,.16,.14,.18,.28,.18,.14,.14,.16,.16,.16,.30];
 api.draw=(ctx,id,p,shirt,scale=1)=>{
  const img=cache.get(id+shirt);
  if(!img){prepareOne(id,shirt);return false;}
  const sheet=loaded.get(id);
  let index=Math.min(15,Math.floor(p*16));
  if(id==='wave'){let elapsed=0;const t=(p*8.4)%2.8;index=15;for(let i=0;i<16;i++){elapsed+=bowTimes[i];if(t<elapsed){index=i;break;}}}
  if(id==='rocket')index=p>.2&&p<.76?Math.floor((p-.2)/.56*24)%12:0;
  const f=sheet.frames[index],s=36*scale/f.headWidth,cell=img.width/4,size=sheet.img.width/4*s;
  ctx.save();if(id==='rocket')ctx.rotate(Math.sin(p*Math.PI*8)*.025);if(id==='spotlight')ctx.rotate(Math.sin(p*Math.PI*4)*.015);
  ctx.drawImage(img,index%4*cell,Math.floor(index/4)*cell,cell,cell,-f.headX*s,19-f.bottom*s,size,size);ctx.restore();return true;
 };
 return api;
}};
