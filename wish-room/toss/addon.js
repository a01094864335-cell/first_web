// Appended inside the room application's scope by build.mjs.
const safetySheet=document.createElement('dialog');
safetySheet.innerHTML='<form method="dialog"><h2>이용자 신고</h2><p class="report-target"></p><label>신고 사유<select name="reason"><option>욕설·괴롭힘</option><option>성적·불법 콘텐츠</option><option>개인정보 노출</option><option>스팸·사기</option><option>기타</option></select></label><p>신고 대상과 선택한 대화는 운영자에게 전달돼요. 신고 자료는 최대 30일 보관해요.</p><p class="report-status" role="status"></p><div class="sheet-actions"><button class="report-submit" type="button">신고 접수</button><button type="submit">닫기</button></div></form>';
document.body.append(safetySheet);let reportTarget=null;
function openSafetyReport(target,name,seq){
  reportTarget={target,...(seq===undefined?{}:{seq})};
  safetySheet.querySelector('.report-target').textContent=name+' 님';
  safetySheet.querySelector('.report-status').textContent='';
  safetySheet.querySelector('.report-submit').disabled=false;
  safetySheet.showModal();
}
safetySheet.querySelector('.report-submit').addEventListener('click',async event=>{
  event.target.disabled=true;
  try{
    await command({type:'report',...reportTarget,reason:safetySheet.querySelector('select').value});
    safetySheet.querySelector('.report-status').textContent='신고가 접수됐어요. 운영자가 확인할게요. 참가자 목록에서 대화 차단도 할 수 있어요.';
  }catch(error){safetySheet.querySelector('.report-status').textContent=error.message;event.target.disabled=false;}
});
const policySheet=document.createElement('dialog');
policySheet.innerHTML='<div class="policy-content"></div><div class="sheet-actions"><button type="button">닫기</button></div>';
policySheet.className='policy-sheet';document.body.append(policySheet);
policySheet.querySelector('button').onclick=()=>policySheet.close();
document.querySelector('.site-info nav').insertAdjacentHTML('beforeend','<a href="/terms">이용약관·운영정책</a>');
document.querySelector('.site-info').addEventListener('click',async event=>{
  const link=event.target.closest('a');if(!link)return;
  event.preventDefault();policySheet.showModal();
  const content=policySheet.querySelector('.policy-content');content.textContent='불러오는 중…';
  try{
    const response=await window.fetch(link.getAttribute('href')+'.html');if(!response.ok)throw new Error();
    const doc=new DOMParser().parseFromString(await response.text(),'text/html');
    content.replaceChildren(...doc.querySelector('main').childNodes);
    content.querySelectorAll('a[href="/"]').forEach(a=>a.remove());
    content.querySelectorAll('a[href^="/"]').forEach(a=>a.replaceWith(document.createTextNode(a.textContent)));
  }catch{content.textContent='안내를 불러오지 못했어요. 문의: jiohn123@naver.com';}
});
window.WishToss.setNavigation(()=>{
  const dialog=[...document.querySelectorAll('dialog[open]')].at(-1);
  if(dialog){dialog.close();return;}
  if(roomId){navigateRoom(null);return;}
  void window.WishToss.close();
},()=>{document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());navigateRoom(null);});
