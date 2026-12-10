// Included inside the export's isolated imagegen renderer closure.
const api={loaded:false,durations:Object.fromEntries(Object.entries(studies).map(([id,s])=>[id,s.seconds*1000]))};
api.ready=Promise.all(Object.keys(studies).map(loadSheet)).then(()=>{api.loaded=true;}).catch(error=>{
 document.querySelector('.intro p').textContent='시안 이미지를 불러오지 못했어요. 파일을 다시 열어 주세요.';
 console.error(error);
});
api.draw=(context,id,t,enhanced,active)=>{
 g=context;g.save();
 // Match the original character's head size and ground position for a fair comparison.
 const scale=id==='rocket'?.4:.38,baseline=id==='rocket'?420:360;
 g.translate(180-280*scale,248-baseline*scale);g.scale(scale,scale);
 if(!active){shadow(280,baseline+4);sprite(id,id==='rocket'?0:15,280,baseline,id==='rocket'?100:108);g.restore();return;}
 if(id==='hearts'){
  shadow(280,364);sprite(id,Math.min(15,Math.floor(t/4.8*16)),280,360,108);
  const reach=ease((t-.7)/.5)*(1-ease((t-3.5)/.8));for(let i=0;i<5;i++){const p=(t*.35+i*.19)%1;pinkHeart(240+Math.sin(i*2.3)*65*p,220-p*105,.32+i%2*.12,reach*Math.sin(p*Math.PI)*.65);}
 }else if(id==='wave'){
  const phase=t%2.8,index=poseAt(phase,bowTimes);shadow(280,364);sprite(id,index,280,360,108);
  if(phase>1.2&&phase<2.25){const q=(phase-1.2)/1.05;g.save();g.globalAlpha=(1-q)*.6;g.strokeStyle='#d7b27c';g.lineWidth=3;for(let i=0;i<2;i++){g.beginPath();g.ellipse(280,365,50+q*160+i*15,7+q*40+i*4,0,0,Math.PI*2);g.stroke();}g.restore();}
  g.textAlign='center';g.fillStyle='#a88965';g.font='bold 28px system-ui';g.fillText('그랜절 '+Math.min(3,Math.floor(t/2.8)+1)+' / 3',280,72);
 }else if(id==='rocket'){
  const p=t/4.8,up=ease((p-.12)/.3),down=ease((p-.68)/.23),height=390*up*(1-down);
  let index=0;if(p>.2&&p<.76)index=Math.floor((p-.2)/.56*24)%12;
  shadow(280,424,58-height*.035,1-height*.001);sprite(id,index,280,420-height,100,Math.sin(t*5)*.025*up*(1-down));
 }else if(id==='confetti')drawConfetti(280,t,enhanced);
 else if(id==='spotlight'){
  g.save();g.globalAlpha=.24;g.fillStyle='#e8c982';for(const dx of[-45,0,45]){g.beginPath();g.moveTo(280+dx-9,20);g.lineTo(280+dx+9,20);g.lineTo(377,365);g.lineTo(183,365);g.fill();}g.restore();shadow(280,364);sprite(id,Math.min(15,Math.floor(t/5.4*16)),280,360,108,Math.sin(t*2)*.015);
 }
 g.restore();
};
return api;
