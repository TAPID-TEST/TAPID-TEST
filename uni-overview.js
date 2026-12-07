/* TapID university Overview: a reflection of career services for the selected academic year.
   Order: headline numbers → outcomes funnel + follow-through → last career fair → leaders. */
(function () {
  'use strict';
  const { esc, pct, fmt, plural, day, totals, delta, inYear, yearText } = UW;

  function render(body, d) {
    const conns = d.connections.filter(c => inYear(c.at));
    const t = totals(conns);
    const students = d.students.length, companies = d.companies.length;
    const newStudents = d.students.filter(s => s.joined && Date.now() - new Date(s.joined) < 30 * 864e5).length;
    const fairsSorted = [...d.fairs].sort((a, b) => new Date(a.starts) - new Date(b.starts));
    const pastInYear = fairsSorted.filter(f => new Date(f.starts) <= new Date() && inYear(f.starts));
    const last = pastInYear[pastInYear.length - 1];
    const next = fairsSorted.find(f => new Date(f.starts) > new Date());
    const coName = id => (d.companies.find(c => c.id === id) || {}).name || 'Employer';

    /* 1. headline numbers */
    const kpis = `<div class="uw-kpis">
      <a class="uw-kpi lead" href="university-students.html"><strong>${fmt(t.students.size)}</strong><span>Active students</span><small>Connected with an employer · of ${fmt(students)} on TapID${newStudents ? ` · +${newStudents} joined in 30 days` : ''}</small></a>
      <a class="uw-kpi" href="university-employers.html"><strong>${fmt(t.companies.size)}</strong><span>Active employers</span><small>Saved at least one student · of ${fmt(companies)} on TapID</small></a>
      <a class="uw-kpi" href="university-students.html?sort=connections"><strong>${fmt(t.connections)}</strong><span>Connections</span><small>${t.students.size ? (t.connections / t.students.size).toFixed(1) : 0} per active student</small></a>
      <a class="uw-kpi" href="university-students.html?sort=interviews"><strong>${fmt(t.interviews)}</strong><span>Interviews</span><small>${pct(t.interviews, t.connections)}% of connections</small></a>
      <a class="uw-kpi" href="university-students.html?sort=hired"><strong>${fmt(t.accepted)}</strong><span>Jobs &amp; internships accepted</span><small>Confirmed by the student in TapID</small></a>
    </div>`;

    /* 2. funnel + follow-through */
    const steps = [['Connections', t.connections, 'Students saved by employers'], ['Contacted', t.contacted, 'Employer reached out'], ['Interviewed', t.interviews, ''], ['Offers', t.offers, ''], ['Accepted', t.accepted, 'Confirmed by student']];
    const funnel = `<div class="uw-card"><div class="uw-head"><div><h2>Recruiting outcomes</h2><p>What happened after employers connected with your students in ${esc(yearText())}.</p></div></div>
      ${t.connections ? `<div class="uw-funnel">${steps.map(([l, n, s], i) => `${i ? `<div class="uw-conv">${pct(n, steps[i - 1][1])}% moved on</div>` : ''}<div class="uw-step"><b>${l}${s ? `<small>${s}</small>` : ''}</b><div class="uw-track"><div class="uw-fill" style="width:${Math.max(pct(n, t.connections), n ? 2 : 0)}%"></div></div><em>${fmt(n)}</em></div>`).join('')}</div>`
        : '<div class="uw-empty">No employer connections in this year yet.</div>'}</div>`;
    const follow = `<div class="uw-card"><div class="uw-head"><div><h2>Employer follow-through</h2><p>How quickly employers reach students they save.</p></div></div>
      <div class="uw-stat"><strong>${t.followRate == null ? '—' : t.followRate + '%'}</strong><span>Contacted within 7 days</span><small>${t.eligible ? `${t.onTime} of ${t.eligible} connections at least a week old` : 'Not enough connections a week old yet'}</small></div>
      <div class="uw-stat"><strong>${t.medianDays == null ? '—' : t.medianDays + (t.medianDays === 1 ? ' day' : ' days')}</strong><span>Typical time to first contact</span><small>Median across contacted students</small></div>
      <div class="uw-stat"><strong>${t.offers ? pct(t.accepted, t.offers) + '%' : '—'}</strong><span>Offers accepted</span><small>${t.offers ? `${t.accepted} of ${plural(t.offers, 'offer')}` : 'No offers yet'}</small></div></div>`;

    /* 3. last career fair */
    let fairCard;
    if (last) {
      const fc = d.connections.filter(c => c.f === last.id), ft = totals(fc);
      const prevFair = fairsSorted.filter(f => new Date(f.starts) < new Date(last.starts)).pop();
      const pt = prevFair ? totals(d.connections.filter(c => c.f === prevFair.id)) : null;
      const cell = (n, l, p, unit = '') => `<div><strong>${n == null ? '—' : fmt(n) + unit}</strong><span>${l}</span>${pt && n != null && p != null ? delta(n, p, unit === '%' ? ' pts' : '') : ''}</div>`;
      fairCard = `<div class="uw-card"><div class="uw-fair"><div><p class="eyebrow">Last career fair</p><h3>${esc(last.name)}</h3><p>${esc(day(last.starts))}${last.location ? ' · ' + esc(last.location) : ''}${prevFair ? ` · compared with ${esc(prevFair.name)}` : ''}</p></div>
        <div class="uw-btns"><a class="btn btn-secondary" href="university-students.html?fair=${last.id}">See students</a><a class="btn btn-primary" href="university-fairs.html?fair=${last.id}">Full fair report</a></div></div>
        <div class="uw-fstats">${cell(ft.companies.size, 'Employers', pt?.companies.size)}${cell(ft.students.size, 'Students', pt?.students.size)}${cell(ft.connections, 'Connections', pt?.connections)}${cell(ft.followRate, 'Followed up in 7 days', pt?.followRate, '%')}${cell(ft.interviews, 'Interviews', pt?.interviews)}${cell(ft.offers, 'Offers', pt?.offers)}${cell(ft.accepted, 'Hired', pt?.accepted)}</div>
        ${next ? `<p class="uw-note">Next: <strong>${esc(next.name)}</strong> · ${esc(day(next.starts))}</p>` : ''}</div>`;
    } else {
      fairCard = `<div class="uw-card"><div class="uw-head"><div><h2>Career fairs</h2><p>No career fair has happened in ${esc(yearText())} yet.</p></div><a class="uw-link" href="university-fairs.html">Career Fairs →</a></div>${next ? `<div class="uw-empty">Next: <strong>${esc(next.name)}</strong> · ${esc(day(next.starts))}</div>` : ''}</div>`;
    }

    /* 4. leaders */
    const byCo = new Map();
    conns.forEach(c => { const x = byCo.get(c.c) || { id: c.c, n: 0, iv: 0, hired: 0 }; x.n++; if (c.iv) x.iv++; if (c.accepted) x.hired++; byCo.set(c.c, x); });
    const topCo = [...byCo.values()].sort((a, b) => b.hired - a.hired || b.iv - a.iv || b.n - a.n).slice(0, 5);
    const sMajor = new Map(d.students.map(s => [s.id, s.major]));
    const byMajor = new Map();
    conns.forEach(c => { const m = sMajor.get(c.s) || 'Undeclared'; const x = byMajor.get(m) || { m, n: 0, iv: 0, st: new Set() }; x.n++; x.st.add(c.s); if (c.iv) x.iv++; byMajor.set(m, x); });
    const topMajor = [...byMajor.values()].filter(x => x.st.size >= 2).sort((a, b) => (b.iv / b.n) - (a.iv / a.n) || b.n - a.n).slice(0, 5);
    const leaders = `<div class="uw-two">
      <div class="uw-card"><div class="uw-head"><div><h2>Top employers</h2><p>Ranked by hires, then interviews.</p></div><a class="uw-link" href="university-employers.html">All employers →</a></div>
        ${topCo.length ? `<ol class="uw-lead">${topCo.map((x, i) => `<li><span class="uw-rank">${i + 1}</span><span><strong>${esc(coName(x.id))}</strong><small>${plural(x.n, 'student')} connected · ${plural(x.iv, 'interview')}</small></span><em>${x.hired}<small>${x.hired === 1 ? 'hire' : 'hires'}</small></em></li>`).join('')}</ol>` : '<div class="uw-empty">No employer activity yet.</div>'}</div>
      <div class="uw-card"><div class="uw-head"><div><h2>Top majors</h2><p>Ranked by interview rate (interviews per connection).</p></div><a class="uw-link" href="university-students.html">All students →</a></div>
        ${topMajor.length ? `<ol class="uw-lead">${topMajor.map((x, i) => `<li><span class="uw-rank">${i + 1}</span><span><strong>${esc(x.m)}</strong><small>${plural(x.st.size, 'student')} · ${plural(x.n, 'connection')}</small></span><em>${pct(x.iv, x.n)}%<small>${x.iv} of ${x.n}</small></em></li>`).join('')}</ol>` : '<div class="uw-empty">Not enough activity yet.</div>'}</div>
    </div>`;

    body.innerHTML = kpis + `<div class="uw-two uw-row-gap">${funnel}${follow}</div>` + fairCard + leaders
      + `<p class="uw-note">Updated ${esc(new Date(d.generated_at).toLocaleString())}. Interviews, offers and hires are recorded by employers; "accepted" is confirmed by the student.</p>`;
  }

  UW.start({ title: 'Overview', actions: '<button type="button" class="btn btn-secondary" id="uwPrint"><i class="fa-solid fa-print"></i> Print / PDF</button>', render });
})();
