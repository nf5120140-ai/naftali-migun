/* Demo layer: answers the app instead of the server, with made-up data kept in memory. Nothing leaves the browser. */
(function(){
const HOST='https://demo.invalid',UID='00000000-0000-4000-8000-0000000000d1',WS='00000000-0000-4000-8000-0000000000a1';
const now=Date.now();
const iso=t=>new Date(t).toISOString();
const day=(o,h,m)=>{const d=new Date();d.setHours(h,m||0,0,0);d.setDate(d.getDate()+o);return d.toISOString()};
let seq=1;const uid=()=>'00000000-0000-4000-9000-'+String(seq++).padStart(12,'0');
const DB={workspaces:[],members:[],clients:[],meetings:[],tasks:[],waitlist:[],acc_profile:[],acc_brand:[],acc_documents:[],acc_expenses:[],acc_counters:[],acc_audit:[],acc_quote_links:[],registrations:[],backups:[]};
DB.workspaces.push({id:WS,name:'העסק לדוגמה',sessions_per_bill:4,vat_rate:18,default_zoom_link:null,mail_from_name:null,mail_from_local:null,mail_reply_to:null,reg_form:null,charge_settings:null,join_code:null,theme_color:null,created_at:iso(now-864e5*90)});
DB.members.push({user_id:UID,workspace_id:WS,role:'manager',can_accounting:false,full_name:'מנהל הדגמה',email:'demo@example.com',created_at:iso(now-864e5*90)});
const C=[['יוסף','לוי','050-0000001',250],['משה','כהן','050-0000002',300],['אברהם','מזרחי','050-0000003',250],['דוד','פרץ','050-0000004',280],['שמואל','ביטון','050-0000005',300],['יעקב','אוחיון','050-0000006',250],['אליהו','דהן','050-0000007',320]];
C.forEach((c,i)=>DB.clients.push({id:uid(),workspace_id:WS,first_name:c[0],last_name:c[1],phone:c[2],email:null,price:c[3],vat_included:true,notes:i===0?'מעדיף פגישות בבוקר':null,active:true,remind_whatsapp:true,remind_email:false,reminder_hours:24,reminder_channel:'whatsapp',created_at:iso(now-864e5*(60-i))}));
const M=[[-14,9,0],[-14,11,1],[-12,10,2],[-7,9,0],[-7,11,1],[-6,16,3],[-5,10,2],[-2,9,4],[-1,12,5],[0,9,0],[0,11,1],[0,15,6],[1,10,2],[1,17,3],[2,9,4],[3,12,5],[7,9,0],[7,11,1]];
M.forEach(([o,h,ci],k)=>{const c=DB.clients[ci];const past=o<0;DB.meetings.push({id:uid(),workspace_id:WS,client_id:c.id,starts_at:day(o,h,0),duration_min:50,price:c.price,vat_included:true,paid:past&&k%3!==0,paid_at:past&&k%3!==0?day(o,h+1):null,payment_method:past&&k%3!==0?'העברה בנקאית':null,cancelled:false,cancel_reason:null,is_zoom:k%4===1,zoom_link:k%4===1?'https://zoom.us/j/0000000000':null,notes:null,series_id:null,reminder_hours:24,reminder_channel:'whatsapp',reminder_sent_at:null,created_at:iso(now-864e5*30)})});
[['להחזיר טלפון ליוסף לוי',false],['לשלוח תזכורת תשלום למשה כהן',false],['להזמין פנקס קבלות',true]].forEach((t,i)=>DB.tasks.push({id:uid(),workspace_id:WS,title:t[0],done:t[1],done_at:t[1]?iso(now-864e5):null,created_at:iso(now-864e5*(3-i))}));
DB.waitlist.push({id:uid(),workspace_id:WS,first_name:'נתנאל',last_name:'אזולאי',phone:'050-0000008',email:null,price:250,vat_included:true,preference:'ימי שני אחה״צ',created_at:iso(now-864e5*4)});
/* session */
const b64u=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const exp=Math.floor(now/1000)+3600*24*30;
const USER={id:UID,aud:'authenticated',role:'authenticated',email:'demo@example.com',email_confirmed_at:iso(now-864e5*90),app_metadata:{provider:'email'},user_metadata:{full_name:'מנהל הדגמה'},created_at:iso(now-864e5*90),updated_at:iso(now)};
const TOK=b64u({alg:'HS256',typ:'JWT'})+'.'+b64u({sub:UID,role:'authenticated',aud:'authenticated',exp,iat:exp-3600*24*30,email:'demo@example.com'})+'.demo';
const SESSION={access_token:TOK,refresh_token:'demo-refresh',token_type:'bearer',expires_in:3600*24*30,expires_at:exp,user:USER};
try{for(const k of Object.keys(localStorage))if(k.startsWith('sb-'))localStorage.removeItem(k);localStorage.setItem('sb-demo-auth-token',JSON.stringify(SESSION))}catch(e){}
/* PostgREST-like answers */
const J=(body,status,extra)=>new Response(body==null?null:JSON.stringify(body),{status:status||200,headers:Object.assign({'content-type':'application/json'},extra||{})});
const val=v=>v==='null'?null:v==='true'?true:v==='false'?false:v;
function test(row,col,expr){
const i=expr.indexOf('.');let op=expr.slice(0,i),v=expr.slice(i+1);let neg=false;if(op==='not'){neg=true;const j=v.indexOf('.');op=v.slice(0,j);v=v.slice(j+1)}
const x=row[col];let r;
switch(op){case'eq':r=String(x)===String(val(v));break;case'neq':r=String(x)!==String(val(v));break;
case'gt':r=x>v;break;case'gte':r=x>=v;break;case'lt':r=x<v;break;case'lte':r=x<=v;break;
case'in':{const a=v.replace(/^\(|\)$/g,'').split(',').map(s=>s.replace(/^"|"$/g,''));r=a.includes(String(x));break}
case'is':r=v==='null'?x==null:x===val(v);break;
case'like':case'ilike':{const re=new RegExp('^'+v.replace(/[.+?^${}()|[\]\\]/g,'\\$&').replace(/\*/g,'.*').replace(/%/g,'.*')+'$',op==='ilike'?'i':'');r=re.test(String(x??''));break}
default:r=true}
return neg?!r:r}
function rows(table,params){let list=(DB[table]||[]);
for(const [k,v] of params){if(['select','order','limit','offset','on_conflict','columns'].includes(k))continue;if(k==='or'||k==='and')continue;list=list.filter(r=>test(r,k,v))}
return list}
async function rest(url,init){
const u=new URL(url);const path=u.pathname.replace(/^\/rest\/v1\//,'');const m=(init.method||'GET').toUpperCase();
const H=new Headers(init.headers||{});const prefer=H.get('Prefer')||'';const single=(H.get('Accept')||'').includes('vnd.pgrst.object');
if(path.startsWith('rpc/')){const fn=path.slice(4);
if(fn==='acc_subscription_state')return J({status:'none'});
if(fn==='check_join_code'||fn==='new_join_code')return J(null);
return J({message:'לא זמין בגרסת ההדגמה'},400)}
const table=path;if(!DB[table])DB[table]=[];
let list=rows(table,u.searchParams);
if(m==='GET'||m==='HEAD'){
const ord=u.searchParams.get('order');if(ord){const [c,dir]=ord.split(',')[0].split('.');list=[...list].sort((a,b)=>(a[c]>b[c]?1:a[c]<b[c]?-1:0)*(dir==='desc'?-1:1))}
const lim=+u.searchParams.get('limit');if(lim)list=list.slice(0,lim);
const range={'content-range':(list.length?'0-'+(list.length-1):'*')+'/'+list.length};
if(m==='HEAD')return new Response(null,{status:200,headers:range});
if(single){if(list.length!==1)return J({code:'PGRST116',message:'no rows',details:'',hint:null},406);return J(list[0],200,range)}
return J(list,200,range)}
if(m==='POST'){let body=JSON.parse(init.body||'[]');const arr=Array.isArray(body)?body:[body];const out=[];
for(const o of arr){const r=Object.assign({id:uid(),workspace_id:WS,created_at:new Date().toISOString()},o);
const ex=o.id&&DB[table].find(x=>x.id===o.id);if(ex){Object.assign(ex,o);out.push(ex)}else{DB[table].push(r);out.push(r)}}
fire(table);if(prefer.includes('return=representation'))return single?J(out[0],201):J(out,201);return new Response(null,{status:201})}
if(m==='PATCH'){const body=JSON.parse(init.body||'{}');list.forEach(r=>Object.assign(r,body));fire(table);
if(prefer.includes('return=representation'))return single?J(list[0]||null):J(list);return new Response(null,{status:204})}
if(m==='DELETE'){DB[table]=DB[table].filter(r=>!list.includes(r));fire(table);return new Response(null,{status:204})}
return J({message:'unsupported'},400)}
function fire(){}
const of=window.fetch.bind(window);
window.fetch=async function(input,init){
const url=typeof input==='string'?input:input.url;init=init||{};
if(typeof input!=='string'&&!init.method){init={method:input.method,headers:input.headers,body:init.body}}
if(!url.startsWith(HOST))return of(input,init);
const p=new URL(url).pathname;
if(p.startsWith('/auth/v1/')){
if(p.endsWith('/user'))return J(USER);
if(p.endsWith('/token'))return J(SESSION);
if(p.endsWith('/logout'))return new Response(null,{status:204});
return J({error:'demo',error_description:'לא זמין בגרסת ההדגמה',msg:'לא זמין בגרסת ההדגמה'},400)}
if(p.startsWith('/rest/v1/'))return rest(url,init);
return J({error:'לא זמין בגרסת ההדגמה',message:'לא זמין בגרסת ההדגמה'},400)};
/* realtime: a silent stand-in socket */
const OWS=window.WebSocket;
window.WebSocket=function(url,p){if(String(url).includes('demo.invalid')){const s={readyState:3,send(){},close(){},addEventListener(){},removeEventListener(){}};return s}return new OWS(url,p)};
window.WebSocket.prototype=OWS.prototype;['CONNECTING','OPEN','CLOSING','CLOSED'].forEach((k,i)=>window.WebSocket[k]=i);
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
