/* פתיחת הכספת בטביעת אצבע (WebAuthn + PRF) ונעילה אוטומטית */
(function(){
const A=window.App;const $=s=>document.querySelector(s);
const LS='migun_bio',AUTO_MS=120000;
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=u=>{u=new Uint8Array(u);let x='';for(const c of u)x+=String.fromCharCode(c);return btoa(x)};
const unb64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
const cfg=()=>{try{return JSON.parse(localStorage.getItem(LS)||'null')}catch(e){return null}};
const rnd=n=>crypto.getRandomValues(new Uint8Array(n));

async function verifyCode(pw){
const {data}=await A.db().auth.getSession();const uid=data&&data.session&&data.session.user.id;if(!uid)return false;
const r=await A.db().from('migun_sec_vault').select('enc').eq('id','vault_'+String(uid).replace(/-/g,''));
let v=r.data&&r.data[0]?r.data[0].enc:null;if(typeof v==='string')v=JSON.parse(v);if(!v)return false;
try{const base=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveKey']);
const k=await crypto.subtle.deriveKey({name:'PBKDF2',salt:unb64(v.salt),iterations:250000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt']);
await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(v.check.iv)},k,unb64(v.check.ct));return true}catch(e){return false}}

async function prfKey(credId,salt,create){
let res;
if(create){
const cred=await navigator.credentials.create({publicKey:{rp:{name:'תיק לקוחות',id:location.hostname},user:{id:rnd(16),name:'migun',displayName:'תיק לקוחות'},challenge:rnd(32),
pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],timeout:60000,
authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},
extensions:{prf:{eval:{first:salt}}}}});
if(!cred)throw new Error('cancel');
const ext=cred.getClientExtensionResults().prf||{};
if(!ext.enabled&&!ext.results)throw new Error('noprf');
credId=new Uint8Array(cred.rawId);
res=ext.results&&ext.results.first;
if(!res){const r2=await getPrf(credId,salt);res=r2}
return {credId,key:await toKey(res)}}
res=await getPrf(credId,salt);return {credId,key:await toKey(res)}}
async function getPrf(credId,salt){
const a=await navigator.credentials.get({publicKey:{challenge:rnd(32),rpId:location.hostname,allowCredentials:[{type:'public-key',id:credId}],userVerification:'required',timeout:60000,extensions:{prf:{eval:{first:salt}}}}});
const r=a&&a.getClientExtensionResults().prf;if(!r||!r.results||!r.results.first)throw new Error('noprf');return r.results.first}
async function toKey(raw){const base=await crypto.subtle.importKey('raw',raw,'HKDF',false,['deriveKey']);
return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(32),info:enc.encode('migun-bio')},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}

async function enroll(code){
const salt=rnd(32);
const {credId,key}=await prfKey(null,salt,true);
const iv=rnd(12);const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(code));
localStorage.setItem(LS,JSON.stringify({id:b64(credId),salt:b64(salt),iv:b64(iv),ct:b64(ct)}))}
async function unlockWithBio(){
const c=cfg();if(!c)return false;
const {key}=await prfKey(unb64(c.id),unb64(c.salt),false);
const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(c.iv)},key,unb64(c.ct));
const code=dec.decode(pt);const f=$('#lockForm'),p=$('#pw1');if(!f||!p)return false;
p.value=code;f.requestSubmit();setTimeout(()=>{p.value=''},50);return true}

/* ---- lock screen button ---- */
let auto=false;const t0=Date.now();
function lockUi(){
const f=$('#lockForm');if(!f||$('#bioBtn')||!cfg()||!window.PublicKeyCredential)return;
const b=document.createElement('button');b.type='button';b.id='bioBtn';b.className='btn primary';b.style.cssText='width:100%;margin-top:10px';b.textContent='פתח בטביעת אצבע';
const err=document.createElement('div');err.style.cssText='color:#b42318;min-height:1.2em;margin-top:6px;font-size:.9rem';
const run=async()=>{err.textContent='';try{await unlockWithBio()}catch(e){err.textContent=e&&e.name==='NotAllowedError'?'האימות בוטל. אפשר להקליד קוד.':'לא הצלחתי לאמת. אפשר להקליד קוד.'}};
b.onclick=run;f.appendChild(b);f.appendChild(err);
if(!auto){auto=true;if(Date.now()-t0<15000)setTimeout(run,300)}}

/* ---- drawer: enable / disable ---- */
function askCode(){return new Promise(res=>{
const o=document.createElement('div');o.className='npop';o.style.zIndex=90;
o.innerHTML='<form class="npop-b" autocomplete="off"><h3>הפעלת טביעת אצבע</h3><p>הקלד את הקוד הראשי. הוא יישמר בטלפון הזה בהצפנה שנפתחת רק בטביעת האצבע.</p><label class="f"><input type="password" id="bioCode" autocomplete="off" style="width:100%" required></label><p id="bioErr" style="color:#b42318;min-height:1.2em;margin:6px 0"></p><div class="sheet-a"><button type="submit" class="btn primary">המשך</button><button type="button" class="btn" id="bioNo">ביטול</button></div></form>';
document.body.appendChild(o);const inp=o.querySelector('#bioCode'),err=o.querySelector('#bioErr');inp.focus();
const done=v=>{o.remove();res(v)};
o.querySelector('#bioNo').onclick=()=>done(null);o.onclick=e=>{if(e.target===o)done(null)};
o.querySelector('form').onsubmit=async e=>{e.preventDefault();err.textContent='בודק…';const c=inp.value;
if(await verifyCode(c))done(c);else err.textContent='קוד שגוי.'}})}
function label(b){b.textContent=cfg()?'בטל פתיחה בטביעת אצבע':'הפעל פתיחה בטביעת אצבע'}
function drawerUi(){
const box=$('#ndrTools');if(!box||$('#bioSet'))return;
const b=document.createElement('button');b.type='button';b.id='bioSet';b.className='btn';b.style.cssText='width:100%;margin-top:10px';label(b);
b.onclick=async()=>{
if(cfg()){localStorage.removeItem(LS);label(b);A.toast&&A.toast('הפתיחה בטביעת אצבע בוטלה');return}
if(!window.PublicKeyCredential){A.toast&&A.toast('הדפדפן לא תומך בזה');return}
const code=await askCode();if(!code)return;
try{await enroll(code);label(b);A.toast&&A.toast('הופעל. בנעילה הבאה תתבקש טביעת אצבע')}
catch(e){A.toast&&A.toast(e&&e.message==='noprf'?'הטלפון או הדפדפן לא תומכים בשמירה מאובטחת לטביעת אצבע':'ההפעלה בוטלה')}}
;box.appendChild(b)}

/* ---- auto-lock after being away ---- */
let hiddenAt=0;
document.addEventListener('visibilitychange',()=>{
if(document.visibilityState==='hidden'){hiddenAt=Date.now();return}
if(hiddenAt&&Date.now()-hiddenAt>AUTO_MS&&!$('#lockForm')){const l=$('#btnLock');if(l)l.click()}
hiddenAt=0});

new MutationObserver(()=>{lockUi();drawerUi()}).observe(document.body,{childList:true,subtree:true});
lockUi();drawerUi();
})();
