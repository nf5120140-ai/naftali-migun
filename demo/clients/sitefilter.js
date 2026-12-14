(function(){
let sel='';
function apply(){
document.querySelectorAll('.devs').forEach(devs=>{
const gs=[...devs.querySelectorAll(':scope>.site-g')];
let bar=devs.previousElementSibling;if(bar&&!bar.dataset.sf)bar=null;
if(gs.length<2){if(bar)bar.remove();gs.forEach(g=>{g.hidden=false});return}
const names=gs.map(g=>{const t=g.firstElementChild.firstElementChild.textContent.replace(/\s*\(\d+\)\s*$/,'').trim();g.dataset.site=t;return t});
if(sel&&!names.includes(sel))sel='';
const key=names.join('|')+'#'+sel;
if(!bar){bar=document.createElement('div');bar.dataset.sf='1';bar.style.cssText='display:flex;flex-wrap:wrap;gap:6px;margin:8px 0';devs.before(bar)}
if(bar.dataset.k!==key){bar.dataset.k=key;bar.innerHTML='';
[['','הכול']].concat(names.map(n=>[n,n.replace(/^אתר:\s*/,'')])).forEach(([v,l])=>{const b=document.createElement('button');b.type='button';b.className='btn'+(sel===v?' primary':'');b.textContent=l;b.onclick=()=>{sel=v;apply()};bar.appendChild(b)})}
gs.forEach(g=>{g.hidden=!!sel&&g.dataset.site!==sel})})}
new MutationObserver(()=>apply()).observe(document.body,{childList:true,subtree:true});
apply();
})();
