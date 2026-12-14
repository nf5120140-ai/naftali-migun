/* דף צפייה ללקוח: קריאה בלבד, מוצפן בסיסמה. הקישור הוא /p#<id>; בלי הסיסמה אי אפשר לפענח. */
(function(){
const A=window.App,{esc}=A;
const tr=v=>String(v==null?'':v).trim();
const T='migun_shared_quotes';
const b64u=u=>{const a=new Uint8Array(u);let x='';for(let i=0;i<a.length;i+=0x8000)x+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(x).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const rnd=(n,al)=>{let s='';while(s.length<n){for(const x of crypto.getRandomValues(new Uint8Array(n)))if(x<224&&s.length<n)s+=al[x%al.length]}return s};
const ID_AL='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const PW_AL='abcdefghjkmnpqrstuvwxyz23456789ABCDEFGHJKLMNPQRSTUVWXYZ'.slice(0,56);
const siteOf=x=>tr(x.site);
let qrP=null;
const loadQr=()=>window.qrcode?Promise.resolve(window.qrcode):(qrP||(qrP=new Promise((res,rej)=>{const s=document.createElement('script');s.src='qrcode.js';s.onload=()=>res(window.qrcode);s.onerror=()=>{qrP=null;rej(new Error('qr'))};document.head.appendChild(s)})));
function qrSvg(Q,text){const q=Q(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:4,margin:12,scalable:true}).replace('<svg ','<svg style="width:100%;height:100%;display:block" ')}

async function snapshot(D,opt){
const so=s=>(opt.siteOpt&&opt.siteOpt.get(s))||{};
let Q=null;if(opt.siteOpt&&[...opt.siteOpt.values()].some(o=>o.c1||o.c2)){Q=await loadQr();Q.stringToBytes=Q.stringToBytesFuncs['UTF-8']}
const B=(A.cfg&&A.cfg().biz)||{};
const sites=[];
(D.equipment||[]).forEach(x=>{
const s=siteOf(x);
if(opt.sites&&!opt.sites.has(s))return;
let g=sites.find(o=>o.name===s);if(!g){g={name:s,devs:[]};sites.push(g)}
const links=A.devLinks(x,D).map(l=>({u:l.u,w:l.w,t:l.t||''}));
const d={title:A.devTitle(x),model:tr(x.model),location:tr(x.location),links};
const o=so(s);
if(o.u1&&(tr(x.user)||tr(x.pass))){d.user=tr(x.user);d.pass=tr(x.pass)}
if(o.u2&&(tr(x.user2)||tr(x.pass2))){d.user2=tr(x.user2);d.pass2=tr(x.pass2)}
if(o.c1&&tr(x.cloud)){d.cloud={text:tr(x.cloud),svg:qrSvg(Q,tr(x.cloud)),note:tr(x.cloudNote)};if(opt.cloudPass&&tr(x.cloudPass))d.cloud.pass=tr(x.cloudPass)}
if(o.c2&&tr(x.cloud2)){d.cloud2={text:tr(x.cloud2),svg:qrSvg(Q,tr(x.cloud2)),note:tr(x.cloudNote2)};if(opt.cloudPass&&tr(x.cloudPass2))d.cloud2.pass=tr(x.cloudPass2)}
if(opt.ports){const ps=(x.ports||[]).filter(p=>tr(p.port)||tr(p.extPort)).map(p=>({http:tr(p.extPort),data:tr(p.port),desc:tr(p.desc)}));if(ps.length)d.ports=ps;if(tr(x.ext))d.addr=tr(x.ext)}
g.devs.push(d)});
const snap={v:1,kind:'portal',client:A.clientName(D),biz:{name:B.trade||B.name||'נפתלי מיגון',phone:B.phone||'0585120140'},updated:new Date().toISOString(),sites};
if(opt.ports){const n={ext:tr(D.externalIp),server:tr(D.serverAddr)};if(n.ext||n.server)snap.net=n}
return snap;
}
async function publish(D,pw,opt){
const snap=await snapshot(D,opt);
const id=(D.portal&&D.portal.id)||rnd(22,ID_AL);
const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']);
const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:250000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt']);
const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(snap))));
const all=new Uint8Array(16+ct.length);all.set(salt,0);all.set(ct,16);
const r=await A.db().from(T).upsert({id,iv:b64u(iv),ct:b64u(all),updated_at:new Date().toISOString()},{onConflict:'id'});
if(r.error)throw r.error;
D.portal={id,at:Date.now()};A.markDirty();
return location.origin+location.pathname.replace(/[^/]*$/,'')+'p.html#'+id}
async function revoke(D){
const id=D.portal&&D.portal.id;if(!id)return;
const junk=crypto.getRandomValues(new Uint8Array(64));
const r=await A.db().from(T).upsert({id,iv:b64u(crypto.getRandomValues(new Uint8Array(12))),ct:b64u(junk),updated_at:new Date().toISOString()},{onConflict:'id'});
if(r.error)throw r.error;
delete D.portal;A.markDirty()}

function open(){
const D=A.ed.draft;if(!D)return;
if(A.ed.dirty)A.flush();
const names=[...new Set((D.equipment||[]).map(siteOf))];
const hasC1=(D.equipment||[]).some(x=>tr(x.cloud)),hasC2=(D.equipment||[]).some(x=>tr(x.cloud2)),hasCloud=hasC1||hasC2;
const hasU2=(D.equipment||[]).some(x=>tr(x.user2)||tr(x.pass2));
const hasSites=names.filter(Boolean).length>0;
const hasPorts=(D.equipment||[]).some(x=>(x.ports||[]).some(p=>tr(p.port)||tr(p.extPort)))||!!tr(D.serverAddr)||!!tr(D.externalIp);
const S=A.sheet('pt','דף צפייה ללקוח',`<div class="hint">הלקוח יקבל קישור ויצטרך סיסמה. הדף לקריאה בלבד: אפשר לפתוח את הכתובות, אי אפשר לשנות כלום. הוא מציג את מצב התיק ברגע היצירה; אחרי שינוי אצלך לחץ שוב על "צור/עדכן קישור".</div>
<div class="sec"><b>${hasSites?'אתרים ומה להציג בכל אתר':'מה להציג'}</b>
${names.map((n,i)=>{const L=(D.equipment||[]).filter(x=>siteOf(x)===n),has=f=>L.some(f);
const opts=[['u1','משתמש וסיסמה 1',has(x=>tr(x.user)||tr(x.pass)),0],['u2','משתמש וסיסמה 2',has(x=>tr(x.user2)||tr(x.pass2)),0],['c1','ברקוד ענן 1',has(x=>tr(x.cloud)),1],['c2','ברקוד ענן 2',has(x=>tr(x.cloud2)),1]];
return `<div style="border:1px solid var(--line,#ddd);border-radius:10px;padding:8px 10px;margin:6px 0">${hasSites?`<label style="display:flex;gap:8px;align-items:center;font-weight:700"><input type="checkbox" data-site="${i}" checked> <span>${n?esc(n):'ללא אתר'}</span></label>`:''}
<div style="display:flex;flex-wrap:wrap;gap:4px 16px;${hasSites?'padding-inline-start:26px;':''}margin-top:4px">${opts.map(o=>`<label style="display:flex;gap:6px;align-items:center${o[2]?'':';opacity:.55'}"><input type="checkbox" data-so="${i}:${o[0]}"${o[2]&&o[3]?' checked':''}${o[2]?'':' disabled data-empty="1"'}> <span>${o[1]}${o[2]?'':' <small>(לא הוזן בכרטיס)</small>'}</span></label>`).join('')}</div></div>`}).join('')}
</div>
<div class="hint" id="ptCw" hidden style="color:#B3261E">סימנת משתמש וסיסמה: כל מי שיכיר את סיסמת הדף יראה אותם.</div>
${hasPorts?`<label style="display:flex;gap:8px;align-items:center;margin:8px 0 4px"><input type="checkbox" id="ptPorts" checked> <span>להציג סיכום פורטים פתוחים (HTTP ושרת) וכתובות</span></label>`:''}
${hasCloud?`<label style="display:flex;gap:8px;align-items:center;margin:4px 0"><input type="checkbox" id="ptCloudPw" checked> <span>להציג גם סיסמת ענן ליד הברקוד</span></label>`:'<div class="hint">אין ברקוד ענן בציוד. אפשר להוסיף אותו בכרטיס ההתקנה.</div>'}
<label class="f">סיסמה ללקוח (לפחות 8 תווים)<div class="with-copy"><input id="ptPw" class="mono" dir="ltr" autocomplete="off" value="${rnd(10,PW_AL)}"><button type="button" class="icon-btn" id="ptGen" aria-label="סיסמה חדשה">↻</button></div></label>
<div class="hint" id="ptSt"></div>
<div id="ptOut" hidden><label class="f">קישור<div class="with-copy"><input id="ptLink" class="mono" dir="ltr" readonly><button type="button" class="icon-btn" id="ptCpL" aria-label="העתק קישור">⧉</button></div></label>
<div class="hint">את הסיסמה כדאי לשלוח בהודעה נפרדת, לא יחד עם הקישור.</div></div>
<div class="sheet-a"><button type="button" class="btn primary" id="ptMk">צור/עדכן קישור</button><button type="button" class="btn wa" id="ptWa" hidden>שלח קישור בוואטסאפ</button><button type="button" class="btn" id="ptCpP" hidden>העתק סיסמה</button>${D.portal?'<button type="button" class="btn danger" id="ptRv">בטל גישה</button>':''}</div>`);
if(!S)return;
const q=s=>S.q(s),st=q('#ptSt');
const ck=s=>{const e=q(s);return !!(e&&e.checked)};
const cw=()=>{q('#ptCw').hidden=![...S.qa('[data-so]')].some(c=>c.checked&&/:u[12]$/.test(c.dataset.so))};S.qa('[data-so]').forEach(c=>c.addEventListener('change',cw));
S.qa('[data-site]').forEach(c=>c.addEventListener('change',()=>S.qa(`[data-so^="${c.dataset.site}:"]`).forEach(x=>{x.disabled=!c.checked||!!x.dataset.empty})));
q('#ptGen').onclick=()=>{q('#ptPw').value=rnd(10,PW_AL)};
let link='';
q('#ptMk').onclick=async()=>{
const pw=q('#ptPw').value;if(pw.length<8){st.textContent='הסיסמה קצרה מדי. לפחות 8 תווים.';return}
const sel=new Set();S.qa('[data-site]').forEach(c=>{if(c.checked)sel.add(names[+c.dataset.site])});
if(hasSites&&!sel.size){st.textContent='בחר לפחות אתר אחד.';return}
const siteOpt=new Map();names.forEach((n,i)=>{const o={};['u1','u2','c1','c2'].forEach(k=>{o[k]=ck(`[data-so="${i}:${k}"]`)});siteOpt.set(n,o)});
const b=q('#ptMk');b.disabled=true;st.textContent='יוצר…';
try{link=await publish(D,pw,{sites:hasSites?sel:null,siteOpt,cloudPass:ck('#ptCloudPw'),ports:hasPorts&&q('#ptPorts').checked});
q('#ptLink').value=link;q('#ptOut').hidden=false;q('#ptWa').hidden=false;q('#ptCpP').hidden=false;
st.textContent='הקישור מוכן. השינוי בתיק יישמר אוטומטית.'}
catch(e){st.textContent='לא הצלחתי ליצור. בדוק חיבור ונסה שוב.'}finally{b.disabled=false}};
q('#ptCpL').onclick=()=>A.copy(q('#ptLink').value);
q('#ptCpP').onclick=()=>A.copy(q('#ptPw').value);
q('#ptWa').onclick=()=>{const ph=String(D.phone||'').replace(/\D/g,'').replace(/^0/,'972');
const t=`שלום ${tr(D.firstName)||''},\nזה הקישור לצפייה בפרטי המערכת שלך: ${link}\nהסיסמה תישלח בהודעה נפרדת.`;
A.openUrl('https://wa.me/'+ph+'?text='+encodeURIComponent(t))};
const rv=q('#ptRv');if(rv)rv.onclick=async()=>{if(!confirm('לבטל את הגישה לקישור הקיים?'))return;try{await revoke(D);st.textContent='הגישה בוטלה. אפשר ליצור קישור חדש.';rv.remove()}catch(e){st.textContent='לא הצלחתי לבטל. נסה שוב.'}};
}

function addBtn(){
const sum=document.getElementById('btnSum');
if(!sum||document.getElementById('btnPortal'))return;
const b=document.createElement('button');b.type='button';b.className='btn';b.id='btnPortal';b.textContent='דף ללקוח';b.onclick=open;
sum.before(b)}
new MutationObserver(addBtn).observe(document.body,{childList:true,subtree:true});addBtn();
})();
