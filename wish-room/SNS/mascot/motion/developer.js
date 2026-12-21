// Wish Room • E. Draw a seamless two-second pose on a transparent square canvas.
function developer(canvas,mode,time){
 const c=canvas.getContext('2d'),tau=Math.PI*2,t=time%2,u=t*Math.PI,S=Math.sin,C=Math.cos
 const ink='#301b15',cream='#fff0de',pink='#ec7979',hat='#ffe7cf',red='#591c22',gold='#ffcf3d'
 const soft=x=>.5-.5*C(Math.PI*Math.max(0,Math.min(1,x)))
 const hold=soft(t/.52)*soft((2-t)/.52),b=4*S(u*2), typing=mode==='type',sad=mode==='sigh',pray=mode==='wish',point=mode==='point',wave=mode==='wave',think=mode==='think',coffee=mode==='coffee',scratch=mode==='scratch',show=mode==='show',sign=mode==='sign'
 c.save();c.clearRect(0,0,canvas.width,canvas.height);c.scale(canvas.width/560,canvas.height/560);c.translate(24,24)
 c.lineCap=c.lineJoin='round'
 function shape(p,f,s=ink,w=7){if(f){c.fillStyle=f;c.fill(p)}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke(p)}}
 const path=(d,...a)=>shape(new Path2D(d),...a)
 function oval(x,y,r,h,f,s,w){let p=new Path2D;p.ellipse(x,y,r,h,0,0,tau);shape(p,f,s,w)}
 function box(x,y,w,h,r,f,s,l){let p=new Path2D;p.roundRect(x,y,w,h,r);shape(p,f,s,l)}
 function star(x,y,r){let p=new Path2D;for(let i=0;i<10;i++){let a=i*tau/10-tau/4,k=i%2?.55*r:r;p.lineTo(x+C(a)*k,y+S(a)*k)}p.closePath();shape(p,gold,ink,3)}
 // Compute all joint locations in torso coordinates. Screen right is positive.
 const arms=[]
 for(const side of [-1,1]){
  const shoulder=[256+64*side,322],upper=49,lower=53
  const rad=Math.PI/180
  let a=61*rad, f=116*rad
  function rotateTo(top,bottom){
   a+=(top*rad-a)*hold
   f+=(bottom*rad-f)*hold
  }
  // The elbow stays on the outside. Only bend the joint to reach a prop.
  function grasp(x,y){
   const r=Math.hypot(x,y)
   if(r>upper+lower||r<lower-upper)throw Error('Unreachable wrist')
   a=Math.atan2(y,x)-Math.acos((r*r+upper*upper-lower*lower)/(2*r*upper))
   f=a+Math.acos((r*r-upper*upper-lower*lower)/(2*upper*lower))
  }
  if(show)rotateTo(-17,-48)
  if(side===1){
   if(wave)rotateTo(-5,-75+21*S(4*u))
   if(point)rotateTo(-13,-28)
   if(scratch)rotateTo(0,-105+5*S(6*u))
  }
  if(typing)grasp(-6,43+side*6*S(8*u))
  if(pray)grasp(-47,46-52*hold)
  if(think&&side===-1)grasp(-51,43-72*hold)
  if(coffee&&side===1){a=(32-57*hold)*rad;f=(151+71*hold)*rad}
  if(sign)grasp(69,71-40*hold)
  const elbow=[shoulder[0]+side*upper*C(a),shoulder[1]+upper*S(a)]
  const wrist=[elbow[0]+side*lower*C(f),elbow[1]+lower*S(f)]
  arms.push({shoulder,elbow,wrist,side})
 }
 const sleeve=({shoulder,elbow,wrist},color,width)=>{
  const near=p=>p.map((v,i)=>elbow[i]+(v-elbow[i])*.32)
  const d='M'+shoulder+' L'+near(shoulder)+' Q'+elbow+' '+near(wrist)+' L'+wrist
  path(d,null,color,width)
 }
 function hand({wrist:[x,y],side}){
  oval(x,y,17,19,cream)
  if(side===1&&point&&hold>.01){
   const d='M'+(x+6)+' '+(y-4)+' l'+(24*hold)+' '+(-12*hold)
   path(d,null,ink,22);path(d,null,cream,9)
   oval(x,y,13,15,cream,null)
  }
 }
 path('M197 401 Q201 469 220 475 Q255 484 256 461 Q258 484 292 475 Q310 471 315 401Z',cream)
 path('M256 459V412',null)
 c.translate(0,b+hold*(sad?21:pray?9:0))
 // Outline the whole garment before filling. No stroke may close the sleeve
 // at its root, including when the upper arm rotates above horizontal.
 const body='M182 305 Q153 263 223 260 L292 260 Q356 260 330 305 L336 392 Q340 423 303 423 L211 423 Q172 425 176 392Z'
 path(body,ink,ink,13)
 for(const arm of arms)sleeve(arm,ink,60)
 path(body,pink,null)
 for(const arm of arms)sleeve(arm,pink,47)
 path('M190 300 Q206 292 224 299 M288 299 Q304 292 322 300 M239 308v28 M273 308v28',null,ink,5)
 if(!typing)path('M210 365 Q225 363 229 350 H283 Q291 364 302 365 V396 H210Z',null,'#bc5154',4)
 // Inside fold from the armpit to the cuff. The other edge stays open at the shoulder.
 for(const {shoulder:[x,y],elbow:[ex,ey],wrist:[wx,wy],side} of arms){
  const ax=(ex-x)/49,ay=(ey-y)/49
  const fx=(wx-ex)/53,fy=(wy-ey)/53
  const down=Math.min(1,Math.max(0,(ay-.08)*2))
  if(down>0){
   const sx=x+ax*21-side*ay*24,sy=y+ay*21+side*ax*24
   const mx=x+ax*39-side*ay*24,my=y+ay*39+side*ax*24
   c.save();c.globalAlpha=down
   path('M'+sx+' '+sy+' L'+mx+' '+my,null,ink,5)
   c.restore()
  }
  if((wx-x)*side<14&&!pray&&!(think&&side===-1)&&!(coffee&&side===1)){
   const amt=Math.min(1,Math.max(0,(14-(wx-x)*side)/13))
   const px=ex-side*fy*24,py=ey+side*fx*24
   const qx=wx-side*fy*24,qy=wy+side*fx*24
   c.save();c.globalAlpha=amt
   path('M'+(px+fx*10)+' '+(py+fy*10)+' L'+qx+' '+qy,null,ink,5)
   c.restore()
  }
 }
 c.save();c.translate(256,278+hold*(sad?21:typing?10:pray?14:0));c.rotate(.014*S(u)+(wave?-.084:point?.068:think?-.14:scratch?.095:sad?.12:0)*hold);c.translate(-256,-278)
 c.save();c.translate(256,62);c.rotate(.1*S(u*3)*hold);c.translate(-256,-62)
 for(let i=0;i<2;i++){for(let j=0;j<16;j++)oval(256+28*C(tau*j/16),48+20*S(tau*j/16),i?10:16,i?10:16, i?hat:ink,null);oval(256,48,31,22,hat,null)}
 c.restore()
 oval(256,193,110,96,cream)
 const cap='M145 182 C121 171 133 130 150 117 C183 36 328 36 361 117 C387 137 384 171 367 182 C336 107 176 107 145 182Z'
 path(cap,hat);c.save();c.clip(new Path2D(cap))
 for(let i=-5;i<=5;i++){let x=256+i*26;path('M'+(256+i*16)+' 44 Q'+(x+i*6)+' 94 '+x+' 180',null,'#d9ab91',3.6)}
 c.restore();path('M149 119 C199 76 312 76 363 119',null,ink,5)
 const blink=Math.pow(Math.max(0,C(u-4.3)),150)
 for(let i of [-1,1]){
 let x=256+i*47
 oval(x,201,32,32,'#fff4e599',red,6)
 let xx=256+i*36+hold*(point?7:think?-5:0),yy=202+hold*(typing?9:think?-8:sad?7:0)
 if((pray||sad)&&hold>.6)path('M'+(xx-8)+' '+yy+'q8 8 16 0',null,ink,5)
 else oval(xx,yy,6.4,6.8-5*blink,ink,null)
 }
 path('M241 201Q256 194 271 201',null,red,6)
 if(sad||think)path('M248 232q7 -4 15 0',null,ink,5)
 else if((point||show)&&hold>.6)oval(256,231,7,5+4*S(u*6),red,ink,3)
 else path('M247 229q8 10 17 0',null,ink,5)
 c.restore()
 // The folded forearm passes in front of the chest and chin.
 for(const {elbow:[x,y],wrist:[wx,wy],side} of arms){
  if(!(pray||(think&&side===-1)||(coffee&&side===1)))continue
  const dx=(wx-x)/53,dy=(wy-y)/53
  const d='M'+(x+12*dx)+' '+(y+12*dy)+' L'+(wx-10*dx)+' '+(wy-10*dy)
  c.save();c.lineCap='butt'
  path(d,null,ink,53)
  c.lineCap='round'
  path(d,null,pink,42);oval(wx,wy,21,21,pink,null)
  c.restore()
 }
 if(typing){
  box(204,317,104,71,10,'#d3d1da');star(256,353,18)
 }else if(coffee){
  const [x,y]=arms[1].wrist
  box(x-38,y-21,44,34,10,cream)
  box(x-90,y-36,60,55,11,'#bc7552')
  star(x-60,y-8,14)
 }else if(sign){
  const y=arms[0].wrist[1]-50
  box(123,y,266,100,14,cream);box(135,y+12,242,76,8,null,'#eab461',3)
 }
 arms.forEach(hand)
 c.restore()
 return arms
}
