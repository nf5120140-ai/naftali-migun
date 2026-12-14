(function(){
const tr=v=>String(v==null?'':v).trim();
let P=null;
const load=()=>window.qrcode?Promise.resolve(window.qrcode):(P||(P=new Promise((res,rej)=>{const s=document.createElement('script');s.src='qrcode.js';s.onload=()=>res(window.qrcode);s.onerror=()=>{P=null;rej(new Error('qr'))};document.head.appendChild(s)})));
async function pv(inp){
const host=inp.closest('.dev-grid');if(!host)return;
let box=host.nextElementSibling;
if(!box||!box.dataset.cqr){box=document.createElement('div');box.dataset.cqr='1';box.style.cssText='margin:6px 0 10px';host.after(box)}
const v=tr(inp.value);
if(!v){box.innerHTML='';box._v='';return}
if(box._v===v)return;box._v=v;
try{const Q=await load();Q.stringToBytes=Q.stringToBytesFuncs['UTF-8'];const q=Q(0,'M');q.addData(v);q.make();
if(box._v!==v)return;
box.innerHTML='<div style="width:130px;height:130px;background:#fff;border:1px solid #ddd">'+q.createSvgTag({cellSize:4,margin:12,scalable:true}).replace('<svg ','<svg style="width:100%;height:100%;display:block" ')+'</div>'}catch(e){box.innerHTML=''}}
let t;
const scan=()=>document.querySelectorAll('input[id^="eq_"][id$="_cloud"]').forEach(pv);
new MutationObserver(()=>{clearTimeout(t);t=setTimeout(scan,100)}).observe(document.body,{childList:true,subtree:true});
document.addEventListener('input',e=>{const x=e.target;if(x&&x.id&&/^eq_\d+_cloud$/.test(x.id))pv(x)});
})();
