(function(){
const A=window.App={views:{},tab:'clients'};
const $=A.$=s=>document.querySelector(s);
const main=$('#main');
const sv=p=>'<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
A.ICON={
copy:sv('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>'),
eye:sv('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
del:sv('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
open:sv('<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>'),
back:sv('<path d="M9 6l6 6-6 6"/>'),
plus:sv('<path d="M12 5v14M5 12h14"/>'),
send:sv('<path d="M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z"/>'),
x:sv('<path d="M6 6l12 12M18 6L6 18"/>'),
scan:sv('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 9v6M10 9v6M13 9v6M17 9v6"/>')
};
const ICON=A.ICON;
const esc=A.esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let toastT;const toast=A.toast=m=>{const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,2400)};
A.copy=async text=>{try{await navigator.clipboard.writeText(text);toast('הועתק')}catch(e){toast('לא ניתן להעתיק כאן — סמן והעתק ידנית')}};
A.money=n=>'₪'+(Math.round((+n||0)*100)/100).toLocaleString('he-IL');
A.num=v=>{const n=parseFloat(String(v??'').replace(/[^\d.\-]/g,''));return isFinite(n)?n:0};
A.today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
A.fmtDate=s=>{const m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${+m[3]}.${+m[2]}.${m[1]}`:''};
A.newId=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
A.norm=s=>String(s||'').trim().toLowerCase();
A.openUrl=u=>{const a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove()};

/* ---------- crypto ---------- */
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=u=>{let s='';const a=new Uint8Array(u);for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function deriveKey(pw,saltB64){const base=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:unb64(saltB64),iterations:250000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function seal(k,obj){const iv=crypto.getRandomValues(new Uint8Array(12));const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(JSON.stringify(obj)));return{iv:b64(iv),ct:b64(ct)}}
async function open_(k,box){const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(box.iv)},k,unb64(box.ct));return JSON.parse(dec.decode(pt))}

/* ---------- remembered key (this device only) ---------- */
function idb(){return new Promise((res,rej)=>{const r=indexedDB.open('migun-keys',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function keyGet(id){try{const d=await idb();return await new Promise(res=>{const q=d.transaction('k').objectStore('k').get(id);q.onsuccess=()=>res(q.result||null);q.onerror=()=>res(null)})}catch(e){return null}}
async function keyPut(id,k){try{const d=await idb();await new Promise(res=>{const t=d.transaction('k','readwrite');t.objectStore('k').put(k,id);t.oncomplete=res;t.onerror=res})}catch(e){}}
async function keyDel(id){try{const d=await idb();await new Promise(res=>{const t=d.transaction('k','readwrite');t.objectStore('k').delete(id);t.oncomplete=res;t.onerror=res})}catch(e){}}

/* ---------- store ---------- */
const SB_URL='https://demo.invalid',SB_KEY='demo-key',T='migun_sec_vault';
let sb=null,uid=null,vault=null,key=null;
const vaultId=()=>'vault_'+String(uid).replace(/-/g,'');
A.recs=new Map(); // id -> {data, ct}
A.loaded=false;
A.kindOf=id=>id.startsWith('p_')?'product':id.startsWith('s_')?'supplier':id.startsWith('q_')?'quote':id.startsWith('cfg_')?'config':id.startsWith('md_')?'mdoc':id.startsWith('ei_')?'blob':id.startsWith('e_')?'expense':'client';
A.all=kind=>{const out=[];for(const [id,r] of A.recs)if(A.kindOf(id)===kind)out.push({id,d:r.data});return out};
function chk(r){if(r.error)throw r.error;return r.data}
/* large blobs (expense photos, ei_*) are not loaded with everything else; they are fetched when opened */
async function readAll(){return chk(await sb.from(T).select('id,enc,updated_at').not('id','like','ei\\_%'))||[]}
async function upsert(id,encObj,ts){chk(await sb.from(T).upsert({id,enc:encObj,updated_at:Math.floor(+ts||Date.now()),owner:uid},{onConflict:'id'}))}
async function remove(id){chk(await sb.from(T).delete().eq('id',id))}
A.saveRec=async(id,data)=>{data.updatedAt=Date.now();const box=await seal(key,data);await upsert(id,box,data.updatedAt);A.recs.set(id,{data:structuredClone(data),ct:box.ct})};
A.delRec=async id=>{await remove(id);A.recs.delete(id)};
A.db=()=>sb;
A.loadRec=async id=>{const c=A.recs.get(id);if(c)return c.data;const rows=chk(await sb.from(T).select('id,enc').eq('id',id))||[];if(!rows[0])return null;let box=rows[0].enc;if(typeof box==='string')box=JSON.parse(box);const d=await open_(key,box);A.recs.set(id,{data:d,ct:box.ct});return d};
const errMsg=A.errMsg=e=>{
if(!navigator.onLine)return 'אין חיבור לאינטרנט. השינויים יישמרו כשהחיבור יחזור.';
const m=String((e&&e.message)||'');
if(/JWT|token|not authenticated|401/i.test(m))return 'פג תוקף הכניסה. התחבר מחדש.';
return 'השמירה בענן נכשלה'+(m?': '+m.slice(0,120):'')+'.';
};

/* ---------- editor (one open record at a time) ---------- */
A.ed={id:null,draft:null,dirty:false,saving:false,t:null};
const setSaved=t=>{const s=$('#saved');if(s)s.textContent=t};
A.markDirty=()=>{A.ed.dirty=true;setSaved('שומר…');clearTimeout(A.ed.t);A.ed.t=setTimeout(A.flush,1100)};
A.flush=async()=>{
const E=A.ed;clearTimeout(E.t);if(!E.dirty||!E.id||!E.draft||!key)return;
if(E.saving){E.t=setTimeout(A.flush,400);return}
E.saving=true;const id=E.id,data=structuredClone(E.draft);E.dirty=false;
try{await A.saveRec(id,data);if(A.ed.id===id&&!A.ed.dirty)setSaved('נשמר');A.renderList()}
catch(e){E.dirty=true;setSaved('השמירה נכשלה — מנסה שוב');E.t=setTimeout(A.flush,4000)}
finally{E.saving=false}
};
A.open=(id,after)=>{
if(A.ed.dirty)A.flush();
const r=A.recs.get(id);if(!r)return;
A.ed={id,draft:structuredClone(r.data),dirty:false,saving:false,t:null};
A.renderList();A.renderDetail();setOpen(true);window.scrollTo({top:0});
if(after)after();
};
A.close=()=>{if(A.ed.dirty)A.flush();A.ed={id:null,draft:null,dirty:false,saving:false,t:null};A.renderList();A.renderDetail();setOpen(false)};
A.create=async(prefix,data)=>{
if(A.ed.dirty)A.flush();
const id=A.newId(prefix);
try{await A.saveRec(id,data)}catch(e){toast(errMsg(e));return null}
A.open(id);return id;
};
A.removeOpen=async()=>{const id=A.ed.id;if(!id)return;clearTimeout(A.ed.t);A.ed.dirty=false;try{await A.delRec(id);A.ed={id:null,draft:null};A.renderList();A.renderDetail();setOpen(false);toast('נמחק')}catch(e){toast(errMsg(e))}};
/* two-tap delete button */
A.bindDelete=(btn,label,onConfirm)=>{let armed=false,t;btn.onclick=()=>{if(!armed){armed=true;btn.classList.add('arm');btn.textContent='לחץ שוב למחיקה סופית';t=setTimeout(()=>{armed=false;btn.classList.remove('arm');btn.textContent=label},4000);return}clearTimeout(t);onConfirm()}};
A.head=(title,extra='')=>`<div class="file-head"><button type="button" class="btn" id="btnBack" aria-label="חזרה לרשימה">${ICON.back} רשימה</button><h2 id="title">${esc(title)}</h2>${extra}<span class="saved" id="saved">${A.ed.dirty?'לא נשמר':'נשמר'}</span></div>`;

/* ---------- barcode scanner ---------- */
let zxingP=null;
const loadZxing=()=>zxingP||(zxingP=new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/umd/zxing-browser.min.js';s.onload=()=>res(window.ZXingBrowser);s.onerror=()=>{zxingP=null;rej(new Error('load'))};document.head.appendChild(s)}));
A.scan=()=>new Promise(resolve=>{
const ov=document.createElement('div');ov.className='ov scan-ov';
ov.innerHTML=`<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="scT"><div class="sheet-h"><h3 id="scT">סריקת ברקוד</h3><button type="button" class="icon-btn" id="scX" aria-label="סגור">${ICON.x}</button></div>
<div class="scan-box"><video id="scV" playsinline muted></video><div class="scan-line"></div></div>
<div class="hint" id="scMsg">כוון את המצלמה לברקוד.</div>
<form class="with-copy" id="scF"><input id="scIn" class="mono" placeholder="או הקלד ידנית" inputmode="text" aria-label="ברקוד"><button class="btn primary" type="submit">אישור</button></form></div>`;
document.body.appendChild(ov);
const v=ov.querySelector('#scV'),msg=ov.querySelector('#scMsg');let stream=null,timer=null,ctrl=null,done=false;
const finish=val=>{if(done)return;done=true;clearInterval(timer);try{ctrl&&ctrl.stop()}catch(e){}if(stream)stream.getTracks().forEach(t=>t.stop());ov.remove();if(val&&navigator.vibrate)navigator.vibrate(60);resolve(val?String(val).trim():null)};
ov.querySelector('#scX').onclick=()=>finish(null);ov.onclick=e=>{if(e.target===ov)finish(null)};
ov.querySelector('#scF').onsubmit=e=>{e.preventDefault();const x=ov.querySelector('#scIn').value.trim();if(x)finish(x)};
(async()=>{
try{
if('BarcodeDetector' in window){
let formats;try{formats=await BarcodeDetector.getSupportedFormats()}catch(e){}
const det=new BarcodeDetector(formats&&formats.length?{formats}:undefined);
stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
if(done){stream.getTracks().forEach(t=>t.stop());return}
v.srcObject=stream;await v.play();
timer=setInterval(async()=>{if(done||v.readyState<2)return;try{const c=await det.detect(v);if(c&&c[0]&&c[0].rawValue)finish(c[0].rawValue)}catch(e){}},220);
}else{
msg.textContent='טוען סורק…';
const Z=await loadZxing();if(done)return;
const r=new Z.BrowserMultiFormatReader();
ctrl=await r.decodeFromConstraints({video:{facingMode:{ideal:'environment'}}},v,res=>{if(res)finish(res.getText())});
msg.textContent='כוון את המצלמה לברקוד.';
}
}catch(e){msg.textContent=e&&e.name==='NotAllowedError'?'אין הרשאה למצלמה. אפשר להקליד את הברקוד ידנית.':'לא ניתן לפתוח את המצלמה. אפשר להקליד את הברקוד ידנית.';ov.querySelector('#scIn').focus()}
})();
});

/* ---------- boot / login ---------- */
async function boot(){
if(!window.supabase)return fail('לא ניתן לטעון את רכיב הענן. בדוק חיבור לאינטרנט ורענן.');
sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'migun-auth'}});
const {data}=await sb.auth.getSession();
if(data.session){uid=data.session.user.id;return afterLogin()}
renderLogin();
}
function fail(msg){main.innerHTML='<div class="lock"><h2>אין גישה</h2><p>'+esc(msg)+'</p></div>'}
function failRetry(msg){main.innerHTML='<div class="lock"><h2>אין חיבור לענן</h2><p>'+esc(msg)+'</p><button class="btn primary" id="retry" type="button">נסה שוב</button></div>';$('#retry').onclick=afterLogin}
function renderLogin(mode='in'){
$('#tools').hidden=true;
main.innerHTML=`<form class="lock" id="loginForm" autocomplete="on">
<h2>${mode==='in'?'כניסה':'פתיחת חשבון'}</h2>
<p>${mode==='in'?'היכנס עם החשבון שלך ב-Supabase.':'חשבון חדש לתיק הלקוחות.'}</p>
<label class="f">אימייל<input id="em" type="email" autocomplete="username" required dir="ltr"></label>
<label class="f">סיסמה<input id="pw" type="password" autocomplete="${mode==='in'?'current-password':'new-password'}" minlength="6" required></label>
<div class="err" id="loginErr"></div>
<button class="btn primary" type="submit">${mode==='in'?'כניסה':'צור חשבון'}</button>
<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between">
<button class="btn ghost" type="button" id="swap">${mode==='in'?'אין לי חשבון':'יש לי חשבון'}</button>
${mode==='in'?'<button class="btn ghost" type="button" id="forgot">שכחתי סיסמה</button>':''}
</div></form>`;
$('#swap').onclick=()=>renderLogin(mode==='in'?'up':'in');
if($('#forgot'))$('#forgot').onclick=async()=>{const em=$('#em').value.trim(),err=$('#loginErr');if(!em){err.textContent='כתוב קודם את האימייל.';return}const r=await sb.auth.resetPasswordForEmail(em,{redirectTo:location.origin});err.textContent=r.error?'שליחה נכשלה: '+r.error.message:'נשלח מייל לאיפוס הסיסמה.'};
$('#loginForm').addEventListener('submit',async e=>{
e.preventDefault();const err=$('#loginErr');err.textContent='רגע…';
const email=$('#em').value.trim(),password=$('#pw').value;
const r=mode==='in'?await sb.auth.signInWithPassword({email,password}):await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin}});
if(r.error){err.textContent=/Invalid login/i.test(r.error.message)?'אימייל או סיסמה שגויים.':r.error.message;return}
if(!r.data.session){err.textContent='שלחנו מייל אישור. אשר אותו ואז היכנס.';return}
uid=r.data.session.user.id;afterLogin();
});
}
async function afterLogin(){
main.innerHTML='<div class="placeholder">טוען את התיק…</div>';
try{
try{await sb.rpc('migun_claim')}catch(x){}
const rows=chk(await sb.from(T).select('enc').eq('id',vaultId()));
vault=rows[0]?rows[0].enc:null;if(typeof vault==='string')vault=JSON.parse(vault);
}catch(e){return failRetry(errMsg(e))}
if(vault){const k=await keyGet(vaultId());if(k){try{await open_(k,vault.check);key=k;return startApp()}catch(x){await keyDel(vaultId())}}}
renderLock();
}
async function logout(){if(A.ed.dirty)await A.flush();if(uid)await keyDel(vaultId());await sb.auth.signOut();key=null;vault=null;uid=null;A.recs.clear();A.ed={id:null,draft:null};renderLogin()}
function renderLock(){
$('#tools').hidden=true;const isNew=!vault;
main.innerHTML=`<form class="lock" id="lockForm" autocomplete="off">
<h2>${isNew?'הגדרת קוד ראשי':'התיק נעול'}</h2>
<p>${isNew?'כל המידע — לקוחות, כתובות, סיסמאות, מוצרים ומחירים — מוצפן בקוד הזה לפני שהוא יוצא מהמכשיר. צריך להקליד אותו רק פעם אחת בכל מכשיר.':'הקלד את הקוד הראשי. המכשיר הזה יזכור אותו, ולא תתבקש שוב עד שתלחץ "נעל".'}</p>
<label class="f">קוד ראשי<input id="pw1" type="password" minlength="${isNew?6:1}" required autofocus></label>
${isNew?'<label class="f">שוב, לאימות<input id="pw2" type="password" required></label><div class="note">אין דרך לשחזר קוד שנשכח. בלי הקוד המידע לא ניתן לפתיחה — רשום אותו במקום בטוח.</div>':''}
<div class="err" id="lockErr"></div>
<button class="btn primary" type="submit">${isNew?'צור תיק מוצפן':'פתח'}</button>
<button class="btn ghost" type="button" id="btnOut">התנתק מהחשבון</button></form>`;
$('#btnOut').onclick=logout;
$('#lockForm').addEventListener('submit',async e=>{
e.preventDefault();const err=$('#lockErr');err.textContent='';const pw=$('#pw1').value;
try{
if(isNew){
if(pw.length<6){err.textContent='לפחות 6 תווים.';return}
if(pw!==$('#pw2').value){err.textContent='הקודים לא זהים.';return}
err.textContent='יוצר תיק…';
const salt=b64(crypto.getRandomValues(new Uint8Array(16)));const k=await deriveKey(pw,salt);
const v={salt,check:await seal(k,{ok:'naftali-migun'}),createdAt:Date.now()};
await upsert(vaultId(),v,v.createdAt);vault=v;key=k;await keyPut(vaultId(),k);
}else{
err.textContent='פותח…';const k=await deriveKey(pw,vault.salt);
try{await open_(k,vault.check)}catch(x){err.textContent='קוד שגוי.';return}
key=k;await keyPut(vaultId(),k);
}
startApp();
}catch(x){err.textContent=errMsg(x)}
});
}
function lock(){if(A.ed.dirty)A.flush();if(uid)keyDel(vaultId());key=null;A.recs.clear();A.ed={id:null,draft:null};renderLock()}

async function refresh(){
if(!key)return;
let rows;try{rows=await readAll()}catch(e){toast(errMsg(e));return}
const seen=new Set();
for(const r of rows){
if(r.id==='_vault'||r.id.startsWith('vault_'))continue;
let box=r.enc;if(typeof box==='string')try{box=JSON.parse(box)}catch(x){continue}
if(!box||!box.ct)continue;seen.add(r.id);
const prev=A.recs.get(r.id);if(prev&&prev.ct===box.ct)continue;
try{A.recs.set(r.id,{data:await open_(key,box),ct:box.ct})}catch(e){}
}
for(const id of [...A.recs.keys()])if(!seen.has(id)&&A.kindOf(id)!=='blob')A.recs.delete(id);
if(!key)return;
A.loaded=true;A.renderList();
if(A.ed.id&&!A.ed.dirty){const c=A.recs.get(A.ed.id);if(!c){A.ed={id:null,draft:null};A.renderDetail();setOpen(false)}else if(JSON.stringify(c.data)!==JSON.stringify(A.ed.draft)&&!$('#file').contains(document.activeElement)){A.ed.draft=structuredClone(c.data);A.renderDetail()}}
}
A.refresh=refresh;

/* ---------- shell with tabs ---------- */
const TABS=[['clients','לקוחות'],['quotes','הצעות'],['money','כספים'],['installs','התקנות'],['products','מוצרים'],['suppliers','ספקים']];
let q='';
function startApp(){
$('#tools').hidden=false;A.loaded=false;
main.innerHTML=`<nav class="tabs" role="tablist">${TABS.map(([k,l])=>`<button type="button" role="tab" class="tab" data-tab="${k}">${l}<span class="n" id="cnt_${k}"></span></button>`).join('')}</nav>
<div class="app" id="app">
<aside class="index"><div class="head">
<button class="btn primary" id="btnNew" type="button"></button>
<div class="with-copy"><input class="search" id="search" type="search" aria-label="חיפוש"><button type="button" class="icon-btn" id="btnScanSearch" aria-label="חפש לפי ברקוד">${ICON.scan}</button></div>
<div class="count" id="count"></div></div>
<div class="list" id="list"><div class="empty">טוען…</div></div></aside>
<section class="file" id="file"></section></div>`;
main.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>A.setTab(b.dataset.tab));
$('#search').oninput=e=>{q=e.target.value.trim().toLowerCase();A.renderList()};
$('#btnNew').onclick=()=>view().create();
$('#btnScanSearch').onclick=async()=>{const c=await A.scan();if(!c)return;$('#search').value=c;q=c.toLowerCase();A.renderList();if(view().onScanSearch)view().onScanSearch(c)};
const f=$('#file');
f.addEventListener('input',onEdit);f.addEventListener('change',onEdit);
let t='clients';try{t=localStorage.getItem('migun-tab')||t}catch(e){}
A.setTab(TABS.some(x=>x[0]===t)?t:'clients');
refresh();
}
const view=()=>A.views[A.tab];
A.setTab=(t,keepOpen)=>{
if(A.ed.dirty)A.flush();
A.tab=t;try{localStorage.setItem('migun-tab',t)}catch(e){}
main.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('on',b.dataset.tab===t);b.setAttribute('aria-selected',b.dataset.tab===t)});
const V=view();$('#btnNew').innerHTML=ICON.plus+' '+V.newLabel;$('#search').placeholder=V.searchHint;$('#search').value='';q='';
if(!keepOpen){A.ed={id:null,draft:null,dirty:false,saving:false,t:null};setOpen(false)}
A.renderList();A.renderDetail();
};
A.query=()=>q;
A.renderList=()=>{
const el=$('#list');if(!el||!view())return;
for(const [k] of TABS){const c=$('#cnt_'+k);if(c){const n=A.views[k].count();c.textContent=n?n:''}}
if(!A.loaded){el.innerHTML='<div class="empty">טוען מהענן…</div>';return}
const r=view().list(q);
$('#count').textContent=r.count;
el.innerHTML=r.html;
el.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>A.open(b.dataset.open));
if(view().bindList)view().bindList(el);
};
A.renderDetail=()=>{
const el=$('#file');if(!el)return;
if(!A.ed.id||!A.ed.draft){el.innerHTML=view().empty?view().empty():`<div class="placeholder">${esc(view().placeholder)}</div>`;if(view().bindEmpty)view().bindEmpty(el);return}
el.innerHTML=view().detail(A.ed.draft);
const back=$('#btnBack');if(back)back.onclick=A.close;
view().bind(el,A.ed.draft);
};
function setOpen(on){const a=$('#app');if(a)a.classList.toggle('has-open',on)}
A.setOpen=setOpen;
function onEdit(e){
const t=e.target;if(!t||!t.dataset||!A.ed.draft)return;
const V=view();
if(V.onEdit&&V.onEdit(e,A.ed.draft))return A.markDirty();
const f=t.dataset.f;if(!f)return;
A.ed.draft[f]=t.type==='checkbox'?t.checked:t.value;
if(V.afterEdit)V.afterEdit(f,A.ed.draft,t);
A.markDirty();
}
/* simple form field helpers for views */
A.fld=(d,k,label,o={})=>{
const cls=[o.mono?'mono':'',o.cls||''].join(' ').trim();
const type=o.type?` type="${o.type}"`:'';const extra=(o.attrs||'')+(o.list?` list="${o.list}"`:'')+(o.ph?` placeholder="${esc(o.ph)}"`:'')+(o.im?` inputmode="${o.im}"`:'');
const input=`<input id="f_${k}" data-f="${k}"${type} class="${cls}" value="${esc(d[k])}"${extra}>`;
const btns=(o.scan?`<button type="button" class="icon-btn" data-scanf="${k}" aria-label="סרוק ברקוד">${ICON.scan}</button>`:'')+(o.copy?`<button type="button" class="icon-btn" data-copy="f_${k}" aria-label="העתק">${ICON.copy}</button>`:'');
return `<label class="f${o.wide?' wide':''}">${label}${btns?`<div class="with-copy">${input}${btns}</div>`:input}</label>`;
};
A.bindCommon=(el,onScan)=>{
el.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>{const x=document.getElementById(b.dataset.copy);A.copy(x?x.value:'')});
el.querySelectorAll('[data-eye]').forEach(b=>b.onclick=()=>{const i=document.getElementById(b.dataset.eye);i.type=i.type==='password'?'text':'password'});
el.querySelectorAll('[data-scanf]').forEach(b=>b.onclick=async()=>{const c=await A.scan();if(!c)return;const k=b.dataset.scanf,inp=document.getElementById('f_'+k);if(inp)inp.value=c;A.ed.draft[k]=c;if(onScan)onScan(k,c);A.markDirty()});
};
A.datalist=(id,vals)=>`<datalist id="${id}">${[...new Set(vals.filter(Boolean))].map(v=>`<option value="${esc(v)}">`).join('')}</datalist>`;

/* ---------- backup / restore ---------- */
$('#btnBackup').onclick=async()=>{
if(A.ed.dirty)await A.flush();
const docs=[];for(const [id,c] of A.recs)if(A.kindOf(id)!=='blob')docs.push({id,enc:await seal(key,c.data)});
try{const big=chk(await sb.from(T).select('id,enc').like('id','ei\\_%'))||[];big.forEach(r=>docs.push({id:r.id,enc:typeof r.enc==='string'?JSON.parse(r.enc):r.enc}))}catch(x){}
const file={app:'naftali-migun-clients',v:2,exportedAt:new Date().toISOString(),salt:vault.salt,check:vault.check,docs};
const url=URL.createObjectURL(new Blob([JSON.stringify(file)],{type:'application/json'}));
const a=document.createElement('a');a.href=url;a.download='גיבוי-תיק-'+A.today()+'.json';document.body.appendChild(a);a.click();a.remove();
setTimeout(()=>URL.revokeObjectURL(url),5000);toast('הגיבוי ירד (מוצפן)');
};
$('#restoreFile').onchange=async e=>{
const file=e.target.files[0];e.target.value='';if(!file)return;
let data;try{data=JSON.parse(await file.text())}catch(x){toast('הקובץ לא נקרא — זה לא קובץ גיבוי');return}
if(data.app!=='naftali-migun-clients'||!Array.isArray(data.docs)){toast('זה לא קובץ גיבוי של התיק');return}
if(data.salt!==vault.salt){toast('הגיבוי נוצר עם קוד אחר — אין אפשרות לשחזר אותו בתיק הזה');return}
try{await open_(key,data.check)}catch(x){toast('הקוד הנוכחי לא פותח את הגיבוי');return}
let n=0;for(const d of data.docs){try{const obj=await open_(key,d.enc);await A.saveRec(d.id,obj);n++}catch(x){}}
toast(`שוחזרו ${n} רשומות`);refresh();
};
$('#btnLock').onclick=lock;
$('#btnLogout').onclick=logout;
$('#btnRefresh').onclick=()=>{if(A.ed.dirty)A.flush();refresh().then(()=>toast('עודכן מהענן'))};
window.addEventListener('online',()=>{if(key&&A.ed.dirty)A.flush()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(A.ed.dirty)A.flush()}else if(key&&!A.ed.dirty)refresh()});
A.boot=boot;
})();
