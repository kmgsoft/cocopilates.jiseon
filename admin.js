import {FIELDS,GUARDIAN,toText,toKst} from './fields.js';
import {isLive,listMembers,deleteMember,watchLogin,login,logout} from './store.js';
const $=i=>document.getElementById(i);
let members=[], current=null, armed=false, session=0, oldOnly=false, noticed=false;
// 글자만 담은 화면 요소 생성 (입력값이 코드로 실행되지 않게 함)
function el(tag,text,cls){ const n=document.createElement(tag); if(text!=null) n.textContent=text; if(cls) n.className=cls; return n; }
// 서류를 쓴 지 1년이 지났는지 확인
function isOld(m){ const d=new Date(m.createdAt); d.setFullYear(d.getFullYear()+1); return d<=new Date(); }
// 이름·연락처 검색 결과 (1년 지난 서류만 보기 포함)
function filtered(){
const q=$('q').value.trim().toLowerCase(), n=q.replace(/\D/g,'');
return members.filter(m=>(!oldOnly||isOld(m))&&(!q||toText(m.name).toLowerCase().includes(q)||(n&&toText(m.phone).replace(/\D/g,'').includes(n))));
}
// 회원 목록 그리기
function draw(){
const rows=filtered(); $('count').textContent=`${rows.length}명`; $('xlsx').disabled=!rows.length;
$('old').textContent=oldOnly?'전체 회원 보기':`1년 지난 서류 보기 (${members.filter(isOld).length}명)`; $('old').setAttribute('aria-pressed',oldOnly);
$('list').replaceChildren(...rows.map(m=>{ const b=el('button',null,'row'); b.type='button'; b.append(el('strong',toText(m.name)),el('span',toText(m.phone)),el('span',toText(m.goals)||'목적 미선택','goal'),el('time',toKst(m.createdAt))); b.onclick=()=>open(m); return b; }));
$('empty').hidden=!!rows.length; $('empty').textContent=members.length?(oldOnly&&!$('q').value.trim()?'1년 지난 서류가 없습니다.':'검색 결과가 없습니다.'):'아직 저장된 서류가 없습니다.';
}
// 1년 지난 서류만 보기와 전체 보기를 전환
function showOld(on){ oldOnly=on; $('q').value=''; draw(); scrollTo(0,0); }
// 로그인하고 처음 목록을 불러왔을 때 1년 지난 서류가 있으면 알림을 띄움
function notifyOld(){ if(noticed) return; noticed=true; const n=members.filter(isOld).length; if(!n) return; $('nText').textContent=`${n}명의 서류가 쓴 지 1년이 지났습니다. 그만둔 회원이면 삭제해주세요.`; $('notice').showModal(); }
// 보호자 서명 이미지 (PNG 그림 데이터만 표시)
function signView(v){
if(!v) return []; const d=el('dd'); if(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(v)){ const i=el('img',null,'signimg'); i.alt='보호자 서명'; i.src=v; d.append(i); } else d.textContent='서명을 표시할 수 없습니다.';
return [el('dt','보호자 서명'),d];
}
// 회원 한 명의 서류 상세 보기
function open(m){
current=m; disarm(); $('dName').textContent=toText(m.name);
$('dBody').replaceChildren(...FIELDS.filter(f=>f.key!=='name'&&!(f.female&&m.gender==='남')&&!(GUARDIAN.includes(f.key)&&!m[f.key])).flatMap(f=>[el('dt',f.label),el('dd',toText(m[f.key])||'-')]),...signView(m.guardianSign),el('dt','저장 시각'),el('dd',toKst(m.createdAt)));
$('detail').showModal();
}
// 삭제 버튼을 처음 상태로 되돌림
function disarm(){ armed=false; $('del').textContent='삭제'; $('dMsg').textContent=''; }
// 두 번 눌러야 삭제되고, 삭제하면 되돌릴 수 없음
async function remove(){
if(!armed){ armed=true; $('del').textContent='한 번 더 누르면 완전히 삭제'; return; }
const m=current; $('del').disabled=true;
try{ await deleteMember(m.id); members=members.filter(x=>x.id!==m.id); $('detail').close(); draw(); }
catch(e){ console.error(e); disarm(); $('dMsg').textContent='삭제하지 못했습니다. 인터넷을 확인하세요.'; }
finally{ $('del').disabled=false; }
}
// 목록 새로 불러오기 (그 사이 로그아웃했으면 결과를 버림)
async function refresh(){
const s=session; $('msg').textContent='불러오는 중…'; $('reload').disabled=true;
try{ const r=await listMembers(); if(s!==session) return; members=r; $('msg').textContent=''; draw(); notifyOld(); }
catch(e){ if(s!==session) return; console.error(e); $('msg').textContent=/permission/.test(e?.code||'')?'이 구글 계정은 관리자로 등록되어 있지 않습니다.':'불러오지 못했습니다. 인터넷을 확인하고 새로고침을 누르세요.'; }
finally{ $('reload').disabled=false; }
}
// 지금 보이는 목록을 엑셀 파일로 저장
function exportXlsx(){
try{
const head=[...FIELDS.map(f=>f.label),'저장 시각'], rows=filtered().map(m=>[...FIELDS.map(f=>toText(m[f.key])),toKst(m.createdAt)]);
const ws=XLSX.utils.aoa_to_sheet([head,...rows]); ws['!cols']=head.map((h,i)=>({wch:Math.min(40,Math.max(h.length*2,...rows.map(r=>r[i].length*1.6))+2)})); ws['!autofilter']={ref:ws['!ref']};
const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,'회원'); const d=new Date();
XLSX.writeFile(wb,`코코필라테스_회원_${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}.xlsx`);
}catch(e){ console.error(e); $('msg').textContent='엑셀 파일을 만들지 못했습니다.'; }
}
// 로그인 상태에 맞춰 화면 전환, 로그아웃하면 회원 정보를 화면에서 지움
function onLogin(user){
session++; members=[]; current=null; oldOnly=noticed=false; if($('notice').open) $('notice').close(); $('q').value=''; $('list').replaceChildren(); $('dBody').replaceChildren(); $('dName').textContent=''; if($('detail').open) $('detail').close();
$('login').hidden=!!user; $('panel').hidden=!user; $('who').textContent=user?.email||''; if(user) refresh();
}
// 구글 로그인 창 열기
async function doLogin(){ $('lMsg').textContent=''; try{ await login(); }catch(e){ console.error(e); $('lMsg').textContent='로그인하지 못했습니다. 다시 눌러주세요.'; } }
$('q').addEventListener('input',draw); $('reload').onclick=refresh; $('xlsx').onclick=exportXlsx; $('del').onclick=remove;
$('close').onclick=()=>$('detail').close(); $('loginBtn').onclick=doLogin; $('logout').onclick=()=>logout().catch(console.error);
$('old').onclick=()=>showOld(!oldOnly); $('nShow').onclick=()=>{ $('notice').close(); showOld(true); }; $('nLater').onclick=()=>$('notice').close();
$('test').hidden=isLive; $('logout').hidden=!isLive;
watchLogin(onLogin).catch(e=>{ console.error(e); $('login').hidden=false; $('lMsg').textContent='서버에 연결하지 못했습니다. 인터넷을 확인하고 페이지를 다시 여세요.'; });
