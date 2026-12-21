// Wish Room • E. Draw a seamless two-second pose on a transparent square canvas.
function developer(canvas,mode,time){
 const c=canvas.getContext('2d'),tau=Math.PI*2,t=time%2,u=t*Math.PI,S=Math.sin,C=Math.cos
 const ink='#301b15',cream='#fff0de',pink='#ec7979',hat='#ffe7cf',red='#591c22',gold='#ffcf3d'
 const soft=x=>.5-.5*C(Math.PI*Math.max(0,Math.min(1,x)))
 const hold=soft(t/.35)*soft((2-t)/.35),b=4*S(u*2), typing=mode==='type',sad=mode==='sigh',pray=mode==='wish',point=mode==='point',wave=mode==='wave',think=mode==='think',coffee=mode==='coffee',scratch=mode==='scratch',show=mode==='show',sign=mode==='sign'
 c.save();c.clearRect(0,0,canvas.width,canvas.height);c.scale(canvas.width/560,canvas.height/560);c.translate(24,24)
 c.lineCap=c.lineJoin='round'
 function shape(p,f,s=ink,w=7){if(f){c.fillStyle=f;c.fill(p)}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke(p)}}
 const path=(d,...a)=>shape(new Path2D(d),...a)
 function oval(x,y,r,h,f,s,w){let p=new Path2D;p.ellipse(x,y,r,h,0,0,tau);shape(p,f,s,w)}
 function box(x,y,w,h,r,f,s,l){let p=new Path2D;p.roundRect(x,y,w,h,r);shape(p,f,s,l)}
 function star(x,y,r){let p=new Path2D;for(let i=0;i<10;i++){let a=i*tau/10-tau/4,k=i%2?.55*r:r;p.lineTo(x+C(a)*k,y+S(a)*k)}p.closePath();shape(p,gold,ink,3)}
 function arm(x,y,h,k,m,n){
 let d='M'+x+' '+y+' Q'+h+' '+k+' '+m+' '+n
 path(d,null,ink,54);path(d,null,pink,40);oval(m,n,17,20,cream)
 }
 path('M197 401 Q201 469 220 475 Q255 484 256 461 Q258 484 292 475 Q310 471 315 401Z',cream)
 path('M256 459V412',null)
 c.translate(0,b+hold*(sad?31:pray?9:0))
 path('M178 308 Q148 264 223 260 L308 262 Q365 287 329 311 L337 394 Q339 424 303 423 L211 423 Q172 425 174 396Z',pink)
 path('M185 302 Q207 286 256 305 Q300 283 329 302 M239 308v32 M273 308v32',null,ink,5)
 if(!typing)path('M207 365 Q225 363 229 350 H283 Q291 364 305 365 V396 H207Z',null,'#bc5154',4)
 const sw=hold*(wave||show||point||scratch?1:0)
 let wx=361+sw*(point?94:46+20*S(4*u)),wy=369-sw*(point?105:147+10*C(4*u))
 if(scratch){wx=364+hold*(7+5*S(6*u));wy=374-hold*(183+12*S(6*u))}
 if(!typing&&!pray&&!think&&!coffee&&!sign){
 arm(198,325,143-40*hold*show,364-55*hold*show,172-66*hold*show,382-156*hold*show)
 arm(314,325,377+23*sw,381-78*sw,wx,wy)
 if(point&&hold>.4){let d='M'+(wx+9)+' '+(wy-6)+'l18 -13';path(d,null,ink,24);path(d,null,cream,11)}
 }
 c.save();c.translate(256,278+hold*(sad?34:typing?10:pray?14:0));c.rotate(.014*S(u)+(wave?-.084:point?.068:think?-.14:scratch?-.12:sad?.12:0)*hold);c.translate(-256,-278)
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
 if(typing){
 for(let i of [-1,1])arm(256+i*60,325,256+i*133,363,256+i*50,350+13*i*S(10*u))
 box(204,317,104,71,10,'#d3d1da');star(256,353,18)
 for(let i of [-1,1])oval(256+i*57,362+i*7*S(10*u),16,19,cream)
 }else if(pray){for(let i of [-1,1])arm(256+i*60,327,256+i*100,394,256+i*16,347-hold*46)}
 else if(think){arm(313,330,370,382,200,370);arm(196,330,140,375,244,340-hold*56)}
 else if(coffee){
 arm(197,330,152,362,174,376)
 let y=339-96*hold;arm(316,328,376,345,292,y+31)
 box(273,y+7,30,32,11,cream);box(224,y,60,55,11,'#bc7552');star(254,y+28,14);oval(299,y+26,15,17,cream)
 }else if(sign){
 let y=348-hold*42;box(112,y,288,100,14,cream);box(125,y+12,262,76,8,null,'#eab461',3)
 for(let i of [-1,1])oval(256+i*139,y+50,16,20,cream)
 }
 if((wave||show)&&hold>.5){star(wx+28,wy-42,11+3*S(4*u));if(show)star(65,185,14)}
 c.restore()
}
