/* TapID university Career Fairs: upcoming fairs and setup first, then each past fair (newest first)
   with results and change vs the previous fair; open a fair for its funnel, employers and majors. */
(function () {
  'use strict';
  const { $, esc, pct, fmt, plural, day, inYear, yearText, totals, delta } = UW;
  const q = new URLSearchParams(location.search);
  let open = q.get('fair') ? Number(q.get('fair')) : null, D = null, scrolled = false, facts = null, aiRun = 0;

  /* AI summary of the open fair. The numbers sent are the ones on this page; the server refuses any summary that uses a number not in them. */
  const sumOf = t => ({ employers: t.companies.size, students: t.students.size, connections: t.connections, contacted: t.contacted, contacted_within_7_days_pct: t.followRate, median_days_to_first_contact: t.medianDays, interviews: t.interviews, offers: t.offers, hires: t.accepted, offers_declined: t.declined });
  function summaryHtml(x) {
    const s = x.summary, list = (title, items) => items && items.length ? `<h4>${title}</h4><ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : '';
    return `<p class="uf-ai-lead">${esc(s.headline)}</p><p>${esc(s.overview)}</p>${list('What went well', s.went_well)}${list('What needs attention', s.needs_attention)}${list('For next time', s.next_time)}${s.caution ? `<p class="uf-ai-note">${esc(s.caution)}</p>` : ''}<p class="uf-ai-note">Written by AI on ${esc(new Date(x.generated_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }))} from this fair's numbers. Every figure in it was checked against the numbers below.</p>`;
  }
  async function loadSummary(id) {
    const box = $('ufAiBody'), btn = $('ufAiBtn'); if (!box || !btn) return;
    const mine = ++aiRun, idle = 'No summary yet. "Write summary" turns the numbers below into a short plain-English read-out you can print or save.';
    btn.onclick = async () => {
      btn.disabled = true; const label = btn.textContent; btn.textContent = 'Writing…';
      try {
        const r = await tapid.client.functions.invoke('university-fair-report', { body: { fair_id: id, facts } });
        if (r.error) { let m = 'The summary could not be written. Please try again.'; try { const j = await r.error.context?.json(); if (j?.error) m = j.error; } catch (e) {} throw new Error(m); }
        if (mine === aiRun && r.data?.summary) { box.innerHTML = summaryHtml(r.data); btn.textContent = 'Rewrite summary'; }
      } catch (e) { if (mine === aiRun) { box.innerHTML = `<p class="uf-ai-note" style="color:#a13a2a">${esc(e.message)}</p>`; btn.textContent = label; } }
      finally { btn.disabled = false; }
    };
    const r = await tapid.client.rpc('university_fair_summary_get', { p_fair: id }); if (mine !== aiRun) return;
    if (r.data?.summary) { box.innerHTML = summaryHtml(r.data); btn.textContent = 'Rewrite summary'; } else box.innerHTML = `<p class="uf-ai-note">${idle}</p>`;
  }

  function fairDetail(f, t, prev, p) {
    const conns = D.connections.filter(c => c.f === f.id), sById = new Map(D.students.map(s => [s.id, s]));
    const coName = id => (D.companies.find(c => c.id === id) || {}).name || 'Employer';
    const byCo = new Map(); conns.forEach(c => { const x = byCo.get(c.c) || []; x.push(c); byCo.set(c.c, x); });
    const cos = [...byCo].map(([id, cs]) => ({ id, t: totals(cs) })).sort((a, b) => b.t.students.size - a.t.students.size || b.t.interviews - a.t.interviews);
    const byMajor = new Map(); conns.forEach(c => { const m = (sById.get(c.s) || {}).major || 'Undeclared'; const x = byMajor.get(m) || { m, st: new Set(), n: 0, iv: 0 }; x.st.add(c.s); x.n++; if (c.iv) x.iv++; byMajor.set(m, x); });
    const majors = [...byMajor.values()].sort((a, b) => b.st.size - a.st.size), maxM = Math.max(1, ...majors.map(x => x.st.size));
    const byCollege = new Map(); conns.forEach(c => { const m = (sById.get(c.s) || {}).college || 'College not set'; const x = byCollege.get(m) || { m, st: new Set(), n: 0, iv: 0, co: new Set() }; x.st.add(c.s); x.co.add(c.c); x.n++; if (c.iv) x.iv++; byCollege.set(m, x); });
    const colleges = [...byCollege.values()].sort((a, b) => b.st.size - a.st.size), maxC = Math.max(1, ...colleges.map(x => x.st.size));
    const steps = [['Connections', t.connections], ['Contacted', t.contacted], ['Interviewed', t.interviews], ['Offers', t.offers], ['Hired', t.accepted]];
    const cur = sumOf(t), was = p ? sumOf(p) : null;
    facts = { fair: { name: f.name, date: day(f.starts), location: f.location || null, employers_registered: f.employers || null }, totals: cur,
      funnel_pct_moved_on: { connections_to_contacted: pct(t.contacted, t.connections), contacted_to_interviewed: pct(t.interviews, t.contacted), interviewed_to_offers: pct(t.offers, t.interviews), offers_to_hires: pct(t.accepted, t.offers) },
      previous_fair: was ? { name: prev.name, ...was } : null,
      change_from_previous: was ? Object.fromEntries(Object.keys(cur).filter(k => cur[k] != null && was[k] != null).map(k => [k, Math.round((cur[k] - was[k]) * 10) / 10])) : null,
      employers_with_no_contact_yet: cos.filter(x => !x.t.contacted).length,
      top_employers: cos.slice(0, 8).map(x => ({ name: coName(x.id), students: x.t.students.size, contacted_within_7_days_pct: x.t.followRate, interviews: x.t.interviews, offers: x.t.offers, hires: x.t.accepted })),
      majors: majors.slice(0, 8).map(x => ({ major: x.m, students: x.st.size, interview_pct: pct(x.iv, x.n) })),
      colleges: colleges.slice(0, 8).map(x => ({ college: x.m, students: x.st.size, employers: x.co.size, interview_pct: pct(x.iv, x.n) })) };
    return `<div class="uf-detail">
      <div class="uf-ai"><div class="uf-ai-head"><h3 class="uf-h"><i class="fa-solid fa-wand-magic-sparkles"></i> Summary in plain words</h3><button type="button" class="btn btn-secondary" id="ufAiBtn">Write summary</button></div><div id="ufAiBody"><p class="uf-ai-note">Loading…</p></div></div>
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
        ${isOpen ? fairDetail(f, t, prev, p) : ''}</div>`;
    }).join('');
    body.innerHTML = up + `<div class="uw-head" style="margin:22px 0 12px"><h2>Past fairs</h2></div>`
      + (cards || `<div class="uw-card"><div class="uw-empty">${UW.year === 'all' ? 'No career fair has taken place yet. Past fairs and their reports appear here.' : `No career fairs took place in ${esc(yearText())}. Try "All time" in the year menu.`}</div></div>`);
    body.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { const id = Number(b.dataset.open); open = open === id ? null : id; const u = new URL(location.href); open ? u.searchParams.set('fair', open) : u.searchParams.delete('fair'); history.replaceState(null, '', u); render(body, D); if (open) $('fair-' + open)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    if (open && $('ufAiBody')) loadSummary(open);
    if (open && !scrolled) { scrolled = true; setTimeout(() => $('fair-' + open)?.scrollIntoView({ block: 'start' }), 50); }
  }
  const css = document.createElement('style');
  css.textContent = `.uf-up{display:grid;gap:10px}.uf-upc{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:14px 16px;border:1px solid #e3e8e0;border-radius:14px;background:#f8fbf7}.uf-upc strong{display:block;font-size:1.05rem}.uf-upc small{color:#5d6f65}
  .uf-open{border-color:#a9c2ad}.uf-detail{margin-top:18px;padding-top:18px;border-top:1px solid #e3e8e0}.uf-h{margin:0 0 10px;font-size:.98rem}
  .uf-ai{margin-bottom:20px;padding:16px 18px;border:1px solid #cfe0d2;border-radius:14px;background:#f6faf6}.uf-ai-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:6px}.uf-ai-head .uf-h{margin:0}
  .uf-ai p{margin:0 0 10px;line-height:1.55}.uf-ai-lead{font-size:1.08rem;font-weight:700}.uf-ai h4{margin:12px 0 4px;font-size:.92rem}.uf-ai ul{margin:0 0 8px;padding-left:20px;line-height:1.55}.uf-ai-note{color:#5d6f65;font-size:.86rem}
  @media print{.uf-ai button{display:none}.uf-ai{break-inside:avoid}}`;
  document.head.appendChild(css);
  UW.start({ title: 'Career Fairs', actions: '<button type="button" class="btn btn-secondary" id="uwPrint"><i class="fa-solid fa-print"></i> Print / PDF</button>', render });
})();
