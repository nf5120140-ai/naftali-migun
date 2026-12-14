/* Demo layer: replaces the cloud with fake in-memory data. Nothing is sent to any server. */
(function(){
const UID='demo-user',VID='vault_demouser',T='migun_sec_vault',SH='migun_shared_quotes';
const LS='clientsdemo-share-';
const tables={};const tb=n=>tables[n]||(tables[n]=new Map());
const enc=new TextEncoder();
const b64=u=>{let s='';const a=new Uint8Array(u);for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(s)};
async function seal(k,obj){const iv=crypto.getRandomValues(new Uint8Array(12));const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(JSON.stringify(obj)));return{iv:b64(iv),ct:b64(ct)}}
function idbPut(id,k){return new Promise(res=>{const r=indexedDB.open('migun-keys',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>{const t=r.result.transaction('k','readwrite');t.objectStore('k').put(k,id);t.oncomplete=()=>res();t.onerror=()=>res()};r.onerror=()=>res()})}
const dev=(o)=>Object.assign({product:'',productId:'',type:'',model:'',location:'',code:'',barcode:'',date:'',address:'',ip:'',ext:'',ports:[],user:'',pass:'',user2:'',pass2:'',notes:'',cloud:'',cloudPass:'',cloudNote:'',cloud2:'',cloudPass2:'',cloudNote2:'',ctrl:'',site:''},o);
const P=(port,extPort,desc)=>({port,extPort,desc});
function seed(){
const d=(n)=>{const x=new Date();x.setDate(x.getDate()-n);return x.toISOString().slice(0,10)};
return {
cfg_main:{biz:{name:'נפתלי קמפה',trade:'נפתלי קמפה',phone:'0585120140'}},
c_demo1:{firstName:'יוסף',lastName:'לוי',bizName:'',hp:'',code:'1001',phone:'050-0000001',address:'רחוב הדוגמה 12, בית שמש',externalIp:'example-home.ddns.net',internalIp:'192.168.1.1',serverAddr:'',installNotes:'מערכת 4 מצלמות + מקליט. כבלים בתעלה בחדר המדרגות.',createdAt:Date.now()-86400000*40,payments:[{date:d(40),desc:'התקנת מערכת מצלמות',amount:'4200',paid:true}],portal:{id:'demo',at:Date.now()},
equipment:[dev({product:'מקליט NVR 8 ערוצים',type:'מקליט',model:'DS-7608NI-K2',location:'ארון תקשורת',ip:'192.168.1.64',ports:[P('8000','8001','שרת'),P('80','8081','HTTP')],user:'admin',pass:'Demo#2026',cloud:'DEMO-NVR-7608-0001',cloudPass:'ABCDEF',cloudNote:'אפליקציית Hik-Connect',date:d(40)}),
dev({product:'מצלמת כיפה 4MP',type:'מצלמה',model:'DS-2CD1143',location:'כניסה ראשית',ip:'192.168.1.101',ports:[P('80','','')],date:d(40)}),
dev({product:'מצלמת צינור 4MP',type:'מצלמה',model:'DS-2CD1043',location:'חצר אחורית',ip:'192.168.1.102',ports:[P('80','','')],date:d(40)}),
dev({product:'מצלמת צינור 4MP',type:'מצלמה',model:'DS-2CD1043',location:'חניה',ip:'192.168.1.103',ports:[P('80','','')],date:d(40)})]},
c_demo2:{firstName:'משה',lastName:'כהן',bizName:'מכולת השכונה (דוגמה)',hp:'500000001',code:'1002',phone:'050-0000002',address:'רחוב הדוגמה 5, אשדוד',externalIp:'',internalIp:'192.168.0.1',serverAddr:'',installNotes:'8 מצלמות, מסך בקופה.',createdAt:Date.now()-86400000*25,payments:[{date:d(25),desc:'התקנת 8 מצלמות',amount:'7900',paid:true},{date:d(3),desc:'הוספת מצלמה במחסן',amount:'650',paid:false}],
equipment:[dev({product:'מקליט NVR 16 ערוצים',type:'מקליט',model:'NVR5-16100',location:'משרד',ip:'192.168.0.50',ports:[P('80','8090','HTTP'),P('6036','6036','שרת')],user:'admin',pass:'Store-Demo1',cloud:'DEMO-PRV-NVR-0002',cloudPass:'DEMO22',date:d(25),site:'סניף ראשי'}),
dev({product:'מצלמת כיפה 5MP',type:'מצלמה',location:'קופה',ip:'192.168.0.51',date:d(25),site:'סניף ראשי'}),
dev({product:'מצלמת צינור 5MP',type:'מצלמה',location:'מחסן',ip:'192.168.0.52',date:d(3),site:'מחסן'})]},
c_demo3:{firstName:'אברהם',lastName:'מזרחי',bizName:'',hp:'',code:'1003',phone:'050-0000003',address:'רחוב הדוגמה 30, ירושלים',externalIp:'',internalIp:'',serverAddr:'',installNotes:'אינטרקום וידאו + קודן בכניסה לבניין.',createdAt:Date.now()-86400000*12,payments:[{date:d(12),desc:'אינטרקום וקודן',amount:'3600',paid:false}],
equipment:[dev({product:'פנל אינטרקום וידאו',type:'אינטרקום',location:'כניסה לבניין',ip:'192.168.1.120',user:'admin',pass:'Intercom-Demo',date:d(12)}),
dev({product:'קודן עם קורא צ׳יפים',type:'בקרת כניסה',location:'דלת חדר אשפה',date:d(12)})]},
c_demo4:{firstName:'דוד',lastName:'פרץ',bizName:'',hp:'',code:'1004',phone:'050-0000004',address:'רחוב הדוגמה 8, קריית גת',externalIp:'',internalIp:'',serverAddr:'',installNotes:'מערכת אזעקה אלחוטית, 6 גלאים.',createdAt:Date.now()-86400000*6,payments:[{date:d(6),desc:'מערכת אזעקה',amount:'2800',paid:true}],
equipment:[dev({product:'רכזת אזעקה אלחוטית',type:'אזעקה',location:'מסדרון',cloud:'DEMO-AX-HUB-0004',date:d(6)}),dev({product:'גלאי נפח',type:'גלאי',location:'סלון',date:d(6)}),dev({product:'מגנט לדלת',type:'גלאי',location:'דלת כניסה',date:d(6)})]},
c_demo5:{firstName:'שמואל',lastName:'ביטון',bizName:'בית כנסת לדוגמה',hp:'580000005',code:'1005',phone:'050-0000005',address:'רחוב הדוגמה 1, רחובות',externalIp:'',internalIp:'',serverAddr:'',installNotes:'מערכת הגברה + 4 מצלמות.',createdAt:Date.now()-86400000*2,payments:[],
equipment:[dev({product:'מגבר 240W',type:'סאונד',location:'ארון',date:d(2)}),dev({product:'רמקול תקרה',type:'סאונד',location:'אולם',date:d(2)})]}
}}
const ready=(async()=>{
for(const k of Object.keys(localStorage))if(k.startsWith(LS))localStorage.removeItem(k);
const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
await idbPut(VID,key);
const t=tb(T);const now=Date.now();
t.set(VID,{id:VID,enc:{salt:'ZGVtb2RlbW9kZW1vZGVtbw==',check:await seal(key,{ok:'naftali-migun'}),createdAt:now},updated_at:now});
const S=seed();for(const id in S)t.set(id,{id,enc:await seal(key,S[id]),updated_at:now});
})();
function q(table){
let rows=null,op='select',payload=null,filters=[],single=false;
const api={
select(){return api},order(){return api},limit(){return api},range(){return api},
eq(c,v){filters.push(r=>String(r[c])===String(v));return api},
neq(c,v){filters.push(r=>String(r[c])!==String(v));return api},
in(c,v){filters.push(r=>v.map(String).includes(String(r[c])));return api},
like(c,p){const re=new RegExp('^'+p.replace(/\\_/g,'_').replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/%/g,'.*')+'$');filters.push(r=>re.test(String(r[c])));return api},
not(c,o,p){const re=new RegExp('^'+String(p).replace(/\\_/g,'_').replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/%/g,'.*')+'$');filters.push(r=>!re.test(String(r[c])));return api},
gte(){return api},lte(){return api},gt(){return api},lt(){return api},is(){return api},or(){return api},
single(){single=true;return api},maybeSingle(){single=true;return api},
upsert(o){op='upsert';payload=o;return api},insert(o){op='upsert';payload=o;return api},update(o){op='update';payload=o;return api},delete(){op='delete';return api},
then(res,rej){return run().then(res,rej)}};
async function run(){await ready;const t=tb(table);
if(op==='upsert'){(Array.isArray(payload)?payload:[payload]).forEach(o=>{t.set(o.id,Object.assign({},t.get(o.id)||{},o));if(table===SH)try{localStorage.setItem(LS+o.id,JSON.stringify({iv:o.iv,ct:o.ct}))}catch(e){}});return{data:null,error:null}}
let list=[...t.values()].filter(r=>filters.every(f=>f(r)));
if(op==='delete'){list.forEach(r=>t.delete(r.id));return{data:null,error:null}}
if(op==='update'){list.forEach(r=>Object.assign(r,payload));return{data:null,error:null}}
list=list.map(r=>Object.assign({},r));return{data:single?(list[0]||null):list,error:null}}
return api}
const off=()=>Promise.resolve({data:null,error:{message:'לא זמין בגרסת ההדגמה'}});
window.supabase={createClient(){return{
auth:{getSession:async()=>{await ready;return{data:{session:{user:{id:UID,email:'demo@example.com'}}}}},getUser:async()=>({data:{user:{id:UID}}}),onAuthStateChange(){return{data:{subscription:{unsubscribe(){}}}}},signOut:async()=>({error:null}),signInWithPassword:off,signUp:off,signInWithOAuth:off,resetPasswordForEmail:off},
from:q,
rpc:async(fn,a)=>{await ready;if(fn==='migun_quote_get'){const r=tb(SH).get(a&&a.p_id);return{data:r?[r]:[],error:null}}if(fn==='migun_claim')return{data:null,error:null};return off()},
functions:{invoke:off},
storage:{from(){return{upload:off,download:off,remove:off,getPublicUrl(){return{data:{publicUrl:''}}}}}},
channel(){const c={on(){return c},subscribe(){return c},unsubscribe(){}};return c},removeChannel(){}
}}};
/* banners */
document.addEventListener('DOMContentLoaded',()=>{
const t=document.createElement('div');t.setAttribute('role','note');
t.style.cssText='position:relative;z-index:1;background:#FFF4C2;color:#5C4400;border-bottom:1px solid #E8C96A;font:600 13.5px/1.45 Assistant,Arial,sans-serif;text-align:center;padding:7px 12px';
t.textContent='⚠️ אתר הדגמה בלבד: כל הנתונים, השמות והמספרים כאן מומצאים ואינם משקפים מידע אמיתי.';
document.body.prepend(t);
const b=document.createElement('div');
b.style.cssText='position:fixed;bottom:0;left:0;right:0;z-index:2147483646;background:#1B1F23;color:#fff;font:600 13px/1.4 Assistant,Arial,sans-serif;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;padding:8px 12px';
b.innerHTML='<span>גרסת הדגמה · הנתונים מומצאים ומתאפסים ברענון</span><a href="/#contact" style="color:#fff;background:#B3261E;border-radius:999px;padding:5px 12px;text-decoration:none">רוצים מערכת כזו? דברו איתי</a>';
document.body.appendChild(b);document.body.style.paddingBottom='52px';
});
})();
