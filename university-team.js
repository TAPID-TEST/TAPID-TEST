/* University Team: the main account approves, declines and removes staff for its university. */
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
  const day=v=>v?new Date(v).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'';
  const FREE=/@(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|aol|icloud|me|mac|proton|protonmail|gmx)\.[a-z.]+$/i;
  let rows=[],owner=false;
  const signup=new URL('university-signup.html',location.href).href.replace(/^https?:\/\/[^/]+\/(?:[^?]*\/)?university-signup\.html/,'https://tapidcard.com/university-signup.html');
  $('teamSignupLink').textContent=signup.replace('https://','');
  $('teamCopyLink').onclick=async e=>{try{await navigator.clipboard.writeText(signup);e.target.textContent='Copied';setTimeout(()=>e.target.textContent='Copy link',1500);}catch(_){prompt('Copy this link',signup);}};
  function card(r){
    const status=r.role==='owner'?'<span class="team-pill owner">Main account</span>':r.verification_status==='verified'?'<span class="team-pill ok">Active</span>':r.verification_status==='pending'?'<span class="team-pill wait">Waiting for approval</span>':'<span class="team-pill off">No access</span>';
    const warn=r.verification_status==='pending'&&r.role!=='owner'&&FREE.test(r.email||'')?'<small class="team-warn">⚠ Personal email. Confirm this person works in Career Services before approving.</small>':'';
    let actions='';
    if(owner&&!r.is_me&&r.role!=='owner'){
      if(r.verification_status==='pending')actions=`<button class="btn btn-primary" data-act="verified" data-id="${r.user_id}">Approve</button><button class="btn btn-secondary" data-act="rejected" data-id="${r.user_id}">Decline</button>`;
      else if(r.verification_status==='verified')actions=`<button class="btn btn-secondary" data-act="rejected" data-id="${r.user_id}">Remove access</button>`;
      else actions=`<button class="btn btn-secondary" data-act="verified" data-id="${r.user_id}">Restore access</button>`;
    }
    return `<article class="team-row ${r.verification_status==='pending'?'pending':''}"><div class="team-avatar">${esc((r.admin_name||r.email||'?').trim().charAt(0).toUpperCase())}</div><div class="team-info"><strong>${esc(r.admin_name||'Unnamed')}${r.is_me?' <span class="subtle">(you)</span>':''}</strong><small>${esc([r.admin_title,r.email].filter(Boolean).join(' · '))}</small><small class="subtle">${r.verification_status==='pending'?'Requested '+day(r.created_at):r.reviewed_at?'Updated '+day(r.reviewed_at):'Joined '+day(r.created_at)}</small>${warn}</div><div class="team-status">${status}</div><div class="team-actions">${actions}</div></article>`;
  }
  function render(){
    const pending=rows.filter(r=>r.verification_status==='pending').length;
    $('teamRoleBadge').textContent=owner?'Main account':'Staff account';
    $('teamIntro').textContent=owner?'You are the main account for your university. Approve colleagues who request access, and remove anyone who no longer needs it.':'Only the main account can approve or remove staff. Ask them if someone needs access.';
    $('teamTileNote').textContent=owner&&pending?`${pending} waiting for approval`:'Invite a colleague or approve a request';
    $('teamList').innerHTML=rows.map(card).join('')||'<p class="subtle">No staff accounts yet.</p>';
    const access=$('accessEmail');if(access&&!access.dataset.roleShown){const me=rows.find(r=>r.is_me);if(me){access.textContent+=owner?' · Main account':' · Staff';access.dataset.roleShown='1';}}
  }
  async function load(){
    const r=await tapid.client.rpc('university_team');
    if(r.error){$('teamIntro').textContent=r.error.message;return;}
    rows=r.data||[];owner=Boolean(rows[0]?.i_am_owner);render();
  }
  $('teamList').onclick=async e=>{
    const b=e.target.closest('[data-act]');if(!b)return;
    const row=rows.find(r=>r.user_id===b.dataset.id);const act=b.dataset.act;
    const label=act==='verified'?(row.verification_status==='pending'?'approve':'restore access for'):(row.verification_status==='pending'?'decline':'remove access for');
    if(!confirm(`Do you want to ${label} ${row.admin_name||row.email}?`))return;
    b.disabled=true;
    const r=await tapid.client.rpc('university_review_staff',{p_user_id:row.user_id,p_status:act});
    if(r.error){tapid.setMessage($('teamMessage'),r.error.message,'error');b.disabled=false;return;}
    tapid.setMessage($('teamMessage'),act==='verified'?`${row.admin_name||'Staff member'} can now sign in to the university portal.`:`${row.admin_name||'Staff member'} no longer has access.`,'success');
    await load();
  };
  const st=document.createElement('style');st.textContent=`.team-list{display:grid;gap:10px;margin-top:12px}.team-row{display:grid;grid-template-columns:40px 1fr auto auto;gap:14px;align-items:center;padding:14px;border:1px solid #e3e8e0;border-radius:14px;background:#fff}.team-row.pending{border-color:#f0d58a;background:#fffcf2}
  .team-avatar{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:#15533a;color:#fff;font-weight:800}.team-info{display:grid;gap:2px;min-width:0}.team-info small{color:#5d6f65;overflow-wrap:anywhere}.team-warn{color:#7a5a00!important;font-weight:700}
  .team-pill{display:inline-block;padding:4px 10px;border-radius:999px;font-size:.78rem;font-weight:800;white-space:nowrap}.team-pill.owner{background:#15533a;color:#fff}.team-pill.ok{background:#e4f2e8;color:#15633f}.team-pill.wait{background:#fff0c2;color:#6b4e00}.team-pill.off{background:#eef0ee;color:#68746d}
  .team-actions{display:flex;gap:8px}.team-invite{margin-top:18px;padding:14px;border-radius:14px;background:#f5f8f3}.team-link{display:flex;gap:10px;align-items:center}.team-link code{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:10px 12px;border-radius:10px;background:#fff;border:1px solid #e0e7dc}
  @media(max-width:720px){.team-row{grid-template-columns:40px 1fr}.team-status,.team-actions{grid-column:2}}`;document.head.appendChild(st);
  load();
  if(location.hash==='#team')document.querySelector('[data-admin-panel="team"]')?.click();
})();
