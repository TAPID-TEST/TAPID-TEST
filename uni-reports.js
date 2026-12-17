/* TapID university Reports: fixed-format yearly reports Career Services can print, save as PDF or download as CSV.
   Four reports: the school year, one career fair, by class year, and by major. Each compares with the same thing
   last year (seniors with last year's seniors, a fair with the same fair last year). Totals only, from
   university_report. Pay averages need 3 accepted offers and rates need 5 students, same as Offers & pay. */
(function () {
  'use strict';
  const { $, esc, fmt, ayLabel } = UW;
  const KINDS = [
    { id: 'annual', label: 'School year', icon: 'fa-calendar' },
    { id: 'fair', label: 'Career fair', icon: 'fa-people-group' },
    { id: 'class', label: 'Class year', icon: 'fa-layer-group' },
    { id: 'major', label: 'Major', icon: 'fa-graduation-cap' }
  ];
  const q = new URLSearchParams(location.search);
  let kind = KINDS.some(k => k.id === q.get('report')) ? q.get('report') : 'annual';
  let year = Number(q.get('ry')) || null, key = q.get('key') || '', data = null, token = 0;

  const css = document.createElement('style');
  css.textContent = `
  .ur-pick{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 16px}
  .ur-tabs{display:inline-flex;background:#fff;border:1px solid var(--line);border-radius:12px;padding:4px;gap:2px;flex-wrap:wrap}
  .ur-tabs button{border:0;background:none;padding:8px 13px;border-radius:9px;font-weight:800;color:var(--mut);cursor:pointer;font-size:.88rem}
  .ur-tabs button i{margin-right:6px}.ur-tabs button[aria-pressed="true"]{background:var(--g);color:#fff}
  .ur-pick select{padding:10px;border:1px solid var(--line);border-radius:11px;background:#fff;font-size:.9rem;font-weight:700;max-width:320px;min-width:0}
  .ur-doc{background:#fff;border:1px solid var(--line);border-radius:18px;padding:30px 32px;max-width:1080px}
  .ur-top{display:flex;justify-content:space-between;gap:20px;align-items:flex-start;border-bottom:2px solid var(--g);padding-bottom:16px;margin-bottom:20px;flex-wrap:wrap}
  .ur-top>div:first-child{flex:1 1 420px;min-width:0}.ur-brand{flex:none}
  .ur-top h2{margin:0;font-size:1.55rem;letter-spacing:-.01em}.ur-top p{margin:4px 0 0;color:var(--mut);font-size:.9rem}
  .ur-brand{text-align:right;font-size:.8rem;color:var(--mut);line-height:1.5}.ur-brand b{display:block;font-size:1.1rem;color:var(--ink)}.ur-brand b span{color:var(--g2)}
  .ur-first{display:flex;gap:10px;align-items:flex-start;background:#f6f3e6;border:1px solid #e6dcb4;border-radius:12px;padding:12px 14px;margin:0 0 20px;font-size:.88rem;color:#4d4426}
  .ur-first i{color:#a07d12;margin-top:2px}
  .ur-doc h3{margin:26px 0 8px;font-size:1.05rem}.ur-doc h3 small{font-weight:600;color:var(--mut);font-size:.8rem;margin-left:6px}
  .ur-scroll{overflow-x:auto}
  .ur-t{width:100%;border-collapse:collapse;font-size:.88rem}
  .ur-t th{text-align:right;padding:8px 10px;font-size:.7rem;text-transform:uppercase;letter-spacing:.05em;color:var(--mut);border-bottom:1px solid var(--line);white-space:nowrap;font-weight:800}
  .ur-t td{text-align:right;padding:9px 10px;border-bottom:1px solid #f0f3ef;white-space:nowrap}
  .ur-t th:first-child,.ur-t td:first-child{text-align:left;white-space:normal}.ur-t td:first-child{font-weight:700}
  .ur-t tbody tr:last-child td{border-bottom:0}.ur-t tfoot td{border-top:2px solid var(--line);font-weight:800}
  .ur-dim{color:#8a968f;font-size:.78rem;font-weight:600}
  .ur-up{color:#1b7a46;font-weight:800}.ur-down{color:#a2412f;font-weight:800}
  .ur-foot{margin-top:24px;padding-top:12px;border-top:1px solid var(--line);color:var(--mut);font-size:.78rem;line-height:1.55}
  .ur-none{padding:28px;text-align:center;color:var(--mut);background:var(--soft);border-radius:12px}
  @media(max-width:700px){.ur-doc{padding:18px}.ur-brand{text-align:left}}
  @media print{
    @page{margin:14mm}
    body{background:#fff!important}.topbar,.ur-pick,.uw-title{display:none!important}
    .ur-doc{border:0;padding:0;max-width:none;border-radius:0}
    .ur-t{font-size:9.5pt}.ur-t th,.ur-t td{padding:5px 6px}
    .ur-sec{break-inside:avoid}.ur-first{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .ur-top{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  }`;
  document.head.appendChild(css);

  /* ---------- formatting ---------- */
  const money = v => '$' + Number(v).toLocaleString(undefined, { maximumFractionDigits: 0 });
  const hourly = v => '$' + Number(v).toFixed(2);
  const days = v => v == null ? null : `${Number(v) < 10 ? Math.round(Number(v) * 10) / 10 : Math.round(Number(v))} days`;
  const METRICS = [
    ['students', 'Students who connected with an employer', v => fmt(v), 'n'],
    ['employers', 'Employers that connected with students', v => fmt(v), 'n'],
    ['connections', 'Connections (student and employer pairs)', v => fmt(v), 'n'],
    ['contacted', 'Connections the employer followed up on', v => fmt(v), 'n'],
    ['contacted_7d_pct', 'Followed up within 7 days', v => v + '%', 'pt'],
    ['interviews', 'Interviews', v => fmt(v), 'n'],
    ['interview_rate', 'Students who got at least one interview', v => v + '%', 'pt'],
    ['offers', 'Offers sent', v => fmt(v), 'n'],
    ['accepted', 'Offers accepted', v => fmt(v), 'n'],
    ['hourly_avg', 'Average hourly pay (accepted offers)', hourly, '$h'],
    ['salary_avg', 'Average salary (accepted offers)', money, '$y'],
    ['days_to_offer', 'Typical time from connecting to an offer', days, 'd']
  ];
  const show = (m, f) => m == null ? '<span class="ur-dim">Not enough data</span>' : f(m);
  function change(cur, prev, unit) {
    if (cur == null || prev == null) return '<span class="ur-dim">—</span>';
    const d = Number(cur) - Number(prev);
    if (!d) return '<span class="ur-dim">No change</span>';
    // Faster offers is the good direction for days; more is better for everything else.
    const good = unit === 'd' ? d < 0 : d > 0;
    let txt;
    if (unit === 'pt') txt = `${Math.abs(d)} pts`;
    else if (unit === '$h') txt = '$' + Math.abs(d).toFixed(2);
    else if (unit === '$y') txt = money(Math.abs(d));
    else if (unit === 'd') txt = `${Math.abs(Math.round(d * 10) / 10)} days`;
    else txt = fmt(Math.abs(d)) + (prev ? ` (${Math.round(100 * Math.abs(d) / prev)}%)` : '');
    return `<span class="${good ? 'ur-up' : 'ur-down'}">${d > 0 ? '▲' : '▼'} ${txt}</span>`;
  }
  const plural = l => l === 'Graduate' ? 'Graduate students' : l === 'Freshman' ? 'Freshmen' : l + 's';
  const table = (heads, rows, foot) => `<div class="ur-scroll"><table class="ur-t"><thead><tr>${heads.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>${foot ? `<tfoot><tr>${foot.map(c => `<td>${c}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;

  /* ---------- report parts ---------- */
  let csv = [];
  function summary(cur, prev, curLabel, prevLabel) {
    const heads = prev ? ['', curLabel, prevLabel, 'Change'] : ['', curLabel, prevLabel || 'Last year'];
    const rows = METRICS.map(([k, label, f, unit]) => prev
      ? [esc(label), show(cur?.[k], f), show(prev[k], f), change(cur?.[k], prev[k], unit)]
      : [esc(label), show(cur?.[k], f), '<span class="ur-dim">First year on TapID</span>']);
    csv.push(['Summary'], ['Measure', curLabel, prevLabel || 'Last year', 'Change']);
    METRICS.forEach(([k, label]) => csv.push([label, cur?.[k] ?? '', prev ? (prev[k] ?? '') : 'First year on TapID', prev && cur?.[k] != null && prev[k] != null ? Number(cur[k]) - Number(prev[k]) : '']));
    csv.push([]);
    return `<section class="ur-sec"><h3>Summary</h3>${table(heads, rows)}</section>`;
  }
  function groups(title, note, list, firstHead, hasPrev, prevName) {
    if (!list || !list.length) return '';
    const rows = list.filter(g => g.current && g.current.connections).map(g => {
      const c = g.current, p = g.previous;
      return [esc(g.label), fmt(c.students), fmt(c.connections), fmt(c.interviews), fmt(c.offers), fmt(c.accepted),
        c.hourly_avg != null ? hourly(c.hourly_avg) : '<span class="ur-dim">—</span>',
        c.salary_avg != null ? money(c.salary_avg) : '<span class="ur-dim">—</span>',
        hasPrev ? (p ? change(c.accepted, p.accepted, 'n') : '<span class="ur-dim">None ' + esc(prevName) + '</span>') : '<span class="ur-dim">First year on TapID</span>'];
    });
    if (!rows.length) return '';
    csv.push([title], [firstHead, 'Students', 'Connections', 'Interviews', 'Offers', 'Accepted', 'Avg hourly', 'Avg salary', `Accepted ${prevName}`]);
    list.filter(g => g.current && g.current.connections).forEach(g => { const c = g.current; csv.push([g.label, c.students, c.connections, c.interviews, c.offers, c.accepted, c.hourly_avg ?? '', c.salary_avg ?? '', g.previous ? g.previous.accepted : (hasPrev ? 0 : 'First year on TapID')]); });
    csv.push([]);
    return `<section class="ur-sec"><h3>${esc(title)}<small>${esc(note)}</small></h3>${table([firstHead, 'Students', 'Connections', 'Interviews', 'Offers', 'Accepted', 'Avg hourly', 'Avg salary', `Accepted vs ${prevName}`], rows)}</section>`;
  }
  function employers(list, note) {
    if (!list || !list.length) return '';
    csv.push(['Employers'], ['Employer', 'Students connected', 'Offers accepted']);
    list.forEach(e => csv.push([e.label, e.students, e.accepted])); csv.push([]);
    return `<section class="ur-sec"><h3>Employers<small>${esc(note)}</small></h3>${table(['Employer', 'Students connected', 'Offers accepted'], list.map(e => [esc(e.label), fmt(e.students), fmt(e.accepted)]))}</section>`;
  }
  function trend(list) {
    if (!list || list.length < 2) return '';
    csv.push(['Year by year'], ['School year', ...METRICS.map(m => m[1])]);
    list.forEach(t => csv.push([ayLabel(t.year), ...METRICS.map(([k]) => t.m[k] ?? '')])); csv.push([]);
    return `<section class="ur-sec"><h3>Year by year</h3>${table(['School year', 'Students', 'Employers', 'Interviews', 'Offers', 'Accepted', 'Avg hourly', 'Avg salary'],
      list.map(t => [ayLabel(t.year), fmt(t.m.students), fmt(t.m.employers), fmt(t.m.interviews), fmt(t.m.offers), fmt(t.m.accepted), t.m.hourly_avg != null ? hourly(t.m.hourly_avg) : '—', t.m.salary_avg != null ? money(t.m.salary_avg) : '—']))}</section>`;
  }

  /* ---------- the document ---------- */
  function doc(d) {
    csv = [];
    const yl = ayLabel(d.year), pl = ayLabel(d.year - 1), school = d.school || '';
    const gen = new Date(d.generated_at || Date.now()).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
    let title, sub, body = '', first = false, firstText = '';
    if (kind === 'annual') {
      title = `Employer connections report, ${yl}`;
      sub = 'Every student and employer connection made through TapID this school year, and what came of it';
      first = !d.previous;
      firstText = `This is the first school year on TapID, so there is no ${pl} to compare with. From next year this report shows each number next to the year before.`;
      body = summary(d.current, d.previous, yl, pl) + trend(d.trend)
        + groups('By college', 'College of the student’s major', d.groups, 'College', !!d.previous, pl)
        + employers(d.employers, 'Top 10, most accepted offers first');
    } else if (kind === 'class') {
      title = `Class year report, ${yl}`;
      sub = (d.college ? d.college + '. ' : '') + 'Each class compared with the same class last year, so this year’s seniors are compared with last year’s seniors';
      const anyPrev = (d.groups || []).some(g => g.previous);
      first = !anyPrev;
      firstText = `This is the first school year on TapID, so there is no ${pl} class to compare with. Class year is the year each student was in when they connected, worked out from their graduation year.`;
      const rows = (d.groups || []).map(g => ({ label: plural(g.label), current: g.current, previous: g.previous }));
      body = groups('By class year', 'Class year at the time of connecting', rows, 'Class', anyPrev, pl);
      (d.groups || []).forEach(g => { if (g.current && g.current.connections) { csv.push([plural(g.label)], ['Measure', yl, pl]); METRICS.forEach(([k, label]) => csv.push([label, g.current[k] ?? '', g.previous ? (g.previous[k] ?? '') : 'First year on TapID'])); csv.push([]); } if (g.current && g.current.connections) body += `<section class="ur-sec"><h3>${esc(plural(g.label))}</h3>${table(g.previous ? ['', yl, pl, 'Change'] : ['', yl, pl], METRICS.map(([k, label, f, unit]) => g.previous ? [esc(label), show(g.current[k], f), show(g.previous[k], f), change(g.current[k], g.previous[k], unit)] : [esc(label), show(g.current[k], f), '<span class="ur-dim">First year on TapID</span>']))}</section>`; });
    } else if (kind === 'major') {
      if (d.major) {
        title = `${d.major}, ${yl}`;
        sub = 'One major this school year, compared with the same major last year';
        first = !d.previous;
        firstText = `This is the first school year on TapID, so there is no ${pl} to compare with.`;
        body = summary(d.current, d.previous, yl, pl)
          + groups('By class year', 'Class year at the time of connecting', (d.groups || []).map(g => ({ ...g, label: plural(g.label) })), 'Class', !!d.previous, pl)
          + employers(d.employers, 'Top 10, most students first');
      } else {
        title = `Majors report, ${yl}`;
        sub = 'Every major with at least one connection this school year';
        const anyPrev = (d.groups || []).some(g => g.previous);
        first = !anyPrev;
        firstText = `This is the first school year on TapID, so there is no ${pl} to compare with.`;
        body = groups('By major', 'Grouped by college', d.groups, 'Major', anyPrev, pl);
      }
    } else {
      const f = d.fair;
      if (!f) return `<div class="ur-none">Pick a career fair above.</div>`;
      title = f.name;
      sub = `${new Date(f.starts_at).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}. Connections made at this fair and what came of them`;
      const same = d.same_last_year, prev = d.previous_fair;
      first = !same;
      firstText = `This fair has no match from last year on TapID yet, so it is compared with the fair before it${prev ? ` (${prev.name})` : ''}. From next year it is compared with the same fair a year earlier.`;
      body = same ? summary(d.current, same.m, f.name, same.name) : summary(d.current, prev ? prev.m : null, f.name, prev ? prev.name : 'Last year');
      body += groups('By college', 'College of the student’s major', d.groups, 'College', !!same, same ? same.name : 'last year');
      const cls = (d.classes || []).map(g => ({ label: plural(g.label), current: g.current }));
      body += groups('By class year', 'Class year at the time of the fair', cls, 'Class', false, 'last year');
      body += employers(d.employers, 'Top 10, most students first');
    }
    csv.unshift([title], [sub], [school], [`Prepared with TapID for ${school} Career Services, ${gen}`], []);
    return `<article class="ur-doc" id="urDoc">
      <div class="ur-top"><div><h2>${esc(title)}</h2><p>${esc(sub)}</p><p>${esc(school)}</p></div>
        <div class="ur-brand"><b>Tap<span>ID</span></b>Prepared with TapID for<br>${esc(school)} Career Services<br>${esc(gen)}</div></div>
      ${first ? `<div class="ur-first"><i class="fa-solid fa-circle-info"></i><span><strong>First year on TapID.</strong> ${esc(firstText)}</span></div>` : ''}
      ${body}
      <p class="ur-foot">Totals only. No individual student, offer, offer letter or message is shown. Pay averages appear once 3 accepted offers include that kind of pay; percentages appear once a group has 5 students or connections. A school year runs July 1 to June 30. Pay comes from what employers entered when sending offers through TapID.</p>
    </article>`;
  }

  /* ---------- controls ---------- */
  function controls(d) {
    const years = [...new Set([...(d.years || []), d.year])].sort((a, b) => b - a);
    let keySel = '';
    if (kind === 'fair') keySel = `<select id="urKey" aria-label="Career fair"><option value="">Pick a career fair</option>${(d.fairs || []).map(f => `<option value="${f.id}" ${String(f.id) === key ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select>`;
    if (kind === 'class') keySel = `<select id="urKey" aria-label="College"><option value="">All colleges</option>${(d.colleges || []).map(c => `<option ${c === key ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`;
    if (kind === 'major') keySel = `<select id="urKey" aria-label="Major"><option value="">All majors</option>${(d.majorList || []).map(m => `<option ${m === key ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>`;
    const yearSel = kind === 'fair' ? '' : `<select id="urYear" aria-label="School year">${years.map(y => `<option value="${y}" ${y === d.year ? 'selected' : ''}>${ayLabel(y)}</option>`).join('')}</select>`;
    return `<div class="ur-pick"><div class="ur-tabs" role="group" aria-label="Report">${KINDS.map(k => `<button type="button" data-k="${k.id}" aria-pressed="${k.id === kind}"><i class="fa-solid ${k.icon}"></i>${k.label}</button>`).join('')}</div>${yearSel}${keySel}</div>`;
  }

  function syncUrl() {
    const u = new URL(location.href);
    u.searchParams.set('report', kind);
    year ? u.searchParams.set('ry', String(year)) : u.searchParams.delete('ry');
    key ? u.searchParams.set('key', key) : u.searchParams.delete('key');
    history.replaceState(null, '', u);
  }

  let majorList = null;
  async function render(body) {
    const mine = ++token;
    body.innerHTML = '<div class="uw-loading">Loading…</div>';
    try {
      // A fair report with no fair picked opens on the most recent fair.
      if (kind === 'fair' && !key) {
        const l = await tapid.client.rpc('university_report', { p_kind: 'fair', p_year: null, p_key: null });
        if (l.error) throw l.error;
        if (l.data && l.data.fairs && l.data.fairs.length) key = String(l.data.fairs[0].id);
      }
      if (kind === 'major' && !majorList) {
        const m = await tapid.client.rpc('university_report', { p_kind: 'major', p_year: year, p_key: null });
        if (m.error) throw m.error;
        majorList = [...new Set((m.data.groups || []).map(g => g.label))].sort();
      }
      const r = await tapid.client.rpc('university_report', { p_kind: kind, p_year: year, p_key: key || null });
      if (mine !== token) return;
      if (r.error) throw r.error;
      data = r.data || {}; data.majorList = majorList || [];
      syncUrl();
      if ($('urDocLink')) $('urDocLink').href = 'university-report-document.html' + location.search;
      body.innerHTML = controls(data) + doc(data);
      body.querySelectorAll('.ur-tabs button').forEach(b => b.onclick = () => { if (b.dataset.k === kind) return; kind = b.dataset.k; key = ''; render(body); });
      if ($('urYear')) $('urYear').onchange = e => { year = Number(e.target.value); majorList = null; render(body); };
      if ($('urKey')) $('urKey').onchange = e => { key = e.target.value; render(body); };
    } catch (e) {
      if (mine !== token) return;
      body.innerHTML = `<div class="uw-card"><h2>Couldn't load the report</h2><p class="uw-note">${esc(e.message || String(e))}</p></div>`;
    }
  }

  function downloadCsv() {
    if (!csv.length) return;
    const cell = v => { if (typeof v === 'number') return String(v); const s = String(v ?? ''); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; };
    const text = '\ufeff' + csv.map(r => r.map(cell).join(',')).join('\r\n');
    const name = (csv[0][0] || 'TapID report').replace(/[^\w\s-]+/g, '').replace(/\s+/g, ' ').trim();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.download = `${name}.csv`; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  UW.start({
    title: 'Reports', noYear: true, render,
    actions: '<button type="button" class="btn btn-secondary" id="urCsv"><i class="fa-solid fa-file-csv"></i> Download CSV</button><a class="btn btn-primary" id="urDocLink" href="university-report-document.html"><i class="fa-solid fa-file-pdf"></i> Formal report (PDF)</a>'
  });
  document.addEventListener('click', e => { if (e.target.closest('#urCsv')) downloadCsv(); });
})();
