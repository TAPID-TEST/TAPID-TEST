/* Employer portal: mobile bottom navigation and "More" hub. */
(function(){
  const main=document.querySelector('.dashboard-section')?.parentElement; if(!main) return;
  const hub=document.createElement('section');hub.className='dashboard-section card em-hub';hub.dataset.section='more';hub.hidden=true;
  const row=(t,icon,title,sub)=>`<button type="button" data-jump="${t}"><i class="fa-solid ${icon}"></i><span><strong>${title}</strong>${sub?`<small>${sub}</small>`:''}</span><i class="fa-solid fa-chevron-right"></i></button>`;
  hub.innerHTML=`<div class="section-head"><div><h2>More</h2></div></div>
  <div class="em-group"><h3>Recruiting</h3>${row('students','fa-user-group','All connections','Everyone you saved or connected with')}${row('match','fa-magnifying-glass','Find the best fit','Describe who you need, see who matches')}${row('reminders','fa-bell-concierge','Reminders','Follow-ups that are due')}${row('events','fa-chart-column','Event results','How each career fair went')}${row('notifications','fa-bell','Notifications','')}</div>
  <div class="em-group"><h3>Account</h3>${row('company','fa-building','Company profile','')}${row('recruiter','fa-id-badge','Recruiter profile','')}<button type="button" id="emLogout"><i class="fa-solid fa-arrow-right-from-bracket"></i><span><strong>Log out</strong></span></button></div>`;
  main.appendChild(hub);
  const nav=document.createElement('nav');nav.className='em-tabs';nav.setAttribute('aria-label','Main');
  const tab=(t,icon,label,dot)=>`<button type="button" data-jump="${t}" data-tab="${t}"><i class="fa-solid ${icon}"></i><span>${label}</span>${dot?`<b id="${dot}" hidden></b>`:''}</button>`;
  nav.innerHTML=tab('home','fa-house','Home')+tab('pipeline','fa-table-columns','Candidates')+tab('requests','fa-inbox','Requests','emReqDot')+tab('messages','fa-message','Messages','emMsgDot')+tab('more','fa-ellipsis','More');
  document.body.appendChild(nav);
  document.getElementById('emLogout').onclick=()=>document.getElementById('logoutBtn').click();
  const moreSet=['more','students','match','reminders','events','notifications','company','recruiter'];
  function sync(){const v=[...document.querySelectorAll('.dashboard-section')].find(x=>!x.hidden);const n=v?v.dataset.section:'home';const t=moreSet.includes(n)?'more':n;nav.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));
    document.querySelectorAll('.dashboard-section:not([data-section=home]):not([data-section=more]):not([data-section=pipeline]):not([data-section=requests]):not([data-section=messages])').forEach(sec=>{if(!sec.querySelector(':scope>.em-back')){const b=document.createElement('button');b.type='button';b.className='em-back';b.innerHTML='<i class="fa-solid fa-chevron-left"></i> Back';b.dataset.jump=moreSet.includes(sec.dataset.section)?'more':'home';sec.prepend(b);}});
    const rb=document.getElementById('requestBadge');document.getElementById('emReqDot').hidden=!rb||!(+rb.textContent>0);}
  document.addEventListener('click',()=>setTimeout(sync,0));
  setInterval(sync,2000);sync();
})();
