/* דרישות חובה נוספות בהפקת קבלה: פרטי התשלום לפי אמצעי התשלום, כתובת המשלם ומהות התקבול.
   (הוראות מס הכנסה (ניהול פנקסי חשבונות), סעיף 5: שם ומען המשלם, מהות התקבול, ובצ'ק מספר, בנק, סניף וזמן פירעון.) */
(function(){
const tr=v=>String(v==null?'':v).trim();
const dig=v=>/^\d+$/.test(tr(v));
/* העברה בנקאית: שלוש שורות במסך (בנק, סניף, חשבון), נשמרות יחד בשדה "בנק" הקיים בצורה: בנק · סניף 123 · חשבון 456 */
const SEP=' · ';
function parseBank(s){const o={bank:'',branch:'',branchName:'',account:''};tr(s).split(SEP).forEach(x=>{x=tr(x);if(!x)return;
if(/^סניף\s*/.test(x)){const r=tr(x.replace(/^סניף\s*/,''));const m=r.match(/^(\d+)\s*(?:\((.*)\))?$/);if(m){o.branch=m[1];o.branchName=tr(m[2]||'')}else o.branch=r}
else if(/^חשבון\s*/.test(x))o.account=tr(x.replace(/^חשבון\s*/,''));else if(!o.bank)o.bank=x});return o}
function packBank(o){return[tr(o.bank),tr(o.branch)&&'סניף '+tr(o.branch)+(tr(o.branchName)?' ('+tr(o.branchName)+')':''),tr(o.account)&&'חשבון '+tr(o.account)].filter(Boolean).join(SEP)}
function validate(c){
if(!tr(c.desc))return 'חסר "עבור": על מה התקבל התשלום.';
const nonCash=c.pays.some(p=>p.method!=='cash');
if(nonCash&&!tr(c.address))return 'חסרה כתובת המשלם. בקבלה על תשלום שאינו במזומן חובה לציין שם וכתובת.';
for(let i=0;i<c.pays.length;i++){const p=c.pays[i],n='אמצעי תשלום '+(i+1)+': ';
if(p.method==='cheque'){
if(!tr(p.due))return n+"חסר תאריך פירעון של הצ'ק.";
if(tr(p.chequeNum).length<4)return n+"מספר צ'ק קצר מדי.";
}
if(p.method==='transfer'){
const b=parseBank(p.bank);
if(!b.bank)return n+'חסר הבנק של המשלם.';
if(!dig(b.branch))return n+'חסר סניף של המשלם (ספרות בלבד).';
if(!dig(b.account))return n+'חסר מספר חשבון של המשלם (ספרות בלבד).';
if(!tr(p.ref))return n+'חסרה אסמכתא של ההעברה.';
}
if(p.method==='card'){
if(!/^\d{4}$/.test(tr(p.last4)))return n+'חסרות 4 הספרות האחרונות של הכרטיס.';
if(!tr(p.brand))return n+'חסר סוג הכרטיס (ויזה, מאסטרקארד, ישראכרט…).';
if(p.cardType==='2'&&!(dig(p.installments)&&+p.installments>=2))return n+'בעסקת תשלומים צריך מספר תשלומים (2 ומעלה).';
}
if(p.method==='app'){
if(!tr(p.app))return n+'חסר שם האפליקציה (ביט / פייבוקס).';
if(!tr(p.ref))return n+'חסר מספר העסקה.';
}
if(p.method==='other'&&!tr(p.desc))return n+'חסר פירוט אמצעי התשלום.';
}
return '';
}
function collect(){
const g=id=>{const e=document.getElementById(id);return e?e.value:''};
const pays=[...document.querySelectorAll('#rcPays .rc-pay')].map(row=>{const o={};row.querySelectorAll('[data-pk]').forEach(el=>{o[el.dataset.pk]=el.value});return o});
return{desc:g('rcDesc'),address:g('rcA'),pays};
}
document.addEventListener('click',e=>{
const b=e.target.closest&&e.target.closest('#rcGo');if(!b)return;
const err=validate(collect());
if(err){e.stopImmediatePropagation();e.preventDefault();const E=document.getElementById('rcE');if(E)E.textContent=err}
},true);
const STAR={ref:{transfer:1,app:1},due:{cheque:1},last4:{card:1},brand:{card:1},installments:{card:1},app:{app:1}};
/* בנקים בישראל: מספר ושם מסונכרנים. מקלידים מספר או שם ומקבלים "שם (מספר)" */
const BANKS=[[4,'יהב'],[9,'בנק הדואר'],[10,'לאומי'],[11,'דיסקונט'],[12,'הפועלים'],[13,'איגוד'],[14,'אוצר החייל'],[17,'מרכנתיל דיסקונט'],[20,'מזרחי טפחות'],[22,'סיטיבנק'],[23,'HSBC'],[26,'יובנק'],[31,'הבינלאומי'],[34,'הערבי הישראלי'],[46,'מסד'],[52,'פאגי'],[54,'ירושלים'],[68,'דקסיה'],[99,'בנק ישראל']];
const label=b=>b[1]+' ('+b[0]+')';
function normBank(v){v=tr(v);if(!v)return v;
const m=v.match(/\((\d{1,3})\)\s*$/);if(m){const f=BANKS.find(b=>b[0]===+m[1]);return f?label(f):v}
if(/^\d{1,3}$/.test(v)){const f=BANKS.find(b=>b[0]===+v);return f?label(f):v}
const nv=v.replace(/^בנק\s+/,'');const f=BANKS.find(b=>b[1]===nv)||BANKS.find(b=>b[1].includes(nv)&&nv.length>=3)||(/^לאומי|^הפועלים|^מזרחי|^דיסקונט/.test(nv)?BANKS.find(b=>nv.startsWith(b[1].split(' ')[0])):null);
return f?label(f):v}
function ensureDl(){if(document.getElementById('rcBankDl'))return;const d=document.createElement('datalist');d.id='rcBankDl';d.innerHTML=BANKS.map(b=>'<option value="'+label(b)+'"></option>').join('');document.body.appendChild(d)}
const esc=t=>String(t).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
let BR=null,BRP=null;
const loadBR=()=>BR?Promise.resolve(BR):(BRP||(BRP=fetch('/branches.json').then(r=>r.json()).then(j=>{BR=j;return j}).catch(()=>{BRP=null;return null})));
function splitBank(l,inp){ensureDl();
const cur=parseBank(inp.value);
l.style.display='none';
const sync=()=>{inp.value=packBank(cur);inp.dispatchEvent(new Event('input',{bubbles:true}))};
const mk=(lab,im)=>{const w=document.createElement('label');w.className='f';w.appendChild(document.createTextNode(lab+' *'));
const x=document.createElement('input');if(im){x.setAttribute('inputmode','numeric');x.className='mono'}w.appendChild(x);return[w,x]};
const [wa,xa]=mk('בנק (שם או מספר)',0),[wb,xb]=mk('סניף (מספר או שם)',0),[wc,xc]=mk('מספר חשבון',1);
xa.setAttribute('list','rcBankDl');xa.setAttribute('autocomplete','off');xb.setAttribute('autocomplete','off');
xa.value=cur.bank;xb.value=cur.branch?cur.branch+(cur.branchName?' - '+cur.branchName:''):'';xc.value=cur.account;
const code=()=>{const m=cur.bank.match(/\((\d+)\)\s*$/);return m?m[1]:''};
const list=()=>(BR&&BR[code()])||null;
const fillDl=()=>{xb.removeAttribute('list');const c=code();if(!BR||!BR[c])return;const id='rcBr_'+c;
if(!document.getElementById(id)){const d=document.createElement('datalist');d.id=id;d.innerHTML=Object.entries(BR[c]).sort((p,q)=>p[0]-q[0]).map(([k,v])=>'<option value="'+esc(k+' - '+v)+'"></option>').join('');document.body.appendChild(d)}
xb.setAttribute('list',id)};
const resolve=()=>{const L=list();const v=tr(xb.value);let num=(v.match(/^\d+/)||[''])[0];
if(!num&&v&&L){const hit=Object.entries(L).filter(([k,n])=>n.includes(v));if(hit.length===1)num=hit[0][0]}
cur.branch=num;cur.branchName=(num&&L&&L[String(+num)])||'';
if(num)xb.value=num+(cur.branchName?' - '+cur.branchName:'');
sync()};
xa.addEventListener('input',()=>{cur.bank=xa.value;sync()});
xa.addEventListener('change',()=>{const n=normBank(xa.value);xa.value=n;cur.bank=n;fillDl();if(tr(xb.value))resolve();else sync()});
xb.addEventListener('input',()=>{cur.branch=(tr(xb.value).match(/^\d+/)||[''])[0];cur.branchName='';sync()});
xb.addEventListener('change',resolve);
xc.addEventListener('input',()=>{cur.account=xc.value;sync()});
l.after(wa);wa.after(wb);wb.after(wc);
loadBR().then(()=>{fillDl();if(cur.branch)resolve()});
}
function mark(){
document.querySelectorAll('#rcPays .rc-pay').forEach(row=>{
const m=row.querySelector('[data-pk="method"]');const method=m&&m.value;
row.querySelectorAll('label.f').forEach(l=>{const inp=l.querySelector('[data-pk]');if(!inp)return;const k=inp.dataset.pk;
if(l.dataset.rq)return;
if(method==='transfer'&&k==='bank'){l.dataset.rq=1;splitBank(l,inp);return}
if(STAR[k]&&STAR[k][method]){l.firstChild.textContent=l.firstChild.textContent.replace(/\s*\*?$/,'')+' *';l.dataset.rq=1}});
});
const a=document.getElementById('rcA');if(a&&a.parentNode&&!a.parentNode.dataset.rq){a.parentNode.dataset.rq=1;a.parentNode.firstChild.textContent='כתובת (חובה אם לא במזומן)'}
const d=document.getElementById('rcDesc');if(d&&d.parentNode&&!d.parentNode.dataset.rq){d.parentNode.dataset.rq=1;d.parentNode.firstChild.textContent='עבור *'}
}
new MutationObserver(mark).observe(document.body,{childList:true,subtree:true});
window.__rcReq={validate,parseBank,packBank,normBank};
})();
