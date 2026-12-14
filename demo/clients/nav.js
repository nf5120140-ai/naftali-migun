/* ניווט: תפריט צד עם קטגוריות ותתי-קטגוריות, שורת תתי-קטגוריות למעלה, ולובי עם סיכום והתראה על הוצאות לאישור */
(function(){
const A=window.App,{esc}=A;
const $=s=>document.querySelector(s);
const INCOME=new Set(['receipt','invrec','credit']),BILL=new Set(['deal','invoice']);
let cat='cust',sub='',page='',pend=0,popped=false,internal=false,lobTimer=null;

/* ---- navigation helpers (drive the existing views) ---- */
const tab=t=>{internal=true;try{A.setTab(t)}finally{internal=false}};
const filt=f=>{tab('money');const go=()=>{const b=document.querySelector('[data-mf="'+f+'"]');if(b){b.click();return true}return false};if(!go())setTimeout(go,600)};
const find=txt=>{const s=$('#search');if(!s)return;s.value=txt;s.dispatchEvent(new Event('input'))};
function rep(p){tab('money');const go=()=>{const b=$('#btnMRep');if(!b)return false;b.click();if(p){const c=document.querySelector('[data-r="'+p+'"]');if(c)c.click()}return true};if(!go())setTimeout(go,600)}

const CATS=[
{k:'cust',l:'לקוחות',def:0,subs:[
 {k:'clients',l:'כרטיס לקוחות',go:()=>tab('clients')}]}
];
const catOf=k=>CATS.find(c=>c.k===k);

function show(p){page=p;const app=$('#app'),np=$('#navpage');if(app)app.style.display=p?'none':'';if(np){np.hidden=!p;if(p==='lobby')drawLobby();else if(p==='rep')drawRep()}}
function go(ck,sk){
if(A.ed&&A.ed.dirty)A.flush();
const c=catOf(ck);if(!c)return;cat=ck;
if(c.page==='lobby'){sub='';show('lobby');chrome();loadPend();return}
let s=c.subs.find(x=>x.k===sk)||(c.page==='rep'?null:c.subs[c.def||0]);
sub=s?s.k:'';
show(c.page==='rep'?'rep':'');
if(s)s.go();
chrome()}
/* when other code switches tab (e.g. "new quote for client"), follow it */
function follow(t){page='';const app=$('#app'),np=$('#navpage');if(app)app.style.display='';if(np)np.hidden=true;
const m={clients:['cust','clients'],quotes:['cust','quotes'],suppliers:['exp','suppliers'],installs:['more','installs'],products:['more','products']}[t];
if(m){cat=m[0];sub=m[1]}else if(cat==='lobby'||cat==='more'||cat==='rep'){cat='cust';sub='open'}
chrome()}

/* ---- chrome: bottom/top bar, sub row, drawer ---- */
function badge(n){return n?`<span class="n">${n}</span>`:''}
function chrome(){
const bar=$('.nbar');if(bar)bar.querySelectorAll('[data-nc]').forEach(b=>{const on=b.dataset.nc===cat;b.classList.toggle('on',on);b.setAttribute('aria-selected',on);const bd=b.querySelector('.n');if(b.dataset.nc==='exp'){if(bd)bd.remove();if(pend)b.insertAdjacentHTML('beforeend',badge(pend))}});
const row=$('#nsub'),c=catOf(cat);
if(row){if(!c||!c.subs){row.hidden=true;row.innerHTML=''}else{row.hidden=false;row.innerHTML=`<span class="nsub-t">${esc(c.l)}</span>`+c.subs.map(s=>`<button type="button" class="chip${sub===s.k?' on':''}" data-ns="${s.k}">${esc(s.l)}${s.badge&&pend?` (${pend})`:''}</button>`).join('');
row.querySelectorAll('[data-ns]').forEach(b=>b.onclick=()=>go(cat,b.dataset.ns));const on=row.querySelector('.on');if(on&&on.scrollIntoView)on.scrollIntoView({inline:'center',block:'nearest'})}}
const dr=$('#ndr');if(dr&&!dr.hidden)drawer()}
function drawer(){
const bd=$('#ndrBody');if(!bd)return;
bd.innerHTML=CATS.map(c=>`<div class="ndr-c${cat===c.k?' on':''}"><button type="button" class="ndr-ct" data-dc="${c.k}">${esc(c.l)}${c.k==='exp'?badge(pend):''}</button>${c.subs?`<div class="ndr-s">${c.subs.map(s=>`<button type="button" class="ndr-si${cat===c.k&&sub===s.k?' on':''}" data-dc="${c.k}" data-ds="${s.k}">${esc(s.l)}${s.badge&&pend?` (${pend})`:''}</button>`).join('')}</div>`:''}</div>`).join('');
bd.querySelectorAll('[data-dc]').forEach(b=>b.onclick=()=>{closeDr();go(b.dataset.dc,b.dataset.ds)})}
function openDr(){const dr=$('#ndr');if(!dr)return;dr.hidden=false;drawer()}
function closeDr(){const dr=$('#ndr');if(dr)dr.hidden=true}

/* ---- lobby ---- */
const docs=()=>[...A.all('mdoc'),...(A.bookDocs?A.bookDocs():[])];
function stats(){
const now=A.today(),m0=now.slice(0,7)+'-01',y=now.slice(0,4);
const r={inM:0,inY:0,debt:0,debtN:0,exM:0,exY:0,exN:0};
for(const {d} of docs()){
 if(INCOME.has(d.type)){const t=A.num(d.total),dt=String(d.date||'');if(dt>=m0&&dt<=now)r.inM+=t;if(dt.slice(0,4)===y)r.inY+=t}
 if(BILL.has(d.type)&&d.status==='open'){r.debt+=A.num(d.openAmount)||A.num(d.total);r.debtN++}}
for(const c of A.all('client')){const b=A.balance(c.d);if(b.open>0.5){r.debt+=b.open;r.debtN++}}
for(const {d} of A.all('expense')){const a=A.num(d.amount),dt=String(d.date||'');if(dt>=m0&&dt<=now){r.exM+=a;r.exN++}if(dt.slice(0,4)===y)r.exY+=a}
return r}
function drawLobby(){
const np=$('#navpage');if(!np||page!=='lobby')return;
if(!A.loaded){np.innerHTML='<div class="empty">טוען מהענן…</div>';return}
const s=stats(),M=A.money;
np.innerHTML=`<div class="lb">
${pend?`<button type="button" class="lb-alert" id="lbPend"><b>${pend}</b><span>${pend===1?'הוצאה ממתינה':'הוצאות ממתינות'} לאישור</span><em>אשר עכשיו ›</em></button>`:''}
<div class="lb-cards">
<button type="button" class="lb-c${s.debt>0?' warn':''}" data-lg="cust:open"><small>חיובים פתוחים</small><b>${M(s.debt)}</b><span>${s.debtN} ${s.debtN===1?'חיוב':'חיובים'} פתוחים</span></button>
<button type="button" class="lb-c" data-lg="exp:approved"><small>הוצאות</small><b>${M(s.exM)}</b><span>החודש · השנה ${M(s.exY)}</span></button>
<button type="button" class="lb-c ok" data-lg="cust:receipts"><small>סך תקבולים</small><b>${M(s.inM)}</b><span>החודש · השנה ${M(s.inY)}</span></button>
</div></div>`;
np.querySelectorAll('[data-lg]').forEach(b=>b.onclick=()=>{const [c,k]=b.dataset.lg.split(':');go(c,k)});
const pb=$('#lbPend');if(pb)pb.onclick=()=>go('exp','pending')}
function drawRep(){
const np=$('#navpage');if(!np||page!=='rep')return;
const c=catOf('rep');
np.innerHTML=`<div class="lb"><div class="lb-cards">${c.subs.map(s=>`<button type="button" class="lb-c" data-rp="${s.k}"><small>דוחות</small><b style="font-size:1.1rem">${esc(s.l)}</b><span>לחץ לפתיחה</span></button>`).join('')}</div></div>`;
np.querySelectorAll('[data-rp]').forEach(b=>b.onclick=()=>go('rep',b.dataset.rp))}

/* pending approvals count + one-time popup */
async function loadPend(){
try{if(!A.db)return;const r=await A.db().from('migun_inbox').select('id',{count:'exact',head:true});const n=r.error?0:(r.count||0);
if(n!==pend){pend=n;chrome();if(page==='lobby')drawLobby()}
if(n>0&&!popped&&page==='lobby'){popped=true;popup()}}catch(e){}}
function popup(){
if($('#npop'))return;
const o=document.createElement('div');o.id='npop';o.className='npop';
o.innerHTML=`<div class="npop-b" role="dialog"><h3>יש ${pend===1?'הוצאה אחת':pend+' הוצאות'} לאישור</h3><p>${pend===1?'נשלחה':'נשלחו'} לבוט בטלגרם וממתינות שתאשר אותן.</p><div class="sheet-a"><button type="button" class="btn primary" id="npGo">אשר עכשיו</button><button type="button" class="btn" id="npLater">אחר כך</button></div></div>`;
document.body.appendChild(o);
const x=()=>o.remove();
o.onclick=e=>{if(e.target===o)x()};
$('#npLater').onclick=x;$('#npGo').onclick=()=>{x();go('exp','pending')}}

/* ---- install ---- */
const CSS=`
.tabs:not(.nbar){display:none!important}
#list .chips{display:none}
.nmenu{background:#fff;border:1px solid #D5DCE6;border-radius:12px;width:44px;height:44px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:none;color:var(--ink)}
.nmenu svg{width:22px;height:22px}
header.top{flex-wrap:nowrap}
header.top .brand{flex:1;min-width:0}
#nsub{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 10px;margin:0 0 4px;align-items:center;-webkit-overflow-scrolling:touch;scrollbar-width:none}
#nsub::-webkit-scrollbar{display:none}
#nsub[hidden]{display:none}
#nsub .nsub-t{font-weight:800;color:var(--ink);margin-inline-end:4px;white-space:nowrap}
#nsub .chip{white-space:nowrap;flex:none}
.ndr{position:fixed;inset:0;background:rgb(14 27 69/.45);z-index:60;display:flex;justify-content:flex-start}
.ndr[hidden]{display:none}
.ndr-p{background:#fff;width:min(320px,86vw);height:100%;overflow-y:auto;padding:0 0 24px;box-shadow:-8px 0 30px rgb(14 27 69/.2);animation:ndrIn .18s ease-out}
@keyframes ndrIn{from{transform:translateX(30px);opacity:.6}to{transform:none;opacity:1}}
.ndr-h{display:flex;justify-content:space-between;align-items:center;background:var(--accent-deep);color:#fff;padding:18px 18px calc(18px + 6px);border-radius:0 0 24px 24px;margin-bottom:10px}
.ndr-h b{font-size:1.2rem}
.ndr-h .icon-btn{background:transparent;color:#fff;border:0;font-size:1.1rem}
.ndr-c{padding:2px 12px}
.ndr-ct{width:100%;text-align:start;background:transparent;border:0;font:inherit;font-weight:800;font-size:1.02rem;color:var(--ink);padding:12px 10px;border-radius:12px;cursor:pointer;display:flex;justify-content:space-between;align-items:center}
.ndr-c.on>.ndr-ct{background:var(--accent-soft);color:var(--accent-deep)}
.ndr-t{padding:14px 12px 0;margin-top:10px;border-top:1px solid #E3E8EF}
.ndr .tools{display:grid!important;grid-template-columns:1fr 1fr;gap:8px}
.ndr .tools[hidden]{display:none!important}
.ndr .tools .btn{justify-content:center;width:100%;min-height:40px;padding:6px 8px;font-size:.88rem}
.ndr-s{display:flex;flex-direction:column;padding:0 14px 6px 0}
.ndr-si{text-align:start;background:transparent;border:0;font:inherit;color:var(--muted);padding:9px 12px;border-radius:10px;cursor:pointer;border-inline-start:2px solid #E3E8EF}
.ndr-si.on{color:var(--accent-deep);font-weight:800;border-inline-start-color:var(--accent)}
.ndr .n,.nbar .n{background:var(--danger);color:#fff;border-radius:999px;font-size:.72rem;font-weight:800;padding:1px 7px;min-width:20px;text-align:center;margin-inline-start:6px}
.nbar .tab{position:relative}
.nbar .tab .n{position:absolute;top:2px;inset-inline-end:14%;margin:0}
.lb{display:flex;flex-direction:column;gap:14px;padding:4px 0 8px}
.lb-alert{display:flex;align-items:center;gap:12px;background:var(--warn-soft);border:1.5px solid #E8B77C;color:#7A3F06;border-radius:16px;padding:14px 16px;font:inherit;cursor:pointer;text-align:start}
.lb-alert b{background:var(--danger);color:#fff;border-radius:999px;min-width:34px;height:34px;display:inline-flex;align-items:center;justify-content:center;font-size:1.1rem}
.lb-alert span{flex:1;font-weight:800}
.lb-alert em{font-style:normal;font-weight:800}
.lb-cards{display:grid;grid-template-columns:1fr;gap:12px}
@media (min-width:700px){.lb-cards{grid-template-columns:repeat(3,1fr)}}
.lb-c{display:flex;flex-direction:column;gap:4px;text-align:start;background:#fff;border:1px solid #E3E8EF;border-radius:18px;padding:18px;font:inherit;cursor:pointer;box-shadow:0 1px 2px rgb(14 27 69/.04);color:var(--ink)}
.lb-c small{color:var(--muted);font-weight:700;font-size:.9rem}
.lb-c b{font-size:1.7rem;font-family:var(--f-display)}
.lb-c span{color:var(--muted);font-size:.85rem}
.lb-c.warn b{color:var(--warn)}
.lb-c.ok b{color:var(--ok)}
.lb-c:hover{border-color:var(--accent)}
.npop{position:fixed;inset:0;background:rgb(14 27 69/.45);z-index:70;display:flex;align-items:center;justify-content:center;padding:20px}
.npop-b{background:#fff;border-radius:20px;padding:22px;max-width:360px;width:100%}
.npop-b h3{margin:0 0 6px;font-family:var(--f-display)}
.npop-b p{margin:0 0 14px;color:var(--muted)}
`;
function install(){
const main=$('#main');if(!main||!main.querySelector('[data-tab]')||main.querySelector('.nbar'))return;
if(!$('#navcss')){const s=document.createElement('style');s.id='navcss';s.textContent=CSS;document.head.appendChild(s)}
const bar=document.createElement('nav');bar.className='tabs nbar';bar.setAttribute('role','tablist');
const ICN={lobby:'⌂',cust:'☺',exp:'₪',rep:'▤',more:'⋯'};
bar.innerHTML=CATS.map(c=>`<button type="button" role="tab" class="tab" data-nc="${c.k}">${c.l}</button>`).join('');
main.insertBefore(bar,main.firstChild);
const row=document.createElement('div');row.id='nsub';row.hidden=true;main.insertBefore(row,bar.nextSibling);
const np=document.createElement('div');np.id='navpage';np.hidden=true;main.insertBefore(np,row.nextSibling);
bar.querySelectorAll('[data-nc]').forEach(b=>b.onclick=()=>go(b.dataset.nc));
if(!$('#ndr')){const d=document.createElement('div');d.id='ndr';d.className='ndr';d.hidden=true;
d.innerHTML='<div class="ndr-p" role="dialog" aria-label="תפריט"><div class="ndr-h"><b>תיק לקוחות</b><button type="button" class="icon-btn" id="ndrX" aria-label="סגור">✕</button></div><div id="ndrBody"></div><div class="ndr-t" id="ndrTools"></div></div>';
document.body.appendChild(d);d.onclick=e=>{if(e.target===d)closeDr()};$('#ndrX').onclick=closeDr;
const tl=$('#tools');if(tl)$('#ndrTools').appendChild(tl)}
if(!$('#nmenu')){const h=$('header.top');if(h){const b=document.createElement('button');b.type='button';b.id='nmenu';b.className='nmenu';b.setAttribute('aria-label','תפריט');b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';b.onclick=openDr;h.insertBefore(b,h.firstChild)}}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeDr()});
cat='cust';sub='';popped=true;
go('cust','clients');
clearInterval(lobTimer);lobTimer=setInterval(()=>{if(document.visibilityState==='visible')loadPend()},60000)}
const st0=A.setTab;A.setTab=function(t,k){const r=st0.apply(this,arguments);if(!internal&&$('.nbar'))follow(t);return r};
const rl0=A.renderList;A.renderList=function(){const r=rl0.apply(this,arguments);if(page==='lobby')drawLobby();return r};
new MutationObserver(()=>{const mb=$('#nmenu');if(mb)mb.hidden=!$('.nbar');install()}).observe($('#main'),{childList:true});
install();
})();
