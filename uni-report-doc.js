/* TapID formal report document. Same numbers as the Reports tab (university_report), laid out as a
   letter-size document: cover, summary with key figures, numbered tables and charts, notes and definitions,
   running header and page numbers. Pages are built here and split by measuring, so the browser prints
   exactly these pages (Save as PDF). Totals only; the same privacy minimums apply. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Number(n || 0).toLocaleString('en-US');
  const money = v => '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 0 });
  const hourly = v => '$' + Number(v).toFixed(2);
  const pctOf = (a, b) => b ? Math.round(100 * a / b) : null;
  const ayLabel = y => `${y}–${String((y + 1) % 100).padStart(2, '0')}`;
  const longDate = d => new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const plural = l => l === 'Graduate' ? 'Graduate students' : l === 'Freshman' ? 'Freshmen' : l + 's';
  const NA = '<span class="na">n/a</span>';
  const q = new URLSearchParams(location.search);
  const kind = ['annual', 'fair', 'class', 'major'].includes(q.get('report')) ? q.get('report') : 'annual';
  const year = Number(q.get('ry')) || null;
  let key = q.get('key') || '';

  /* ---------- measures ---------- */
  const METRICS = [
    ['students', 'Students who connected with an employer', v => fmt(v), 'n'],
    ['employers', 'Employers that connected with students', v => fmt(v), 'n'],
    ['connections', 'Connections', v => fmt(v), 'n'],
    ['contacted', 'Connections followed up by the employer', v => fmt(v), 'n'],
    ['contacted_7d_pct', 'Followed up within 7 days', v => v + '%', 'pt'],
    ['interviews', 'Interviews', v => fmt(v), 'n'],
    ['interview_rate', 'Students with at least one interview', v => v + '%', 'pt'],
    ['offers', 'Offers sent', v => fmt(v), 'n'],
    ['accepted', 'Offers accepted', v => fmt(v), 'n'],
    ['hourly_avg', 'Average hourly pay, accepted offers', hourly, '$h'],
    ['salary_avg', 'Average annual salary, accepted offers', money, '$y'],
    ['days_to_offer', 'Median days from connection to offer', v => String(Math.round(v * 10) / 10), 'd']
  ];
  const val = (m, k, f) => m && m[k] != null ? f(m[k]) : NA;
  function change(cur, prev, unit) {
    if (cur == null || prev == null) return NA;
    const d = Number(cur) - Number(prev);
    if (!d) return '0';
    const s = d > 0 ? '+' : '−', a = Math.abs(d);
    if (unit === 'pt') return `${s}${a} pts`;
    if (unit === '$h') return s + '$' + a.toFixed(2);
    if (unit === '$y') return s + money(a);
    if (unit === 'd') return s + Math.round(a * 10) / 10;
    return s + fmt(a) + (prev ? ` (${s}${Math.round(100 * a / prev)}%)` : '');
  }

  /* ---------- blocks ---------- */
  let tableNo = 0, figNo = 0;
  const blocks = [];
  const add = (html, cls = '') => blocks.push({ html, cls });
  const pageBreak = () => blocks.push({ br: true });
  function table(title, heads, rows, opts = {}) {
    tableNo++;
    blocks.push({ table: { n: tableNo, title, heads, rows, note: opts.note || '', pre: opts.pre || '', total: opts.total || null, left: opts.left || 1 } });
  }
  function figure(title, svg, note) { figNo++; add(`<figure><figcaption><b>Figure ${figNo}.</b> ${esc(title)}</figcaption>${svg}${note ? `<p class="tnote">${note}</p>` : ''}</figure>`); }

  /* horizontal bar chart; rows: [label, value, text] */
  function bars(rows, opts = {}) {
    const W = 620, lw = opts.labelW || 230, rh = 26, h = rows.length * rh + 6, max = Math.max(1, ...rows.map(r => r[1]));
    const bw = W - lw - 120;
    return `<svg class="chart" viewBox="0 0 ${W} ${h}" width="100%" role="img" aria-label="${esc(opts.label || '')}">${rows.map((r, i) => {
      const y = i * rh + 3, w = Math.max(1.5, bw * r[1] / max);
      return `<text x="${lw - 10}" y="${y + 15}" text-anchor="end" class="cl">${esc(r[0])}</text><rect x="${lw}" y="${y + 3}" width="${w.toFixed(1)}" height="16" class="${i === 0 && opts.leadFirst ? 'b1' : 'b'}"/><text x="${lw + w + 8}" y="${y + 15}" class="cv">${esc(r[2])}</text>`;
    }).join('')}</svg>`;
  }

  /* ---------- shared sections ---------- */
  function keyFigures(m) {
    const cells = [
      [fmt(m.students), 'Students connected with employers'],
      [fmt(m.employers), 'Employers connected with students'],
      [fmt(m.interviews), 'Interviews'],
      [fmt(m.accepted), 'Offers accepted'],
      [m.hourly_avg != null ? hourly(m.hourly_avg) : 'n/a', 'Average hourly pay, accepted offers'],
      [m.salary_avg != null ? money(m.salary_avg) : 'n/a', 'Average annual salary, accepted offers']
    ];
    return `<div class="figs">${cells.map(c => `<div><strong>${c[0]}</strong><span>${esc(c[1])}</span></div>`).join('')}</div>`;
  }
  function summaryTable(title, cur, prev, curLabel, prevLabel, firstNote) {
    if (prev) {
      table(title, ['Measure', curLabel, prevLabel, 'Change'], METRICS.map(([k, l, f, u]) => [esc(l), val(cur, k, f), val(prev, k, f), change(cur?.[k], prev[k], u)]));
    } else {
      table(title, ['Measure', curLabel, prevLabel], METRICS.map(([k, l, f]) => [esc(l), val(cur, k, f), '<span class="na">—</span>']),
        { note: `— ${esc(firstNote)} n/a: not enough data to show (see Notes).` });
    }
  }
  function funnel(m, title) {
    const c = m.connections || 0;
    figure(title, bars([
      ['Connections', c, fmt(c)],
      ['Followed up by the employer', m.contacted, `${fmt(m.contacted)}  (${pctOf(m.contacted, c)}%)`],
      ['Interviews', m.interviews, `${fmt(m.interviews)}  (${pctOf(m.interviews, c)}%)`],
      ['Offers sent', m.offers, `${fmt(m.offers)}  (${pctOf(m.offers, c)}%)`],
      ['Offers accepted', m.accepted, `${fmt(m.accepted)}  (${pctOf(m.accepted, c)}%)`]
    ], { leadFirst: true, label: title }), 'Percentages are shares of all connections.');
  }
  function outcomeRows(list, label = g => g.label) {
    return (list || []).filter(g => g.current && g.current.connections);
  }
  function outcomeTable(title, firstHead, list, prevLabel, opts = {}) {
    const rows = outcomeRows(list);
    if (!rows.length) return;
    const anyPrev = rows.some(g => g.previous);
    const heads = [firstHead, 'Students', 'Connections', 'Interviews', 'Offers', 'Accepted', 'Avg hourly', 'Avg salary'];
    if (anyPrev) heads.push(`Accepted ${prevLabel}`);
    let lastGroup = null; const body = [];
    rows.forEach(g => {
      if (opts.groupBy && g[opts.groupBy] !== lastGroup) { lastGroup = g[opts.groupBy]; body.push({ group: lastGroup || 'Other' }); }
      const c = g.current, r = [esc(opts.name ? opts.name(g) : g.label), fmt(c.students), fmt(c.connections), fmt(c.interviews), fmt(c.offers), fmt(c.accepted),
        c.hourly_avg != null ? hourly(c.hourly_avg) : NA, c.salary_avg != null ? money(c.salary_avg) : NA];
      if (anyPrev) r.push(g.previous ? fmt(g.previous.accepted) : '0');
      body.push(r);
    });
    table(title, heads, body, { note: opts.note, pre: opts.pre });
  }
  function employerTable(title, list, note) {
    if (!list || !list.length) return;
    table(title, ['Employer', 'Students connected', 'Offers accepted'], list.map(e => [esc(e.label), fmt(e.students), fmt(e.accepted)]), { note });
  }
  function notes(extra) {
    pageBreak();
    add(`<h2>Notes and definitions</h2>
      <dl class="defs">
        <dt>Connection</dt><dd>A student and an employer linked in TapID, for example when a recruiter taps a student’s card or saves the student’s profile at a career fair. One student can connect with several employers.</dd>
        <dt>Followed up</dt><dd>The employer recorded contact with the student after connecting. “Within 7 days” counts follow-ups made no later than seven days after the connection.</dd>
        <dt>Interview, offer, accepted</dt><dd>Recorded by the employer in TapID. An offer counts as accepted once the student accepts it in TapID.</dd>
        <dt>Pay</dt><dd>The average of accepted offers as entered by the employer when sending the offer. Hourly and salaried offers are averaged separately.</dd>
        <dt>Median days to offer</dt><dd>The middle value of the days between a connection and the offer that followed it.</dd>
        <dt>Class year</dt><dd>The year the student was in when the connection was made, worked out from the student’s expected graduation year. Graduate students are counted from their profile.</dd>
        <dt>College</dt><dd>The college of the student’s major, using the university’s program list.</dd>
        <dt>Academic year</dt><dd>July 1 to June 30. Connections are counted in the academic year they were made, together with everything that has followed from them since.</dd>
        ${extra || ''}
      </dl>
      <h3>Privacy</h3>
      <p>This report contains totals only. It shows no individual student, offer, offer letter or message. Pay averages are shown only when at least three accepted offers include that kind of pay, and percentages only when a group has at least five students or connections; otherwise the table shows “n/a”.</p>
      <h3>Source</h3>
      <p>All figures come from activity recorded in TapID by students, employers and the university. They do not include hiring that happened outside TapID.</p>`);
  }
  function periodText(d) {
    const now = new Date(), cy = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
    return d.year === cy ? `July 1, ${d.year} through ${longDate(d.generated_at)}` : `July 1, ${d.year} to June 30, ${d.year + 1}`;
  }

  /* ---------- each report ---------- */
  let meta = {};
  async function rpc(p_kind, p_year, p_key) {
    const r = await tapid.client.rpc('university_report', { p_kind, p_year, p_key });
    if (r.error) throw r.error; return r.data || {};
  }

  async function build() {
    if (kind === 'annual') {
      const [d, cls, maj] = await Promise.all([rpc('annual', year, null), rpc('class', year, null), rpc('major', year, null)]);
      const m = d.current || {}, yl = ayLabel(d.year), pl = ayLabel(d.year - 1), first = !d.previous;
      meta = { title: 'Employer Connections Report', sub: `${yl} Academic Year`, school: d.school, date: d.generated_at, short: `Employer Connections Report, ${yl}` };
      add(`<h2>Summary</h2>
        <p class="lead">During the ${yl} academic year (${esc(periodText(d))}), ${fmt(m.students)} students connected with ${fmt(m.employers)} employers through TapID, for ${fmt(m.connections)} connections in all. Employers followed up on ${fmt(m.contacted)} of those connections (${pctOf(m.contacted, m.connections)}%), held ${fmt(m.interviews)} interviews and sent ${fmt(m.offers)} offers. Students accepted ${fmt(m.accepted)} offers.${m.hourly_avg != null || m.salary_avg != null ? ` Accepted offers averaged ${[m.hourly_avg != null ? hourly(m.hourly_avg) + ' an hour for hourly roles' : '', m.salary_avg != null ? money(m.salary_avg) + ' a year for salaried roles' : ''].filter(Boolean).join(' and ')}.` : ''}</p>
        ${keyFigures(m)}
        ${first ? `<div class="callout"><b>First year on TapID.</b> ${yl} is the first academic year recorded in TapID, so this report has no ${pl} figures to compare with. Year-over-year comparison begins once a second year is recorded.</div>` : ''}`);
      funnel(m, `From connection to accepted offer, ${yl}`);
      pageBreak();
      summaryTable(`Summary of measures, ${yl}${first ? '' : ' compared with ' + pl}`, m, d.previous, yl, pl, 'First year on TapID; no prior-year figures.');
      const cols = outcomeRows(d.groups);
      if (cols.length) figure(`Offers accepted by college, ${yl}`, bars(cols.map(g => [g.label.replace(/^College of /, ''), g.current.accepted, fmt(g.current.accepted)]).sort((a, b) => b[1] - a[1]), { labelW: 300, label: 'Offers accepted by college' }));
      outcomeTable(`Outcomes by college, ${yl}`, 'College', d.groups, pl, { pre: '<h2>By college</h2>' });
      outcomeTable(`Outcomes by class year, ${yl}`, 'Class year', cls.groups, pl, { pre: '<h2>By class year</h2>', name: g => plural(g.label), note: 'Class year at the time of the connection.' });
      outcomeTable(`Outcomes by major, ${yl}`, 'Major', maj.groups, pl, { pre: '<h2>By major</h2>', groupBy: 'college', note: 'Majors with at least one connection, grouped by college.' });
      employerTable(`Employers with the most accepted offers, ${yl}`, d.employers, 'Top 10 employers by offers accepted, then by students connected.');
      notes();
    } else if (kind === 'fair') {
      if (!key) { const l = await rpc('fair', null, null); if (l.fairs && l.fairs.length) key = String(l.fairs[0].id); }
      const d = await rpc('fair', null, key || null);
      if (!d.fair) throw new Error('No career fair to report on yet.');
      const f = d.fair, m = d.current || {}, same = d.same_last_year, prev = d.previous_fair, cmp = same || prev;
      meta = { title: f.name, sub: 'Career Fair Report', school: d.school, date: d.generated_at, short: `${f.name} report` };
      add(`<h2>Summary</h2>
        <p class="lead">At the ${esc(f.name)} on ${longDate(f.starts_at)}, ${fmt(m.students)} students connected with ${fmt(m.employers)} employers through TapID, for ${fmt(m.connections)} connections. As of ${longDate(d.generated_at)}, employers have followed up on ${fmt(m.contacted)} of those connections (${pctOf(m.contacted, m.connections)}%), held ${fmt(m.interviews)} interviews and sent ${fmt(m.offers)} offers, and students have accepted ${fmt(m.accepted)}.</p>
        ${keyFigures(m)}
        ${!same ? `<div class="callout"><b>First year on TapID.</b> This fair has no counterpart from the previous year in TapID${prev ? `, so it is compared here with the fair before it, the ${esc(prev.name)}` : ''}. Comparison with the same fair a year earlier begins once that fair is recorded.</div>` : ''}`);
      funnel(m, `From connection to accepted offer, ${f.name}`);
      pageBreak();
      if (cmp) table(`${f.name} compared with ${cmp.name}`, ['Measure', f.name, cmp.name, 'Change'], METRICS.map(([k, l, fn, u]) => [esc(l), val(m, k, fn), val(cmp.m, k, fn), change(m[k], cmp.m[k], u)]));
      else table(`Summary of measures, ${f.name}`, ['Measure', f.name], METRICS.map(([k, l, fn]) => [esc(l), val(m, k, fn)]));
      outcomeTable(`Outcomes by college, ${f.name}`, 'College', d.groups, same ? same.name : '', { pre: '<h2>By college</h2>' });
      outcomeTable(`Outcomes by class year, ${f.name}`, 'Class year', d.classes, '', { pre: '<h2>By class year</h2>', name: g => plural(g.label), note: 'Class year at the time of the fair.' });
      employerTable(`Employers with the most student connections, ${f.name}`, d.employers, 'Top 10 employers by students connected at this fair.');
      notes('<dt>Fair connections</dt><dd>Connections recorded at this career fair, with everything that has followed from them up to the date of this report.</dd>');
    } else if (kind === 'class') {
      const d = await rpc('class', year, key || null);
      const yl = ayLabel(d.year), pl = ayLabel(d.year - 1), list = outcomeRows(d.groups), anyPrev = list.some(g => g.previous);
      meta = { title: 'Class Year Report', sub: `${yl} Academic Year${key ? ', ' + key : ''}`, school: d.school, date: d.generated_at, short: `Class Year Report, ${yl}` };
      const tot = list.reduce((a, g) => (a.c += g.current.connections, a.acc += g.current.accepted, a), { c: 0, acc: 0 });
      add(`<h2>Summary</h2>
        <p class="lead">This report compares each class with the same class a year earlier, so this year’s seniors are compared with last year’s seniors. In ${yl}${key ? ' in the ' + esc(key) : ''}, students across ${list.length} class years made ${fmt(tot.c)} connections with employers and accepted ${fmt(tot.acc)} offers.</p>
        ${anyPrev ? '' : `<div class="callout"><b>First year on TapID.</b> ${yl} is the first academic year recorded in TapID, so there is no ${pl} class to compare with. Year-over-year comparison begins once a second year is recorded.</div>`}`);
      figure(`Offers accepted by class year, ${yl}`, bars(list.map(g => [plural(g.label), g.current.accepted, fmt(g.current.accepted)]), { label: 'Offers accepted by class year' }));
      outcomeTable(`Outcomes by class year, ${yl}`, 'Class year', d.groups, pl, { name: g => plural(g.label), note: 'Class year at the time of the connection.' });
      list.forEach(g => summaryTable(`${plural(g.label)}, ${yl}${g.previous ? ' compared with ' + pl : ''}`, g.current, g.previous, yl, pl, 'First year on TapID; no prior-year figures.'));
      notes();
    } else {
      const d = await rpc('major', year, key || null), yl = ayLabel(d.year), pl = ayLabel(d.year - 1);
      if (d.major) {
        const m = d.current || {};
        meta = { title: d.major, sub: `Major Report, ${yl} Academic Year`, school: d.school, date: d.generated_at, short: `${d.major}, ${yl}` };
        add(`<h2>Summary</h2>
          <p class="lead">In ${yl}, ${fmt(m.students)} ${esc(d.major)} students connected with ${fmt(m.employers)} employers through TapID, for ${fmt(m.connections)} connections. Employers held ${fmt(m.interviews)} interviews and sent ${fmt(m.offers)} offers, and students accepted ${fmt(m.accepted)}.</p>
          ${keyFigures(m)}
          ${d.previous ? '' : `<div class="callout"><b>First year on TapID.</b> ${yl} is the first academic year recorded in TapID, so this report has no ${pl} figures to compare with.</div>`}`);
        funnel(m, `From connection to accepted offer, ${d.major}, ${yl}`);
        pageBreak();
        summaryTable(`Summary of measures, ${d.major}, ${yl}`, m, d.previous, yl, pl, 'First year on TapID; no prior-year figures.');
        outcomeTable(`${d.major} by class year, ${yl}`, 'Class year', d.groups, pl, { name: g => plural(g.label), note: 'Class year at the time of the connection.' });
        employerTable(`Employers connecting with ${d.major} students, ${yl}`, d.employers, 'Top 10 employers by students connected.');
      } else {
        meta = { title: 'Majors Report', sub: `${yl} Academic Year`, school: d.school, date: d.generated_at, short: `Majors Report, ${yl}` };
        const list = outcomeRows(d.groups), anyPrev = list.some(g => g.previous);
        add(`<h2>Summary</h2><p class="lead">Outcomes for every major with at least one connection in ${yl}, grouped by college.</p>
          ${anyPrev ? '' : `<div class="callout"><b>First year on TapID.</b> ${yl} is the first academic year recorded in TapID, so there are no ${pl} figures to compare with.</div>`}`);
        outcomeTable(`Outcomes by major, ${yl}`, 'Major', d.groups, pl, { groupBy: 'college', note: 'Majors grouped by college.' });
      }
      notes();
    }
  }

  /* ---------- pages ---------- */
  const pagesEl = () => $('pages');
  function cover() {
    const p = document.createElement('section'); p.className = 'pg cover';
    p.innerHTML = `<div class="cv-top"><span class="wm">Tap<span>ID</span></span></div>
      <div class="cv-main"><p class="cv-kicker">${esc(meta.school)}</p><h1>${esc(meta.title)}</h1><p class="cv-sub">${esc(meta.sub)}</p></div>
      <div class="cv-foot"><p>Prepared with TapID for<br><b>${esc(meta.school)} Career Services</b></p><p>${esc(longDate(meta.date))}</p></div>`;
    pagesEl().appendChild(p);
  }
  function newPage() {
    const p = document.createElement('section'); p.className = 'pg';
    p.innerHTML = `<header class="ph"><span>${esc(meta.short)}</span><span>${esc(meta.school)}</span></header><div class="pb"></div><footer class="pf"><span>Prepared with TapID for ${esc(meta.school)} Career Services</span><span class="pn"></span></footer>`;
    pagesEl().appendChild(p);
    return p.querySelector('.pb');
  }
  const over = b => b.scrollHeight > b.clientHeight + 1;
  const tableHead = (t, cont) => `<div class="tcap"><b>Table ${t.n}.</b> ${esc(t.title)}${cont ? ' <i>(continued)</i>' : ''}</div><table class="dt"><thead><tr>${t.heads.map((h, i) => `<th${i < t.left ? ' class="l"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody></tbody></table>`;
  const rowHtml = (t, r) => r.group ? `<tr class="grp"><td class="l" colspan="${t.heads.length}">${esc(r.group)}</td></tr>` : `<tr>${r.map((c, i) => `<td${i < t.left ? ' class="l"' : ''}>${c}</td>`).join('')}</tr>`;

  function paginate() {
    let body = newPage();
    for (const b of blocks) {
      if (b.br) { if (body.children.length) body = newPage(); continue; }
      if (b.html != null) {
        const el = document.createElement('div'); el.className = 'blk ' + b.cls; el.innerHTML = b.html; body.appendChild(el);
        if (over(body) && body.children.length > 1) { el.remove(); body = newPage(); body.appendChild(el); }
        continue;
      }
      const t = b.table;
      let wrap = document.createElement('div'); wrap.className = 'blk tbl';
      wrap.innerHTML = (t.pre || '') + tableHead(t, false);
      body.appendChild(wrap);
      let tb = wrap.querySelector('tbody'), onPage = 0, firstSeg = true;
      for (let i = 0; i < t.rows.length; i++) {
        tb.insertAdjacentHTML('beforeend', rowHtml(t, t.rows[i])); onPage++;
        if (!over(body)) continue;
        tb.lastElementChild.remove(); onPage--;
        let carry = null;
        if (tb.lastElementChild && tb.lastElementChild.classList.contains('grp')) { carry = tb.lastElementChild.outerHTML; tb.lastElementChild.remove(); onPage--; }
        if (firstSeg && onPage < 6 && body.children.length > 1) {
          // not enough room to start the table here: move the whole start to the next page
          wrap.remove(); body = newPage(); body.appendChild(wrap); tb.innerHTML = ''; onPage = 0; i = -1; continue;
        }
        body = newPage(); firstSeg = false;
        wrap = document.createElement('div'); wrap.className = 'blk tbl'; wrap.innerHTML = tableHead(t, true); body.appendChild(wrap);
        tb = wrap.querySelector('tbody'); if (carry) tb.insertAdjacentHTML('beforeend', carry); tb.insertAdjacentHTML('beforeend', rowHtml(t, t.rows[i])); onPage = carry ? 2 : 1;
      }
      if (t.note) {
        const n = document.createElement('p'); n.className = 'tnote'; n.innerHTML = t.note; wrap.appendChild(n);
        if (over(body)) { n.remove(); body = newPage(); body.appendChild(n); }
      }
    }
    const all = [...document.querySelectorAll('.pg')];
    all.forEach((p, i) => { const n = p.querySelector('.pn'); if (n) n.textContent = `Page ${i + 1} of ${all.length}`; });
  }

  async function run() {
    const status = $('docStatus');
    try {
      await requireUniversityCardAccess();
      await build();
      document.title = `${meta.short} — ${meta.school}`;
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      $('pages').innerHTML = '';
      cover(); paginate();
      status.textContent = `${document.querySelectorAll('.pg').length} pages, letter size`;
      $('docPrint').disabled = false;
    } catch (e) {
      status.textContent = '';
      $('pages').innerHTML = `<div class="err"><h2>Couldn't build the report</h2><p>${esc(e.message || String(e))}</p><a href="university-login.html">Go to University sign in</a></div>`;
    }
  }
  $('docPrint').onclick = () => window.print();
  $('docBack').href = 'university-reports.html' + location.search;
  run();
})();
