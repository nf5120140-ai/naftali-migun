/* דרישת תשלום מתוך הצעת מחיר: כפתור בראש ההצעה שפותח דרישה עם כל השורות; אפשר להוסיף ולשנות לפני ההפקה */
(function(){
const A=window.App;
const tr=v=>String(v==null?'':v).trim();
const r2=v=>Math.round((+v||0)*100)/100;
let pend=null,active=null;

function fill(S,items){
const add=S.q('#dmAdd');
for(let i=1;i<items.length;i++)add.click();
items.forEach((it,i)=>['desc','qty','price'].forEach(k=>{
const el=S.q(`[data-ii="${i}"][data-ik="${k}"]`);if(!el)return;
el.value=it[k];el.dispatchEvent(new Event('input',{bubbles:true}))}));
}
function discNote(S,disc){
const tot=S.q('#dmTot');if(!tot)return;
const box=document.createElement('div');box.className='hint';box.id='dmQDisc';
tot.after(box);
const upd=()=>{const t=A.num((tot.textContent||'').replace(/[^\d.\-]/g,''));
box.textContent=`הנחה מההצעה: ${A.money(disc)}. היא תופיע כשורה במסמך. סה"כ לתשלום אחרי הנחה: ${A.money(r2(t-disc))}`};
upd();new MutationObserver(upd).observe(tot,{childList:true,subtree:true,characterData:true});
}
function fromQuote(){
if(A.ed.dirty&&A.flush)A.flush();
const id=A.ed.id,D=A.ed.draft;if(!D)return;
const disc=r2(A.num(D.discount));
pend={quoteId:id,quoteNum:String(D.num||''),disc:disc>0?disc:0};
A.newDemand({clientId:D.clientId||'',name:tr(D.to),phone:tr(D.phone),desc:tr(D.title)||(D.num?'לפי הצעת מחיר '+D.num:'')});
}
const sh0=A.sheet;
A.sheet=function(sid){const S=sh0.apply(this,arguments);
if(sid==='dm'&&S&&S.q){const p=pend;pend=null;active=p?{p,ov:S.ov}:null;
if(p){setTimeout(()=>{try{
const R=A.recs.get(p.quoteId),L=(A.ed.id===p.quoteId&&A.ed.draft?A.ed.draft.lines:(R&&R.data.lines))||[];
const items=L.filter(l=>tr(l.name)).map(l=>({desc:tr(l.name),qty:String(A.num(l.qty)||1),price:String(r2(A.num(l.price)))}));
if(items.length)fill(S,items);
if(p.disc)discNote(S,p.disc);
const w=S.q('.rc-warn');if(w)w.insertAdjacentHTML('afterend',`<div class="hint" style="margin:6px 0">השורות הועתקו מהצעת מחיר ${A.esc?A.esc(p.quoteNum):p.quoteNum}. אפשר לשנות, למחוק ולהוסיף שורות עם "+ שורה".</div>`);
}catch(e){}},0)}
}
return S};
const sv0=A.saveRec;
A.saveRec=async function(id,data){
const ac=active;if(ac&&ac.ov&&document.body.contains(ac.ov)&&typeof id==='string'&&id.startsWith('md_deal_own')&&data&&data.ownDemand&&!data.quoteId){
const p=ac.p;active=null;data.quoteId=p.quoteId;data.quoteNum=p.quoteNum;
if(p.disc){data.items=(data.items||[]).concat([{name:'הנחה',qty:1,price:-p.disc,total:-p.disc}]);data.discount=p.disc;data.total=r2(Math.max(0,(+data.total||0)-p.disc));data.status=data.total>0?'open':'paid'}}
return sv0.apply(this,arguments)};

function addBtn(){
const id=A.ed&&A.ed.id;if(!id||!String(id).startsWith('q_'))return;
const s=document.getElementById('btnSend');if(!s||document.getElementById('btnQDm'))return;
const b=document.createElement('button');b.type='button';b.className='btn';b.id='btnQDm';b.textContent='דרישת תשלום';b.onclick=fromQuote;
s.after(b)}
new MutationObserver(addBtn).observe(document.body,{childList:true,subtree:true});addBtn();
})();
