/* העלאת הצעת מחיר של חנות / ספק (PDF או תמונה): קריאה אוטומטית של המוצרים והמחירים, ואז מסך האישור הקיים של הייבוא. */
(function(){
const A=window.App;if(!A)return;
const tr=v=>String(v==null?'':v).trim();
function num(v){let x=tr(v).replace(/[^\d.,]/g,'');if(!x)return'';
if(x.includes(',')&&x.includes('.'))x=x.replace(/,/g,'');
else if(/,\d{1,2}$/.test(x))x=x.replace(',','.');else x=x.replace(/,/g,'');
return isFinite(+x)?String(+x):''}
const b64=buf=>{let s='';const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
async function prepImage(file){
let bmp;try{bmp=await createImageBitmap(file)}catch(e){throw new Error('bad_image')}
const k=Math.min(1,2000/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);
c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',0.85));
return{mime:'image/jpeg',data:b64(await blob.arrayBuffer())}}
async function prep(file){
if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){if(file.size>5e6)throw new Error('too_big');return{mime:'application/pdf',data:b64(await file.arrayBuffer())}}
if(/^image\//.test(file.type))return prepImage(file);
throw new Error('bad_file')}
const MSG={no_key:'חסר מפתח AI בשרת. צריך להגדיר פעם אחת את GEMINI_API_KEY.',unreadable:'ה-AI לא הצליח לקרוא את ההצעה. נסה קובץ ברור יותר.',bad_key:'מפתח ה-AI לא תקין.',quota:'חרגת ממכסת ה-AI. נסה שוב בעוד רגע.',too_big:'הקובץ גדול מדי (עד 5MB ב-PDF).',bad_file:'צריך קובץ PDF או תמונה.',bad_image:'לא הצלחתי לקרוא את התמונה.',forbidden:'אין הרשאה. התחבר מחדש.'};
async function errMsg(e){
let code=e&&e.message;
try{if(e&&e.context&&e.context.json){const j=await e.context.json();code=j.error||code}}catch(x){}
return MSG[code]||('הקריאה נכשלה'+(code?': '+String(code).slice(0,80):''))}
function pick(btn){
const i=document.createElement('input');i.type='file';i.accept='application/pdf,.pdf,image/*';
i.onchange=async()=>{const f=i.files[0];if(!f)return;
const lbl=btn.innerHTML;btn.disabled=true;btn.textContent='קורא את ההצעה…';
try{
const p=await prep(f);
const r=await A.db().functions.invoke('migun-quote-parse',{body:p});
if(r.error)throw r.error;
const d=r.data||{};if(d.error)throw new Error(d.error);
const items=(d.items||[]).map(x=>({supplier:tr(d.supplier),date:tr(d.date),receipt:tr(d.number),name:tr(x.name),code:tr(x.code),barcode:tr(x.barcode),qty:num(x.qty),cost:num(x.cost),list:num(x.list),price:''})).filter(x=>x.name&&(x.cost||x.list));
if(!items.length){A.toast('לא נמצאו מוצרים עם מחיר בהצעה.');return}
A.importItems(items);
A.toast(d.vatIncluded===true?'שים לב: המחירים בהצעה כוללים מע״מ. בדוק לפני אישור.':d.vatIncluded===false?'המחירים בהצעה לפני מע״מ. בדוק לפני אישור.':'בדוק את השורות לפני אישור.');
}catch(e){A.toast(await errMsg(e))}
finally{btn.disabled=false;btn.innerHTML=lbl}};
i.click()}
function mount(){
const imp=document.getElementById('btnImport');if(!imp||document.getElementById('btnQuoteImp'))return;
const b=document.createElement('button');b.type='button';b.className='btn ghost';b.id='btnQuoteImp';b.textContent='העלה הצעת מחיר מחנות';
b.onclick=()=>pick(b);imp.after(b)}
new MutationObserver(mount).observe(document.body,{childList:true,subtree:true});mount();
window.__qi={num};
})();
