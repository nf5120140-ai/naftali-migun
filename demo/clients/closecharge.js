/* סגירת חיוב פתוח כשמופקת קבלה: בוחרים "על חשבון" בטופס הקבלה, ואחרי ההפקה החיוב נסגר (או יורד ממנו הסכום ששולם). */
(function(){
const A=window.App;if(!A)return;
const tr=v=>String(v==null?'':v).trim();
const BILL=new Set(['deal','invoice']);
const DT={deal:'חשבון עסקה',invoice:'חשבונית מס'};
let pre='',pending=null;
const openDocs=name=>{
const n=A.norm(name);if(!n)return[];
const cl=A.all('client').find(c=>A.norm(A.clientName(c.d))===n);
const out=[];
for(const [id,r] of A.recs){const d=r.data;if(!d||!BILL.has(d.type)||d.status!=='open')continue;
if((cl&&d.clientId===cl.id)||(!d.clientId&&A.norm(d.client)===n))out.push({id,d})}
return out.sort((a,b)=>String(b.d.date).localeCompare(String(a.d.date)))};
const amt=d=>A.num(d.openAmount)||A.num(d.total);
const label=x=>(DT[x.d.type]||'חיוב')+' '+x.d.num+(x.d.date?' · '+A.fmtDate(x.d.date):'')+' · '+A.money(amt(x.d))+(x.d.title?' · '+x.d.title:'');
function fill(){
const sel=document.getElementById('rcFor');if(!sel)return;
const nm=(document.getElementById('rcN')||{}).value;const docs=openDocs(nm);const keep=sel.value;
sel.innerHTML='<option value="">לא על חיוב קיים</option>'+docs.map(x=>'<option value="'+x.id+'">'+label(x).replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</option>').join('');
if(keep&&docs.some(x=>x.id===keep))sel.value=keep;else if(docs.length===1)sel.value=docs[0].id;
sel.parentNode.hidden=!docs.length}
function mount(){
if(pre)return;
const n=document.getElementById('rcN');if(!n||document.getElementById('rcFor'))return;
const sec=n.closest('.sec');if(!sec)return;
const w=document.createElement('label');w.className='f';w.style.cssText='display:block;margin-top:10px';w.hidden=true;
w.appendChild(document.createTextNode('על חשבון (סוגר את החיוב אחרי ההפקה)'));
const s=document.createElement('select');s.id='rcFor';w.appendChild(s);sec.appendChild(w);
n.addEventListener('input',fill);n.addEventListener('change',fill);fill()}
new MutationObserver(mount).observe(document.body,{childList:true,subtree:true});
const origNew=A.newReceipt;
if(origNew)A.newReceipt=function(o){pre=(o&&o.fromDoc)||'';pending=null;return origNew.apply(this,arguments)};
document.addEventListener('click',e=>{
const b=e.target.closest&&e.target.closest('#rcGo');if(!b)return;
const s=document.getElementById('rcFor');
if(!s||!s.value){pending=null;return}
let sum=0;document.querySelectorAll('#rcPays [data-pk="amount"]').forEach(i=>{sum+=A.num(i.value)});
pending={id:s.value,paid:Math.round(sum*100)/100}},true);
const origToast=A.toast;
A.toast=function(m){
const r=origToast.apply(this,arguments);
const mm=/^הופקה קבלה\s+(\S+)/.exec(String(m));
if(mm&&pending){const p=pending;pending=null;close(p,mm[1])}
return r};
async function close(p,num){
try{const rec=A.recs.get(p.id);if(!rec)return;const md=structuredClone(rec.data);const open=amt(md);
if(p.paid>=open-0.005){md.status='paid';md.openAmount=0;md.paidBy=String(num)}
else{md.status='open';md.openAmount=Math.round((open-p.paid)*100)/100;md.paidBy=''}
md.statusManual=true;
await A.saveRec(p.id,md);
if(A.ed&&A.ed.id===p.id)A.ed.draft=structuredClone(md);
A.renderList();A.renderDetail()}catch(e){origToast.call(A,'הקבלה הופקה, אבל סגירת החיוב נכשלה. אפשר לסמן "שולם" ידנית.')}}
})();
