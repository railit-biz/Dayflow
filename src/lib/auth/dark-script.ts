/**
 * 인증 화면을 주소로 바로 열 때 첫 화면을 그리기 전에 body.dark 를 붙이는 인라인 스크립트.
 * 없으면 다크 모드 사용자가 JS 를 받을 때까지 밝은 뼈대를 본다. 그 뒤에는 useAuthScreen 이 맞춘다.
 *
 * 저장 이름과 모양은 src/store/preferences.ts 를 따른다. 로그인 전이라 게스트 설정만 읽는다.
 */
export const AUTH_DARK_SCRIPT = `try{
if(/^\\/(login|signup|forgot|reset-password)\\/?$/.test(location.pathname)){
var s=JSON.parse(localStorage.getItem("dayflow.preferences")).state;
if((s.guest||s.tweaks).dark)document.body.classList.add("dark")
}}catch(e){}`;
