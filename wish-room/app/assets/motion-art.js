/* Imagegen sprite poses; animation timing and participant colors stay client-side. */
window.WishMotionArt={create(onReady=()=>{},sources=null,anchors=null){
 const images={},cache=new Map();let frames=anchors;
 const ids=['hearts','wave','rocket','confetti','spotlight'];
 const api={loaded:false,has:id=>ids.includes(id)};
 api.ready=(async()=>{
  if(!frames){const response=await fetch('/assets/motion-frames.json');if(!response.ok)throw Error('Motion metadata unavailable');frames=await response.json();}
  await Promise.all(ids.map(async id=>{const img=new Image();img.src=sources?.[id]||'/assets/'+id+'-v1.webp';await img.decode();images[id]=img;}));
  api.loaded=true;onReady();
 })().catch(error=>console.warn('Motion art is unavailable; using standard poses.',error));
 function tinted(id,shirt){
  const key=id+shirt;if(cache.has(key))return cache.get(key);
  const img=images[id],canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;const c=canvas.getContext('2d');c.drawImage(img,0,0);
  const pixels=c.getImageData(0,0,canvas.width,canvas.height),rgb=[1,3,5].map(i=>parseInt(shirt.slice(i,i+2),16));
  for(let i=0;i<pixels.data.length;i+=4){const r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2];if(pixels.data[i+3]&&r>105&&b>g+12&&r>g+6&&b>=r){const light=(r+g+b)/3-185;rgb.forEach((v,j)=>pixels.data[i+j]=v+light);}}
  c.putImageData(pixels,0,0);if(cache.size>=8)cache.delete(cache.keys().next().value);cache.set(key,canvas);return canvas;
 }
 const bowTimes=[.16,.16,.16,.16,.16,.16,.14,.18,.28,.18,.14,.14,.16,.16,.16,.30];
 api.draw=(ctx,id,p,shirt,scale=1)=>{
  if(!api.loaded)return false;
  let index=Math.min(15,Math.floor(p*16));
  if(id==='wave'){let elapsed=0;const t=(p*8.4)%2.8;index=15;for(let i=0;i<16;i++){elapsed+=bowTimes[i];if(t<elapsed){index=i;break;}}}
  if(id==='rocket')index=p>.2&&p<.76?Math.floor((p-.2)/.56*24)%12:0;
  const f=frames[id][index],s=36*scale/f.headWidth,img=tinted(id,shirt),cell=img.width/4;
  ctx.save();if(id==='rocket')ctx.rotate(Math.sin(p*Math.PI*8)*.025);if(id==='spotlight')ctx.rotate(Math.sin(p*Math.PI*4)*.015);
  ctx.drawImage(img,index%4*cell,Math.floor(index/4)*cell,cell,cell,-f.headX*s,19-f.bottom*s,cell*s,cell*s);ctx.restore();return true;
 };
 return api;
}};
