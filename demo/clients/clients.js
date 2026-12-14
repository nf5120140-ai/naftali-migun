(function(){
const A=window.App,{$,esc,ICON}=A;
const tr=v=>String(v??'').trim();

/* ---------- client data ---------- */
A.clientName=d=>tr(d.bizName)||[tr(d.firstName),tr(d.lastName)].filter(Boolean).join(' ')||tr(d.owner)||'ללא שם';
A.personName=d=>[tr(d.firstName),tr(d.lastName)].filter(Boolean).join(' ')||tr(d.owner);
A.nextClientCode=()=>{let m=1000;for(const {d} of A.all('client')){const n=parseInt(d.code,10);if(n>m)m=n}return String(m+1)};
function normalize(d){
if(!d.firstName&&!d.lastName&&d.owner){const p=tr(d.owner).split(/\s+/);d.firstName=p.shift()||'';d.lastName=p.join(' ')}
['firstName','lastName','bizName','hp','code','phone','address','externalIp','internalIp','serverAddr','installNotes'].forEach(k=>{if(d[k]==null)d[k]=''});
d.equipment=(d.equipment||[]).map(x=>({product:x.product||'',productId:x.productId||'',type:x.type||'',model:x.model||'',location:x.location||'',code:x.code||'',barcode:x.barcode||'',date:x.date||'',address:x.address||'',ip:x.ip||'',ext:x.ext||'',ports:Array.isArray(x.ports)?x.ports.map(p=>({port:p.port||'',extPort:p.extPort||'',desc:p.desc||''})):[],user:x.user||'',pass:x.pass||'',user2:x.user2||'',pass2:x.pass2||'',notes:x.notes||'',cloud:x.cloud||'',cloudPass:x.cloudPass||'',cloudNote:x.cloudNote||'',cloud2:x.cloud2||'',cloudPass2:x.cloudPass2||'',cloudNote2:x.cloudNote2||'',site:x.site||'',ctrl:x.ctrl||''}));
(d.cameras||[]).forEach(c=>d.equipment.push({product:'',type:'מצלמה',model:'',location:c.name||'',code:'',barcode:'',date:'',address:'',ip:c.ip||'',ext:'',ports:c.port?[{port:c.port,extPort:'',desc:''}]:[],user:'',pass:'',notes:c.notes||''}));
(d.creds||[]).forEach(c=>d.equipment.push({product:'',type:c.system||'',model:'',location:'',code:'',barcode:'',date:'',address:'',ip:'',ext:'',ports:[],user:c.user||'',pass:c.pass||'',notes:''}));
if((d.ports||[]).length)d.equipment.push({product:'',type:'ראוטר',model:'',location:'',code:'',barcode:'',date:'',address:'',ip:d.internalIp||'',ext:'',ports:d.ports.map(p=>({port:p.port||'',extPort:'',desc:[p.to?'→ '+p.to:'',p.purpose||''].filter(Boolean).join(' ')})),user:'',pass:'',notes:''});
delete d.cameras;delete d.creds;delete d.ports;
d.payments=d.payments||[];
return d;
}
A.normalizeClient=normalize;
A.newDevice=cl=>({product:'',productId:'',type:'',model:'',location:'',code:'',barcode:'',date:A.today(),address:'',ip:'',ext:'',ports:[{port:'',extPort:'',desc:''}],user:'',pass:'',user2:'',pass2:'',notes:'',cloud:'',cloudPass:'',cloudNote:'',cloud2:'',cloudPass2:'',cloudNote2:'',ctrl:'',site:(cl&&cl.equipment&&cl.equipment.length?cl.equipment[cl.equipment.length-1].site:'')||''});
const balance=A.balance=c=>{let t=0,p=0;(c.payments||[]).forEach(x=>{const a=A.num(x.amount);t+=a;if(x.paid)p+=a});return{t,p,open:t-p}};
const devTitle=d=>[tr(d.product)||tr(d.type),tr(d.location)].filter(Boolean).join(' · ')||'פריט חדש';
A.devTitle=devTitle;

/* ---------- addresses ---------- */
const mkUrl=A.mkUrl=(host,port)=>{
let h=tr(host);if(!h)return '';
let sch='';const m=h.match(/^(https?):\/\//i);if(m){sch=m[1].toLowerCase();h=h.slice(m[0].length)}
const mm=h.match(/^([^\/:\s]+)(?::(\d{1,5}))?(\/\S*)?$/);if(!mm)return '';
let p=tr(port);if(!/^\d{1,5}$/.test(p))p=mm[2]||'';
if(!sch)sch=(p==='443'||p==='8443')?'https':'http';
return sch+'://'+mm[1]+(p?':'+p:'')+(mm[3]||'');
};
const devLinks=A.devLinks=(d,cl)=>{
cl=cl||A.ed.draft||{};const out=[];if(tr(d.ctrl)){const cu=mkUrl(d.ctrl);if(cu)out.push({u:cu,w:'ctl',t:''})}
const ps=(d.ports||[]).filter(p=>tr(p.port)||tr(p.extPort));
if(tr(d.ip)){const ip=ps.filter(p=>tr(p.port)||tr(p.extPort));if(ip.length)ip.forEach(p=>out.push({u:mkUrl(d.ip,tr(p.extPort)||p.port),w:'in',t:p.desc}));else out.push({u:mkUrl(d.ip),w:'in',t:''})}
const own=tr(d.ext),host=own||tr(cl.externalIp);
if(host)ps.forEach(p=>{const ep=tr(p.extPort)||(own?tr(p.port):'');if(ep)out.push({u:mkUrl(host,ep),w:'out',t:p.desc})});
if(own&&!ps.length)out.push({u:mkUrl(own),w:'out',t:''});
return out.filter(x=>x.u);
};
const chip=x=>`<a class="addr${x.w==='out'?' ext':''}" href="${esc(x.u)}" target="_blank" rel="noopener">${ICON.open}<small class="w">${x.w==='ctl'?'בקר':x.w==='out'?'מבחוץ':'ברשת'}</small><span class="mono">${esc(x.u.replace(/^https?:\/\//,''))}</span>${x.t?`<small>${esc(x.t)}</small>`:''}</a>`;
A.chip=chip;
function linksHtml(d){const ls=devLinks(d);return ls.length?ls.map(chip).join(''):'<span class="hint">מלא כתובת IP ופורט HTTP, או כתובת בקר, וכאן יופיע כפתור פתיחה.</span>'}
function refreshLinks(i){const D=A.ed.draft;const idx=i==null?D.equipment.map((_,k)=>k):[i];idx.forEach(k=>{const L=$('#links_'+k);if(L)L.innerHTML=linksHtml(D.equipment[k])})}

/* ---------- installations (flat, across clients) ---------- */
A.installations=()=>{const out=[];for(const {id,d} of A.all('client')){normalize(d);d.equipment.forEach((x,i)=>out.push({cid:id,i,c:d,x}))}return out};
A.findProduct=(o)=>{const ps=A.all('product');const n=A.norm;
if(o.id){const p=ps.find(p=>p.id===o.id);if(p)return p}
if(tr(o.barcode)){const p=ps.find(p=>n(p.d.barcode)===n(o.barcode));if(p)return p}
if(tr(o.code)){const p=ps.find(p=>n(p.d.code)===n(o.code));if(p)return p}
if(tr(o.name)){const p=ps.find(p=>n(p.d.name)===n(o.name));if(p)return p}
return null};

/* ---------- summary for the client ---------- */
const waPhone=p=>{let d=String(p||'').replace(/\D/g,'');if(!d)return '';if(d.startsWith('00'))d=d.slice(2);if(d.startsWith('0'))d='972'+d.slice(1);return d};
function summaryText(d,o){
const L=[],nl=()=>L.push('');
const who=tr(d.firstName)||A.personName(d);
L.push(`שלום${who?' '+who:''},`);
L.push(`מצורף סיכום מערכת האבטחה${tr(d.bizName)?' ב'+tr(d.bizName):''}.`);
if(tr(d.code))L.push('קוד לקוח: '+tr(d.code));
if(tr(d.address))L.push('כתובת: '+tr(d.address));
const net=[['IP חיצוני / DDNS',d.externalIp],['IP פנימי (ראוטר)',d.internalIp],['כתובת שרת',d.serverAddr]].filter(x=>tr(x[1]));
if(net.length){nl();L.push('*רשת וגישה מרחוק*');net.forEach(([a,b])=>L.push(`${a}: ${tr(b)}`))}
const eq=(d.equipment||[]).filter(x=>x.product||x.type||x.model||x.ip||x.location||x.user||x.pass||x.user2||x.pass2);
if(eq.length){nl();L.push('*ציוד מותקן*');eq.forEach((x,i)=>{
if(i)nl();
L.push(`${i+1}. ${devTitle(x)}`);
if(x.site)L.push('   אתר: '+x.site);
if(x.model)L.push('   דגם: '+x.model);
if(x.ctrl)L.push('   כתובת בקר: '+x.ctrl);
if(x.code)L.push('   קוד מוצר: '+x.code);
if(x.date)L.push('   הותקן: '+A.fmtDate(x.date));
if(tr(x.address)&&tr(x.address)!==tr(d.address))L.push('   כתובת התקנה: '+x.address);
const ps=(x.ports||[]).filter(p=>tr(p.port));
const ls=devLinks(x,d);
if(ls.length)ls.forEach(l=>L.push(`   ${l.w==='out'?'כתובת מבחוץ':'כתובת ברשת המקומית'}: ${l.u}${l.t?' ('+l.t+')':''}`));
else if(ps.length)L.push('   פורטים: '+ps.map(p=>p.port+(p.desc?' ('+p.desc+')':'')).join(', '));
if(x.user)L.push('   משתמש: '+x.user);
if(o.pass&&x.pass)L.push('   סיסמה: '+x.pass);
if(o.u2!==false&&x.user2)L.push('   משתמש 2: '+x.user2);
if(o.u2!==false&&o.pass&&x.pass2)L.push('   סיסמה 2: '+x.pass2);
if(x.notes)L.push('   הערות: '+x.notes);
})}
if(o.notes&&tr(d.installNotes)){nl();L.push('*פירוט ההתקנה*');L.push(tr(d.installNotes))}
if(o.pay){const b=balance(d);if(b.t){nl();L.push('*תשלומים*');L.push('סה״כ: '+A.money(b.t));L.push('שולם: '+A.money(b.p));if(b.open>0)L.push('יתרה לתשלום: '+A.money(b.open))}}
nl();L.push('לכל שאלה אני כאן,');L.push('נפתלי מיגון');
return L.join('\n');
}
A.summaryText=summaryText;
function openSummary(){
const D=A.ed.draft;if(A.ed.dirty)A.flush();
const ov=document.createElement('div');ov.className='ov';
ov.innerHTML=`<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sumT">
<div class="sheet-h"><h3 id="sumT">סיכום ללקוח</h3><button type="button" class="icon-btn" id="sumX" aria-label="סגור">${ICON.x}</button></div>
<div class="opts"><label><input type="checkbox" id="oPass" checked> סיסמאות</label>${(D.equipment||[]).some(x=>x.user2||x.pass2)?'<label><input type="checkbox" id="oU2" checked> משתמש 2</label>':''}<label><input type="checkbox" id="oNotes"> פירוט התקנה</label><label><input type="checkbox" id="oPay"> תשלומים</label></div>
<textarea id="sumTxt" rows="14"></textarea>
<div class="hint">אפשר לערוך את הטקסט לפני השליחה. הסיסמאות נשלחות כטקסט רגיל, אז שלח רק לבעל המקום.</div>
<div class="sheet-a"><button type="button" class="btn wa" id="sumWa">${ICON.send} שלח בוואטסאפ${waPhone(D.phone)?'':' (בחירת איש קשר)'}</button>${navigator.share?'<button type="button" class="btn" id="sumShare">שתף…</button>':''}<button type="button" class="btn" id="sumCopy">${ICON.copy} העתק</button></div></div>`;
document.body.appendChild(ov);
const t=ov.querySelector('#sumTxt');
const gen=()=>{t.value=summaryText(D,{pass:ov.querySelector('#oPass').checked,notes:ov.querySelector('#oNotes').checked,pay:ov.querySelector('#oPay').checked,u2:!ov.querySelector('#oU2')||ov.querySelector('#oU2').checked})};
gen();ov.querySelectorAll('.opts input').forEach(c=>c.onchange=gen);
const onKey=e=>{if(e.key==='Escape')close()};const close=()=>{ov.remove();document.removeEventListener('keydown',onKey)};
document.addEventListener('keydown',onKey);ov.onclick=e=>{if(e.target===ov)close()};ov.querySelector('#sumX').onclick=close;
ov.querySelector('#sumWa').onclick=()=>A.openUrl('https://wa.me/'+waPhone(D.phone)+'?text='+encodeURIComponent(t.value));
const sh=ov.querySelector('#sumShare');if(sh)sh.onclick=async()=>{try{await navigator.share({title:'סיכום מערכת - '+A.clientName(D),text:t.value})}catch(e){}};
ov.querySelector('#sumCopy').onclick=async()=>{try{await navigator.clipboard.writeText(t.value);A.toast('הסיכום הועתק')}catch(e){t.select();A.toast('סמן והעתק ידנית')}};
ov.querySelector('#sumX').focus();
}

/* ---------- client card ---------- */
const inp=(id,attrs,v,cls='')=>`<input id="${id}" ${attrs} class="${cls}" value="${esc(v)}">`;
function deviceHtml(d,i,D,n){
const a=k=>`data-s="equipment" data-i="${i}" data-k="${k}"`;
const ports=d.ports.map((p,j)=>`<div class="prow">
<label class="cell"><span>פורט מידע</span>${inp(`eq_${i}_p${j}`,`data-s="eqport" data-i="${i}" data-j="${j}" data-k="port" inputmode="numeric"`,p.port,'mono')}</label>
<label class="cell"><span>פורט HTTP</span>${inp(`eq_${i}_x${j}`,`data-s="eqport" data-i="${i}" data-j="${j}" data-k="extPort" inputmode="numeric"`,p.extPort,'mono')}</label>
<label class="cell wide"><span>שימוש (HTTP, RTSP, אפליקציה…)</span>${inp(`eq_${i}_d${j}`,`data-s="eqport" data-i="${i}" data-j="${j}" data-k="desc"`,p.desc)}</label>
<div class="acts"><button type="button" class="icon-btn" data-copyport="${i}:${j}" aria-label="העתק כתובת ופורט">${ICON.copy}</button><button type="button" class="icon-btn del" data-delport="${i}:${j}" aria-label="מחק פורט">${ICON.del}</button></div></div>`).join('');
return `<article class="dev" id="dev_${i}">
<div class="dev-top"><span class="dev-n">${n||i+1}</span><h4 id="devt_${i}">${esc(devTitle(d))}</h4><button type="button" class="icon-btn" data-mv="${i}:top" aria-label="הרם למקום ראשון">⤒</button><button type="button" class="icon-btn" data-mv="${i}:-1" aria-label="הזז למעלה">▲</button><button type="button" class="icon-btn" data-mv="${i}:1" aria-label="הזז למטה">▼</button><button type="button" class="icon-btn del" data-deldev="${i}" aria-label="מחק פריט">${ICON.del}</button></div>
<div class="links" id="links_${i}">${linksHtml(d)}</div>
<div class="dev-grid">
<label class="cell"><span>אתר (אם יש ללקוח כמה)</span>${inp(`eq_${i}_site`,a('site')+' list="dl_sites" autocomplete="off"',d.site||'')}</label>
<label class="cell"><span>שם מוצר</span>${inp(`eq_${i}_product`,a('product')+' list="dl_prod"',d.product)}</label>
<label class="cell"><span>סוג</span>${inp(`eq_${i}_type`,a('type')+' list="dl_types"',d.type)}</label>
<label class="cell"><span>מיקום</span>${inp(`eq_${i}_location`,a('location'),d.location)}</label>
<label class="cell"><span>תאריך התקנה</span>${inp(`eq_${i}_date`,a('date')+' type="date"',d.date)}</label>
<label class="cell"><span>קוד מוצר</span>${inp(`eq_${i}_code`,a('code'),d.code,'mono')}</label>
<label class="cell"><span>ברקוד</span><div class="with-copy">${inp(`eq_${i}_barcode`,a('barcode'),d.barcode,'mono')}<button type="button" class="icon-btn" data-scandev="${i}" aria-label="סרוק ברקוד">${ICON.scan}</button></div></label>
<label class="cell"><span>דגם</span>${inp(`eq_${i}_model`,a('model'),d.model)}</label>
<label class="cell"><span>כתובת התקנה</span>${inp(`eq_${i}_address`,a('address')+` placeholder="${esc(D.address||'כתובת הלקוח')}"`,d.address)}</label>
<label class="cell"><span>כתובת IP</span><div class="with-copy">${inp(`eq_${i}_ip`,a('ip')+' inputmode="decimal"',d.ip,'mono')}<button type="button" class="icon-btn" data-copy="eq_${i}_ip" aria-label="העתק">${ICON.copy}</button></div></label>
<label class="cell"><span>כתובת חיצונית / DDNS</span>${inp(`eq_${i}_ext`,a('ext')+` placeholder="${esc(D.externalIp||'של הלקוח')}"`,d.ext,'mono')}</label>
<label class="cell"><span>כתובת בקר (נפתחת בלחיצה, בלי קשר ל-IP)</span>${inp(`eq_${i}_ctrl`,a('ctrl')+' placeholder="https://…" inputmode="url" autocomplete="off"',d.ctrl,'mono')}</label>
</div>
<div class="dev-sub"><span class="sub-l">פורטים</span><span class="hint">פורט HTTP הוא הפורט של הממשק (בדפדפן), והוא גם הפורט שפתוח בראוטר. פורט מידע הוא פורט נוסף של המכשיר (לשימוש האפליקציה / הנתונים). אם לפריט אין כתובת חיצונית משלו, נפתחת הכתובת החיצונית של הלקוח.</span><div class="rows">${ports||'<div class="hint">אין פורטים.</div>'}</div>
<button type="button" class="btn ghost add" data-addport="${i}">${ICON.plus} עוד פורט</button></div>
<div class="dev-grid two">
<label class="cell"><span>שם משתמש</span><div class="with-copy">${inp(`eq_${i}_user`,a('user')+' autocomplete="off"',d.user,'mono')}<button type="button" class="icon-btn" data-copy="eq_${i}_user" aria-label="העתק">${ICON.copy}</button></div></label>
<label class="cell"><span>סיסמה</span><div class="with-copy">${inp(`eq_${i}_pass`,a('pass')+' type="password" autocomplete="off"',d.pass,'mono')}<button type="button" class="icon-btn" data-eye="eq_${i}_pass" aria-label="הצג סיסמה">${ICON.eye}</button><button type="button" class="icon-btn" data-copy="eq_${i}_pass" aria-label="העתק">${ICON.copy}</button></div></label>
</div>
<div class="dev-grid two" id="equ2_${i}"${d.user2||d.pass2?'':' style="display:none"'}>
<label class="cell"><span>שם משתמש 2</span><div class="with-copy">${inp(`eq_${i}_user2`,a('user2')+' autocomplete="off"',d.user2||'','mono')}<button type="button" class="icon-btn" data-copy="eq_${i}_user2" aria-label="העתק">${ICON.copy}</button></div></label>
<label class="cell"><span>סיסמה 2</span><div class="with-copy">${inp(`eq_${i}_pass2`,a('pass2')+' type="password" autocomplete="off"',d.pass2||'','mono')}<button type="button" class="icon-btn" data-eye="eq_${i}_pass2" aria-label="הצג סיסמה">${ICON.eye}</button><button type="button" class="icon-btn" data-copy="eq_${i}_pass2" aria-label="העתק">${ICON.copy}</button></div></label>
</div>
${d.user2||d.pass2?'':`<button type="button" class="btn ghost add" data-show="equ2_${i}">${ICON.plus} משתמש נוסף</button>`}
<div class="dev-grid two">
<label class="cell"><span>ברקוד חיבור לענן (QR)</span><div class="with-copy">${inp(`eq_${i}_cloud`,a('cloud')+' autocomplete="off"',d.cloud||'','mono')}<button type="button" class="icon-btn" data-scancloud="${i}" aria-label="סרוק ברקוד ענן">${ICON.scan}</button></div></label>
<label class="cell"><span>סיסמת ענן (אופציונלי)</span><div class="with-copy">${inp(`eq_${i}_cloudPass`,a('cloudPass')+' type="password" autocomplete="off"',d.cloudPass||'','mono')}<button type="button" class="icon-btn" data-eye="eq_${i}_cloudPass" aria-label="הצג סיסמה">${ICON.eye}</button><button type="button" class="icon-btn" data-copy="eq_${i}_cloudPass" aria-label="העתק">${ICON.copy}</button></div></label>
</div>
<label class="cell"><span>הערה ללקוח (תוצג ליד הברקוד)</span>${inp(`eq_${i}_cloudNote`,a('cloudNote'),d.cloudNote||'')}</label>
<div id="eqc2_${i}"${d.cloud2||d.cloudPass2||d.cloudNote2?'':' style="display:none"'}>
<div class="dev-grid two">
<label class="cell"><span>ברקוד ענן 2 (QR)</span><div class="with-copy">${inp(`eq_${i}_cloud2`,a('cloud2')+' autocomplete="off"',d.cloud2||'','mono')}<button type="button" class="icon-btn" data-scancloud="${i}:2" aria-label="סרוק ברקוד ענן 2">${ICON.scan}</button></div></label>
<label class="cell"><span>סיסמת ענן 2 (אופציונלי)</span><div class="with-copy">${inp(`eq_${i}_cloudPass2`,a('cloudPass2')+' type="password" autocomplete="off"',d.cloudPass2||'','mono')}<button type="button" class="icon-btn" data-eye="eq_${i}_cloudPass2" aria-label="הצג סיסמה">${ICON.eye}</button><button type="button" class="icon-btn" data-copy="eq_${i}_cloudPass2" aria-label="העתק">${ICON.copy}</button></div></label>
</div>
<label class="cell"><span>הערה ללקוח לברקוד 2</span>${inp(`eq_${i}_cloudNote2`,a('cloudNote2'),d.cloudNote2||'')}</label>
</div>
${d.cloud2||d.cloudPass2||d.cloudNote2?'':`<button type="button" class="btn ghost add" data-show="eqc2_${i}">${ICON.plus} ברקוד נוסף</button>`}
<label class="cell"><span>הערות</span>${inp(`eq_${i}_notes`,a('notes'),d.notes)}</label>
</article>`;
}
function groups(D){const g=[];D.equipment.forEach((x,i)=>{const s=tr(x.site);let e=g.find(o=>o.s===s);if(!e){e={s,ix:[]};g.push(e)}e.ix.push(i)});return g}
function devsHtml(D){
if(!D.equipment.length)return '<div class="hint">עדיין לא נוסף ציוד.</div>';
const g=groups(D);
if(g.length===1&&!g[0].s)return D.equipment.map((x,i)=>deviceHtml(x,i,D,i+1)).join('');
return g.map((o,gi)=>`<div class="site-g"><div style="display:flex;align-items:center;gap:8px;margin:14px 0 6px;font-weight:700"><span style="flex:1">${o.s?'אתר: '+esc(o.s):'ללא אתר'} <small class="hint">(${o.ix.length})</small></span><button type="button" class="icon-btn" data-mvsite="${gi}:-1" aria-label="הזז אתר למעלה">▲</button><button type="button" class="icon-btn" data-mvsite="${gi}:1" aria-label="הזז אתר למטה">▼</button></div>${o.ix.map((i,k)=>deviceHtml(D.equipment[i],i,D,k+1)).join('')}</div>`).join('')}
const PAY=[['date','תאריך','date'],['desc','תיאור','wide'],['amount','סכום ₪','num'],['paid','סטטוס','paid']];
function payInput(i,[k,label,kind],v){
const id=`payments_${i}_${k}`,at=`data-s="payments" data-i="${i}" data-k="${k}"`;
const x=kind==='paid'?`<select id="${id}" ${at}><option value="0"${!v?' selected':''}>פתוח</option><option value="1"${v?' selected':''}>שולם</option></select>`
:`<input id="${id}" ${kind==='date'?'type="date"':kind==='num'?'type="number" inputmode="decimal" step="any" class="mono"':''} ${at} value="${esc(v)}">`;
return `<label class="cell${kind==='wide'?' wide':''}"><span>${label}</span>${x}</label>`;
}
const totalsHtml=b=>`<div class="tot"><small>סה״כ חיובים</small><b>${A.money(b.t)}</b></div><div class="tot"><small>שולם</small><b>${A.money(b.p)}</b></div><div class="tot${b.open>0?' warn':''}"><small>יתרה פתוחה</small><b>${A.money(b.open)}</b></div>`;
const netFld=(D,k,label)=>`<label class="f">${label}<div class="with-copy"><input id="f_${k}" data-f="${k}" class="mono" value="${esc(D[k])}"><button type="button" class="icon-btn" data-openf="${k}" aria-label="פתח בדפדפן">${ICON.open}</button><button type="button" class="icon-btn" data-copy="f_${k}" aria-label="העתק">${ICON.copy}</button></div></label>`;

function detail(D){
normalize(D);const b=balance(D),F=A.fld;
return A.head(A.clientName(D),`${A.newReceipt?`<button type="button" class="btn" id="btnRc">${ICON.plus} קבלה</button>`:''}<button type="button" class="btn" id="btnQuote">${ICON.plus} הצעת מחיר</button><button type="button" class="btn primary" id="btnSum">${ICON.send} סיכום ללקוח</button>`)+`
<div class="sec"><h3>פרטי הלקוח</h3><div class="grid">
${F(D,'firstName','שם פרטי')}${F(D,'lastName','שם משפחה')}${F(D,'bizName','שם העסק')}${F(D,'hp','ח.פ. / ע.מ.',{mono:1,im:'numeric'})}${F(D,'code','קוד לקוח',{mono:1})}${F(D,'phone','טלפון',{mono:1,type:'tel'})}
<label class="f" style="grid-column:1/-1">כתובת<input id="f_address" data-f="address" value="${esc(D.address)}"></label>
</div></div>
<div class="sec"><h3>רשת ושרת</h3><div class="grid">${netFld(D,'externalIp','IP חיצוני / DDNS')}${netFld(D,'internalIp','IP פנימי (ראוטר)')}${netFld(D,'serverAddr','כתובת שרת')}</div></div>
<div class="sec"><h3>התקנות וציוד <span class="count">${D.equipment.length?D.equipment.length+' פריטים':''}</span></h3>
<div class="devs">${devsHtml(D)}</div>
<button type="button" class="btn add" data-adddev="1">${ICON.plus} הוסף התקנה</button>
${A.datalist('dl_prod',A.all('product').map(p=>p.d.name))}
${A.datalist('dl_sites',[...new Set(D.equipment.map(x=>tr(x.site)).filter(Boolean))])}
${A.datalist('dl_types',['מצלמה','NVR','DVR','ראוטר','סוויץ׳','אזעקה','אינטרקום','בקרת כניסה','מערכת כריזה'])}
</div>
<div class="sec"><h3>פירוט ההתקנה במקום</h3><label class="f">איפה עוברים כבלים, איפה הארון, הערות לביקור הבא<textarea id="f_installNotes" data-f="installNotes" rows="5">${esc(D.installNotes)}</textarea></label></div>
<div class="sec"><h3>תשלומים</h3><div class="totals" id="totals">${totalsHtml(b)}</div>
<div class="rows">${D.payments.map((r,i)=>`<div class="r pay">${PAY.map(f=>payInput(i,f,r[f[0]])).join('')}<div class="acts"><button type="button" class="icon-btn del" data-delpay="${i}" aria-label="מחק תשלום">${ICON.del}</button></div></div>`).join('')||'<div class="hint">אין תשלומים עדיין.</div>'}</div>
<button type="button" class="btn ghost add" data-addpay="1">${ICON.plus} הוסף תשלום</button></div>
${A.clientDocsHtml?A.clientDocsHtml(A.ed.id):''}
<div class="sec"><h3>אזור מסוכן</h3><div><button type="button" class="btn danger" id="btnDel">מחק לקוח</button></div></div>`;
}
function rerender(focusId){A.markDirty();A.renderDetail();if(focusId){const x=document.getElementById(focusId);if(x)x.focus()}}
function fillFromProduct(x,p,force){if(!p)return;x.productId=p.id;if(force||!tr(x.product))x.product=p.d.name||x.product;if(force||!tr(x.code))x.code=p.d.code||x.code;if(force||!tr(x.barcode))x.barcode=p.d.barcode||x.barcode}
function bind(el,D){
A.bindCommon(el);
$('#btnSum').onclick=openSummary;
$('#btnQuote').onclick=()=>{if(A.ed.dirty)A.flush();A.newQuoteFor(A.ed.id)};
const rcb=$('#btnRc');if(rcb)rcb.onclick=()=>{if(A.ed.dirty)A.flush();const b=balance(D);A.newReceipt({clientId:A.ed.id,amount:b.open>0?b.open:''})};
el.querySelectorAll('[data-openf]').forEach(b=>b.onclick=()=>{const u=mkUrl(D[b.dataset.openf]);if(u)A.openUrl(u);else A.toast('אין כתובת לפתוח')});
el.querySelectorAll('[data-adddev]').forEach(b=>b.onclick=()=>{D.equipment.push(A.newDevice(D));rerender(`eq_${D.equipment.length-1}_product`)});
el.querySelectorAll('[data-deldev]').forEach(b=>b.onclick=()=>{D.equipment.splice(+b.dataset.deldev,1);rerender()});
el.querySelectorAll('[data-addport]').forEach(b=>b.onclick=()=>{const i=+b.dataset.addport;D.equipment[i].ports.push({port:'',extPort:'',desc:''});rerender(`eq_${i}_p${D.equipment[i].ports.length-1}`)});
el.querySelectorAll('[data-delport]').forEach(b=>b.onclick=()=>{const[i,j]=b.dataset.delport.split(':').map(Number);D.equipment[i].ports.splice(j,1);rerender()});
el.querySelectorAll('[data-addpay]').forEach(b=>b.onclick=()=>{D.payments.push({date:A.today(),desc:'',amount:'',paid:false});rerender(`payments_${D.payments.length-1}_desc`)});
el.querySelectorAll('[data-delpay]').forEach(b=>b.onclick=()=>{D.payments.splice(+b.dataset.delpay,1);rerender()});
el.querySelectorAll('[data-copyport]').forEach(b=>b.onclick=()=>{const[i,j]=b.dataset.copyport.split(':').map(Number);const d=D.equipment[i],p=d.ports[j];A.copy(tr(d.ip)+(tr(p.port)?':'+tr(p.port):''))});
el.querySelectorAll('[data-scandev]').forEach(b=>b.onclick=async()=>{const i=+b.dataset.scandev;const c=await A.scan();if(!c)return;const x=D.equipment[i];x.barcode=c;const p=A.findProduct({barcode:c});if(p){fillFromProduct(x,p,true);A.toast('נמצא מוצר: '+p.d.name)}else A.toast('הברקוד נשמר. המוצר לא נמצא ברשימת המוצרים.');rerender()});
el.querySelectorAll('[data-show]').forEach(b=>b.onclick=()=>{const x=document.getElementById(b.dataset.show);if(x){x.style.display='';const f=x.querySelector('input');if(f)f.focus()}b.remove()});
el.querySelectorAll('[data-scancloud]').forEach(b=>b.onclick=async()=>{const[si,sn]=String(b.dataset.scancloud).split(':'),i=+si;const c=await A.scan();if(!c)return;D.equipment[i][sn==='2'?'cloud2':'cloud']=c;A.toast('הברקוד נשמר');rerender()});
el.querySelectorAll('[data-mv]').forEach(b=>b.onclick=()=>{const[i,m]=b.dataset.mv.split(':');const a=D.equipment,s=tr(a[+i].site);const same=a.map((x,k)=>k).filter(k=>tr(a[k].site)===s);const p=same.indexOf(+i);const q=m==='top'?0:p+Number(m);if(q<0||q>=same.length||q===p)return;const items=same.map(k=>a[k]);const [x]=items.splice(p,1);items.splice(q,0,x);same.forEach((k,n)=>{a[k]=items[n]});rerender()});
el.querySelectorAll('[data-mvsite]').forEach(b=>b.onclick=()=>{const[gi,m]=b.dataset.mvsite.split(':').map(Number);const g=groups(D);const j=gi+m;if(j<0||j>=g.length)return;[g[gi],g[j]]=[g[j],g[gi]];D.equipment=g.flatMap(o=>o.ix.map(i=>D.equipment[i]));rerender()});
if(A.bindClientDocs)A.bindClientDocs(el);
A.bindDelete($('#btnDel'),'מחק לקוח',A.removeOpen);
}
function onEdit(e,D){
const t=e.target,s=t.dataset.s,k=t.dataset.k;if(!s)return false;
const i=+t.dataset.i;
if(s==='eqport'){D.equipment[i].ports[+t.dataset.j][k]=t.value;refreshLinks(i);return true}
if(s==='equipment'){const x=D.equipment[i];x[k]=t.value;
if(k==='ip'||k==='ext'||k==='ctrl')refreshLinks(i);
if(k==='site'&&e.type==='change'){A.renderDetail();return true}
if(k==='product'||k==='type'||k==='location'){const h=$('#devt_'+i);if(h)h.textContent=devTitle(x)}
if(k==='product'&&e.type==='change'){const p=A.findProduct({name:t.value});if(p){fillFromProduct(x,p);['code','barcode'].forEach(f=>{const el=document.getElementById(`eq_${i}_${f}`);if(el)el.value=x[f]})}}
if(k==='barcode'&&e.type==='change'&&!tr(x.product)){const p=A.findProduct({barcode:t.value});if(p){fillFromProduct(x,p);A.renderDetail()}}
return true}
if(s==='payments'){D.payments[i][k]=k==='paid'?t.value==='1':t.value;const el=$('#totals');if(el)el.innerHTML=totalsHtml(balance(D));return true}
return false;
}
function afterEdit(f,D,t){
if(['bizName','firstName','lastName'].includes(f)){const h=$('#title');if(h)h.textContent=A.clientName(D)}
if(f==='externalIp'){refreshLinks();document.querySelectorAll('[data-k="ext"]').forEach(x=>x.placeholder=t.value||'של הלקוח')}
if(f==='address')document.querySelectorAll('[data-k="address"]').forEach(x=>x.placeholder=t.value||'כתובת הלקוח');
}
A.views.clients={
newLabel:'לקוח חדש',searchHint:'חיפוש: שם, קוד, ח.פ., כתובת, IP',placeholder:'בחר לקוח מהרשימה או הוסף לקוח חדש.',
count:()=>A.all('client').length,
list(q){
const all=A.all('client').map(r=>({...r,d:normalize(r.d)}));
const hay=d=>[A.clientName(d),A.personName(d),d.code,d.hp,d.phone,d.email,d.address,d.externalIp,d.internalIp,d.serverAddr,...d.equipment.flatMap(x=>[x.ip,x.ext,x.ctrl,x.barcode,x.code,x.product,x.site])].join(' ').toLowerCase();
const shown=all.filter(r=>!q||hay(r.d).includes(q)).sort((a,b)=>A.clientName(a.d).localeCompare(A.clientName(b.d),'he'));
if(!all.length)return{count:'',html:'<div class="empty">עדיין אין לקוחות.<br>לחץ "לקוח חדש" כדי לפתוח את התיק הראשון.</div>'};
return{count:`${shown.length} מתוך ${all.length} לקוחות`,html:shown.length?shown.map(({id,d})=>{const b={...balance(d)};const mm=A.clientMoney?A.clientMoney(id):null;if(mm&&mm.open){b.open+=mm.open;b.t+=mm.open}
const pill=b.t?(b.open>0?`<span class="pill open">פתוח ${A.money(b.open)}</span>`:'<span class="pill paid">שולם</span>'):'';
const sub=[d.code?'#'+d.code:'',tr(d.bizName)?A.personName(d):'',d.address].filter(Boolean).join(' · ')||'—';
return `<button type="button" class="row-item${id===A.ed.id?' active':''}" data-open="${id}"><span class="n">${esc(A.clientName(d))}</span>${pill}<span class="s">${esc(sub)}</span></button>`}).join(''):'<div class="empty">לא נמצא לקוח שמתאים לחיפוש.</div>'};
},
create(){A.create('c',{firstName:'',lastName:'',bizName:'',hp:'',code:A.nextClientCode(),phone:'',address:'',externalIp:'',internalIp:'',serverAddr:'',equipment:[],payments:[],installNotes:'',createdAt:Date.now()}).then(id=>{if(id)setTimeout(()=>{const x=$('#f_firstName');if(x)x.focus()},50)})},
detail,bind,onEdit,afterEdit
};
})();
