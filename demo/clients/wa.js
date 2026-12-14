/* WhatsApp links: on Android open WhatsApp Business (com.whatsapp.w4b); falls back to the normal link if it is not installed */
(function(){
const A=window.App,open0=A.openUrl;
A.openUrl=u=>{
const m=/^https:\/\/wa\.me\/(\d+)\?text=(.*)$/.exec(u||'');
if(m&&/android/i.test(navigator.userAgent||''))u='intent://send/?phone='+m[1]+'&text='+m[2]+'#Intent;scheme=whatsapp;package=com.whatsapp.w4b;S.browser_fallback_url='+encodeURIComponent(u)+';end';
return open0(u);
};
})();
