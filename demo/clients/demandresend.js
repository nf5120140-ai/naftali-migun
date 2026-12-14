/* שליחה חוזרת של דרישת תשלום שכבר הופקה: כפתור "שלח שוב" בדף הדרישה (וואטסאפ, טלגרם, SMS, שיתוף מהטלפון, העתקה) */
(function(){
const A=window.App,esc=A.esc||(s=>String(s));
const tr=v=>String(v==null?'':v).trim();
const waPhone=p=>{let d=String(p||'').replace(/\D/g,'');if(!d)return '';if(d.startsWith('00'))d=d.slice(2);if(d.startsWith('0'))d='972'+d.slice(1);return d};
function biz(){const B=(A.booksCfg&&A.booksCfg())||{},C=(A.cfg&&A.cfg().biz)||{};return{name:B.trade||B.name||C.name||'',phone:B.phone||C.phone||''}}
const linkOf=d=>d&&d.share&&d.share.id&&d.share.k?`${location.origin}/q#${d.share.id}.${d.share.k}`:'';
function text(d,url){const B=biz();
const L=[`שלום ${d.client||''},`,`תזכורת: דרישת תשלום מס' ${d.num} על סך ${A.money(d.total)}${d.title?' עבור '+d.title:''}.`];
if(d.due)L.push('לתשלום עד '+A.fmtDate(d.due)+'.');
if(url)L.push('לצפייה בדרישה: '+url);else if(tr(d.notes2))L.push('',d.notes2);
L.push('תודה,',`${B.name}${B.phone?' · '+B.phone:''}`);
return L.join('\n')}
function open(id){
const r=A.recs.get(id);if(!r)return;const d=r.data,url=linkOf(d);
const canShare=!!navigator.share;
const S=A.sheet('dmr',`שליחה חוזרת · דרישת תשלום ${esc(d.num)}`,`
<div class="hint">${esc(d.client||'')} · ${A.money(d.total)}${d.status==='open'?'':' · שולם'}</div>
<label class="f">טלפון<input id="drP" class="mono" type="tel" dir="ltr" value="${esc(tr(d.phone))}"></label>
<label class="f">ההודעה (אפשר לערוך)<textarea id="drT" rows="7">${esc(text(d,url))}</textarea></label>
${url?'':'<div class="hint">לדרישה הזו אין קישור לצפייה, לכן נשלחת הודעה בלי קישור. אפשר לצרף PDF דרך "דרישות שהפקתי".</div>'}
<div class="sheet-a" style="flex-wrap:wrap">
<button type="button" class="btn wa" id="drWa">וואטסאפ</button>
${canShare?'<button type="button" class="btn primary" id="drSh">שיתוף מהטלפון</button>':''}
<button type="button" class="btn" id="drSms">SMS</button>
<button type="button" class="btn" id="drTg">טלגרם</button>
<button type="button" class="btn" id="drCp">העתק הודעה</button>
</div><div class="hint" id="drSt"></div>`);
if(!S)return;
const msg=()=>S.q('#drT').value,ph=()=>tr(S.q('#drP').value);
S.q('#drWa').onclick=()=>A.openUrl('https://wa.me/'+waPhone(ph())+'?text='+encodeURIComponent(msg()));
S.q('#drSms').onclick=()=>{location.href='sms:'+ph().replace(/[^\d+]/g,'')+'?body='+encodeURIComponent(msg())};
S.q('#drTg').onclick=()=>A.openUrl('https://t.me/share/url?url='+encodeURIComponent(url||' ')+'&text='+encodeURIComponent(url?msg().replace('לצפייה בדרישה: '+url+'\n','').replace(url,'').trim():msg()));
S.q('#drCp').onclick=()=>A.copy(msg());
const sh=S.q('#drSh');if(sh)sh.onclick=async()=>{try{await navigator.share({title:'דרישת תשלום '+d.num,text:msg()})}catch(e){if(e&&e.name!=='AbortError')S.q('#drSt').textContent='השיתוף לא הצליח. אפשר להעתיק את ההודעה.'}};
}
A.resendDemand=open;
function addBtn(){
const id=A.ed&&A.ed.id;if(!id||!String(id).startsWith('md_deal_own'))return;
const r=A.recs.get(id);if(!r||!r.data||!r.data.ownDemand)return;
const h=document.querySelector('.file-head');if(!h||h.querySelector('#btnDmRe'))return;
const b=document.createElement('button');b.type='button';b.className='btn primary';b.id='btnDmRe';b.textContent='שלח שוב';b.onclick=()=>open(id);
const sv=h.querySelector('#saved');if(sv)h.insertBefore(b,sv);else h.appendChild(b)}
new MutationObserver(addBtn).observe(document.body,{childList:true,subtree:true});addBtn();
/* גם ברשימת "דרישות שהפקתי": כפתור שליחה חוזרת לכל דרישה שנבחרה */
const sh0=A.sheet;
A.sheet=function(sid){const S=sh0.apply(this,arguments);
if(sid==='dm3'&&S&&S.qa){S.qa('[data-dm]').forEach(b=>b.addEventListener('click',()=>setTimeout(()=>{
const box=S.q('#dm3A'),bar=box&&box.querySelector('.sheet-a');if(!bar||bar.querySelector('#drOpen'))return;
const x=document.createElement('button');x.type='button';x.className='btn';x.id='drOpen';x.textContent='שלח שוב (SMS / טלגרם / שיתוף)';x.onclick=()=>open(b.dataset.dm);bar.appendChild(x)},0)))}
return S};
})();
