/* דרישת תשלום: a non-tax document issued by the app itself (own running number), kept in the vault as an open deal */
(function(){
const A=window.App,{esc,ICON}=A;
const tr=v=>String(v??'').trim();
const waPhone=p=>{let d=String(p||'').replace(/\D/g,'');if(!d)return '';if(d.startsWith('00'))d=d.slice(2);if(d.startsWith('0'))d='972'+d.slice(1);return d};
const r2=v=>Math.round((+v||0)*100)/100;
const item=(o={})=>({desc:'',qty:'1',price:'',...o});
const M2=v=>'₪'+(+v||0).toLocaleString('he-IL',{minimumFractionDigits:2,maximumFractionDigits:2});
const PFX='md_deal_own';
const own=()=>A.all('mdoc').filter(x=>x.id.startsWith(PFX)&&x.d.ownDemand).sort((x,y)=>(+y.d.num||0)-(+x.d.num||0));
const nextNum=()=>{let m=0;for(const k of A.recs.keys())if(k.startsWith(PFX)){const n=parseInt(k.slice(PFX.length),10);if(n>m)m=n}return m+1};
const CFG='cfg_demand';
const cfgd=()=>{const r=A.recs.get(CFG);return r?r.data:{}};
const b64u=u=>{const a=new Uint8Array(u);let x='';for(let i=0;i<a.length;i+=0x8000)x+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(x).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb64u=t=>{t=t.replace(/-/g,'+').replace(/_/g,'/');const b=atob(t+'==='.slice((t.length+3)%4));const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
const rndId=n=>{const al='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';let x='';while(x.length<n){for(const v of crypto.getRandomValues(new Uint8Array(n)))if(v<224&&x.length<n)x+=al[v%56]}return x};
const SHARE_T='migun_shared_quotes';
function biz(){const B=(A.booksCfg&&A.booksCfg())||{},C=(A.cfg&&A.cfg().biz)||{};
return{name:B.name||C.name||'',trade:B.trade||'',osek:B.osek||C.osek||'',addr:[[B.street,B.house].filter(Boolean).join(' '),[B.city,B.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ')||C.address||'',phone:B.phone||C.phone||'',email:B.email||C.email||''}}
function demandHtml(d){
const B=biz();
return `<div class="qdoc" dir="rtl">
<div class="qd-h"><div class="qd-biz">${cfgd().logo?`<img src="${esc(cfgd().logo)}" alt="" style="display:block;max-width:170px;max-height:80px;object-fit:contain;margin:0 0 6px">`:''}<div class="qd-name">${esc(B.trade||B.name)}</div>${B.trade&&B.name&&B.trade!==B.name?`<div class="qd-subt">${esc(B.name)}</div>`:''}${B.osek?`<div>עוסק פטור מס' ${esc(B.osek)}</div>`:''}${B.addr?`<div>${esc(B.addr)}</div>`:''}<div dir="ltr" class="qd-ltr">${esc([B.phone,B.email].filter(Boolean).join(' · '))}</div></div>
<div class="qd-ttl"><div class="qd-k">דרישת תשלום</div><div class="qd-num">${esc(d.num)}</div><div>${esc(A.fmtDate(d.date))}</div></div></div>
<div class="qd-rule"></div>
<div class="qd-to"><div><b>לכבוד:</b> ${esc(d.client)}${d.taxId?` <span class="rd-id">· ת.ז. / ח.פ. ${esc(d.taxId)}</span>`:''}</div>${d.address?`<div>${esc(d.address)}</div>`:''}${d.phone?`<div dir="ltr" class="qd-ltr">${esc(d.phone)}</div>`:''}</div>
${tr(d.title)?`<h2 class="qd-title">${esc(d.title)}</h2>`:''}
<table class="qd-t"><thead><tr><th>תיאור</th><th>כמות</th><th class="m">מחיר</th><th class="m">סה"כ</th></tr></thead><tbody>
${(d.items||[]).map(i=>`<tr><td>${esc(i.name)}</td><td>${esc(i.qty)}</td><td class="m">${M2(i.price)}</td><td class="m">${M2(i.total)}</td></tr>`).join('')}
</tbody></table>
<div class="qd-sum"><div class="qd-grand"><span>סה"כ לתשלום</span><span>${M2(d.total)}</span></div></div>
${d.due?`<div class="qd-notes"><b>לתשלום עד:</b> ${esc(A.fmtDate(d.due))}</div>`:''}
${tr(d.notes2)?`<div class="qd-notes">${esc(d.notes2).replace(/\n/g,'<br>')}</div>`:''}
<div class="qd-foot">מסמך זה אינו חשבונית ואינו קבלה. קבלה תופק על התשלום. עוסק פטור, לא נגבה מע"מ.</div>
</div>`}
function printDemand(d){
let a=document.getElementById('printArea');if(!a){a=document.createElement('div');a.id='printArea';document.body.appendChild(a)}
a.innerHTML=demandHtml(d);const old=document.title;document.title='דרישת תשלום '+d.num;document.body.classList.add('printing');
const fin=()=>{document.body.classList.remove('printing');a.innerHTML='';document.title=old;window.removeEventListener('afterprint',fin)};
window.addEventListener('afterprint',fin);setTimeout(()=>window.print(),50);
}
function waText(d,url){const B=biz();
const L=[`שלום ${d.client||''},`,`דרישת תשלום מס' ${d.num} על סך ${A.money(d.total)}${d.title?' עבור '+d.title:''}.`];
if(d.due)L.push('לתשלום עד '+A.fmtDate(d.due)+'.');
if(url)L.push('לצפייה בדרישה: '+url);else if(tr(d.notes2))L.push('',d.notes2);
L.push('תודה,',`${B.trade||B.name||''}${B.phone?' · '+B.phone:''}`);
return L.join('\n')}
/* the document as an online page (same encrypted link page as quotes); the key stays in the link */
async function ensureShare(id,d){
const B=biz(),old=d.share;
const raw=old?unb64u(old.k):crypto.getRandomValues(new Uint8Array(32)),sid=old?old.id:rndId(22);
const k=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt']);
const snap={v:1,kind:'demand',html:demandHtml(d),num:String(d.num),to:d.client||'',title:d.title||'',total:+d.total,biz:{name:B.trade||B.name,phone:B.phone,email:B.email}};
const iv=crypto.getRandomValues(new Uint8Array(12));
const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(JSON.stringify(snap)));
const r=await A.db().from(SHARE_T).upsert({id:sid,iv:b64u(iv),ct:b64u(ct),updated_at:new Date().toISOString()},{onConflict:'id'});
if(r.error)throw r.error;
if(!old){const nd=structuredClone(d);nd.share={id:sid,k:b64u(raw)};try{await A.saveRec(id,nd)}catch(e){}}
return `${location.origin}/q#${sid}.${b64u(raw)}`;
}
function actions(S,id,d){
const pr=S.q('#d2Pr'),wa=S.q('#d2Wa'),cp=S.q('#d2Cp'),st=S.q('#d2St');
let url='';
pr.onclick=()=>printDemand(d);
const dl=S.q('#d2Dl');if(dl)dl.onclick=()=>A.downloadPdf(dl,demandHtml(d),'דרישת-תשלום-'+d.num);
wa.disabled=cp.disabled=true;st.textContent='מכין קישור…';
ensureShare(id,d).then(u=>{url=u;st.textContent='';wa.disabled=cp.disabled=false}).catch(()=>{st.textContent='לא ניתן היה ליצור קישור (בדוק חיבור). אפשר לשלוח כטקסט.';wa.disabled=cp.disabled=false});
wa.onclick=()=>A.openUrl('https://wa.me/'+waPhone(d.phone)+'?text='+encodeURIComponent(waText(d,url)));
cp.onclick=()=>A.copy(waText(d,url));
}
const BTNS=`<div class="sheet-a" style="flex-wrap:wrap"><button type="button" class="btn primary" id="d2Pr">הדפסה / PDF</button><button type="button" class="btn wa" id="d2Wa">${ICON.send} שליחה בוואטסאפ</button><button type="button" class="btn" id="d2Dl">הורד PDF</button><button type="button" class="btn" id="d2Cp">${ICON.copy} העתק הודעה</button></div><div class="hint" id="d2St"></div>`;
function done(id,d){
const S=A.sheet('dm2',`דרישת תשלום ${esc(d.num)} נשמרה`,`<p>הדרישה נשמרה בתיק${d.clientId?' ובכרטיס הלקוח':''} ותישאר ברשימת החובות עד שתופק עליה קבלה. בוואטסאפ נשלח קישור שפותח אותה ללקוח.</p><div class="rv-doc" style="max-height:40vh;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff;margin:8px 0">${demandHtml(d)}</div>${BTNS}`,true);
actions(S,id,d);
}
function list(){
const L=own();
const S=A.sheet('dm3','דרישות תשלום שהפקתי',L.length?`<div class="list">${L.map(x=>`<button type="button" class="row-item" data-dm="${x.id}"><span class="n">${esc(x.d.client)}</span><span class="pill${x.d.status==='open'?' open':' paid'}">${A.money(x.d.total)}</span><span class="s">${esc(x.d.num)} · ${esc(A.fmtDate(x.d.date))}${x.d.title?' · '+esc(x.d.title):''}${x.d.status==='open'?'':(+x.d.total>0?' · שולם':' · ללא תשלום')}</span></button>`).join('')}</div><div id="dm3A"></div>`:'<p class="hint">עוד לא הופקו דרישות תשלום.</p>');
S.qa('[data-dm]').forEach(b=>b.onclick=()=>{const x=A.recs.get(b.dataset.dm);if(!x)return;S.q('#dm3A').innerHTML=`<div class="rv-doc" style="max-height:40vh;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff;margin:8px 0">${demandHtml(x.data)}</div>`+BTNS;actions(S,b.dataset.dm,x.data)});
}
A.listDemands=list;
async function shrinkLogo(file){
const bm=await createImageBitmap(file);const sc=Math.min(1,420/Math.max(bm.width,bm.height));
const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bm.width*sc));c.height=Math.max(1,Math.round(bm.height*sc));
c.getContext('2d').drawImage(bm,0,0,c.width,c.height);
const png=/png|webp|svg|gif/i.test(file.type);
return png?c.toDataURL('image/png'):c.toDataURL('image/jpeg',0.88);
}
function logoSheet(){
const C=cfgd();
const S=A.sheet('dml','לוגו במסמכים',`<p class="hint">הלוגו מופיע בראש דרישת התשלום (בהדפסה ובקישור שנשלח ללקוח).</p>
<div id="dlPv" style="min-height:90px;display:flex;align-items:center;justify-content:center;border:1px dashed var(--line,#ccc);border-radius:10px;margin:8px 0;padding:10px"></div>
<input type="file" id="dlF" accept="image/*" hidden>
<div class="sheet-a" style="flex-wrap:wrap"><button type="button" class="btn primary" id="dlPick">בחירת תמונה</button><button type="button" class="btn ghost" id="dlDel">הסר לוגו</button></div><div class="err" id="dlE"></div>`);
const draw=()=>{const l=cfgd().logo;S.q('#dlPv').innerHTML=l?`<img src="${esc(l)}" alt="" style="max-width:220px;max-height:100px;object-fit:contain">`:'<span class="hint">אין לוגו</span>';S.q('#dlDel').hidden=!l};
draw();
const save=async logo=>{const d={...cfgd(),logo};if(!logo)delete d.logo;try{await A.saveRec(CFG,d);draw();A.toast(logo?'הלוגו נשמר':'הלוגו הוסר')}catch(e){S.q('#dlE').textContent=A.errMsg?A.errMsg(e):'השמירה נכשלה.'}};
S.q('#dlPick').onclick=()=>S.q('#dlF').click();
S.q('#dlF').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;S.q('#dlE').textContent='';try{await save(await shrinkLogo(f))}catch(x){S.q('#dlE').textContent='לא ניתן לקרוא את התמונה.'}};
S.q('#dlDel').onclick=()=>save('');
}
A.demandLogo=logoSheet;


A.newDemand=(o={})=>{
const cl=o.clientId&&A.recs.get(o.clientId);const cd=cl?cl.data:{};
const D={client:{clientId:o.clientId||'',name:cl?A.clientName(cd):(o.name||''),taxId:tr(cd.hp||o.taxId),phone:tr(cd.phone||o.phone),address:tr(cd.address),email:tr(cd.email)},
date:A.today(),due:'',desc:o.desc||'',note:tr((A.mcfg()||{}).payInfo),items:[item({price:o.amount?String(r2(o.amount)):''})]};
const clients=A.all('client');
const S=A.sheet('dm','דרישת תשלום חדשה',`
<div class="rc-warn">הדרישה מופקת מהאפליקציה, עם מספר משלה (לא של מורנינג) ונשמרת בתיק. אפשר לקבוע את המספר. היא לא חשבונית ולא קבלה: היא מבקשת תשלום, והקבלה תופק כשהלקוח משלם.</div>
<div class="sec"><h3>ללקוח</h3><div class="grid">
<label class="f">שם הלקוח<input id="dmN" list="dmDl" value="${esc(D.client.name)}" autocomplete="off"></label>
<label class="f">ת.ז. / ח.פ. (לא חובה)<input id="dmTax" class="mono" inputmode="numeric" value="${esc(D.client.taxId)}"></label>
<label class="f">טלפון<input id="dmP" class="mono" type="tel" value="${esc(D.client.phone)}"></label>
<label class="f">כתובת<input id="dmA" value="${esc(D.client.address)}"></label>
</div>${A.datalist('dmDl',clients.map(c=>A.clientName(c.d)))}<div class="hint" id="dmCl"></div></div>
<div class="sec"><h3>פרטים</h3><div class="grid">
<label class="f">מספר דרישה<input id="dmNum" class="mono" inputmode="numeric" value="${nextNum()}"></label>
<label class="f">תאריך<input id="dmD" type="date" value="${D.date}"></label>
<label class="f">לתשלום עד (לא חובה)<input id="dmDue" type="date"></label>
<label class="f" style="grid-column:span 2">נושא<input id="dmDesc" value="${esc(D.desc)}" placeholder="למשל: התקנת 4 מצלמות"></label>
</div></div>
<div class="sec"><h3>שורות</h3><div id="dmItems"></div><button type="button" class="btn ghost add" id="dmAdd">${ICON.plus} שורה</button><div class="rc-tot" id="dmTot"></div></div>
<label class="f">הערות ופרטי תשלום (מופיע במסמך)<textarea id="dmNote" rows="3">${esc(D.note)}</textarea></label>
<div class="err" id="dmE"></div>
<details id="dmPvD" style="margin:8px 0"><summary class="hint" style="cursor:pointer">תצוגה מקדימה</summary><div class="rv-doc" id="dmPv" style="max-height:52vh;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff;margin-top:6px"></div></details>
<div class="sheet-a"><button type="button" class="btn primary" id="dmGo">הפק דרישת תשלום</button></div>`,true);
const total=()=>r2(D.items.reduce((s,i)=>s+A.num(i.qty)*A.num(i.price),0));
const draw=()=>{S.q('#dmItems').innerHTML=D.items.map((it,i)=>`<div class="rc-pay"><div class="grid">
<label class="f" style="grid-column:span 2">תיאור<input data-ik="desc" data-ii="${i}" value="${esc(it.desc)}"></label>
<label class="f">כמות<input data-ik="qty" data-ii="${i}" class="mono" type="number" inputmode="decimal" value="${esc(it.qty)}"></label>
<label class="f">מחיר ליחידה ₪<input data-ik="price" data-ii="${i}" class="mono" type="number" inputmode="decimal" value="${esc(it.price)}"></label>
</div>${i?`<button type="button" class="btn ghost sm" data-idel="${i}">${ICON.del} הסר</button>`:''}</div>`).join('');
S.q('#dmTot').innerHTML='סה"כ: <span class="mn">'+A.money(total())+'</span>';
S.qa('[data-idel]').forEach(b=>b.onclick=()=>{D.items.splice(+b.dataset.idel,1);draw()})};
draw();
S.q('#dmItems').addEventListener('input',e=>{const t=e.target,i=t.dataset.ii,k=t.dataset.ik;if(i==null)return;D.items[+i][k]=t.value;S.q('#dmTot').innerHTML='סה"כ: <span class="mn">'+A.money(total())+'</span>'});
S.q('#dmAdd').onclick=()=>{D.items.push(item());draw()};
S.q('#dmN').addEventListener('change',()=>{const v=A.norm(S.q('#dmN').value);const m=clients.find(c=>A.norm(A.clientName(c.d))===v);
if(m){D.client.clientId=m.id;const d=m.d;if(!tr(S.q('#dmTax').value))S.q('#dmTax').value=tr(d.hp);if(!tr(S.q('#dmP').value))S.q('#dmP').value=tr(d.phone);if(!tr(S.q('#dmA').value))S.q('#dmA').value=tr(d.address);D.client.email=tr(d.email);S.q('#dmCl').textContent='מקושר לכרטיס הלקוח.'}
else{D.client.clientId='';S.q('#dmCl').textContent=v?'לא נמצא כרטיס לקוח בשם הזה. הדרישה תופק בלי קישור לכרטיס.':''}});
if(D.client.clientId)S.q('#dmCl').textContent='מקושר לכרטיס הלקוח.';
const read=()=>{D.client.name=tr(S.q('#dmN').value);D.client.taxId=tr(S.q('#dmTax').value);D.client.phone=tr(S.q('#dmP').value);D.client.address=tr(S.q('#dmA').value);D.date=S.q('#dmD').value;D.due=S.q('#dmDue').value;D.desc=tr(S.q('#dmDesc').value);D.note=S.q('#dmNote').value.trim();D.num=tr(S.q('#dmNum').value)};
const check=()=>{read();
if(!D.client.name)return 'חסר שם הלקוח.';
if(D.client.taxId&&A.idOk&&!A.idOk(D.client.taxId))return 'מספר ת.ז. / ח.פ. של הלקוח לא תקין. אפשר להשאיר ריק.';
if(!/^\d{1,9}$/.test(D.num)||+D.num<1)return 'מספר הדרישה חייב להיות מספר שלם חיובי.';
if(A.recs.has(PFX+(+D.num)))return 'דרישה מספר '+(+D.num)+' כבר קיימת. בחר מספר אחר.';
if(!D.date)return 'חסר תאריך.';
if(D.due&&D.due<D.date)return 'תאריך התשלום מוקדם מתאריך הדרישה.';
for(const [i,it] of D.items.entries()){const n=`שורה ${i+1}: `;if(!tr(it.desc))return n+'חסר תיאור.';if(!(A.num(it.qty)>0))return n+'הכמות חייבת להיות גדולה מאפס.';if(tr(it.price)===''||!(A.num(it.price)>=0))return n+'חסר מחיר (אפשר לרשום 0).'}
return ''};
const pvDoc=()=>{read();const items=D.items.map(i=>({name:tr(i.desc),qty:A.num(i.qty),price:r2(A.num(i.price)),total:r2(A.num(i.qty)*A.num(i.price))}));
return demandHtml({num:D.num,date:D.date,due:D.due,client:D.client.name||'—',taxId:D.client.taxId,phone:D.client.phone,address:D.client.address,title:D.desc,notes2:D.note,items,total:total()})};
const pvDraw=()=>{if(S.q('#dmPvD').open)S.q('#dmPv').innerHTML=pvDoc()};
S.q('#dmPvD').addEventListener('toggle',pvDraw);S.ov.addEventListener('input',pvDraw);S.ov.addEventListener('change',pvDraw);
let armed=false,armT;const go=S.q('#dmGo');
go.onclick=async()=>{const err=check();S.q('#dmE').textContent=err;if(err)return;
if(!armed){armed=true;go.classList.add('arm');go.textContent=`לחץ שוב להפקה סופית · ${A.money(total())}`;armT=setTimeout(()=>{armed=false;go.classList.remove('arm');go.textContent='הפק דרישת תשלום'},5000);return}
clearTimeout(armT);go.disabled=true;go.textContent='שומר…';
try{
const n=+D.num,id=PFX+n;
const items=D.items.map(i=>({name:tr(i.desc),qty:A.num(i.qty),price:r2(A.num(i.price)),total:r2(A.num(i.qty)*A.num(i.price))}));
const rec={num:String(n),type:'deal',date:D.date,due:D.due,client:D.client.name,clientId:D.client.clientId||'',phone:D.client.phone,taxId:D.client.taxId,email:D.client.email,address:D.client.address,title:D.desc,notes:'',notes2:D.note,items,discount:0,total:total(),pays:[],status:total()>0?'open':'paid',ownDemand:true,src:'app',importedAt:Date.now()};
await A.saveRec(id,rec);
S.close();A.toast(`דרישת תשלום ${n} נשמרה`);A.renderList();A.renderDetail();done(id,rec)}
catch(e){go.disabled=false;armed=false;go.classList.remove('arm');go.textContent='הפק דרישת תשלום';S.q('#dmE').textContent=A.errMsg?A.errMsg(e):'השמירה נכשלה.'}};
};

/* hooks into the finance tab toolbar */
const t0=A.booksTools,b0=A.bindBooksTools;
A.booksTools=()=>(t0?t0():'')+`<button type="button" class="btn primary" id="btnDmNew">${ICON.plus} דרישת תשלום</button><button type="button" class="btn ghost" id="btnDmList">דרישות שהפקתי</button><button type="button" class="btn ghost" id="btnDmLogo">לוגו</button>`;
A.bindBooksTools=el=>{if(b0)b0(el);const b=el.querySelector('#btnDmNew');if(b)b.onclick=()=>A.newDemand({});const l=el.querySelector('#btnDmList');if(l)l.onclick=A.listDemands;const g=el.querySelector('#btnDmLogo');if(g)g.onclick=A.demandLogo};


/* download any document as a PDF file (works again and again, also after sending) */
const loadJs=(url,test)=>new Promise((res,rej)=>{if(test()){res();return}const sc=document.createElement('script');sc.src=url;sc.onload=()=>res();sc.onerror=()=>rej(new Error('load'));document.head.appendChild(sc)});
A.downloadPdf=async(btn,html,name)=>{
const lbl=btn?btn.innerHTML:'';if(btn){btn.disabled=true;btn.textContent='מכין קובץ…'}
const box=document.createElement('div');
try{
await loadJs('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',()=>window.html2canvas);
await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',()=>window.jspdf);
box.style.cssText='position:fixed;left:-10000px;top:0;width:794px;background:#fff';box.innerHTML=html;document.body.appendChild(box);
if(document.fonts&&document.fonts.ready)await document.fonts.ready;
const cv=await window.html2canvas(box.firstElementChild||box,{scale:2,backgroundColor:'#ffffff',useCORS:true});
const pdf=new window.jspdf.jsPDF({unit:'pt',format:'a4'}),pw=pdf.internal.pageSize.getWidth(),ph=pdf.internal.pageSize.getHeight();
const k=pw/cv.width,sliceH=Math.floor(ph/k);let y=0,first=true;
while(y<cv.height){const h=Math.min(sliceH,cv.height-y),c=document.createElement('canvas');c.width=cv.width;c.height=h;
const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,h);x.drawImage(cv,0,y,cv.width,h,0,0,cv.width,h);
if(!first)pdf.addPage();pdf.addImage(c.toDataURL('image/jpeg',0.92),'JPEG',0,0,pw,h*k);first=false;y+=h}
pdf.save(name+'.pdf');
}catch(e){A.toast('לא הצלחתי ליצור קובץ. אפשר להשתמש ב"הדפסה / PDF".')}
finally{box.remove();if(btn){btn.disabled=false;btn.innerHTML=lbl}}
};
/* client picker: type any part of a name / phone and pick the client from a list */
function clientPick(inp){
if(!inp||inp.dataset.cp)return;inp.dataset.cp='1';inp.removeAttribute('list');inp.autocomplete='off';
const host=inp.closest('label')||inp.parentNode;if(getComputedStyle(host).position==='static')host.style.position='relative';
const box=document.createElement('div');box.setAttribute('role','listbox');
box.style.cssText='position:absolute;inset-inline:0;top:100%;z-index:60;background:var(--panel,#fff);border:1px solid var(--line,#ccc);border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.18);max-height:260px;overflow:auto;display:none;margin-top:2px';
host.appendChild(box);
const nm=v=>String(v||'').toLowerCase();
const show=()=>{const q=nm(inp.value).trim();
let L=A.all('client').map(c=>({id:c.id,n:A.clientName(c.d),p:c.d.phone||'',h:nm([A.clientName(c.d),A.personName?A.personName(c.d):'',c.d.phone,c.d.hp,c.d.bizName,c.d.firstName,c.d.lastName].join(' '))}));
if(q)L=L.filter(x=>x.h.includes(q));
L.sort((a,b)=>(nm(b.n).startsWith(q)?1:0)-(nm(a.n).startsWith(q)?1:0)||a.n.localeCompare(b.n,'he'));
L=L.slice(0,8);
if(!L.length||(L.length===1&&nm(L[0].n)===q)){box.style.display='none';return}
box.innerHTML=L.map(x=>`<div role="option" data-cid="${esc(x.id)}" style="padding:10px 12px;cursor:pointer;border-bottom:1px solid var(--line,#eee);display:flex;justify-content:space-between;gap:10px"><span>${esc(x.n)}</span><span style="color:var(--muted,#777);direction:ltr">${esc(x.p)}</span></div>`).join('');
box.style.display='block'};
box.addEventListener('pointerdown',e=>{const o=e.target.closest('[data-cid]');if(!o)return;e.preventDefault();
const c=A.recs.get(o.dataset.cid);if(!c)return;inp.value=A.clientName(c.data);box.style.display='none';
inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}))});
inp.addEventListener('input',show);inp.addEventListener('focus',show);
inp.addEventListener('blur',()=>setTimeout(()=>{box.style.display='none'},150));
}
A.clientPick=clientPick;
/* Morning-issued documents: keep the Morning link and offer it again from the document page */
let issueP=null;
const f0=window.fetch;
window.fetch=function(){const p=f0.apply(this,arguments);
try{if(String(arguments[0]).includes('migun-morning'))p.then(r=>{issueP=r.clone().json().then(j=>j&&j.doc?{num:String(j.doc.num),url:j.url||j.doc.url||''}:null).catch(()=>null)}).catch(()=>{})}catch(e){}
return p};
const sv0=A.saveRec;
A.saveRec=async function(id,data){
if(typeof id==='string'&&id.startsWith('md_receipt_')&&data&&data.issuedHere&&!data.url&&issueP){try{const x=await issueP;if(x&&x.url&&x.num===String(data.num))data.url=x.url}catch(e){}}
return sv0.apply(this,arguments)};
const rd0=A.renderDetail;
A.renderDetail=function(){const r=rd0.apply(this,arguments);
try{const id=A.ed&&A.ed.id,rec=id&&A.recs.get(id),u=rec&&rec.data&&rec.data.url,h=document.querySelector('.file-head');
if(u&&String(id).startsWith('md_')&&h&&!h.querySelector('#mdUrl')){const b=document.createElement('button');b.type='button';b.className='btn primary';b.id='mdUrl';b.textContent='הורד / פתח מסמך';b.onclick=()=>A.openUrl(u);const sv=h.querySelector('#saved');h.insertBefore(b,sv)}}catch(e){}
try{const q=document.getElementById('f_to');if(q&&q.getAttribute('list')==='dl_cl')clientPick(q)}catch(e){}
return r};
/* receipts: download as a file any time (counts as an output: first = original, then copy) */
/* logo section inside "פרטי העסק לקבלות" */
const sh0=A.sheet;
A.sheet=function(id,title,body,wide){const S=sh0.apply(this,arguments);
if(id==='bs'&&S&&S.q){try{const a=S.q('.sheet-a');if(a){const w=document.createElement('div');w.className='sec';
w.innerHTML='<h3>לוגו</h3><div id="lgPv" style="min-height:70px;display:flex;align-items:center;justify-content:center;border:1px dashed var(--line,#ccc);border-radius:10px;margin:6px 0;padding:8px"></div><input type="file" id="lgF" accept="image/*" hidden><div class="sheet-a" style="flex-wrap:wrap"><button type="button" class="btn ghost" id="lgPick">בחירת לוגו</button><button type="button" class="btn ghost" id="lgDel">הסר לוגו</button></div><div class="err" id="lgE"></div>';
a.parentNode.insertBefore(w,a);
const dr=()=>{const l=cfgd().logo;S.q('#lgPv').innerHTML=l?`<img src="${esc(l)}" alt="" style="max-width:200px;max-height:90px;object-fit:contain">`:'<span class="hint">אין לוגו</span>';S.q('#lgDel').hidden=!l};dr();
const sv=async logo=>{const d={...cfgd(),logo};if(!logo)delete d.logo;try{await A.saveRec(CFG,d);dr();A.toast(logo?'הלוגו נשמר':'הלוגו הוסר')}catch(e){S.q('#lgE').textContent='השמירה נכשלה.'}};
S.q('#lgPick').onclick=()=>S.q('#lgF').click();
S.q('#lgF').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{await sv(await shrinkLogo(f))}catch(x){S.q('#lgE').textContent='לא ניתן לקרוא את התמונה.'}};
S.q('#lgDel').onclick=()=>sv('');}}catch(e){}}

if(S&&S.q){try{if(id==='dm')clientPick(S.q('#dmN'));if(id==='rc')clientPick(S.q('#rcN'))}catch(e){}}
if(id==='sd'&&S&&S.q){try{const bar=S.q('.send-a'),pv=S.q('.qprev'),m=String(title).match(/\d+/);
if(bar&&pv){const b=document.createElement('button');b.type='button';b.className='btn ghost';b.textContent='הורד PDF';b.onclick=()=>A.downloadPdf(b,pv.innerHTML,'הצעת-מחיר-'+(m?m[0]:''));bar.appendChild(b)}}catch(e){}}
if(id==='rv'&&S&&S.q){try{const pr=S.q('#rvPr'),doc=S.q('#rvDoc'),m=String(title).match(/\d+/);
if(pr&&doc&&m){const b=document.createElement('button');b.type='button';b.className='btn';b.textContent='הורד PDF';
b.onclick=async()=>{let n=0;try{const r=await A.db().rpc('migun_book_out',{p_type:400,p_num:+m[0],p_how:'print'});if(r.error)throw r.error;n=+r.data}catch(e){A.toast('לא הצלחתי לרשום את ההורדה. נסה שוב.');return}
const dv=document.createElement('div');dv.innerHTML=doc.innerHTML;const t=dv.querySelector('.qd-ttl');
if(t)t.insertAdjacentHTML('beforeend',n===0?'<div class="rd-lab">מקור</div>':'<div class="rd-lab copy">העתק נאמן למקור</div>');
A.downloadPdf(b,dv.innerHTML,'קבלה-'+m[0]+(n===0?'':'-העתק'))};pr.insertAdjacentElement('afterend',b)}}catch(e){}}
return S};
})();
