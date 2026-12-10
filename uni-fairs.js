/* TapID university Career Fairs: upcoming fairs and setup first, then each past fair (newest first)
   with results and change vs the previous fair; open a fair for its funnel, employers and majors. */
(function () {
  'use strict';
  const { $, esc, pct, fmt, plural, day, inYear, yearText, totals, delta } = UW;
  const q = new URLSearchParams(location.search);
  let open = q.get('fair') ? Number(q.get('fair')) : null, D = null, scrolled = false;

  function fairDetail(f, t) {
    const conns = D.connections.filter(c => c.f === f.id), sById = new Map(D.students.map(s => [s.id, s]));
    const coName = id => (D.companies.find(c => c.id === id) || {}).name || 'Employer';
    const byCo = new Map(); conns.forEach(c => { const x = byCo.get(c.c) || []; x.push(c); byCo.set(c.c, x); });
    const cos = [...byCo].map(([id, cs]) => ({ id, t: totals(cs) })).sort((a, b) => b.t.students.size - a.t.students.size || b.t.interviews - a.t.interviews);
    const byMajor = new Map(); conns.forEach(c => { const m = (sById.get(c.s) || {}).major || 'Undeclared'; const x = byMajor.get(m) || { m, st: new Set(), n: 0, iv: 0 }; x.st.add(c.s); x.n++; if (c.iv) x.iv++; byMajor.set(m, x); });
    const majors = [...byMajor.values()].sort((a, b) => b.st.size - a.st.size), maxM = Math.max(1, ...majors.map(x => x.st.size));
    const byCollege = new Map(); conns.forEach(c => { const m = (sById.get(c.s) || {}).college || 'College not set'; const x = byCollege.get(m) || { m, st: new Set(), n: 0, iv: 0, co: new Set() }; x.st.add(c.s); x.co.add(c.c); x.n++; if (c.iv) x.iv++; byCollege.set(m, x); });
    const colleges = [...byCollege.values()].sort((a, b) => b.st.size - a.st.size), maxC = Math.max(1, ...colleges.map(x => x.st.size));
    const steps = [['Connections', t.connections], ['Contacted', t.contacted], ['Interviewed', t.interviews], ['Offers', t.offers], ['Hired', t.accepted]];
    return `<div class="uf-detail">
      <div class="uw-two"><div><h3 class="uf-h">Funnel</h3><div class="uw-funnel">${steps.map(([l, n], i) => `${i ? `<div class="uw-conv">${pct(n, steps[i - 1][1])}% moved on</div>` : ''}<div class="uw-step"><b>${l}</b><div class="uw-track"><div class="uw-fill" style="width:${Math.max(pct(n, t.connections), n ? 2 : 0)}%"></div></div><em>${fmt(n)}</em></div>`).join('')}</div></div>
        <div><h3 class="uf-h">Majors reached</h3><div class="uw-bars">${majors.map(x => `<div class="uw-bar"><strong>${esc(x.m)}</strong><div class="uw-track"><div class="uw-fill" style="width:${pct(x.st.size, maxM)}%"></div></div><span>${plural(x.st.size, 'student')} · ${pct(x.iv, x.n)}% interview</span></div>`).join('') || '<div class="uw-empty">No connections recorded.</div>'}</div></div></div>
      <h3 class="uf-h" style="margin-top:18px">Colleges reached</h3>
      <div class="uw-bars">${colleges.map(x => `<div class="uw-bar"><strong>${esc(x.m)}</strong><div class="uw-track"><div class="uw-fill" style="width:${pct(x.st.size, maxC)}%"></div></div><span>${plural(x.st.size, 'student')} · ${plural(x.co.size, 'employer')} · ${pct(x.iv, x.n)}% interview</span></div>`).join('') || '<div class="uw-empty">No connections recorded.</div>'}</div>
      <h3 class="uf-h" style="margin-top:18px">Employers at this fair</h3>
      ${cos.length ? `<div style="overflow-x:auto"><table class="uw-table"><thead><tr><th></th><th>Employer</th><th class="n">Students</th><th class="n">Contacted in 7 days</th><th class="n">Interviews</th><th class="n hide-sm">Offers</th><th class="n">Hires</th></tr></thead><tbody>${cos.map((x, i) => `<tr><td style="width:46px"><span class="uw-rank">${i + 1}</span></td><td><strong>${esc(coName(x.id))}</strong></td><td class="n">${x.t.students.size}</td><td class="n">${x.t.followRate == null ? '—' : x.t.followRate + '%'}</td><td class="n">${x.t.interviews}</td><td class="n hide-sm">${x.t.offers}</td><td class="n">${x.t.accepted}</td></tr>`).join('')}</tbody></table></div>` : '<div class="uw-empty">No employers saved students at this fair.</div>'}
      <div class="uw-btns" style="margin-top:14px"><a class="btn btn-secondary" href="university-students.html?fair=${f.id}">See students from this fair</a><a class="btn btn-secondary" href="university-employers.html?fair=${f.id}">See employers from this fair</a></div></div>`;
  }

  function render(body, data) {
    D = data;
    const now = new Date(), all = [...D.fairs].sort((a, b) => new Date(a.starts) - new Date(b.starts));
    const upcoming = all.filter(f => new Date(f.ends || f.starts) >= now);
    const past = all.filter(f => new Date(f.ends || f.starts) < now && (inYear(f.starts) || f.id === open)).reverse();
    const up = `<div class="uw-card"><div class="uw-head"><h2>Upcoming</h2><a class="btn btn-primary" href="university-fair-setup.html">Add a career fair</a></div>
      ${upcoming.length ? `<div class="uf-up">${upcoming.map(f => { const days = Math.ceil((new Date(f.starts) - now) / 864e5); return `<div class="uf-upc"><div><strong>${esc(f.name)}</strong><small>${esc(new Date(f.starts).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }))}${f.location ? ' · ' + esc(f.location) : ''}</small>
        <div class="uw-chips" style="margin-top:8px"><span class="uw-chip ${f.published ? '' : 'grey'}">${f.published ? 'Visible to students and employers' : 'Draft'}</span><span class="uw-chip grey">${days <= 0 ? 'Happening now' : days === 1 ? 'Tomorrow' : `In ${days} days`}</span>${f.employers ? `<span class="uw-chip grey">${plural(f.employers, 'employer')} registered</span>` : ''}${(n => n ? `<span class="uw-chip grey" title="Students who already connected with an employer for this fair, for example by sending a request">${plural(n, 'early connection')}</span>` : '')(D.connections.filter(c => c.f === f.id).length)}</div></div>
        <a class="btn btn-secondary" href="university-fair-setup.html?fair=${f.id}">Edit setup</a></div>`; }).join('')}</div>` : '<div class="uw-empty">No upcoming fairs.</div>'}</div>`;
    const cards = past.map(f => {
      const t = totals(D.connections.filter(c => c.f === f.id));
      const prev = all.filter(x => new Date(x.starts) < new Date(f.starts)).pop();
      const p = prev ? totals(D.connections.filter(c => c.f === prev.id)) : null;
      const cell = (n, l, pv, unit = '') => `<div><strong>${n == null ? '—' : fmt(n) + unit}</strong><span>${l}</span>${p && n != null && pv != null ? delta(n, pv, unit === '%' ? ' pts' : '') : ''}</div>`;
      const isOpen = open === f.id;
      return `<div class="uw-card ${isOpen ? 'uf-open' : ''}" id="fair-${f.id}"><div class="uw-fair"><div><h3>${esc(f.name)}</h3><p>${esc(day(f.starts))}${f.location ? ' · ' + esc(f.location) : ''}${prev ? ` · vs ${esc(prev.name.replace(/ Career Fair/i, ''))}` : ''}</p></div>
        <button type="button" class="btn ${isOpen ? 'btn-secondary' : 'btn-primary'}" data-open="${f.id}">${isOpen ? 'Close report' : 'View report'}</button></div>
        <div class="uw-fstats">${cell(t.companies.size, 'Employers', p?.companies.size)}${cell(t.students.size, 'Students', p?.students.size)}${cell(t.connections, 'Connections', p?.connections)}${cell(t.followRate, 'Contacted in 7 days', p?.followRate, '%')}${cell(t.interviews, 'Interviews', p?.interviews)}${cell(t.offers, 'Offers', p?.offers)}${cell(t.accepted, 'Hires', p?.accepted)}</div>
        ${isOpen ? fairDetail(f, t) : ''}</div>`;
    }).join('');
    body.innerHTML = up + `<div class="uw-head" style="margin:22px 0 12px"><h2>Past fairs</h2></div>`
      + (cards || `<div class="uw-card"><div class="uw-empty">${UW.year === 'all' ? 'No career fair has taken place yet. Past fairs and their reports appear here.' : `No career fairs took place in ${esc(yearText())}. Try "All time" in the year menu.`}</div></div>`);
    body.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { const id = Number(b.dataset.open); open = open === id ? null : id; const u = new URL(location.href); open ? u.searchParams.set('fair', open) : u.searchParams.delete('fair'); history.replaceState(null, '', u); render(body, D); if (open) $('fair-' + open)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    if (open && !scrolled) { scrolled = true; setTimeout(() => $('fair-' + open)?.scrollIntoView({ block: 'start' }), 50); }
  }
  const css = document.createElement('style');
  css.textContent = `.uf-up{display:grid;gap:10px}.uf-upc{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:14px 16px;border:1px solid #e3e8e0;border-radius:14px;background:#f8fbf7}.uf-upc strong{display:block;font-size:1.05rem}.uf-upc small{color:#5d6f65}
  .uf-open{border-color:#a9c2ad}.uf-detail{margin-top:18px;padding-top:18px;border-top:1px solid #e3e8e0}.uf-h{margin:0 0 10px;font-size:.98rem}`;
  document.head.appendChild(css);
  UW.start({ title: 'Career Fairs', actions: '<button type="button" class="btn btn-secondary" id="uwPrint"><i class="fa-solid fa-print"></i> Print / PDF</button>', render });
})();
