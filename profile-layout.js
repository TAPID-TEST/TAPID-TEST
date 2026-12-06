/* Public profile layout: identity card first (side column on desktop), then About, work, skills, goals, credentials. */
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
  function ready(){return !$('publicContent').hidden && $('name').textContent.trim();}
  function build(){
    if(!ready()) return setTimeout(build,120);
    if(document.querySelector('.pp-layout')) return;
    const content=$('publicContent'),hero=content.querySelector('.public-hero');
    const layout=document.createElement('div');layout.className='pp-layout';
    const side=document.createElement('aside');side.className='pp-side';
    const main=document.createElement('div');main.className='pp-main';
    layout.append(side,main);content.prepend(layout);
    side.appendChild(hero);

    /* Quick facts from career interests + location */
    const facts=[];
    content.querySelectorAll('.career-public-practical > div').forEach(p=>{const k=p.querySelector('dt')?.textContent.trim()||'',v=p.querySelector('dd')?.textContent.trim()||'';
      if(/available/i.test(k))facts.push(['fa-calendar-check','Available '+v]);
      else if(/relocat/i.test(k))facts.push(['fa-plane',v]);
      else if(/location/i.test(k))facts.push(['fa-location-dot','Prefers '+v]);});
    let city='';$('contactDetails')?.querySelectorAll('.contact-row').forEach(r=>{if(/location/i.test(r.querySelector('span')?.textContent||''))city=r.querySelector('strong,a')?.textContent.trim()||'';});
    if(city)facts.unshift(['fa-house','Based in '+city]);
    if(facts.length){content.classList.add('pp-has-facts');const f=document.createElement('ul');f.className='pp-facts';f.innerHTML=facts.map(([i,t])=>`<li><i class="fa-solid ${i}"></i>${esc(t)}</li>`).join('');hero.querySelector('.public-identity-row').after(f);}

    /* Contact + links as one tidy row of buttons */
    const items=[];
    $('contactDetails')?.querySelectorAll('.contact-row').forEach(r=>{const k=(r.querySelector('span')?.textContent||'').trim(),a=r.querySelector('a');if(!a)return;
      if(/email/i.test(k))items.push(['fa-solid fa-envelope','Email',a.getAttribute('href'),a.textContent.trim()]);
      else if(/phone/i.test(k))items.push(['fa-solid fa-phone','Call',a.getAttribute('href'),a.textContent.trim()]);
      else if(/website/i.test(k))items.push(['fa-solid fa-globe','Website',a.getAttribute('href'),a.textContent.trim()]);});
    $('publicLinks')?.querySelectorAll('a.public-link').forEach(a=>{const icon=a.querySelector('.social-icon i')?.className||'fa-solid fa-link';const label=a.querySelector('strong')?.textContent.trim()||'Link';items.push([icon,label,a.href,label,true]);});
    if(items.length){const row=document.createElement('div');row.className='pp-reach';row.innerHTML=items.map(([i,l,h,title,ext])=>`<a href="${esc(h)}" ${ext?'target="_blank" rel="noopener"':''} title="${esc(title)}"><i class="${esc(i)}"></i><span>${esc(l)}</span></a>`).join('');
      hero.querySelector('.hero-connect-panel').appendChild(row);
      const det=document.createElement('p');det.className='pp-reach-text';det.textContent=items.filter(x=>/Email|Call/.test(x[1])).map(x=>x[3]).join(' · ');if(det.textContent)row.after(det);
      $('contactSection').hidden=true;$('linksSection').hidden=true;$('contactSection').classList.add('pp-gone');$('linksSection').classList.add('pp-gone');}

    /* About card */
    const bio=$('bio');
    if(bio&&!bio.hidden&&bio.textContent.trim()){const about=document.createElement('section');about.className='card public-section pp-about';about.innerHTML='<h2>About</h2>';about.appendChild(bio);const more=$('ppMore');if(more)about.appendChild(more);main.appendChild(about);}

    /* Experience: featured first, the rest expands in place */
    function merge(featId,allId,listId,btnId,label){
      const feat=$(featId),all=$(allId),list=$(listId),btn=$(btnId);if(!feat||!all)return;
      if(feat.hidden){ if(!all.hidden){all.querySelector('h2').textContent=label;main.appendChild(all);} return; }
      main.appendChild(feat);
      if(list&&list.children.length){list.hidden=true;list.classList.add('pp-rest');btn.before(list);all.hidden=true;all.classList.add('pp-gone');
        btn.onclick=()=>{list.hidden=!list.hidden;btn.textContent=list.hidden?`Show ${list.children.length} more`:'Show less';};btn.textContent=`Show ${list.children.length} more`;}
    }
    merge('featuredExperienceSection','experiencesSection','publicExperiences','showAllExperiencesBtn','Experience');
    merge('featuredProjectSection','projectsSection','publicProjects','showAllProjectsBtn','Projects');
    ['skillsSection','opportunitiesSection','organizationsSection','certificationsSection','recommendationsSection'].forEach(id=>{const el=$(id);if(el&&!el.hidden)main.appendChild(el);});
    const opp=$('opportunitiesSection');if(opp){const h=opp.querySelector('h2');if(h)h.textContent='What I’m looking for';}
    const org=$('organizationsSection');if(org){const h=org.querySelector('h2');if(h)h.textContent='Leadership & involvement';}
    content.querySelector('.public-portfolio-grid')?.classList.add('pp-gone');
    $('resumeSection')?.classList.add('pp-gone');
  }
  build();
})();
