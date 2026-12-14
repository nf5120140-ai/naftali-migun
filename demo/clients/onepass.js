/* סיסמה אחת: אחרי כניסה לחשבון, אם הקוד הראשי זהה לסיסמת החשבון, התיק נפתח לבד בלי לבקש שוב */
(function(){
let stash=null,t=null;
document.addEventListener('submit',e=>{
const f=e.target;if(!f||f.id!=='loginForm')return;
const p=f.querySelector('#pw');if(!p||!p.value)return;
stash=p.value;clearTimeout(t);t=setTimeout(()=>{stash=null},120000)},true);
function tryOpen(){
const f=document.getElementById('lockForm');if(!f||!stash||f.dataset.op)return;
if(f.querySelector('#pw2'))return; /* תיק חדש: לא ממלאים אוטומטית */
const i=f.querySelector('#pw1');if(!i)return;
f.dataset.op='1';const v=stash;stash=null;
i.value=v;
const err=f.querySelector('#lockErr');if(err)err.textContent='פותח את התיק…';
try{f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}))}catch(e){}
setTimeout(()=>{
const g=document.getElementById('lockForm');if(!g||g!==f)return;
const e=g.querySelector('#lockErr'),x=g.querySelector('#pw1');
if(x){x.value='';x.focus()}
if(e)e.textContent='הקוד הראשי של התיק שונה מסיסמת החשבון, לכן צריך להקליד אותו כאן. המכשיר יזכור אותו עד שתלחץ "נעל" או "התנתק".'},4000)}
new MutationObserver(tryOpen).observe(document.body,{childList:true,subtree:true});
})();
