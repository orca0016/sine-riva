export const startupGuard = `(function(){
  var native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  if (native && 'serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(function(regs) {
      regs.forEach(function(r) { r.unregister(); });
    }).catch(function(){});
    if ('caches' in window) caches.keys().then(function(keys) {
      keys.filter(function(k) { return k.indexOf('cineriva-shell-') === 0; }).forEach(function(k) { caches.delete(k); });
    }).catch(function(){});
  }
  setTimeout(function() {
    if (document.documentElement.dataset.appReady === 'true' || !document.body) return;
    var box = document.createElement('div');
    box.setAttribute('role', 'alert');
    box.setAttribute('dir', 'rtl');
    box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-content:center;gap:16px;padding:24px;text-align:center;background:#0b0c0e;color:#f4f3ee;font:16px sans-serif';
    var message = document.createElement('div');
    message.textContent = 'راه‌اندازی طول کشید. دوباره تلاش کنید.';
    var button = document.createElement('button');
    button.textContent = 'تلاش دوباره';
    button.style.cssText = 'padding:12px;border:0;border-radius:12px;background:#d7ff63;color:#111';
    button.onclick = function() { location.reload(); };
    box.appendChild(message); box.appendChild(button); document.body.appendChild(box);
    var observer = new MutationObserver(function() {
      if (document.documentElement.dataset.appReady === 'true') { box.remove(); observer.disconnect(); }
    });
    observer.observe(document.documentElement, { attributes: true });
  }, 15000);
})()`;