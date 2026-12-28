/* Public navigation state only. All buying and account actions retain their original handlers. */
(()=>{
 function markNavigation(){
  const current=location.pathname.replace(/\/$/,'')||'/';
  document.querySelectorAll('.cb-subnav-links a').forEach(link=>{
   const url=new URL(link.href,location.origin),path=url.pathname.replace(/\/$/,'')||'/';
   const match=path===current&&url.search===location.search&&!link.hasAttribute('onclick')&&!link.classList.contains('cb-discover');
   if(match)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
  });
  const hash=location.hash.toLowerCase();
  const dockPath=(current==='/' && hash.startsWith('#/shop'))?'/shop':(current==='/' && hash.startsWith('#/account'))?'/account':(current==='/' && hash.startsWith('#/wishlist'))?'/wishlist':current;
  const selected = dockPath==='/'?'/':dockPath.startsWith('/wishlist')?'/wishlist/':dockPath.startsWith('/account')?'/account/':/^\/(?:cart|bag)(?:\/|$)/.test(dockPath)?'/cart/':/^\/(?:shop|product|category|categories|brands?|bundles|snack-boxes)(?:\/|$)/.test(dockPath)?'/shop/':'';
  document.querySelectorAll('.cb-mobile-dock :is(a,button)').forEach(link=>{
   const match=selected==='/cart/'?link.classList.contains('cb-dock-bag'):!!selected && link.getAttribute('href')===selected && !link.hasAttribute('onclick');
   if(match)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
  });
 }
 document.addEventListener('click',()=>queueMicrotask(markNavigation));
 window.addEventListener('popstate',markNavigation);
 window.addEventListener('hashchange',markNavigation);
 document.addEventListener('DOMContentLoaded',markNavigation);
 markNavigation();
})();
