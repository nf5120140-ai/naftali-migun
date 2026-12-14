/* ייצוא כניסות מכשירים לקובץ CSV לייבוא ב-Chrome */
(function(){
const A=window.App;const $=s=>document.querySelector(s);
function chromeCsv(){
const rows=[],seen=new Set();
const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
for(const {c,x} of (A.installations?A.installations():[])){
const u=(x.user||'').trim(),p=(x.pass||'');if(!u||!p)continue;
const nm=[A.clientName?A.clientName(c):'',A.devTitle?A.devTitle(x):''].filter(Boolean).join(' - ');
for(const l of (A.devLinks?A.devLinks(x,c):[])){const k=l.u+'\u0001'+u;if(seen.has(k))continue;seen.add(k);rows.push([nm,l.u,u,p,l.t||''])}}
return {n:rows.length,text:'﻿name,url,username,password,note\r\n'+rows.map(r=>r.map(q).join(',')).join('\r\n')}}
const unb64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
let fails=0,lockUntil=0;
async function verifyCode(pw){
const {data}=await A.db().auth.getSession();const uid=data&&data.session&&data.session.user.id;if(!uid)return false;
const r=await A.db().from('migun_sec_vault').select('enc').eq('id','vault_'+String(uid).replace(/-/g,''));
let v=r.data&&r.data[0]?r.data[0].enc:null;if(typeof v==='string')v=JSON.parse(v);if(!v)return false;
try{const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']);
const k=await crypto.subtle.deriveKey({name:'PBKDF2',salt:unb64(v.salt),iterations:250000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt']);
await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(v.check.iv)},k,unb64(v.check.ct));return true}catch(e){return false}}
function askCode(n){return new Promise(res=>{
const o=document.createElement('div');o.className='npop';o.style.zIndex=90;
o.innerHTML='<form class="npop-b" autocomplete="off"><h3>אימות לפני ייצוא</h3><p>הקובץ יכיל '+n+' סיסמאות בטקסט גלוי. הקלד את הקוד הראשי כדי להמשיך.</p><label class="f"><input type="password" id="xcCode" autocomplete="off" style="width:100%" required></label><p id="xcErr" style="color:#b42318;min-height:1.2em;margin:6px 0"></p><div class="sheet-a"><button type="submit" class="btn primary">אמת וייצא</button><button type="button" class="btn" id="xcNo">ביטול</button></div></form>';
document.body.appendChild(o);const inp=o.querySelector('#xcCode'),err=o.querySelector('#xcErr');inp.focus();
const done=v=>{o.remove();res(v)};
o.querySelector('#xcNo').onclick=()=>done(false);o.onclick=e=>{if(e.target===o)done(false)};
o.querySelector('form').onsubmit=async e=>{e.preventDefault();
if(Date.now()<lockUntil){err.textContent='יותר מדי ניסיונות. נסה שוב בעוד דקה.';return}
err.textContent='בודק…';const ok=await verifyCode(inp.value);inp.value='';
if(ok){fails=0;done(true)}else{fails++;if(fails>=3){lockUntil=Date.now()+60000;fails=0}err.textContent='קוד שגוי.'}}})}
function addBtn(){
const box=$('#ndrTools');if(!box||$('#ndrChrome'))return;
const b=document.createElement('button');b.type='button';b.id='ndrChrome';b.className='btn';b.style.cssText='width:100%;margin-top:10px';
b.textContent='ייצוא סיסמאות מכשירים ל-Chrome';
b.onclick=async()=>{
const r=chromeCsv();
if(!r.n){A.toast&&A.toast('אין מכשירים עם כתובת, משתמש וסיסמה');return}
if(!(await askCode(r.n)))return;
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([r.text],{type:'text/csv;charset=utf-8'}));a.download='migun-chrome-passwords.csv';
document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);
A.toast&&A.toast('הקובץ ירד. ב-Chrome: סיסמאות > הגדרות > ייבוא. אחרי הייבוא מחק אותו')};
box.appendChild(b)}

new MutationObserver(addBtn).observe(document.body,{childList:true,subtree:true});addBtn();
})();
