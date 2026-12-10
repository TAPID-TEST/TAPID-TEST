/* TapID employer Company page: company info (logo, preview, class years, sponsorship), your details, and your team.
   Replaces the separate Recruiter Profile page for approved recruiters. */
(function () {
  const YEARS = ['Freshman', 'Sophomore', 'Junior', 'Senior', 'Graduate student'];
  const VISA = { yes: 'Yes', no: 'No', sometimes: 'Case by case' };
  const e = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const $ = id => document.getElementById(id);
  const say = (m, kind) => { const g = $('globalMessage'); if (g && tapid.setMessage) tapid.setMessage(g, m, kind || 'success'); };
  const logoUrl = p => p ? tapid.client.storage.from('company-logos').getPublicUrl(p).data.publicUrl : '';
  const initials = n => ((n || '').split(/\s+/).filter(x => /^[\p{L}\p{N}]/u.test(x)).map(x => x[0]).slice(0, 2).join('') || '?').toUpperCase();
  const short = v => new Date(v).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  let team = { members: [], invites: [], is_admin: false };

  const css = document.createElement('style');
  css.textContent = `
  .co-part{margin-top:26px;padding-top:22px;border-top:1px solid var(--line,#e2e7e2)}.co-part h3{margin:0 0 4px;font-size:1.08rem}.co-part>p{margin:0 0 14px;color:var(--muted,#66736d)}
  .co-logo{display:flex;align-items:center;gap:16px;margin-bottom:18px;flex-wrap:wrap}.co-logo-box{width:84px;height:84px;border-radius:18px;border:1px solid var(--line,#e2e7e2);background:#f4f7f4;display:grid;place-items:center;overflow:hidden;font-weight:800;font-size:1.5rem;color:#154734;flex:none}.co-logo-box img{width:100%;height:100%;object-fit:contain;background:#fff}
  .co-logo small{display:block;color:var(--muted,#66736d);margin-top:4px}.co-logo .btn{width:auto}
  .co-checks{display:flex;gap:8px;flex-wrap:wrap}.co-checks label{font-weight:700}.co-checks input{position:absolute;opacity:0;width:0}.co-checks span{display:block;border:1px solid #cfd8d2;border-radius:999px;padding:7px 14px;cursor:pointer;font-size:.86rem;background:#fff}.co-checks input:checked+span{background:var(--green,#154734);color:#fff;border-color:var(--green,#154734)}.co-checks input:focus-visible+span{outline:2px solid #154734;outline-offset:2px}
  .co-row{display:flex;align-items:center;gap:12px;padding:11px 0;border-top:1px solid #eef1ee;flex-wrap:wrap}.co-row:first-child{border-top:0}
  .co-av{width:36px;height:36px;border-radius:50%;background:#e7f1ea;color:#154734;font-size:.8rem;font-weight:800;display:grid;place-items:center;flex:none}
  .co-nm{flex:1;min-width:160px}.co-nm strong{display:block}.co-nm small{color:var(--muted,#66736d);overflow-wrap:anywhere}
  .co-pill{font-size:.74rem;font-weight:700;padding:3px 10px;border-radius:999px;background:#e7f1ea;color:#154734;white-space:nowrap}.co-pill.y{background:#fbf1d8;color:#7a5a0c}.co-pill.n{background:#eef1ee;color:#4a5650}
  .co-row .btn{width:auto;padding:6px 13px;font-size:.82rem}
  .co-invite{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.co-invite input{flex:1;min-width:220px}.co-invite .btn{width:auto}
  .co-prev{border:0;border-radius:18px;padding:22px;width:min(560px,94vw);max-height:90vh}.co-prev::backdrop{background:rgba(16,32,24,.45)}
  .co-prev-head{display:flex;gap:14px;align-items:center;margin-bottom:12px}.co-prev h2{margin:0;font-size:1.25rem}.co-prev dl{margin:12px 0 0;display:grid;gap:10px}.co-prev dt{font-size:.74rem;color:#778078;font-weight:700}.co-prev dd{margin:0}
  .co-headrow{display:flex;justify-content:flex-end;margin:-6px 0 10px}.co-headrow .btn{width:auto}
  .co-reps{display:grid;gap:8px;margin-bottom:10px}.co-rep{display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:center}.co-rep input{margin:0}.co-rep button{width:38px;height:38px;border-radius:10px;border:1px solid #cfd8d2;background:#fff;color:#4a5650;cursor:pointer}.co-rep button:hover{background:#f4f7f4}
  .co-reps-none{color:var(--muted,#66736d);font-size:.9rem;margin:0 0 10px}.co-hint{display:block;color:var(--muted,#66736d);font-weight:400;font-size:.86rem;margin:2px 0 10px}#coRepAdd{width:auto}
  @media(max-width:600px){.co-rep{grid-template-columns:1fr auto}.co-rep input:nth-child(2){grid-column:1}.co-rep button{grid-row:1;grid-column:2}}`;
  document.head.appendChild(css);

  function build() {
    const sec = document.querySelector('.dashboard-section[data-section="company"]'), form = $('companyForm'), rf = $('recruiterForm');
    if (!sec || !form || $('coTeam')) return false;
    const h = sec.querySelector('.section-head h2'); if (h) h.textContent = 'Company';

    // 1. Company info: logo, preview, class years, sponsorship
    form.insertAdjacentHTML('beforebegin', `<div class="co-headrow"><button type="button" class="btn btn-secondary" id="coPreviewBtn"><i class="fa-solid fa-eye"></i> See what students see</button></div>
      <div class="co-logo"><div class="co-logo-box" id="coLogoBox"></div><div><input type="file" id="coLogoFile" accept="image/png,image/jpeg,image/webp" hidden><button type="button" class="btn btn-secondary" id="coLogoBtn">Upload logo</button> <button type="button" class="hr-link" id="coLogoRemove" hidden>Remove</button><small>PNG, JPG or WebP, up to 2 MB. Square logos look best.</small></div></div>`);
    const submit = form.querySelector('button.btn-primary, button[type=submit], button:not([type])');
    const extra = document.createElement('div');
    extra.innerHTML = `<div class="field"><label>Class years you hire</label><div class="co-checks" id="coYears">${YEARS.map(y => `<label><input type="checkbox" value="${y}"><span>${y}</span></label>`).join('')}</div></div>
      <div class="field"><label>Do you sponsor work visas?</label><div class="co-checks" id="coVisa">${Object.entries(VISA).map(([k, v]) => `<label><input type="radio" name="coVisa" value="${k}"><span>${v}</span></label>`).join('')}</div></div>
      <div class="field"><label>Recruiters at the career fair</label><span class="co-hint">Students see these names on your company page, so they know who they will meet at your booth.</span><div class="co-reps" id="coReps"></div><button type="button" class="btn btn-secondary" id="coRepAdd"><i class="fa-solid fa-plus"></i> Add a recruiter</button></div>`;
    form.insertBefore(extra, submit);
    if (submit) submit.textContent = 'Save company';

    // 2. Your details (the old Recruiter Profile form)
    const me = document.createElement('div'); me.className = 'co-part'; me.id = 'coMe';
    me.innerHTML = '<h3>Your details</h3><p>How students and your team see you.</p>';
    if (rf) { me.appendChild(rf); const b = rf.querySelector('button'); if (b) b.textContent = 'Save your details'; }
    sec.appendChild(me);

    // 3. Team
    const t = document.createElement('div'); t.className = 'co-part'; t.id = 'coTeam';
    t.innerHTML = `<h3>Logins</h3><p>Your whole team can share this one login. List who is coming to the fair under "Recruiters at the career fair" above. Only invite someone here if they need a separate login of their own.</p><div id="coTeamList"></div>
      <form class="co-invite" id="coInviteForm"><input type="email" id="coInviteEmail" placeholder="teammate@company.com" required aria-label="Teammate's work email"><button class="btn btn-primary" type="submit">Invite recruiter</button></form>
      <p class="subtle" style="margin-top:8px">They sign up at <strong>tapidcard.com/employer-signup.html</strong> with this email and join your company. Your university still approves each recruiter.</p>`;
    sec.appendChild(t);

    // navigation: Recruiter Profile folds into Company
    const nb = document.querySelector('.dashboard-nav-item[data-target="recruiter"]'); if (nb) nb.hidden = true;
    const cb = document.querySelector('.dashboard-nav-item[data-target="company"] span'); if (cb) cb.textContent = 'Company';
    const base = window.show;
    if (typeof base === 'function') window.show = function (name) { if (name === 'recruiter') { base('company'); $('coMe').scrollIntoView({ block: 'start' }); return; } base(name); if (name === 'company') loadTeam(); };

    $('coLogoBtn').onclick = () => $('coLogoFile').click();
    $('coLogoFile').onchange = uploadLogo;
    $('coLogoRemove').onclick = removeLogo;
    $('coPreviewBtn').onclick = preview;
    form.addEventListener('submit', saveExtra);
    $('coRepAdd').onclick = () => { if (document.querySelectorAll('#coReps .co-rep').length >= 20) return say('You can list up to 20 recruiters.', 'error'); addRep({}, true); };
    $('coReps').addEventListener('click', ev => { const x = ev.target.closest('[data-rep-x]'); if (x) { x.closest('.co-rep').remove(); repsEmpty(); } });
    $('coInviteForm').onsubmit = invite;
    t.addEventListener('click', teamClick);
    fill(); loadTeam();
    return true;
  }

  function repsEmpty() { const box = $('coReps'); if (!box) return; const none = box.querySelector('.co-reps-none'); if (!box.querySelector('.co-rep')) { if (!none) box.insertAdjacentHTML('afterbegin', '<p class="co-reps-none">No one listed yet.</p>'); } else if (none) none.remove(); }
  function addRep(r, focus) {
    const box = $('coReps'), row = document.createElement('div'); row.className = 'co-rep';
    row.innerHTML = `<input maxlength="80" placeholder="Full name" aria-label="Recruiter name" value="${e(r.name || '')}"><input maxlength="80" placeholder="Title (optional)" aria-label="Recruiter title" value="${e(r.title || '')}"><button type="button" data-rep-x aria-label="Remove this recruiter"><i class="fa-solid fa-xmark"></i></button>`;
    box.appendChild(row); repsEmpty(); if (focus) row.querySelector('input').focus();
  }
  function readReps() { return [...document.querySelectorAll('#coReps .co-rep')].map(r => { const i = r.querySelectorAll('input'); return { name: i[0].value.trim().slice(0, 80), title: i[1].value.trim().slice(0, 80) }; }).filter(r => r.name).slice(0, 20); }
  const repText = list => (list || []).filter(r => r && r.name).map(r => r.title ? `${r.name} (${r.title})` : r.name).join(', ');

  function fill() {
    const reps = $('coReps'); if (reps) { reps.innerHTML = ''; (Array.isArray(company.fair_recruiters) ? company.fair_recruiters : []).forEach(r => addRep(r)); repsEmpty(); }
    const box = $('coLogoBox'), url = logoUrl(company.logo_path);
    box.innerHTML = url ? `<img src="${e(url)}" alt="${e(company.name)} logo">` : e(initials(company.name));
    $('coLogoRemove').hidden = !url;
    const yrs = company.class_years || [];
    document.querySelectorAll('#coYears input').forEach(i => i.checked = yrs.includes(i.value));
    document.querySelectorAll('#coVisa input').forEach(i => i.checked = i.value === company.visa_sponsorship);
  }

  async function saveExtra() {
    // Runs alongside the page's own save for the original fields.
    const p = { class_years: [...document.querySelectorAll('#coYears input:checked')].map(i => i.value), visa_sponsorship: document.querySelector('#coVisa input:checked')?.value || null, fair_recruiters: readReps() };
    const r = await tapid.client.from('companies').update(p).eq('id', company.id);
    if (r.error) return say(r.error.message, 'error');
    Object.assign(company, p);
  }

  async function uploadLogo(ev) {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) return say('Use a PNG, JPG or WebP image.', 'error');
    if (f.size > 2 * 1024 * 1024) return say('That image is over 2 MB. Choose a smaller one.', 'error');
    const btn = $('coLogoBtn'); btn.disabled = true; btn.textContent = 'Uploading…';
    try {
      const ext = f.type === 'image/png' ? 'png' : f.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `${company.id}/logo-${Date.now()}.${ext}`, old = company.logo_path;
      const up = await tapid.client.storage.from('company-logos').upload(path, f, { contentType: f.type, upsert: true });
      if (up.error) throw up.error;
      const r = await tapid.client.from('companies').update({ logo_path: path }).eq('id', company.id);
      if (r.error) throw r.error;
      company.logo_path = path; fill();
      if (old && old !== path) tapid.client.storage.from('company-logos').remove([old]).catch(() => { });
      say('Logo saved.');
    } catch (x) { say(x.message || 'Could not upload the logo.', 'error'); }
    finally { btn.disabled = false; btn.textContent = 'Upload logo'; }
  }
  async function removeLogo() {
    const old = company.logo_path; if (!old) return;
    const r = await tapid.client.from('companies').update({ logo_path: null }).eq('id', company.id);
    if (r.error) return say(r.error.message, 'error');
    company.logo_path = null; fill(); tapid.client.storage.from('company-logos').remove([old]).catch(() => { });
    say('Logo removed.');
  }

  function preview() {
    let d = $('coPrev'); if (!d) { d = document.createElement('dialog'); d.id = 'coPrev'; d.className = 'co-prev'; document.body.appendChild(d); }
    const val = id => ($(id)?.value || '').trim(), list = id => val(id).split(',').map(x => x.trim()).filter(Boolean).join(', ');
    const yrs = [...document.querySelectorAll('#coYears input:checked')].map(i => i.value).join(', '), visa = VISA[document.querySelector('#coVisa input:checked')?.value];
    const url = logoUrl(company.logo_path), site = val('companyWebsite'), careers = val('companyCareersUrl');
    const row = (k, v) => v ? `<div><dt>${k}</dt><dd>${e(v)}</dd></div>` : '';
    d.innerHTML = `<div class="co-prev-head"><div class="co-logo-box">${url ? `<img src="${e(url)}" alt="">` : e(initials(company.name))}</div><div><div class="eyebrow">Employer profile</div><h2>${e(company.name)}</h2><div class="subtle">${e(list('companyIndustries'))}</div></div></div>
      <p>${e(val('companyDescription') || 'This employer has not added a description yet.')}</p>
      <dl>${row('Organization size', val('companySize'))}${row('Locations', list('companyLocations'))}${row('Majors recruited', list('companyMajors'))}${row('Opportunities', list('companyOpportunities'))}${row('Class years hired', yrs)}${row('Sponsors work visas', visa)}${row('Recruiters at the career fair', repText(readReps()))}${row('Culture', val('companyCulture'))}${row('Message to students', val('companyStudentMessage'))}${row('Careers page', careers)}</dl>
      <p class="subtle" style="margin-top:14px">This is how students see your company at career fairs. Unsaved changes are shown here too.</p>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px">${/^https?:\/\//i.test(site) ? `<a class="btn btn-secondary" style="width:auto" target="_blank" rel="noopener noreferrer" href="${e(site)}">Visit website ↗</a>` : ''}<button type="button" class="btn btn-primary" style="width:auto" data-x>Close</button></div>`;
    d.querySelector('[data-x]').onclick = () => d.close();
    d.showModal();
  }

  async function loadTeam() {
    const box = $('coTeamList'); if (!box) return;
    const { data, error } = await tapid.client.rpc('employer_team');
    if (error) { box.innerHTML = `<p class="subtle">${e(error.message)}</p>`; return; }
    team = data || team;
    box.innerHTML = team.members.map(m => `<div class="co-row"><span class="co-av">${e(initials(m.name))}</span><span class="co-nm"><strong>${e(m.name)}${m.is_me ? ' (you)' : ''}</strong><small>${e([m.title, m.email].filter(Boolean).join(' · '))}</small></span>
        ${m.is_admin ? '<span class="co-pill n">Admin</span>' : ''}<span class="co-pill${m.status === 'verified' ? '' : ' y'}">${m.status === 'verified' ? 'Approved' : 'Waiting on university'}</span>
        ${team.is_admin && !m.is_me ? `<button type="button" class="btn btn-secondary" data-remove="${e(m.user_id)}" data-n="${e(m.name)}">Remove</button>` : ''}</div>`).join('')
      + team.invites.map(i => `<div class="co-row"><span class="co-av"><i class="fa-solid fa-envelope"></i></span><span class="co-nm"><strong>${e(i.email)}</strong><small>Invited ${e(short(i.created_at))} · has not signed up yet</small></span><span class="co-pill n">Invited</span><button type="button" class="btn btn-secondary" data-cancel="${i.id}">Cancel</button></div>`).join('');
  }
  async function teamAct(action, data, okMsg) {
    const { error } = await tapid.client.rpc('employer_team_action', { p_action: action, p_data: data });
    if (error) return say(error.message, 'error');
    say(okMsg); loadTeam();
  }
  async function invite(ev) {
    ev.preventDefault();
    const inp = $('coInviteEmail'), email = inp.value.trim(); if (!email) return;
    await teamAct('invite', { email }, `${email} can now sign up and join your company.`); inp.value = '';
  }
  function teamClick(ev) {
    const c = ev.target.closest('[data-cancel]'); if (c) return teamAct('cancel_invite', { id: +c.dataset.cancel }, 'Invite cancelled.');
    const r = ev.target.closest('[data-remove]');
    if (r && confirm(`Remove ${r.dataset.n} from your company? They lose access to your candidates right away.`)) teamAct('remove', { user_id: r.dataset.remove }, `${r.dataset.n} was removed.`);
  }

  (function wait(n) {
    let ok = false; try { ok = typeof recruiter !== 'undefined' && recruiter && recruiter.verification_status === 'verified' && typeof company !== 'undefined' && company && company.id; } catch (_) { }
    if (ok) { if (build() && ['#company', '#recruiter'].includes(location.hash)) window.show(location.hash.slice(1)); }
    else if (n < 150) setTimeout(() => wait(n + 1), 400);
  })(0);
})();
