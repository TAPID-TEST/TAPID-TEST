/* Employer portal: mobile bottom navigation and "More" hub. */
(function(){
  const main=document.querySelector('.dashboard-section')?.parentElement; if(!main) return;
  const hub=document.createElement('section');hub.className='dashboard-section card em-hub';hub.dataset.section='more';hub.hidden=true;
  const row=(t,icon,title,sub)=>`<button type="button" data-jump="${t}"><i class="fa-solid ${icon}"></i><span><strong>${title}</strong>${sub?`<small>${sub}</small>`:''}</span><i class="fa-solid fa-chevron-right"></i></button>`;
  hub.innerHTML=`<div class="section-head"><div><h2>More</h2></div></div>
  <div class="em-group"><h3>Recruiting</h3>${row('messages','fa-message','Messages','')}</div>
  <div class="em-group"><h3>Account</h3>${row('company','fa-building','Company profile','')}${row('recruiter','fa-id-badge','Recruiter profile','')}<button type="button" id="emLogout"><i class="fa-solid fa-arrow-right-from-bracket"></i><span><strong>Log out</strong></span></button></div>`;
  main.appendChild(hub);
  const nav=document.createElement('nav');nav.className='em-tabs';nav.setAttribute('aria-label','Main');
  const tab=(t,icon,label,dot)=>`<button type="button" data-jump="${t}" data-tab="${t}"><i class="fa-solid ${icon}"></i><span>${label}</span>${dot?`<b id="${dot}" hidden></b>`:''}</button>`;
  nav.innerHTML=tab('home','fa-house','Home')+tab('students','fa-user-group','Candidates')+tab('hiring','fa-briefcase','Hiring','emHireDot')+tab('inbox','fa-inbox','Inbox','emReqDot')+tab('more','fa-ellipsis','More');
  document.body.appendChild(nav);
  document.getElementById('emLogout').onclick=()=>document.getElementById('logoutBtn').click();
  const moreSet=['more','messages','company','recruiter'];const inboxSet=['notifications','requests','reminders'];
  function sync(){const v=[...document.querySelectorAll('.dashboard-section')].find(x=>!x.hidden);const n=v?v.dataset.section:'home';const t=moreSet.includes(n)?'more':inboxSet.includes(n)?'inbox':n;nav.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));
    document.querySelectorAll('.dashboard-section:not([data-section=home]):not([data-section=more]):not([data-section=pipeline]):not([data-section=students]):not([data-section=requests]):not([data-section=notifications]):not([data-section=reminders]):not([data-section=hiring])').forEach(sec=>{if(!sec.querySelector(':scope>.em-back')){const b=document.createElement('button');b.type='button';b.className='em-back';b.innerHTML='<i class="fa-solid fa-chevron-left"></i> Back';b.dataset.jump=moreSet.includes(sec.dataset.section)?'more':'home';sec.prepend(b);}});
    const dot=(id,src)=>{const s=document.getElementById(src),d=document.getElementById(id);if(d)d.hidden=!s||s.hidden||!(+s.textContent>0);};dot('emReqDot','inboxCount');dot('emHireDot','hiringCount');}
  document.addEventListener('click',()=>setTimeout(sync,0));
  setInterval(sync,2000);sync();
})();
