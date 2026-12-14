/* סריקת ברקוד מתמונה בגלריה, בתוך חלון הסריקה הקיים */
(function(){
let zP=null;
const loadZ=()=>window.ZXingBrowser?Promise.resolve(window.ZXingBrowser):(zP||(zP=new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/umd/zxing-browser.min.js';s.onload=()=>res(window.ZXingBrowser);s.onerror=()=>{zP=null;rej(new Error('z'))};document.head.appendChild(s)})));
async function loadImg(file){
if(window.createImageBitmap){try{return await createImageBitmap(file)}catch(e){}}
const u=URL.createObjectURL(file);
return new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=rej;im.src=u})}
function canvasOf(img,max){
const w=img.width||img.naturalWidth,h=img.height||img.naturalHeight,k=Math.min(1,max/Math.max(w,h));
const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);return c}
async function decode(file){
const img=await loadImg(file),sizes=[2000,1200,700];
if('BarcodeDetector' in window){
let f;try{f=await BarcodeDetector.getSupportedFormats()}catch(e){}
const det=new BarcodeDetector(f&&f.length?{formats:f}:undefined);
for(const s of sizes){try{const r=await det.detect(canvasOf(img,s));if(r&&r[0]&&r[0].rawValue)return r[0].rawValue}catch(e){}}}
const Z=await loadZ(),rd=new Z.BrowserMultiFormatReader();
for(const s of sizes){const c=canvasOf(img,s);
try{const r=rd.decodeFromCanvas(c);if(r)return r.getText()}catch(e){}
try{const r=await rd.decodeFromImageUrl(c.toDataURL('image/png'));if(r)return r.getText()}catch(e){}}
return null}
function enhance(ov){
const f=ov.querySelector('#scF');if(!f||ov.querySelector('#scGal'))return;
const wrap=document.createElement('div');wrap.style.cssText='margin-top:10px';
const b=document.createElement('button');b.type='button';b.id='scGal';b.className='btn';b.style.width='100%';b.textContent='בחר תמונה מהגלריה';
const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.hidden=true;inp.id='scFile';
b.onclick=()=>inp.click();
inp.onchange=async()=>{
const file=inp.files&&inp.files[0];inp.value='';if(!file)return;
const msg=ov.querySelector('#scMsg');msg.textContent='קורא את התמונה…';b.disabled=true;
try{const v=await decode(file);
if(v){ov.querySelector('#scIn').value=v;f.requestSubmit()}
else msg.textContent='לא נמצא ברקוד בתמונה. נסה תמונה חדה וקרובה יותר, או הקלד ידנית.'}
catch(e){msg.textContent='לא הצלחתי לקרוא את התמונה.'}
finally{b.disabled=false}};
wrap.appendChild(b);wrap.appendChild(inp);f.after(wrap)}
new MutationObserver(()=>document.querySelectorAll('.scan-ov').forEach(enhance)).observe(document.body,{childList:true});
})();
