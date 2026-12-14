/* TapID university Employers: ranked employer list (filters: career fair, major, search) with a company
   detail view, and an Approvals tab that hosts the existing approval workflow. */
(function () {
  'use strict';
  const { $, esc, pct, fmt, plural, day, inYear, yearText, totals, stageKey, stageLabel } = UW;
  const ueCss = document.createElement('style');
  ueCss.textContent = `.ue-pager{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:14px;color:var(--mut);font-size:.86rem}.ue-pager>div{display:flex;align-items:center;gap:12px}.ue-pager b{color:var(--ink)}
  .ue-pg{border:1px solid var(--line);background:#fff;border-radius:11px;padding:8px 14px;font-weight:800;color:var(--g);cursor:pointer}.ue-pg:disabled{color:#b3beb6;cursor:default}@media print{.ue-pager>div{display:none}}`;
  document.head.appendChild(ueCss);
  const q = new URLSearchParams(location.search);
  const st = { view: q.get('view') === 'approvals' ? 'approvals' : 'list', fair: q.get('fair') || '', major: '', search: '', sort: 'students', open: null, page: 0 };
  const SORTS = [['students', 'Most students connected'], ['interviews', 'Most interviews'], ['hires', 'Most hires'], ['follow', 'Follow-through'], ['speed', 'Fastest to contact'], ['name', 'Name A–Z']];
  let D = null;

  function scope() {
    const sMajor = new Map(D.students.map(s => [s.id, s.major]));
    return D.connections.filter(c => inYear(c.at) && (!st.fair || (st.fair === 'direct' ? !c.f : String(c.f) === st.fair)) && (!st.major || sMajor.get(c.s) === st.major));
  }
  function rows() {
    const conns = scope(), by = new Map();
    conns.forEach(c => { const x = by.get(c.c) || []; x.push(c); by.set(c.c, x); });
    const s = st.search.toLowerCase(), filtered = st.fair || st.major;
    return D.companies.filter(co => (!s || co.name.toLowerCase().includes(s)) && (!filtered || by.has(co.id)))
      .map(co => { const cs = by.get(co.id) || [], t = totals(cs); return { co, cs, t, students: t.students.size }; });
  }
  function sorted(list) {
    const k = st.sort, fr = x => x.t.followRate ?? -1, sp = x => x.t.medianDays ?? 1e9;
    return [...list].sort((a, b) => k === 'name' ? a.co.name.localeCompare(b.co.name)
      : k === 'interviews' ? b.t.interviews - a.t.interviews || b.students - a.students
        : k === 'hires' ? b.t.accepted - a.t.accepted || b.t.interviews - a.t.interviews
          : k === 'follow' ? fr(b) - fr(a) || b.students - a.students
            : k === 'speed' ? sp(a) - sp(b) || b.students - a.students
              : b.students - a.students || b.t.interviews - a.t.interviews);
  }

  function filters() {
    const fairs = [...D.fairs].filter(f => new Date(f.starts) <= new Date() || D.connections.some(c => c.f === f.id)).sort((a, b) => new Date(b.starts) - new Date(a.starts));
    const majors = [...new Set(D.students.map(s => s.major))].sort();
    return `<div class="uw-filters" role="search"><label class="s"><i class="fa-solid fa-magnifying-glass"></i><input id="eSearch" type="search" placeholder="Search employers" value="${esc(st.search)}"></label>
      <select id="eFair" aria-label="Career fair"><option value="">All career fairs</option>${fairs.map(f => `<option value="${f.id}" ${st.fair === String(f.id) ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}<option value="direct" ${st.fair === 'direct' ? 'selected' : ''}>Direct connections</option></select>
      <select id="eMajor" aria-label="Major"><option value="">All majors</option>${majors.map(m => `<option ${st.major === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>
      <button type="button" class="uw-clear" id="eClear" ${st.fair || st.major || st.search ? '' : 'hidden'}>Clear</button></div>`;
  }
  function summary(list) {
    const all = totals(list.flatMap(x => x.cs)), active = list.filter(x => x.cs.length).length;
    return `<div class="uw-sum"><div><strong>${fmt(active)}</strong><span>Recruiting</span></div><div><strong>${fmt(all.students.size)}</strong><span>Students reached</span></div><div><strong>${fmt(all.connections)}</strong><span>Connections</span></div><div><strong>${fmt(all.interviews)}</strong><span>Interviews</span></div><div><strong>${fmt(all.accepted)}</strong><span>Hires</span></div><div><strong>${all.followRate == null ? '—' : all.followRate + '%'}</strong><span>Contacted in 7 days</span></div></div>`;
  }
  function detail(x) {
    const sById = new Map(D.students.map(s => [s.id, s]));
    const fairName = id => id ? ((D.fairs.find(f => f.id === id) || {}).name || 'Career fair') : 'Direct connection';
    const count = (arr, fn) => { const m = new Map(); arr.forEach(c => { const k = fn(c); m.set(k, (m.get(k) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1]); };
    const fairs = count(x.cs, c => fairName(c.f)), majors = count(x.cs, c => (sById.get(c.s) || {}).major || 'Undeclared').slice(0, 6);
    const people = x.cs.sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 30);
    return `<tr class="uw-detail"><td colspan="8"><div class="uw-detail-in">
      <div><small class="eyebrow">Where they met students</small><div class="uw-chips">${fairs.map(([k, n]) => `<span class="uw-chip grey">${esc(k)} · ${n}</span>`).join('') || '<span class="uw-note">None in this period</span>'}</div></div>
      <div><small class="eyebrow">Majors they connect with</small><div class="uw-chips">${majors.map(([k, n]) => `<span class="uw-chip">${esc(k)} · ${n}</span>`).join('') || '<span class="uw-note">—</span>'}</div></div>
      ${people.length ? `<div><small class="eyebrow">Students</small><div class="uw-chips">${people.map(c => { const s = sById.get(c.s) || {}, k = stageKey(c); return `<span class="uw-chip grey">${esc(s.name || 'Student')} · ${esc(s.major || '')} · ${esc(day(c.at))} <span class="uw-stage ${k}">${stageLabel(k)}</span></span>`; }).join('')}</div></div>` : ''}
      <span class="uw-note" style="margin:0">${x.co.roster ? 'On your employer list. Has not signed up for TapID yet.' : x.co.approved ? 'Company account approved for your school' : 'No approved company account yet'}</span></div></td></tr>`;
  }
  function table(list) {
    let rank = 0; const ranked = st.sort !== 'name';
    const z = v => v ? fmt(v) : '<span class="zero">0</span>';
    const PER = 20, pages = Math.max(1, Math.ceil(list.length / PER)); if (st.page >= pages) st.page = pages - 1; const from = st.page * PER;
    list.slice(0, from).forEach(x => { if (ranked && x.cs.length) rank++; });
    const body = list.slice(from, from + PER).map(x => {
      const show = ranked && x.cs.length; if (show) rank++;
      const open = st.open === x.co.id;
      return `<tr class="row ${open ? 'open' : ''}" data-id="${x.co.id}"><td style="width:46px">${show ? `<span class="uw-rank">${rank}</span>` : ''}</td>
        <td><strong>${esc(x.co.name)}</strong><small>${x.co.roster ? 'On your list · not on TapID yet' : x.co.approved ? 'Approved account' : 'Not approved yet'}</small></td>
        <td class="n">${z(x.students)}</td><td class="n hide-sm">${x.t.connections ? pct(x.t.contacted, x.t.connections) + '%' : '<span class="zero">—</span>'}</td>
        <td class="n">${z(x.t.interviews)}</td><td class="n hide-sm">${z(x.t.offers)}</td><td class="n">${z(x.t.accepted)}</td>
        <td class="n hide-sm">${x.t.medianDays == null ? '<span class="zero">—</span>' : x.t.medianDays + (x.t.medianDays === 1 ? ' day' : ' days')}</td></tr>${open ? detail(x) : ''}`;
    }).join('');
    return `<div class="uw-card ue-list"><div class="uw-head"><h2>Employers <span class="uw-count">${fmt(list.length)}</span></h2>
      <div class="uw-btns"><label class="uw-sort">Sort <select id="eSort">${SORTS.map(([k, l]) => `<option value="${k}" ${st.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><button type="button" class="btn btn-secondary" id="eCsv"><i class="fa-solid fa-file-arrow-down"></i> CSV</button></div></div>
      ${list.length ? `<div style="overflow-x:auto"><table class="uw-table"><thead><tr><th></th><th>Employer</th><th class="n">Students</th><th class="n hide-sm">Contacted</th><th class="n">Interviews</th><th class="n hide-sm">Offers</th><th class="n">Hires</th><th class="n hide-sm">Time to contact</th></tr></thead><tbody>${body}</tbody></table></div>
      ${pages > 1 ? `<div class="ue-pager"><span>Showing ${fmt(from + 1)}–${fmt(Math.min(from + PER, list.length))} of ${fmt(list.length)}</span><div><button type="button" class="ue-pg" id="ePrev" ${st.page ? '' : 'disabled'}><i class="fa-solid fa-chevron-left"></i> Previous</button><b>Page ${fmt(st.page + 1)} of ${fmt(pages)}</b><button type="button" class="ue-pg" id="eNext" ${st.page < pages - 1 ? '' : 'disabled'}>Next <i class="fa-solid fa-chevron-right"></i></button></div></div>` : ''}` : '<div class="uw-empty">No employers match these filters.</div>'}</div>`;
  }
  function csv(list) {
    const cols = ['Employer', 'Approved account', 'Students connected', 'Connections', '% contacted', 'Interviews', 'Offers', 'Hires', 'Median days to contact', 'Contacted within 7 days %'];
    const qv = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const lines = list.map(x => [x.co.name, x.co.approved ? 'Yes' : 'No', x.students, x.t.connections, x.t.connections ? pct(x.t.contacted, x.t.connections) : '', x.t.interviews, x.t.offers, x.t.accepted, x.t.medianDays ?? '', x.t.followRate ?? ''].map(qv).join(','));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + [cols.join(','), ...lines].join('\r\n')], { type: 'text/csv' }));
    a.download = `TapID-employers-${new Date().toLocaleDateString('en-CA')}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 300);
  }

  /* After an approval or decline, refresh the waiting counts (the Approvals tab and the Administration tab) without reloading. */
  window.addEventListener('tapid-employer-approval-updated', async () => {
    const r = await tapid.client.rpc('university_notice_counts'); if (r.error || !r.data || !D) return;
    D.notices = Object.assign({}, D.notices, { employer_approvals: r.data.employer_approvals || 0 });
    const tab = document.querySelector('.uw-tabs [data-v="approvals"]');
    if (tab) { tab.querySelector('.uw-badge')?.remove(); if (D.notices.employer_approvals) tab.insertAdjacentHTML('beforeend', `<span class="uw-badge">${D.notices.employer_approvals}</span>`); }
    UW.adminBadge();
  });

  function draw(body) {
    const pending = (D.notices || {}).employer_approvals || 0;
    body.innerHTML = `<div class="uw-tabs" role="tablist"><button type="button" data-v="list" class="${st.view === 'list' ? 'on' : ''}">Employers</button><button type="button" data-v="approvals" class="${st.view === 'approvals' ? 'on' : ''}">Approvals${pending ? `<span class="uw-badge">${pending}</span>` : ''}</button></div><div id="eBody"></div>`;
    body.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { st.view = b.dataset.v; const u = new URL(location.href); st.view === 'approvals' ? u.searchParams.set('view', 'approvals') : u.searchParams.delete('view'); history.replaceState(null, '', u); draw(body); });
    // The approval workflow lives outside the redrawn area (so redraws never wipe it); show it under the tabs.
    const appr = $('employerApprovalSection'), root = $('uw');
    if (appr && root && root.nextElementSibling !== appr) root.after(appr);
    if (appr) appr.hidden = st.view !== 'approvals';
    if (st.view === 'approvals') return;
    const list = sorted(rows());
    $('eBody').innerHTML = filters() + summary(list) + table(list);
    const re = () => { st.page = 0; st.open = null; draw(body); };
    $('eSearch').oninput = ev => { st.search = ev.target.value; st.page = 0; const p = ev.target.selectionStart; draw(body); const i = $('eSearch'); i.focus(); i.setSelectionRange(p, p); };
    $('eFair').onchange = ev => { st.fair = ev.target.value; re(); };
    $('eMajor').onchange = ev => { st.major = ev.target.value; re(); };
    $('eClear').onclick = () => { st.fair = st.major = st.search = ''; re(); };
    const so = $('eSort'); if (so) so.onchange = ev => { st.sort = ev.target.value; re(); };
    const turn = n => { st.page += n; st.open = null; draw(body); document.querySelector('.ue-list')?.scrollIntoView({ block: 'start' }); };
    const pv = $('ePrev'); if (pv) pv.onclick = () => turn(-1);
    const nx = $('eNext'); if (nx) nx.onclick = () => turn(1);
    const cv = $('eCsv'); if (cv) cv.onclick = () => csv(list);
    body.querySelectorAll('tr.row').forEach(tr => tr.onclick = () => { const id = Number(tr.dataset.id); st.open = st.open === id ? null : id; draw(body); });
  }

  UW.start({ title: 'Employers', actions: '<button type="button" class="btn btn-secondary" id="uwPrint"><i class="fa-solid fa-print"></i> Print / PDF</button>', render(body, data) { D = data; draw(body); } });
})();
