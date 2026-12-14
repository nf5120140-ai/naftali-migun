/* קבלה: בהעברה בנקאית כתוב "מבנק" (הבנק של המשלם) ולא "לבנק" — בתצוגה, בהדפסה, ב-PDF ובקישור ללקוח */
(function(){
const fix=s=>s.replace(/(^|· )לבנק /g,'$1מבנק ');
function walk(root){
const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
while((n=w.nextNode())){const v=n.nodeValue;
if(v.indexOf('לבנק')<0)continue;
if(v.trim()==='לבנק'){const p=n.parentElement;if(p&&p.closest('label'))n.nodeValue=v.replace('לבנק','מבנק (של המשלם)');continue}
if(n.parentElement&&n.parentElement.closest('.qdoc,#printArea')){const f=fix(v);if(f!==v)n.nodeValue=f}}}
new MutationObserver(ms=>{for(const m of ms)m.addedNodes.forEach(x=>{if(x.nodeType===1)walk(x);else if(x.nodeType===3&&x.parentElement)walk(x.parentElement)})}).observe(document.body,{childList:true,subtree:true});
walk(document.body);
const js=JSON.stringify;
JSON.stringify=function(o){try{if(o&&o.kind==='receipt'&&typeof o.html==='string'){o=Object.assign({},o,{html:fix(o.html).replace(/>לבנק /g,'>מבנק ')})}}catch(e){}
return js.apply(this,[o].concat([].slice.call(arguments,1)))};
})();
