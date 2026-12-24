// 저장 항목 정의: [저장 키, 표시 이름, 여러 개 선택 여부, 여성회원 전용 여부]
export const FIELDS = [
['name','성명'],['gender','성별'],['birth','생년월일'],['phone','연락처'],
['standing','서있는 시간'],['sitting','앉아있는 시간'],['sleeping','수면시간'],
['exercise','운동 경험'],['exerciseType','운동 종류'],['exercisePeriod','운동 기간'],['goals','필라테스 목적',true],
['height','신장(cm)'],['weight','체중(kg)'],['muscle','골격근량(kg)'],['fat','체지방률(%)'],['route','방문 경로',true],
['pregnancy','임신',false,true],['pregnancyMonths','임신 개월수',false,true],['cycle','생리주기',false,true],['cramps','생리통(0~10)',false,true],
['birthExp','출산',false,true],['birthMonths','출산 개월수',false,true],['delivery','분만 방법',true,true],
['consultDate','상담일'],['teacher','상담강사'],['guardianName','보호자 성명'],['guardianPhone','보호자 연락처'],['agree','개인정보 동의'],['agreeHealth','건강정보 동의'],['agreeVersion','동의서 버전']
].map(([key,label,multi=false,female=false])=>({key,label,multi,female}));
// 건강정보 동의가 있어야 저장하는 항목
export const HEALTH = ['height','weight','muscle','fat','pregnancy','pregnancyMonths','cycle','cramps','birthExp','birthMonths','delivery'];
// 만 14세 미만만 저장하는 보호자 항목 (서명 이미지는 guardianSign)
export const GUARDIAN = ['guardianName','guardianPhone'];
// 동의서 문구를 바꾸면 이 날짜도 함께 변경
export const AGREE_VERSION = '261224-3';
// 값 하나를 화면·엑셀에 표시할 글자로 변환
export const toText = v => Array.isArray(v) ? v.join(', ') : String(v ?? '');
// 저장 시각을 한국 시간 글자로 변환
export const toKst = iso => { const d=new Date(iso); return isNaN(d) ? '' : d.toLocaleString('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}); };
