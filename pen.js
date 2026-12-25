// 화면 위에서 고른 쓰기 방식(키보드/손글씨)을 글자 칸 전체에 적용. 이 파일이 실패해도 서류는 키보드로 그대로 작성됨
const FIELDS=['name','exerciseType','exercisePeriod','guardianName','teacher'], NAMES=['name','guardianName','teacher'], KEY='writeMode';
const URL_='https://inputtools.google.com/request?itc=ko-t-i0-handwrit', touch=matchMedia('(any-pointer:coarse)').matches;
const $=id=>document.getElementById(id), form=$('form'), bar=$('mode'), box=$('pen'), pad=$('penPad'), ctx=pad.getContext('2d'), list=$('penList'), info=$('penInfo'), ok=$('penOk');
let mode='key', target=null, ink=[], stroke=null, pid=null, t0=0, timer=0, ask=null, picked='', width=0;
// 기기에 저장된 쓰기 방식을 읽음
function load(){ try{ return localStorage.getItem(KEY)==='pen'?'pen':'key'; }catch{ return 'key'; } }
// 쓰기 방식을 모든 글자 칸에 적용하고 이 기기에 기억
function setMode(m){
mode=m; try{ localStorage.setItem(KEY,m); }catch{}
for(const n of FIELDS) form.elements[n].readOnly=m==='pen';
for(const b of bar.querySelectorAll('button')) b.setAttribute('aria-pressed',b.value===m);
}
// 진행 중인 인식을 취소
function stop(){ clearTimeout(timer); ask?.abort(); ask=null; }
// 필기창을 비우고 처음 상태로 되돌림 (글씨는 검은 바탕·흰 바탕 어디서나 보이는 밝은 파란색)
function clearPad(){
stop(); ink=[]; stroke=pid=null; picked=''; ok.disabled=true; list.replaceChildren(); info.textContent='아래 칸에 손가락으로 크게 써주세요.';
const r=pad.getBoundingClientRect(), d=devicePixelRatio||1; width=r.width; pad.width=Math.round(r.width*d); pad.height=Math.round(r.height*d);
ctx.fillStyle='#fff'; ctx.fillRect(0,0,pad.width,pad.height); ctx.setTransform(d,0,0,d,0,0); ctx.strokeStyle='#2f7bff'; ctx.lineWidth=8; ctx.lineCap=ctx.lineJoin='round';
}
// 뒤로 가기가 홈페이지를 나가지 않고 필기창만 닫도록 방문 기록을 한 칸 만들어 둠 (이미 있으면 다시 씀)
function holdBack(){ try{ if(!history.state?.pen) history.pushState({pen:true},''); }catch(e){ console.error(e); } }
// 누른 칸의 필기창을 띄움
function open(el){ target=el; $('penTitle').textContent=el.name==='teacher'?'상담강사':el.labels[0].textContent.replace(/[✔<>:]/g,'').trim(); box.showModal(); clearPad(); holdBack(); }
// 필기창 안의 손가락 위치
function point(e){ const r=pad.getBoundingClientRect(); return [Math.round(e.clientX-r.left),Math.round(e.clientY-r.top)]; }
// 획 시작 (손가락 하나만 인식)
function down(e){
if(pid!==null||e.button>0) return; e.preventDefault(); stop(); pid=e.pointerId; try{ pad.setPointerCapture(pid); }catch{}
if(!ink.length) t0=e.timeStamp; const [x,y]=point(e); stroke=[[x],[y],[Math.round(e.timeStamp-t0)]]; ink.push(stroke); ok.disabled=true;
ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x,y); ctx.stroke();
}
// 획을 그리면서 좌표를 모음
function move(e){
if(e.pointerId!==pid) return; const [x,y]=point(e), [xs,ys,ts]=stroke, n=xs.length-1; if(xs[n]===x&&ys[n]===y) return;
ctx.beginPath(); ctx.moveTo(xs[n],ys[n]); ctx.lineTo(x,y); ctx.stroke(); xs.push(x); ys.push(y); ts.push(Math.round(e.timeStamp-t0));
}
// 획 끝. 0.6초 동안 더 안 쓰면 글자로 바꿈
function up(e){ if(e.pointerId!==pid) return; pid=null; clearTimeout(timer); timer=setTimeout(read,600); }
// 쓴 획을 구글로 보내 글자 후보를 받음 (6초 제한)
async function read(){
const my=ask=new AbortController(), limit=setTimeout(()=>my.abort(),6000); info.textContent='글자를 읽는 중입니다…'; list.replaceChildren(); picked='';
try{
const r=await fetch(URL_,{method:'POST',signal:my.signal,credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({options:'enable_pre_space',requests:[{writing_guide:{writing_area_width:pad.clientWidth,writing_area_height:pad.clientHeight},ink,language:'ko'}]})});
const j=await r.json(); if(ask!==my) return; if(j?.[0]!=='SUCCESS') throw new Error('recognize');
show((j[1]?.[0]?.[1]||[]).filter(s=>typeof s==='string').map(s=>s.trim()).filter(Boolean));
}catch(e){ if(ask!==my) return; console.error(e); info.textContent='글자를 읽지 못했습니다. 다시 쓰거나 [키보드로 쓰기]를 눌러주세요.'; }
finally{ clearTimeout(limit); }
}
// 글자 후보를 버튼으로 보여주고 첫 번째를 골라둠 (이름 칸은 한글을 앞에)
function show(words){
const hangul=s=>/^[가-힣 ]+$/.test(s), isName=NAMES.includes(target.name), all=[...new Set(isName?words.map(s=>hangul(s)?s.replaceAll(' ',''):s):words)];
const sorted=isName?[...all.filter(hangul),...all.filter(s=>!hangul(s))]:all;
if(!sorted.length){ info.textContent='글자를 읽지 못했습니다. 다시 써주세요.'; return; }
info.textContent='맞는 글자를 고르고 [확인]을 눌러주세요.';
list.replaceChildren(...sorted.slice(0,6).map(s=>{ const b=document.createElement('button'); b.type='button'; b.textContent=s; b.onclick=()=>pick(s); return b; }));
pick(sorted[0]);
}
// 글자 후보 하나를 고름
function pick(s){ picked=s; ok.disabled=false; for(const b of list.children) b.setAttribute('aria-pressed',b.textContent===s); }
// 고른 글자를 칸에 넣고 닫음
function accept(){ if(!picked||!target) return; target.value=target.maxLength>0?picked.slice(0,target.maxLength):picked; target.dispatchEvent(new Event('input',{bubbles:true})); box.close(); }
// 필기창에서 키보드 방식으로 바꾸고 그 칸에 바로 입력
function toKeyboard(){ const el=target; setMode('key'); box.close(); el?.focus(); }
if(touch){
bar.hidden=false; setMode(load());
bar.addEventListener('click',e=>{ const b=e.target.closest('button'); if(b) setMode(b.value); });
form.addEventListener('click',e=>{ if(mode==='pen'&&FIELDS.includes(e.target.name)&&!box.open) open(e.target); });
pad.addEventListener('pointerdown',down); pad.addEventListener('pointermove',move); pad.addEventListener('pointerup',up); pad.addEventListener('pointercancel',up);
$('penClear').addEventListener('click',clearPad); $('penKey').addEventListener('click',toKeyboard); $('penClose').addEventListener('click',()=>box.close()); ok.addEventListener('click',accept);
box.addEventListener('close',()=>{ stop(); ink=[]; target=null; });
addEventListener('popstate',()=>{ if(box.open) box.close(); });
addEventListener('resize',()=>{ if(box.open&&Math.abs(pad.clientWidth-width)>2) clearPad(); });
}
