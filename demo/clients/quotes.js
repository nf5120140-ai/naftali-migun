(function(){
const A=window.App,{$,esc,ICON}=A;
const tr=v=>String(v??'').trim(),n=A.norm;

/* ======================================================================
   settings: one encrypted record (business details, categories, labor)
   ====================================================================== */
const CFG_ID='cfg_main';
const CATS=[
{id:'rec',name:'מערכות הקלטה',pct:25,inst:0,kw:['nvr','dvr','xvr','מערכת הקלטה','מערכות הקלטה']},
{id:'alarm',name:'אזעקה',pct:100,inst:0,kw:['אזעקה','גלאי','סירנה','בקרת פריצה','פימא','hunter','משדר']},
{id:'access',name:'בקרת כניסה ומנעולים',pct:120,inst:0,kw:['קודן','מנעול','קורא','לחצן','בקר','אינטרקום','מגנט','ידית']},
{id:'power',name:'חשמל ואל פסק',pct:120,inst:0,kw:['אל פסק','ups','ספק כוח','ספק כח','סוללה','סוללת','רב שקע','פס שקעים']},
{id:'net',name:'רשת ותקשורת',pct:50,inst:0,kw:['סוויץ','סוייץ','switch','אקסס','ארון תקשורת','פאץ','ראוטר','wifi','מפצל']},
{id:'sound',name:'סאונד',pct:100,inst:0,kw:['רמקול','מגבר','רסיבר','סאב']},
{id:'acc',name:'אביזרים וחומרים',pct:60,inst:0,kw:['קופס','תעלה','צינור','קיסטון','מחבר','סרט בידוד','תקע','מכסה','כבל','פנל']},
{id:'cam',name:'מצלמות',pct:100,inst:250,kw:['מצלמ','camera','ipc']},
{id:'gen',name:'כללי',pct:80,inst:0,kw:[]}
];
const DEF={
biz:{name:'נפתלי קמפה',sub:'מערכות מיגון ואבטחה',taxId:'עוסק פטור 313455131',addr:'הרב ניסים יצחק 4, קרית מלאכי',phone:'0585120140',email:'naftali.cctv@gmail.com'},
round:true,startNum:379,validDays:30,
labor:[{name:'התקנת מצלמה',price:250},{name:'כבלים ותעלות',price:1000},{name:'התקנת קודן + מנעול + לחצן יציאה',price:600},{name:'התקנת שקע תקשורת',price:250},{name:'הגדרת מערכת וחיבור לאפליקציה',price:0},{name:'ביקור ובדיקת תקינות',price:200}],
terms:'תנאי תשלום: 50% עם אישור העסקה, 50% עם סיום ההתקנה.\nאחריות על המוצרים וההתקנה: 12 חודשים.\nהציוד נשאר בבעלותנו עד לגמר התשלום.\nלצפייה מרחוק במצלמות נדרש חיבור אינטרנט קבוע במקום.'
};
A.cfg=()=>{
const r=A.recs.get(CFG_ID),d=r?r.data:{};
const cats=Array.isArray(d.cats)&&d.cats.length?d.cats.map(c=>({...(CATS.find(x=>x.id===c.id)||{kw:[]}),...c})):CATS.map(c=>({...c}));
return{...DEF,...d,biz:{...DEF.biz,...(d.biz||{})},cats,labor:Array.isArray(d.labor)?d.labor:DEF.labor.map(x=>({...x}))};
};
A.saveCfg=async c=>{const keep={biz:c.biz,round:!!c.round,startNum:+c.startNum||DEF.startNum,validDays:+c.validDays||DEF.validDays,labor:c.labor,terms:c.terms,cats:c.cats.map(({id,name,pct,inst})=>({id,name,pct:+pct||0,inst:+inst||0}))};await A.saveRec(CFG_ID,keep)};

/* ======================================================================
   pricing
   ====================================================================== */
A.catOf=d=>{
const cats=A.cfg().cats;
if(d&&d.category){const c=cats.find(x=>x.id===d.category);if(c)return c}
const t=' '+n((d&&d.name)||'')+' '+n((d&&d.code)||'')+' ';
return cats.find(c=>(c.kw||[]).some(k=>t.includes(n(k))))||cats.find(c=>c.id==='gen')||cats[cats.length-1];
};
A.roundPrice=v=>{if(!(v>0))return 0;if(!A.cfg().round)return Math.round(v);const s=v<100?5:v<1000?10:50;return Math.ceil(v/s-1e-9)*s};
A.suggest=d=>{const c=A.num(d.cost);if(!(c>0))return 0;return A.roundPrice(c*(1+A.num(A.catOf(d).pct)/100))};
A.priceOf=d=>tr(d.price)?A.num(d.price):A.suggest(d);

/* ======================================================================
   product images: automatic search through our Supabase function
   (the Brave key lives only on the server), stored small inside the
   encrypted product record so PDF and image sharing always work
   ====================================================================== */
const FN='https://demo.invalid/functions/v1/migun-image',PUB='demo-key';
const token=()=>{try{const s=JSON.parse(localStorage.getItem('migun-auth')||'null');return (s&&(s.access_token||(s.currentSession&&s.currentSession.access_token)))||''}catch(e){return ''}};
async function callFn(body,asBlob){
let r;try{r=await fetch(FN,{method:'POST',headers:{'Content-Type':'application/json',apikey:PUB,Authorization:'Bearer '+token()},body:JSON.stringify(body)})}catch(e){const x=new Error('net');x.code='net';throw x}
if(asBlob&&r.ok)return r.blob();
let j={};try{j=await r.json()}catch(e){}
if(!r.ok){const x=new Error(j.error||('HTTP '+r.status));x.code=j.error||'http';throw x}
return j;
}
const IMG_ERR={no_key:'החיפוש האוטומטי עוד לא מחובר: חסר מפתח Brave בהגדרות השרת.',bad_key:'מפתח Brave לא תקין. צריך להחליף אותו בהגדרות השרת.',quota:'נגמרה מכסת החיפושים החודשית של Brave.',forbidden:'אין הרשאה לחיפוש תמונות. התחבר מחדש.',net:'אין חיבור לאינטרנט.'};
A.imgErr=e=>IMG_ERR[e&&e.code]||'חיפוש התמונה נכשל ('+((e&&e.message)||'')+').';
const STOP=new Set(['no_key','bad_key','quota','forbidden']);
A.imgQuery=d=>{const latin=(tr(d.name).match(/[A-Za-z][A-Za-z0-9\-\/\.\+]*|[0-9]+[A-Za-z][A-Za-z0-9\-]*/g)||[]);const w=[tr(d.code),...latin.filter(x=>x.length>1&&n(x)!==n(d.code))];return [...new Set(w.filter(Boolean))].slice(0,5).join(' ')||tr(d.name)};
A.imgSearch=async d=>((await callFn({q:A.imgQuery(d)})).results||[]);
async function shrink(blob,max){const bm=await createImageBitmap(blob);const s=Math.min(1,max/Math.max(bm.width,bm.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bm.width*s));c.height=Math.max(1,Math.round(bm.height*s));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(bm,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.82)}
A.imgFromResult=async r=>shrink(await callFn({fetch:r.thumb},true),360);
A.autoImage=async d=>{const res=await A.imgSearch(d);for(const r of res.slice(0,4)){try{return{img:await A.imgFromResult(r),src:r.source||r.url||'',res}}catch(e){if(STOP.has(e.code))throw e}}return{img:'',src:'',res}};
const productImg=id=>{const p=id&&A.recs.get(id);return (p&&p.data.img)||''};

A.productImgHtml=D=>`<div class="sec"><h3>תמונה</h3><div class="pimg"><div class="pimg-box" id="pImgBox">${D.img?`<img src="${D.img}" alt="${esc(D.name)}">`:'<span class="hint">אין תמונה</span>'}</div>
<div class="pimg-a"><button type="button" class="btn" id="pImgAuto">מצא תמונה אוטומטית</button><label class="btn" style="cursor:pointer">צלם / העלה<input type="file" accept="image/*" id="pImgFile" hidden></label>${D.img?'<button type="button" class="btn ghost" id="pImgDel">הסר תמונה</button>':''}</div></div>
<div class="hint" id="pImgMsg">${D.img?'התמונה תופיע בהצעות מחיר.':'התמונה נמצאת לפי המק"ט ושם הדגם, ותופיע בהצעות מחיר.'}</div><div class="pimg-alt" id="pImgAlt"></div></div>`;
A.bindProductImg=D=>{
const msg=t=>{const m=$('#pImgMsg');if(m)m.textContent=t};
const set=(img,src)=>{D.img=img;D.imgSrc=src||'';A.markDirty();A.renderDetail()};
const showAlt=res=>{const el=$('#pImgAlt');if(!el)return;el.innerHTML=res.length>1?'<span class="hint" style="width:100%">לא התמונה הנכונה? בחר אחרת:</span>'+res.slice(0,8).map((r,i)=>`<button type="button" data-alt="${i}" title="${esc(r.title)}"><img src="${esc(r.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>`).join(''):'';
el.querySelectorAll('[data-alt]').forEach(b=>b.onclick=async()=>{msg('טוען…');try{set(await A.imgFromResult(res[+b.dataset.alt]),res[+b.dataset.alt].source)}catch(e){msg(A.imgErr(e))}})};
const auto=$('#pImgAuto');if(auto)auto.onclick=async()=>{auto.disabled=true;msg('מחפש תמונה לפי "'+A.imgQuery(D)+'"…');
try{const r=await A.autoImage(D);if(r.img){D.img=r.img;D.imgSrc=r.src;A.markDirty();A.renderDetail();showAlt(r.res)}else{msg('לא נמצאה תמונה. אפשר לצלם או להעלות.');auto.disabled=false}}
catch(e){msg(A.imgErr(e));auto.disabled=false}};
const f=$('#pImgFile');if(f)f.onchange=async()=>{const x=f.files[0];if(!x)return;try{set(await shrink(x,480),'')}catch(e){msg('הקובץ לא נקרא כתמונה.')}};
const del=$('#pImgDel');if(del)del.onclick=()=>set('','');
};
A.bulkImages=()=>{
const todo=A.all('product').filter(p=>!p.d.img&&(tr(p.d.code)||tr(p.d.name)));
if(!todo.length){A.toast('לכל המוצרים כבר יש תמונה');return}
const S=sheet('bi','תמונות אוטומטיות',`<p class="hint" style="margin-top:0">יחפש תמונה ל־${todo.length} מוצרים בלי תמונה, לפי המק"ט ושם הדגם. זה ${todo.length} חיפושים מתוך כ־1,000 החינמיים בחודש. אחר כך אפשר להחליף תמונה לא נכונה בכרטיס המוצר.</p>
<div class="bi-prog" id="biP"></div><div class="sheet-a"><button type="button" class="btn primary" id="biGo">התחל</button><button type="button" class="btn" id="biStop">סגור</button></div>`);
let stop=false;S.q('#biStop').onclick=()=>{stop=true;S.close()};
S.q('#biGo').onclick=async e=>{e.currentTarget.disabled=true;let ok=0,miss=0,i=0;const P=S.q('#biP');
for(const p of todo){if(stop)break;i++;P.textContent=`${i}/${todo.length} · ${p.d.name||p.d.code}`;
try{const r=await A.autoImage(p.d);const cur=A.recs.get(p.id);if(r.img&&cur){const d=structuredClone(cur.data);d.img=r.img;d.imgSrc=r.src;await A.saveRec(p.id,d);ok++}else miss++}
catch(x){if(STOP.has(x.code)){P.textContent=A.imgErr(x);break}miss++}}
if(!stop){P.textContent=(P.textContent.startsWith('נגמרה')||P.textContent.includes('Brave')||P.textContent.includes('הרשאה')?P.textContent+' · ':'')+`נמצאו ${ok} תמונות`+(miss?`, ל־${miss} מוצרים לא נמצאה`:'')+'.'}
if(A.ed.id&&!A.ed.dirty&&A.recs.get(A.ed.id)&&A.kindOf(A.ed.id)==='product'){A.ed.draft=structuredClone(A.recs.get(A.ed.id).data)}
A.renderList();A.renderDetail();S.q('#biStop').textContent='סיום'};
};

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

/* ---------- pricing sheet (from the products tab) ---------- */
A.openPricing=()=>{
const C=A.cfg();
const prods=A.all('product');
const cnt=id=>prods.filter(p=>A.catOf(p.d).id===id).length;
const S=sheet('pr','תמחור לפי קטגוריות',`
<p class="hint" style="margin-top:0">לכל קטגוריה קובעים אחוז רווח על מחיר הקנייה. המחיר המומלץ מעוגל כלפי מעלה, וכל מוצר יכול לקבל מחיר אחר ידנית.</p>
<div class="tbl-wrap"><table class="tbl pr-t"><thead><tr><th>קטגוריה</th><th>% רווח</th><th>התקנה ₪</th><th>מוצרים</th></tr></thead><tbody>
${C.cats.map((c,i)=>`<tr><td>${esc(c.name)}</td><td><input class="mono" type="number" inputmode="decimal" step="any" data-pc="${i}" value="${c.pct}" aria-label="אחוז רווח ל${esc(c.name)}"></td><td><input class="mono" type="number" inputmode="decimal" step="any" data-pi="${i}" value="${c.inst||''}" placeholder="—" aria-label="מחיר התקנה ל${esc(c.name)}"></td><td class="mono">${cnt(c.id)||''}</td></tr>`).join('')}
</tbody></table></div>
<label class="chk"><input type="checkbox" id="prRound"${C.round?' checked':''}> לעגל מחירים כלפי מעלה (עד 100 ל־5 ₪, עד 1,000 ל־10 ₪, מעל ל־50 ₪)</label>
<div class="hint">"התקנה" הוא המחיר שנוסף לשורה בהצעת מחיר כשלוחצים "כולל התקנה".</div>
<div class="pr-ex" id="prEx"></div>
<div class="sheet-a"><button type="button" class="btn primary" id="prSave">שמור</button><button type="button" class="btn" id="prEmpty"></button><button type="button" class="btn" id="prAll"></button></div>`,true);
const read=()=>{S.qa('[data-pc]').forEach(x=>C.cats[+x.dataset.pc].pct=A.num(x.value));S.qa('[data-pi]').forEach(x=>C.cats[+x.dataset.pi].inst=A.num(x.value));C.round=S.q('#prRound').checked};
const preview=async()=>{read();await A.saveCfg(C)};
const counts=()=>{const noPrice=prods.filter(p=>!tr(p.d.price)&&A.num(p.d.cost)>0).length,withCost=prods.filter(p=>A.num(p.d.cost)>0).length;
S.q('#prEmpty').textContent=`קבע מחיר ל־${noPrice} מוצרים בלי מחיר`;S.q('#prEmpty').disabled=!noPrice;
S.q('#prAll').textContent=`עדכן את כל ${withCost} המוצרים`;S.q('#prAll').disabled=!withCost;
const ex=prods.filter(p=>A.num(p.d.cost)>0).slice(0,4);S.q('#prEx').innerHTML=ex.length?'<b>דוגמאות:</b> '+ex.map(p=>`${esc(p.d.name.slice(0,34))}: ${A.money(p.d.cost)} ← <b>${A.money(A.suggest(p.d))}</b>`).join(' · '):''};
counts();
let t;S.qa('input').forEach(x=>x.addEventListener('input',()=>{clearTimeout(t);t=setTimeout(async()=>{try{await preview();counts()}catch(e){A.toast(A.errMsg(e))}},500)}));
S.q('#prSave').onclick=async()=>{try{read();await A.saveCfg(C);A.toast('התמחור נשמר');S.close();A.renderList();A.renderDetail()}catch(e){A.toast(A.errMsg(e))}};
const apply=async all=>{read();await A.saveCfg(C);let k=0;
for(const p of A.all('product')){if(!(A.num(p.d.cost)>0))continue;if(!all&&tr(p.d.price))continue;const s=A.suggest(p.d);if(!s)continue;const d=structuredClone(p.d);d.price=String(s);try{await A.saveRec(p.id,d);k++}catch(e){}}
if(A.ed.id&&A.recs.get(A.ed.id)&&!A.ed.dirty){A.ed.draft=structuredClone(A.recs.get(A.ed.id).data)}
S.close();A.renderList();A.renderDetail();A.toast(`עודכנו ${k} מוצרים`)};
S.q('#prEmpty').onclick=()=>apply(false);
A.bindDelete(S.q('#prAll'),S.q('#prAll').textContent,()=>apply(true));
};

/* ======================================================================
   quotes
   ====================================================================== */
const STATUS=[['draft','טיוטה',''],['sent','נשלחה',''],['ok','אושרה','paid'],['no','לא אושרה','open']];
const stLabel=s=>(STATUS.find(x=>x[0]===s)||STATUS[0]);
const quotes=()=>A.all('quote');
const nextNum=()=>{let m=A.cfg().startNum-1;for(const {d} of quotes()){const k=parseInt(d.num,10);if(k>m)m=k}return String(m+1)};
const lineTotal=l=>A.num(l.qty)*A.num(l.price);
const totals=D=>{let sub=0,cost=0,unknown=0;(D.lines||[]).forEach(l=>{sub+=lineTotal(l);const c=A.num(l.cost);if(c>0)cost+=c*A.num(l.qty);else if(!l.labor&&A.num(l.price)>0)unknown++});const disc=A.num(D.discount);return{sub,disc,total:sub-disc,cost,profit:sub-disc-cost,unknown}};
const newLine=o=>({name:'',qty:'1',price:'',cost:'',productId:'',code:'',cat:'',inst:0,labor:false,...o});
const INST=' + התקנה';
function fromProduct(p){const c=A.catOf(p.d);return newLine({name:p.d.name||'',productId:p.id,code:p.d.code||'',cost:tr(p.d.cost),price:String(A.priceOf(p.d)||''),cat:c.id})}
const findProd=v=>{v=tr(v);if(!v)return null;return A.findProduct({name:v})||A.findProduct({code:v})||A.findProduct({barcode:v})};
function clientAddr(D){const c=D.clientId&&A.recs.get(D.clientId);return c?tr(c.data.address):''}

function docHtml(D){
const C=A.cfg(),B=C.biz,T=totals(D);
const M=v=>`<span class="mn">${v<0?'-'+A.money(-v):A.money(v)}</span>`;
const valid=(()=>{const m=String(D.date||'').match(/^(\d{4})-(\d{2})-(\d{2})/);if(!m||!C.validDays)return '';const d=new Date(+m[1],+m[2]-1,+m[3]+(+C.validDays));return d.getDate()+'.'+(d.getMonth()+1)+'.'+d.getFullYear()})();
const rows=(D.lines||[]).filter(l=>tr(l.name)||A.num(l.price));
const withImg=D.showImg!==false&&rows.some(l=>productImg(l.productId));
return `<div class="qdoc" dir="rtl">
<div class="qd-h"><div class="qd-biz">${(()=>{const r=A.recs.get('cfg_demand'),l=r&&r.data&&r.data.logo;return l?`<img src="${esc(l)}" alt="" style="display:block;max-width:170px;max-height:80px;object-fit:contain;margin:0 0 6px">`:''})()}<div class="qd-name">${esc(B.name)}</div><div class="qd-subt">${esc(B.sub)}</div><div>${esc(B.taxId)}</div><div>${esc(B.addr)}</div><div dir="ltr" class="qd-ltr">${esc([B.phone,B.email].filter(Boolean).join(' · '))}</div></div>
<div class="qd-ttl"><div class="qd-k">הצעת מחיר</div><div class="qd-num">${esc(D.num)}</div><div>${esc(A.fmtDate(D.date))}</div></div></div>
<div class="qd-rule"></div>
<div class="qd-to"><div><b>לכבוד:</b> ${esc(D.to||'')}</div>${clientAddr(D)?`<div>${esc(clientAddr(D))}</div>`:''}${tr(D.phone)?`<div dir="ltr" class="qd-ltr">${esc(D.phone)}</div>`:''}</div>
${tr(D.title)?`<h2 class="qd-title">${esc(D.title)}</h2>`:''}
<table class="qd-t"><thead><tr><th class="c">#</th>${withImg?'<th class="im"></th>':''}<th>פירוט</th><th class="c">כמות</th><th class="m">מחיר</th><th class="m">סה"כ</th></tr></thead><tbody>
${rows.map((l,i)=>`<tr><td class="c">${i+1}</td>${withImg?`<td class="im">${productImg(l.productId)?`<img src="${productImg(l.productId)}" alt="">`:''}</td>`:''}<td>${esc(l.name)}</td><td class="c">${esc(tr(l.qty)||'1')}</td><td class="m">${M(l.price)}</td><td class="m">${M(lineTotal(l))}</td></tr>`).join('')}
</tbody></table>
<div class="qd-sum">
${T.disc?`<div><span>סה"כ</span><span>${M(T.sub)}</span></div><div><span>הנחה</span><span>${M(-T.disc)}</span></div>`:''}
<div><span>מע"מ</span><span>0% (עוסק פטור)</span></div>
<div class="qd-grand"><span>סה"כ לתשלום</span><span>${M(T.total)}</span></div></div>
${tr(D.notes)?`<div class="qd-notes">${esc(D.notes).replace(/\n/g,'<br>')}</div>`:''}
${tr(D.terms)?`<div class="qd-terms"><b>תנאים</b><br>${esc(D.terms).replace(/\n/g,'<br>')}</div>`:''}
<div class="qd-foot">${valid?`ההצעה בתוקף עד ${valid}. `:''}בברכה, ${esc(B.name)} · <span dir="ltr">${esc(B.phone)}</span></div>
</div>`;
}
function waText(D){
const C=A.cfg(),T=totals(D),L=[];
L.push(`*הצעת מחיר ${D.num}* · ${C.biz.name}`);
if(tr(D.to))L.push('לכבוד: '+D.to);
if(tr(D.title))L.push(D.title);
L.push('');
(D.lines||[]).filter(l=>tr(l.name)).forEach(l=>{const q=A.num(l.qty)||1;L.push(`• ${l.name}${q!==1?` (${q} × ${A.money(l.price)})`:''} — ${A.money(lineTotal(l))}`)});
L.push('');
if(T.disc){L.push('סה"כ: '+A.money(T.sub));L.push('הנחה: -'+A.money(T.disc))}
L.push(`*סה"כ לתשלום: ${A.money(T.total)}*`);L.push('(עוסק פטור, ללא מע"מ)');
if(tr(D.terms)){L.push('');L.push(tr(D.terms))}
L.push('');L.push(`${C.biz.name} · ${C.biz.phone}`);
return L.join('\n');
}
const waPhone=p=>{let d=String(p||'').replace(/\D/g,'');if(!d)return '';if(d.startsWith('00'))d=d.slice(2);if(d.startsWith('0'))d='972'+d.slice(1);return d};

/* ======================================================================
   online quote: an encrypted copy in migun_shared_quotes. The AES key is
   only in the link (#id.key), so the server never sees the content.
   ====================================================================== */
const SHARE_T='migun_shared_quotes';
const b64u=u=>{const a=new Uint8Array(u);let s='';for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb64u=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');return Uint8Array.from(atob(s+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0))};
const rndId=n=>{const al='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';let s='';while(s.length<n){for(const x of crypto.getRandomValues(new Uint8Array(n)))if(x<224&&s.length<n)s+=al[x%56]}return s};
const shareUrl=(D,own)=>D&&D.share?`${location.origin}/q${own?'?o=1':''}#${D.share.id}.${D.share.k}`:'';
const lastPub=new Map(),shareInfo=new Map();
function snapshot(D){const C=A.cfg();return{v:1,html:docHtml(D),num:D.num,to:tr(D.to),title:tr(D.title),total:totals(D).total,biz:{name:C.biz.name,phone:C.biz.phone,email:C.biz.email}}}
async function upload(s,snap){
const db=A.db();if(!db){const x=new Error('net');x.code='net';throw x}
const k=await crypto.subtle.importKey('raw',unb64u(s.k),'AES-GCM',false,['encrypt']);
const iv=crypto.getRandomValues(new Uint8Array(12));
const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(JSON.stringify(snap)));
const r=await db.from(SHARE_T).upsert({id:s.id,iv:b64u(iv),ct:b64u(ct),updated_at:new Date().toISOString()},{onConflict:'id'});
if(r.error)throw r.error;
}
/* make sure the link exists and shows the current version (D = open draft) */
async function publish(D){
if(!D.share){D.share={id:rndId(22),k:b64u(crypto.getRandomValues(new Uint8Array(32)))};A.markDirty()}
const snap=snapshot(D),sig=snap.html+'|'+snap.total;
if(lastPub.get(D.share.id)!==sig){await upload(D.share,snap);lastPub.set(D.share.id,sig)}
return shareUrl(D);
}
/* every save of a shared quote also refreshes the client's page */
const baseSave=A.saveRec,pubT=new Map();
A.saveRec=async(id,data)=>{await baseSave(id,data);
if(id.startsWith('q_')&&data.share){clearTimeout(pubT.get(id));pubT.set(id,setTimeout(async()=>{const r=A.recs.get(id);if(!r||!r.data.share)return;const snap=snapshot(r.data),sig=snap.html+'|'+snap.total;if(lastPub.get(r.data.share.id)===sig)return;try{await upload(r.data.share,snap);lastPub.set(r.data.share.id,sig)}catch(e){}},1200))}};
async function unshare(D){
if(!D.share)return;const id=D.share.id;
const r=await A.db().from(SHARE_T).delete().eq('id',id);if(r.error)throw r.error;
lastPub.delete(id);shareInfo.delete(id);delete D.share;A.markDirty();
}
/* views / approvals coming back from clients */
let syncAt=0,syncing=null;
A.syncShares=(force)=>{
if(syncing)return syncing;if(!force&&Date.now()-syncAt<45000)return Promise.resolve();
const db=A.db();if(!db||!quotes().some(q=>q.d.share))return Promise.resolve();
syncing=(async()=>{try{
const r=await db.from(SHARE_T).select('id,viewed_at,view_count,approved_at,approved_name');if(r.error)return;
syncAt=Date.now();let changed=false;
(r.data||[]).forEach(x=>shareInfo.set(x.id,x));
for(const q of quotes()){const inf=q.d.share&&shareInfo.get(q.d.share.id);if(!inf||!inf.approved_at||q.d.status==='ok'||q.d.clientOkAt)continue;
if(A.ed.id===q.id&&A.ed.draft){A.ed.draft.status='ok';A.ed.draft.clientOkAt=inf.approved_at;A.markDirty()}
else{const d=structuredClone(q.d);d.status='ok';d.clientOkAt=inf.approved_at;try{await A.saveRec(q.id,d)}catch(e){}}
changed=true;if(A.ed.id!==q.id)A.toast(`הצעה ${q.d.num} אושרה על ידי הלקוח`)}
A.renderList();
if(A.ed.id&&A.kindOf(A.ed.id)==='quote'){const h=$('#qShare');if(h)h.innerHTML=shareHtml(A.ed.draft);if(changed){const s=$('#f_status');if(s)s.value=A.ed.draft.status}}
}finally{syncing=null}})();
return syncing;
};
const when=t=>{const d=new Date(t);return isNaN(d)?'':d.toLocaleString('he-IL',{day:'numeric',month:'numeric',year:'2-digit',hour:'2-digit',minute:'2-digit'})};
function shareHtml(D){
if(!D.share)return 'הלקוח יקבל קישור לדף עם ההצעה: הוא יוכל לצפות בה בטלפון, לשמור PDF ולאשר בלחיצה. הקישור נוצר בשליחה הראשונה.';
const inf=shareInfo.get(D.share.id);
let s=!inf?'הקישור פעיל.':inf.approved_at?`<b class="ok-t">✓ הלקוח אישר את ההצעה ב־${esc(when(inf.approved_at))}${inf.approved_name?' ('+esc(inf.approved_name)+')':''}</b>`:inf.viewed_at?`הלקוח פתח את ההצעה${inf.view_count>1?` ${inf.view_count} פעמים`:''} (לראשונה ב־${esc(when(inf.viewed_at))}).`:'הקישור נשלח, הלקוח עוד לא פתח אותו.';
return s+' שינויים בהצעה מתעדכנים בקישור אוטומטית. <button type="button" class="link" id="qUnshare">בטל את הקישור</button>';
}
function linkMsg(D,url){
const C=A.cfg(),T=totals(D);
return [`שלום${tr(D.to)?' '+tr(D.to):''},`,`מצורפת הצעת מחיר מס' ${D.num}${tr(D.title)?' – '+tr(D.title):''} על סך ${A.money(T.total)}.`,`לצפייה ולאישור ההצעה:`,url,'',`בברכה,`,`${C.biz.name} · ${C.biz.phone}`].join('\n');
}
function sendBtnsHtml(D){
const ph=waPhone(D.phone);
return `<div class="send-a">
<button type="button" class="btn wa" data-s="wa">${ICON.send} שלח קישור בוואטסאפ${ph?'':' (בחירת איש קשר)'}</button>
<button type="button" class="btn" data-s="mail">שלח במייל</button>
<button type="button" class="btn" data-s="copy">${ICON.copy} העתק קישור</button>
<button type="button" class="btn" data-s="open">${ICON.open} פתח כמו שהלקוח רואה</button>
<button type="button" class="btn ghost" data-s="pdf">הדפס / PDF</button>
<button type="button" class="btn ghost" data-s="img">שתף כתמונה</button>
<button type="button" class="btn ghost" data-s="text">העתק כטקסט</button></div>`;
}
/* window.open must happen inside the tap, so open first and fill in after the upload */
function bindSendBtns(root,D,onDone){
const go=async(b,fn,needWin)=>{
if(A.ed.dirty)A.flush();
const w=needWin?window.open('about:blank','_blank'):null;
const lbl=b.innerHTML;b.disabled=true;b.textContent='מכין קישור…';
try{const url=await publish(D);await fn(url,w);markSent(D);const h=$('#qShare');if(h)h.innerHTML=shareHtml(D),bindUnshare();if(onDone)onDone()}
catch(e){if(w)w.close();A.toast(e&&e.code==='net'?'אין חיבור לאינטרנט.':'לא הצלחתי ליצור קישור: '+A.errMsg(e))}
finally{b.disabled=false;b.innerHTML=lbl}};
const nav=(w,u)=>{if(w&&!w.closed)w.location.href=u;else A.openUrl(u)};
root.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{const k=b.dataset.s;
if(k==='wa')return go(b,(u,w)=>nav(w,'https://wa.me/'+waPhone(D.phone)+'?text='+encodeURIComponent(linkMsg(D,u))),true);
if(k==='mail')return go(b,u=>{location.href='mailto:'+encodeURIComponent(tr(D.email))+'?subject='+encodeURIComponent(`הצעת מחיר ${D.num} – ${A.cfg().biz.name}`)+'&body='+encodeURIComponent(linkMsg(D,u))});
if(k==='copy')return go(b,u=>A.copy(u));
if(k==='open')return go(b,(u,w)=>nav(w,shareUrl(D,true)),true);
if(k==='pdf'){if(A.ed.dirty)A.flush();markSent(D);printDoc(D);return}
if(k==='text')return A.copy(waText(D));
if(k==='img')return shareImage(b,D);
});
}
function bindUnshare(){const u=$('#qUnshare');if(!u)return;A.bindDelete(u,'בטל את הקישור',async()=>{try{await unshare(A.ed.draft);const h=$('#qShare');if(h)h.innerHTML=shareHtml(A.ed.draft);A.toast('הקישור בוטל, הלקוח כבר לא יוכל לפתוח אותו')}catch(e){A.toast(A.errMsg(e))}})}

/* ---------- send / preview ---------- */
let h2cP=null;
const loadH2C=()=>h2cP||(h2cP=new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';s.onload=()=>res(window.html2canvas);s.onerror=()=>{h2cP=null;rej(new Error('load'))};document.head.appendChild(s)}));
function markSent(D){if(D.status==='draft'||!D.status){D.status='sent';A.markDirty();const x=$('#f_status');if(x&&A.ed.draft===D)x.value='sent'}}
function printDoc(D){
let a=document.getElementById('printArea');if(!a){a=document.createElement('div');a.id='printArea';document.body.appendChild(a)}
a.innerHTML=docHtml(D);const old=document.title;document.title=`הצעת מחיר ${D.num}${D.to?' - '+D.to:''}`;document.body.classList.add('printing');
const done=()=>{document.body.classList.remove('printing');a.innerHTML='';document.title=old;window.removeEventListener('afterprint',done)};
window.addEventListener('afterprint',done);setTimeout(()=>window.print(),50);
}
async function imageOf(D){
const H=await loadH2C();
const box=document.createElement('div');box.className='qimg';box.innerHTML=docHtml(D);document.body.appendChild(box);
try{if(document.fonts&&document.fonts.ready)await document.fonts.ready;const c=await H(box.firstElementChild,{scale:2,backgroundColor:'#ffffff',useCORS:true});return await new Promise(r=>c.toBlob(r,'image/png'))}
finally{box.remove()}
}
async function shareImage(b,D){
if(A.ed.dirty)A.flush();
b.disabled=true;const lbl=b.innerHTML;b.textContent='מכין תמונה…';
try{const blob=await imageOf(D);const name=`הצעת-מחיר-${D.num}.png`;const file=new File([blob],name,{type:'image/png'});
if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'הצעת מחיר '+D.num})}catch(x){}}
else{const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);A.toast('התמונה ירדה')}
markSent(D)}
catch(x){A.toast('לא הצלחתי ליצור תמונה. אפשר להשתמש ב"הדפס / PDF".')}
finally{b.disabled=false;b.innerHTML=lbl}
}
function openSend(){
const D=A.ed.draft;if(A.ed.dirty)A.flush();
const S=sheet('sd',`הצעת מחיר ${esc(D.num)}`,`<div class="qprev">${docHtml(D)}</div>
${sendBtnsHtml(D)}
<div class="hint">הלקוח מקבל קישור לדף עם ההצעה, בלי קובץ ובלי התקנה. שם הוא יכול לשמור PDF ולאשר בלחיצה, ואתה רואה כאן מתי פתח ואישר.</div>`,true);
bindSendBtns(S.ov,D);
}

/* ---------- pickers ---------- */
function openProductPicker(D,rerender){
let added=0;
const S=sheet('pp','הוספת מוצר',`<div class="with-copy"><input class="search" id="ppQ" type="search" placeholder="חיפוש: שם, קוד, ברקוד" aria-label="חיפוש מוצר"><button type="button" class="icon-btn" id="ppScan" aria-label="סרוק ברקוד">${ICON.scan}</button></div>
<div class="pp-list" id="ppL"></div><div class="sheet-a"><button type="button" class="btn primary" id="ppDone">סיום</button><span class="hint" id="ppN"></span></div>`);
const draw=()=>{const q=n(S.q('#ppQ').value);const ps=A.all('product').filter(p=>!q||n([p.d.name,p.d.code,p.d.barcode].join(' ')).includes(q)).sort((a,b)=>(a.d.name||'').localeCompare(b.d.name||'','he')).slice(0,80);
S.q('#ppL').innerHTML=ps.length?ps.map(p=>{const pr=A.priceOf(p.d);return `<button type="button" class="row-item" data-pp="${p.id}"><span class="n">${p.d.img?`<img class="ql-img" src="${p.d.img}" alt="">`:''}${esc(p.d.name||'מוצר ללא שם')}</span><span class="pill${tr(p.d.price)?'':' sug'}">${pr?(tr(p.d.price)?'':'~')+A.money(pr):'אין מחיר'}</span><span class="s">${esc([p.d.code,A.catOf(p.d).name].filter(Boolean).join(' · '))}</span></button>`}).join(''):'<div class="empty">לא נמצא מוצר. אפשר להוסיף שורה חופשית.</div>';
S.qa('[data-pp]').forEach(b=>b.onclick=()=>add(b.dataset.pp))};
const add=id=>{const p=A.all('product').find(x=>x.id===id);if(!p)return;const ex=D.lines.find(l=>l.productId===id&&!l.inst);if(ex)ex.qty=String((A.num(ex.qty)||0)+1);else D.lines.push(fromProduct(p));added++;S.q('#ppN').textContent=`נוספו ${added}`;A.markDirty();rerender()};
S.q('#ppQ').oninput=draw;draw();S.q('#ppQ').focus();
S.q('#ppDone').onclick=S.close;
S.q('#ppScan').onclick=async()=>{const c=await A.scan();if(!c)return;const p=A.findProduct({barcode:c})||A.findProduct({code:c});if(p){add(p.id);A.toast('נוסף: '+p.d.name)}else{S.q('#ppQ').value=c;draw();A.toast('לא נמצא מוצר עם הברקוד')}};
}
function openLaborPicker(D,rerender){
const L=A.cfg().labor;
const S=sheet('lp','הוספת עבודה',`<div class="pp-list">${L.map((x,i)=>`<button type="button" class="row-item" data-lp="${i}"><span class="n">${esc(x.name)}</span><span class="pill">${A.money(x.price)}</span></button>`).join('')}
<button type="button" class="row-item" data-lp="free"><span class="n">שורה חופשית</span><span class="s">פריט או עבודה שלא ברשימה</span></button></div>
<div class="hint">את רשימת העבודות והמחירים משנים ב"פרטי העסק ותנאים" בלשונית ההצעות.</div>`);
S.qa('[data-lp]').forEach(b=>b.onclick=()=>{const k=b.dataset.lp;D.lines.push(k==='free'?newLine({}):newLine({name:L[k].name,price:String(L[k].price),labor:true}));A.markDirty();S.close();rerender(k==='free'?`ql_${D.lines.length-1}_name`:null)});
}

/* ---------- quote settings sheet ---------- */
function openQuoteSettings(){
const C=A.cfg(),B=C.biz;
const f=(k,l,o='')=>`<label class="f">${l}<input data-b="${k}" value="${esc(B[k])}"${o}></label>`;
const S=sheet('qs','פרטי העסק ותנאים',`<div class="grid">${f('name','שם')}${f('sub','תיאור')}${f('taxId','עוסק / ח.פ.')}${f('addr','כתובת')}${f('phone','טלפון',' type="tel" dir="ltr"')}${f('email','אימייל',' type="email" dir="ltr"')}
<label class="f">מספר הצעה הבא מתחיל מ<input id="qsNum" class="mono" type="number" value="${esc(C.startNum)}"></label><label class="f">תוקף ההצעה (ימים)<input id="qsValid" class="mono" type="number" value="${esc(C.validDays)}"></label></div>
<label class="f">תנאים שמופיעים בכל הצעה חדשה<textarea id="qsTerms" rows="5">${esc(C.terms)}</textarea></label>
<label class="f">עבודות קבועות, שורה לכל עבודה: שם | מחיר<textarea id="qsLabor" rows="6" dir="rtl">${esc(C.labor.map(x=>x.name+' | '+x.price).join('\n'))}</textarea></label>
<div class="sheet-a"><button type="button" class="btn primary" id="qsSave">שמור</button></div>`,true);
S.q('#qsSave').onclick=async()=>{
S.qa('[data-b]').forEach(x=>C.biz[x.dataset.b]=x.value.trim());
C.startNum=A.num(S.q('#qsNum').value)||DEF.startNum;C.validDays=A.num(S.q('#qsValid').value)||0;C.terms=S.q('#qsTerms').value;
C.labor=S.q('#qsLabor').value.split('\n').map(s=>{const m=s.split('|');return{name:tr(m[0]),price:A.num(m[1])}}).filter(x=>x.name);
try{await A.saveCfg(C);A.toast('נשמר');S.close();A.renderDetail()}catch(e){A.toast(A.errMsg(e))}};
}

/* ---------- copy accepted quote into the client card ---------- */
async function addToClient(D){
const r=D.clientId&&A.recs.get(D.clientId);if(!r){A.toast('בחר קודם לקוח מהרשימה');return}
const c=structuredClone(r.data);A.normalizeClient(c);let k=0;
(D.lines||[]).forEach(l=>{if(!l.productId||l.labor)return;const q=Math.min(50,Math.max(1,Math.round(A.num(l.qty)||1)));
for(let i=0;i<q;i++){const x=A.newDevice(c);x.product=tr(l.name).replace(INST,'');x.productId=l.productId;x.code=l.code||'';const p=A.recs.get(l.productId);if(p)x.barcode='';c.equipment.push(x);k++}});
const T=totals(D);c.payments.push({date:A.today(),desc:'הצעת מחיר '+D.num+(tr(D.title)?' · '+tr(D.title):''),amount:String(T.total),paid:false});
try{await A.saveRec(D.clientId,c);D.addedAt=A.today();if(D.status!=='ok')D.status='ok';A.markDirty();A.renderDetail();A.toast(`נוספו ${k} פריטים ושורת תשלום לכרטיס`)}catch(e){A.toast(A.errMsg(e))}
}

/* ---------- view ---------- */
const CSS=`
.ql input,.q-tot input,.pr-t input{border:1px solid var(--line);background:var(--field);border-radius:6px;padding:8px 10px;color:var(--ink);font-size:1rem}
.sheet label.f textarea{min-height:0}
.q-lines{display:flex;flex-direction:column;gap:0;border:1px solid var(--line);border-radius:var(--r);overflow:hidden}
.ql{display:grid;grid-template-columns:minmax(0,1fr) 70px 104px 100px minmax(0,auto);gap:6px 8px;align-items:center;padding:8px 10px;border-bottom:1px solid var(--line);background:var(--panel)}
.ql:last-child{border-bottom:0}
.ql.hd{background:var(--field);font-size:.82rem;color:var(--muted);font-weight:600;padding-block:6px}
.ql input{width:100%;min-width:0}
.ql .ql-t{text-align:left;font-weight:600;white-space:nowrap}
.ql .ql-a{display:flex;gap:4px;justify-content:flex-end;flex-wrap:wrap}
.ql .ql-h{grid-column:1/-1;font-size:.8rem;color:var(--muted);margin-top:-2px}
.ql .ql-h .lab{color:var(--accent)}
.ql .inst{font-size:.8rem;min-height:30px;padding:3px 8px}
.ql .inst.on{background:var(--ok-soft);border-color:var(--ok);color:var(--ok)}
.q-add{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.q-tot{margin-top:12px;display:grid;grid-template-columns:1fr auto;gap:6px 16px;max-width:360px;margin-inline-start:auto}
.q-tot .g{font-size:1.15rem;font-weight:700;border-top:1px solid var(--line);padding-top:6px}
.q-tot input{width:120px}
.q-in{margin-top:12px;background:var(--accent-soft);border-radius:var(--r);padding:10px 12px;font-size:.9rem}
.q-in .neg{color:var(--danger)}
.chk{display:flex;gap:8px;align-items:center;margin:10px 0;font-size:.92rem}
.pr-t input{width:84px}
.pr-ex{font-size:.86rem;color:var(--muted);margin-top:8px;line-height:1.6}
.pill.sug{background:transparent;border:1px dashed var(--line);color:var(--muted)}
.pp-list{max-height:52vh;overflow:auto;border:1px solid var(--line);border-radius:var(--r);margin-top:10px}
.sheet.wide-sheet{max-width:880px}
.qprev{max-height:58vh;overflow:auto;border:1px solid var(--line);border-radius:var(--r);background:#E9ECEF;padding:12px}
.qprev .qdoc{box-shadow:0 1px 4px rgba(0,0,0,.15)}
.pimg{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start}
.pimg-box{width:120px;height:120px;border:1px solid var(--line);border-radius:var(--r);background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden;text-align:center}
.pimg-box img{max-width:100%;max-height:100%;object-fit:contain}
.pimg-a{display:flex;flex-direction:column;gap:6px}
.pimg-alt{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.pimg-alt button{width:68px;height:68px;padding:3px;border:1px solid var(--line);border-radius:6px;background:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center}
.pimg-alt button:hover{border-color:var(--accent)}
.pimg-alt img{max-width:100%;max-height:100%;object-fit:contain}
.send-a{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 8px}
.send-a .btn{min-height:40px}
.ok-t{color:var(--ok)}
.qpv summary{cursor:pointer;list-style:none;display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
.qpv summary::-webkit-details-marker{display:none}
.qpv summary h3{margin:0}
.qpv summary::before{content:'▸';color:var(--muted);transition:transform .15s}
.qpv[open] summary::before{transform:rotate(90deg)}
.qpv[open] summary{margin-bottom:10px}
.qpv .qprev{max-height:none}
.bi-prog{min-height:1.4em;font-size:.95rem}
.ql-img{width:36px;height:36px;object-fit:contain;background:#fff;border-radius:4px;vertical-align:middle;margin-inline-end:6px}
.sugg{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
@media (max-width:640px){
.ql{grid-template-columns:64px minmax(0,1fr) auto;grid-template-areas:"n n n" "q p t" "a a a"}
.ql.hd{display:none}
.ql .nm{grid-area:n}.ql .qy{grid-area:q}.ql .pr{grid-area:p}.ql .ql-t{grid-area:t}.ql .ql-a{grid-area:a;justify-content:flex-start}.ql .ql-h{grid-row:4}
}
/* the document itself: fixed light colors, it is what the client sees */
.qdoc{background:#fff;color:#1B1F23;font-family:"Assistant",Arial,sans-serif;max-width:794px;margin:0 auto;padding:36px 40px;line-height:1.45;font-size:15px;direction:rtl;text-align:right}
.qd-h{display:flex;justify-content:space-between;gap:20px;align-items:flex-start}
.qd-name{font-family:"Secular One","Assistant",Arial,sans-serif;font-size:26px;color:#8E1B1B;line-height:1.1}
.qd-subt{font-weight:600;color:#7A5A12;margin-bottom:4px}
.qd-biz{font-size:13px;color:#444}
.qd-ltr{direction:ltr;text-align:right}
.qd-ttl{text-align:left;font-size:13px;color:#444}
.qd-k{font-size:20px;font-weight:700;color:#1B1F23}
.qd-num{font-family:"IBM Plex Mono",monospace;font-size:20px;color:#8E1B1B}
.qd-rule{height:3px;background:linear-gradient(90deg,#C9A227,#8E1B1B);margin:16px 0 14px;border-radius:2px}
.qd-to{font-size:14px;margin-bottom:8px}
.qd-title{font-size:18px;margin:12px 0 10px;color:#1B1F23}
.qd-t{width:100%;border-collapse:collapse;font-size:14px;margin-top:6px}
.qd-t th{background:#F3EFE4;color:#5A4410;font-weight:700;text-align:right;padding:8px;border-bottom:2px solid #C9A227}
.qd-t td{padding:8px;border-bottom:1px solid #E3E3E3;vertical-align:top}
.qd-t .c{text-align:center;width:48px}
.qd-t .im{width:60px;padding:4px}
.qd-t .im img{width:52px;height:52px;object-fit:contain;display:block;margin:0 auto}
.qd-t .m{text-align:left;white-space:nowrap;width:96px;font-variant-numeric:tabular-nums}
.qd-sum{margin-top:12px;margin-right:auto;width:280px;font-size:14px}
.qd-sum div{display:flex;justify-content:space-between;padding:4px 0}
.qd-grand{border-top:2px solid #8E1B1B;margin-top:4px;padding-top:8px!important;font-size:18px;font-weight:700;color:#8E1B1B}
.qd-notes{margin-top:18px;font-size:14px;white-space:normal}
.qd-terms{margin-top:18px;font-size:12.5px;color:#444;background:#FAFAF7;border:1px solid #EEE;border-radius:6px;padding:10px 12px}
.qd-foot{margin-top:22px;font-size:13px;color:#555}
.qdoc .mn{direction:ltr;unicode-bidi:isolate;display:inline-block}
#file .file-head h2{min-width:min(8.5em,100%)}
@media (max-width:640px){.qprev{padding:6px}.qprev .qdoc{padding:18px 14px;font-size:13px}.qprev .qd-h{flex-direction:column;gap:8px}.qprev .qd-ttl{text-align:right}.qprev .qd-t th,.qprev .qd-t td{padding:6px 4px}.qprev .qd-t .c{width:28px}.qprev .qd-t{font-size:12px}.qprev .qd-t .im{width:36px;padding:4px 2px}.qprev .qd-t .im img{width:32px;height:32px}.qprev .qd-t .m{width:auto}.qprev .qd-sum{width:100%}}
.qimg{position:fixed;left:-10000px;top:0;width:794px}
#printArea{display:none}
@media print{
body.printing>*:not(#printArea){display:none!important}
body.printing #printArea{display:block}
body.printing{background:#fff}
#printArea .qdoc{padding:0;max-width:none}
@page{size:A4;margin:14mm}
}`;
const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);

function linesHtml(D){
const C=A.cfg();
return `<div class="q-lines" id="qLines"><div class="ql hd"><span>פירוט</span><span>כמות</span><span>מחיר ₪</span><span>סה"כ</span><span></span></div>
${D.lines.length?D.lines.map((l,i)=>{const cat=l.cat&&C.cats.find(c=>c.id===l.cat);const can=!l.labor&&cat&&A.num(cat.inst)>0;
return `<div class="ql" data-row="${i}">
<input class="nm" id="ql_${i}_name" data-l="${i}:name" list="dl_qp" value="${esc(l.name)}" placeholder="שם הפריט או העבודה" aria-label="פירוט">
<input class="qy mono" id="ql_${i}_qty" data-l="${i}:qty" type="number" inputmode="decimal" step="any" value="${esc(l.qty)}" aria-label="כמות">
<input class="pr mono" id="ql_${i}_price" data-l="${i}:price" type="number" inputmode="decimal" step="any" value="${esc(l.price)}" aria-label="מחיר ליחידה">
<span class="ql-t mono" id="qlt_${i}">${A.money(lineTotal(l))}</span>
<span class="ql-a">${can?`<button type="button" class="btn inst${l.inst?' on':''}" data-inst="${i}">${l.inst?'כולל התקנה ✓':'+ התקנה '+A.money(cat.inst)}</button>`:''}<button type="button" class="icon-btn" data-ldel="${i}" aria-label="מחק שורה">${ICON.del}</button></span>
<span class="ql-h" id="qlh_${i}">${lineHint(l)}</span></div>`}).join(''):'<div class="ql"><span class="hint" style="grid-column:1/-1">עדיין אין שורות. הוסף מוצר מהרשימה או עבודה.</span></div>'}
</div>${A.datalist('dl_qp',A.all('product').map(p=>p.d.name))}`;
}
function lineHint(l){
if(l.labor)return '<span class="lab">עבודה</span>';
const c=A.num(l.cost),p=A.num(l.price)-A.num(l.inst);
if(!(c>0))return l.productId?'אין מחיר קנייה למוצר':'';
const pr=p-c;return `עלות ${A.money(c)} · רווח ${A.money(pr)} (${Math.round(pr/c*100)}%)${l.inst?' + התקנה '+A.money(l.inst):''}`;
}
function totHtml(D){const T=totals(D);
return `<div class="q-tot"><span>סה"כ שורות</span><span class="mono" id="qtSub">${A.money(T.sub)}</span>
<label for="f_discount">הנחה ₪</label><input id="f_discount" data-f="discount" class="mono" type="number" inputmode="decimal" step="any" value="${esc(D.discount)}">
<span class="g">סה"כ לתשלום</span><span class="g mono" id="qtTot">${A.money(T.total)}</span></div>
<div class="q-in" id="qIn">${inHtml(T)}</div>`}
function inHtml(T){return `<b>רק אתה רואה:</b> עלות הציוד ${A.money(T.cost)} · נשאר לך <b class="${T.profit<0?'neg':''}">${A.money(T.profit)}</b>${T.cost>0?` (${Math.round(T.profit/T.cost*100)}% על העלות, כולל עבודה)`:''}${T.unknown?` · ל־${T.unknown} שורות אין מחיר קנייה`:''}`}
function refreshTotals(D){const T=totals(D);const s=$('#qtSub'),t=$('#qtTot'),q=$('#qIn');if(s)s.textContent=A.money(T.sub);if(t)t.textContent=A.money(T.total);if(q)q.innerHTML=inHtml(T);const h=$('#title');if(h)h.textContent='הצעת מחיר '+D.num;schedPv(D)}

const pvOpen=()=>{try{return localStorage.getItem('migun-qpv')!=='0'}catch(e){return true}};
function drawPv(D){const b=$('#qPvBox'),pv=$('#qPv');if(b&&pv&&pv.open)b.innerHTML=docHtml(D||A.ed.draft)}
let pvT;const schedPv=D=>{clearTimeout(pvT);pvT=setTimeout(()=>drawPv(D),250)};

A.views.quotes={
newLabel:'הצעת מחיר חדשה',searchHint:'חיפוש: מספר, לקוח, נושא',placeholder:'בחר הצעה מהרשימה או צור הצעת מחיר חדשה.',
count:()=>quotes().length,
list(q){
const all=quotes();const top=`<div class="imp-row" style="padding:6px 8px;border-bottom:1px solid var(--line)"><button type="button" class="btn ghost" id="btnQSet">פרטי העסק ותנאים</button></div>`;
if(!all.length)return{count:'',html:top+'<div class="empty">עדיין אין הצעות מחיר.<br>לחץ "הצעת מחיר חדשה".</div>'};
const shown=all.filter(r=>!q||n([r.d.num,r.d.to,r.d.title,stLabel(r.d.status)[1]].join(' ')).includes(q)).sort((a,b)=>(parseInt(b.d.num,10)||0)-(parseInt(a.d.num,10)||0));
return{count:`${shown.length} מתוך ${all.length} הצעות`,html:top+(shown.length?shown.map(({id,d})=>{const s=stLabel(d.status);return `<button type="button" class="row-item${id===A.ed.id?' active':''}" data-open="${id}"><span class="n">${esc(d.num)} · ${esc(d.to||'ללא לקוח')}</span><span class="pill ${s[2]}">${A.money(totals(d).total)}</span><span class="s">${esc([s[1]+(d.clientOkAt?' על ידי הלקוח':(d.share&&shareInfo.get(d.share.id)&&shareInfo.get(d.share.id).viewed_at&&d.status!=='ok'&&d.status!=='no'?' · הלקוח פתח':'')),d.title,A.fmtDate(d.date)].filter(Boolean).join(' · '))}</span></button>`}).join(''):'<div class="empty">לא נמצאה הצעה שמתאימה לחיפוש.</div>')};
},
bindList(el){const b=el.querySelector('#btnQSet');if(b)b.onclick=openQuoteSettings;A.syncShares()},
create(o){
const C=A.cfg();
const d={num:nextNum(),date:A.today(),clientId:'',to:'',phone:'',title:'',lines:[],discount:'',notes:'',terms:C.terms,status:'draft',createdAt:Date.now(),...(o||{})};
return A.create('q_',d).then(id=>{if(id)setTimeout(()=>{const x=$('#f_to');if(x&&!d.to)x.focus()},50);return id});
},
detail(D){
D.lines=D.lines||[];
const F=A.fld,s=stLabel(D.status);
const cl=D.clientId&&A.recs.get(D.clientId);
const clients=A.all('client').map(c=>A.clientName(c.d));
return A.head('הצעת מחיר '+D.num,`<button type="button" class="btn primary" id="btnSend">${ICON.send} שליחה</button>`)+`
<div class="sec"><h3>ללקוח</h3><div class="grid">
${F(D,'to','לכבוד',{list:'dl_cl',ph:'בחר לקוח או כתוב שם'})}${F(D,'phone','טלפון',{type:'tel',mono:1})}${F(D,'email','אימייל',{type:'email',mono:1})}${F(D,'title','נושא',{ph:'למשל: הצעת מחיר למצלמות אבטחה'})}
${F(D,'date','תאריך',{type:'date'})}${F(D,'num','מספר הצעה',{mono:1,im:'numeric'})}
<label class="f">סטטוס<select id="f_status" data-f="status">${STATUS.map(x=>`<option value="${x[0]}"${(D.status||'draft')===x[0]?' selected':''}>${x[1]}</option>`).join('')}</select></label>
</div>${A.datalist('dl_cl',clients)}
<div class="hint" id="qCl">${cl?`מקושר לכרטיס הלקוח <button type="button" class="link" id="goCl">${esc(A.clientName(cl.data))}</button>`:(tr(D.to)?'לא מקושר לכרטיס לקוח. אפשר להשאיר שם חופשי.':'')}</div></div>
<div class="sec"><h3>פריטים</h3>
<div id="qLinesWrap">${linesHtml(D)}</div>
<div class="q-add"><button type="button" class="btn" id="addP">${ICON.plus} מוצר מהרשימה</button><button type="button" class="btn" id="addL">${ICON.plus} עבודה</button><button type="button" class="btn ghost" id="addF">${ICON.plus} שורה חופשית</button></div>
<label class="chk"><input type="checkbox" data-f="showImg"${D.showImg!==false?' checked':''}> להציג תמונות מוצרים בהצעה</label>
<div id="qTotWrap">${totHtml(D)}</div></div>
<details class="sec qpv" id="qPv"${pvOpen()?' open':''}><summary><h3>תצוגה מקדימה</h3><span class="hint">כך הלקוח יראה את ההצעה</span></summary><div class="qprev" id="qPvBox">${pvOpen()?docHtml(D):''}</div></details>
<div class="sec"><h3>שליחה ללקוח</h3>${sendBtnsHtml(D)}<div class="hint" id="qShare">${shareHtml(D)}</div></div>
<div class="sec"><h3>הערות ותנאים</h3>
<label class="f">הערה ללקוח (מופיעה בהצעה)<textarea id="f_notes" data-f="notes" rows="2">${esc(D.notes)}</textarea></label>
<label class="f">תנאים<textarea id="f_terms" data-f="terms" rows="4">${esc(D.terms)}</textarea></label></div>
<div class="sec"><h3>אחרי אישור</h3>
<div class="hint">מוסיף לכרטיס הלקוח את המוצרים מההצעה כפריטים מותקנים, ושורת תשלום על הסכום הכולל.${D.addedAt?` <b>כבר נוסף ב־${esc(A.fmtDate(D.addedAt))}.</b>`:''}</div>
<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn" id="toClient"${cl?'':' disabled'}>הוסף לכרטיס הלקוח</button><button type="button" class="btn" id="dupQ">שכפל להצעה חדשה</button></div></div>
<div class="sec"><h3>אזור מסוכן</h3><div><button type="button" class="btn danger" id="btnDel">מחק הצעה</button></div></div>`;
},
bind(el,D){
A.bindCommon(el);
const rerender=focusId=>{$('#qLinesWrap').innerHTML=linesHtml(D);bindLines();refreshTotals(D);if(focusId){const x=document.getElementById(focusId);if(x)x.focus()}};
const bindLines=()=>A.views.quotes._rebind();
bindLines();
$('#btnSend').onclick=openSend;
bindSendBtns($('#file'),D);bindUnshare();
const pv=$('#qPv');pv.addEventListener('toggle',()=>{try{localStorage.setItem('migun-qpv',pv.open?'1':'0')}catch(e){}if(pv.open)drawPv(D)});
A.syncShares(true);
$('#addP').onclick=()=>openProductPicker(D,()=>rerender());
$('#addL').onclick=()=>openLaborPicker(D,rerender);
$('#addF').onclick=()=>{D.lines.push(newLine({}));A.markDirty();rerender(`ql_${D.lines.length-1}_name`)};
const g=$('#goCl');if(g)g.onclick=()=>{A.setTab('clients');A.open(D.clientId)};
$('#toClient').onclick=()=>addToClient(D);
$('#dupQ').onclick=()=>{if(A.ed.dirty)A.flush();const c=structuredClone(D);delete c.addedAt;delete c.share;delete c.clientOkAt;A.views.quotes.create({...c,num:nextNum(),date:A.today(),status:'draft',createdAt:Date.now()})};
A.bindDelete($('#btnDel'),'מחק הצעה',A.removeOpen);
},
onEdit(e,D){
const t=e.target,k=t.dataset.l;if(!k)return false;
const [i,f]=k.split(':'),l=D.lines[+i];if(!l)return true;
l[f]=t.value;
if(f==='name'&&e.type==='change'){
const p=findProd(t.value);
if(p&&p.id!==l.productId){const nl=fromProduct(p);nl.qty=l.qty||'1';D.lines[+i]=nl;$('#qLinesWrap').innerHTML=linesHtml(D);A.views.quotes._rebind();refreshTotals(D);const q=document.getElementById(`ql_${i}_qty`);if(q)q.focus();return true}
}
const tt=$('#qlt_'+i);if(tt)tt.textContent=A.money(lineTotal(l));const h=$('#qlh_'+i);if(h)h.innerHTML=lineHint(l);
refreshTotals(D);return true;
},
afterEdit(f,D){
schedPv(D);
if(f==='phone'){const b=$('#file [data-s=wa]');if(b)b.innerHTML=`${ICON.send} שלח קישור בוואטסאפ${waPhone(D.phone)?'':' (בחירת איש קשר)'}`}
if(f==='discount'||f==='num')refreshTotals(D);
if(f==='to'){const c=A.all('client').find(c=>n(A.clientName(c.d))===n(D.to));D.clientId=c?c.id:'';if(c&&!tr(D.phone)&&c.d.phone){D.phone=c.d.phone;const p=$('#f_phone');if(p)p.value=D.phone}
const h=$('#qCl');if(h)h.innerHTML=c?`מקושר לכרטיס הלקוח <b>${esc(A.clientName(c.d))}</b>`:(tr(D.to)?'לא מקושר לכרטיס לקוח. אפשר להשאיר שם חופשי.':'');const b=$('#toClient');if(b)b.disabled=!c}
}
};
/* lines are re-drawn from onEdit too, so keep a way to re-bind them */
A.views.quotes._rebind=()=>{const el=$('#file');if(!el)return;
el.querySelectorAll('[data-ldel]').forEach(b=>b.onclick=()=>{const D=A.ed.draft;D.lines.splice(+b.dataset.ldel,1);A.markDirty();$('#qLinesWrap').innerHTML=linesHtml(D);A.views.quotes._rebind();refreshTotals(D)});
el.querySelectorAll('[data-inst]').forEach(b=>b.onclick=()=>{const D=A.ed.draft,l=D.lines[+b.dataset.inst];const cat=A.cfg().cats.find(c=>c.id===l.cat);if(!cat)return;
if(l.inst){l.price=String(A.num(l.price)-A.num(l.inst));l.name=l.name.replace(INST,'');l.inst=0}else{l.inst=A.num(cat.inst);l.price=String(A.num(l.price)+l.inst);if(!l.name.includes(INST))l.name=tr(l.name)+INST}
A.markDirty();$('#qLinesWrap').innerHTML=linesHtml(D);A.views.quotes._rebind();refreshTotals(D)});
};

/* quick start from a client card */
A.newQuoteFor=cid=>{const r=A.recs.get(cid);if(!r)return;A.setTab('quotes');A.views.quotes.create({clientId:cid,to:A.clientName(r.data),phone:r.data.phone||''})};
})();
