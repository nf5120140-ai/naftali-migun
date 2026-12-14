/* שחזור הקוד הראשי במייל: הקוד נשמר מוצפן בשרת, ונחשף רק מיד אחרי כניסה עם קישור שנשלח לאימייל של החשבון */
(function(){
const A=window.App,{esc}=A;
const FN='migun-recover',T='migun_sec_vault';
const enc=new TextEncoder();
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const call=async(action,extra)=>{const sb=A.db();if(!sb)throw new Error('no db');
const r=await sb.functions.invoke(FN,{body:{action,...(extra||{})}});
if(r.error){let m='';try{const j=await r.error.context.json();m=j&&j.error||''}catch(e){}const e=new Error(m||r.error.message||'fail');e.code=m;throw e}
return r.data||{}};
const store=code=>call('store',{code}).then(()=>true).catch(()=>false);

/* check a typed code against the vault itself, without touching the app's private key */
async function codeOk(code){
const sb=A.db(),s=(await sb.auth.getSession()).data.session;if(!s)return false;
const id='vault_'+String(s.user.id).replace(/-/g,'');
const {data,error}=await sb.from(T).select('enc').eq('id',id);if(error||!data||!data[0])return false;
let v=data[0].enc;if(typeof v==='string')v=JSON.parse(v);
try{const base=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveKey']);
const k=await crypto.subtle.deriveKey({name:'PBKDF2',salt:unb64(v.salt),iterations:250000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt']);
await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(v.check.iv)},k,unb64(v.check.ct));return true}catch(e){return false}}

/* lock screen: capture the typed code, store it once the vault opens; add the e-mail recovery button */
let typed='';
document.addEventListener('submit',e=>{if(e.target&&e.target.id==='lockForm'){const p=document.getElementById('pw1');typed=p?p.value:'';
if(typed)setTimeout(function chk(n=0){if(!document.getElementById('lockForm')){store(typed).then(ok=>{typed='';if(ok)A.toast('שחזור במייל פעיל')})}else if(n<40)setTimeout(()=>chk(n+1),500);else typed=''},800)}},true);

async function sendLink(btn,msg){
btn.disabled=true;msg.textContent='שולח…';
try{const sb=A.db(),s=(await sb.auth.getSession()).data.session;if(!s)throw new Error('no session');
const r=await sb.auth.signInWithOtp({email:s.user.email,options:{emailRedirectTo:location.origin+'/?recover=1',shouldCreateUser:false}});
if(r.error)throw r.error;
msg.textContent='שלחנו קישור אל '+s.user.email+'. פתח אותו (מהמכשיר הזה או מכל מכשיר) והקוד יוצג לך.'}
catch(e){msg.textContent='השליחה נכשלה. נסה שוב בעוד דקה.';btn.disabled=false}}

function decorate(){
const f=document.getElementById('lockForm');if(!f||f.dataset.rec)return;f.dataset.rec='1';
const isNew=!/נעול/.test((f.querySelector('h2')||{}).textContent||'');
if(isNew){const n=f.querySelector('.note');if(n)n.textContent='הקוד נשמר גם מוצפן בשרת, כך שאפשר לשחזר אותו דרך האימייל של החשבון. עדיין כדאי לרשום אותו במקום בטוח.';return}
const b=document.createElement('button');b.type='button';b.className='btn ghost';b.textContent='שכחתי קוד: שחזור במייל';
const m=document.createElement('div');m.className='hint';
b.onclick=()=>sendLink(b,m);
const out=f.querySelector('#btnOut');out.parentNode.insertBefore(b,out);out.parentNode.insertBefore(m,out)}

/* show the recovered code */
function showCode(code){
const o=document.createElement('div');o.style.cssText='position:fixed;inset:0;z-index:999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px';
o.innerHTML=`<div style="background:var(--panel,#fff);color:var(--ink,#111);border-radius:14px;max-width:420px;width:100%;padding:18px;text-align:center"><h2 style="margin:0 0 8px">הקוד הראשי שלך</h2><div id="rcCode" dir="ltr" style="font:600 22px/1.4 'IBM Plex Mono',monospace;word-break:break-all;background:rgba(0,0,0,.06);border-radius:10px;padding:12px;margin:10px 0;user-select:all">${esc(code)}</div><div class="hint">רשום אותו במקום בטוח. אחרי הסגירה הוא לא יוצג שוב בלי קישור חדש.</div><div class="sheet-a" style="margin-top:12px"><button type="button" class="btn" id="rcCp">העתק</button><button type="button" class="btn primary" id="rcOk">סגור</button></div></div>`;
document.body.appendChild(o);
o.querySelector('#rcCp').onclick=()=>A.copy?A.copy(code):navigator.clipboard.writeText(code);
o.querySelector('#rcOk').onclick=()=>o.remove();
const p=document.getElementById('pw1'),f=document.getElementById('lockForm');
if(p&&f&&/נעול/.test((f.querySelector('h2')||{}).textContent||'')){p.value=code;setTimeout(()=>{if(f.requestSubmit)f.requestSubmit();else f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}))},300)}}

async function fromLink(){
const clean=()=>{try{history.replaceState(null,'',location.pathname)}catch(e){}};
for(let i=0;i<40;i++){const sb=A.db();if(sb){const s=(await sb.auth.getSession()).data.session;if(s){
try{const r=await call('reveal');if(r.code){clean();showCode(r.code);return}}
catch(e){clean();A.toast(e.code==='not_enabled'?'שחזור במייל לא היה מופעל לפני כן, אז אין קוד שמור לשחזר.':'לא הצלחתי להציג את הקוד. בקש קישור חדש.');return}}}
await new Promise(r=>setTimeout(r,500))}}

/* unlocked device: switch on recovery by typing the code once */
function enableSheet(){
const S=A.sheet('rec','שחזור הקוד במייל',`<p class="hint" id="rcSt">בודק…</p><p>הקלד את הקוד הראשי פעם אחת כדי לשמור אותו מוצפן לשחזור דרך האימייל של החשבון.</p><label class="f">קוד ראשי<input id="rcIn" type="password" autocomplete="off"></label><div class="err" id="rcE"></div><div class="sheet-a"><button type="button" class="btn primary" id="rcGo">הפעל שחזור</button></div>`);
call('status').then(r=>{S.q('#rcSt').textContent=r.enabled?'השחזור פעיל. אפשר להקליד קוד שוב כדי לעדכן אותו.':'השחזור עדיין לא פעיל.'}).catch(()=>{S.q('#rcSt').textContent=''});
S.q('#rcGo').onclick=async()=>{const c=S.q('#rcIn').value,e=S.q('#rcE');e.textContent='בודק…';
if(!c){e.textContent='הקלד את הקוד.';return}
if(!(await codeOk(c))){e.textContent='הקוד לא תואם לתיק.';return}
if(await store(c)){S.close();A.toast('שחזור במייל פעיל')}else e.textContent='השמירה נכשלה. נסה שוב.'}}

function addTool(){const t=document.getElementById('tools'),l=document.getElementById('btnLock');
if(!t||!l||document.getElementById('btnRec'))return;
const b=document.createElement('button');b.type='button';b.className='btn';b.id='btnRec';b.textContent='שחזור קוד';b.onclick=enableSheet;t.insertBefore(b,l)}

new MutationObserver(()=>{decorate();addTool()}).observe(document.getElementById('root')||document.body,{childList:true,subtree:true});
decorate();addTool();
if(/[?&]recover=1/.test(location.search))fromLink();
})();
