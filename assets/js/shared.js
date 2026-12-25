/* One shared interaction layer for all ShopGlow pages */
(()=> {
 const header=document.getElementById("site-header");
 if(header){
  const update=()=>header.classList.toggle("is-floating",(window.scrollY||document.documentElement.scrollTop||0)>70);
  window.addEventListener("scroll",update,{passive:true});
  window.addEventListener("pageshow",update);
  window.addEventListener("resize",update,{passive:true});
  update();
 }
 const targets=document.querySelectorAll("main > section, .service, .package, .sgp-card, .step, .team-card, .value, .cta-box, .trust-inner span");
 if(!("IntersectionObserver" in window)){targets.forEach(el=>el.classList.add("is-visible"));return;}
 const observer=new IntersectionObserver((entries,obs)=>entries.forEach(entry=>{
  if(entry.isIntersecting){entry.target.classList.add("is-visible");obs.unobserve(entry.target);}
 }),{threshold:.12,rootMargin:"0px 0px -35px 0px"});
 targets.forEach((el,index)=>{el.classList.add("scroll-reveal");if(el.matches(".service,.step,.trust-inner span"))el.style.transitionDelay=(index%4)*75+"ms";observer.observe(el);});
})();