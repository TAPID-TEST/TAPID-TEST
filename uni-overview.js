/* TapID university Overview: a reflection of career services for the selected academic year.
   Order: headline numbers → outcomes funnel + follow-through → last career fair → leaders. */
(function () {
  'use strict';
  const { esc, pct, fmt, plural, day, totals, delta, inYear, yearText } = UW;

  async function loadPay() {
    try {
      const all = UW.year === 'all', [a, b] = all ? [null, null] : UW.range();
      const { data, error } = await tapid.client.rpc('university_offer_pay', { p_from: a ? a.toISOString() : null, p_to: b ? b.toISOString() : null });
      if (error || !data) return;
      const y = document.querySelector('#uwPayYear strong'), h = document.querySelector('#uwPayHour strong');
      const need = data.min_offers || 3, lab = (el, n, what) => { const s = el?.parentNode.querySelector('span'); if (s) s.textContent = `${what} · shown once ${need} offers include pay (${n || 0} so far)`; };
      if (y && data.salary_avg != null) y.textContent = '$' + Number(data.salary_avg).toLocaleString(); else lab(y, data.salary_offers, 'Average salary offered');
      if (h && data.hourly_avg != null) h.textContent = '$' + Number(data.hourly_avg).toFixed(2); else lab(h, data.hourly_offers, 'Average hourly pay offered');
      const w = document.querySelector('#uwIvWait strong'); if (w) w.textContent = String(data.interviews_waiting ?? 0);
    } catch (_) { }
  }

  function render(body, d) {
    const conns = d.connections.filter(c => inYear(c.at));
    const t = totals(conns);
    const students = d.students.filter(s => !s.roster).length, companies = d.companies.length;
    const newStudents = d.students.filter(s => s.joined && Date.now() - new Date(s.joined) < 30 * 864e5).length;
    const fairsSorted = [...d.fairs].sort((a, b) => new Date(a.starts) - new Date(b.starts));
    const pastInYear = fairsSorted.filter(f => new Date(f.starts) <= new Date() && inYear(f.starts));
    const last = pastInYear[pastInYear.length - 1];
    const next = fairsSorted.find(f => new Date(f.starts) > new Date());
    const coName = id => (d.companies.find(c => c.id === id) || {}).name || 'Employer';

    /* 1. headline numbers */
    const kpis = `<div class="uw-kpis">
      <a class="uw-kpi lead" href="university-students.html?status=connected" title="Students saved by at least one employer · ${fmt(students)} on TapID"><strong>${fmt(t.students.size)}</strong><span>Students connected</span></a>
      <a class="uw-kpi" href="university-employers.html" title="Employers that saved at least one student · ${fmt(companies)} on TapID"><strong>${fmt(t.companies.size)}</strong><span>Employers recruiting</span></a>
      <a class="uw-kpi" href="university-students.html?sort=connections" title="${t.students.size ? (t.connections / t.students.size).toFixed(1) : 0} per connected student"><strong>${fmt(t.connections)}</strong><span>Connections</span></a>
      <a class="uw-kpi" href="university-students.html?sort=interviews" title="${pct(t.interviews, t.connections)}% of connections"><strong>${fmt(t.interviews)}</strong><span>Interviews</span></a>
      <a class="uw-kpi" href="university-students.html?sort=hired" title="Offers accepted, confirmed by the student or the employer"><strong>${fmt(t.accepted)}</strong><span>Hires</span></a>
    </div>`;

    /* 2. funnel + follow-through */
    const steps = [['Connections', t.connections], ['Contacted', t.contacted], ['Interviewed', t.interviews], ['Offers', t.offers], ['Hired', t.accepted]];
    const funnel = `<div class="uw-card"><div class="uw-head"><h2>Recruiting outcomes</h2></div>
      ${t.connections ? `<div class="uw-funnel">${steps.map(([l, n], i) => `${i ? `<div class="uw-conv">${pct(n, steps[i - 1][1])}% moved on</div>` : ''}<div class="uw-step"><b>${l}</b><div class="uw-track"><div class="uw-fill" style="width:${Math.max(pct(n, t.connections), n ? 2 : 0)}%"></div></div><em>${fmt(n)}</em></div>`).join('')}</div>`
        : `<div class="uw-empty">${UW.year === 'all' ? 'No employer connections yet. They appear here as soon as students and employers connect.' : 'No employer connections in this year yet.'}</div>`}</div>`;
    const follow = `<div class="uw-card"><div class="uw-head"><h2>Employer follow-through</h2></div><div class="uw-stats2">
      <div class="uw-stat" title="${t.eligible ? `${t.onTime} of ${t.eligible} connections at least a week old` : ''}"><strong>${t.followRate == null ? '—' : t.followRate + '%'}</strong><span>Contacted within 7 days</span></div>
      <div class="uw-stat"><strong>${t.medianDays == null ? '—' : t.medianDays + (t.medianDays === 1 ? ' day' : ' days')}</strong><span>Typical time to contact</span></div>
      <div class="uw-stat" title="${t.offers ? `${t.accepted} accepted, ${t.declined} declined, ${Math.max(t.offers - t.accepted - t.declined, 0)} not answered yet` : ''}"><strong>${t.accepted + t.declined ? pct(t.accepted, t.accepted + t.declined) + '%' : '—'}</strong><span>Offers accepted${t.offers ? ` · ${t.accepted} of ${t.accepted + t.declined} answered, ${Math.max(t.offers - t.accepted - t.declined, 0)} waiting` : ''}</span></div>
      <div class="uw-stat" id="uwIvWait" title="Employers sent interview times and the student has not picked one yet"><strong>—</strong><span>Interviews waiting on students</span></div>
      <div class="uw-stat" id="uwPayYear" title="Average of salaried offers sent in this period. Shown once there are at least 3."><strong>—</strong><span>Average salary offered</span></div>
      <div class="uw-stat" id="uwPayHour" title="Average of hourly offers sent in this period. Shown once there are at least 3."><strong>—</strong><span>Average hourly pay offered</span></div></div></div>`;
    setTimeout(loadPay, 0);

    /* 3. last career fair */
    let fairCard;
    if (last) {
      const fc = d.connections.filter(c => c.f === last.id), ft = totals(fc);
      const prevFair = fairsSorted.filter(f => new Date(f.starts) < new Date(last.starts)).pop();
      const pt = prevFair ? totals(d.connections.filter(c => c.f === prevFair.id)) : null;
      const cell = (n, l, p, unit = '') => `<div><strong>${n == null ? '—' : fmt(n) + unit}</strong><span>${l}</span>${pt && n != null && p != null ? delta(n, p, unit === '%' ? ' pts' : '') : ''}</div>`;
      fairCard = `<div class="uw-card"><div class="uw-fair"><div><p class="eyebrow">Last career fair</p><h3>${esc(last.name)}</h3><p>${esc(day(last.starts))}${last.location ? ' · ' + esc(last.location) : ''}${prevFair ? ` · vs ${esc(prevFair.name.replace(/ Career Fair/i, ''))}` : ''}</p></div>
        <div class="uw-btns"><a class="btn btn-secondary" href="university-students.html?fair=${last.id}">See students</a><a class="btn btn-primary" href="university-fairs.html?fair=${last.id}">Full report</a></div></div>
        <div class="uw-fstats">${cell(ft.companies.size, 'Employers', pt?.companies.size)}${cell(ft.students.size, 'Students', pt?.students.size)}${cell(ft.connections, 'Connections', pt?.connections)}${cell(ft.followRate, 'Contacted in 7 days', pt?.followRate, '%')}${cell(ft.interviews, 'Interviews', pt?.interviews)}${cell(ft.offers, 'Offers', pt?.offers)}${cell(ft.accepted, 'Hires', pt?.accepted)}</div>
        ${next ? `<p class="uw-note">Next: <strong>${esc(next.name)}</strong> · ${esc(day(next.starts))}</p>` : ''}</div>`;
    } else {
      fairCard = `<div class="uw-card"><div class="uw-head"><div><h2>Career fairs</h2><p>${UW.year === 'all' ? 'No career fair has happened yet.' : `No career fair has happened in ${esc(yearText())} yet.`}</p></div><a class="uw-link" href="university-fairs.html">Career Fairs →</a></div>${next ? `<div class="uw-empty">Next: <strong>${esc(next.name)}</strong> · ${esc(day(next.starts))}</div>` : ''}</div>`;
    }

    /* 4. leaders */
    const byCo = new Map();
    conns.forEach(c => { const x = byCo.get(c.c) || { id: c.c, n: 0, iv: 0, hired: 0, st: new Set() }; x.st.add(c.s); x.n = x.st.size; if (c.iv) x.iv++; if (c.accepted) x.hired++; byCo.set(c.c, x); });
    const topCo = [...byCo.values()].sort((a, b) => b.hired - a.hired || b.iv - a.iv || b.n - a.n).slice(0, 5);
    const sMajor = new Map(d.students.map(s => [s.id, s.major]));
    const byMajor = new Map();
    conns.forEach(c => { const m = sMajor.get(c.s) || 'Undeclared'; const x = byMajor.get(m) || { m, n: 0, st: new Set(), ivs: new Set() }; x.n++; x.st.add(c.s); if (c.iv) x.ivs.add(c.s); byMajor.set(m, x); });
    /* share of connected students who got an interview; small majors are left out so two students cannot top the list */
    const majorsAll = [...byMajor.values()], bigMajors = majorsAll.filter(x => x.st.size >= 10);
    const topMajor = (bigMajors.length >= 3 ? bigMajors : majorsAll.filter(x => x.st.size >= 2)).sort((a, b) => (b.ivs.size / b.st.size) - (a.ivs.size / a.st.size) || b.st.size - a.st.size).slice(0, 5);
    const leaders = `<div class="uw-two">
      <div class="uw-card"><div class="uw-head"><h2>Top employers</h2><a class="uw-link" href="university-employers.html">All employers →</a></div>
        ${topCo.length ? `<ol class="uw-lead">${topCo.map((x, i) => `<li><span class="uw-rank">${i + 1}</span><span><strong>${esc(coName(x.id))}</strong><small>${plural(x.n, 'student')} · ${plural(x.iv, 'interview')}</small></span><em>${x.hired}<small>${x.hired === 1 ? 'hire' : 'hires'}</small></em></li>`).join('')}</ol>` : '<div class="uw-empty">No employer activity yet.</div>'}</div>
      <div class="uw-card"><div class="uw-head"><h2>Top majors by interview rate</h2><a class="uw-link" href="university-students.html">All students →</a></div>
        ${topMajor.length ? `<ol class="uw-lead">${topMajor.map((x, i) => `<li><span class="uw-rank">${i + 1}</span><span><strong>${esc(x.m)}</strong><small>${plural(x.st.size, 'connected student')} · ${plural(x.n, 'connection')}</small></span><em>${pct(x.ivs.size, x.st.size)}%<small>${x.ivs.size} of ${x.st.size}</small></em></li>`).join('')}</ol>` : '<div class="uw-empty">Not enough activity yet.</div>'}</div>
    </div>`;

    body.innerHTML = kpis + `<div class="uw-two uw-row-gap">${funnel}${follow}</div>` + fairCard + leaders;
  }

  UW.start({ title: 'Overview', actions: '<button type="button" class="btn btn-secondary" id="uwPrint"><i class="fa-solid fa-print"></i> Print / PDF</button>', render });
})();
