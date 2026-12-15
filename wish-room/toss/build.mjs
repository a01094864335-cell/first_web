import {readFile,writeFile,mkdir,cp,rm} from 'node:fs/promises';
import {build} from 'esbuild';
import {Resvg} from '@resvg/resvg-js';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
await rm('dist',{recursive:true,force:true});await mkdir('dist',{recursive:true});
await cp('../app/assets','dist/assets',{recursive:true});
await cp('../app/pages','dist',{recursive:true});
await build({entryPoints:['platform.mjs'],bundle:true,format:'iife',target:'es2020',outfile:'dist/toss-platform.js',minify:true});
let html=await readFile('../app/index.html','utf8');
function replace(from,to){
  if(!html.includes(from)) throw new Error('Source changed; update Toss adapter: '+from.slice(0,90));
  html=html.replace(from,to);
}
html=html.replace(/<meta name="google-adsense-account"[^>]*>/g,'');
replace('initial-scale=1,viewport-fit=cover','initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover');
replace('<main class="home">','<p id="toss-status" role="status" style="padding:24px;text-align:center">소원방을 준비하고 있어요…</p>\n<main class="home" hidden>');
replace('</style>',await readFile('toss.css','utf8')+'\n</style>');
replace('<script>\nconst motionArt','<script src="/toss-platform.js"></script>\n<script>\n(async()=>{\nawait window.WishToss.ready;\ndocument.getElementById("toss-status").hidden=true;\nconst fetch=window.WishToss.fetch,EventSource=window.WishToss.EventSource,localStorage=window.WishToss.storage;\nconst motionArt');
html=html.replaceAll('이번 주 로또 1등','소중한 사람들의 행복');
html=html.replaceAll('광고보고 ','무료 체험 · ').replaceAll('광고 보고 강화','특별 동작 무료 체험');
replace('지금 볼 수 있는 광고가 없어서\\n3분 혜택을 그냥 드려요.','출시 기념으로\\n3분 혜택을 무료로 드려요.');
replace("document.querySelector('.invite').addEventListener('click',()=>{\n  roomMenu.open=false;\n  inviteInput.value=roomUrl(roomId,roomTitle);\n  copyNote.textContent='';\n  inviteSheet.showModal();\n});", "document.querySelector('.invite').addEventListener('click',()=>{roomMenu.open=false;void shareTossRoom();});");
replace("mute.textContent=muted.has(id)?'채팅 보기':'채팅 숨기기';", "mute.textContent=muted.has(id)?'차단 해제':'대화 차단';");
replace("mute.addEventListener('click',()=>{", "mute.addEventListener('click',async()=>{\n      mute.disabled=true;\n      try{await command({type:muted.has(id)?'unblock':'block',target:id});}catch(error){report(error);mute.disabled=false;return;}");
replace('    row.append(mute);', "    row.append(mute);\n    const reportButton=document.createElement('button');reportButton.textContent='신고';reportButton.onclick=()=>openSafetyReport(id,player[4]);row.append(reportButton);");
replace('    selfId=data.self;', '    selfId=data.self;\n    muted.clear();for(const id of data.blocked||[])muted.add(id);');
replace('      row.append(pack);', "      row.append(pack);\n      if(entry.id!==selfId){const button=document.createElement('button');button.className='chat-report';button.textContent='신고';button.setAttribute('aria-label',entry.nickname+' 님의 대화 신고');button.onclick=()=>openSafetyReport(entry.id,entry.nickname,entry.seq);row.append(button);}");
replace('milestoneTimer=setTimeout(stopMilestone,5000);','milestoneTimer=setTimeout(()=>{stopMilestone();offerTossMilestoneShare(score);},5000);');
replace('  chat.hidden=!entering;', '  chat.hidden=!entering;\n  if(!entering) hideTossMilestoneShare();');
replace("  document.querySelector('.room').hidden=!id;", "  document.querySelector('.room').hidden=!id;\n  refreshTossRecentRoom();");
replace('readRoute();\n</script>',(await readFile('addon.js','utf8'))+'\nreadRoute();\n})().catch(()=>window.WishToss.fail());\n</script>');
await writeFile('dist/index.html',html);
for(const page of ['about','guide','contact','privacy']){
  const file='dist/'+page+'.html';let text=await readFile(file,'utf8');
  text=text.replace(/<meta name="google-adsense-account"[^>]*>/g,'');
  if(page==='privacy') text=await readFile('privacy.html','utf8');
  text=text.replaceAll('광고보고…','무료 체험').replaceAll('광고보고','무료 체험').replaceAll('광고 보고','무료 체험');
  await writeFile(file,text);
}
await cp('terms.html','dist/terms.html');
await cp('logo.svg','dist/logo.svg');
await writeFile('logo.png',new Resvg(await readFile('logo.svg','utf8')).render().asPng());
await cp('logo.png','dist/logo.png');
console.log('Toss web bundle prepared.');
