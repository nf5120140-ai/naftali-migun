/* הוצאות שנשלחו בטלגרם: ממתינות לאישור. אחרי אישור הן נכנסות מוצפנות לכספת כהוצאה עם צילום */
(function(){
const A=window.App,{esc,ICON}=A;
const BK='migun-inbox',T='migun_inbox';
const tr=v=>String(v??'').trim();
const num=v=>{const n=parseFloat(String(v||'').replace(/,/g,''));return isFinite(n)?n:0};
const loadJs=(url,test)=>new Promise((res,rej)=>{if(test()){res();return}const s=document.createElement('script');s.src=url;s.onload=()=>res();s.onerror=()=>rej(new Error('load'));document.head.appendChild(s)});

async function shrink(src,max,q){const bm=await createImageBitmap(src);const s=Math.min(1,max/Math.max(bm.width,bm.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bm.width*s));c.height=Math.max(1,Math.round(bm.height*s));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(bm,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q)}
async function pdfToCanvasBlob(blob){
await loadJs('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',()=>window.pdfjsLib);
window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const doc=await window.pdfjsLib.getDocument({data:await blob.arrayBuffer()}).promise;const pg=await doc.getPage(1);
const vp=pg.getViewport({scale:1.6}),c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;
await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
return await new Promise(r=>c.toBlob(r,'image/png'))}

/* a number and a few words from the caption: "דלק 250" -> supplier/desc + amount */
function parseCap(cap){const c=tr(cap);if(!c)return{amount:'',text:''};
const m=c.match(/(\d+(?:[.,]\d{1,2})?)/);const amount=m?m[1].replace(',','.'):'';
const text=tr(c.replace(m?m[0]:'','').replace(/[₪]|ש"ח|שקל(ים)?/g,''));return{amount,text}}

const db=()=>A.db();
async function rows(){const r=await db().from(T).select('*').order('created_at',{ascending:false});if(r.error)throw r.error;return r.data||[]}
async function count(){try{const r=await db().from(T).select('id',{count:'exact',head:true});return r.error?0:(r.count||0)}catch(e){return 0}}
const ECATS=['ציוד וחומרים','כלי עבודה','רכב ודלק','טלפון ואינטרנט','תוכנות ומנויים','פרסום','משרד','הנהלת חשבונות','ביטוח','אחר'];
const CATMAP={'דלק':'רכב ודלק','רכב':'רכב ודלק','ציוד וחומרים':'ציוד וחומרים','כלי עבודה':'כלי עבודה','תקשורת':'טלפון ואינטרנט','משרד':'משרד','אוכל':'אחר','אחר':'אחר'};
/* details the bot read from the receipt (migun_inbox.extracted) */
const METHODS=['העברה בנקאית',"צ'ק",'מזומן','אשראי','ביט / פייבוקס','אחר'];
const PMAP=t=>{t=tr(t);if(!t)return'';if(/ביט|bit|פייבוקס|paybox/i.test(t))return METHODS[4];if(/העבר|בנק|transfer/i.test(t))return METHODS[0];if(/צ'?ק|check|cheque/i.test(t))return METHODS[1];if(/מזומן|cash/i.test(t))return METHODS[2];if(/אשראי|כרטיס|ויזה|מאסטר|visa|master|card|אמריקן|ישראכרט|כאל/i.test(t))return METHODS[3];return''};
const ex=x=>{const e=x&&x.extracted;return e&&typeof e==='object'&&!e.not_receipt?e:null};
const nv=v=>typeof v==='number'&&isFinite(v)?String(v):'';
function pre(x){const p=parseCap(x.caption),e=ex(x)||{};
return{supplier:tr(e.supplier)||p.text,amount:nv(e.total)||p.amount,date:/^\d{4}-\d{2}-\d{2}$/.test(e.date||'')?e.date:isoDay(x.created_at),
receipt:tr(e.doc_number),vat:nv(e.vat),sid:tr(e.supplier_id),category:CATMAP[tr(e.category)]||'',method:PMAP(e.payment_method),desc:tr(e.items)}}
const fmtT=iso=>{try{return new Date(iso).toLocaleString('he-IL',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}catch(e){return ''}};
const isoDay=iso=>{try{const d=new Date(iso),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())}catch(e){return A.today()}};

function open(){
const S=A.sheet('ib','ממתינות לאישור',`<p class="hint">חשבוניות והוצאות ששלחת לבוט בטלגרם. אשר כל אחת כדי להכניס אותה להוצאות.</p><div class="sheet-a"><button type="button" class="btn" id="ibTg">חיבור טלגרם</button></div><div class="hint" id="ibTgM"></div><div id="ibL"><p class="hint">טוען…</p></div>`,true);
const L=S.q('#ibL');
S.q('#ibTg').onclick=async()=>{const b=S.q('#ibTg'),m=S.q('#ibTgM');b.disabled=true;m.textContent='מכין קישור…';
try{
const i=await db().functions.invoke('migun-tg-inbox',{method:'GET'});
const un=i.data&&i.data.username;if(!un){m.textContent='הבוט עדיין לא הוגדר בשרת. צריך להזין את הטוקן שלו קודם.';b.disabled=false;return}
const se=(await db().auth.getSession()).data.session;
const al='abcdefghjkmnpqrstuvwxyz23456789';let code='';for(const v of crypto.getRandomValues(new Uint8Array(10)))code+=al[v%al.length];
const r=await db().from('migun_pair').insert({code,owner:se.user.id});if(r.error)throw r.error;
const url='https://t.me/'+un+'?start='+code;
m.innerHTML='לחץ על הכפתור, ובטלגרם לחץ "Start". הקישור תקף ל-15 דקות.<div class="sheet-a" style="margin-top:8px"><a class="btn primary" href="'+esc(url)+'" target="_blank" rel="noopener">פתח את הבוט בטלגרם</a></div>';
}catch(e){m.textContent='לא הצלחתי ליצור קישור. נסה שוב.'}
b.disabled=false};
const load=async()=>{
let R;try{R=await rows()}catch(e){L.innerHTML='<p class="err">לא הצלחתי לטעון. בדוק חיבור.</p>';return}
if(!R.length){L.innerHTML='<p class="hint">אין כרגע שום דבר שממתין. שלח תמונה של חשבונית לבוט בטלגרם והיא תופיע כאן.</p>';return}
L.innerHTML=R.map(x=>{const p=pre(x);return `<div class="sec" data-ib="${esc(x.id)}">
<div class="ib-top" style="display:flex;gap:10px;align-items:center"><div class="ib-th" data-th="${esc(x.id)}" style="width:84px;height:84px;border-radius:12px;background:#EEF1F5;display:flex;align-items:center;justify-content:center;overflow:hidden;flex:none">${x.mime==='application/pdf'?'PDF':'…'}</div><div><b>${esc(x.file_name||'ללא שם')}</b><div class="hint">${esc(fmtT(x.created_at))}</div></div></div>
<div class="grid">
<label class="f">ספק<input data-k="supplier" value="${esc(p.supplier)}"></label>
<label class="f">סכום כולל מע"מ ₪<input data-k="amount" class="mono" type="number" inputmode="decimal" value="${esc(p.amount)}"></label>
<label class="f">תאריך<input data-k="date" type="date" value="${esc(p.date)}"></label>
<label class="f">מספר חשבונית<input data-k="receipt" class="mono" value="${esc(p.receipt)}"></label>
<label class="f">מע"מ ₪<input data-k="vat" class="mono" type="number" inputmode="decimal" value="${esc(p.vat)}"></label>
<label class="f">ח.פ. / ע.מ. של הספק<input data-k="sid" class="mono" inputmode="numeric" value="${esc(p.sid)}"></label>
<label class="f">קטגוריה<select data-k="category"><option value="">—</option>${ECATS.map(c=>`<option${p.category===c?' selected':''}>${esc(c)}</option>`).join('')}</select></label>
<label class="f">שולם ב<select data-k="method"><option value="">—</option>${METHODS.map(c=>`<option${p.method===c?' selected':''}>${esc(c)}</option>`).join('')}</select></label>
<label class="f wide">תיאור<input data-k="desc" value="${esc(p.desc)}"></label></div>
<div class="err" data-e="${esc(x.id)}"></div>
<div class="sheet-a"><button type="button" class="btn primary" data-ok="${esc(x.id)}">אשר והוסף להוצאות</button><button type="button" class="btn danger" data-del="${esc(x.id)}">מחק</button></div></div>`}).join('');
/* thumbnails */
R.forEach(async x=>{const th=S.q(`[data-th="${x.id}"]`);if(!th||x.mime==='application/pdf')return;
try{const u=await db().storage.from(BK).createSignedUrl(x.path,600);if(u.data)th.innerHTML=`<img src="${esc(u.data.signedUrl)}" alt="" style="width:100%;height:100%;object-fit:cover">`}catch(e){th.textContent=''}});
const card=id=>S.q(`[data-ib="${id}"]`),val=(id,k)=>tr(card(id).querySelector(`[data-k="${k}"]`).value);
S.qa('[data-del]').forEach(b=>b.onclick=async()=>{const id=b.dataset.del,x=R.find(r=>r.id===id);
if(!b.dataset.arm){b.dataset.arm='1';b.textContent='לחץ שוב למחיקה';setTimeout(()=>{b.dataset.arm='';b.textContent='מחק'},4000);return}
b.disabled=true;try{await db().storage.from(BK).remove([x.path]);const r=await db().from(T).delete().eq('id',id);if(r.error)throw r.error;A.toast('נמחק');load()}catch(e){b.disabled=false;card(id).querySelector('[data-e]').textContent='המחיקה נכשלה.'}});
S.qa('[data-ok]').forEach(b=>b.onclick=async()=>{const id=b.dataset.ok,x=R.find(r=>r.id===id),er=card(id).querySelector('[data-e]');er.textContent='';
const amount=num(val(id,'amount')),date=val(id,'date');
if(!(amount>0)){er.textContent='חסר סכום.';return}if(!date){er.textContent='חסר תאריך.';return}
b.disabled=true;b.textContent='שומר…';
try{
const dl=await db().storage.from(BK).download(x.path);if(dl.error)throw dl.error;
let blob=dl.data;if(x.mime==='application/pdf')blob=await pdfToCanvasBlob(blob);
const full=await shrink(blob,1600,.72),thumb=await shrink(blob,160,.6);
const eid=A.newId('e_');
await A.saveRec('ei_'+eid.replace(/^e_/,''),{img:full,name:x.file_name||'',at:Date.now()});
const vat=val(id,'vat'),sid=val(id,'sid'),notes=['נשלח בטלגרם',vat?'מע"מ ₪'+vat:'',sid?'ח.פ. ספק '+sid:''].filter(Boolean).join(' · ');
await A.saveRec(eid,{date,supplier:val(id,'supplier'),desc:val(id,'desc'),amount:String(amount),category:val(id,'category'),method:val(id,'method'),receipt:val(id,'receipt'),notes,vat,supplierId:sid,hasImg:true,thumb,createdAt:Date.now()});
try{await db().storage.from(BK).remove([x.path]);await db().from(T).delete().eq('id',id)}catch(e){}
A.toast('ההוצאה נוספה');try{A.renderList()}catch(e){}load();refreshBadge()
}catch(e){b.disabled=false;b.textContent='אשר והוסף להוצאות';er.textContent=x.mime==='application/pdf'?'לא הצלחתי להמיר את ה-PDF לתמונה. נסה לשלוח צילום של החשבונית.':'האישור נכשל. נסה שוב.'}});
};
load();
}

let badgeEl=null;
async function refreshBadge(){if(!badgeEl||!badgeEl.isConnected)badgeEl=document.getElementById('btnIbOpen');if(!badgeEl)return;const n=await count();badgeEl.textContent='ממתינות לאישור'+(n?` (${n})`:'');badgeEl.classList.toggle('primary',n>0)}

const t0=A.booksTools,b0=A.bindBooksTools;
A.booksTools=()=>(t0?t0():'')+'<button type="button" class="btn" id="btnIbOpen">ממתינות לאישור</button>';
/* tidy the finance toolbar: 3 main actions on top, everything else under one "more" fold */
function tidy(el){const t=el.querySelector('.mtools');if(!t||t.dataset.tidy)return;t.dataset.tidy='1';
const main=['btnRcNew','btnDmNew','btnIbOpen'],g=id=>t.querySelector('#'+id);
const top=document.createElement('div');top.className='mt-main';
const more=document.createElement('details');more.className='mt-more';more.innerHTML='<summary>עוד פעולות</summary><div class="mt-grid"></div>';
const grid=more.querySelector('.mt-grid');
main.forEach(id=>{const b=g(id);if(b)top.appendChild(b)});
[...t.querySelectorAll('button')].forEach(b=>{if(!main.includes(b.id)){b.classList.remove('primary');grid.appendChild(b)}});
t.appendChild(top);t.appendChild(more)}
A.bindBooksTools=el=>{if(b0)b0(el);const b=el.querySelector('#btnIbOpen');if(b){b.onclick=open;badgeEl=b;refreshBadge()}tidy(el)};
A.openInbox=open;
})();
