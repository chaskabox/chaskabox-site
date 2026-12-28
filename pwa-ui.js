(() => {
  'use strict';
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const installs = [...document.querySelectorAll('[data-cb-install]')];
  const buttons = [...document.querySelectorAll('[data-cb-install-button]')];
  const helps = [...document.querySelectorAll('[data-cb-install-help]')];
  let prompt = null;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const show = () => installs.forEach(install => { install.hidden = standalone(); });
  const hide = () => { installs.forEach(e=>e.hidden=true); helps.forEach(e=>e.hidden=true); };
  if (installs.length && buttons.length) {
    show();
    window.addEventListener('beforeinstallprompt', event => {
      if (standalone()) return;
      event.preventDefault(); prompt = event; show();
    });
    window.addEventListener('appinstalled', () => { prompt = null; hide(); });
    matchMedia('(display-mode: standalone)').addEventListener?.('change', show);
    buttons.forEach(button => button.addEventListener('click', async () => {
      if (standalone()) return;
      if (prompt) {
        const pending = prompt; prompt = null;
        try { await pending.prompt(); const result = await pending.userChoice; if (result.outcome === 'accepted') { hide(); } return; } catch {}
      }
      const help=button.closest('[data-cb-install]')?.querySelector('[data-cb-install-help]') || helps.find(e=>!e.closest('[data-cb-install]'));
      if (!help) return;
      help.textContent = ios ? 'In Safari, tap Share, then Add to Home Screen.' : 'Open your browser menu and choose Install ChaskaBox, Install page as app, or Add to Dock if supported.';
      help.hidden = false;
      help.scrollIntoView({block:'nearest'});
    }));
  }
  function activeDock() {
    const path = location.pathname.toLowerCase();
    const hash = location.hash.toLowerCase();
    const target = path === '/' && (hash === '' || hash === '#/' || hash === '#') ? '/' : path.startsWith('/wishlist') || hash.startsWith('#/wishlist') ? '/wishlist/' : path.startsWith('/account') || hash.startsWith('#/account') ? '/account/' : path.startsWith('/shop') || path.startsWith('/category') || path.startsWith('/brand') || path.startsWith('/bundles') || path.startsWith('/product') || path.startsWith('/snack-boxes') || hash.startsWith('#/shop') ? '/shop/' : '';
    document.querySelectorAll('.cb-mobile-dock a').forEach(a => {
      const active = !!target && a.getAttribute('href') === target && !a.hasAttribute('onclick');
      if (active) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
    });
  }
  activeDock();
  window.addEventListener('hashchange', activeDock);
  window.addEventListener('popstate', activeDock);
  if ('serviceWorker' in navigator && window.isSecureContext) {
    // Register after first render. No version prompt or automatic reload.
    const register = () => navigator.serviceWorker.register('/chaskabox-sw.js',{scope:'/'}).catch(()=>{});
    if (document.readyState === 'complete') register(); else window.addEventListener('load', register, {once:true});
  }
})();
