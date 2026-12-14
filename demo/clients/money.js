(function(){
const A=window.App,{$,esc,ICON}=A;
const tr=v=>String(v??'').trim(),n=A.norm;

/* ======================================================================
   finance: documents from Morning (md_*), expenses (e_*, photo in ei_*),
   dashboard, open debts, payment reminders, report for the accountant
   ====================================================================== */
const DT={quote:'הצעת מחיר',deal:'חשבון עסקה',receipt:'קבלה',invoice:'חשבונית מס',invrec:'חשבונית מס קבלה',credit:'חשבונית זיכוי',order:'הזמנה',delivery:'תעודת משלוח',other:'מסמך'};
const INCOME=new Set(['receipt','invrec','credit']); /* money that came in (credit notes are negative) */
const BILL=new Set(['deal','invoice']);              /* money requested from a client */
const ECATS=['ציוד וחומרים','כלי עבודה','רכב ודלק','טלפון ואינטרנט','תוכנות ומנויים','פרסום','משרד','הנהלת חשבונות','ביטוח','אחר'];
const METHODS=['העברה בנקאית',"צ'ק",'מזומן','אשראי','ביט / פייבוקס','אחר'];
const docs=()=>A.bookDocs?[...A.all('mdoc'),...A.bookDocs()]:A.all('mdoc'),exps=()=>A.all('expense');
const MCFG='cfg_money';
const DEFM={accountant:'',payInfo:"העברה בנקאית: בנק מזרחי (20), סניף 479, חשבון 146813\nאו צ'ק לפקודת \"נפתלי קמפה\"",
remind:'שלום {לקוח},\nתזכורת ידידותית: {מסמך} מתאריך {תאריך} על סך {סכום} עדיין פתוח.\n{פרטי תשלום}\nאם כבר שילמת, תודה רבה ואפשר להתעלם מההודעה.\n{עסק} · {טלפון}'};
A.mcfg=()=>{const r=A.recs.get(MCFG);return{...DEFM,...(r?r.data:{})}};
const saveM=c=>A.saveRec(MCFG,{accountant:tr(c.accountant),payInfo:c.payInfo,remind:c.remind,lastSync:c.lastSync||''});

const ym=d=>String(d||'').slice(0,7),yr=d=>String(d||'').slice(0,4);
const docTitle=d=>`${DT[d.type]||'מסמך'} ${d.num}`;
const isOpen=d=>BILL.has(d.type)&&d.status==='open';
const openAmt=d=>isOpen(d)?(A.num(d.openAmount)||A.num(d.total)):0;
const clientOf=d=>d.clientId&&A.recs.get(d.clientId);
const cName=d=>{const c=clientOf(d);return c?A.clientName(c.data):(d.client||'')};
const M=v=>`<span class="mn">${v<0?'-'+A.money(-v):A.money(v)}</span>`;
const waPhone=p=>{let d=String(p||'').replace(/\D/g,'');if(!d)return '';if(d.startsWith('00'))d=d.slice(2);if(d.startsWith('0'))d='972'+d.slice(1);return d};
const today=A.today;

/* ---------- totals used by the dashboard, client card and report ---------- */
function incomeIn(from,to){let s=0;for(const {d} of docs())if(INCOME.has(d.type)&&d.date>=from&&d.date<=to)s+=A.num(d.total);return s}
function expIn(from,to){let s=0;for(const {d} of exps())if(d.date>=from&&d.date<=to)s+=A.num(d.amount);return s}
function openDebts(){
const out=[];
for(const r of docs())if(isOpen(r.d))out.push({kind:'doc',id:r.id,d:r.d,amount:openAmt(r.d),who:cName(r.d),date:r.d.date,phone:(clientOf(r.d)&&clientOf(r.d).data.phone)||r.d.phone||''});
for(const c of A.all('client')){const b=A.balance(c.d);if(b.open>0.5)out.push({kind:'client',id:c.id,d:c.d,amount:b.open,who:A.clientName(c.d),date:(c.d.payments||[]).filter(p=>!p.paid).map(p=>p.date).sort()[0]||'',phone:c.d.phone||''})}
return out.sort((a,b)=>String(a.date).localeCompare(String(b.date)));
}
A.clientMoney=cid=>{let inc=0,open=0,list=[];for(const r of docs())if(r.d.clientId===cid){list.push(r);if(INCOME.has(r.d.type))inc+=A.num(r.d.total);open+=openAmt(r.d)}list.sort((a,b)=>String(b.d.date).localeCompare(String(a.d.date)));return{inc,open,list}};

/* ---------- small overlay helper ---------- */
function sheet(id,title,body,wide){
const ov=document.createElement('div');ov.className='ov';
ov.innerHTML=`<div class="sheet${wide?' wide-sheet':''}" role="dialog" aria-modal="true" aria-labelledby="${id}T"><div class="sheet-h"><h3 id="${id}T">${title}</h3><button type="button" class="icon-btn" data-x aria-label="סגור">${ICON.x}</button></div>${body}</div>`;
document.body.appendChild(ov);
const onKey=e=>{if(e.key==='Escape')close()};
const close=()=>{ov.remove();document.removeEventListener('keydown',onKey)};
document.addEventListener('keydown',onKey);ov.onclick=e=>{if(e.target===ov)close()};ov.querySelector('[data-x]').onclick=close;
return{ov,close,q:s=>ov.querySelector(s),qa:s=>ov.querySelectorAll(s)};
}
A.sheet=sheet;

/* ---------- payment reminder ---------- */
function reminderText(it){
const C=A.mcfg(),B=A.cfg().biz;
const what=it.kind==='doc'?docTitle(it.d):'יתרת תשלום';
return C.remind.replace(/\{לקוח\}/g,it.who||'').replace(/\{מסמך\}/g,what).replace(/\{תאריך\}/g,A.fmtDate(it.date)||'').replace(/\{סכום\}/g,A.money(it.amount))
.replace(/\{פרטי תשלום\}/g,C.payInfo||'').replace(/\{עסק\}/g,B.name||'').replace(/\{טלפון\}/g,B.phone||'').replace(/\n{3,}/g,'\n\n').trim();
}
function sendReminder(it){
const t=reminderText(it);
A.openUrl('https://wa.me/'+waPhone(it.phone)+'?text='+encodeURIComponent(t));
if(it.kind==='doc'){const r=A.recs.get(it.id);if(r){const d=structuredClone(r.data);d.remindedAt=today();A.saveRec(it.id,d).then(()=>{if(A.ed.id===it.id&&!A.ed.dirty){A.ed.draft=structuredClone(d);A.renderDetail()}}).catch(()=>{})}}
}

/* ======================================================================
   import: from the file Claude prepared from your Gmail, a Morning
   Excel/CSV export, or the Morning API sync. Same shape for all.
   ====================================================================== */
const MTYPE={10:'quote',100:'order',200:'delivery',300:'deal',305:'invoice',320:'invrec',330:'credit',400:'receipt',405:'receipt'};
const HEB2T={'הצעת מחיר':'quote','חשבון עסקה':'deal','דרישת תשלום':'deal','קבלה':'receipt','חשבונית מס':'invoice','חשבונית מס קבלה':'invrec','חשבונית מס/קבלה':'invrec','חשבונית זיכוי':'credit','הזמנה':'order','תעודת משלוח':'delivery','קבלה על תרומה':'receipt'};
const BIZ=/בע["״]?מ|בעמ|עמות|מוסד|ישיב|מעון|גן |^גני |תלמוד|ועד |חברא|מושב|מרקט|סולאר|systems|מחשבים|אדריכל|חברת|יבוא|שיווק|פתרונות|תקשורת|מפעל|קהילת|כולל|אלקטרוניקה|טלקום|פיטנגו|מאסטרפון|טלסטור|קייטי|בראשית/i;
const ckey=s=>n(s).replace(/בע["״]?מ|בעמ/g,'').replace(/[\s"'״׳.,\-–()]/g,'');
function sameName(a,b){a=ckey(a);b=ckey(b);if(!a||!b)return false;if(a===b)return true;const [s,l]=a.length<b.length?[a,b]:[b,a];return s.length>=5&&l.startsWith(s)}
function matchClient(ic){
const all=A.all('client');const digits=x=>String(x||'').replace(/\D/g,'').replace(/^972/,'0');
if(tr(ic.taxId)){const c=all.find(c=>digits(c.d.hp)===digits(ic.taxId));if(c)return c}
if(tr(ic.phone)){const p=digits(ic.phone);if(p.length>=9){const c=all.find(c=>digits(c.d.phone)===p);if(c)return c}}
const names=[ic.name,...(ic.aliases||[])];
return all.find(c=>names.some(x=>sameName(x,A.clientName(c.d))||sameName(x,A.personName(c.d))||(tr(c.d.bizName)&&sameName(x,c.d.bizName))))||null;
}
const docId=d=>'md_'+(d.type||'doc')+'_'+String(d.num).replace(/\W/g,'');
function normDoc(d){return{num:String(d.num),type:d.type||'other',date:d.date||'',client:tr(d.client),phone:tr(d.phone),email:tr(d.email),taxId:tr(d.taxId),title:tr(d.title),
items:(d.items||[]).map(i=>({name:tr(i.name),qty:A.num(i.qty)||1,price:A.num(i.price),total:A.num(i.total),sku:tr(i.sku)})),discount:A.num(d.discount),total:A.num(d.total),due:d.due||'',
pays:(d.pays||[]).map(p=>({amount:A.num(p.amount),date:p.date||'',method:tr(p.method)})),status:d.status||(BILL.has(d.type)?'paid':''),openAmount:A.num(d.openAmount)||0,paidBy:d.paidBy||'',
cancels:d.cancels||'',cancelledBy:d.cancelledBy||'',url:d.url||'',morningId:d.morningId||'',src:d.src||'import'}}
/* group docs into clients when the source gave only docs (Excel / API) */
function clientsFromDocs(list){const gs=[];for(const d of list){const g=gs.find(g=>(d.taxId&&g.taxId===d.taxId)||sameName(g.name,d.client));if(g){g.docs.push(d.num);if(!g.phone&&d.phone)g.phone=d.phone;if(!g.taxId&&d.taxId)g.taxId=d.taxId;if(!g.email&&d.email)g.email=d.email}else gs.push({name:d.client,aliases:[],taxId:d.taxId||'',phone:d.phone||'',email:d.email||'',docs:[d.num]})}return gs}

function openMorningImport(data,label){
const list=(data.docs||[]).map(normDoc).filter(d=>d.num&&d.client);
if(!list.length){A.toast('לא נמצאו מסמכים בקובץ');return}
const ics=(data.clients&&data.clients.length?data.clients:clientsFromDocs(list)).map(c=>{const ds=list.filter(d=>(c.docs||[]).includes(d.num));const m=matchClient(c);
return{c,ds,m,inc:ds.filter(d=>INCOME.has(d.type)).reduce((s,d)=>s+d.total,0),onlyQuotes:ds.every(d=>d.type==='quote')}});
const exist=new Set(docs().map(r=>r.id));
const nNewDocs=list.filter(d=>!exist.has(docId(d))).length;
const S=sheet('mi','ייבוא ממורנינג',`<p class="hint" style="margin-top:0">${esc(label||'')} ${list.length} מסמכים של ${ics.length} לקוחות. ${nNewDocs<list.length?`${list.length-nNewDocs} מסמכים כבר קיימים ויתעדכנו.`:''} לקוח שכבר קיים בתיק יקבל את המסמכים שלו לכרטיס, ולקוח חדש ייפתח.</p>
<label class="chk"><input type="checkbox" id="miQ" checked> לפתוח כרטיס גם ללקוחות שקיבלו רק הצעת מחיר (${ics.filter(x=>!x.m&&x.onlyQuotes).length})</label>
<div class="tbl-wrap mi-t"><table class="tbl"><thead><tr><th>לקוח במורנינג</th><th>בתיק</th><th>מסמכים</th><th>שולם</th></tr></thead><tbody>
${ics.map((x,i)=>`<tr><td>${esc(x.c.name)}${x.c.aliases&&x.c.aliases.length?`<div class="hint">${esc(x.c.aliases.join(' · '))}</div>`:''}</td><td>${x.m?`<span class="pill paid">${esc(A.clientName(x.m.d))}</span>`:`<span class="pill sug">חדש</span>`}</td><td class="mono">${x.ds.length}</td><td class="mono">${x.inc?A.money(x.inc):''}</td></tr>`).join('')}
</tbody></table></div>
<div class="bi-prog" id="miP"></div>
<div class="sheet-a"><button type="button" class="btn primary" id="miGo">ייבא</button><button type="button" class="btn" id="miNo">ביטול</button></div>`,true);
S.q('#miNo').onclick=S.close;
S.q('#miGo').onclick=async e=>{
const b=e.currentTarget;b.disabled=true;S.q('#miNo').disabled=true;const P=S.q('#miP');const withQ=S.q('#miQ').checked;
let nc=0,nd=0,fail=0,i=0;const total=ics.reduce((s,x)=>s+x.ds.length,0);
for(const x of ics){
let cid=x.m?x.m.id:'';
if(!cid&&(withQ||!x.onlyQuotes)){
const nm=tr(x.c.name);const biz=BIZ.test(nm)||nm.split(/\s+/).length>3;const parts=nm.split(/\s+/);
const cd={firstName:biz?'':parts[0]||'',lastName:biz?'':parts.slice(1).join(' '),bizName:biz?nm:'',hp:tr(x.c.taxId),code:A.nextClientCode(),phone:tr(x.c.phone),address:tr(x.c.address),externalIp:'',internalIp:'',serverAddr:'',equipment:[],payments:[],installNotes:'',email:tr(x.c.email),fromMorning:true,createdAt:Date.now()};
cid=A.newId('c');try{await A.saveRec(cid,cd);nc++}catch(err){fail++;cid=''}
}else if(cid){const cur=A.recs.get(cid);if(cur){const cd=structuredClone(cur.data);let ch=false;if(!tr(cd.hp)&&tr(x.c.taxId)){cd.hp=x.c.taxId;ch=true}if(!tr(cd.phone)&&tr(x.c.phone)){cd.phone=x.c.phone;ch=true}if(!tr(cd.email)&&tr(x.c.email)){cd.email=x.c.email;ch=true}if(!tr(cd.address)&&tr(x.c.address)){cd.address=x.c.address;ch=true}if(ch)try{await A.saveRec(cid,cd)}catch(err){}}}
for(const d of x.ds){i++;P.textContent=`${i}/${total} · ${docTitle(d)} · ${x.c.name}`;
const id=docId(d);const old=A.recs.get(id);const nd2={...d,clientId:cid||'',importedAt:Date.now()};
if(old){/* keep what you changed by hand */if(old.data.statusManual){nd2.status=old.data.status;nd2.statusManual=true}if(old.data.notes)nd2.notes=old.data.notes;if(old.data.remindedAt)nd2.remindedAt=old.data.remindedAt;if(!cid&&old.data.clientId)nd2.clientId=old.data.clientId}
try{await A.saveRec(id,nd2);nd++}catch(err){fail++}}
}
S.close();A.renderList();A.renderDetail();
A.toast(`יובאו ${nd} מסמכים`+(nc?`, נפתחו ${nc} לקוחות חדשים`:'')+(fail?` · ${fail} נכשלו`:''));
};
}
A.morningImport=openMorningImport;

/* ---------- Morning Excel / CSV export ---------- */
let xlsxP=null;
const loadXLSX=()=>xlsxP||(xlsxP=new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=()=>res(window.XLSX);s.onerror=()=>{xlsxP=null;rej(new Error('load'))};document.head.appendChild(s)}));
const HCOL={num:['מספר מסמך','מספר','מס\' מסמך','מס מסמך'],type:['סוג מסמך','סוג'],date:['תאריך מסמך','תאריך','תאריך הפקה'],client:['שם לקוח','לקוח','שם הלקוח'],taxId:['ח.פ/ת.ז','ח.פ / ת.ז','מספר עוסק','ח.פ','ת.ז','ח"פ'],
total:['סכום כולל מע"מ','סה"כ','סכום','סה"כ לתשלום','סכום כולל','סה״כ'],title:['תיאור','פירוט','כותרת','נושא'],phone:['טלפון','נייד','טלפון לקוח'],email:['אימייל','מייל','דוא"ל'],status:['סטטוס','מצב']};
const pick=(h,keys)=>h.findIndex(x=>keys.some(k=>tr(x).replace(/״/g,'"')===k));
const nDate=v=>{if(v instanceof Date)return v.toISOString().slice(0,10);v=tr(v);let m=v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;m=v.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);if(m)return `${m[3].length===2?'20'+m[3]:m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;if(/^\d{5}$/.test(v)){const d=new Date(Date.UTC(1899,11,30)+(+v)*864e5);return d.toISOString().slice(0,10)}return ''};
function rowsToDocs(rows){
let hi=rows.findIndex(r=>r.filter(Boolean).length>=3&&pick(r,HCOL.num)>=0);if(hi<0)return [];const h=rows[hi].map(x=>tr(x));const ix={};for(const k in HCOL)ix[k]=pick(h,HCOL[k]);
const ft=String(rows.slice(0,hi).flat().join(' '));
return rows.slice(hi+1).map(r=>{const g=k=>ix[k]>=0?r[ix[k]]:'';let t=tr(g('type'));let type=HEB2T[t]||Object.entries(HEB2T).find(([k])=>t.includes(k))?.[1]||(Object.entries(HEB2T).find(([k])=>ft.includes(k))?.[1])||'other';
const st=tr(g('status'));return{num:tr(g('num')),type,date:nDate(g('date')),client:tr(g('client')),taxId:tr(g('taxId')),phone:tr(g('phone')),email:tr(g('email')),title:tr(g('title')),total:A.num(g('total')),
status:BILL.has(type)?(/פתוח|לא שולם|ממתין/.test(st)?'open':'paid'):'',src:'excel'}}).filter(d=>d.num&&d.client);
}
function parseCSV(t){t=String(t).replace(new RegExp('^'+String.fromCharCode(0xFEFF)),'');const first=t.split(/\r?\n/)[0]||'';const dl=[['\t',(first.match(/\t/g)||[]).length],[';',(first.match(/;/g)||[]).length],[',',(first.match(/,/g)||[]).length]].sort((a,b)=>b[1]-a[1])[0][0];
const rows=[];let row=[],f='',q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c;continue}if(c==='"'){q=true;continue}if(c===dl){row.push(f);f='';continue}if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(f);f='';if(row.some(x=>x.trim()))rows.push(row);row=[];continue}f+=c}row.push(f);if(row.some(x=>x.trim()))rows.push(row);return rows}
function pickMorningFile(){
const i=document.createElement('input');i.type='file';i.accept='.json,.csv,.xlsx,.xls,application/json,text/csv';
i.onchange=async()=>{const f=i.files[0];if(!f)return;
try{
if(/\.json$/i.test(f.name)||f.type==='application/json'){const j=JSON.parse(await f.text());openMorningImport(j,'קובץ ממורנינג:');return}
let rows;
if(/\.xlsx?$/i.test(f.name)){const X=await loadXLSX();const wb=X.read(await f.arrayBuffer(),{type:'array',cellDates:true});rows=[];wb.SheetNames.forEach(sn=>{rows=rows.concat(X.utils.sheet_to_json(wb.Sheets[sn],{header:1,raw:false,defval:''}))})}
else rows=parseCSV(await f.text());
const ds=rowsToDocs(rows);if(!ds.length){A.toast('לא זיהיתי בקובץ עמודות של מסמכים ממורנינג (מספר מסמך, תאריך, לקוח, סכום).');return}
openMorningImport({docs:ds},'קובץ אקסל ממורנינג:');
}catch(e){A.toast('הקובץ לא נקרא: '+((e&&e.message)||''))}};
i.click();
}

/* ---------- Morning API sync through our Supabase function ---------- */
const FN='https://demo.invalid/functions/v1/migun-morning',PUB='demo-key';
const token=()=>{try{const s=JSON.parse(localStorage.getItem('migun-auth')||'null');return (s&&(s.access_token||(s.currentSession&&s.currentSession.access_token)))||''}catch(e){return ''}};
const SYNC_ERR={no_key:'החיבור למורנינג עוד לא הוגדר: חסרים מפתחות ה־API בהגדרות השרת.',bad_key:'מורנינג דחו את מפתחות ה־API. צריך לבדוק אותם.',forbidden:'אין הרשאה. התחבר מחדש.',net:'אין חיבור לאינטרנט.',not_found:'שירות הסנכרון עוד לא הותקן בשרת.'};
async function syncMorning(btn){
const lbl=btn.textContent;btn.disabled=true;btn.textContent='מסנכרן…';
try{
const C=A.mcfg();const since=C.lastSync?new Date(Date.parse(C.lastSync)-30*864e5).toISOString().slice(0,10):'2020-01-01'; /* overlap a month: importing the same document twice only updates it */
let r;try{r=await fetch(FN,{method:'POST',headers:{'Content-Type':'application/json',apikey:PUB,Authorization:'Bearer '+token()},body:JSON.stringify({action:'sync',from:since})})}catch(e){throw Object.assign(new Error('net'),{code:'net'})}
let j={};try{j=await r.json()}catch(e){}
if(r.status===404&&!j.error)throw Object.assign(new Error('nf'),{code:'not_found'});
if(!r.ok)throw Object.assign(new Error(j.error||('HTTP '+r.status)),{code:j.error});
await saveM({...C,lastSync:new Date().toISOString()});
if(!(j.docs||[]).length){A.toast('אין מסמכים חדשים במורנינג');return}
openMorningImport(j,'סנכרון ממורנינג:');
}catch(e){A.toast(SYNC_ERR[e.code]||('הסנכרון נכשל: '+e.message))}
finally{btn.disabled=false;btn.textContent=lbl}
}

/* ======================================================================
   expenses
   ====================================================================== */
async function shrink(file,max,q){const bm=await createImageBitmap(file);const s=Math.min(1,max/Math.max(bm.width,bm.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bm.width*s));c.height=Math.max(1,Math.round(bm.height*s));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(bm,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q)}
const imgId=id=>'ei_'+String(id).replace(/^e_/,'');
function newExpense(o){return{date:today(),supplier:'',desc:'',amount:'',category:'',method:'',receipt:'',notes:'',hasImg:false,thumb:'',createdAt:Date.now(),...(o||{})}}
async function attachPhoto(D,file){
const full=await shrink(file,1600,.72),thumb=await shrink(file,160,.6);
await A.saveRec(imgId(A.ed.id),{img:full,name:file.name||'',at:Date.now()});
D.hasImg=true;D.thumb=thumb;A.markDirty();
}
async function showPhoto(id){
const S=sheet('ph','חשבונית',`<div class="ph-box" id="phB"><span class="hint">טוען…</span></div><div class="sheet-a"><a class="btn" id="phDl" download="חשבונית.jpg">הורד</a></div>`,true);
try{const d=await A.loadRec(imgId(id));if(!d||!d.img){S.q('#phB').innerHTML='<span class="hint">התמונה לא נמצאה.</span>';return}
S.q('#phB').innerHTML=`<img src="${d.img}" alt="חשבונית">`;S.q('#phDl').href=d.img}catch(e){S.q('#phB').innerHTML='<span class="hint">לא הצלחתי לטעון את התמונה.</span>'}
}

/* ======================================================================
   report for the accountant
   ====================================================================== */
const pad=x=>String(x).padStart(2,'0');
function monthRange(off){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()+off);const y=d.getFullYear(),m=d.getMonth()+1,last=new Date(y,m,0).getDate();return[`${y}-${pad(m)}-01`,`${y}-${pad(m)}-${pad(last)}`]}
function reportData(from,to){
const inc=docs().filter(r=>INCOME.has(r.d.type)&&r.d.date>=from&&r.d.date<=to).sort((a,b)=>String(a.d.date).localeCompare(String(b.d.date)));
const ex=exps().filter(r=>r.d.date>=from&&r.d.date<=to).sort((a,b)=>String(a.d.date).localeCompare(String(b.d.date)));
const ti=inc.reduce((s,r)=>s+A.num(r.d.total),0),te=ex.reduce((s,r)=>s+A.num(r.d.amount),0);
const byCat={};ex.forEach(r=>{const k=r.d.category||'אחר';byCat[k]=(byCat[k]||0)+A.num(r.d.amount)});
return{inc,ex,ti,te,byCat};
}
function reportHtml(from,to){
const R=reportData(from,to),B=A.cfg().biz;
return `<div class="qdoc rep" dir="rtl"><div class="qd-h"><div class="qd-biz"><div class="qd-name">${esc(B.name)}</div><div>${esc(B.taxId)}</div></div><div class="qd-ttl"><div class="qd-k">דוח הכנסות והוצאות</div><div>${esc(A.fmtDate(from))} – ${esc(A.fmtDate(to))}</div></div></div>
<div class="qd-rule"></div>
<div class="rep-k"><div><span>הכנסות</span><b>${M(R.ti)}</b></div><div><span>הוצאות</span><b>${M(R.te)}</b></div><div><span>הפרש</span><b>${M(R.ti-R.te)}</b></div></div>
<h2 class="qd-title">הכנסות (${R.inc.length} מסמכים)</h2>
<table class="qd-t"><thead><tr><th>תאריך</th><th>מסמך</th><th>לקוח</th><th>פירוט</th><th class="m">סכום</th></tr></thead><tbody>
${R.inc.map(r=>`<tr><td>${esc(A.fmtDate(r.d.date))}</td><td>${esc(docTitle(r.d))}</td><td>${esc(cName(r.d))}</td><td>${esc(r.d.title||'')}</td><td class="m">${M(A.num(r.d.total))}</td></tr>`).join('')||'<tr><td colspan="5">אין הכנסות בתקופה.</td></tr>'}</tbody></table>
<h2 class="qd-title">הוצאות (${R.ex.length})</h2>
<table class="qd-t"><thead><tr><th>תאריך</th><th>ספק</th><th>פירוט</th><th>קטגוריה</th><th class="m">סכום</th></tr></thead><tbody>
${R.ex.map(r=>`<tr><td>${esc(A.fmtDate(r.d.date))}</td><td>${esc(r.d.supplier)}</td><td>${esc([r.d.desc,r.d.receipt?'חשבונית '+r.d.receipt:''].filter(Boolean).join(' · '))}${r.d.hasImg?' 📎':''}</td><td>${esc(r.d.category||'')}</td><td class="m">${M(A.num(r.d.amount))}</td></tr>`).join('')||'<tr><td colspan="5">אין הוצאות בתקופה.</td></tr>'}</tbody></table>
${Object.keys(R.byCat).length?`<div class="qd-sum" style="width:320px">${Object.entries(R.byCat).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div><span>${esc(k)}</span><span>${M(v)}</span></div>`).join('')}</div>`:''}
<div class="qd-foot">הופק ${esc(A.fmtDate(today()))} מתוך תיק הלקוחות. המסמכים הרשמיים נמצאים במורנינג.</div></div>`;
}
function csvOf(from,to){
const R=reportData(from,to),q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
const L=[['סוג','תאריך','מסמך / חשבונית','לקוח / ספק','פירוט','קטגוריה','אמצעי תשלום','סכום'].map(q).join(',')];
R.inc.forEach(r=>L.push(['הכנסה',r.d.date,docTitle(r.d),cName(r.d),r.d.title,'',(r.d.pays||[]).map(p=>p.method).filter(Boolean).join(' + '),A.num(r.d.total)].map(q).join(',')));
R.ex.forEach(r=>L.push(['הוצאה',r.d.date,r.d.receipt,r.d.supplier,r.d.desc,r.d.category,r.d.method,-A.num(r.d.amount)].map(q).join(',')));
return String.fromCharCode(0xFEFF)+L.join('\r\n');
}
function openReport(){
const [f0,t0]=monthRange(-1);const C=A.mcfg();
const S=sheet('rp','דוח לרואה החשבון',`<div class="grid"><label class="f">מתאריך<input type="date" id="rpF" value="${f0}"></label><label class="f">עד תאריך<input type="date" id="rpTo" value="${t0}"></label>
<label class="f">מייל של רואה החשבון<input type="email" id="rpE" dir="ltr" value="${esc(C.accountant)}" placeholder="name@example.com"></label></div>
<div class="chips" id="rpQ"><button type="button" class="chip" data-r="-1">חודש קודם</button><button type="button" class="chip" data-r="0">החודש</button><button type="button" class="chip" data-r="y">השנה</button><button type="button" class="chip" data-r="py">שנה קודמת</button></div>
<div class="qprev" id="rpV"></div>
<div class="sheet-a"><button type="button" class="btn primary" id="rpCsv">הורד לאקסל</button><button type="button" class="btn" id="rpPdf">הדפס / PDF</button><button type="button" class="btn" id="rpMail">שלח במייל</button></div>
<div class="hint">במייל: קודם מורידים את קובץ האקסל או ה־PDF, ואז מצרפים אותו להודעה שנפתחת.</div>`,true);
const rng=()=>[S.q('#rpF').value,S.q('#rpTo').value];
const draw=()=>{const [a,b]=rng();S.q('#rpV').innerHTML=reportHtml(a,b)};draw();
S.q('#rpF').onchange=draw;S.q('#rpTo').onchange=draw;
S.qa('[data-r]').forEach(b=>b.onclick=()=>{const k=b.dataset.r,y=new Date().getFullYear();let r;if(k==='y')r=[`${y}-01-01`,`${y}-12-31`];else if(k==='py')r=[`${y-1}-01-01`,`${y-1}-12-31`];else r=monthRange(+k);S.q('#rpF').value=r[0];S.q('#rpTo').value=r[1];draw()});
const fname=ext=>{const [a,b]=rng();return `דוח-${a}-עד-${b}.${ext}`};
S.q('#rpCsv').onclick=()=>{const [a,b]=rng();const u=URL.createObjectURL(new Blob([csvOf(a,b)],{type:'text/csv;charset=utf-8'}));const l=document.createElement('a');l.href=u;l.download=fname('csv');document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)};
S.q('#rpPdf').onclick=()=>{const [a,b]=rng();let p=document.getElementById('printArea');if(!p){p=document.createElement('div');p.id='printArea';document.body.appendChild(p)}p.innerHTML=reportHtml(a,b);document.body.classList.add('printing');const old=document.title;document.title=fname('pdf').replace(/\.pdf$/,'');
const done=()=>{document.body.classList.remove('printing');p.innerHTML='';document.title=old;window.removeEventListener('afterprint',done)};window.addEventListener('afterprint',done);setTimeout(()=>window.print(),50)};
S.q('#rpMail').onclick=async()=>{const [a,b]=rng();const R=reportData(a,b);const em=tr(S.q('#rpE').value);if(em!==C.accountant){try{await saveM({...A.mcfg(),accountant:em})}catch(e){}}
const B=A.cfg().biz;const body=`שלום,\nמצורף דוח הכנסות והוצאות לתקופה ${A.fmtDate(a)} – ${A.fmtDate(b)}.\nהכנסות: ${A.money(R.ti)} (${R.inc.length} מסמכים)\nהוצאות: ${A.money(R.te)} (${R.ex.length})\n\nבברכה,\n${B.name} · ${B.phone}`;
location.href='mailto:'+encodeURIComponent(em)+'?subject='+encodeURIComponent(`דוח הכנסות והוצאות ${A.fmtDate(a)} – ${A.fmtDate(b)} · ${B.name}`)+'&body='+encodeURIComponent(body)};
}

/* ---------- settings (reminder text, payment details) ---------- */
function openMoneySettings(){
const C=A.mcfg();
const S=sheet('ms','הגדרות כספים',`<label class="f">פרטי תשלום שמופיעים בתזכורת<textarea id="msP" rows="3">${esc(C.payInfo)}</textarea></label>
<label class="f">נוסח תזכורת תשלום<textarea id="msR" rows="7">${esc(C.remind)}</textarea></label>
<div class="hint">אפשר להשתמש ב: {לקוח} {מסמך} {תאריך} {סכום} {פרטי תשלום} {עסק} {טלפון}</div>
<label class="f">מייל של רואה החשבון<input type="email" id="msE" dir="ltr" value="${esc(C.accountant)}"></label>
<div class="sheet-a"><button type="button" class="btn primary" id="msS">שמור</button></div>`,true);
S.q('#msS').onclick=async()=>{try{await saveM({...C,payInfo:S.q('#msP').value,remind:S.q('#msR').value,accountant:S.q('#msE').value});A.toast('נשמר');S.close()}catch(e){A.toast(A.errMsg(e))}};
}

/* ======================================================================
   dashboard
   ====================================================================== */
let dashYear=String(new Date().getFullYear());
function dashHtml(){
const y=dashYear,now=today(),m0=now.slice(0,7)+'-01';
const yi=incomeIn(`${y}-01-01`,`${y}-12-31`),ye=expIn(`${y}-01-01`,`${y}-12-31`);
const mi=incomeIn(m0,now),me=expIn(m0,now);
const debts=openDebts(),dsum=debts.reduce((s,x)=>s+x.amount,0);
const months=[...Array(12)].map((_,i)=>{const k=`${y}-${pad(i+1)}`;return{k,inc:incomeIn(k+'-01',k+'-31'),exp:expIn(k+'-01',k+'-31')}});
const mx=Math.max(1,...months.map(m=>Math.max(m.inc,m.exp)));
const years=[...new Set([...docs().map(r=>yr(r.d.date)),...exps().map(r=>yr(r.d.date)),String(new Date().getFullYear())].filter(Boolean))].sort().reverse();
const top={};docs().forEach(r=>{if(INCOME.has(r.d.type)&&yr(r.d.date)===y){const k=r.d.clientId||('~'+r.d.client);top[k]=(top[k]||{name:cName(r.d),id:r.d.clientId,s:0});top[k].s+=A.num(r.d.total)}});
const topL=Object.values(top).sort((a,b)=>b.s-a.s).slice(0,8);
const qs=docs().filter(r=>r.d.type==='quote'&&yr(r.d.date)===y).length+A.all('quote').filter(r=>yr(r.d.date)===y).length;
const HE=['ינו','פבר','מרץ','אפר','מאי','יוני','יולי','אוג','ספט','אוק','נוב','דצמ'];
return `<div class="file-head"><button type="button" class="btn dash-back" id="btnBack" aria-label="חזרה לרשימה">${ICON.back} רשימה</button><h2 id="title">כספים</h2><label class="yr">שנה <select id="dashY">${years.map(v=>`<option${v===y?' selected':''}>${v}</option>`).join('')}</select></label>
<button type="button" class="btn" id="dRep">דוח לרואה החשבון</button></div>
<div class="kpis"><div class="kpi"><small>הכנסות ${esc(y)}</small><b>${M(yi)}</b></div><div class="kpi"><small>הוצאות ${esc(y)}</small><b>${M(ye)}</b></div><div class="kpi"><small>נשאר ${esc(y)}</small><b>${M(yi-ye)}</b></div>
<div class="kpi"><small>החודש: הכנסות / הוצאות</small><b>${M(mi)} <span class="hint">/ ${A.money(me)}</span></b></div><div class="kpi${dsum>0?' warn':''}"><small>חובות פתוחים</small><b>${M(dsum)}</b></div></div>
<div class="sec"><h3>לפי חודש · ${esc(y)}</h3><div class="bars" role="img" aria-label="הכנסות והוצאות לפי חודש">
${months.map((m,i)=>`<div class="bar" title="${HE[i]}: הכנסות ${A.money(m.inc)}, הוצאות ${A.money(m.exp)}"><div class="bv"><i class="bi" style="height:${(m.inc/mx*100).toFixed(1)}%"></i><i class="be" style="height:${(m.exp/mx*100).toFixed(1)}%"></i></div><small>${HE[i]}</small>${m.inc?`<em>${Math.round(m.inc/1000*10)/10}K</em>`:'<em></em>'}</div>`).join('')}
</div><div class="legend"><span><i class="bi"></i>הכנסות</span><span><i class="be"></i>הוצאות</span></div></div>
<div class="dash2">
<div class="sec"><h3>חובות פתוחים <span class="count">${debts.length||''}</span></h3>${debts.length?`<div class="debts">${debts.map((x,i)=>`<div class="debt"><button type="button" class="link" data-dopen="${esc(x.id)}">${esc(x.who||'—')}</button><span class="hint">${esc(x.kind==='doc'?docTitle(x.d):'תשלומים בכרטיס')}${x.date?' · '+esc(A.fmtDate(x.date)):''}${x.kind==='doc'&&x.d.remindedAt?' · נשלחה תזכורת '+esc(A.fmtDate(x.d.remindedAt)):''}</span><b class="mono">${A.money(x.amount)}</b><button type="button" class="btn wa sm" data-rem="${i}">${ICON.send} תזכורת</button></div>`).join('')}</div>`:'<div class="hint">אין חובות פתוחים.</div>'}
<div class="hint">חשבון עסקה ממורנינג נחשב פתוח כשלא נמצאה עבורו קבלה. אם הוא כבר שולם, פותחים אותו ומסמנים "שולם".</div></div>
<div class="sec"><h3>הלקוחות הגדולים · ${esc(y)}</h3>${topL.length?`<div class="debts">${topL.map(t=>`<div class="debt"><button type="button" class="link" data-copen="${esc(t.id||'')}"${t.id?'':' disabled'}>${esc(t.name)}</button><span></span><b class="mono">${A.money(t.s)}</b></div>`).join('')}</div>`:'<div class="hint">אין הכנסות בשנה הזו.</div>'}
<div class="hint">הצעות מחיר שנשלחו ב־${esc(y)}: ${qs}</div></div>
</div>
${!docs().length?`<div class="sec"><h3>להתחיל</h3><p class="hint">עוד לא יובאו מסמכים ממורנינג. לוחצים "ייבוא ממורנינג" ברשימה ובוחרים את הקובץ ששלחתי לך, או קובץ אקסל שמייצאים ממורנינג.</p></div>`:''}`;
}
function bindDash(el){
const bk=el.querySelector('#btnBack');if(bk)bk.onclick=()=>A.setOpen(false);
const s=el.querySelector('#dashY');if(s)s.onchange=()=>{dashYear=s.value;A.renderDetail()};
const r=el.querySelector('#dRep');if(r)r.onclick=openReport;
const debts=openDebts();
el.querySelectorAll('[data-rem]').forEach(b=>b.onclick=()=>sendReminder(debts[+b.dataset.rem]));
el.querySelectorAll('[data-dopen]').forEach(b=>b.onclick=()=>{const id=b.dataset.dopen;if(A.kindOf(id)==='client'){A.setTab('clients');A.open(id)}else A.open(id)});
el.querySelectorAll('[data-copen]').forEach(b=>b.onclick=()=>{if(b.dataset.copen){A.setTab('clients');A.open(b.dataset.copen)}});
}
/* compact summary at the top of the list (on a phone the dashboard is hidden until you pick something) */
function miniHtml(){
const now=today(),m0=now.slice(0,7)+'-01',y=now.slice(0,4);const d=openDebts().reduce((s,x)=>s+x.amount,0);
return `<div class="mini"><div><small>החודש</small><b>${A.money(incomeIn(m0,now))}</b></div><div><small>השנה</small><b>${A.money(incomeIn(y+'-01-01',y+'-12-31'))}</b></div><div${d>0?' class="warn"':''}><small>חובות</small><b>${A.money(d)}</b></div><button type="button" class="btn sm" id="btnDash">לוח</button></div>`;
}

/* ======================================================================
   the tab
   ====================================================================== */
let filt='all';
try{filt=localStorage.getItem('migun-mf')||'all'}catch(e){}
const FILTERS=[['all','הכל'],['mine','קבלות שלי'],['in','הכנסות'],['bill','חשבונות'],['open','פתוחים'],['quote','הצעות'],['exp','הוצאות']];
const pass=(kind,d)=>filt==='all'||(filt==='mine'&&kind==='mdoc'&&d.own)||(filt==='in'&&kind==='mdoc'&&INCOME.has(d.type))||(filt==='bill'&&kind==='mdoc'&&BILL.has(d.type))||(filt==='open'&&kind==='mdoc'&&isOpen(d))||(filt==='quote'&&kind==='mdoc'&&d.type==='quote')||(filt==='exp'&&kind==='expense');

const CSS=`
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px}
.kpi,.mini>div{background:var(--panel);border:1px solid var(--line);border-radius:var(--r);padding:10px 12px}
.kpi small,.mini small{display:block;color:var(--muted);font-size:.82rem}
.kpi b{font-size:1.25rem;font-variant-numeric:tabular-nums}
.kpi.warn b,.mini .warn b{color:var(--warn)}
.mn{direction:ltr;unicode-bidi:isolate;display:inline-block}
.file-head .yr{display:flex;align-items:center;gap:6px;font-size:.9rem;color:var(--muted)}
.file-head .yr select{border:1px solid var(--line);background:var(--field);color:var(--ink);border-radius:6px;padding:4px 6px}
.bars{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:6px;align-items:end;height:180px;padding-top:6px}
.bar{display:flex;flex-direction:column;align-items:center;gap:3px;height:100%;min-width:0}
.bar .bv{flex:1;width:100%;display:flex;align-items:flex-end;justify-content:center;gap:2px;border-bottom:1px solid var(--line)}
.bar i{display:block;width:42%;max-width:16px;border-radius:3px 3px 0 0;min-height:0}
.bi{background:var(--accent)}.be{background:var(--warn)}
.bar small{font-size:.72rem;color:var(--muted)}
.bar em{font-style:normal;font-size:.68rem;color:var(--muted);font-variant-numeric:tabular-nums;min-height:1em}
.legend{display:flex;gap:14px;font-size:.82rem;color:var(--muted);margin-top:6px}
.legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-inline-end:5px;vertical-align:-1px}
.dash2{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:0 16px}
.debts{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:var(--r);overflow:hidden;margin-bottom:8px}
.debt{display:grid;grid-template-columns:minmax(0,1fr) auto auto;grid-template-areas:"n b r" "s s s";gap:2px 10px;align-items:center;padding:8px 10px;border-bottom:1px solid var(--line);background:var(--panel)}
.debt:last-child{border-bottom:0}
.debt>.link{grid-area:n;text-align:right;justify-self:start;font-weight:600}
.debt>.hint{grid-area:s;font-size:.8rem}
.debt>b{grid-area:b}.debt>.btn{grid-area:r}
.btn.sm{min-height:32px;padding:4px 10px;font-size:.85rem}
.mini{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) auto;gap:6px;padding:8px;border-bottom:1px solid var(--line);align-items:stretch}
.mini>div{padding:6px 8px}.mini b{font-size:.95rem;font-variant-numeric:tabular-nums}
@media (min-width:901px){.mini{display:none}.dash-back{display:none}}
.chips{display:flex;gap:6px;flex-wrap:wrap;padding:8px;border-bottom:1px solid var(--line)}
.chip{border:1px solid var(--line);background:var(--panel);color:var(--ink);border-radius:999px;padding:5px 12px;font-size:.86rem;cursor:pointer;min-height:32px}
.chip.on{background:var(--accent);border-color:var(--accent);color:#fff}
.sheet .chips{padding:0;border:0}
.mtools{display:flex;gap:4px;flex-wrap:wrap;padding:6px 8px;border-bottom:1px solid var(--line)}
.md-items{width:100%;border-collapse:collapse;font-size:.92rem}
.md-items th,.md-items td{padding:7px 8px;border-bottom:1px solid var(--line);text-align:right;vertical-align:top}
.md-items th{font-size:.8rem;color:var(--muted);font-weight:600;background:var(--field)}
.md-items .m{text-align:left;white-space:nowrap;font-variant-numeric:tabular-nums}
.md-items .c{text-align:center}
.md-sum{display:grid;grid-template-columns:1fr auto;gap:4px 16px;max-width:320px;margin-inline-start:auto;margin-top:10px}
.md-sum .g{font-weight:700;font-size:1.1rem;border-top:1px solid var(--line);padding-top:6px}
.st-open{background:var(--warn-soft);color:var(--warn)}.st-paid{background:var(--ok-soft);color:var(--ok)}.st-x{background:var(--field);color:var(--muted);text-decoration:line-through}
.ex-ph{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap}
.ex-ph .th{width:96px;height:96px;border:1px solid var(--line);border-radius:var(--r);background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:pointer;padding:0}
.ex-ph .th img{max-width:100%;max-height:100%;object-fit:contain}
.ph-box{display:flex;justify-content:center;max-height:70vh;overflow:auto;background:#E9ECEF;border-radius:var(--r);padding:8px}
.ph-box img{max-width:100%;height:auto}
.ql-img{width:36px;height:36px;object-fit:cover;border-radius:4px;vertical-align:middle;margin-inline-end:6px}
.mi-t{max-height:46vh;overflow:auto}
.cdocs .row-item{padding:9px 10px}
.tabs{scrollbar-width:none}
@media (max-width:480px){.tabs{overflow-x:auto}.tab{min-width:max-content;padding:8px 10px}}
@media (max-width:640px){.bar em{display:none}.bars{gap:3px;height:150px}}
.rep-k{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:6px 0 4px}
.rep-k div{background:#F3EFE4;border-radius:6px;padding:8px 10px}.rep-k span{display:block;font-size:12px;color:#5A4410}.rep-k b{font-size:17px}
`;
const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
/* six tabs do not fit on a phone: keep the chosen one in view */
const baseTab=A.setTab;A.setTab=(t,k)=>{baseTab(t,k);const b=document.querySelector('.tab.on');if(b&&b.scrollIntoView)try{b.scrollIntoView({block:'nearest',inline:'nearest'})}catch(e){}};

function docRow(id,d){
const pill=d.type==='quote'?`<span class="pill">${A.money(d.total)}</span>`:isOpen(d)?`<span class="pill open">פתוח ${A.money(openAmt(d))}</span>`:INCOME.has(d.type)?`<span class="pill paid">${M(A.num(d.total))}</span>`:`<span class="pill">${A.money(d.total)}</span>`;
return `<button type="button" class="row-item${id===A.ed.id?' active':''}" data-${d.own?'bk':'open'}="${id}"><span class="n">${esc(cName(d)||'—')}</span>${pill}<span class="s">${esc([docTitle(d),A.fmtDate(d.date),d.title].filter(Boolean).join(' · '))}${d.cancelledBy||d.cancels?' · בוטל':''}</span></button>`;
}
function expRow(id,d){
return `<button type="button" class="row-item${id===A.ed.id?' active':''}" data-open="${id}"><span class="n">${d.thumb?`<img class="ql-img" src="${d.thumb}" alt="">`:''}${esc(tr(d.supplier)||'הוצאה')}</span><span class="pill open">-${A.money(d.amount)}</span><span class="s">${esc(['הוצאה',A.fmtDate(d.date),d.category,d.desc].filter(Boolean).join(' · '))}</span></button>`;
}

A.views.money={
newLabel:'הוצאה חדשה',searchHint:'חיפוש: לקוח, ספק, מספר מסמך, סכום',placeholder:'',
count:()=>openDebts().length||'',
empty:dashHtml,bindEmpty:bindDash,
list(q){
const items=[...docs().map(r=>({...r,k:'mdoc'})),...exps().map(r=>({...r,k:'expense'}))];
const hay=r=>r.k==='mdoc'?[cName(r.d),r.d.client,r.d.num,docTitle(r.d),r.d.title,r.d.total,...(r.d.items||[]).map(i=>i.name)].join(' '):[r.d.supplier,r.d.desc,r.d.category,r.d.receipt,r.d.amount,r.d.notes].join(' ');
const shown=items.filter(r=>pass(r.k,r.d)&&(!q||n(hay(r)).includes(q))).sort((a,b)=>String(b.d.date).localeCompare(String(a.d.date))||String(b.d.num||'').localeCompare(String(a.d.num||'')));
const top=miniHtml()+(A.booksNotice?A.booksNotice():'')+`<div class="mtools">${A.booksTools?A.booksTools():''}<button type="button" class="btn ghost" id="btnMImp">ייבוא ממורנינג</button><button type="button" class="btn ghost" id="btnMSync">סנכרון ממורנינג</button><button type="button" class="btn ghost" id="btnMRep">דוח לרו"ח</button><button type="button" class="btn ghost" id="btnMSet">הגדרות</button></div>
<div class="chips">${FILTERS.map(([k,l])=>`<button type="button" class="chip${filt===k?' on':''}" data-mf="${k}">${l}</button>`).join('')}</div>`;
if(!items.length)return{count:'',html:top+'<div class="empty">עדיין אין כאן כלום.<br>לחץ "ייבוא ממורנינג" כדי להביא את המסמכים, או "הוצאה חדשה".</div>'};
const shownList=shown.slice(0,400);
return{count:`${shown.length} רשומות`+(q||filt!=='all'?` מתוך ${items.length}`:''),html:top+(shownList.length?shownList.map(r=>r.k==='mdoc'?docRow(r.id,r.d):expRow(r.id,r.d)).join(''):'<div class="empty">לא נמצא.</div>')};
},
bindList(el){
const g=(s,f)=>{const b=el.querySelector(s);if(b)b.onclick=f};
g('#btnMImp',pickMorningFile);g('#btnMRep',openReport);g('#btnMSet',openMoneySettings);if(A.bindBooksTools)A.bindBooksTools(el);
const sy=el.querySelector('#btnMSync');if(sy)sy.onclick=()=>syncMorning(sy);
g('#btnDash',()=>{if(A.ed.dirty)A.flush();A.ed={id:null,draft:null,dirty:false,saving:false,t:null};A.renderList();A.renderDetail();A.setOpen(true);window.scrollTo({top:0})});
el.querySelectorAll('[data-mf]').forEach(b=>b.onclick=()=>{filt=b.dataset.mf;try{localStorage.setItem('migun-mf',filt)}catch(e){}A.renderList()});
},
create(){return A.create('e_',newExpense()).then(id=>{if(id)setTimeout(()=>{const x=$('#f_supplier');if(x)x.focus()},50);return id})},
detail(D){
const id=A.ed.id;
if(A.kindOf(id)==='expense')return expDetail(D);
return docDetail(D);
},
bind(el,D){A.bindCommon(el);if(A.kindOf(A.ed.id)==='expense')bindExp(el,D);else bindDoc(el,D)},
afterEdit(f,D){if(A.kindOf(A.ed.id)==='expense'&&(f==='supplier')){const h=$('#title');if(h)h.textContent=tr(D.supplier)||'הוצאה'}}
};

/* ---------- a Morning document ---------- */
function docDetail(D){
const c=clientOf(D),st=D.cancelledBy?'x':isOpen(D)?'open':BILL.has(D.type)?'paid':'';
const items=D.items||[];
return A.head(docTitle(D),`${D.type==='quote'||BILL.has(D.type)?`<button type="button" class="btn" id="mdCopy">${ICON.copy} להצעת מחיר חדשה</button>`:''}${isOpen(D)&&A.newReceipt?`<button type="button" class="btn primary" id="mdRc">${ICON.plus} קבלה על החשבון</button>`:''}${isOpen(D)?`<button type="button" class="btn wa" id="mdRem">${ICON.send} תזכורת תשלום</button>`:''}`)+`
<div class="sec"><h3>פרטים</h3><div class="grid">
<div class="f">לקוח<div>${c?`<button type="button" class="link" id="mdCl">${esc(A.clientName(c.data))}</button>`:esc(D.client||'—')}${c&&D.client&&n(D.client)!==n(A.clientName(c.data))?` <span class="hint">(במורנינג: ${esc(D.client)})</span>`:''}</div></div>
<div class="f">תאריך<div>${esc(A.fmtDate(D.date))}${D.due?` <span class="hint">· לתשלום עד ${esc(A.fmtDate(D.due))}</span>`:''}</div></div>
<div class="f">סכום<div><b>${M(A.num(D.total))}</b></div></div>
${BILL.has(D.type)?`<label class="f">מצב תשלום<select id="mdSt"><option value="open"${D.status==='open'?' selected':''}>פתוח</option><option value="paid"${D.status!=='open'?' selected':''}>שולם</option></select></label>`:''}
</div>
${tr(D.title)?`<p style="margin:10px 0 0"><b>${esc(D.title)}</b></p>`:''}
${D.cancelledBy?`<p class="hint">בוטל בקבלה ${esc(D.cancelledBy)}.</p>`:''}${D.cancels?`<p class="hint">זו קבלת ביטול של קבלה ${esc(D.cancels)}.</p>`:''}
${D.paidBy?`<p class="hint">שולם בקבלה ${esc(D.paidBy)}.</p>`:''}${isOpen(D)&&D.openAmount&&D.openAmount<D.total?`<p class="hint">נשאר לתשלום ${A.money(D.openAmount)} מתוך ${A.money(D.total)}.</p>`:''}
${D.remindedAt?`<p class="hint">נשלחה תזכורת ב־${esc(A.fmtDate(D.remindedAt))}.</p>`:''}
${!c?`<p class="hint">המסמך לא מקושר לכרטיס לקוח. <button type="button" class="link" id="mdLink">קשר ללקוח</button></p>`:''}
</div>
${items.length?`<div class="sec"><h3>פריטים</h3><div class="tbl-wrap"><table class="md-items"><thead><tr><th>פירוט</th><th class="c">כמות</th><th class="m">מחיר</th><th class="m">סה"כ</th></tr></thead><tbody>
${items.map(i=>`<tr><td>${esc(i.name)}${i.sku?` <span class="hint">${esc(i.sku)}</span>`:''}</td><td class="c">${esc(i.qty)}</td><td class="m">${A.money(i.price)}</td><td class="m">${A.money(i.total)}</td></tr>`).join('')}</tbody></table></div>
<div class="md-sum">${D.discount?`<span>הנחה</span><span class="mono">-${A.money(D.discount)}</span>`:''}<span class="g">${INCOME.has(D.type)?'התקבל':'סה"כ'}</span><span class="g mono">${A.money(D.total)}</span></div></div>`:''}
${(D.pays||[]).length?`<div class="sec"><h3>תשלומים</h3><div class="tbl-wrap"><table class="md-items"><thead><tr><th>תאריך</th><th>אמצעי</th><th class="m">סכום</th></tr></thead><tbody>${D.pays.map(p=>`<tr><td>${esc(A.fmtDate(p.date))}</td><td>${esc(p.method)}</td><td class="m">${M(A.num(p.amount))}</td></tr>`).join('')}</tbody></table></div></div>`:''}
<div class="sec"><h3>הערות</h3><label class="f">הערה שלך (לא נשלחת ללקוח)<textarea id="f_notes" data-f="notes" rows="2">${esc(D.notes)}</textarea></label>
<p class="hint">המסמך הרשמי נמצא במורנינג. כאן רואים אותו בכרטיס הלקוח ובסיכומי הכספים.</p></div>
<div class="sec"><h3>אזור מסוכן</h3><div><button type="button" class="btn danger" id="btnDel">הסר מהתיק</button></div></div>`;
}
function bindDoc(el,D){
const id=A.ed.id;
const c=$('#mdCl');if(c)c.onclick=()=>{const cid=D.clientId;A.setTab('clients');A.open(cid)};
const s=$('#mdSt');if(s)s.onchange=()=>{D.status=s.value;D.statusManual=true;if(s.value==='paid')D.openAmount=0;A.markDirty();A.renderDetail();A.renderList()};
const rc=$('#mdRc');if(rc)rc.onclick=()=>{if(A.ed.dirty)A.flush();A.newReceipt({clientId:D.clientId||'',name:D.client||'',phone:D.phone||'',amount:openAmt(D),desc:D.title||docTitle(D),fromDoc:id})};
const r=$('#mdRem');if(r)r.onclick=()=>{const cl=clientOf(D);sendReminder({kind:'doc',id,d:D,amount:openAmt(D),who:cName(D),date:D.date,phone:(cl&&cl.data.phone)||D.phone})};
const cp=$('#mdCopy');if(cp)cp.onclick=()=>{
const lines=(D.items||[]).map(i=>{const p=A.findProduct&&A.findProduct({name:i.name,code:i.sku});return{name:i.name,qty:String(i.qty||1),price:String(i.price||''),cost:p?String(p.d.cost||''):'',productId:p?p.id:'',code:p?p.d.code||'':'',cat:'',inst:0,labor:!p&&/התקנ|כבל|תעל|עבוד|הגדר|ביקור/.test(i.name)}});
const cl=clientOf(D);A.setTab('quotes');A.views.quotes.create({clientId:D.clientId||'',to:cl?A.clientName(cl.data):D.client,phone:(cl&&cl.data.phone)||D.phone||'',title:D.title||'',lines,discount:D.discount?String(D.discount):''})};
const lk=$('#mdLink');if(lk)lk.onclick=()=>{
const S=sheet('lk','קישור ללקוח',`<input class="search" id="lkQ" type="search" placeholder="חיפוש לקוח" value="${esc(D.client)}"><div class="pp-list" id="lkL"></div>`);
const draw=()=>{const q=n(S.q('#lkQ').value);const cs=A.all('client').filter(c=>!q||n(A.clientName(c.d)+' '+A.personName(c.d)+' '+(c.d.phone||'')).includes(q)).slice(0,60);
S.q('#lkL').innerHTML=cs.map(c=>`<button type="button" class="row-item" data-lc="${c.id}"><span class="n">${esc(A.clientName(c.d))}</span><span class="s">${esc(c.d.phone||'')}</span></button>`).join('')||'<div class="empty">לא נמצא לקוח</div>';
S.qa('[data-lc]').forEach(b=>b.onclick=()=>{D.clientId=b.dataset.lc;A.markDirty();S.close();A.renderDetail();A.renderList()})};
S.q('#lkQ').oninput=draw;draw()};
A.bindDelete($('#btnDel'),'הסר מהתיק',A.removeOpen);
}

/* ---------- an expense ---------- */
function expDetail(D){
const F=A.fld;
const sups=[...new Set([...A.all('supplier').map(r=>r.d.supplier),...exps().map(r=>r.d.supplier)].filter(Boolean))];
return A.head(tr(D.supplier)||'הוצאה')+`
<div class="sec"><h3>הוצאה</h3><div class="grid">
${F(D,'supplier','ספק',{list:'dl_sup',ph:'למשל: מתקינט'})}${F(D,'date','תאריך',{type:'date'})}${F(D,'amount','סכום ₪',{mono:1,type:'number',im:'decimal'})}
<label class="f">קטגוריה<select id="f_category" data-f="category"><option value="">—</option>${ECATS.map(c=>`<option${D.category===c?' selected':''}>${c}</option>`).join('')}</select></label>
<label class="f">אמצעי תשלום<select id="f_method" data-f="method"><option value="">—</option>${METHODS.map(c=>`<option${D.method===c?' selected':''}>${c}</option>`).join('')}</select></label>
${F(D,'receipt','מספר חשבונית',{mono:1})}
<label class="f" style="grid-column:1/-1">פירוט<input id="f_desc" data-f="desc" value="${esc(D.desc)}" placeholder="מה נקנה"></label>
</div>${A.datalist('dl_sup',sups)}</div>
<div class="sec"><h3>צילום החשבונית</h3><div class="ex-ph">${D.hasImg?`<button type="button" class="th" id="exShow" aria-label="פתח את התמונה">${D.thumb?`<img src="${D.thumb}" alt="">`:'פתח'}</button>`:''}
<div style="display:flex;flex-direction:column;gap:6px"><label class="btn${D.hasImg?'':' primary'}" style="cursor:pointer">${D.hasImg?'החלף צילום':'צלם / העלה חשבונית'}<input type="file" accept="image/*" capture="environment" id="exFile" hidden></label>${D.hasImg?'<button type="button" class="btn ghost" id="exDel">הסר צילום</button>':''}</div></div>
<div class="hint" id="exMsg">הצילום נשמר מוצפן בתיק, ונטען רק כשפותחים אותו.</div></div>
<div class="sec"><h3>הערות</h3><textarea id="f_notes" data-f="notes" rows="2" style="width:100%">${esc(D.notes)}</textarea></div>
<div class="sec"><h3>אזור מסוכן</h3><div><button type="button" class="btn danger" id="btnDel">מחק הוצאה</button></div></div>`;
}
function bindExp(el,D){
const id=A.ed.id;
const f=$('#exFile');if(f)f.onchange=async()=>{const x=f.files[0];if(!x)return;const m=$('#exMsg');if(m)m.textContent='שומר את הצילום…';try{await attachPhoto(D,x);A.renderDetail()}catch(e){if(m)m.textContent='הקובץ לא נקרא כתמונה.'}};
const sh=$('#exShow');if(sh)sh.onclick=()=>showPhoto(id);
const dl=$('#exDel');if(dl)A.bindDelete(dl,'הסר צילום',async()=>{try{await A.delRec(imgId(id))}catch(e){}D.hasImg=false;D.thumb='';A.markDirty();A.renderDetail()});
A.bindDelete($('#btnDel'),'מחק הוצאה',async()=>{try{if(D.hasImg)await A.delRec(imgId(id))}catch(e){}A.removeOpen()});
}

/* ---------- inside the client card ---------- */
A.clientDocsHtml=cid=>{
const m=A.clientMoney(cid);if(!m.list.length)return '';
return `<div class="sec cdocs"><h3>מסמכים וקבלות <span class="count">${m.list.length}</span></h3>
<div class="totals"><div class="tot"><small>שולם לך סה״כ</small><b>${A.money(m.inc)}</b></div>${m.open?`<div class="tot warn"><small>פתוח</small><b>${A.money(m.open)}</b></div>`:''}</div>
<div class="debts">${m.list.slice(0,30).map(r=>{const d=r.d;const pill=isOpen(d)?`<span class="pill open">פתוח ${A.money(openAmt(d))}</span>`:INCOME.has(d.type)?`<span class="pill paid">${M(A.num(d.total))}</span>`:`<span class="pill">${A.money(d.total)}</span>`;
return `<button type="button" class="row-item" data-mdopen="${r.id}"><span class="n">${esc(docTitle(d))}${d.title?' · '+esc(d.title):''}</span>${pill}<span class="s">${esc(A.fmtDate(d.date))}${d.cancelledBy||d.cancels?' · בוטל':''}</span></button>`}).join('')}</div>${m.list.length>30?`<div class="hint">ועוד ${m.list.length-30} בלשונית כספים.</div>`:''}</div>`;
};
A.bindClientDocs=el=>{el.querySelectorAll('[data-mdopen]').forEach(b=>b.onclick=()=>{const id=b.dataset.mdopen;if(id.startsWith('bk_')&&A.openBook)return A.openBook(id);if(A.ed.dirty)A.flush();A.setTab('money');A.open(id)})};
})();
