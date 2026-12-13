(function(){
  'use strict';
  const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
  let emailStates=new Map();
  let records=[],status='pending',review=null,universityUser=null;
  const when=v=>v?new Date(v).toLocaleDateString():'';
  function safeWebsite(value){try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)?url.href:null;}catch{return null;}}
  async function sendApprovalEmail(userId){
    const response=await tapid.client.functions.invoke('send-employer-approval-email',{body:{user_id:userId}});
    if(response.error||response.data?.error)throw new Error('Approval is saved. The email could not be sent yet. Set up the email service or use Retry approval email.');
    return response.data?.state==='sent'?'Approval email accepted by the email service.':'Approval email is being sent.';
  }
  const FREE=/@(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|aol|icloud|me|mac|proton|protonmail|gmx|mail|zoho|yandex|comcast|att|sbcglobal|verizon)\.[a-z.]+$/i;
  function emailTrust(r){if(r.status!=='pending')return '';const email=String(r.email||'').toLowerCase(),domain=email.split('@')[1]||'';
    if(FREE.test(email))return '<p class="trust-flag warn">⚠ Personal email address. Confirm this person works at the company before approving (for example, check LinkedIn or ask for a company email).</p>';
    const site=safeWebsite(r.website);let host='';try{host=site?new URL(site).hostname.replace(/^www\./,''):'';}catch(_){}
    if(host&&(domain===host||domain.endsWith('.'+host)))return '<p class="trust-flag ok">✓ Work email matches the company website ('+esc(host)+')</p>';
    return '<p class="trust-flag">Work email domain: <strong>'+esc(domain)+'</strong></p>';}
  (function(){const st=document.createElement('style');st.textContent='.trust-flag{margin:6px 0 0;font-size:.88rem;color:#4d5f56}.trust-flag.warn{padding:8px 10px;border-radius:10px;background:#fff6e0;border:1px solid #f0d58a;color:#5c4400}.trust-flag.ok{color:#15633f;font-weight:700}';document.head.appendChild(st);})();
  const PER=20;let page=0;
  (function(){const st=document.createElement('style');st.textContent=`
  #employerApprovalSection .approval-toolbar input[type=search]{padding:10px 14px;border:1px solid #dfe5df;border-radius:11px;min-width:260px;font:inherit;background:#fff}
  .ap-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 20px;align-items:center;background:#fff;border:1px solid #dfe5df;border-radius:14px;padding:14px 18px;margin:0 0 10px}
  .ap-row h3{margin:0;font-size:1.02rem;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
  .ap-chip{font-size:.72rem;font-weight:800;border-radius:999px;padding:3px 9px;background:#e8f1e6;color:#154734;white-space:nowrap}.ap-chip.wait{background:#fff6e0;color:#5c4400}.ap-chip.no{background:#f1f1ee;color:#5d6f65}
  .ap-line{margin:4px 0 0;font-size:.88rem;color:#4d5f56;overflow-wrap:anywhere}.ap-line a{color:#154734;font-weight:700}
  .ap-meta{margin:6px 0 0;font-size:.78rem;color:#6b7b72}.ap-meta details{display:inline}.ap-meta summary{cursor:pointer;display:inline;font-weight:700;color:#154734}
  .ap-desc{margin:6px 0 0;font-size:.86rem;color:#4d5f56;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  .ap-reason{margin:8px 0 0;font-size:.86rem;padding:8px 10px;border-radius:10px;background:#f6f7f4;border:1px solid #e6eae5;color:#34433b}
  .ap-acts{display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end}.ap-acts small{flex-basis:100%;text-align:right;color:#8a5a00;font-size:.76rem;font-weight:700}
  .ap-quiet{border:0;background:none;color:#8a2f1d;font-weight:800;cursor:pointer;padding:8px 6px;font-size:.86rem}.ap-quiet:hover{text-decoration:underline}
  .ap-pager{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin:14px 2px 0;color:#6b7b72;font-size:.86rem}.ap-pager>div{display:flex;align-items:center;gap:12px}.ap-pager b{color:#1f2a24}
  .ap-pg{border:1px solid #dfe5df;background:#fff;border-radius:11px;padding:8px 14px;font-weight:800;color:#154734;cursor:pointer}.ap-pg:disabled{color:#b3beb6;cursor:default}
  @media(max-width:720px){.ap-row{grid-template-columns:minmax(0,1fr)}.ap-acts{justify-content:flex-start}.ap-acts small{text-align:left}#employerApprovalSection .approval-toolbar input[type=search]{min-width:0;width:100%}}`;document.head.appendChild(st);})();
  const longDay=v=>v?new Date(v).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'';
  function actions(r){
    if(r.status==='pending')return `${r.email_confirmed?'':'<small>They have not confirmed their email yet</small>'}<button class="btn btn-primary" data-review="${esc(r.user_id)}" data-decision="verified" ${r.email_confirmed?'':'disabled'}>Approve</button><button class="btn btn-secondary" data-review="${esc(r.user_id)}" data-decision="rejected">Decline</button>`;
    if(r.status==='verified')return `<button class="ap-quiet" data-review="${esc(r.user_id)}" data-decision="rejected">Revoke approval</button>`;
    return `<button class="btn btn-secondary" data-review="${esc(r.user_id)}" data-decision="verified" ${r.email_confirmed?'':'disabled'}>Approve</button>`;
  }
  function render(){
    for(const key of ['pending','verified','rejected'])$(key+'Count').textContent=records.filter(r=>r.status===key).length;
    const query=$('approvalSearch').value.trim().toLowerCase(),rows=records.filter(r=>r.status===status&&[r.company_name,r.recruiter_name,r.email].join(' ').toLowerCase().includes(query));
    const pages=Math.max(1,Math.ceil(rows.length/PER));if(page>=pages)page=pages-1;const from=page*PER;
    const empty='<div class="card report-empty">'+(query?'No matching employers':status==='pending'?'No recruiters awaiting review':status==='verified'?'No approved recruiters':'No declined recruiters')+'</div>';
    $('approvalList').innerHTML=(rows.slice(from,from+PER).map(r=>{const website=safeWebsite(r.website),sent=emailStates.get(r.user_id)?.state==='sent';
      const chip=r.status==='pending'?'':r.status==='verified'?'<span class="ap-chip">Approved'+(r.reviewed_at?' '+esc(longDay(r.reviewed_at)):'')+'</span>':'<span class="ap-chip no">Declined'+(r.reviewed_at?' '+esc(longDay(r.reviewed_at)):'')+'</span>';
      return `<article class="ap-row"><div><h3>${esc(r.company_name)} ${chip}</h3>
        <p class="ap-line">${esc(r.recruiter_name)}${r.title?' · '+esc(r.title):''} · <a href="mailto:${esc(r.email)}">${esc(r.email)}</a>${website?` · <a href="${esc(website)}" target="_blank" rel="noopener">${esc(new URL(website).hostname.replace(/^www\./,''))} ↗</a>`:' · no website given'}</p>
        ${emailTrust(r)}${r.team_note?`<p class="ap-line" style="font-weight:700;color:${/^Invited/.test(r.team_note)?'#154734':'#9a3412'}">${esc(r.team_note)}</p>`:''}
        ${r.status==='pending'&&r.description?`<p class="ap-desc">${esc(r.description)}</p>`:''}
        ${r.status==='rejected'&&r.reason?`<p class="ap-reason"><strong>Reason given:</strong> ${esc(r.reason)}</p>`:''}
        <p class="ap-meta">Requested ${esc(longDay(r.requested_at))}${r.status==='verified'?(sent?' · Approval email sent':' · Can sign in now'):''}${(r.history||[]).length>1?` · <details><summary>History (${r.history.length})</summary>${r.history.map(h=>`<br>${esc(longDay(h.at))}: ${esc(h.status==='verified'?'Approved':'Declined')}${h.reason?' · '+esc(h.reason):''}`).join('')}</details>`:''}</p></div>
        <div class="ap-acts">${actions(r)}</div></article>`;}).join('')||empty)
      +(pages>1?`<div class="ap-pager"><span>Showing ${from+1}–${Math.min(from+PER,rows.length)} of ${rows.length}</span><div><button type="button" class="ap-pg" data-page="-1" ${page?'':'disabled'}>Previous</button><b>Page ${page+1} of ${pages}</b><button type="button" class="ap-pg" data-page="1" ${page<pages-1?'':'disabled'}>Next</button></div></div>`:'');
  }
  async function load(){
    $('refreshApprovals').disabled=true;
    try{const ctx=await requireUniversityCardAccess();universityUser=ctx.user;$('schoolName').textContent=ctx.admin.school_name;const r=await tapid.client.rpc('university_employer_approvals');if(r.error)throw r.error;records=r.data||[];const emails=await tapid.client.rpc('university_approval_email_status');emailStates=new Map((emails.data||[]).map(j=>[j.user_id,j]));render();}
    catch(e){tapid.setMessage($('approvalMessage'),e.code==='PGRST202'?'Install the university workspace SQL update to enable employer approvals.':e.message,'error');}
    finally{$('refreshApprovals').disabled=false;}
  }
  $('approvalTabs').onclick=e=>{const b=e.target.closest('[data-status]');if(!b)return;status=b.dataset.status;page=0;document.querySelectorAll('[data-status]').forEach(x=>x.classList.toggle('active',x===b));render();};
  $('approvalSearch').oninput=()=>{page=0;render();};
  $('approvalList').onclick=async e=>{const pg=e.target.closest('[data-page]');if(pg){page+=Number(pg.dataset.page);render();$('employerApprovalSection').scrollIntoView({block:'start'});return;}const emailButton=e.target.closest('[data-email]');if(emailButton){emailButton.disabled=true;try{await requireUniversityCardAccess(universityUser.id);const message=await sendApprovalEmail(emailButton.dataset.email);await load();tapid.setMessage($('approvalMessage'),message,'success');}catch(error){tapid.setMessage($('approvalMessage'),error.message,'error');}finally{emailButton.disabled=false;}return;}const b=e.target.closest('[data-review]');if(!b)return;const row=records.find(r=>r.user_id===b.dataset.review);review={row,decision:b.dataset.decision};$('reviewTitle').textContent=review.decision==='verified'?'Approve recruiter':'Decline / revoke approval';$('reviewIdentity').textContent=row.company_name+' · '+row.email;$('reviewReason').value='';$('reviewReason').required=review.decision==='rejected';$('requiredReason').textContent=review.decision==='rejected'?'(required)':'(optional)';$('confirmReview').textContent=review.decision==='verified'?'Approve recruiter':'Decline recruiter';tapid.setMessage($('reviewMessage'),'');$('reviewDialog').showModal();};
  for(const id of ['closeReview','cancelReview'])$(id).onclick=()=>$('reviewDialog').close();
  $('reviewForm').onsubmit=async e=>{e.preventDefault();if(!review)return;const reason=$('reviewReason').value.trim();if(review.decision==='rejected'&&!reason)return;tapid.setBusy($('confirmReview'),true,'Saving…');try{await requireUniversityCardAccess(universityUser.id);const r=await tapid.client.rpc('review_employer_account',{p_user_id:review.row.user_id,p_status:review.decision,p_reason:reason||null});if(r.error)throw r.error;$('reviewDialog').close();const approvedUser=review.decision==='verified'?review.row.user_id:null;review=null;let feedback='Recruiter approval updated.',feedbackType='success';if(approvedUser){try{feedback='Recruiter approved. '+await sendApprovalEmail(approvedUser);}catch(error){feedback='Recruiter approved. They can sign in and start recruiting now.';feedbackType='success';}}await load();window.dispatchEvent(new Event('tapid-employer-approval-updated'));tapid.setMessage($('approvalMessage'),feedback,feedbackType);}catch(e){tapid.setMessage($('reviewMessage'),e.message,'error');}finally{tapid.setBusy($('confirmReview'),false);}};
  $('refreshApprovals').onclick=load;$('logoutBtn').onclick=async()=>{await tapid.client.auth.signOut();sessionStorage.removeItem('tapid-university-explicit-login');location.replace('university-login.html');};load();
})();
