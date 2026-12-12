/* TapID employer Hiring page + quick actions (Interested, Request interview, Send offer, Not moving forward).
   One page shows what needs an answer, interviews (soonest first) and offers (nearest deadline first).
   All changes go through employer_hiring_action / employer_pipeline_action so the student and university stay in sync. */
(function () {
  const ROLE = { internship: 'Internship', full_time: 'Full-time', part_time: 'Part-time', co_op: 'Co-op' };
  const roleOf = i => i.role_type === 'other' ? (i.role_label || 'Other') : i.role_type === 'screening' ? 'Screening' : ROLE[i.role_type];
  const MODE = { video: 'Video call', in_person: 'In person', phone: 'Phone' };
  const e = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const dOnly = v => new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + 'T12:00:00' : v);
  const fmtDay = v => dOnly(v).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  const fmtShort = v => dOnly(v).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const fmtTime = v => new Date(v).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const money = o => o.offer_salary == null ? '' : '$' + Number(o.offer_salary).toLocaleString(undefined, { minimumFractionDigits: Number.isInteger(Number(o.offer_salary)) ? 0 : 2, maximumFractionDigits: 2 }) + (o.offer_salary_period === 'hour' ? '/hour' : '');
  const initials = n => ((n || '').replace(/\([^)]*\)/g, ' ').match(/[A-Za-z0-9]+/g) || ['?']).map(x => x[0]).slice(0, 2).join('').toUpperCase();
  const daysLeft = d => Math.floor((dOnly(d).setHours(23, 59, 59) - Date.now()) / 864e5);
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  let board = { interviews: [], offers: [] }, open = new Set(), loaded = false;

  const css = document.createElement('style');
  css.textContent = `
  .hr-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 14px}
  .hr-kpi{background:#fff;border:1px solid var(--line,#e2e7e2);border-radius:14px;padding:11px 13px}.hr-kpi b{display:block;font-size:1.45rem;color:var(--green,#154734)}.hr-kpi small{color:var(--muted,#66736d)}
  .hr-kpi.hot{border-color:#e9c9a8;background:#fff8f1}.hr-kpi.hot b{color:#c2410c}
  .hr-sec{margin:18px 0 8px;display:flex;justify-content:space-between;align-items:baseline;gap:10px}.hr-sec h3{margin:0;font-size:1.02rem}.hr-sec span{color:var(--muted,#66736d);font-size:.84rem}
  .hr-day{display:flex;align-items:center;gap:10px;font-size:1rem;font-weight:800;color:#17211d;margin:18px 0 8px;padding-bottom:6px;border-bottom:2px solid #e3e8e0}.hr-day i{color:#15533a}.hr-day span{font-size:.74rem;font-weight:800;padding:3px 9px;border-radius:999px;background:#eef3ef;color:#1d4d39}.hr-day span.now{background:#15533a;color:#fff}.hr-day.wait{color:#7a5a0c}.hr-day.wait i{color:#b88c2a}
  .hr-bar{background:#fff;border:1px solid var(--line,#e2e7e2);border-radius:14px;margin-bottom:8px;overflow:hidden}.hr-bar.open{border-color:var(--green,#154734)}.hr-bar.need{border-color:#e9c9a8}
  .hr-hd{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:12px;padding:12px 14px;cursor:pointer}.hr-hd:hover{background:#fafbf8}.hr-hd:focus-visible{outline:2px solid var(--green,#154734);outline-offset:-2px}
  .hr-tm{min-width:78px;color:var(--green,#154734);font-weight:800;font-size:.92rem}
  .hr-av{width:34px;height:34px;border-radius:50%;background:#e7f1ea;color:#154734;font-size:.78rem;font-weight:800;display:grid;place-items:center;flex:none}
  @media(max-width:700px){.hr-hd{gap:8px!important;padding:10px!important}.hr-hd>.hr-nm~.hr-pill,.hr-hd>.hr-av{display:none}.hr-tm{white-space:nowrap}}
  .hr-opt{font-weight:500;color:var(--muted,#66736d)}.hr-fine{font-size:.8rem;color:var(--muted,#66736d);margin:4px 0 0}.hr-dlg input[type=file]{padding:8px 0;border:0;background:none}
  .hr-nm{flex:1;min-width:0}.hr-nm strong{display:block;font-size:.95rem}.hr-nm small{color:var(--muted,#66736d)}
  .hr-pill{font-size:.74rem;font-weight:700;padding:3px 10px;border-radius:999px;white-space:nowrap;background:#eef1ee;color:#4a5650}
  .hr-pill.g{background:#e7f1ea;color:#154734}.hr-pill.y{background:#fbf1d8;color:#7a5a0c}.hr-pill.r{background:#fdeee4;color:#9a3412}
  .hr-ch{color:var(--muted,#66736d);transition:transform .15s}.open .hr-ch{transform:rotate(180deg)}
  .hr-dt{display:none;border-top:1px solid #eef1ee;padding:12px 14px 14px;background:#fcfdfb}.open .hr-dt{display:block}
  .hr-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px}.hr-grid small{display:block;color:#778078;font-size:.74rem}.hr-grid span{overflow-wrap:anywhere}
  .hr-sk{display:inline-block;background:#e7f1ea;color:#154734;border-radius:999px;font-size:.74rem;padding:2px 9px;margin:2px 4px 0 0}
  .hr-acts{display:flex;gap:8px;flex-wrap:wrap}.hr-acts .btn{width:auto;padding:7px 14px;font-size:.84rem}
  .hr-q{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 14px}.hr-q .btn{width:auto;padding:7px 16px;font-size:.84rem}
  .hr-empty{border:1px dashed var(--line,#d6ddd6);border-radius:14px;padding:16px;color:var(--muted,#66736d);background:#fbfcfb}
  .hr-dlg{border:0;border-radius:18px;padding:0;width:min(520px,94vw);max-height:92vh}.hr-dlg::backdrop{background:rgba(16,32,24,.45)}
  .hr-dlg form{padding:20px;display:grid;gap:12px}.hr-dlg h2{margin:0;font-size:1.15rem}.hr-dlg p{margin:0;color:var(--muted,#66736d);font-size:.9rem}
  .hr-dlg label{font-weight:700;font-size:.84rem;display:grid;gap:5px}.hr-dlg input,.hr-dlg select,.hr-dlg textarea{width:100%}
  .hr-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .hr-seg{display:flex;gap:6px;flex-wrap:wrap}.hr-seg label{display:block;font-weight:700}.hr-seg input{position:absolute;opacity:0;width:0}.hr-seg span{display:block;border:1px solid #cfd8d2;border-radius:999px;padding:7px 14px;cursor:pointer;font-size:.84rem;background:#fff}
  .hr-seg input:checked+span{background:var(--green,#154734);color:#fff;border-color:var(--green,#154734)}.hr-seg input:focus-visible+span{outline:2px solid #154734;outline-offset:2px}
  .hr-link{border:0;background:none;color:var(--green,#154734);font-weight:800;cursor:pointer;padding:0;font-size:.84rem;text-align:left}
  .hr-err{color:#b42318;font-size:.86rem}.hr-count{font-size:.84rem;color:var(--green,#154734);font-weight:700}
  .hr-foot{display:flex;gap:8px;justify-content:flex-end}.hr-foot .btn{width:auto}
  .cand-next{flex:none;align-self:center;margin-right:10px;border:1px solid var(--green,#154734);background:#fff;color:var(--green,#154734);border-radius:999px;padding:7px 13px;font-weight:800;font-size:.78rem;cursor:pointer;white-space:nowrap}.cand-next:hover{background:var(--green,#154734);color:#fff}
  .hr-cbar{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.hr-cbar .btn{width:auto;padding:7px 13px;font-size:.82rem}
  @media(max-width:700px){.hr-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.hr-two{grid-template-columns:1fr}.hr-tm{min-width:0}.cand-row{flex-wrap:wrap}.cand-row .cand-x{order:2}.cand-row .cand-next{order:5;flex:1 1 100%;margin:0 12px 12px 12px;padding:9px 13px;font-size:.84rem}}`;
  css.textContent += `.hr-nm strong,.hr-sec h3,.hr-grid span,.hr-tm{color:var(--ink,#17211d)}.hr-tm{color:var(--green,#154734)}`;
  document.head.appendChild(css);

  const toast = (m, kind) => { const g = document.getElementById('globalMessage'); if (g && window.tapid?.setMessage) tapid.setMessage(g, m, kind || 'success'); };
  const rpc = async (fn, args) => { const { data, error } = await tapid.client.rpc(fn, args); if (error) throw error; return data; };
  const hire = (id, action, data = {}) => rpc('employer_hiring_action', { p_connection_id: id, p_action: action, p_data: data });
  async function afterChange(msg) { if (msg) toast(msg); await load(); try { if (typeof window.refresh === 'function') await window.refresh(); } catch (_) { } }

  /* ---------- dialogs ---------- */
  let dlg;
  function dialog(title, sub, body, submitLabel, onSubmit) {
    if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'hr-dlg'; document.body.appendChild(dlg); }
    dlg.innerHTML = `<form method="dialog"><h2>${e(title)}</h2>${sub ? `<p>${e(sub)}</p>` : ''}${body}<div class="hr-err" role="alert" hidden></div><div class="hr-foot"><button type="button" class="btn btn-secondary" data-x>Cancel</button><button type="submit" class="btn btn-primary">${e(submitLabel)}</button></div></form>`;
    const form = dlg.querySelector('form'), err = dlg.querySelector('.hr-err'), go = form.querySelector('[type=submit]');
    dlg.querySelector('[data-x]').onclick = () => dlg.close();
    form.onsubmit = async ev => {
      ev.preventDefault(); err.hidden = true; go.disabled = true;
      try { await onSubmit(form); dlg.close(); } catch (x) { err.textContent = x.message || 'Something went wrong. Try again.'; err.hidden = false; } finally { go.disabled = false; }
    };
    dlg.showModal(); return form;
  }
  const roleSelect = (name, label, val) => `<label>${label}<select name="${name}" required><option value="">Choose…</option>${Object.entries(ROLE).map(([k, v]) => `<option value="${k}"${val === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>`;

  function dInterested(c) {
    dialog(`Interested in ${c.first}`, `${c.first} is marked Interested and gets a notification.`,
      `<label>Your message to ${c.first} <span class="hr-opt">(optional)</span><textarea name="note" maxlength="800" rows="3" placeholder="Write it the way you would in an email."></textarea></label><p class="hr-fine">TapID never writes a message for you. With no message, ${c.first} only sees that the step happened.</p>`,
      'Send', async f => { await hire(c.id, 'interested', { note: f.note.value }); await afterChange(`${c.first} was told you're interested.`); });
  }

  function buildSlots(f) {
    const out = [];
    if (f.dataset.exact === '1') {
      f.querySelectorAll('[name=exact]').forEach(i => { if (i.value) out.push(new Date(i.value)); });
    } else {
      const from = f.from.value, to = f.to.value, t1 = f.t1.value, t2 = f.t2.value, dur = +f.duration_min.value;
      const days = [...f.querySelectorAll('[name=dow]:checked')].map(x => +x.value);
      if (!from || !to || !t1 || !t2) return out;
      for (let d = dOnly(from); d <= dOnly(to) && out.length <= 300; d.setDate(d.getDate() + 1)) {
        if (!days.includes(d.getDay())) continue;
        const s = new Date(ymd(d) + 'T' + t1), end = new Date(ymd(d) + 'T' + t2);
        for (let t = new Date(s); t.getTime() + dur * 6e4 <= end.getTime() && out.length <= 300; t = new Date(t.getTime() + dur * 6e4)) out.push(new Date(t));
      }
    }
    return out.filter(d => !isNaN(d) && d.getTime() > Date.now() + 30 * 6e4);
  }

  function dInterview(c, again) {
    const start = new Date(); start.setDate(start.getDate() + 1);
    const end = new Date(start); end.setDate(end.getDate() + 6);
    const dows = [['1', 'Mon'], ['2', 'Tue'], ['3', 'Wed'], ['4', 'Thu'], ['5', 'Fri'], ['6', 'Sat'], ['0', 'Sun']];
    const f = dialog(again ? `New time slots for ${c.first}` : `Share time slots with ${c.first}`, '',
      `<div class="hr-two"><label>Interview for<select name="role_type" required><option value="">Choose…</option><option value="screening">Screening</option>${Object.entries(ROLE).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}<option value="other">Custom…</option></select></label><label data-custom hidden>Name it<input name="role_label" maxlength="60" placeholder="Site walk with the project manager"></label></div>
      <div data-window>
        <div class="hr-two"><label>From<input type="date" name="from" value="${ymd(start)}" min="${ymd(new Date())}"></label><label>To<input type="date" name="to" value="${ymd(end)}" min="${ymd(new Date())}"></label></div>
        <label>Days</label><div class="hr-seg">${dows.map(([v, l]) => `<label><input type="checkbox" name="dow" value="${v}"${'12345'.includes(v) ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div>
        <div class="hr-two" style="margin-top:10px"><label>Earliest start<input type="time" name="t1" value="09:00"></label><label>Latest end<input type="time" name="t2" value="12:00"></label></div>
      </div>
      <div data-exact hidden><div data-list></div><button type="button" class="hr-link" data-add>+ Add another time</button></div>
      <button type="button" class="hr-link" data-toggle>Pick exact times instead</button>
      <div class="hr-two"><label>Length<select name="duration_min"><option value="20">20 minutes</option><option value="30" selected>30 minutes</option><option value="45">45 minutes</option><option value="60">1 hour</option></select></label><div><span class="hr-count" data-count></span></div></div>
      <label>Where</label><div class="hr-seg">${Object.entries(MODE).map(([k, v], i) => `<label><input type="radio" name="mode" value="${k}"${i ? '' : ' checked'}><span>${v}</span></label>`).join('')}</div>
      <label><span data-loclabel>Meeting link</span><input name="location" maxlength="500" placeholder="https://zoom.us/j/…"></label>
      <label>Message <span class="hr-opt">(optional)</span><textarea name="note" maxlength="800" rows="4" placeholder="Hi ${c.first}, it was great meeting you at the fair. Pick whichever time works best and I'll send a calendar invite."></textarea></label>`,
      'Send times', async form => {
        if (form.role_type.value === 'other' && !form.role_label.value.trim()) { form.role_label.focus(); throw new Error('Name what the interview is for.'); }
        const slots = buildSlots(form);
        if (!slots.length) throw new Error('Add at least one time in the future.');
        if (slots.length > 300) throw new Error('That is too many time slots. Shorten the dates or hours.');
        let loc = form.location.value.trim();
        if (form.mode.value === 'video' && loc && !/^https?:\/\//i.test(loc)) loc = 'https://' + loc;
        await hire(c.id, 'request_interview', { slots: slots.map(d => d.toISOString()), mode: form.mode.value, location: loc.replace(/^http:/i, 'https:'), duration_min: +form.duration_min.value, role_type: form.role_type.value, role_label: form.role_type.value === 'other' ? form.role_label.value.trim() : '', note: form.note.value.trim() });
        await afterChange(`Times sent to ${c.first}.`);
      });
    const list = f.querySelector('[data-list]'), count = f.querySelector('[data-count]');
    const addExact = () => { const i = document.createElement('input'); i.type = 'datetime-local'; i.name = 'exact'; i.style.marginBottom = '6px'; i.min = ymd(new Date()) + 'T00:00'; list.appendChild(i); i.oninput = upd; };
    const upd = () => { const n = buildSlots(f).length; count.textContent = n ? `${n > 300 ? '300+' : n} time${n === 1 ? '' : 's'} offered` : 'No times yet'; };
    f.querySelector('[data-add]').onclick = addExact;
    f.querySelector('[data-toggle]').onclick = ev => {
      const ex = f.dataset.exact !== '1'; f.dataset.exact = ex ? '1' : '';
      f.querySelector('[data-window]').hidden = ex; f.querySelector('[data-exact]').hidden = !ex;
      ev.target.textContent = ex ? 'Use a weekly window instead' : 'Pick exact times instead';
      if (ex && !list.children.length) addExact(); upd();
    };
    f.querySelectorAll('[name=mode]').forEach(r => r.onchange = () => {
      const m = f.mode.value, lab = f.querySelector('[data-loclabel]'), inp = f.location;
      lab.textContent = m === 'video' ? 'Meeting link' : m === 'in_person' ? 'Address or room' : 'Phone details';
      inp.placeholder = m === 'video' ? 'https://zoom.us/j/…' : m === 'in_person' ? 'Building 192, Room 104' : 'We will call you, or the number to call';
    });
    f.role_type.onchange = () => { const cu = f.role_type.value === 'other', box = f.querySelector('[data-custom]'); box.hidden = !cu; f.role_label.required = cu; if (cu) f.role_label.focus(); };
    f.addEventListener('input', upd); upd();
  }

  function dOffer(c) {
    dialog(`Send an offer to ${c.first}`, '',
      `<div class="hr-two">${roleSelect('type', 'Offer type')}<label>Job title<input name="title" maxlength="120" placeholder="Project Engineer"></label></div>
      <div class="hr-two"><label>Pay<input name="salary" inputmode="decimal" placeholder="78,000"></label><label>Per<select name="salary_period"><option value="year">Year</option><option value="hour">Hour</option></select></label></div>
      <label>Location<input name="location" maxlength="120" placeholder="San Luis Obispo, CA"></label>
      <div class="hr-two"><label>Start date<input type="date" name="start_date"></label><label>Answer needed by<input type="date" name="deadline" min="${ymd(new Date())}"></label></div>
      <label>Offer letter <span class="hr-opt">(optional)</span><input type="file" name="letter" accept="application/pdf,image/png,image/jpeg,image/webp"></label>
      <label>Message<textarea name="note" maxlength="800" rows="4" required placeholder="Hi ${c.first}, we're excited to offer you this role. The details are above. Let me know if you have any questions."></textarea></label>`,
      'Send offer', async f => {
        if (f.note.value.trim().length < 2) { f.note.focus(); throw new Error(`Write a message to ${c.first} to go with the offer.`); }
        const file = f.letter.files[0]; let path = null;
        if (file) {
          if (file.size > 10 * 1024 * 1024) throw new Error('That file is larger than 10 MB.');
          if (!/^(application\/pdf|image\/(png|jpeg|webp))$/.test(file.type)) throw new Error('Attach a PDF or a photo (PNG or JPG).');
          if (!c.sid) throw new Error('Could not attach the file for this candidate. Send the offer without it and message the letter.');
          path = `${c.sid}/${c.id}/offer-${Date.now()}-${file.name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80)}`;
          const up = await tapid.client.storage.from('offer-returns').upload(path, file, { contentType: file.type, upsert: false });
          if (up.error) throw new Error('The file could not be uploaded. ' + (up.error.message || ''));
        }
        await hire(c.id, 'send_offer', { note: f.note.value.trim(), file_path: path, file_name: file ? file.name.slice(0, 160) : null, type: f.type.value, title: f.title.value, salary: f.salary.value, salary_period: f.salary_period.value, location: f.location.value, start_date: f.start_date.value, deadline: f.deadline.value });
        await afterChange(`Offer sent to ${c.first}.`);
      });
  }

  function dPass(c) {
    dialog(`Not moving forward with ${c.first}`, `${c.first} is moved to Closed. They are not told the reason.`,
      `<label>Reason (only your team sees this)<input name="reason" maxlength="200" required placeholder="Role filled, timing, experience…"></label>`,
      'Confirm', async f => { await rpc('employer_pipeline_action', { p_connection_id: c.id, p_action: 'pass', p_data: { reason: f.reason.value } }); await afterChange(`${c.first} moved to Closed.`); });
  }

  const DIALOGS = { interested: dInterested, interview: dInterview, offer: dOffer, pass: dPass };
  function openAction(kind, conn, again) { const c = { id: conn.id, sid: conn.student_user_id || null, first: (conn.name || 'this student').split(' ')[0] || 'this student' }; DIALOGS[kind](c, again); }
  window.tapidHiring = { open: openAction, reload: () => load() };

  /* ---------- board ---------- */
  function section() {
    let s = document.querySelector('[data-section="hiring"]');
    if (s) return s;
    const after = document.querySelector('.dashboard-section[data-section="pipeline"]') || document.querySelector('.dashboard-section[data-section="students"]');
    if (!after) return null;
    s = document.createElement('section'); s.className = 'dashboard-section'; s.dataset.section = 'hiring'; s.hidden = true;
    s.innerHTML = `<div class="section-head"><div><div class="eyebrow">Recruiting</div><h2>Hiring</h2><p class="subtle">Interviews and offers in one place. Start from a candidate on the Candidates page.</p></div></div><div id="hrBody"><div class="hr-empty">Loading…</div></div>`;
    after.parentNode.insertBefore(s, after.nextSibling);
    const nav = document.querySelector('.dashboard-nav-item[data-target="pipeline"]') || document.querySelector('.dashboard-nav-item[data-target="students"]');
    if (nav) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'dashboard-nav-item'; b.dataset.target = 'hiring';
      b.innerHTML = '<i class="fa-solid fa-briefcase"></i><span>Hiring</span><b class="nav-count" id="hiringCount" hidden>0</b>';
      b.onclick = () => { if (typeof window.show === 'function') window.show('hiring'); load(); };
      nav.parentNode.insertBefore(b, nav.nextSibling);
      if (nav.dataset.target === 'pipeline') nav.hidden = true;
    }
    s.addEventListener('click', onClick);
    return s;
  }

  const stuLine = x => e([x.major, x.graduation_year ? 'Class of ' + x.graduation_year : ''].filter(Boolean).join(' · '));
  const profileBtn = x => x.username ? `<a class="btn btn-secondary" target="_blank" rel="noopener" href="profile.html?u=${encodeURIComponent(x.username)}">View profile</a>` : '';

  function interviewBar(i) {
    const key = 'i' + i.id, sched = i.status === 'scheduled', resch = i.status === 'reschedule_requested';
    const left = sched ? e(fmtTime(i.scheduled_at)) : `<span class="hr-pill ${resch ? 'r' : 'y'}">${resch ? 'New times' : 'Waiting'}</span>`;
    const isLink = i.mode === 'video' && /^https:\/\//i.test(i.location || '');
    const acts = sched
      ? `${isLink ? `<a class="btn btn-primary" target="_blank" rel="noopener noreferrer" href="${e(i.location)}">Join call</a>` : ''}${profileBtn(i)}<button class="btn btn-secondary" data-act="resched" data-c="${i.connection_id}" data-n="${e(i.name)}">Reschedule</button>${i.legacy ? '' : `<button class="btn btn-secondary" data-act="cancel" data-c="${i.connection_id}" data-i="${i.id}" data-n="${e(i.name)}">Cancel</button>`}`
      : `<button class="btn btn-primary" data-act="resched" data-c="${i.connection_id}" data-n="${e(i.name)}">${resch ? 'Send new times' : 'Change times'}</button>${profileBtn(i)}<button class="btn btn-secondary" data-act="cancel" data-c="${i.connection_id}" data-i="${i.id}" data-n="${e(i.name)}">Cancel</button>`;
    return `<div class="hr-bar${open.has(key) ? ' open' : ''}${resch ? ' need' : ''}" data-key="${key}"><button type="button" class="hr-hd" aria-expanded="${open.has(key)}"><span class="hr-tm">${left}</span><span class="hr-av">${e(initials(i.name))}</span><span class="hr-nm"><strong>Interview · ${e(i.name || 'Student')}</strong><small>${stuLine(i)}</small></span>${i.role_type ? `<span class="hr-pill g">${roleOf(i)}</span>` : ''}${i.mode ? `<span class="hr-pill">${MODE[i.mode]}</span>` : ''}<i class="fa-solid fa-chevron-down hr-ch"></i></button>
      <div class="hr-dt"><div class="hr-grid"><div><small>When</small><span>${sched ? e(fmtDay(i.scheduled_at) + ' · ' + fmtTime(i.scheduled_at)) : resch ? 'Student asked for different times' : `Student has not picked yet (${i.open_slots} time${i.open_slots === 1 ? '' : 's'} open)`}</span></div><div><small>Interview for</small><span>${roleOf(i) || 'Not set'}</span></div><div><small>Length</small><span>${i.duration_min ? i.duration_min + ' min' : 'Not added'}</span></div><div><small>${i.mode === 'video' ? 'Link' : i.mode === 'in_person' ? 'Where' : 'Phone'}</small><span>${e(i.location || 'Not added')}</span></div><div><small>How you met</small><span>${e(i.event_name || 'TapID')}</span></div></div>
      ${(i.skills || []).length ? `<div style="margin-bottom:12px"><small style="display:block;color:#778078;font-size:.74rem">Top skills</small>${i.skills.map(s => `<span class="hr-sk">${e(s)}</span>`).join('')}</div>` : ''}<div class="hr-acts">${acts}</div></div></div>`;
  }

  function offerBar(o) {
    const key = 'o' + o.connection_id, openOffer = !o.student_response;
    const dl = o.offer_deadline ? daysLeft(o.offer_deadline) : null;
    const pill = o.student_response === 'accepted' ? '<span class="hr-pill g">Accepted</span>' : o.student_response === 'declined' ? '<span class="hr-pill r">Declined</span>'
      : dl == null ? '<span class="hr-pill">No deadline</span>' : dl < 0 ? '<span class="hr-pill r">Deadline passed</span>' : dl === 0 ? '<span class="hr-pill y">Due today</span>' : `<span class="hr-pill${dl <= 3 ? ' y' : ''}">${dl} day${dl === 1 ? '' : 's'} left</span>`;
    const sub = [o.offer_title, ROLE[o.offer_type], money(o), o.offer_start_date ? 'starts ' + fmtShort(o.offer_start_date) : ''].filter(Boolean).join(' · ');
    const answered = o.student_response ? `${o.student_response === 'accepted' ? 'Accepted' : 'Declined'} ${o.student_responded_at ? fmtShort(o.student_responded_at) : ''} · ${o.offer_closed_by === 'employer' ? 'marked by your team' : 'confirmed by the student'}` : 'Waiting for an answer';
    return `<div class="hr-bar${open.has(key) ? ' open' : ''}" data-key="${key}"><button type="button" class="hr-hd" aria-expanded="${open.has(key)}"><span class="hr-tm">${pill}</span><span class="hr-av">${e(initials(o.name))}</span><span class="hr-nm"><strong>Offer · ${e(o.name || 'Student')}</strong><small>${e(sub)}</small></span><i class="fa-solid fa-chevron-down hr-ch"></i></button>
      <div class="hr-dt"><div class="hr-grid"><div><small>Role</small><span>${e(o.offer_title || ROLE[o.offer_type] || '')}</span></div><div><small>Pay</small><span>${e(money(o) || 'Not added')}${o.offer_salary != null && o.offer_salary_period !== 'hour' ? ' per year' : ''}</span></div><div><small>Location</small><span>${e(o.offer_location || 'Not added')}</span></div><div><small>Start date</small><span>${o.offer_start_date ? e(fmtShort(o.offer_start_date)) : 'Not added'}</span></div><div><small>Answer needed by</small><span>${o.offer_deadline ? e(fmtDay(o.offer_deadline)) : 'No deadline'}</span></div><div><small>Sent</small><span>${e(fmtShort(o.offer_sent_at))}</span></div><div><small>Status</small><span>${e(answered)}</span></div>${o.offer_response_note ? `<div style="grid-column:1/-1"><small>Message from ${e((o.name || 'the student').split(' ')[0])}</small><span>${e(o.offer_response_note)}</span></div>` : ''}</div>
      <div class="hr-acts">${o.offer_return_path ? `<button class="btn btn-primary" data-offer-file="${e(o.offer_return_path)}"><i class="fa-solid fa-paperclip"></i> Open signed offer letter</button>` : ''}${openOffer ? `<button class="btn btn-primary" data-act="accepted" data-c="${o.connection_id}" data-n="${e(o.name)}">Mark accepted</button><button class="btn btn-secondary" data-act="declined" data-c="${o.connection_id}" data-n="${e(o.name)}">Mark declined</button>` : ''}${profileBtn(o)}</div></div></div>`;
  }

  function render() {
    const s = section(); if (!s) return;
    const body = s.querySelector('#hrBody');
    const ints = board.interviews || [], offs = board.offers || [];
    const sched = ints.filter(i => i.status === 'scheduled'), waiting = ints.filter(i => i.status === 'proposed'), resch = ints.filter(i => i.status === 'reschedule_requested');
    const openOffers = offs.filter(o => !o.student_response), overdue = openOffers.filter(o => o.offer_deadline && daysLeft(o.offer_deadline) < 0);
    const week = sched.filter(i => new Date(i.scheduled_at) - Date.now() < 7 * 864e5).length;
    const need = overdue.length + resch.length;
    const cnt = document.getElementById('hiringCount'); if (cnt) { cnt.hidden = !need; cnt.textContent = need; }
    { const hh = document.getElementById('homeHiring'); if (hh) hh.textContent = sched.length + waiting.length + openOffers.length; }
    const kpi = (n, l, hot) => `<div class="hr-kpi${hot && n ? ' hot' : ''}"><b>${n}</b><small>${l}</small></div>`;
    let h = `<div class="hr-kpis">${kpi(need, 'Need your answer', true)}${kpi(week, 'Interviews this week')}${kpi(waiting.length, 'Waiting on students')}${kpi(openOffers.length, 'Offers out')}</div>`;
    if (need) {
      h += `<div class="hr-sec"><h3>Needs your answer</h3><span>${need}</span></div>`;
      h += overdue.map(o => `<div class="hr-bar need"><div class="hr-q"><span class="hr-av">${e(initials(o.name))}</span><span class="hr-nm"><strong>${e(o.name)}</strong><small>Offer deadline passed ${e(fmtShort(o.offer_deadline))} · Did ${e((o.name || '').split(' ')[0] || 'they')} accept?</small></span><button class="btn btn-primary" data-act="accepted" data-c="${o.connection_id}" data-n="${e(o.name)}">Yes</button><button class="btn btn-secondary" data-act="declined" data-c="${o.connection_id}" data-n="${e(o.name)}">No</button></div></div>`).join('');
      h += resch.map(i => `<div class="hr-bar need"><div class="hr-q"><span class="hr-av">${e(initials(i.name))}</span><span class="hr-nm"><strong>${e(i.name)}</strong><small>Asked for different interview times</small></span><button class="btn btn-primary" data-act="resched" data-c="${i.connection_id}" data-n="${e(i.name)}">Send new times</button></div></div>`).join('');
    }
    h += `<div class="hr-sec"><h3>Interviews</h3><span>${sched.length} scheduled · ${waiting.length} waiting on student</span></div>`;
    if (!sched.length && !waiting.length) h += `<div class="hr-empty">No interviews yet. Open a candidate and choose <strong>Request interview</strong>.</div>`;
    let last = '';
    const rel = at => { const a = new Date(at), t = new Date(); a.setHours(0, 0, 0, 0); t.setHours(0, 0, 0, 0); const n = Math.round((a - t) / 864e5); return n === 0 ? ['Today', 1] : n === 1 ? ['Tomorrow', 1] : n > 1 ? [`In ${n} days`, 0] : ['Earlier', 0]; };
    sched.forEach(i => { const d = fmtDay(i.scheduled_at); if (d !== last) { const r = rel(i.scheduled_at); h += `<div class="hr-day"><i class="fa-solid fa-calendar-day"></i>${e(d)}<span class="${r[1] ? 'now' : ''}">${r[0]}</span></div>`; last = d; } h += interviewBar(i); });
    if (waiting.length) h += `<div class="hr-day wait"><i class="fa-solid fa-hourglass-half"></i>Not scheduled yet<span>Waiting on the student</span></div>` + waiting.map(interviewBar).join('');
    const closed = offs.filter(o => o.student_response);
    h += `<div class="hr-sec"><h3>Offers</h3><span>${openOffers.length} out · ${closed.filter(o => o.student_response === 'accepted').length} accepted · ${closed.filter(o => o.student_response === 'declined').length} declined</span></div>`;
    h += offs.length ? openOffers.map(offerBar).join('') + closed.map(offerBar).join('') : `<div class="hr-empty">No offers yet. Open a candidate and choose <strong>Send offer</strong>.</div>`;
    body.innerHTML = h;
  }

  async function onClick(ev) {
    const hd = ev.target.closest('.hr-hd');
    if (hd) { const bar = hd.parentNode, k = bar.dataset.key; const o = bar.classList.toggle('open'); hd.setAttribute('aria-expanded', o); o ? open.add(k) : open.delete(k); return; }
    const b = ev.target.closest('[data-act]'); if (!b) return;
    const id = +b.dataset.c, name = b.dataset.n || 'Student', first = name.split(' ')[0];
    try {
      if (b.dataset.act === 'resched') return openAction('interview', { id, name }, true);
      b.disabled = true;
      if (b.dataset.act === 'cancel') { if (!confirm(`Cancel the interview with ${first}? They will be notified.`)) { b.disabled = false; return; } await hire(id, 'cancel_interview', { interview_id: +b.dataset.i }); await afterChange('Interview cancelled.'); }
      if (b.dataset.act === 'accepted' || b.dataset.act === 'declined') { await hire(id, 'offer_result', { accepted: b.dataset.act === 'accepted' }); await afterChange(`Offer marked ${b.dataset.act} for ${first}.`); }
    } catch (x) { b.disabled = false; toast(x.message || 'Could not save that.', 'error'); }
  }

  async function load() {
    if (!section()) return;
    try { board = await rpc('employer_hiring_board') || board; loaded = true; render(); }
    catch (x) { console.error('[hiring]', x); const b = document.getElementById('hrBody'); if (b && !loaded) b.innerHTML = `<div class="hr-empty">${e(x.message || 'Could not load hiring.')}</div>`; }
  }

  /* ---------- quick actions on candidates ---------- */
  function connById(id) { try { return (typeof connections !== 'undefined' ? connections : []).find(c => String(c.id) === String(id)); } catch (_) { return null; } }
  function connName(c) { try { const p = profiles.get(c.student_user_id); return [p?.first_name, p?.last_name].filter(Boolean).join(' ') || 'Student'; } catch (_) { return 'Student'; } }
  function nextStep(c) {
    const s = c.candidate_status;
    if (['accepted_offer', 'job', 'internship', 'offer', 'passed'].includes(s)) return null;
    if (s === 'interview') return ['offer', 'Send offer'];
    if (s === 'screening' && /pick an interview time/i.test(c.next_action || '')) return ['interview', 'Times sent', true];
    if (c.interested_at || s === 'screening' || s === 'contacted') return ['interview', 'Request interview'];
    return ['interested', 'Interested'];
  }
  window.tapidHiringNext = nextStep;
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-hire]'); if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    const c = connById(b.dataset.id); if (!c) return;
    if (b.closest('#candidateDialog')) document.getElementById('candidateDialog').close?.();
    openAction(b.dataset.hire, { id: c.id, name: connName(c), student_user_id: c.student_user_id }, b.classList.contains('sent'));
  }, true);

  // Action bar inside the candidate dialog.
  const baseOpen = window.openCandidate;
  if (typeof baseOpen === 'function') window.openCandidate = function (c) {
    const out = baseOpen.apply(this, arguments);
    try {
      const d = document.getElementById('candidateDialog'); if (!d) return out;
      d.querySelectorAll('.hr-cbar').forEach(x => x.remove());
      const s = c.candidate_status;
      if (['accepted_offer', 'job', 'internship', 'offer', 'passed'].includes(s)) return out; // existing status text covers these
      const nx = nextStep(c);
      const items = [['interview', s === 'interview' ? 'New interview times' : 'Request interview'], ['offer', 'Send offer'], ['pass', 'Not moving forward']];
      const fav = typeof favorites !== 'undefined' && favorites.has(c.student_user_id);
      const favBtn = `<button type="button" class="btn btn-secondary hr-fav${fav ? ' on' : ''}" data-fav="${e(c.student_user_id)}" aria-pressed="${fav}" title="${fav ? 'Remove from favorites' : 'Add to favorites'}"><i class="fa-${fav ? 'solid' : 'regular'} fa-star"></i> ${fav ? 'Favorited' : 'Favorite'}</button>`;
      const html = `<div class="hr-cbar">${favBtn}${items.map(([k, l]) => `<button type="button" class="btn ${nx && nx[0] === k ? 'btn-primary' : 'btn-secondary'}${k === 'pass' ? ' hr-pass' : ''}" data-hire="${k}" data-id="${c.id}">${l}</button>`).join('')}</div>`;
      const next = d.querySelector('#pipePanel .pipe-next');
      if (next) next.innerHTML = html;
      else { const bar = document.createElement('div'); bar.innerHTML = html; const anchor = document.getElementById('candidateMeta') || document.getElementById('candidateName'); anchor?.parentNode.insertBefore(bar, anchor.nextSibling); }
      const fb = d.querySelector('[data-fav]');
      if (fb) fb.onclick = async () => {
        if (typeof toggleFavorite !== 'function') return;
        fb.disabled = true; await toggleFavorite(c.student_user_id); fb.disabled = false;
        const on = favorites.has(c.student_user_id); fb.classList.toggle('on', on); fb.setAttribute('aria-pressed', on); fb.title = on ? 'Remove from favorites' : 'Add to favorites';
        fb.innerHTML = `<i class="fa-${on ? 'solid' : 'regular'} fa-star"></i> ${on ? 'Favorited' : 'Favorite'}`;
        document.dispatchEvent(new Event('tapid:favorites'));
      };
    } catch (_) { }
    return out;
  };

  /* ---------- four places: Home, Messages, Candidates, Hiring ----------
     Requests live in Candidates (Requests tab); reminders and updates live on Home. */
  function layout() {
    const btn = t => document.querySelector(`.dashboard-nav-item[data-target="${t}"]`);
    const secOf = t => document.querySelector(`.dashboard-section[data-section="${t}"]`);
    if (document.getElementById('homeReminders') || typeof window.show !== 'function') return;
    ['notifications', 'requests', 'reminders'].forEach(t => { const b = btn(t); if (b) b.hidden = true; });
    const cb = btn('students');
    if (cb && !document.getElementById('candReqCount')) cb.insertAdjacentHTML('beforeend', '<b class="nav-count" id="candReqCount" hidden>0</b>');
    const home = secOf('home');
    const card = (id, title, nodes, extra) => {
      const c = document.createElement('div'); c.className = 'card home-panel'; c.id = id;
      c.innerHTML = `<div class="hr-sec" style="margin-top:0"><h3>${title}</h3><span data-n></span></div>`;
      nodes.filter(Boolean).forEach(n => c.appendChild(n)); if (extra) c.querySelector('.hr-sec').appendChild(extra);
      home.appendChild(c); return c;
    };
    const rem = card('homeReminders', 'Reminders', [document.getElementById('reminderList')]);
    const mark = document.getElementById('markEmployerFairRead'); if (mark) { mark.textContent = 'Mark all read'; mark.className = 'hr-link'; }
    const upd = card('homeUpdates', 'Recent updates', [document.getElementById('notificationList')], mark);
    const sync = () => {
      rem.hidden = true; // due reminders now show inside "Needs your attention"; this list stays in the page so Done keeps working
      { const l = document.getElementById('notificationList'); let n = 0;
        // Unread messages already have their own red number on Messages, so they are not repeated here.
        if (l) [...l.children].forEach(el => { const dup = /unread message/i.test(el.textContent), empty = el.classList.contains('inline-empty'); if (dup) el.hidden = true; if (!dup && !empty) n++; });
        upd.hidden = !n; const s = upd.querySelector('[data-n]'); if (s) s.textContent = n ? String(n) : ''; }
    };
    ['reminderList', 'notificationList'].forEach(id => { const l = document.getElementById(id); if (l) new MutationObserver(sync).observe(l, { childList: true }); });
    sync();
    const base = window.show;
    window.show = function (name) {
      if (name === 'requests') { base('students'); window.tapidCandidates?.showRequests(); return; }
      if (['reminders', 'notifications', 'inbox'].includes(name)) { base('home'); const c = name === 'reminders' ? document.getElementById('pipeNudges') : upd; if (c && !c.hidden) c.scrollIntoView({ block: 'start' }); return; }
      base(name); if (name === 'hiring') load();
    };
    const h = location.hash.slice(1); if (['inbox', 'notifications', 'requests', 'reminders'].includes(h)) window.show(h);
  }

  (function wait() {
    let ok = false; try { ok = typeof recruiter !== 'undefined' && recruiter && recruiter.verification_status === 'verified'; } catch (_) { }
    if (ok && section()) { layout(); load(); if (location.hash === '#hiring' && typeof window.show === 'function') window.show('hiring'); }
    else setTimeout(wait, 400);
  })();
})();
