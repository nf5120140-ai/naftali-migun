/* כניסה עם Google: כפתור במסך הכניסה. אותו משתמש כמו בכניסה עם מייל (החשבון מקושר), אז התיק נשאר אותו תיק */
(function(){
const A=window.App;
const G='<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
let err='';
try{const h=new URLSearchParams(location.hash.slice(1)),q=new URLSearchParams(location.search);
const e=h.get('error_description')||q.get('error_description');
if(e){err='הכניסה עם Google לא הצליחה: '+e.replace(/\+/g,' ');history.replaceState(null,'',location.pathname)}}catch(e){}
function add(){
const f=document.getElementById('loginForm');if(!f||f.querySelector('#btnGoogle'))return;
const w=document.createElement('div');w.style.cssText='margin-top:12px';
w.innerHTML='<div style="display:flex;align-items:center;gap:8px;color:var(--muted,#667);font-size:.9rem;margin:6px 0"><span style="flex:1;border-top:1px solid var(--line,#ddd)"></span>או<span style="flex:1;border-top:1px solid var(--line,#ddd)"></span></div><button type="button" class="btn" id="btnGoogle" style="width:100%;display:flex;align-items:center;justify-content:center;gap:10px">'+G+'<span>כניסה עם Google</span></button><div id="gErr" role="alert" style="color:#B3261E;min-height:1.2em;margin-top:6px;font-size:.9rem"></div>';
f.appendChild(w);
const ge=w.querySelector('#gErr');if(err){ge.textContent=err;err=''}
w.querySelector('#btnGoogle').onclick=async()=>{
const b=w.querySelector('#btnGoogle');b.disabled=true;ge.textContent='';
try{const r=await A.db().auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/',queryParams:{prompt:'select_account'}}});if(r.error)throw r.error}
catch(e){b.disabled=false;ge.textContent='לא הצלחתי להתחיל כניסה עם Google. בדוק חיבור ונסה שוב.'}};
}
new MutationObserver(add).observe(document.body,{childList:true,subtree:true});add();
})();
