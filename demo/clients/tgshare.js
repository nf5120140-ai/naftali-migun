/* שליחת הצעת מחיר בטלגרם: כפתור נוסף ליד הוואטסאפ. משתמש בקישור שנוצר בכפתור "העתק קישור" ופותח את חלון השיתוף של טלגרם. */
(function(){
const A=window.App;if(!A)return;
let pend=null,tmr;
const tr=v=>String(v==null?'':v).trim();
function text(){
const D=A.ed&&A.ed.draft||{};let biz='';try{const C=A.cfg();biz=C.biz.name+(C.biz.phone?' · '+C.biz.phone:'')}catch(e){}
return[`שלום${tr(D.to)?' '+tr(D.to):''},`,`מצורפת הצעת מחיר${D.num?" מס' "+D.num:''}${tr(D.title)?' – '+tr(D.title):''}.`,'לצפייה ולאישור ההצעה:'].join('\n')+(biz?'\n\n'+biz:'')}
const origCopy=A.copy;
A.copy=function(u){
if(!pend)return origCopy.apply(this,arguments);
const w=pend;pend=null;clearTimeout(tmr);
const t='https://t.me/share/url?url='+encodeURIComponent(u)+'&text='+encodeURIComponent(text());
if(w&&!w.closed)w.location.href=t;else A.openUrl(t)};
function mount(){
document.querySelectorAll('.send-a').forEach(box=>{
if(box.querySelector('[data-tg]'))return;
const wa=box.querySelector('[data-s="wa"]'),cp=box.querySelector('[data-s="copy"]');if(!wa||!cp)return;
const b=document.createElement('button');b.type='button';b.className='btn';b.dataset.tg='1';b.textContent='שלח בטלגרם';
b.onclick=()=>{if(pend)return;pend=window.open('about:blank','_blank')||{closed:true};
clearTimeout(tmr);tmr=setTimeout(()=>{if(pend){try{pend.close()}catch(e){}pend=null}},20000);
cp.click()};
wa.after(b)})}
new MutationObserver(mount).observe(document.body,{childList:true,subtree:true});mount();
})();
