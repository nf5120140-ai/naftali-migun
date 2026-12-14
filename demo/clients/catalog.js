(function(){
const A=window.App,{$,esc,ICON}=A;
const tr=v=>String(v??'').trim(),n=A.norm;
const pct=v=>isFinite(v)?(Math.round(v*10)/10).toLocaleString('he-IL')+'%':'—';
const margin=(cost,price)=>{const c=A.num(cost),p=A.num(price);return c>0&&tr(price)!==''?(p-c)/c*100:NaN};

/* jump from anywhere to a device inside a client card */
A.gotoDevice=(cid,i)=>{
A.setTab('clients');
A.open(cid,()=>setTimeout(()=>{const el=document.getElementById('dev_'+i);if(el){el.scrollIntoView({behavior:'smooth',block:'start'});el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),1600)}},60));
};
const clientOptions=()=>A.all('client').map(r=>({id:r.id,name:A.clientName(r.d),addr:tr(r.d.address)})).sort((a,b)=>a.name.localeCompare(b.name,'he'));

/* ---------- installations ---------- */
A.views.installs={
newLabel:'התקנה חדשה',searchHint:'חיפוש: מוצר, לקוח, ברקוד, IP',placeholder:'בחר התקנה מהרשימה, או לחץ "התקנה חדשה".',
count:()=>A.installations().length,
list(q){
const all=A.installations();
if(!all.length)return{count:'',html:'<div class="empty">עדיין אין התקנות.<br>לחץ "התקנה חדשה" ובחר לקוח.</div>'};
const hay=r=>[A.devTitle(r.x),r.x.product,r.x.type,r.x.model,r.x.code,r.x.barcode,r.x.ip,r.x.ext,r.x.address,r.x.location,A.clientName(r.c),r.c.code,r.c.address].join(' ').toLowerCase();
const shown=all.filter(r=>!q||hay(r).includes(q)).sort((a,b)=>(b.x.date||'').localeCompare(a.x.date||'')||A.clientName(a.c).localeCompare(A.clientName(b.c),'he'));
return{count:`${shown.length} מתוך ${all.length} התקנות`,html:shown.length?shown.map(r=>{
const addr=tr(r.x.address)||tr(r.c.address);const ip=tr(r.x.ip)||tr(r.x.ext);
return `<button type="button" class="row-item" data-inst="${r.cid}:${r.i}"><span class="n">${esc(A.devTitle(r.x))}</span>${r.x.date?`<span class="pill">${esc(A.fmtDate(r.x.date))}</span>`:''}<span class="s">${esc([A.clientName(r.c),addr,ip].filter(Boolean).join(' · '))}</span></button>`}).join(''):'<div class="empty">לא נמצאה התקנה שמתאימה לחיפוש.</div>'};
},
bindList(el){el.querySelectorAll('[data-inst]').forEach(b=>b.onclick=()=>{const[c,i]=b.dataset.inst.split(':');A.gotoDevice(c,+i)})},
create(){
const cs=clientOptions(),f=$('#file');A.setOpen(true);
if(!cs.length){f.innerHTML=`<div class="sec"><h3>התקנה חדשה</h3><p class="hint">קודם צריך לפתוח לקוח. ההתקנה נשמרת בכרטיס שלו.</p><div><button class="btn primary" type="button" id="goC">${ICON.plus} לקוח חדש</button> <button class="btn" type="button" id="bk">חזרה</button></div></div>`;$('#goC').onclick=()=>{A.setTab('clients');A.views.clients.create()};$('#bk').onclick=()=>{A.setOpen(false);A.renderDetail()};return}
f.innerHTML=`<div class="sec"><h3>התקנה חדשה</h3><label class="f">אצל איזה לקוח?<select id="pickC">${cs.map(c=>`<option value="${c.id}">${esc(c.name)}${c.addr?' — '+esc(c.addr):''}</option>`).join('')}</select></label>
<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" type="button" id="goI">${ICON.plus} הוסף התקנה לכרטיס הלקוח</button><button class="btn" type="button" id="bk">ביטול</button></div></div>`;
$('#bk').onclick=()=>{A.setOpen(false);A.renderDetail()};
$('#goI').onclick=()=>{const cid=$('#pickC').value;A.setTab('clients');A.open(cid,()=>{const D=A.ed.draft;A.normalizeClient(D);D.equipment.push(A.newDevice(D));A.renderDetail();A.markDirty();const i=D.equipment.length-1;setTimeout(()=>{const el=document.getElementById('dev_'+i);if(el){el.scrollIntoView({block:'start'});el.classList.add('flash')}const x=document.getElementById(`eq_${i}_product`);if(x)x.focus({preventScroll:true})},60)})};
},
onScanSearch(c){const m=A.installations().filter(r=>n(r.x.barcode)===n(c));if(m.length===1)A.gotoDevice(m[0].cid,m[0].i)},
detail:()=>'',bind(){}
};

/* ---------- import from receipts file (CSV / JSON) ---------- */
const COLS={supplier:['ספק','שם ספק','supplier'],date:['תאריך','תאריך קנייה','date'],receipt:['מספר קבלה','קבלה','חשבונית','receipt'],name:['שם מוצר','מוצר','name','product'],code:['קוד מוצר','קוד','מק"ט','מקט','code'],barcode:['ברקוד','barcode'],qty:['כמות','qty'],cost:['מחיר קנייה','מחיר ליחידה','מחיר','cost'],list:['מחיר מקורי','מחיר מחירון','list'],price:['מחיר מכירה','price']};
function parseCSV(t){
t=String(t).replace(/^﻿/,'');const first=t.split(/\r?\n/)[0]||'';
const dl=[['\t',(first.match(/\t/g)||[]).length],[';',(first.match(/;/g)||[]).length],[',',(first.match(/,/g)||[]).length]].sort((a,b)=>b[1]-a[1])[0][0];
const rows=[];let row=[],f='',q=false;
for(let i=0;i<t.length;i++){const c=t[i];
if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c;continue}
if(c==='"'){q=true;continue}
if(c===dl){row.push(f);f='';continue}
if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(f);f='';if(row.some(x=>x.trim()))rows.push(row);row=[];continue}
f+=c}
row.push(f);if(row.some(x=>x.trim()))rows.push(row);
return rows;
}
const normDate=v=>{v=tr(v);let m=v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;m=v.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/);if(m){const y=m[3].length===2?'20'+m[3]:m[3];return `${y}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`}return ''};
const numStr=v=>{const x=tr(v).replace(/[₪,\s]/g,'');return x&&isFinite(+x)?String(+x):''};
function toItems(text){
let items=[];const t=tr(text);
if(t.startsWith('[')||t.startsWith('{')){const j=JSON.parse(t);items=(Array.isArray(j)?j:(j.items||[])).map(o=>{const r={};for(const k in COLS){const key=Object.keys(o).find(x=>COLS[k].includes(tr(x))||x===k);r[k]=key!=null?o[key]:''}return r})}
else{const rows=parseCSV(t);if(rows.length<2)return [];const head=rows[0].map(h=>tr(h).replace(/^"|"$/g,''));
const idx={};for(const k in COLS)idx[k]=head.findIndex(h=>COLS[k].includes(h));
items=rows.slice(1).map(r=>{const o={};for(const k in COLS)o[k]=idx[k]>=0?r[idx[k]]:'';return o})}
return items.map(o=>({supplier:tr(o.supplier),date:normDate(o.date),receipt:tr(o.receipt),name:tr(o.name),code:tr(o.code),barcode:tr(o.barcode).replace(/\s/g,''),qty:numStr(o.qty),cost:numStr(o.cost),list:numStr(o.list),price:numStr(o.price)})).filter(o=>o.name||o.code||o.barcode);
}
function openImport(items){
const plan=items.map(it=>({it,p:A.findProduct({barcode:it.barcode,code:it.code,name:it.name})}));
const ov=document.createElement('div');ov.className='ov';
ov.innerHTML=`<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="imT"><div class="sheet-h"><h3 id="imT">ייבוא מקבלות</h3><button type="button" class="icon-btn" id="imX" aria-label="סגור">${ICON.x}</button></div>
<p class="hint">${plan.length} שורות. מוצר שכבר קיים יתעדכן במחיר הקנייה, בספק ובקבלה. מוצר חדש ייווצר. בכל שורה נרשם גם מחיר הספק.</p>
<div class="tbl-wrap"><table class="tbl"><thead><tr><th>מוצר</th><th>קוד / ברקוד</th><th>ספק</th><th>מחיר</th><th></th></tr></thead><tbody>${plan.map(({it,p})=>`<tr><td>${esc(it.name||(p&&p.d.name)||'—')}${it.qty?` <span class="hint">×${esc(it.qty)}</span>`:''}</td><td class="mono">${esc([it.code,it.barcode].filter(Boolean).join(' · ')||'—')}</td><td>${esc(it.supplier||'—')}</td><td class="mono">${it.cost?A.money(it.cost):'—'}</td><td>${p?'<span class="pill">עדכון</span>':'<span class="pill paid">חדש</span>'}</td></tr>`).join('')}</tbody></table></div>
<div class="sheet-a"><button type="button" class="btn primary" id="imGo">${ICON.plus} ייבא ${plan.length} שורות</button><button type="button" class="btn" id="imNo">ביטול</button></div></div>`;
document.body.appendChild(ov);
const close=()=>ov.remove();ov.querySelector('#imX').onclick=close;ov.querySelector('#imNo').onclick=close;
ov.querySelector('#imGo').onclick=async e=>{
const b=e.currentTarget;b.disabled=true;b.textContent='מייבא…';let nNew=0,nUpd=0,fail=0;
for(const {it} of plan){try{
let p=A.findProduct({barcode:it.barcode,code:it.code,name:it.name});let pid,pd;
if(p){pid=p.id;pd=structuredClone(p.d);nUpd++}else{pid=A.newId('p_');pd=newProduct('');pd.name=it.name;nNew++}
if(it.name&&!tr(pd.name))pd.name=it.name;
if(it.code&&!tr(pd.code))pd.code=it.code;
if(it.barcode&&!tr(pd.barcode))pd.barcode=it.barcode;
if(it.cost)pd.cost=it.cost;if(it.price)pd.price=it.price;
if(it.supplier)pd.supplier=it.supplier;if(it.date)pd.purchaseDate=it.date;if(it.receipt)pd.receipt=it.receipt;
await A.saveRec(pid,pd);
if(it.supplier||it.cost){
const s=A.all('supplier').find(r=>n(r.d.supplier)===n(it.supplier)&&(r.d.productId===pid||n(r.d.product)===n(pd.name)));
const sd=s?structuredClone(s.d):{supplier:it.supplier,product:pd.name,productId:pid,code:pd.code,cost:'',list:'',notes:'',createdAt:Date.now()};
sd.productId=pid;sd.product=pd.name;if(pd.code)sd.code=pd.code;if(it.cost)sd.cost=it.cost;if(it.list)sd.list=it.list;
if(it.receipt||it.date){const note=['קבלה '+(it.receipt||''),it.date?A.fmtDate(it.date):''].filter(x=>tr(x)&&x!=='קבלה ').join(' · ');if(note&&!String(sd.notes||'').includes(note))sd.notes=[tr(sd.notes),note].filter(Boolean).join('\n')}
await A.saveRec(s?s.id:A.newId('s_'),sd);
}
}catch(x){fail++}}
close();A.renderList();if(A.ed.id&&!A.ed.dirty){const r=A.recs.get(A.ed.id);if(r){A.ed.draft=structuredClone(r.data);A.renderDetail()}}
A.toast(`נוספו ${nNew} מוצרים, עודכנו ${nUpd}`+(fail?` · ${fail} נכשלו`:''));
};
}
function pickImportFile(){
const i=document.createElement('input');i.type='file';i.accept='.csv,.txt,.json,text/csv,application/json';
i.onchange=async()=>{const f=i.files[0];if(!f)return;let items;try{items=toItems(await f.text())}catch(e){A.toast('הקובץ לא נקרא. צריך קובץ CSV או JSON בפורמט של הייבוא.');return}
if(!items.length){A.toast('לא נמצאו שורות מוצרים בקובץ.');return}openImport(items)};
i.click();
}
A.importItems=openImport;A.parseImport=toItems;

/* ---------- products ---------- */
const offersFor=(id,d)=>A.all('supplier').filter(s=>s.d.productId===id||(tr(d.name)&&n(s.d.product)===n(d.name))||(tr(d.code)&&n(s.d.code)===n(d.code)));
const installsFor=(id,d)=>A.installations().filter(r=>r.x.productId===id||(tr(d.barcode)&&n(r.x.barcode)===n(d.barcode))||(tr(d.code)&&n(r.x.code)===n(d.code))||(tr(d.name)&&n(r.x.product)===n(d.name)));
function profitHtml(D){const m=margin(D.cost,D.price),pr=A.num(D.price)-A.num(D.cost);return tr(D.price)&&tr(D.cost)?`רווח ליחידה: <b class="${pr<0?'neg':''}">${A.money(pr)}</b>`:'מלא מחיר קנייה ומחיר מכירה כדי לראות רווח.'}
function suggHtml(D){const s=A.suggest(D),c=A.catOf(D);if(!s)return 'מלא מחיר קנייה, ויופיע כאן מחיר מומלץ לפי הקטגוריה.';
return `<span>מחיר מומלץ (${esc(c.name)}, ${c.pct}%): <b>${A.money(s)}</b>${A.num(D.price)===s?' · זה המחיר הנוכחי':''}</span>${A.num(D.price)!==s?'<button type="button" class="btn ghost" id="useSugg">קבע את המחיר הזה</button>':''}`}
function bindSugg(D){const b=$('#useSugg');if(b)b.onclick=()=>{D.price=String(A.suggest(D));const p=$('#f_price');if(p)p.value=D.price;A.views.products.afterEdit('price',D);A.markDirty()}}
function newProduct(barcode){return{name:'',code:'',barcode:barcode||'',purchaseDate:A.today(),supplier:'',receipt:'',cost:'',price:'',notes:'',createdAt:Date.now()}}
A.views.products={
newLabel:'מוצר חדש',searchHint:'חיפוש: שם, קוד, ברקוד, ספק',placeholder:'בחר מוצר מהרשימה, או סרוק ברקוד כדי למצוא אותו.',
count:()=>A.all('product').length,
list(q){
const all=A.all('product');const imp=`<div class="imp-row" style="padding:6px 8px;border-bottom:1px solid var(--line);display:flex;flex-wrap:wrap;gap:4px"><button type="button" class="btn ghost" id="btnImport">${ICON.plus} ייבוא מקבלות (קובץ)</button><button type="button" class="btn ghost" id="btnPricing">תמחור לפי קטגוריות</button><button type="button" class="btn ghost" id="btnImgs">תמונות אוטומטיות</button></div>`;
if(!all.length)return{count:'',html:imp+'<div class="empty">עדיין אין מוצרים.<br>לחץ "מוצר חדש", סרוק ברקוד, או ייבא קובץ קבלות.</div>'};
const shown=all.filter(r=>!q||[r.d.name,r.d.code,r.d.barcode,r.d.supplier,r.d.receipt].join(' ').toLowerCase().includes(q)).sort((a,b)=>(a.d.name||'').localeCompare(b.d.name||'','he'));
return{count:`${shown.length} מתוך ${all.length} מוצרים`,html:imp+(shown.length?shown.map(({id,d})=>{const m=margin(d.cost,d.price);
return `<button type="button" class="row-item${id===A.ed.id?' active':''}" data-open="${id}"><span class="n">${d.img?`<img class="ql-img" src="${d.img}" alt="">`:''}${esc(d.name||'מוצר ללא שם')}</span>${tr(d.price)?`<span class="pill ${isFinite(m)&&m<0?'open':'paid'}">${A.money(d.price)}${isFinite(m)?' · '+pct(m):''}</span>`:(A.suggest(d)?`<span class="pill sug" title="מחיר מומלץ, עדיין לא נקבע">~${A.money(A.suggest(d))}</span>`:'')}<span class="s">${esc([d.code?'קוד '+d.code:'',A.catOf(d).name,d.supplier].filter(Boolean).join(' · ')||'—')}</span></button>`}).join(''):'<div class="empty">לא נמצא מוצר שמתאים לחיפוש.</div>')};
},
bindList(el){const b=el.querySelector('#btnImport');if(b)b.onclick=pickImportFile;const p=el.querySelector('#btnPricing');if(p)p.onclick=A.openPricing;const g=el.querySelector('#btnImgs');if(g)g.onclick=A.bulkImages},
create(){A.create('p_',newProduct())},
onScanSearch(c){
const p=A.findProduct({barcode:c});if(p){A.open(p.id);return}
const f=$('#file');A.setOpen(true);
f.innerHTML=`<div class="sec"><h3>ברקוד לא מוכר</h3><p>אין מוצר עם הברקוד <b class="mono">${esc(c)}</b>.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" type="button" id="mk">${ICON.plus} צור מוצר חדש עם הברקוד</button><button class="btn" type="button" id="bk">ביטול</button></div></div>`;
$('#mk').onclick=()=>{A.create('p_',newProduct(c)).then(id=>{if(id)setTimeout(()=>{const x=$('#f_name');if(x)x.focus()},50)})};
$('#bk').onclick=()=>{A.setOpen(false);A.renderDetail()};
},
detail(D){
const F=A.fld,id=A.ed.id,m=margin(D.cost,D.price);
const offers=offersFor(id,D).sort((a,b)=>A.num(a.d.cost)-A.num(b.d.cost));
const cheapest=offers.find(o=>tr(o.d.cost));
const inst=installsFor(id,D);
return A.head(D.name||'מוצר חדש')+`
<div class="sec"><h3>פרטי המוצר</h3><div class="grid">
${F(D,'name','שם מוצר')}${F(D,'code','קוד מוצר',{mono:1})}${F(D,'barcode','ברקוד',{mono:1,scan:1})}
</div></div>
${A.productImgHtml(D)}
<div class="sec"><h3>קנייה מספק</h3><div class="grid">
${F(D,'purchaseDate','תאריך קנייה',{type:'date'})}${F(D,'supplier','ספק',{list:'dl_sup'})}${F(D,'receipt','מספר קבלה / חשבונית',{mono:1})}
</div>${A.datalist('dl_sup',A.all('supplier').map(s=>s.d.supplier))}</div>
<div class="sec"><h3>מחירים ורווח</h3><div class="grid">
${F(D,'cost','מחיר קנייה ₪',{type:'number',mono:1,im:'decimal',attrs:' step="any"'})}${F(D,'price','מחיר מכירה ₪',{type:'number',mono:1,im:'decimal',attrs:' step="any"'})}
<label class="f">אחוז רווח<input id="f_margin" data-m="1" type="number" step="any" inputmode="decimal" class="mono" value="${isFinite(m)?Math.round(m*10)/10:''}" placeholder="מחושב אוטומטית"></label>
<label class="f">קטגוריה<select id="f_category" data-f="category">${A.cfg().cats.map(c=>`<option value="${c.id}"${A.catOf(D).id===c.id?' selected':''}>${esc(c.name)} · ${c.pct}%</option>`).join('')}</select></label>
</div><div class="hint sugg" id="sugg">${suggHtml(D)}</div><div class="hint" id="profit">${profitHtml(D)}</div><div class="hint">אחוז הרווח מחושב על מחיר הקנייה. אפשר גם להקליד אחוז, ומחיר המכירה יתעדכן.</div></div>
<div class="sec"><h3>מחירי ספקים למוצר <span class="count">${offers.length||''}</span></h3>
${offers.length?`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>ספק</th><th>מחיר קנייה</th><th>מחיר מקורי</th><th></th></tr></thead><tbody>${offers.map(o=>`<tr><td><button type="button" class="link" data-goto-s="${o.id}">${esc(o.d.supplier||'ללא שם')}</button>${o===cheapest&&offers.length>1?' <span class="pill paid">הכי זול</span>':''}</td><td class="mono">${tr(o.d.cost)?A.money(o.d.cost):'—'}</td><td class="mono">${tr(o.d.list)?A.money(o.d.list):'—'}</td><td><button type="button" class="btn ghost" data-usecost="${o.id}">השתמש במחיר</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="hint">אין עדיין מחירים מספקים למוצר הזה.</div>'}
<button type="button" class="btn ghost add" id="addOffer">${ICON.plus} הוסף מחיר ספק</button></div>
<div class="sec"><h3>הותקן אצל <span class="count">${inst.length||''}</span></h3>
${inst.length?`<div class="rows">${inst.map(r=>`<button type="button" class="row-item" data-goto-i="${r.cid}:${r.i}"><span class="n">${esc(A.clientName(r.c))}</span>${r.x.date?`<span class="pill">${esc(A.fmtDate(r.x.date))}</span>`:''}<span class="s">${esc([r.x.location,tr(r.x.address)||r.c.address].filter(Boolean).join(' · ')||'—')}</span></button>`).join('')}</div>`:'<div class="hint">המוצר עוד לא נרשם בהתקנה אצל לקוח.</div>'}</div>
<div class="sec"><h3>הערות</h3><label class="f">הערות<textarea id="f_notes" data-f="notes" rows="3">${esc(D.notes)}</textarea></label></div>
<div class="sec"><h3>אזור מסוכן</h3><div><button type="button" class="btn danger" id="btnDel">מחק מוצר</button></div></div>`;
},
bind(el,D){
A.bindCommon(el);
el.querySelectorAll('[data-usecost]').forEach(b=>b.onclick=()=>{const o=A.recs.get(b.dataset.usecost);if(!o)return;D.cost=o.data.cost;D.supplier=o.data.supplier||D.supplier;A.markDirty();A.renderDetail();A.toast('מחיר הקנייה עודכן')});
el.querySelectorAll('[data-goto-s]').forEach(b=>b.onclick=()=>{A.setTab('suppliers');A.open(b.dataset.gotoS)});
el.querySelectorAll('[data-goto-i]').forEach(b=>b.onclick=()=>{const[c,i]=b.dataset.gotoI.split(':');A.gotoDevice(c,+i)});
$('#addOffer').onclick=()=>{const pid=A.ed.id;if(A.ed.dirty)A.flush();A.setTab('suppliers');A.create('s_',{supplier:D.supplier||'',product:D.name||'',productId:pid,code:D.code||'',cost:D.cost||'',list:'',notes:'',createdAt:Date.now()}).then(id=>{if(id)setTimeout(()=>{const x=$('#f_supplier');if(x)x.focus()},50)})};
A.bindDelete($('#btnDel'),'מחק מוצר',A.removeOpen);
bindSugg(D);A.bindProductImg(D);
},
onEdit(e,D){
const t=e.target;if(!t.dataset.m)return false;
const m=parseFloat(t.value);const c=A.num(D.cost);
if(isFinite(m)&&c>0){D.price=String(Math.round(c*(1+m/100)*100)/100);const p=$('#f_price');if(p)p.value=D.price}
const pr=$('#profit');if(pr)pr.innerHTML=profitHtml(D);
return true;
},
afterEdit(f,D){
if(f==='name'){const h=$('#title');if(h)h.textContent=D.name||'מוצר חדש'}
if(f==='cost'||f==='price'){const m=margin(D.cost,D.price),x=$('#f_margin');if(x&&document.activeElement!==x)x.value=isFinite(m)?Math.round(m*10)/10:'';const pr=$('#profit');if(pr)pr.innerHTML=profitHtml(D)}
if(f==='cost'||f==='price'||f==='category'||f==='name'){const s=$('#sugg');if(s){s.innerHTML=suggHtml(D);bindSugg(D)}}
}
};

/* ---------- suppliers (price list) ---------- */
function linkedProduct(D){return A.findProduct({id:D.productId,code:D.code,name:D.product})}
function supInfo(D){
const l=A.num(D.list),c=A.num(D.cost),bits=[];
if(l>0&&tr(D.cost))bits.push(`הנחה מהמחיר המקורי: <b>${pct((l-c)/l*100)}</b>`);
const p=linkedProduct(D);if(p&&tr(p.d.price)&&tr(D.cost)){const m=margin(D.cost,p.d.price);bits.push(`מחיר מכירה במוצרים: <b>${A.money(p.d.price)}</b> · רווח בקנייה מהספק הזה: <b class="${m<0?'neg':''}">${pct(m)}</b>`)}
return bits.join('<br>')||'מלא מחיר קנייה ומחיר מקורי כדי לראות את ההנחה.';
}
A.views.suppliers={
newLabel:'מחיר ספק חדש',searchHint:'חיפוש: ספק, מוצר, קוד',placeholder:'בחר שורה מהרשימה, או הוסף מחיר ספק חדש.',
count:()=>A.all('supplier').length,
list(q){
const all=A.all('supplier');
if(!all.length)return{count:'',html:'<div class="empty">עדיין אין מחירי ספקים.<br>לחץ "מחיר ספק חדש" כדי לרשום מוצר ומחיר מספק.</div>'};
const shown=all.filter(r=>!q||[r.d.supplier,r.d.product,r.d.code,r.d.notes].join(' ').toLowerCase().includes(q)).sort((a,b)=>(a.d.supplier||'').localeCompare(b.d.supplier||'','he')||(a.d.product||'').localeCompare(b.d.product||'','he'));
let last=null,html='';
for(const {id,d} of shown){const s=tr(d.supplier)||'ללא שם ספק';if(s!==last){html+=`<div class="grp">${esc(s)}</div>`;last=s}
const l=A.num(d.list),c=A.num(d.cost);
html+=`<button type="button" class="row-item${id===A.ed.id?' active':''}" data-open="${id}"><span class="n">${esc(d.product||'מוצר ללא שם')}</span>${tr(d.cost)?`<span class="pill">${A.money(d.cost)}</span>`:''}<span class="s">${esc([d.code?'קוד '+d.code:'',l>0&&tr(d.cost)?'הנחה '+pct((l-c)/l*100):''].filter(Boolean).join(' · ')||'—')}</span></button>`}
return{count:`${shown.length} מתוך ${all.length} שורות`,html:html||'<div class="empty">לא נמצא ספק או מוצר שמתאים לחיפוש.</div>'};
},
create(){A.create('s_',{supplier:'',product:'',productId:'',code:'',cost:'',list:'',notes:'',createdAt:Date.now()}).then(id=>{if(id)setTimeout(()=>{const x=$('#f_supplier');if(x)x.focus()},50)})},
detail(D){
const F=A.fld,p=linkedProduct(D);
return A.head(tr(D.supplier)||'מחיר ספק',p?`<button type="button" class="btn" id="goP">פתח את המוצר</button>`:'')+`
<div class="sec"><h3>ספק ומוצר</h3><div class="grid">
${F(D,'supplier','שם ספק',{list:'dl_sup'})}${F(D,'product','מוצר',{list:'dl_prod'})}${F(D,'code','קוד מוצר',{mono:1})}
</div>${A.datalist('dl_sup',A.all('supplier').map(s=>s.d.supplier))}${A.datalist('dl_prod',A.all('product').map(p=>p.d.name))}
<div class="hint" id="linkHint">${p?'מקושר למוצר "'+esc(p.d.name)+'" ברשימת המוצרים.':'כשהשם או הקוד תואמים מוצר ברשימת המוצרים, השורה תקושר אליו.'}</div></div>
<div class="sec"><h3>מחירים</h3><div class="grid">
${F(D,'cost','מחיר קנייה ₪',{type:'number',mono:1,im:'decimal',attrs:' step="any"'})}${F(D,'list','מחיר מקורי ₪',{type:'number',mono:1,im:'decimal',attrs:' step="any"'})}
</div><div class="hint" id="supInfo">${supInfo(D)}</div></div>
<div class="sec"><h3>הערות</h3><label class="f">הערות (תנאי תשלום, איש קשר, זמן אספקה)<textarea id="f_notes" data-f="notes" rows="3">${esc(D.notes)}</textarea></label></div>
<div class="sec"><h3>אזור מסוכן</h3><div><button type="button" class="btn danger" id="btnDel">מחק שורה</button></div></div>`;
},
bind(el,D){
A.bindCommon(el);
const g=$('#goP');if(g)g.onclick=()=>{const p=linkedProduct(D);if(p){A.setTab('products');A.open(p.id)}};
A.bindDelete($('#btnDel'),'מחק שורה',A.removeOpen);
},
afterEdit(f,D,t){
if(f==='supplier'){const h=$('#title');if(h)h.textContent=tr(D.supplier)||'מחיר ספק'}
if(f==='product'||f==='code'){const p=A.findProduct({code:f==='code'?D.code:'',name:f==='product'?D.product:''});D.productId=p?p.id:'';if(p&&f==='product'&&!tr(D.code)&&p.d.code){D.code=p.d.code;const c=$('#f_code');if(c)c.value=D.code}const h=$('#linkHint');if(h)h.innerHTML=p?'מקושר למוצר "'+esc(p.d.name)+'" ברשימת המוצרים.':'כשהשם או הקוד תואמים מוצר ברשימת המוצרים, השורה תקושר אליו.'}
const i=$('#supInfo');if(i)i.innerHTML=supInfo(D);
}
};

A.boot();

})();
