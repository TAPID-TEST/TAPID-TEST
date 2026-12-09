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
    try{const od=(typeof opportunityData!=='undefined')?opportunityData:null;if(od&&od.is_public!==false){const ty=(od.opportunity_types||[]).filter(t=>!/network/i.test(t));if(ty.length)facts.unshift(['fa-briefcase','Looking for '+(ty.length>1?ty.slice(0,-1).join(', ')+' or '+ty.at(-1):ty[0]).toLowerCase()]);if((od.desired_roles||[]).length)facts.splice(1,0,['fa-helmet-safety',od.desired_roles.slice(0,3).join(' · ')]);}}catch(_){}
    let factsList=null;if(facts.length){content.classList.add('pp-has-facts');factsList=document.createElement('ul');factsList.className='pp-facts';factsList.innerHTML=facts.map(([i,t])=>`<li><i class="fa-solid ${i}"></i>${esc(t)}</li>`).join('');}
    /* Side card stays short: "Civil Engineering · Cal Poly" on one line, year below. */
    const maj=$('major'),sch=$('school');if(maj&&sch&&sch.textContent.trim()){maj.textContent=[maj.textContent.trim(),sch.textContent.trim()].filter(Boolean).join(' · ');sch.hidden=true;}

    /* Primary actions: Save to Employer Portal, then Save Contact. Résumé moves to the contact block. */
    hero.querySelector('.primary-action-grid')?.classList.add('pp-actions');
    $('heroResumeBtn')?.classList.add('pp-gone');

    /* Contact & links block */
    const lines=[],socials=[];
    $('contactDetails')?.querySelectorAll('.contact-row').forEach(r=>{const k=(r.querySelector('span')?.textContent||'').trim(),a=r.querySelector('a');if(!a)return;
      if(/email/i.test(k))lines.push(['fa-solid fa-envelope','mail','Email',a.getAttribute('href'),a.textContent.trim()]);
      else if(/phone/i.test(k))lines.push(['fa-solid fa-phone','phone','Phone',a.getAttribute('href'),a.textContent.trim()]);
      else if(/website/i.test(k))socials.push(['social-website','fa-solid fa-globe','Website',a.getAttribute('href')]);});
    $('publicLinks')?.querySelectorAll('a.public-link').forEach(a=>{const ic=a.querySelector('.social-icon');socials.push([ic?.className.replace('social-icon','').trim()||'social-other',ic?.querySelector('i')?.className||'fa-solid fa-link',a.querySelector('strong')?.textContent.trim()||'Link',a.href]);});
    const resume=$('resumeBtn');const hasResume=!$('resumeSection').hidden&&resume&&resume.getAttribute('href')&&resume.getAttribute('href')!=='#';
    if(hasResume)socials.unshift(['pp-soc-resume','fa-solid fa-file-lines','Résumé',resume.href]);
    if(lines.length||socials.length){
      const box=document.createElement('div');box.className='pp-contact';
      box.innerHTML=`<div class="pp-contact-title">Contact &amp; links</div>`+
        lines.map(([i,c,l,h,v])=>`<a class="pp-line" href="${esc(h)}"><span class="pp-ic ${c}"><i class="${esc(i)}"></i></span><span class="pp-line-txt"><small>${esc(l)}</small><strong>${esc(v)}</strong></span><i class="fa-solid fa-chevron-right pp-line-go"></i></a>`).join('')+
        (socials.length?`<div class="pp-socials">${socials.map(([c,i,l,h])=>`<a class="pp-soc" href="${esc(h)}" target="_blank" rel="noopener"><span class="social-icon ${esc(c)}"><i class="${esc(i)}"></i></span><span>${esc(l)}</span></a>`).join('')}</div>`:'');
      hero.querySelector('.hero-connect-panel').appendChild(box);
      $('contactSection').classList.add('pp-gone');$('linksSection').classList.add('pp-gone');
    }

    /* About card */
    const bio=$('bio');
    if(bio&&!bio.hidden&&bio.textContent.trim()){const about=document.createElement('section');about.className='card public-section pp-about';about.innerHTML='<h2>About</h2>';about.appendChild(bio);const more=$('ppMore');if(more)about.appendChild(more);main.appendChild(about);}

    /* What I'm looking for: the quick facts (type, roles, location, timing) plus the student's own words, right after About. */
    let opp=$('opportunitiesSection');
    if(factsList){if(!opp||opp.hidden){opp=document.createElement('section');opp.className='card public-section';opp.id='ppLooking';opp.innerHTML='<h2></h2>';}opp.querySelector('h2').after(factsList);opp.hidden=false;}
    if(opp&&!opp.hidden)main.appendChild(opp);
    /* Experience and projects: every entry in the student's order; each opens to read more. */
    [['experiencesSection','Experience'],['skillsSection',null],['projectsSection','Projects']].forEach(([id,label])=>{const sec=$(id);if(sec&&!sec.hidden){const h=sec.querySelector('h2');if(h&&label)h.textContent=label;main.appendChild(sec);}});
    ['featuredExperienceSection','featuredProjectSection'].forEach(id=>$(id)?.classList.add('pp-gone'));
    ['organizationsSection','certificationsSection','recommendationsSection'].forEach(id=>{const el=$(id);if(el&&!el.hidden)main.appendChild(el);});
    if(opp){const h=opp.querySelector('h2');if(h)h.textContent='What I’m looking for';}
    const org=$('organizationsSection');if(org){const h=org.querySelector('h2');if(h)h.textContent='Leadership & involvement';}
    content.querySelector('.public-portfolio-grid')?.classList.add('pp-gone');
    const fit=()=>{side.style.top=Math.min(18,innerHeight-side.offsetHeight-18)+'px';};fit();addEventListener('resize',fit);setTimeout(fit,600);
    $('resumeSection')?.classList.add('pp-gone');
    // Entries with nothing more to show: drop "Read more" and stop them expanding into an empty box.
    document.querySelectorAll('details').forEach(d=>{const body=d.querySelector('.public-entry-body');const label=d.querySelector('.pp-more-label');
      if(body&&label&&!body.textContent.trim()&&!body.querySelector('img,a,video')){label.remove();d.addEventListener('toggle',()=>{if(d.open)d.open=false;});d.querySelector('summary').style.cursor='default';}});
  }
  build();
})();
