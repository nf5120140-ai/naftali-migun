/* QR לחיבור מצלמה לענן בדף שנשלח ללקוח (קבלה / דרישת תשלום), ואפשרות להציג ליד ה-QR סיסמה */
(function(){
const A=window.App,{esc}=A;
const tr=v=>String(v==null?'':v).trim();
const QRURL='qrcode.js';
let qrP=null;
const loadQr=()=>window.qrcode?Promise.resolve(window.qrcode):(qrP||(qrP=new Promise((res,rej)=>{const s=document.createElement('script');s.src=QRURL;s.onload=()=>res(window.qrcode);s.onerror=()=>{qrP=null;rej(new Error('qr'))};document.head.appendChild(s)})));
const b64u=u=>{const a=new Uint8Array(u);let x='';for(let i=0;i<a.length;i+=0x8000)x+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(x).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb64u=t=>{t=t.replace(/-/g,'+').replace(/_/g,'/');const b=atob(t+'==='.slice((t.length+3)%4));const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
const MARK=/<!--cloud-->[\s\S]*?<!--\/cloud-->/g;

/* ---- the block that is added to the client's page ---- */
const devsOf=cid=>{const r=cid&&A.recs.get(cid);return r&&r.data?(r.data.equipment||[]).map((x,i)=>({x,i})).filter(o=>tr(o.x.cloud)):[]};
const title=x=>(A.devTitle?A.devTitle(x):'')||tr(x.product)||'מצלמה';
async function blockHtml(devs,withPass){
if(!devs.length)return '';
const Q=await loadQr();Q.stringToBytes=Q.stringToBytesFuncs['UTF-8'];
const rows=devs.map(({x})=>{const q=Q(0,'M');q.addData(tr(x.cloud));q.make();
const svg=q.createSvgTag({cellSize:4,margin:16,scalable:true}).replace('<svg ','<svg style="width:100%;height:100%;display:block" ');
const pw=withPass&&tr(x.cloudPass)?`<div style="margin-top:4px">סיסמה: <b dir="ltr" style="font-family:monospace;font-size:16px">${esc(tr(x.cloudPass))}</b></div>`:'';
return `<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin:0 0 12px"><div style="width:150px;height:150px;flex:none;border:1px solid #ddd;background:#fff">${svg}</div><div style="min-width:160px"><div style="font-weight:700">${esc(title(x))}</div><div style="margin-top:4px;color:#555;font-size:12.5px">קוד: <span dir="ltr" style="font-family:monospace">${esc(tr(x.cloud))}</span></div>${pw}${tr(x.cloudNote)?`<div style="margin-top:6px;font-size:13px;white-space:pre-line">${esc(tr(x.cloudNote))}</div>`:''}</div></div>`}).join('');
return `<!--cloud--><div style="margin:20px 0 0;border:1px dashed #9AA3AD;border-radius:10px;padding:14px;break-inside:avoid" dir="rtl"><div style="font-weight:700;font-size:15px">חיבור המצלמה לענן</div><div style="font-size:12px;color:#666;margin:2px 0 10px">נספח שירות. אינו חלק מהמסמך החשבונאי.</div>${rows}<div style="font-size:12.5px;color:#444">באפליקציית המצלמה: הוספת מכשיר, סריקת הקוד, והקשת הסיסמה אם נדרשת.</div></div><!--/cloud-->`}
const withBlock=(html,blk)=>{html=String(html||'').replace(MARK,'');if(!blk)return html;const i=html.lastIndexOf('</div>');return i<0?html+blk:html.slice(0,i)+blk+html.slice(i)};

/* ---- receipts: the page is built and encrypted at the moment of sending; add the block there ---- */
let sel={kind:'',html:''};
const enc0=crypto.subtle.encrypt.bind(crypto.subtle);
crypto.subtle.encrypt=async function(alg,key,data){
try{if(sel.kind==='receipt'&&sel.html&&alg&&alg.name==='AES-GCM'){
const o=JSON.parse(new TextDecoder().decode(data));
if(o&&o.kind==='receipt'&&typeof o.html==='string'){o.html=withBlock(o.html,sel.html);data=new TextEncoder().encode(JSON.stringify(o))}}}catch(e){}
return enc0(alg,key,data)};

/* ---- demand: the page is already published when the sheet opens; update it in place ---- */
async function republish(recId,blk){
let sh=null;for(let t=0;t<30&&!sh;t++){const r=A.recs.get(recId);sh=r&&r.data&&r.data.share;if(!sh)await new Promise(r=>setTimeout(r,300))}
if(!sh)throw new Error('noshare');
const g=await A.db().rpc('migun_quote_get',{p_id:sh.id,p_count:false});
if(g.error||!g.data||!g.data.length)throw new Error('get');
const raw=unb64u(sh.k),k=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64u(g.data[0].iv)},k,unb64u(g.data[0].ct));
const snap=JSON.parse(new TextDecoder().decode(pt));
snap.html=withBlock(snap.html,blk);
const iv=crypto.getRandomValues(new Uint8Array(12));
const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(JSON.stringify(snap)));
const u=await A.db().from('migun_shared_quotes').upsert({id:sh.id,iv:b64u(iv),ct:b64u(ct),updated_at:new Date().toISOString()},{onConflict:'id'});
if(u.error)throw u.error}

/* ---- the option inside the sheet ---- */
function mount(S,before,ctx){
if(!S||!before||!before.parentNode)return;
const old=S.q?S.q('[data-cloudsec]'):null;if(old)old.remove();
const devs=devsOf(ctx.clientId);
const w=document.createElement('div');w.className='sec';w.dataset.cloudsec='1';
if(!devs.length){
w.innerHTML=`<details><summary class="hint" style="cursor:pointer">צירוף QR לחיבור המצלמה לענן</summary><p class="hint">${ctx.clientId?'לציוד של הלקוח אין עדיין ברקוד ענן. אפשר להוסיף אותו בכרטיס הלקוח, בכל פריט.':'המסמך לא מקושר לכרטיס לקוח.'}</p></details>`;
before.parentNode.insertBefore(w,before);return}
w.innerHTML=`<details><summary style="cursor:pointer;font-weight:700">צירוף QR לחיבור המצלמה לענן</summary>
<div class="hint" style="margin:6px 0">הקוד יופיע בתחתית הדף שהלקוח מקבל, כנספח.</div>
${devs.map(o=>`<label style="display:flex;gap:8px;align-items:center;margin:4px 0"><input type="checkbox" data-cd="${o.i}"> <span>${esc(title(o.x))}${tr(o.x.cloudPass)?'':' <small class="hint">(ללא סיסמת ענן)</small>'}</span></label>`).join('')}
<label style="display:flex;gap:8px;align-items:center;margin:8px 0 4px"><input type="checkbox" data-cpw> <span>להציג גם סיסמה ליד הברקוד</span></label>
<div class="hint" data-cpwn hidden style="color:#B3261E">הסיסמה תופיע בדף שנשלח ללקוח, ואפשר לראות אותה בכל מי שיש לו את הקישור.</div>
<div class="hint" data-cst></div></details>`;
before.parentNode.insertBefore(w,before);
const st=w.querySelector('[data-cst]'),pwc=w.querySelector('[data-cpw]'),note=w.querySelector('[data-cpwn]');
let busy=0,mine=false,chain=Promise.resolve();
const pushDemand=blk=>{chain=chain.then(async()=>{
const bw=S.q('#d2Wa'),bc=S.q('#d2Cp');
for(let t=0;t<40&&bw&&bw.disabled&&!mine;t++)await new Promise(r=>setTimeout(r,250));
mine=true;[bw,bc].forEach(b=>b&&(b.disabled=true));
try{await republish(ctx.recId,blk)}finally{mine=false;[bw,bc].forEach(b=>b&&(b.disabled=false))}});return chain};
const apply=async()=>{
const chosen=[...w.querySelectorAll('[data-cd]')].filter(c=>c.checked).map(c=>devs.find(o=>String(o.i)===c.dataset.cd)).filter(Boolean);
note.hidden=!pwc.checked;
const n=++busy;st.textContent='מעדכן…';
try{
const blk=await blockHtml(chosen,pwc.checked);
if(ctx.kind==='receipt'){sel={kind:'receipt',html:blk}}
else await pushDemand(blk);
if(n===busy)st.textContent=chosen.length?'הקוד יצורף לדף שנשלח.':'לא יצורף קוד.';
}catch(e){if(n===busy)st.textContent='לא הצלחתי להכין את הקוד ('+(e&&e.message==='noshare'?'הקישור עוד לא מוכן':'בדוק חיבור')+'). נסה שוב.'}};
w.querySelectorAll('input').forEach(i=>i.onchange=apply)}

/* ---- hooks into the existing sheets ---- */
const ctxB={book:''};
const ob=A.openBook;if(ob)A.openBook=function(id){ctxB.book=id;sel={kind:'receipt',html:''};return ob.apply(this,arguments)};
const demandRec=num=>A.all('mdoc').find(x=>x.d&&x.d.ownDemand&&String(x.d.num)===String(num));
const sh0=A.sheet;
A.sheet=function(id,ttl,body,wide){const S=sh0.apply(this,arguments);
try{
if(id==='rv'&&S&&S.q){const b=(A.bookDocs?A.bookDocs():[]).find(x=>x.id===ctxB.book);const bar=S.q('#rvPr');
if(bar)mount(S,bar.closest('.sheet-a'),{kind:'receipt',clientId:b&&b.d.clientId||''})}
if(id==='dm2'&&S&&S.q){const m=String(ttl).match(/\d+/);const r=m&&demandRec(m[0]);const bar=S.q('#d2Pr');
if(bar)mount(S,bar.closest('.sheet-a'),{kind:'demand',clientId:r?r.d.clientId:'',recId:r?r.id:''})}
if(id==='dm3'&&S&&S.qa){S.qa('[data-dm]').forEach(btn=>btn.addEventListener('click',()=>{
setTimeout(()=>{const x=A.recs.get(btn.dataset.dm);const bar=S.q('#d2Pr');if(x&&bar)mount(S,bar.closest('.sheet-a'),{kind:'demand',clientId:x.data.clientId||'',recId:btn.dataset.dm})},0)}))}
}catch(e){}
return S};
})();
