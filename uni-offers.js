/* TapID university Offers & pay: what employers offered and what students accepted, by college, major,
   class year and offer type. Totals only, from university_offer_report. Pay comes from accepted offers and
   is hidden until a group has enough of them, so no single student's pay can be read off the page. */
(function () {
  'use strict';
  const { $, esc, pct, fmt } = UW;
  const YEAR_ORDER = ['Freshman', 'Sophomore', 'Junior', 'Senior', 'Graduate Student'];
  let showMajors = false, token = 0;

  const css = document.createElement('style');
  css.textContent = `
  .uo-intro{margin:-6px 0 16px;color:var(--mut);font-size:.95rem;max-width:780px}
  .uo-card{background:#fff;border:1px solid var(--line);border-radius:18px;overflow:hidden;margin:0 0 16px;min-width:0}
  .uo-head{display:flex;align-items:center;gap:12px;padding:14px 16px;border-bottom:1px solid #eef1ee}
  .uo-head>i{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;background:#e8f1e6;color:var(--g);font-size:1rem;flex:none}
  .uo-head strong{display:block;font-size:1.05rem}.uo-head small{color:var(--mut);font-size:.8rem}
  .uo-scroll{overflow-x:auto}
  .uo-t{width:100%;border-collapse:collapse;font-size:.9rem}
  .uo-t th{text-align:right;padding:10px 16px;font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--mut);border-bottom:1px solid #eef1ee;white-space:nowrap;font-weight:800}
  .uo-t td{text-align:right;padding:11px 16px;border-bottom:1px solid #f0f3ef;white-space:nowrap}
  .uo-t th:first-child,.uo-t td:first-child{text-align:left;white-space:normal}.uo-t td:first-child{font-weight:700}
  .uo-t tr:last-child td{border-bottom:0}
  .uo-pay{font-weight:800;color:var(--g)}.uo-wait{color:var(--mut);font-size:.8rem}.uo-sub{color:var(--mut);font-size:.8rem;font-weight:600}
  .uo-rate{display:inline-grid;grid-template-columns:70px 44px;gap:8px;align-items:center}.uo-rate i{display:block;height:8px;border-radius:4px;background:#eef2ee;overflow:hidden}.uo-rate i b{display:block;height:100%;background:#1d6a4a;border-radius:4px}
  .uo-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.uo-two>.uo-card{margin:0 0 16px}
  .uo-more{display:block;width:100%;border:0;border-top:1px solid #eef1ee;background:#fafcf9;padding:11px;font-weight:800;color:var(--g);cursor:pointer;font-size:.86rem}
  .uo-empty{background:#fff;border:1px dashed var(--line);border-radius:18px;padding:34px 20px;text-align:center;color:var(--mut)}.uo-empty strong{display:block;color:var(--ink);font-size:1.05rem;margin-bottom:4px}
  .uo-foot{color:var(--mut);font-size:.8rem;margin:4px 2px 0;max-width:820px;line-height:1.5}
  @media(max-width:820px){.uo-two{grid-template-columns:minmax(0,1fr)}.uo-rate{grid-template-columns:44px}.uo-rate i{display:none}}
  @media print{.uo-more{display:none}.uo-card{break-inside:avoid}}`;
  document.head.appendChild(css);

  const money = v => '$' + Number(v).toLocaleString(undefined, { maximumFractionDigits: 0 });
  const hourly = v => '$' + Number(v).toFixed(2);
  const wait = (n, min) => `<span class="uo-wait" title="Shown once ${min} accepted offers include this kind of pay">${n ? `${n} of ${min} needed` : '—'}</span>`;
  const payH = (r, min) => r.hourly_avg != null ? `<span class="uo-pay">${hourly(r.hourly_avg)}</span> <span class="uo-sub">${fmt(r.hourly_n)}</span>` : wait(r.hourly_n, min);
  const payY = (r, min) => r.salary_avg != null ? `<span class="uo-pay">${money(r.salary_avg)}</span> <span class="uo-sub">${fmt(r.salary_n)}</span>` : wait(r.salary_n, min);
  const rate = r => { const answered = r.accepted + r.declined; return answered ? `<span class="uo-rate"><i><b style="width:${pct(r.accepted, answered)}%"></b></i><span>${pct(r.accepted, answered)}%</span></span>` : '<span class="uo-wait">—</span>'; };
  const card = (icon, title, sub, body) => `<section class="uo-card"><div class="uo-head"><i class="fa-solid ${icon}"></i><span><strong>${esc(title)}</strong><small>${esc(sub)}</small></span></div>${body}</section>`;
  const table = (heads, rows) => `<div class="uo-scroll"><table class="uo-t"><thead><tr>${heads.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const payTable = (first, rows, min) => table([first, 'Offers', 'Accepted', 'Declined', 'Waiting', 'Acceptance rate', 'Avg hourly pay', 'Avg salary'],
    rows.map(r => [esc(r.label), fmt(r.sent), fmt(r.accepted), fmt(r.declined), fmt(r.pending), rate(r), payH(r, min), payY(r, min)]));
  const countTable = (first, rows) => table([first, 'Offers', 'Accepted'], rows.map(r => [esc(r.label), fmt(r.sent), fmt(r.accepted)]));

  function draw(body, d) {
    const t = d.totals || {}, min = d.min_offers || 3;
    if (!t.sent) {
      body.innerHTML = `<p class="uo-intro">What employers offered your students through TapID, and what students accepted.</p><div class="uo-empty"><strong>No offers in this period yet</strong>Offers appear here as soon as an employer sends one through TapID, and update when the student answers.</div>`;
      return;
    }
    const answered = t.accepted + t.declined;
    const majors = d.majors || [], shown = showMajors ? majors : majors.slice(0, 8);
    const years = [...(d.years || [])].sort((a, b) => (YEAR_ORDER.indexOf(a.label) + 1 || 99) - (YEAR_ORDER.indexOf(b.label) + 1 || 99));
    const days = v => { if (v == null) return '—'; const n = Number(v); if (n < 1) return 'Under 1 day'; const r = n < 10 ? Math.round(n * 10) / 10 : Math.round(n); return `${r} ${r === 1 ? 'day' : 'days'}`; };
    body.innerHTML = `<p class="uo-intro">What employers offered your students through TapID, and what students accepted. Numbers update when an employer sends an offer and again when the student answers.</p>
      <div class="uw-kpis">
        <div class="uw-kpi lead"><strong>${fmt(t.accepted)}</strong><span>Offers accepted</span><small>${answered ? `${pct(t.accepted, answered)}% of the ${fmt(answered)} answered` : 'None answered yet'}</small></div>
        <div class="uw-kpi"><strong>${fmt(t.sent)}</strong><span>Offers sent</span><small>${fmt(t.declined)} declined · ${fmt(t.pending)} waiting on the student</small></div>
        <div class="uw-kpi"><strong>${t.hourly_avg != null ? hourly(t.hourly_avg) : '—'}</strong><span>Average hourly pay</span><small>${t.hourly_avg != null ? `${fmt(t.hourly_n)} accepted hourly offers` : `Shown at ${min} accepted hourly offers (${t.hourly_n || 0} so far)`}</small></div>
        <div class="uw-kpi"><strong>${t.salary_avg != null ? money(t.salary_avg) : '—'}</strong><span>Average salary</span><small>${t.salary_avg != null ? `${fmt(t.salary_n)} accepted salaried offers` : `Shown at ${min} accepted salaried offers (${t.salary_n || 0} so far)`}</small></div>
        <div class="uw-kpi"><strong>${days(d.days_to_offer)}</strong><span>Connection to offer</span><small>Typical time from first connecting${d.days_to_accept != null ? ` · students answer in about ${days(d.days_to_accept).toLowerCase()}` : ''}</small></div>
      </div>
      ${card('fa-building-columns', 'By college', 'Pay is the average of accepted offers; the small number is how many it covers', payTable('College', d.colleges || [], min))}
      ${card('fa-graduation-cap', 'By major', `${fmt(majors.length)} majors with at least one offer`, payTable('Major', shown, min) + (majors.length > 8 ? `<button type="button" class="uo-more" id="uoMore">${showMajors ? 'Show fewer majors' : `Show all ${fmt(majors.length)} majors`}</button>` : ''))}
      <div class="uo-two">
        ${card('fa-layer-group', 'By class year', 'Class year on the student profile', table(['Class year', 'Offers', 'Accepted', 'Avg hourly pay', 'Avg salary'], years.map(r => [esc(r.label), fmt(r.sent), fmt(r.accepted), payH(r, min), payY(r, min)])))}
        ${card('fa-briefcase', 'Internship or full time', 'The offer type the employer chose', table(['Type', 'Offers', 'Accepted', 'Avg hourly pay', 'Avg salary'], (d.types || []).map(r => [esc(r.label), fmt(r.sent), fmt(r.accepted), payH(r, min), payY(r, min)])))}
      </div>
      <div class="uo-two">
        ${card('fa-handshake', 'Employers making offers', 'Top 8, most accepted first', countTable('Employer', (d.employers || []).slice(0, 8)))}
        ${card('fa-location-dot', 'Where students are going', 'Location on accepted offers', table(['Location', 'Accepted'], (d.locations || []).map(r => [esc(r.label), fmt(r.accepted)])))}
      </div>
      <div class="uo-two">
        ${card('fa-calendar-check', 'Where the offer started', 'The career fair or event of the first connection', countTable('Event', d.fairs || []))}
        ${card('fa-file-signature', 'Offer letters', 'Counts only. Letters stay between the employer and the student', table(['', 'Offers'], [['Sent with an offer letter attached', fmt(d.letters)], ['Signed letter returned by the student', fmt(d.signed)]]))}
      </div>
      <p class="uo-foot">Everything here is a total. You never see an individual offer, an offer letter or a message. An average appears once ${min} accepted offers in that group include that kind of pay. Pay comes from what the employer entered when sending the offer.</p>`;
    const more = $('uoMore'); if (more) more.onclick = () => { showMajors = !showMajors; draw(body, d); };
  }

  async function render(body) {
    const mine = ++token;
    body.innerHTML = '<div class="uw-loading">Loading…</div>';
    const [a, b] = UW.year === 'all' ? [null, null] : UW.range();
    try {
      const { data, error } = await tapid.client.rpc('university_offer_report', { p_from: a ? a.toISOString() : null, p_to: b ? b.toISOString() : null });
      if (mine !== token) return;
      if (error) throw error;
      draw(body, data || {});
    } catch (e) {
      if (mine !== token) return;
      body.innerHTML = `<div class="uw-card"><h2>Couldn't load offers</h2><p class="uw-note">${esc(e.message || String(e))}</p></div>`;
    }
  }

  UW.start({ title: 'Offers & pay', actions: '<button type="button" class="btn btn-secondary" id="uwPrint"><i class="fa-solid fa-print"></i> Print / PDF</button>', render });
})();
