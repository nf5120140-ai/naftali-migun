/* Demo: the client page reads the shared snapshot from this browser only. No server. */
(function(){
const LS='clientsdemo-share-';
const b64u=u=>{const a=new Uint8Array(u);let x='';for(let i=0;i<a.length;i+=0x8000)x+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(x).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
function qr(t){const Q=window.qrcode;Q.stringToBytes=Q.stringToBytesFuncs['UTF-8'];const q=Q(0,'M');q.addData(t);q.make();return q.createSvgTag({cellSize:4,margin:12,scalable:true}).replace('<svg ','<svg style="width:100%;height:100%;display:block" ')}
async function demoRow(){
const snap={v:1,kind:'portal',client:'יוסף לוי',biz:{name:'נפתלי קמפה',phone:'0585120140'},updated:new Date().toISOString(),
net:{ext:'example-home.ddns.net'},
sites:[{name:'',devs:[
{title:'מקליט NVR 8 ערוצים · ארון תקשורת',model:'DS-7608NI-K2',location:'ארון תקשורת',addr:'example-home.ddns.net',
links:[{u:'http://192.168.1.64:80',w:'in',t:'HTTP'},{u:'http://example-home.ddns.net:8081',w:'out',t:'HTTP'}],
ports:[{http:'8081',data:'8001',desc:'מקליט'}],user:'admin',pass:'Demo#2026',
cloud:{text:'DEMO-NVR-7608-0001',svg:qr('DEMO-NVR-7608-0001'),pass:'ABCDEF',note:'אפליקציית Hik-Connect'}},
{title:'מצלמת כיפה 4MP · כניסה ראשית',model:'DS-2CD1143',location:'כניסה ראשית',links:[{u:'http://192.168.1.101',w:'in',t:''}]},
{title:'מצלמת צינור 4MP · חצר אחורית',model:'DS-2CD1043',location:'חצר אחורית',links:[{u:'http://192.168.1.102',w:'in',t:''}]},
{title:'מצלמת צינור 4MP · חניה',model:'DS-2CD1043',location:'חניה',links:[{u:'http://192.168.1.103',w:'in',t:''}]}]}]};
const pw='demo1234';
const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']);
const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:250000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt']);
const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(snap))));
const all=new Uint8Array(16+ct.length);all.set(salt,0);all.set(ct,16);
return{iv:b64u(iv),ct:b64u(all)}}
window.__demoGet=async id=>{
let r=null;try{r=JSON.parse(localStorage.getItem(LS+id)||'null')}catch(e){}
if(!r&&id==='demo')r=await demoRow();
return r?[r]:[]};
document.addEventListener('DOMContentLoaded',()=>{
const t=document.createElement('div');t.setAttribute('role','note');
t.style.cssText='background:#FFF4C2;color:#5C4400;border:1px solid #E8C96A;border-radius:10px;font:600 13.5px/1.45 Assistant,Arial,sans-serif;text-align:center;padding:8px 12px;margin:0 auto 12px;max-width:760px';
t.textContent='⚠️ דף הדגמה בלבד: כל הנתונים, הכתובות והסיסמאות כאן מומצאים ואינם משקפים מידע אמיתי.';
document.body.prepend(t);
if(location.hash==='#demo'){const h=document.createElement('div');h.style.cssText='max-width:760px;margin:0 auto 12px;font:14px Assistant,Arial,sans-serif;text-align:center;color:#5B6570';h.innerHTML='סיסמת ההדגמה: <b dir="ltr" style="font-family:monospace">demo1234</b>';t.after(h)}
});
})();
