/* One shared interaction layer for all ShopGlow pages */
(()=> {
 const root=document.body;
 const themeKey="shopglow-theme";
 let saved="light";
 try{saved=localStorage.getItem(themeKey)||"light";}catch(e){}
 const applyTheme=theme=>{
  const dark=theme==="dark";
  root.dataset.theme=dark?"dark":"light";
  document.querySelectorAll(".theme-toggle").forEach(button=>{
   button.setAttribute("aria-label",dark?"Switch to light mode":"Switch to dark mode");
   button.setAttribute("title",dark?"Switch to light mode":"Switch to dark mode");
   button.innerHTML=dark
    ?'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>'
    :'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z"/></svg>';
  });
 };
 applyTheme(saved);
 document.addEventListener("click",event=>{
  const button=event.target.closest(".theme-toggle");
  if(!button)return;
  const next=root.dataset.theme==="dark"?"light":"dark";
  applyTheme(next);
  try{localStorage.setItem(themeKey,next);}catch(e){}
 });

 const header=document.getElementById("site-header");
 if(header){
  const update=()=>header.classList.toggle("is-floating",(window.scrollY||document.documentElement.scrollTop||0)>70);
  window.addEventListener("scroll",update,{passive:true});
  window.addEventListener("pageshow",update);
  window.addEventListener("resize",update,{passive:true});
  update();
 }
 const targets=document.querySelectorAll("main > section, .service, .package, .sgp-card, .step, .team-card, .value, .cta-box, .trust-inner span, .hero-portrait");
 if(!("IntersectionObserver" in window)){targets.forEach(el=>el.classList.add("is-visible"));return;}
 const observer=new IntersectionObserver((entries,obs)=>entries.forEach(entry=>{
  if(entry.isIntersecting){entry.target.classList.add("is-visible");obs.unobserve(entry.target);}
 }),{threshold:.12,rootMargin:"0px 0px -35px 0px"});
 targets.forEach((el,index)=>{el.classList.add("scroll-reveal");if(el.matches(".service,.step,.trust-inner span"))el.style.transitionDelay=(index%4)*75+"ms";observer.observe(el);});
})();