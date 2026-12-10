import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

// Export the production renderer and embedded atlas, without room/network code.
const here=path.dirname(fileURLToPath(import.meta.url));
const assetDir=path.join(here,"../app/assets");
const artScript=await readFile(path.join(assetDir,"motion-art.js"),"utf8");
const artFrames=await readFile(path.join(assetDir,"motion-frames.json"),"utf8");
const artImages=Object.fromEntries(await Promise.all(["hearts","wave","rocket","confetti","spotlight"].map(async id=>[id,"data:image/webp;base64,"+(await readFile(path.join(assetDir,id+"-v1.webp"))).toString("base64")])));
const diagonalData='data:image/png;base64,'+(await readFile(path.join(assetDir,'diagonal-walk-v1.png'))).toString('base64');
const source=(await readFile(path.join(here,'../app/index.html'),'utf8')).replace('/assets/diagonal-walk-v1.png',diagonalData);
function section(from,to){
  const start=source.indexOf(from),end=source.indexOf(to,start);
  if(start<0||end<0)throw new Error('Renderer export marker missing: '+from);
  return source.slice(start,end);
}
const renderer=[
  section('const diagonalRows=','const moveTip='),
  section('function oval(','const beats='),
  section('const catalog=','const special='),
  section('function smooth(value)','function updatePower('),
  section('function drawHeart(','const demoEffects=')
].join('\n');
const descriptions={
  hearts:['하트 퐁퐁','작은 하트가 떠올라요','손끝을 교차해 손하트를 보내요'],
  wave:['소원 파동','고개를 숙여 절하고 파동을 보내요','물구나무 그랜절을 세 번 해요'],
  echo:['분신술','양옆에 두 분신이 나타나요','여덟 분신이 원을 그리며 등장해요'],
  giant:['거대화','세 번 커져 약 두 배가 돼요','약 세 배로 커지고 별빛이 감싸요'],
  rain:['별비','주변에 작은 별이 내려요','유성우 속에서 기도하며 통통 뛰어요'],
  rocket:['따봉 로켓','따봉과 함께 위로 솟아요','발밑 불꽃과 함께 빙글빙글 돌아요'],
  confetti:['축하 폭죽','양팔을 벌려 작은 폭죽을 터뜨려요','양팔을 활짝! 큰 점프와 폭죽 피날레'],
  spotlight:['주인공 조명','한 줄기 조명이 따라와요','왕관을 쓰고 빨간 망토를 펄럭여요'],
  halo:['별 고리','작은 별 고리가 돌아요','몸을 돌리며 두 궤도의 별을 둘러요'],
  trail:['별 발자국','걸어간 자리에 짧은 별 흔적','크고 다채로운 별이 더 오래 남아요']
};
const cards=Object.entries(descriptions).map(([id,[title,normal,special]],i)=>`
<article data-effect="${id}"><header><div><small>${String(i+1).padStart(2,'0')} / 10</small><h2>${title}</h2></div><button class="replay" aria-label="${title} 다시 재생">↻ 다시</button></header>
<div class="pair"><section><h3>기존 <span class="duration"></span></h3><canvas width="360" height="300" aria-label="${title} 기존 모션"></canvas><p>${normal}</p></section><section><h3>강화 <span class="duration"></span></h3><canvas width="360" height="300" aria-label="${title} 강화 모션"></canvas><p>${special}</p></section></div>
<footer><input type="range" min="0" max="1000" value="0" aria-label="${title} 재생 위치"><output></output></footer></article>`).join('');
const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>소원방 · 기존 / 강화 모션 비교</title>
<style>
:root{color-scheme:light;font-family:ui-rounded,-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif;color:#473c32;background:#f6f2e8}*{box-sizing:border-box}body{margin:0}.intro,.toolbar,main,.notes{max-width:1160px;margin:auto}.intro{padding:42px 24px 24px}.eyebrow{font-size:12px;letter-spacing:.15em;color:#96774a}h1{font-size:clamp(25px,4vw,38px);letter-spacing:-.05em;margin:10px 0}p{line-height:1.6}.intro p{color:#857565;margin:8px 0 0;font-size:14px}.toolbar{position:sticky;top:0;z-index:2;padding:12px 24px;background:#f6f2e8ee;backdrop-filter:blur(12px);display:flex;gap:8px;align-items:center;border-bottom:1px solid #dfd5c4}button,select{font:inherit;color:inherit;border:1px solid #d5c7b2;background:#fffaf0;border-radius:9px;padding:9px 12px;cursor:pointer}button:hover{background:#eee3ce}button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #8b7057;outline-offset:3px}#play{background:#72563c;color:#fff9e9;min-width:100px}.toolbar label{margin-left:auto;font-size:12px}main{padding:24px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}article{background:#fffdf7;border:1px solid #dcd1bd;border-radius:18px;overflow:hidden;box-shadow:0 3px 12px #6b503208}article header{display:flex;align-items:center;justify-content:space-between;padding:18px 20px 12px}small{font-size:10px;color:#a38e70;letter-spacing:.12em}h2{font-size:20px;margin:3px 0 0;letter-spacing:-.04em}.replay{font-size:12px;padding:6px 9px}.pair{display:grid;grid-template-columns:1fr 1fr}.pair section+section{border-left:1px solid #e5dccd;background:#fcf4e6}h3{font-size:12px;margin:0;padding:10px 16px;color:#8f7f68}.pair section+section h3{color:#946136}h3 span{float:right;font-weight:400;font-size:11px}canvas{width:100%;height:auto;display:block}.pair p{font-size:12px;padding:0 14px;min-height:39px;margin:0 0 12px;word-break:keep-all}footer{padding:10px 16px;border-top:1px solid #ebe2d3;display:flex;gap:12px;align-items:center}input{width:100%;accent-color:#9c7551;cursor:pointer}output{font-size:11px;color:#8d7c66;min-width:72px;text-align:right;font-variant-numeric:tabular-nums}.notes{padding:0 24px 36px;font-size:12px;color:#8d7c66}.notes a{color:inherit}@media(max-width:760px){main{grid-template-columns:1fr;padding:14px;gap:14px}.intro{padding:28px 18px 18px}.toolbar{padding:10px 14px;gap:6px}.toolbar label{font-size:0}button,select{font-size:12px;padding:9px}.pair p{font-size:11px}.notes{padding:0 18px 24px}}
</style><div class="intro"><span class="eyebrow">WISH ROOM / MOTION STUDY</span><h1>같은 별효과, 더 특별한 동작</h1><p>왼쪽은 기존 · 오른쪽은 강화. 10가지 효과를 같은 시점에 시작해 비교해 보세요.<br>손하트·그랜절·로켓·폭죽·왕관과 망토에 이미지젠 수정 시안을 반영했어요. 폭죽은 양쪽 모두 새 동작이에요.</p></div>
<div class="toolbar"><button id="play">일시 정지</button><button id="restart">전체 다시</button><label>재생 속도 <select id="speed" aria-label="재생 속도"><option value="0.5">0.5× 느리게</option><option value="1" selected>1× 원래 속도</option><option value="1.5">1.5× 빠르게</option></select></label></div><main>${cards}</main>
<div class="notes">효과마다 지속 시간이 달라 먼저 끝난 쪽은 잠시 쉬어요. 슬라이더로 원하는 순간을 멈춰 볼 수 있어요.<br>실제 앱과 동일한 모션을 비교하는 문서입니다. 인터넷 연결이나 방 입장 없이 열 수 있어요. 자세 참고: <a href="https://tenor.com/view/kayla-headstand-gif-25835318" target="_blank" rel="noopener">물구나무 GIF</a> · <a href="https://timesofindia.indiatimes.com/life-style/relationships/web-stories/19-korean-things-to-do-to-impress-your-love-interest/photostory/98756316.cms" target="_blank" rel="noopener">손하트 일러스트</a></div>
<script>
let ctx,mine,poseStart=0,ownHit=null,measuredNickname='',measuredNicknameWidth=0;
const ink='#292820',currentTheme='paper',walkSteps=[1,0,2,0],beats=[100,620,1140],boostDuration=8000;
const effects=new Map(),boosts=new Map(),destinations=new Map(),facings=new Map();
const reducedMotion={matches:false};
function requestRoomFrame(){}
${artScript}
const motionArt=window.WishMotionArt.create(()=>{},${JSON.stringify(artImages)},${artFrames});
${renderer}
motionArt.prepare('#b4a1d6');
const cards=[...document.querySelectorAll('article')].map(el=>{
 const id=el.dataset.effect,normal=catalog[id].ms,enhanced=enhancedEffectMs[id];
 const state={el,id,elapsed:0,span:Math.max(normal,enhanced)+900,range:el.querySelector('input'),output:el.querySelector('output'),panes:[...el.querySelectorAll('canvas')].map((canvas,i)=>({canvas,player:[.5,.76,'#b4a1d6','idle'],enhanced:!!i,duration:i?enhanced:normal,trail:[]}))};
 el.querySelectorAll('.duration').forEach((label,i)=>label.textContent=(i?enhanced:normal)/1000+'초');
 el.querySelector('.replay').onclick=()=>{state.elapsed=0;state.panes.forEach(p=>p.trail=[]);playing=true;updatePlay();};
 state.range.oninput=()=>{playing=false;updatePlay();state.elapsed=Number(state.range.value)/1000*state.span;state.panes.forEach(p=>p.trail=[]);render(state);};
 return state;
});
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,speed=1,last=performance.now();
const play=document.querySelector('#play');
function updatePlay(){play.textContent=playing?'일시 정지':'전체 재생';play.setAttribute('aria-pressed',String(playing));}
play.onclick=()=>{playing=!playing;updatePlay();};
document.querySelector('#restart').onclick=()=>{cards.forEach(c=>{c.elapsed=0;c.panes.forEach(p=>p.trail=[]);});playing=true;updatePlay();};
document.querySelector('#speed').onchange=e=>speed=Number(e.target.value);
function render(state){
 if(!atlas.complete||!atlas.naturalWidth)return;
 for(const pane of state.panes){
  const {canvas,player,enhanced,duration}=pane,ms=state.elapsed,active=ms<duration;
  ctx=canvas.getContext('2d');ctx.clearRect(0,0,360,300);mine=player;poseStart=0;
  effects.clear();boosts.clear();destinations.clear();facings.clear();
  player[0]=.5;player[3]=active?(catalog[state.id].action||'idle'):'idle';
  if(active){
   if(state.id!=='giant'||enhanced)effects.set(player,{id:state.id,start:0,enhanced,duration,trail:pane.trail});
   if(state.id==='giant')boosts.set(player,0);
   if(state.id==='trail'){
    player[0]=.5-Math.cos(ms/900)*.26;destinations.set(player,[.8,.76]);facings.set(player,Math.sin(ms/900)>=0?'right':'left');
    // Reconstruct the same path when scrubbing, so a paused frame retains footprints.
    pane.trail.length=0;const step=enhanced?65:95,retention=enhanced?1500:700;
    for(let at=Math.max(0,Math.ceil((ms-retention)/step)*step);at<=ms;at+=step)pane.trail.push({x:(.5-Math.cos(at/900)*.26)*360,y:.76*300,at});
   }
  }
  ctx.strokeStyle='#ded3bc';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(24,249);ctx.lineTo(336,249);ctx.stroke();
  const [x,y,scale]=placement(player,ms,360,300,1.1);
  drawBoostEffects(ms,360,300,1.1);paintEffect(player,x,y,1.1,ms,ms/1000);character(x,y,1.1,player,ms/1000,scale);
  if(!active){ctx.font='11px system-ui';ctx.fillStyle='#9f8d76';ctx.textAlign='center';ctx.fillText('다음 동작을 기다려요',180,286);}
 }
 state.range.value=String(Math.round(state.elapsed/state.span*1000));state.output.textContent=(state.elapsed/1000).toFixed(1)+' / '+(state.span/1000).toFixed(1)+'초';
}
function tick(now){const delta=Math.min(100,now-last);last=now;for(const state of cards){if(playing){state.elapsed+=delta*speed;if(state.elapsed>=state.span){state.elapsed%=state.span;state.panes.forEach(p=>p.trail=[]);}}render(state);}requestAnimationFrame(tick);}
updatePlay();requestAnimationFrame(tick);
</script></html>`;
const output=path.resolve(process.argv[2]||path.join(here,'../../../outputs/motion-comparison.html'));
await mkdir(path.dirname(output),{recursive:true});await writeFile(output,html);console.log(output);
