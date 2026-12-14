(function(){
const A=window.App,{$,esc,ICON}=A;
const tr=v=>String(v??'').trim();

/* ======================================================================
   official receipts (קבלות) issued from the app.
   They live in their own table (migun_books): the number is given by the
   server, an issued receipt can never be changed or deleted, only
   cancelled, and every print / send is counted (first = מקור, then העתק).
   Plus the unified-structure export (קובץ במבנה אחיד, OPENFRMT 1.31).
   ====================================================================== */
const BT='migun_books',LT='migun_books_log',RT=400,CFG='cfg_books';
const SW={name:'תיק לקוחות מיגון',ver:'1.0'};
const PM={cash:'מזומן',cheque:"צ'ק",transfer:'העברה בנקאית',card:'כרטיס אשראי',app:'אפליקציית תשלום',other:'אחר'};
const PMCODE={cash:1,cheque:2,card:3,transfer:4,app:9,other:9};
const DOCTYPES=[[100,'הזמנה'],[200,'תעודת משלוח'],[210,'תעודת החזרה'],[300,'חשבונית / חשבון עסקה'],[305,'חשבונית מס'],[320,'חשבונית מס קבלה'],[330,'חשבונית מס זיכוי'],[400,'קבלה'],[405,'קבלה על תרומות']];
const OWN_FROM='2027-01-01'; /* until this date receipts are issued in Morning (through the API); from it, by the app itself */
const SQL_LINK='https://supabase.com/dashboard/project/anghaickxsvaaolyhrfn/sql/new';
const pad=(v,n=2)=>String(v).padStart(n,'0');
const M=v=>`<span class="mn">${v<0?'-'+A.money(-v):A.money(v)}</span>`;
/* on the document itself amounts always show agorot: ₪500.50 */
const M2=v=>{v=+v||0;const t='₪'+Math.abs(v).toLocaleString('he-IL',{minimumFractionDigits:2,maximumFractionDigits:2});return `<span class="mn">${v<0?'-':''}${t}</span>`};
const waPhone=p=>{let d=String(p||'').replace(/\D/g,'');if(!d)return '';if(d.startsWith('00'))d=d.slice(2);if(d.startsWith('0'))d='972'+d.slice(1);return d};
const addDays=(s,k)=>{const [y,m,d]=s.split('-').map(Number);const t=new Date(y,m-1,d+k);return t.getFullYear()+'-'+pad(t.getMonth()+1)+'-'+pad(t.getDate())};
const when=t=>{const d=new Date(t);return isNaN(d)?'':d.toLocaleString('he-IL',{day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'})};
/* Israeli ID / business number check digit */
const idOk=s=>{s=String(s||'').replace(/\D/g,'');if(!s||s.length>9)return false;s=s.padStart(9,'0');let t=0;for(let i=0;i<9;i++){const d=+s[i]*(i%2+1);t+=d>9?d-9:d}return t%10===0};
A.idOk=idOk;

/* ---------- business details printed on every receipt ---------- */
function bcfg(){
const q=A.cfg?A.cfg().biz||{}:{};const r=A.recs.get(CFG);
return{name:'נפתלי קמפה',trade:q.name||'נפתלי מיגון',osek:'',street:'',house:'',city:'',zip:'',phone:q.phone||'',email:q.email||'',reg:'',note:'',ownFrom:OWN_FROM,...(r?r.data:{})};
}
A.booksCfg=bcfg;
const mode=()=>A.today()>=(bcfg().ownFrom||OWN_FROM)?'own':'morning';
A.receiptMode=mode;
const bizReady=()=>{const b=bcfg();return idOk(b.osek)&&tr(b.name)};

/* ---------- the receipts themselves (read from the server) ---------- */
let books=null,booksErr='',loading=null,logs=null;
const missing=e=>/does not exist|Could not find|PGRST20[25]|42P01|42883|schema cache/i.test(String((e&&(e.message||e.code))||e));
A.loadBooks=(force)=>{
if(loading)return loading;if(books&&!force)return Promise.resolve(books);
const db=A.db&&A.db();if(!db)return Promise.resolve([]);
loading=(async()=>{try{const r=await db.from(BT).select('*').order('num',{ascending:true});if(r.error)throw r.error;books=r.data||[];booksErr=''}
catch(e){booksErr=missing(e)?'missing':A.errMsg(e);if(!books)books=[]}
finally{loading=null}
if(A.tab==='money'){A.renderList();if(!A.ed.id)A.renderDetail()}else A.renderList();
return books})();
return loading;
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&books)A.loadBooks(true)});
const bid=b=>'bk_'+b.doc_type+'_'+b.num;
function toDoc(b){const d=b.data||{},c=d.client||{};
return{type:'receipt',own:1,num:String(b.num),date:b.doc_date,total:b.cancelled_at?0:+b.total,client:c.name||'',clientId:c.clientId||'',phone:c.phone||'',title:d.desc||'',
pays:(d.pays||[]).map(p=>({amount:p.amount,date:p.date||b.doc_date,method:PM[p.method]||p.method})),cancelledBy:b.cancelled_at?'ביטול':''}}
/* used by the finance tab: own receipts count as income like Morning receipts */
A.bookDocs=()=>{if(!A.loaded){books=null;logs=null;return []}if(books===null){A.loadBooks();return []}return books.map(b=>({id:bid(b),d:toDoc(b)}))};
const findBook=id=>(books||[]).find(b=>bid(b)===id);

function rpcErr(e){
const m=String((e&&(e.message||e.code))||e);
if(missing(e))return 'הטבלאות של הקבלות עוד לא קיימות. צריך להריץ פעם אחת את קובץ ה-SQL (migun_books.sql).';
const T={future_date:'אי אפשר להפיק קבלה בתאריך עתידי.',old_date:'אפשר להפיק קבלה עד 7 ימים אחורה בלבד.',date_before_last:'התאריך מוקדם מהקבלה האחרונה. קבלות חייבות להיות לפי סדר התאריכים.',
total_mismatch:'סכום אמצעי התשלום לא שווה לסה"כ.',no_client:'חסר שם המשלם.',no_biz:'חסרים פרטי העסק (מספר עוסק).',bad_total:'הסכום חייב להיות גדול מאפס.',
already_started:'כבר הופקו קבלות, אי אפשר לשנות את המספר הראשון.',not_found_or_cancelled:'הקבלה כבר בוטלה.',no_reason:'צריך לכתוב סיבת ביטול.',books_locked:'מסמך שהופק נעול לשינויים.'};
for(const k in T)if(m.includes(k))return T[k];
return A.errMsg(e);
}

/* ======================================================================
   the receipt document
   ====================================================================== */
const CSS=`
.rd-lab{display:inline-block;margin-top:6px;border:2px solid #1B1F23;border-radius:4px;padding:2px 10px;font-weight:700;font-size:14px;color:#1B1F23}
.rd-lab.copy{border-color:#777;color:#555}
.rd-lab.draft{border-style:dashed;border-color:#B3261E;color:#B3261E}
.rd-x{border:2px solid #B3261E;color:#B3261E;border-radius:6px;padding:8px 12px;font-weight:700;margin:0 0 12px}
.rd-id{font-size:13px;color:#444}
.rv-st{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 10px}
.rv-doc{border:1px solid var(--line);border-radius:var(--r);overflow:auto;max-height:52vh;background:#fff}
.rv-doc .qdoc{padding:22px 20px}
.rc-pay{border:1px solid var(--line);border-radius:var(--r);padding:10px;margin-bottom:8px;background:var(--panel)}
.rc-pay .grid{gap:8px}
.rc-top{display:flex;gap:8px;align-items:end;flex-wrap:wrap}
.rc-top>label{flex:1 1 150px}
.rc-tot{font-size:1.2rem;font-weight:700;margin:8px 0}
.rc-warn{background:var(--warn-soft);color:var(--warn);border-radius:8px;padding:8px 10px;margin-bottom:10px}
.uf-ok{background:var(--ok-soft);color:var(--ok);border-radius:8px;padding:10px 12px;font-weight:700}
.uf-t{width:100%;border-collapse:collapse;font-size:.92rem;margin:6px 0}
.uf-t th,.uf-t td{border-bottom:1px solid var(--line);padding:6px 8px;text-align:right}
.uf-t .m{text-align:left;font-variant-numeric:tabular-nums}
.uf-dl{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;margin:8px 0}
.uf-dl dt{color:var(--muted)}.uf-dl dd{margin:0;text-align:right}
.bk-note{border:1px dashed var(--line);border-radius:var(--r);padding:10px 12px;margin:8px}
.uf-print{font-family:"Assistant",Arial,sans-serif;color:#1B1F23;direction:rtl}
.uf-print h2{font-size:18px;margin:0 0 8px}.uf-print h3{font-size:15px;margin:18px 0 6px}
.uf-print table{width:100%;border-collapse:collapse;font-size:13px}.uf-print td,.uf-print th{border:1px solid #BBB;padding:5px 8px;text-align:right}
`;
const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);

function payDetails(p){
const x=[];
if(p.method==='cheque'){x.push(`בנק ${p.bank||'—'}`,`סניף ${p.branch||'—'}`,`חשבון ${p.account||'—'}`,`צ'ק מס' ${p.chequeNum||'—'}`);if(p.due)x.push('לפירעון '+A.fmtDate(p.due))}
else if(p.method==='card'){if(p.last4)x.push('כרטיס המסתיים ב־'+p.last4);if(p.brand)x.push(p.brand);if(p.cardType==='2')x.push(`${p.installments||''} תשלומים`.trim())}
else if(p.method==='transfer'){if(p.bank)x.push('לבנק '+p.bank);if(p.ref)x.push('אסמכתא '+p.ref)}
else if(p.method==='app'){if(p.app)x.push(p.app);if(p.ref)x.push('אסמכתא '+p.ref)}
else if(p.method==='other'){if(p.desc)x.push(p.desc)}
return x.join(' · ');
}
/* label: 'מקור' | 'העתק' | 'draft' | '' (screen view) */
function receiptHtml(b,label){
const d=b.data||{},B=d.biz||{},c=d.client||{};
const addr=[[B.street,B.house].filter(Boolean).join(' '),[B.city,B.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
const lab=label==='draft'?'<div class="rd-lab draft">טיוטה · לא מסמך</div>':label==='מקור'?'<div class="rd-lab">מקור</div>':label==='העתק'?'<div class="rd-lab copy">העתק נאמן למקור</div>':'';
return `<div class="qdoc" dir="rtl">
<div class="qd-h"><div class="qd-biz">${(()=>{const r=A.recs.get('cfg_demand'),l=r&&r.data&&r.data.logo;return l?`<img src="${esc(l)}" alt="" style="display:block;max-width:170px;max-height:80px;object-fit:contain;margin:0 0 6px">`:''})()}<div class="qd-name">${esc(B.trade||B.name)}</div>${B.trade&&B.name&&B.trade!==B.name?`<div class="qd-subt">${esc(B.name)}</div>`:''}<div>עוסק פטור מס' ${esc(B.osek)}</div>${addr?`<div>${esc(addr)}</div>`:''}<div dir="ltr" class="qd-ltr">${esc([B.phone,B.email].filter(Boolean).join(' · '))}</div></div>
<div class="qd-ttl"><div class="qd-k">קבלה</div><div class="qd-num">${b.num?esc(b.num):'—'}</div><div>${esc(A.fmtDate(b.doc_date))}</div>${lab}</div></div>
<div class="qd-rule"></div>
${b.cancelled_at?`<div class="rd-x">המסמך בוטל ב־${esc(when(b.cancelled_at))}${b.cancel_reason?' · '+esc(b.cancel_reason):''}</div>`:''}
<div class="qd-to"><div><b>התקבל מאת:</b> ${esc(c.name)}${c.taxId?` <span class="rd-id">· ת.ז. / ח.פ. ${esc(c.taxId)}</span>`:''}</div>${c.address?`<div>${esc(c.address)}</div>`:''}${c.phone?`<div dir="ltr" class="qd-ltr">${esc(c.phone)}</div>`:''}</div>
${tr(d.desc)?`<h2 class="qd-title">עבור: ${esc(d.desc)}</h2>`:''}
<table class="qd-t"><thead><tr><th>אמצעי תשלום</th><th>פרטים</th><th>תאריך</th><th class="m">סכום</th></tr></thead><tbody>
${(d.pays||[]).map(p=>`<tr><td>${esc(PM[p.method]||p.method)}</td><td>${esc(payDetails(p))}</td><td>${esc(A.fmtDate(p.date||b.doc_date))}</td><td class="m">${M2(A.num(p.amount))}</td></tr>`).join('')}
</tbody></table>
<div class="qd-sum"><div class="qd-grand"><span>סה"כ התקבל</span><span>${M2(A.num(b.total))}</span></div></div>
${tr(d.note)?`<div class="qd-notes">${esc(d.note).replace(/\n/g,'<br>')}</div>`:''}
<div class="qd-foot">עוסק פטור, לא נגבה מע"מ.${B.note?'<br>'+esc(B.note):''}<br><span style="font-size:11.5px;color:#777">הופק ב־${esc(when(b.issued_at||Date.now()))} באמצעות ${esc((d.sw&&d.sw.name)||SW.name)} ${esc((d.sw&&d.sw.ver)||'')}${d.sw&&d.sw.reg?` · מס' רישום תוכנה ${esc(d.sw.reg)}`:''}</span></div>
</div>`;
}
function printHtml(html,title){
let a=document.getElementById('printArea');if(!a){a=document.createElement('div');a.id='printArea';document.body.appendChild(a)}
a.innerHTML=html;const old=document.title;document.title=title;document.body.classList.add('printing');
const done=()=>{document.body.classList.remove('printing');a.innerHTML='';document.title=old;window.removeEventListener('afterprint',done)};
window.addEventListener('afterprint',done);setTimeout(()=>window.print(),50);
}

/* ---------- link for the client (same encrypted page as online quotes) ---------- */
const SHARE_T='migun_shared_quotes';
const b64u=u=>{const a=new Uint8Array(u);let s='';for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const rndId=n=>{const al='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';let s='';while(s.length<n){for(const x of crypto.getRandomValues(new Uint8Array(n)))if(x<224&&s.length<n)s+=al[x%56]}return s};
async function publishReceipt(b,label){
const raw=crypto.getRandomValues(new Uint8Array(32)),id=rndId(22);
const k=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt']);
const B=(b.data&&b.data.biz)||{};
const snap={v:1,kind:'receipt',html:receiptHtml(b,label),num:String(b.num),to:(b.data.client||{}).name||'',title:b.data.desc||'',total:+b.total,biz:{name:B.trade||B.name,phone:B.phone,email:B.email}};
const iv=crypto.getRandomValues(new Uint8Array(12));
const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(JSON.stringify(snap)));
const r=await A.db().from(SHARE_T).upsert({id,iv:b64u(iv),ct:b64u(ct),updated_at:new Date().toISOString()},{onConflict:'id'});
if(r.error)throw r.error;
return `${location.origin}/q#${id}.${b64u(raw)}`;
}

/* every time a receipt goes out: the server says whether this is the original */
async function goOut(b,how){
const r=await A.db().rpc('migun_book_out',{p_type:b.doc_type,p_num:b.num,p_how:how});
if(r.error)throw r.error;
const before=+r.data;b.prints=before+1;if(!b.first_out_at)b.first_out_at=new Date().toISOString();logs=null;
return before===0?'מקור':'העתק';
}

/* ======================================================================
   viewer
   ====================================================================== */
A.openBook=id=>{
const b=findBook(id);if(!b){A.toast('הקבלה לא נמצאה');return}
const d=b.data||{},c=d.client||{};
const S=A.sheet('rv',`קבלה ${esc(b.num)}${b.cancelled_at?' · מבוטלת':''}`,`
<div class="rv-st">${b.cancelled_at?`<span class="pill st-x">בוטלה</span>`:'<span class="pill paid">הופקה</span>'}<span class="hint" id="rvSt"></span></div>
<div class="rv-doc" id="rvDoc"></div>
<div class="sheet-a" style="flex-wrap:wrap">
<button type="button" class="btn primary" id="rvPr">הדפסה / PDF</button>
<button type="button" class="btn wa" id="rvWa">${ICON.send} שליחה בוואטסאפ</button>
<button type="button" class="btn" id="rvMail">מייל</button>
<button type="button" class="btn" id="rvLink">${ICON.copy} קישור</button>
${c.clientId&&A.recs.get(c.clientId)?'<button type="button" class="btn ghost" id="rvCl">כרטיס הלקוח</button>':''}
${b.cancelled_at?'':'<button type="button" class="btn danger" id="rvX">ביטול קבלה</button>'}
</div>
<details style="margin-top:10px" id="rvLogD"><summary class="hint" style="cursor:pointer">היסטוריית המסמך</summary><div id="rvLog" class="hint">טוען…</div></details>`,true);
const draw=()=>{S.q('#rvDoc').innerHTML=receiptHtml(b,'');S.q('#rvSt').textContent=b.prints?`יצאו ${b.prints} עותקים. הראשון יצא כמקור ב־${when(b.first_out_at)}, השאר כהעתק.`:'המקור עוד לא יצא. ההדפסה או השליחה הראשונה תסומן "מקור", וכל הבאות "העתק".'};
draw();
const busy=(btn,on)=>{btn.disabled=on};
S.q('#rvPr').onclick=async()=>{const btn=S.q('#rvPr');busy(btn,true);try{const lab=await goOut(b,'print');draw();printHtml(receiptHtml(b,lab),`קבלה ${b.num} - ${c.name||''}`)}catch(e){A.toast(rpcErr(e))}finally{busy(btn,false)}};
const sendLink=async(how,make)=>{const w=how==='copy'?null:window.open('about:blank','_blank');
try{const lab=await goOut(b,how);draw();const url=await publishReceipt(b,lab);const B=d.biz||{};
const text=`שלום ${c.name||''},\nמצורפת קבלה מס' ${b.num} על סך ${A.money(b.total)}${d.desc?' עבור '+d.desc:''}.\n${url}\nתודה,\n${B.trade||B.name||''}${B.phone?' · '+B.phone:''}`;
const target=make(text,url);
if(how==='copy'){await A.copy(url);return}
if(w){w.location.href=target}else A.openUrl(target)}
catch(e){if(w)w.close();A.toast(rpcErr(e))}};
S.q('#rvWa').onclick=()=>sendLink('whatsapp',t=>'https://wa.me/'+waPhone(c.phone)+'?text='+encodeURIComponent(t));
S.q('#rvMail').onclick=()=>sendLink('email',t=>`mailto:${encodeURIComponent(c.email||'')}?subject=${encodeURIComponent('קבלה מס\' '+b.num)}&body=${encodeURIComponent(t)}`);
S.q('#rvLink').onclick=()=>sendLink('copy',(t,u)=>u);
const cl=S.q('#rvCl');if(cl)cl.onclick=()=>{S.close();A.setTab('clients');A.open(c.clientId)};
const x=S.q('#rvX');if(x)x.onclick=()=>{
const X=A.sheet('rx','ביטול קבלה '+esc(b.num),`<p class="hint">קבלה שהופקה לא נמחקת. היא נשארת בספרים ומסומנת "מבוטלת", עם הסיבה. אחר כך אפשר להפיק קבלה חדשה ונכונה.</p>
<label class="f">סיבת הביטול<input id="rxR" placeholder="למשל: טעות בסכום"></label><div class="err" id="rxE"></div>
<div class="sheet-a"><button type="button" class="btn danger" id="rxOk">בטל את הקבלה</button></div>`);
X.q('#rxR').focus();
A.bindDelete(X.q('#rxOk'),'בטל את הקבלה',async()=>{const reason=tr(X.q('#rxR').value);if(!reason){X.q('#rxE').textContent='צריך לכתוב סיבה.';return}
try{const r=await A.db().rpc('migun_book_cancel',{p_type:b.doc_type,p_num:b.num,p_reason:reason});if(r.error)throw r.error;b.cancelled_at=r.data;b.cancel_reason=reason;logs=null;X.close();S.close();A.toast('הקבלה בוטלה');A.renderList();if(!A.ed.id)A.renderDetail();A.openBook(id)}catch(e){X.q('#rxE').textContent=rpcErr(e)}})};
S.q('#rvLogD').addEventListener('toggle',async()=>{if(!S.q('#rvLogD').open)return;const L=S.q('#rvLog');
try{const r=await A.db().from(LT).select('at,action,info').eq('doc_type',b.doc_type).eq('num',b.num).order('at',{ascending:true});if(r.error)throw r.error;
const NM={issue:'הופקה',out:'יצאה',cancel:'בוטלה'},HOW={print:'הדפסה',whatsapp:'וואטסאפ',email:'מייל',copy:'קישור'};
L.innerHTML=(r.data||[]).map(x=>`<div>${esc(when(x.at))} · ${esc(NM[x.action]||x.action)}${x.action==='out'?` (${esc(HOW[x.info&&x.info.how]||'')}, ${x.info&&x.info.copy?'העתק':'מקור'})`:''}${x.action==='cancel'&&x.info?' · '+esc(x.info.reason||''):''}</div>`).join('')||'אין רישומים.'}
catch(e){L.textContent=rpcErr(e)}});
};

/* ======================================================================
   issuing a receipt
   ====================================================================== */
const newPay=(o={})=>({method:'transfer',amount:'',date:A.today(),bank:'',branch:'',account:'',chequeNum:'',due:'',last4:'',brand:'',cardType:'1',installments:'',app:'',ref:'',desc:'',...o});
function payRow(p,i,viaM){
const f=(k,l,o={})=>`<label class="f">${l}<input data-pk="${k}" data-pi="${i}" value="${esc(p[k])}"${o.t?` type="${o.t}"`:''}${o.im?` inputmode="${o.im}"`:''}${o.cls?` class="${o.cls}"`:''}${o.ph?` placeholder="${esc(o.ph)}"`:''}${o.max?` maxlength="${o.max}"`:''}></label>`;
let ext='';
if(p.method==='cheque')ext=f('bank','בנק (מספר)',{im:'numeric',cls:'mono',max:3})+f('branch','סניף',{im:'numeric',cls:'mono',max:4})+f('account','מספר חשבון',{im:'numeric',cls:'mono',max:15})+f('chequeNum',"מספר צ'ק",{im:'numeric',cls:'mono',max:10})+f('due','תאריך פירעון',{t:'date'});
else if(p.method==='card')ext=f('last4','4 ספרות אחרונות',{im:'numeric',cls:'mono',max:4})+f('brand','סוג כרטיס',{ph:'ויזה, מאסטרקארד…'})+`<label class="f">סוג עסקה<select data-pk="cardType" data-pi="${i}"><option value="1"${p.cardType!=='2'?' selected':''}>רגילה</option><option value="2"${p.cardType==='2'?' selected':''}>תשלומים</option></select></label>`+(p.cardType==='2'?f('installments','מספר תשלומים',{im:'numeric',max:2}):'');
else if(p.method==='transfer')ext=f('bank','לבנק',{ph:'מזרחי'})+f('ref','אסמכתא',{cls:'mono'});
else if(p.method==='app')ext=f('app','אפליקציה',{ph:'ביט / פייבוקס'})+f('ref','אסמכתא',{cls:'mono'});
else if(p.method==='other')ext=f('desc','פירוט');
return `<div class="rc-pay"><div class="grid">
<label class="f">אמצעי תשלום<select data-pk="method" data-pi="${i}">${Object.entries(PM).filter(([k])=>!(viaM&&k==='other')).map(([k,l])=>`<option value="${k}"${p.method===k?' selected':''}>${l}</option>`).join('')}</select></label>
${f('amount','סכום ₪',{t:'number',im:'decimal',cls:'mono'})}${f('date','תאריך התשלום',{t:'date'})}${ext}
</div>${i?`<button type="button" class="btn ghost sm" data-pdel="${i}">${ICON.del} הסר</button>`:''}</div>`;
}
/* ---------- before the cutoff: the receipt is issued in Morning ---------- */
const FN='https://demo.invalid/functions/v1/migun-morning',PUB='demo-key';
const MERR={no_key:'החיבור למורנינג עוד לא הוגדר: צריך להוסיף את מפתחות ה־API של מורנינג בהגדרות השרת (MORNING_API_ID ו־MORNING_API_SECRET).',bad_key:'מורנינג דחו את מפתחות ה־API. צריך לבדוק אותם.',forbidden:'אין הרשאה. התחבר מחדש.',net:'אין חיבור לאינטרנט. הקבלה לא הופקה.',bad_method:'אמצעי התשלום הזה לא נתמך בהפקה דרך מורנינג.',no_client:'חסר שם המשלם.'};
async function issueInMorning(rc){
let tok='';try{const s=await A.db().auth.getSession();tok=(s&&s.data&&s.data.session&&s.data.session.access_token)||''}catch(e){}
let r;try{r=await fetch(FN,{method:'POST',headers:{'Content-Type':'application/json',apikey:PUB,Authorization:'Bearer '+tok},body:JSON.stringify({action:'issue',receipt:rc})})}catch(e){throw Object.assign(new Error('net'),{code:'net'})}
let j={};try{j=await r.json()}catch(e){}
if(!r.ok||!j.doc){const e=new Error(j.detail||j.error||('HTTP '+r.status));e.code=j.error||'';e.detail=j.detail||'';throw e}
return j;
}
const mErr=e=>MERR[e&&e.code]||('מורנינג לא הפיקו את הקבלה'+(e&&(e.detail||e.message)?': '+(e.detail||e.message):'.'));
function morningDone(doc,url,c){
const S=A.sheet('md2',`קבלה ${esc(doc.num)} הופקה במורנינג`,`
<p>הקבלה הופקה במורנינג, שם נשמר המסמך הרשמי, והיא נוספה גם לתיק כאן${c.clientId?' ולכרטיס הלקוח':''}.</p>
<div class="sheet-a" style="flex-wrap:wrap">${url?`<button type="button" class="btn primary" id="m2Open">${ICON.open} פתח את הקבלה</button>`:''}
<button type="button" class="btn wa" id="m2Wa">${ICON.send} שליחה בוואטסאפ</button>${url?`<button type="button" class="btn" id="m2Cp">${ICON.copy} העתק קישור</button>`:''}</div>
${url?'':'<p class="hint">מורנינג לא החזירו קישור למסמך. אפשר לפתוח אותו באפליקציה של מורנינג.</p>'}`);
const B=bcfg();
const text=`שלום ${c.name||''},\nמצורפת קבלה מס' ${doc.num} על סך ${A.money(doc.total)}${doc.title?' עבור '+doc.title:''}.${url?'\n'+url:''}\nתודה,\n${B.trade||B.name||''}${B.phone?' · '+B.phone:''}`;
const o=S.q('#m2Open');if(o)o.onclick=()=>A.openUrl(url);
S.q('#m2Wa').onclick=()=>A.openUrl('https://wa.me/'+waPhone(c.phone)+'?text='+encodeURIComponent(text));
const cp=S.q('#m2Cp');if(cp)cp.onclick=()=>A.copy(url);
}

A.newReceipt=(o={})=>{
const viaM=mode()==='morning';
if(!viaM&&booksErr==='missing'){A.toast(rpcErr('does not exist'));return}
if(!viaM&&!bizReady()){A.toast('קודם ממלאים את פרטי העסק לקבלות');openBooksSettings(()=>A.newReceipt(o));return}
const cl=o.clientId&&A.recs.get(o.clientId);const cd=cl?cl.data:{};
const R={client:{clientId:o.clientId||'',name:cl?A.clientName(cd):(o.name||''),taxId:tr(cd.hp||o.taxId),phone:tr(cd.phone||o.phone),address:tr(cd.address),email:tr(cd.email)},
date:A.today(),desc:o.desc||'',note:'',pays:[newPay({amount:o.amount?String(Math.round(o.amount*100)/100):''})],fromDoc:o.fromDoc||''};
const clients=A.all('client');
const S=A.sheet('rc',viaM?'קבלה חדשה · במורנינג':'קבלה חדשה',`
<div class="rc-warn" id="rcInfo">${viaM?`הקבלה תופק במורנינג (מסמך רשמי עם המספור של מורנינג) ותישמר גם כאן. מ־${esc(A.fmtDate(bcfg().ownFrom||OWN_FROM))} הקבלות יופקו מהאפליקציה עצמה.`:'קבלה שמופקת היא מסמך רשמי: היא מקבלת מספר רץ, ואי אפשר למחוק או לשנות אותה אחר כך, רק לבטל.'}</div>
<div class="sec"><h3>ממי התקבל</h3><div class="grid">
<label class="f">שם המשלם<input id="rcN" list="rcDl" value="${esc(R.client.name)}" autocomplete="off"></label>
<label class="f">ת.ז. / ח.פ. (לא חובה)<input id="rcTax" class="mono" inputmode="numeric" value="${esc(R.client.taxId)}"></label>
<label class="f">טלפון<input id="rcP" class="mono" type="tel" value="${esc(R.client.phone)}"></label>
<label class="f">כתובת<input id="rcA" value="${esc(R.client.address)}"></label>
</div>${A.datalist('rcDl',clients.map(c=>A.clientName(c.d)))}<div class="hint" id="rcCl"></div></div>
<div class="sec"><h3>פרטים</h3><div class="grid">
<label class="f">תאריך הקבלה<input id="rcD" type="date" value="${R.date}" min="${addDays(A.today(),-7)}" max="${A.today()}"></label>
<label class="f" style="grid-column:span 2">עבור<input id="rcDesc" value="${esc(R.desc)}" placeholder="למשל: התקנת 4 מצלמות"></label>
</div></div>
<div class="sec"><h3>אמצעי תשלום</h3><div id="rcPays"></div><button type="button" class="btn ghost add" id="rcAdd">${ICON.plus} אמצעי תשלום נוסף</button>
<div class="rc-tot" id="rcTot"></div></div>
<label class="f">הערה שתופיע בקבלה (לא חובה)<textarea id="rcNote" rows="2"></textarea></label>
<div class="err" id="rcE"></div>
<details id="rcPvD"><summary class="hint" style="cursor:pointer">תצוגה מקדימה</summary><div class="rv-doc" id="rcPv"></div></details>
<div class="sheet-a"><button type="button" class="btn primary" id="rcGo">הפק קבלה</button></div>`,true);
const read=()=>{R.client.name=tr(S.q('#rcN').value);R.client.taxId=tr(S.q('#rcTax').value);R.client.phone=tr(S.q('#rcP').value);R.client.address=tr(S.q('#rcA').value);R.date=S.q('#rcD').value;R.desc=tr(S.q('#rcDesc').value);R.note=S.q('#rcNote').value.trim()};
const total=()=>Math.round(R.pays.reduce((s,p)=>s+A.num(p.amount),0)*100)/100;
const fake=()=>({doc_type:RT,num:'',doc_date:R.date,issued_at:new Date().toISOString(),total:total(),data:payload()});
const payload=()=>{const B=bcfg();return{biz:{name:tr(B.name),trade:tr(B.trade),osek:String(B.osek).replace(/\D/g,''),street:tr(B.street),house:tr(B.house),city:tr(B.city),zip:tr(B.zip),phone:tr(B.phone),email:tr(B.email),note:tr(B.note)},
client:{...R.client},desc:R.desc,note:R.note,pays:R.pays.map(p=>{const o={method:p.method,amount:Math.round(A.num(p.amount)*100)/100,date:p.date||R.date};
({cheque:['bank','branch','account','chequeNum','due'],card:['last4','brand','cardType','installments'],transfer:['bank','ref'],app:['app','ref'],other:['desc']}[p.method]||[]).forEach(k=>{if(tr(p[k]))o[k]=tr(p[k])});return o}),
sw:{name:SW.name,ver:SW.ver,reg:tr(B.reg)},fromDoc:R.fromDoc||''}};
const drawPays=()=>{S.q('#rcPays').innerHTML=R.pays.map((p,i)=>payRow(p,i,viaM)).join('');S.q('#rcTot').innerHTML='סה"כ: '+M(total());
S.qa('[data-pdel]').forEach(b=>b.onclick=()=>{R.pays.splice(+b.dataset.pdel,1);drawPays()})};
drawPays();
const pv=()=>{if(S.q('#rcPvD').open){read();S.q('#rcPv').innerHTML=receiptHtml(fake(),'draft')}};
S.q('#rcPvD').addEventListener('toggle',pv);
S.q('#rcPays').addEventListener('input',e=>{const t=e.target,i=t.dataset.pi,k=t.dataset.pk;if(i==null)return;R.pays[+i][k]=t.value;if(k==='method'||k==='cardType'){drawPays()}else S.q('#rcTot').innerHTML='סה"כ: '+M(total());pv()});
S.q('#rcPays').addEventListener('change',e=>{const t=e.target;if(t.tagName==='SELECT'){R.pays[+t.dataset.pi][t.dataset.pk]=t.value;drawPays();pv()}});
S.q('#rcAdd').onclick=()=>{R.pays.push(newPay({amount:''}));drawPays()};
S.q('#rcN').addEventListener('change',()=>{const v=A.norm(S.q('#rcN').value);const m=clients.find(c=>A.norm(A.clientName(c.d))===v);
if(m){R.client.clientId=m.id;const d=m.d;if(!tr(S.q('#rcTax').value))S.q('#rcTax').value=tr(d.hp);if(!tr(S.q('#rcP').value))S.q('#rcP').value=tr(d.phone);if(!tr(S.q('#rcA').value))S.q('#rcA').value=tr(d.address);R.client.email=tr(d.email);S.q('#rcCl').textContent='מקושר לכרטיס הלקוח.'}
else{R.client.clientId='';S.q('#rcCl').textContent=v?'לא נמצא כרטיס לקוח בשם הזה. הקבלה תופק בלי קישור לכרטיס.':''}pv()});
if(R.client.clientId)S.q('#rcCl').textContent='מקושר לכרטיס הלקוח.';
['#rcTax','#rcP','#rcA','#rcD','#rcDesc','#rcNote'].forEach(s=>S.q(s).addEventListener('input',pv));
const check=()=>{read();
if(!R.client.name)return 'חסר שם המשלם.';
if(R.client.taxId&&!idOk(R.client.taxId))return 'מספר ת.ז. / ח.פ. של הלקוח לא תקין. אפשר להשאיר ריק.';
if(!R.date)return 'חסר תאריך.';if(R.date>A.today())return 'אי אפשר תאריך עתידי.';if(R.date<addDays(A.today(),-7))return 'אפשר עד 7 ימים אחורה.';
const last=viaM?'':(books||[]).reduce((m,b)=>b.doc_date>m?b.doc_date:m,'');if(last&&R.date<last)return `התאריך מוקדם מהקבלה האחרונה (${A.fmtDate(last)}).`;
for(const [i,p] of R.pays.entries()){const n=`אמצעי תשלום ${i+1}: `;
if(!(A.num(p.amount)>0))return n+'חסר סכום.';
if(viaM&&p.method==='other')return n+'בהפקה דרך מורנינג בוחרים אמצעי תשלום מהרשימה (לא "אחר").';
if(p.method==='cheque'&&!(/^\d+$/.test(tr(p.bank))&&/^\d+$/.test(tr(p.branch))&&/^\d+$/.test(tr(p.account))&&/^\d+$/.test(tr(p.chequeNum))))return n+"בצ'ק צריך בנק, סניף, חשבון ומספר צ'ק (ספרות בלבד).";
if(p.method==='card'&&tr(p.last4)&&!/^\d{4}$/.test(tr(p.last4)))return n+'4 ספרות אחרונות של הכרטיס.'}
if(!(total()>0))return 'הסכום חייב להיות גדול מאפס.';
return ''};
let armed=false,armT;const go=S.q('#rcGo');
go.onclick=async()=>{const err=check();S.q('#rcE').textContent=err;if(err)return;
if(!armed){armed=true;go.classList.add('arm');go.textContent=`לחץ שוב להפקה סופית · ${A.money(total())}`;armT=setTimeout(()=>{armed=false;go.classList.remove('arm');go.textContent='הפק קבלה'},5000);return}
clearTimeout(armT);go.disabled=true;go.textContent='מפיק…';
if(viaM){try{const P=payload();const j=await issueInMorning({date:R.date,client:P.client,desc:P.desc,note:P.note,pays:P.pays});
const doc=j.doc,id='md_receipt_'+String(doc.num).replace(/\W/g,'');
const rec={...doc,client:doc.client||R.client.name,clientId:R.client.clientId||'',phone:doc.phone||R.client.phone,title:doc.title||R.desc,issuedHere:true,importedAt:Date.now()};
try{await A.saveRec(id,rec)}catch(e){}
if(R.fromDoc){const m=A.recs.get(R.fromDoc);if(m){const md=structuredClone(m.data);md.status='paid';md.statusManual=true;md.openAmount=0;md.paidBy=String(doc.num);try{await A.saveRec(R.fromDoc,md)}catch(e){}if(A.ed.id===R.fromDoc){A.ed.draft=structuredClone(md)}}}
S.close();A.toast(`הופקה קבלה ${doc.num} במורנינג`);A.renderList();A.renderDetail();morningDone(rec,j.url||doc.url||'',R.client)}
catch(e){go.disabled=false;armed=false;go.classList.remove('arm');go.textContent='הפק קבלה';S.q('#rcE').textContent=mErr(e)}
return}
try{const r=await A.db().rpc('migun_book_issue',{p_type:RT,p_date:R.date,p_total:total(),p_data:payload()});if(r.error)throw r.error;
const row=Array.isArray(r.data)?r.data[0]:r.data;if(!row)throw new Error('no row');
if(!books)books=[];books.push(row);logs=null;
if(R.fromDoc){const m=A.recs.get(R.fromDoc);if(m){const md=structuredClone(m.data);md.status='paid';md.statusManual=true;md.openAmount=0;md.paidBy=String(row.num);try{await A.saveRec(R.fromDoc,md)}catch(e){}if(A.ed.id===R.fromDoc){A.ed.draft=structuredClone(md)}}}
S.close();A.toast(`הופקה קבלה ${row.num}`);A.renderList();A.renderDetail();A.openBook(bid(row))}
catch(e){go.disabled=false;armed=false;go.classList.remove('arm');go.textContent='הפק קבלה';S.q('#rcE').textContent=rpcErr(e)}};
};

/* ======================================================================
   business details for receipts + first number
   ====================================================================== */
function openBooksSettings(after){
const B=bcfg();const started=(books||[]).length>0;
const S=A.sheet('bs','פרטי העסק לקבלות',`
<div class="grid">
<label class="f">שם העוסק (כמו ברשות המסים)<input id="bsN" value="${esc(B.name)}"></label>
<label class="f">שם מסחרי<input id="bsTr" value="${esc(B.trade)}"></label>
<label class="f">מספר עוסק פטור (ת.ז.)<input id="bsO" class="mono" inputmode="numeric" maxlength="9" value="${esc(B.osek)}"></label>
<label class="f">טלפון<input id="bsP" class="mono" type="tel" value="${esc(B.phone)}"></label>
<label class="f">מייל<input id="bsE" type="email" dir="ltr" value="${esc(B.email)}"></label>
<label class="f">רחוב<input id="bsS" value="${esc(B.street)}"></label>
<label class="f">מספר בית<input id="bsH" value="${esc(B.house)}"></label>
<label class="f">עיר<input id="bsC" value="${esc(B.city)}"></label>
<label class="f">מיקוד<input id="bsZ" class="mono" inputmode="numeric" value="${esc(B.zip)}"></label>
<label class="f" style="grid-column:1/-1">שורה בתחתית הקבלה (לא חובה)<input id="bsNote" value="${esc(B.note)}"></label>
<label class="f">מספר רישום התוכנה ברשות המסים<input id="bsR" class="mono" inputmode="numeric" maxlength="8" value="${esc(B.reg)}" placeholder="אחרי שמתקבל אישור"></label>
<label class="f">מתאריך זה הקבלות יופקו מהאפליקציה<input id="bsFrom" type="date" value="${esc(B.ownFrom||OWN_FROM)}"></label>
${started?'':`<label class="f">מספר הקבלה הראשונה<input id="bsF" class="mono" type="number" min="1" value="1"></label>`}
</div>
${started?`<p class="hint">המספור כבר התחיל (קבלה אחרונה: ${esc((books||[]).slice(-1)[0].num)}), ולכן אי אפשר לשנות את המספר הראשון.</p>`:'<p class="hint">כדאי להתחיל ממספר שלא מתנגש עם הקבלות של מורנינג, למשל 1. אחרי הקבלה הראשונה אי אפשר לשנות.</p>'}
<p class="hint">${mode()==='morning'?`עכשיו: קבלות מופקות דרך מורנינג. כדאי לא להקדים את התאריך לפני שמתקבל מספר רישום מרשות המסים.`:'עכשיו: קבלות מופקות מהאפליקציה.'}</p>
<div class="err" id="bsErr"></div>
<div class="sheet-a"><button type="button" class="btn primary" id="bsOk">שמור</button></div>`,true);
S.q('#bsOk').onclick=async()=>{
const v={name:tr(S.q('#bsN').value),trade:tr(S.q('#bsTr').value),osek:S.q('#bsO').value.replace(/\D/g,''),phone:tr(S.q('#bsP').value),email:tr(S.q('#bsE').value),street:tr(S.q('#bsS').value),house:tr(S.q('#bsH').value),city:tr(S.q('#bsC').value),zip:tr(S.q('#bsZ').value),note:tr(S.q('#bsNote').value),reg:S.q('#bsR').value.replace(/\D/g,''),ownFrom:S.q('#bsFrom').value||OWN_FROM};
const E=S.q('#bsErr');
if(!v.name){E.textContent='חסר שם העוסק.';return}
if(!idOk(v.osek)){E.textContent='מספר העוסק לא תקין (ספרת ביקורת). בעוסק פטור זה מספר תעודת הזהות.';return}
try{await A.saveRec(CFG,v);
const f=S.q('#bsF');if(f&&+f.value>0){const r=await A.db().rpc('migun_book_start',{p_type:RT,p_first:+f.value});if(r.error&&!String(r.error.message).includes('already_started'))throw r.error}
try{await A.db().rpc('migun_book_note',{p_action:'settings',p_info:{osek:v.osek,name:v.name,reg:v.reg}})}catch(x){}
A.toast('נשמר');S.close();if(after)after()}catch(e){E.textContent=rpcErr(e)}};
}
A.openBooksSettings=openBooksSettings;

/* ======================================================================
   unified-structure files (קבצים במבנה אחיד, OPENFRMT 1.31)
   fixed-width records, CRLF, ISO-8859-8 (Hebrew in logical order)
   ====================================================================== */
const ch=(a,b)=>String.fromCharCode(a)+(b?'-'+String.fromCharCode(b):'');
const RX={niq:new RegExp('['+ch(0x591,0x5C7)+']','g'),ger:new RegExp(ch(0x5F3),'g'),gersh:new RegExp(ch(0x5F4),'g'),dash:new RegExp('['+ch(0x2013)+ch(0x2014)+']','g'),sq:new RegExp('['+ch(0x2018)+ch(0x2019)+']','g'),dq:new RegExp('['+ch(0x201C)+ch(0x201D)+']','g'),sp:new RegExp('[\\r\\n\\t'+ch(0xA0)+']','g'),bad:new RegExp('[^ -~'+ch(0x5D0,0x5EA)+']','g')};
const clean=s=>String(s??'').replace(RX.niq,'').replace(RX.ger,"'").replace(RX.gersh,'"').replace(RX.dash,'-').replace(RX.sq,"'").replace(RX.dq,'"').replace(RX.sp,' ')
.replace(RX.bad,'?');
const X=(v,w)=>clean(v).slice(0,w).padEnd(w,' ');
const N=(v,w)=>{const s=String(v??'').replace(/\D/g,'');return s.slice(-w).padStart(w,'0')};
const AMT=(v,w=15)=>{const c=Math.round(Math.abs(+v||0)*100);return(+v<0?'-':'+')+String(c).padStart(w-1,'0')};
const rec=fields=>fields.join('')+'\r\n';
const ymd=s=>String(s||'').replace(/-/g,'').slice(0,8);
const LEN={A000:466,A100:95,C100:445,D120:222,Z900:110}; /* record lengths by the 1.31 field tables */
A.ufLen=LEN;
function buildUnified(list,from,to,now){
now=now||new Date();
const B=bcfg(),osek=String(B.osek).replace(/\D/g,'').padStart(9,'0');
const pid=String(Math.floor(1e14+Math.random()*9e14)).slice(0,15);
const yy=String(now.getFullYear()).slice(2),stamp=pad(now.getMonth()+1)+pad(now.getDate())+pad(now.getHours())+pad(now.getMinutes());
const dir=`OPENFRMT/${osek.slice(0,8)}.${yy}/${stamp}`;
const path=dir.replace(/\//g,'\\');
const out=[],count={};let n=0;
const push=(code,s)=>{out.push(s);count[code]=(count[code]||0)+1};
push('A100',rec(['A100',N(++n,9),N(osek,9),N(pid,15),X('&OF1.31&',8),X('',50)]));
const docs=list.filter(b=>b.doc_date>=from&&b.doc_date<=to).sort((a,b)=>a.doc_type-b.doc_type||a.num-b.num);
const sums={};
for(const b of docs){
const d=b.data||{},c=d.client||{},it=new Date(b.issued_at);
const hhmm=isNaN(it)?'0000':pad(it.getHours())+pad(it.getMinutes());
const cvat=idOk(c.taxId)?String(c.taxId).replace(/\D/g,''):'';
const cnum=++n;
sums[b.doc_type]=sums[b.doc_type]||{n:0,s:0,x:0};sums[b.doc_type].n++;sums[b.doc_type].s+=+b.total;if(b.cancelled_at)sums[b.doc_type].x++;
push('C100',rec(['C100',N(cnum,9),N(osek,9),N(b.doc_type,3),X(b.num,20),N(ymd(b.doc_date),8),N(hhmm,4),
X(c.name,50),X(c.address,50),X('',10),X('',30),X('',8),X('',30),X('',2),X(c.phone,15),N(cvat,9),N(ymd(b.doc_date),8),
X('',15),X('ILS',3),AMT(b.total),AMT(0),AMT(b.total),AMT(0),AMT(b.total),AMT(0,12),X(c.clientId?String(c.clientId).slice(-15):'',15),X('',10),
X('',8),X(b.cancelled_at?'1':'',1),X('',8),N('',7),X('',8),X('',1),X('',13)]));
(d.pays||[]).forEach((p,i)=>{
const ch=p.method==='cheque',cd=p.method==='card';
push('D120',rec(['D120',N(++n,9),N(osek,9),N(b.doc_type,3),X(b.num,20),N(i+1,4),N(PMCODE[p.method]||9,1),
N(ch?p.bank:'',10),N(ch?p.branch:'',10),N(ch?p.account:'',15),N(ch?p.chequeNum:'',10),N(ch?ymd(p.due):'',8),AMT(p.amount),
N('',1),X(cd?p.brand:'',20),N(cd?(p.cardType||'1'):'',1),X('',7),N(ymd(p.date||b.doc_date),8),N(cnum,7),X('',60)]))});
}
push('Z900',rec(['Z900',N(++n,9),N(osek,9),N(pid,15),X('&OF1.31&',8),N(n,15),X('',50)]));
const total=n;
const ini=[rec(['A000',X('',5),N(total,15),N(osek,9),N(pid,15),X('&OF1.31&',8),N(B.reg||'',8),X(SW.name,20),X(SW.ver,20),N(osek,9),X(B.name,20),N(2,1),X(path,50),
N(0,1),N(0,1),N('',9),N('',9),X('',10),X(B.name,50),X(B.street,50),X(B.house,10),X(B.city,30),X(B.zip,8),N(from.slice(0,4),4),N(ymd(from),8),N(ymd(to),8),
N(ymd(now.getFullYear()+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate())),8),N(pad(now.getHours())+pad(now.getMinutes()),4),N(0,1),N(1,1),X('',20),X('ILS',3),N(0,1),X('',46)])];
for(const code of ['A100','C100','D120','Z900'])if(count[code])ini.push(rec([X(code,4),N(count[code],15)]));
return{dir,path,ini:ini.join(''),data:out.join(''),count,total,sums,docs,osek,pid,from,to,at:now};
}
A.buildUnified=buildUnified;
/* text -> ISO-8859-8 bytes */
function iso8859_8(s){const u=new Uint8Array(s.length);for(let i=0;i<s.length;i++){const k=s.charCodeAt(i);u[i]=k<128?k:(k>=0x5D0&&k<=0x5EA)?k-0x5D0+0xE0:63}return u}
A.iso8859_8=iso8859_8;
/* a small ZIP writer (stored, no compression) */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
function zip(files,when){
const d=when||new Date();const dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1))&0xFFFF,dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate())&0xFFFF;
const parts=[],cent=[];let off=0;
for(const f of files){const name=new TextEncoder().encode(f.name),data=f.data,crc=crc32(data);
const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0,true);h.setUint16(8,0,true);h.setUint16(10,dt,true);h.setUint16(12,dd,true);h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,name.length,true);h.setUint16(28,0,true);
parts.push(new Uint8Array(h.buffer),name,data);
const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0,true);c.setUint16(10,0,true);c.setUint16(12,dt,true);c.setUint16(14,dd,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,name.length,true);c.setUint32(42,off,true);
cent.push(new Uint8Array(c.buffer),name);off+=30+name.length+data.length}
const csize=cent.reduce((s,x)=>s+x.length,0);const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,csize,true);e.setUint32(16,off,true);
return new Blob([...parts,...cent,new Uint8Array(e.buffer)],{type:'application/zip'});
}
A.zipFiles=zip;
const download=(blob,name)=>{const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)};

/* the two printouts the registration asks for: 5.4 (run summary) and 2.6 (documents by type) */
function ufReportHtml(R,forPrint){
const B=bcfg();
const rows=DOCTYPES.map(([k,l])=>{const s=R.sums[k];return`<tr><td>${k}</td><td>${esc(l)}</td><td class="m">${s?s.n:0}</td><td class="m">${A.money(s?s.s:0)}</td></tr>`}).join('');
const recs=['A100','C100','D120','Z900'].map(c=>`<tr><td>${c}</td><td class="m">${R.count[c]||0}</td></tr>`).join('');
const cx=Object.values(R.sums).reduce((s,x)=>s+x.x,0);
return `<div class="${forPrint?'uf-print':''}">
<h2>הפקת קבצים במבנה אחיד עבור:</h2>
<dl class="uf-dl"><dt>מספר עוסק</dt><dd class="mono">${esc(R.osek)}</dd><dt>שם העסק</dt><dd>${esc(B.name)}</dd><dt>טווח תאריכים</dt><dd>${esc(A.fmtDate(R.from))} עד ${esc(A.fmtDate(R.to))}</dd>
<dt>נתיב שמירת הקבצים</dt><dd class="mono" dir="ltr" style="text-align:right">${esc(R.path)}</dd><dt>תאריך ושעת ההפקה</dt><dd>${esc(when(R.at))}</dd><dt>התוכנה</dt><dd>${esc(SW.name)} ${esc(SW.ver)}${B.reg?` · מס' רישום ${esc(B.reg)}`:''}</dd></dl>
<div class="uf-ok">ביצוע ממשק פתוח הסתיים בהצלחה</div>
<h3>פירוט סך סוגי הרשומות בקובץ BKMVDATA.TXT</h3>
<table class="uf-t"><thead><tr><th>קוד רשומה</th><th class="m">כמות</th></tr></thead><tbody>${recs}<tr><td><b>סה"כ</b></td><td class="m"><b>${R.total}</b></td></tr></tbody></table>
<h3>דוח מסמכים לפי סוג (סעיף 2.6)</h3>
<table class="uf-t"><thead><tr><th>קוד</th><th>סוג מסמך</th><th class="m">כמות</th><th class="m">סה"כ סכום</th></tr></thead><tbody>${rows}</tbody></table>
${cx?`<p class="hint">כולל ${cx} מסמכים מבוטלים (מסומנים בקובץ כמבוטלים).</p>`:''}
<p class="hint">סוגי מסמכים שהתוכנה לא מפיקה מופיעים עם אפס.</p>
</div>`;
}
function openUnified(){
if(booksErr==='missing'){A.toast(rpcErr('does not exist'));return}
if(!bizReady()){A.toast('קודם ממלאים את פרטי העסק');openBooksSettings(openUnified);return}
const y=A.today().slice(0,4);
const years=[...new Set([y,...(books||[]).map(b=>b.doc_date.slice(0,4))])].sort().reverse();
const S=A.sheet('uf','קבצים במבנה אחיד',`
<p class="hint">הקבצים שרשות המסים מבקשת (INI.TXT ו-BKMVDATA.TXT, מבנה 1.31). את הקובץ שיורד בודקים בסימולטור של רשות המסים, ואת הדוחות שכאן מצרפים לבקשת רישום התוכנה.</p>
<div class="chips">${years.map(v=>`<button type="button" class="chip" data-ufy="${v}">${v}</button>`).join('')}</div>
<div class="grid"><label class="f">מתאריך<input id="ufA" type="date" value="${y}-01-01"></label><label class="f">עד תאריך<input id="ufB" type="date" value="${A.today()}"></label></div>
<div class="sheet-a"><button type="button" class="btn primary" id="ufGo">הפק קבצים</button><button type="button" class="btn" id="ufDemo">קובץ דוגמה לסימולטור</button><button type="button" class="btn" id="ufBk">גיבוי הקבלות (JSON)</button></div>
<div id="ufR"></div>`,true);
S.qa('[data-ufy]').forEach(b=>b.onclick=()=>{const v=b.dataset.ufy;S.q('#ufA').value=v+'-01-01';S.q('#ufB').value=v===y?A.today():v+'-12-31'});
S.q('#ufGo').onclick=async()=>{
const from=S.q('#ufA').value,to=S.q('#ufB').value;if(!from||!to||from>to){A.toast('טווח תאריכים לא תקין');return}
await A.loadBooks(true);
const R=buildUnified(books||[],from,to);
const blob=zip([{name:R.dir+'/INI.TXT',data:iso8859_8(R.ini)},{name:R.dir+'/BKMVDATA.TXT',data:iso8859_8(R.data)}],R.at);
download(blob,`OPENFRMT-${R.osek}-${from}-${to}.zip`);
try{await A.db().rpc('migun_book_note',{p_action:'export',p_info:{from,to,records:R.total,docs:R.docs.length,path:R.path}})}catch(x){}
S.q('#ufR').innerHTML=`<div class="sec">${ufReportHtml(R)}<div class="sheet-a"><button type="button" class="btn" id="ufPr">הדפסת הדוחות</button></div></div>`;
S.q('#ufPr').onclick=()=>printHtml(ufReportHtml(R,true),'מבנה אחיד '+R.osek+' '+from+' - '+to)};
S.q('#ufDemo').onclick=()=>{
const from=S.q('#ufA').value,to=S.q('#ufB').value;if(!from||!to||from>to){A.toast('טווח תאריכים לא תקין');return}
const R=buildUnified(demoBooks(from,to),from,to);
const blob=zip([{name:R.dir+'/INI.TXT',data:iso8859_8(R.ini)},{name:R.dir+'/BKMVDATA.TXT',data:iso8859_8(R.data)}],R.at);
download(blob,`OPENFRMT-דוגמה-${R.osek}.zip`);
S.q('#ufR').innerHTML=`<div class="sec"><div class="rc-warn">נתוני דוגמה בלבד (6 קבלות בדויות), לבדיקה בסימולטור. הם לא נשמרו בספרים.</div>${ufReportHtml(R)}<div class="sheet-a"><button type="button" class="btn" id="ufPr">הדפסת הדוחות</button></div></div>`;
S.q('#ufPr').onclick=()=>printHtml(ufReportHtml(R,true),'מבנה אחיד דוגמה '+R.osek)};
S.q('#ufBk').onclick=async()=>{
await A.loadBooks(true);let log=[];try{const r=await A.db().from(LT).select('*').order('at');if(!r.error)log=r.data||[]}catch(x){}
download(new Blob([JSON.stringify({app:'naftali-migun-books',exportedAt:new Date().toISOString(),biz:bcfg(),books:books||[],log},null,1)],{type:'application/json'}),`גיבוי-קבלות-${A.today()}.json`);
try{await A.db().rpc('migun_book_note',{p_action:'backup',p_info:{docs:(books||[]).length}})}catch(x){}};
}
A.openUnified=openUnified;
/* made-up receipts for the Tax Authority simulator: every payment kind plus one cancelled document */
function demoBooks(from,to){
const a=Date.parse(from),b=Math.min(Date.parse(to),Date.now());const at=k=>new Date(a+(b-a)*k/6);
const dd=t=>t.getFullYear()+'-'+pad(t.getMonth()+1)+'-'+pad(t.getDate());
const mk=(i,name,taxId,pays,cancel)=>{const t=at(i);return{doc_type:RT,num:i,doc_date:dd(t),issued_at:t.toISOString(),total:pays.reduce((s,p)=>s+p.amount,0),cancelled_at:cancel?t.toISOString():null,cancel_reason:cancel?'דוגמה':null,
data:{client:{name,taxId,address:'רחוב הדוגמה 1, ירושלים',phone:'0500000000',clientId:'demo'+i},desc:'התקנת מצלמות (דוגמה)',pays:pays.map(p=>({date:dd(t),...p}))}}};
return [mk(1,'לקוח לדוגמה א',''  ,[{method:'cash',amount:350}]),
mk(2,'חברה לדוגמה בע"מ','',[{method:'cheque',amount:1200,bank:'20',branch:'479',account:'123456',chequeNum:'1001',due:dd(at(3))}]),
mk(3,'לקוח לדוגמה ב','',[{method:'transfer',amount:2450.5,bank:'מזרחי',ref:'778899'}]),
mk(4,'לקוח לדוגמה ג','',[{method:'card',amount:980,last4:'1234',brand:'ויזה',cardType:'2',installments:'3'}]),
mk(5,'לקוח לדוגמה ד','',[{method:'app',amount:150,app:'ביט'},{method:'cash',amount:50}]),
mk(6,'לקוח לדוגמה ה','',[{method:'cash',amount:400}],true)];
}
A.demoBooks=demoBooks;

/* ======================================================================
   hooks into the finance tab
   ====================================================================== */
A.booksTools=()=>`<button type="button" class="btn primary" id="btnRcNew">${ICON.plus} קבלה</button><button type="button" class="btn ghost" id="btnRcUf">מבנה אחיד</button><button type="button" class="btn ghost" id="btnRcSet">פרטי העסק</button>`;
A.booksNotice=()=>mode()==='morning'?'':booksErr==='missing'?`<div class="bk-note"><b>להפעלת הקבלות צריך שלב אחד:</b> להריץ פעם אחת את קובץ ה-SQL של הקבלות ב-<a href="${SQL_LINK}" target="_blank" rel="noopener">Supabase</a>, ואז לרענן.</div>`:booksErr?`<div class="bk-note">${esc(booksErr)}</div>`:'';
A.bindBooksTools=el=>{
const g=(s,f)=>{const b=el.querySelector(s);if(b)b.onclick=f};
g('#btnRcNew',()=>A.newReceipt({}));g('#btnRcUf',openUnified);g('#btnRcSet',()=>openBooksSettings());
el.querySelectorAll('[data-bk]').forEach(b=>b.onclick=()=>A.openBook(b.dataset.bk));
};
})();