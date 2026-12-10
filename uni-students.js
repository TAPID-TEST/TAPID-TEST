/* TapID university Students: the student directory (filters: search, career fair, college, major,
   year in school, status; sortable), then "What gets students hired" for the selected major, then
   results by major and by year. */
(function () {
  'use strict';
  const { $, esc, pct, fmt, plural, day, inYear, yearText, range, stageKey, stageLabel } = UW;
  const q = new URLSearchParams(location.search);
  const st = { fair: q.get('fair') || '', major: q.get('major') || '', college: '', yr: '', status: q.get('status') || '', search: '', sort: q.get('sort') || 'name', shown: 50, open: null };
  const SORTS = [['name', 'Name A–Z'], ['newest', 'Newest'], ['connections', 'Most connections'], ['interviews', 'Most interviews'], ['hired', 'Hired'], ['profile', 'Profile completeness']];
  const STATUS = [['active', 'Active profile'], ['connected', 'Has connections'], ['none', 'Active · no connections'], ['Activate profile', 'Needs to activate profile'], ['Finish basics', 'Needs to finish basics'], ['Confirm email', 'Needs to confirm email'], ['Not on TapID yet', 'On roster · not on TapID yet']];
  const YEARS = ['Freshman', 'Sophomore', 'Junior', 'Senior', 'Graduate Student'];
  let D = null, insightsKey = '';

  function scopeConns() { return D.connections.filter(c => inYear(c.at) && (!st.fair || (st.fair === 'direct' ? !c.f : String(c.f) === st.fair))); }
  function rows() {
    const conns = scopeConns(), by = new Map();
    conns.forEach(c => { const x = by.get(c.s) || []; x.push(c); by.set(c.s, x); });
    const s = st.search.toLowerCase();
    const okStatus = p => !st.status || (st.status === 'active' ? p.status === 'Active' : st.status === 'connected' ? by.has(p.id) : st.status === 'none' ? p.status === 'Active' && !by.has(p.id) : p.status === st.status);
    return D.students.filter(p => (!st.major || p.major === st.major) && (!st.college || p.college === st.college) && (!st.yr || p.year === st.yr) && okStatus(p) && (!s || [p.name, p.major, p.username].join(' ').toLowerCase().includes(s)) && (!st.fair || by.has(p.id)))
      .map(p => { const cs = by.get(p.id) || []; return { p, cs, last: cs.reduce((m, c) => c.at > m ? c.at : m, ''), n: cs.length, iv: cs.filter(c => c.iv).length, of: cs.filter(c => c.offer).length, hi: cs.filter(c => c.accepted).length }; });
  }
  function sorted(list) {
    const k = st.sort, r = x => x.n ? x.iv / x.n : -1;
    return [...list].sort((a, b) => k === 'name' ? a.p.name.localeCompare(b.p.name)
      : k === 'profile' ? b.p.complete - a.p.complete || b.n - a.n
        : k === 'newest' ? String(b.p.joined).localeCompare(String(a.p.joined))
        : k === 'rate' ? r(b) - r(a) || b.n - a.n
          : k === 'interviews' ? b.iv - a.iv || b.n - a.n
            : k === 'offers' ? b.of - a.of || b.iv - a.iv
              : k === 'hired' ? b.hi - a.hi || b.of - a.of
                : b.n - a.n || b.iv - a.iv || a.p.name.localeCompare(b.p.name));
  }

  function filters() {
    const fairs = [...D.fairs].filter(f => new Date(f.starts) <= new Date() || D.connections.some(c => c.f === f.id)).sort((a, b) => new Date(b.starts) - new Date(a.starts));
    const majors = [...new Set(D.students.filter(s => !st.college || s.college === st.college).map(s => s.major))].sort();
    const colleges = [...new Set(D.students.map(s => s.college).filter(Boolean))].sort();
    const yrs = YEARS.filter(y => D.students.some(s => s.year === y)).concat([...new Set(D.students.map(s => s.year))].filter(y => y && !YEARS.includes(y)));
    const extra = (st.college ? 1 : 0) + (st.yr ? 1 : 0) + (st.status ? 1 : 0);
    return `<div class="uw-filters" role="search">
      <label class="s"><i class="fa-solid fa-magnifying-glass"></i><input id="fSearch" type="search" placeholder="Search students" value="${esc(st.search)}"></label>
      <select id="fFair" aria-label="Career fair"><option value="">All career fairs</option>${fairs.map(f => `<option value="${f.id}" ${st.fair === String(f.id) ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}<option value="direct" ${st.fair === 'direct' ? 'selected' : ''}>Direct connections</option></select>
      <select id="fMajor" aria-label="Major"><option value="">All majors</option>${majors.map(m => `<option ${st.major === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>
      <button type="button" class="uw-morebtn ${st.more || extra ? 'on' : ''}" id="fMoreF">More filters${extra ? ` · ${extra}` : ''}</button>
      <button type="button" class="uw-clear" id="fClear" ${st.fair || st.major || extra || st.search ? '' : 'hidden'}>Clear</button>
      <div class="uw-morerow" ${st.more || extra ? '' : 'hidden'}>
        ${colleges.length > 1 ? `<select id="fCollege" aria-label="College"><option value="">All colleges</option>${colleges.map(c => `<option ${st.college === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>` : ''}
        <select id="fYr" aria-label="Year in school"><option value="">All years in school</option>${yrs.map(y => `<option ${st.yr === y ? 'selected' : ''}>${esc(y)}</option>`).join('')}</select>
        <select id="fStatus" aria-label="Status"><option value="">All statuses</option>${STATUS.map(([k, l]) => `<option value="${esc(k)}" ${st.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      </div></div>`;
  }

  function summary(list) {
    const n = list.length, connected = list.filter(x => x.n).length, conns = list.reduce((a, x) => a + x.n, 0), iv = list.reduce((a, x) => a + x.iv, 0), hi = list.reduce((a, x) => a + x.hi, 0);
    const on = list.filter(x => !x.p.roster), prof = on.length ? Math.round(on.reduce((a, x) => a + x.p.complete, 0) / on.length) : 0;
    return `<div class="uw-sum" style="grid-template-columns:repeat(auto-fit,minmax(118px,1fr))"><div><strong>${fmt(n)}</strong><span>Students</span></div><div title="Students who have signed up for TapID"><strong>${fmt(on.length)}</strong><span>On TapID · ${pct(on.length, n)}%</span></div><div title="Share of all students here with at least one employer connection"><strong>${pct(connected, n)}%</strong><span>Connected</span></div><div><strong>${fmt(conns)}</strong><span>Connections</span></div><div><strong>${fmt(iv)}</strong><span>Interviews</span></div><div><strong>${fmt(hi)}</strong><span>Hired</span></div><div><strong>${prof}%</strong><span>Avg. profile</span></div></div>`;
  }

  function table(list) {
    const fairName = id => id ? ((D.fairs.find(f => f.id === id) || {}).name || 'Career fair') : 'Direct connection';
    const coName = id => (D.companies.find(c => c.id === id) || {}).name || 'Employer';
    const z = v => v ? fmt(v) : '<span class="zero">0</span>';
    const shortDay = v => v ? new Date(v).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '<span class="zero">—</span>';
    const statusChip = t => `<span class="uw-stage ${t === 'Active' ? 'contacted' : 'closed'}"${t === 'Not on TapID yet' ? ' style="background:#eef1ee;color:#5d6f65"' : ''}>${esc(({ 'Activate profile': 'Not activated yet', 'Finish basics': 'Profile not finished', 'Confirm email': 'Email not confirmed' })[t] || t)}</span>`;
    const body = list.slice(0, st.shown).map(x => {
      const open = st.open === x.p.id;
      const detail = open ? `<tr class="uw-detail"><td colspan="7"><div class="uw-detail-in">
          ${x.cs.length ? `<div class="uw-chips">${x.cs.sort((a, b) => new Date(b.at) - new Date(a.at)).map(c => { const k = stageKey(c); return `<span class="uw-chip grey">${esc(coName(c.c))} · ${esc(fairName(c.f))} · ${esc(day(c.at))} <span class="uw-stage ${k}">${stageLabel(k)}</span></span>`; }).join('')}</div>` : `<span class="uw-note" style="margin:0">No employer connections in ${esc(yearText())}${st.fair ? ' at this fair' : ''}.</span>`}
          <div class="uw-btns">${x.p.username ? `<a class="btn btn-secondary" href="profile.html?u=${encodeURIComponent(x.p.username)}" target="_blank" rel="noopener">View TapID profile ↗</a>` : ''}<span class="uw-note" style="margin:0;align-self:center">${x.p.roster ? `On your roster${x.p.added ? ' since ' + esc(day(x.p.added)) : ''}. Has not signed up for TapID yet${x.p.grad ? ' · Class of ' + esc(x.p.grad) : ''}.</span></div></div></td></tr>` : `Joined ${esc(day(x.p.joined))} · profile ${x.p.steps ?? Math.round(x.p.complete * 9 / 100)} of 9 steps done · card ${x.p.card ? 'activated' : 'not activated'}${x.p.grad ? ' · Class of ' + esc(x.p.grad) : ''}</span></div></div></td></tr>`}` : '';
      return `<tr class="row ${open ? 'open' : ''}" data-id="${esc(x.p.id)}">
        <td><strong>${esc(x.p.name || 'Student')}</strong><small>${esc([x.p.major, x.p.year].filter(Boolean).join(' · '))}</small></td>
        <td class="hide-sm">${statusChip(x.p.status || 'Active')}</td><td class="hide-sm"><small style="color:inherit">${esc(x.p.college || '—')}</small></td>
        <td class="n">${z(x.n)}</td><td class="n">${z(x.iv)}</td><td class="n">${z(x.hi)}</td><td class="hide-sm">${shortDay(x.last)}</td></tr>${detail}`;
    }).join('');
    return `<div class="uw-card"><div class="uw-head"><h2>Student directory <span class="uw-count">${fmt(list.length)}</span></h2>
      <div class="uw-btns"><label class="uw-sort">Sort <select id="fSort">${SORTS.map(([k, l]) => `<option value="${k}" ${st.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><button type="button" class="btn btn-secondary" id="fCsv"><i class="fa-solid fa-file-arrow-down"></i> CSV</button></div></div>
      ${list.length ? `<div style="overflow-x:auto"><table class="uw-table"><thead><tr><th>Student</th><th class="hide-sm">Status</th><th class="hide-sm">College</th><th class="n">Connections</th><th class="n">Interviews</th><th class="n">Hired</th><th class="hide-sm">Last connection</th></tr></thead><tbody>${body}</tbody></table></div>
        ${list.length > st.shown ? `<button type="button" class="uw-more" id="fMore">Show ${Math.min(50, list.length - st.shown)} more</button>` : ''}` : '<div class="uw-empty">No students match these filters.</div>'}</div>`;
  }

  function breakdowns() {
    const conns = scopeConns(), sById = new Map(D.students.map(s => [s.id, s]));
    const group = (key, order) => {
      const m = new Map();
      D.students.forEach(s => { if (key === 'major' && st.yr && s.year !== st.yr) return; if (key === 'year' && st.major && s.major !== st.major) return; const k = s[key] || 'Unknown'; const x = m.get(k) || { k, students: 0, connected: new Set(), n: 0, iv: 0 }; x.students++; m.set(k, x); });
      conns.forEach(c => { const s = sById.get(c.s); if (!s) return; if (key === 'major' && st.yr && s.year !== st.yr) return; if (key === 'year' && st.major && s.major !== st.major) return; const x = m.get(s[key] || 'Unknown'); if (!x) return; x.connected.add(c.s); x.n++; if (c.iv) x.iv++; });
      const arr = [...m.values()];
      return order ? arr.sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k)) : arr.sort((a, b) => b.students - a.students);
    };
    const bars = arr => arr.map(x => `<div class="uw-bar"><strong>${esc(x.k)}</strong><div class="uw-track"><div class="uw-fill" style="width:${pct(x.connected.size, x.students)}%"></div></div><span>${pct(x.connected.size, x.students)}% connected · ${x.n ? pct(x.iv, x.n) + '% interview' : 'no connections'}</span></div>`).join('');
    return `<div class="uw-two"><div class="uw-card"><div class="uw-head"><h2>By major</h2></div><div class="uw-bars">${bars(group('major'))}</div></div>
      <div class="uw-card"><div class="uw-head"><h2>By year in school</h2></div><div class="uw-bars">${bars(group('year', YEARS.concat(['Unknown', ''])))}</div></div></div>`;
  }

  /* ---------- What gets students hired (for the selected major) ---------- */
  function insightsHtml(d) {
    const MIN = st.major ? 2 : 3;
    const rate = x => ({ w: pct(x.iv_with, x.n_with), wo: pct(x.iv_without, x.n_without) });
    const usable = x => x.n_with >= MIN && x.n_without >= MIN;
    const score = x => { const r = rate(x); return (r.w - r.wo) * Math.sqrt(x.n_with); };
    const ranked = l => l.filter(usable).sort((a, b) => score(b) - score(a));
    const s = d.summary || {}, skills = ranked(d.skills).filter(x => rate(x).w > rate(x).wo).slice(0, 6), habits = ranked(d.signals);
    const yrs = (d.by_year || []).filter(y => y.connected > 0), first = yrs.find(y => y.interviewed > 0);
    const tips = [];
    skills.slice(0, 2).forEach(k => { const r = rate(k); tips.push(`Learn <b>${esc(k.name)}</b>: ${k.iv_with} of ${k.n_with} students who list it got an interview (${r.w}%), vs ${r.wo}% of those who don't.`); });
    habits.filter(x => rate(x).w - rate(x).wo >= 5).slice(0, 1).forEach(x => { const r = rate(x); tips.push(`<b>${esc(x.label)}</b>: ${r.w}% got an interview, vs ${r.wo}% without.`); });
    if (first) tips.push(`Interviews start in <b>${esc(first.year.toLowerCase())} year</b>. Use the first two years to build skills and experience.`);
    const who = st.major ? esc(st.major) + ' students' : 'students';
    const stand = (d.standouts || []).slice(0, 3).map((x, i) => `<div class="uw-st"><strong>Student ${String.fromCharCode(65 + i)} · ${esc(x.year || '')} · ${esc(x.major)}</strong><small>${plural(x.connections, 'employer')} → ${plural(x.interviews, 'interview')}${x.offers ? ' → ' + plural(x.offers, 'offer') : ''} · ${[x.internships ? plural(x.internships, 'internship') : '', x.projects ? plural(x.projects, 'project') : '', x.leadership ? 'leadership role' : ''].filter(Boolean).join(' · ')}</small>${(x.skills || []).length ? `<div class="uw-chips" style="margin-top:6px">${x.skills.map(k => `<span class="uw-chip">${esc(k)}</span>`).join('')}</div>` : ''}</div>`).join('');
    return `<div class="uw-head"><div><h2>What gets ${who} hired</h2><p>From ${plural(s.connected || 0, 'connected student')}${st.major ? ' in this major' : ''} in ${esc(yearText())}: ${s.interviewed || 0} got an interview, ${s.offers || 0} got an offer. ${st.major ? '' : 'Pick a major above to see what matters for that major.'}</p></div></div>
      ${(s.connected || 0) < 50 ? '<p class="ui-early">Early data. Each pattern shows how many students it is based on, and they get more reliable as more students connect.</p>' : ''}
      ${tips.length ? `<div class="ui-advice"><div class="ui-advice-top"><h3>What to tell first- and second-years</h3><button type="button" class="ui-copy" id="uiCopy"><i class="fa-regular fa-copy"></i> Copy</button></div><ol>${tips.map(t => `<li><span>${t}</span></li>`).join('')}</ol></div>` : '<div class="uw-empty">Not enough data for this selection yet.</div>'}
      <div class="uw-two" style="margin-top:14px"><div><h3 class="ui-h">Skills behind interviews</h3>${skills.length ? skills.map(k => { const r = rate(k); return `<div class="ui-sk"><strong>${esc(k.name)}</strong><div class="ui-bars"><div class="ui-bar"><i style="width:${r.w}%"></i></div><div class="ui-bar base"><i style="width:${r.wo}%"></i></div></div><span><b>${r.w}%</b>${k.iv_with} of ${k.n_with}</span></div>`; }).join('') + '<div class="ui-key"><span><i></i>With the skill</span><span><i class="base"></i>Without it</span></div>' : '<p class="uw-note">Not enough students listing the same skills yet.</p>'}</div>
        <div><h3 class="ui-h">Most-interviewed students (anonymous)</h3>${stand || '<p class="uw-note">No interviews recorded yet.</p>'}</div></div>`;
  }
  async function loadInsights() {
    const box = $('uwIns'); if (!box) return;
    const [from, to] = range(); const key = `${st.major}|${from}|${to}`;
    if (key === insightsKey && box.dataset.ready) return; insightsKey = key;
    box.innerHTML = '<div class="uw-loading">Reading profiles…</div>';
    const r = await tapid.client.rpc('university_hiring_insights_v2', { p_major: st.major || null, p_from: from ? from.toISOString() : null, p_to: to ? to.toISOString() : null });
    if (key !== insightsKey) return;
    if (r.error || !r.data) { box.innerHTML = '<div class="uw-empty">Insights are unavailable right now.</div>'; return; }
    box.innerHTML = insightsHtml(r.data); box.dataset.ready = '1';
    const b = $('uiCopy'); if (b) b.onclick = async () => { const text = `What gets ${st.major || 'students'} interviews (TapID, ${yearText()})\n` + [...box.querySelectorAll('.ui-advice li')].map((li, i) => `${i + 1}. ${li.textContent.trim()}`).join('\n'); try { await navigator.clipboard.writeText(text); b.innerHTML = '<i class="fa-solid fa-check"></i> Copied'; } catch (_) { b.textContent = 'Copy failed'; } setTimeout(() => b.innerHTML = '<i class="fa-regular fa-copy"></i> Copy', 1800); };
  }
  const css = document.createElement('style');
  css.textContent = `.ui-early{margin:0 0 12px;padding:9px 12px;border-radius:10px;background:#fff7e6;color:#7a5a12;font-size:.82rem;font-weight:600}
  .ui-advice{padding:16px 18px;border-radius:14px;background:#0f4d38;color:#fff}.ui-advice h3{margin:0;font-size:1rem;color:#fff}.ui-advice-top{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px}
  .ui-advice ol{margin:0;padding:0;list-style:none;display:grid;gap:9px;counter-reset:a}.ui-advice li{counter-increment:a;display:grid;grid-template-columns:26px 1fr;gap:10px;line-height:1.45}.ui-advice li::before{content:counter(a);display:grid;place-items:center;width:26px;height:26px;border-radius:999px;background:rgba(255,255,255,.16);font-weight:900;font-size:.82rem}.ui-advice li b{color:#ffe08a}
  .ui-copy{border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);color:#fff;border-radius:9px;padding:7px 12px;font-weight:800;cursor:pointer}
  .ui-h{margin:0 0 10px;font-size:.95rem}.ui-sk{display:grid;grid-template-columns:minmax(90px,140px) 1fr 64px;gap:10px;align-items:center;font-size:.85rem;padding:5px 0}.ui-sk strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .ui-bars{display:grid;gap:3px}.ui-bar{height:9px;border-radius:5px;background:#eef2ee;overflow:hidden}.ui-bar i{display:block;height:100%;border-radius:5px;background:#0a5a43}.ui-bar.base i{background:#c4cfc6}.ui-sk span{text-align:right;font-size:.76rem;color:#4c5e55}.ui-sk span b{display:block;font-size:.9rem;color:#0a5a43}
  .ui-key{display:flex;gap:14px;font-size:.74rem;color:#5d6f65;margin-top:8px}.ui-key i{display:inline-block;width:10px;height:10px;border-radius:3px;background:#0a5a43;margin-right:5px;vertical-align:-1px}.ui-key i.base{background:#c4cfc6}
  .uw-st{border:1px solid #edf1ea;border-radius:12px;padding:10px 12px;background:#fafcf9;margin-bottom:8px}.uw-st strong{display:block;font-size:.86rem}.uw-st small{color:#4c5e55;font-size:.78rem}`;
  document.head.appendChild(css);

  function csv(list) {
    const cols = ['Name', 'Status', 'College', 'Major', 'Year in school', 'Graduation year', 'Connections', 'Interviews', 'Offers', 'Hired', 'Profile complete %', 'Card activated', 'TapID profile'];
    const qv = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const lines = list.map(x => [x.p.name, x.p.status, x.p.college, x.p.major, x.p.year, x.p.grad, x.n, x.iv, x.of, x.hi, x.p.complete, x.p.card ? 'Yes' : 'No', x.p.username ? tapid.siteUrl('profile.html?u=' + encodeURIComponent(x.p.username)) : ''].map(qv).join(','));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + [cols.join(','), ...lines].join('\r\n')], { type: 'text/csv' }));
    a.download = `TapID-students-${new Date().toLocaleDateString('en-CA')}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 300);
  }

  function draw(body) {
    const list = sorted(rows());
    body.innerHTML = filters() + summary(list) + table(list) + `<a class="uw-inslink" href="university-insights.html"><i class="fa-solid fa-lightbulb"></i><span><strong>What gets students hired</strong><small>See what separates students who land interviews</small></span><i class="fa-solid fa-arrow-right"></i></a>` + breakdowns();
    const re = () => { st.shown = 50; st.open = null; draw(body); syncUrl(); };
    $('fSearch').oninput = ev => { st.search = ev.target.value; const pos = ev.target.selectionStart; draw(body); const i = $('fSearch'); i.focus(); i.setSelectionRange(pos, pos); };
    $('fFair').onchange = ev => { st.fair = ev.target.value; re(); };
    $('fMajor').onchange = ev => { st.major = ev.target.value; re(); };
    $('fYr').onchange = ev => { st.yr = ev.target.value; re(); };
    $('fMoreF').onclick = () => { st.more = !st.more; draw(body); };
    $('fStatus').onchange = ev => { st.status = ev.target.value; re(); };
    const fc = $('fCollege'); if (fc) fc.onchange = ev => { st.college = ev.target.value; st.major = ''; re(); };
    $('fClear').onclick = () => { st.fair = st.major = st.college = st.yr = st.status = st.search = ''; re(); };
    const so = $('fSort'); if (so) so.onchange = ev => { st.sort = ev.target.value; re(); };
    const mo = $('fMore'); if (mo) mo.onclick = () => { st.shown += 50; draw(body); };
    const cv = $('fCsv'); if (cv) cv.onclick = () => csv(list);
    body.querySelectorAll('tr.row').forEach(tr => tr.onclick = () => { st.open = st.open === tr.dataset.id ? null : tr.dataset.id; draw(body); });
  }
  function syncUrl() { const u = new URL(location.href); ['fair', 'major', 'sort', 'status'].forEach(k => st[k] && !(k === 'sort' && st[k] === 'name') ? u.searchParams.set(k, st[k]) : u.searchParams.delete(k)); history.replaceState(null, '', u); }

  UW.start({
    title: 'Students',
    actions: '<button type="button" class="btn btn-secondary" id="uwAdd"><i class="fa-solid fa-user-plus"></i> Add students</button><button type="button" class="btn btn-secondary" id="uwPrint"><i class="fa-solid fa-print"></i> Print / PDF</button>',
    render(body, data) {
      D = data; insightsKey = ''; draw(body);
      const add = $('uwAdd'); if (add) add.onclick = () => { $('studentSignupLink').value = tapid.siteUrl('signup.html'); $('copyMessage').textContent = ''; $('addStudentsDialog').showModal(); };
      $('closeAddStudents').onclick = () => $('addStudentsDialog').close();
      $('copySignupLink').onclick = async () => { try { await navigator.clipboard.writeText($('studentSignupLink').value); $('copyMessage').textContent = 'Signup link copied.'; } catch (_) { $('studentSignupLink').select(); $('copyMessage').textContent = 'Select the link and press Ctrl+C or Command+C.'; } };
    }
  });
})();
