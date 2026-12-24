import {FIELDS,HEALTH,GUARDIAN,AGREE_VERSION} from './fields.js';
import {saveMember,isLive} from './store.js';
const form=document.getElementById('form'), msg=document.getElementById('msg'), btn=document.getElementById('save'), done=document.getElementById('done');
const minor=document.getElementById('minor'), pad=document.getElementById('signPad'), pen=pad.getContext('2d');
const REQUIRED=['name','gender','phone','agree','agreeHealth'];
let id='', createdAt='', dirty=false, saving=false, doneTimer=0, penId=null, penAt=null, ink=0;
// 중복되지 않는 회원 서류 번호 생성
function newId(){ return [...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join(''); }
// 다음 회원을 위해 화면을 빈 서류로 되돌림
function reset(){
form.reset(); id=newId(); createdAt=''; dirty=false; msg.textContent='';
form.querySelectorAll('.bad').forEach(e=>e.classList.remove('bad'));
const d=new Date(); form.elements.month.value=d.getMonth()+1; form.elements.day.value=d.getDate();
syncLocks(); clearSign(); syncMinor(); scrollTo(0,0);
}
// 남성이면 여성회원 칸을, 건강정보 미동의면 건강정보 칸을 잠금
function syncLocks(){
const no=form.elements.agreeHealth.value==='미동의';
document.getElementById('female').disabled = no||form.elements.gender.value==='남'; document.getElementById('inbody').disabled = document.getElementById('pain').disabled = no;
}
// 만 14세 미만인지 확인
function underAge(v){ const [y,m,d]=v.split('-').map(Number); return new Date(y+14,m-1,d)>new Date(); }
// 보호자 칸을 열고 닫음. 생년월일을 다 적었으면 나이로 자동 결정
function syncMinor(){
const b=form.elements.birth.value, box=document.getElementById('guardian');
if(validBirth(b)) minor.checked=underAge(b);
box.hidden=box.disabled=!minor.checked;
}
// 서명 칸을 흰 바탕으로 비움
function clearSign(){ penId=penAt=null; ink=0; pen.fillStyle='#fff'; pen.fillRect(0,0,pad.width,pad.height); pen.strokeStyle='#1d1f2b'; pen.lineWidth=5; pen.lineCap=pen.lineJoin='round'; }
// 화면 터치 위치를 서명 이미지 좌표로 바꿈
function penPoint(e){ const r=pad.getBoundingClientRect(); return [(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height]; }
// 서명 시작 (손가락 하나만 인식)
function penDown(e){ if(penId!==null||e.button>0) return; e.preventDefault(); penId=e.pointerId; penAt=penPoint(e); try{ pad.setPointerCapture(penId); }catch{} }
// 손가락을 따라 선을 그리고 그은 길이를 더함
function penMove(e){
if(e.pointerId!==penId) return; const p=penPoint(e); pen.beginPath(); pen.moveTo(...penAt); pen.lineTo(...p); pen.stroke();
ink+=Math.hypot(p[0]-penAt[0],p[1]-penAt[1]); penAt=p; dirty=true; pad.closest('.bad')?.classList.remove('bad');
}
// 서명 획 끝
function penUp(e){ if(e.pointerId===penId) penId=penAt=null; }
// 연락처에 하이픈을 자동으로 넣음
function formatPhone(v){
const n=v.replace(/\D/g,'').slice(0,11);
if(n.startsWith('02')) return n.length<3?n:n.length<6?`${n.slice(0,2)}-${n.slice(2)}`:`${n.slice(0,2)}-${n.slice(2,-4)}-${n.slice(-4)}`;
return n.length<4?n:n.length<8?`${n.slice(0,3)}-${n.slice(3)}`:`${n.slice(0,3)}-${n.slice(3,-4)}-${n.slice(-4)}`;
}
// 생년월일 숫자 8자리를 연-월-일로 바꿈
function formatBirth(v){ const n=v.replace(/\D/g,'').slice(0,8); return n.length<5?n:n.length<7?`${n.slice(0,4)}-${n.slice(4)}`:`${n.slice(0,4)}-${n.slice(4,6)}-${n.slice(6)}`; }
// 실제로 있는 날짜인지 확인
function realDate(y,m,d){ const t=new Date(y,m-1,d); return t.getFullYear()===y&&t.getMonth()===m-1&&t.getDate()===d; }
// 생년월일이 1900년 이후이고 미래가 아닌지 확인
function validBirth(v){ const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v); if(!m) return false; const [y,mo,d]=m.slice(1).map(Number); return y>=1900&&realDate(y,mo,d)&&new Date(y,mo-1,d)<=new Date(); }
// 상담한 달·일에 연도를 붙임 (1월에 적은 12월 날짜는 작년으로 처리)
function consultDate(m,d){
if(!m&&!d) return ''; const now=new Date(), mo=Number(m), da=Number(d); let y=now.getFullYear();
if(new Date(y,mo-1,da)-now>31*864e5) y--;
return realDate(y,mo,da)?`${y}-${String(mo).padStart(2,'0')}-${String(da).padStart(2,'0')}`:null;
}
// 건강정보 항목을 하나라도 적었는지 확인
function hasHealth(f){ return f.getAll('goals').includes('통증완화')||HEALTH.some(k=>f.getAll(k).some(v=>v.trim())); }
// 화면 입력을 저장할 데이터로 모음 (남성이면 여성회원 항목, 건강정보 미동의면 건강 항목은 빈 값)
function collect(){
const f=new FormData(form), male=f.get('gender')==='남', no=f.get('agreeHealth')!=='동의', out={};
for(const {key,multi,female} of FIELDS){ if(key==='consultDate') continue; const skip=(female&&male)||(no&&HEALTH.includes(key)); out[key]=multi?(skip?[]:f.getAll(key)):(skip?'':String(f.get(key)??'').trim()); }
if(no) out.goals=out.goals.filter(g=>g!=='통증완화'); out.agreeVersion=AGREE_VERSION;
if(!out.agreeHealth&&!hasHealth(f)) out.agreeHealth='미동의';
out.consultDate=consultDate(f.get('month'),f.get('day'));
if(minor.checked) out.guardianSign=ink>60?pad.toDataURL('image/png'):''; else for(const k of GUARDIAN) delete out[k];
return out;
}
// 잘못 적은 항목을 표시하고 첫 번째 위치로 이동
function validate(data){
const need={agree:'개인정보 수집·이용에 동의해주세요.',agreeHealth:'건강 관련 항목을 적으셨습니다. 건강정보 동의 여부를 선택해주세요.'}, bad=REQUIRED.filter(k=>!data[k]).map(k=>[k,need[k]||'✔ 표시된 항목을 모두 적어주세요.']);
if(data.birth&&!validBirth(data.birth)) bad.push(['birth','생년월일을 8자리로 확인해주세요. 예) 19910115']);
if(data.phone&&!/^0\d{1,2}-\d{3,4}-\d{4}$/.test(data.phone)) bad.push(['phone','연락처를 확인해주세요.']);
if('guardianSign' in data){
if(!data.guardianName) bad.push(['guardianName','보호자 성명을 적어주세요.']);
if(!/^0\d{1,2}-\d{3,4}-\d{4}$/.test(data.guardianPhone)) bad.push(['guardianPhone','보호자 연락처를 확인해주세요.']);
if(!data.guardianSign) bad.push(['guardianSign','보호자 서명을 해주세요.']);
}
if(data.consultDate===null) bad.push(['date','상담 날짜를 확인해주세요.']);
form.querySelectorAll('.bad').forEach(e=>e.classList.remove('bad'));
for(const [k] of bad) form.querySelector(`[data-f="${k}"]`)?.classList.add('bad');
if(!bad.length) return true;
msg.textContent=bad[0][1]; form.querySelector('.bad')?.scrollIntoView({block:'center'}); return false;
}
// 저장 실패 이유를 회원이 알아볼 말로 바꿈
function failText(e){ return /permission/.test(e?.code||'')?'저장 권한 문제로 저장하지 못했습니다. 관리자에게 알려주세요.':'저장하지 못했습니다. 인터넷을 확인하고 다시 눌러주세요. 적은 내용은 그대로 있습니다.'; }
// 저장 버튼 처리. 실패하면 입력을 그대로 두고 같은 번호로 다시 저장 가능
async function submit(e){
e.preventDefault(); if(saving) return; msg.textContent=''; syncMinor();
const data=collect(); if(!validate(data)) return;
saving=true; btn.disabled=true; btn.textContent='저장 중…'; form.inert=true;
createdAt ||= new Date().toISOString();
try{ await saveMember(id,{...data,createdAt}); reset(); showDone(); }
catch(err){ console.error(err); msg.textContent=failText(err); }
finally{ saving=false; btn.disabled=false; btn.textContent='저장'; form.inert=false; }
}
// 저장 완료 화면을 띄우고 5초 뒤 닫음
function showDone(){ clearTimeout(doneTimer); done.showModal(); doneTimer=setTimeout(closeDone,5000); }
// 저장 완료 화면 닫기
function closeDone(){ clearTimeout(doneTimer); if(done.open) done.close(); }
// 숫자만 적는 칸의 입력을 정리
function onInput({target:t}){
dirty=true; t.closest?.('.bad')?.classList.remove('bad');
if(t.name==='gender'||t.name==='agreeHealth') syncLocks();
if(t===minor) syncMinor();
const tel=t.name==='phone'||t.name==='guardianPhone';
if(t.selectionStart!==t.value.length&&(tel||t.name==='birth')) return;
if(tel) t.value=formatPhone(t.value);
if(t.name==='birth'){ t.value=formatBirth(t.value); syncMinor(); }
}
// 칸을 벗어날 때 연락처·생년월일 모양을 최종 정리
function onBlur({target:t}){ if(t.name==='phone'||t.name==='guardianPhone') t.value=formatPhone(t.value); if(t.name==='birth'){ t.value=formatBirth(t.value); syncMinor(); } }
form.addEventListener('submit',submit);
form.addEventListener('input',onInput);
form.addEventListener('focusout',onBlur);
document.getElementById('signClear').addEventListener('click',clearSign);
pad.addEventListener('pointerdown',penDown); pad.addEventListener('pointermove',penMove); pad.addEventListener('pointerup',penUp); pad.addEventListener('pointercancel',penUp);
document.getElementById('doneClose').addEventListener('click',closeDone);
addEventListener('beforeunload',e=>{ if(dirty) e.preventDefault(); });
document.getElementById('test').hidden=isLive;
reset(); btn.disabled=false;
