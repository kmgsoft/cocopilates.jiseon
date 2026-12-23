import {firebaseConfig} from './config.js';
const SDK='https://www.gstatic.com/firebasejs/13.5.1/', KEY='coco-test-members', TIMEOUT=15000;
export const isLive = !!firebaseConfig;
let sdk=null;
// 제한 시간 안에 끝나지 않으면 실패로 처리
const withTimeout = p => { let t; return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(new Error('timeout')),TIMEOUT);})]).finally(()=>clearTimeout(t)); };
// Firebase를 한 번만 불러와 초기화 (실패하면 다음 호출 때 다시 시도)
function load(){
sdk ??= Promise.all(['app','auth','firestore-lite'].map(n=>import(`${SDK}firebase-${n}.js`))).then(([a,au,fs])=>{
const app=a.initializeApp(firebaseConfig); return {au,fs,auth:au.getAuth(app),db:fs.getFirestore(app)};
}).catch(e=>{sdk=null;throw e;});
return sdk;
}
// 테스트 모드 목록 읽기
function readTest(){ try{ const v=JSON.parse(localStorage.getItem(KEY)||'[]'); return Array.isArray(v)?v:[]; }catch{ return []; } }
// 회원 서류 저장. 같은 id로 다시 보내면 중복 없이 덮어씀
export async function saveMember(id,data){
if(!isLive){ const rest=readTest().filter(m=>m.id!==id); localStorage.setItem(KEY,JSON.stringify([{id,...data},...rest])); return; }
await withTimeout(load().then(({fs,db})=>fs.setDoc(fs.doc(db,'members',id),data)));
}
// 회원 전체 목록을 최신순으로 조회
export async function listMembers(){
if(!isLive) return readTest().sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
const s=await withTimeout(load().then(({fs,db})=>fs.getDocs(fs.query(fs.collection(db,'members'),fs.orderBy('createdAt','desc')))));
return s.docs.map(d=>({...d.data(),id:d.id}));
}
// 회원 서류 삭제
export async function deleteMember(id){
if(!isLive){ localStorage.setItem(KEY,JSON.stringify(readTest().filter(m=>m.id!==id))); return; }
await withTimeout(load().then(({fs,db})=>fs.deleteDoc(fs.doc(db,'members',id))));
}
// 로그인 상태 감시 (테스트 모드는 로그인 없이 통과)
export async function watchLogin(cb){ if(!isLive) return cb({email:'테스트 모드'}); const {au,auth}=await withTimeout(load()); au.onAuthStateChanged(auth,cb); }
// 구글 계정으로 관리자 로그인
export async function login(){ const {au,auth}=await load(); await au.signInWithPopup(auth,new au.GoogleAuthProvider()); }
// 로그아웃
export async function logout(){ const {au,auth}=await load(); await au.signOut(auth); }
