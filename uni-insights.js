/* TapID university Insights: what separates students who land interviews, organized by when career
   services can step in (before / at / after the fair, over four years), each tied to a program.
   Currently SAMPLE data (clearly labeled); the same layout will read from the automatic recalculation. */
(function () {
  'use strict';
  const { $, esc } = UW;
  const SAMPLE = true;
  // [factor, with, withTotal, without, withoutTotal, confidence, what to tell students]
  const STAGES = [
    { key: 'before', name: 'Before the fair', icon: 'fa-file-lines', program: 'Résumé clinic · profile check-ins', rows: [
      ['Uploaded a résumé to TapID', 14, 20, 14, 38, 'l', 'Upload a résumé before every fair; recruiters open it right after tapping.'],
      ['Profile 80%+ complete', 19, 29, 12, 31, 'l', 'Fill in experience, projects and skills so recruiters have something to remember you by.']] },
    { key: 'at', name: 'At the fair', icon: 'fa-people-group', program: 'Fair prep workshop', rows: [
      ['Talked to 4+ employers', 15, 20, 14, 39, 's', 'Plan 4–6 booths before the fair. The benefit levels off after about six.'],
      ['Connected in the first hour', 10, 18, 12, 28, 'e', 'Arrive early, while recruiters are fresh and lines are short.']] },
    { key: 'after', name: 'After the fair', icon: 'fa-reply', program: 'Follow-up workshop · reminder emails', rows: [
      ['Replied to employers within a day', 18, 23, 9, 28, 's', 'Turn on notifications and answer employer messages the same day.'],
      ['Connection request included a note', 10, 14, 7, 18, 'l', 'When requesting to connect, add one line reminding them where you met.']] },
    { key: 'years', name: 'Over four years', icon: 'fa-road', program: 'Four-year career guide · Freshman Focus', rows: [
      ['Had an internship', 24, 30, 9, 29, 's', 'Start the internship search in sophomore year; it is the strongest single signal.'],
      ['First career fair by sophomore year', 13, 18, 15, 40, 'l', 'Go to a fair in your first or second year, even just to practice.'],
      ['Holds a leadership role', 21, 32, 10, 27, 's', 'Take on one leadership role in a club or project team by junior year.']] }
  ];
  const ALL = [
    ['Experience', [['Had an internship', 24, 30, 9, 29, 's'], ['Holds a leadership role', 21, 32, 10, 27, 's'], ['Shows 2+ projects', 17, 27, 13, 32, 'l'], ['Has a certification', 11, 18, 18, 41, 'l'], ['Has a recommendation letter', 6, 10, 23, 49, 'e'], ['Any work experience', 22, 42, 8, 17, 'n']]],
    ['Follow-up', [['Replied to employers within a day', 18, 23, 9, 28, 's'], ['Connection request included a note', 10, 14, 7, 18, 'l'], ['Sent a connection request', 14, 24, 14, 36, 'l']]],
    ['Career fair', [['Talked to 4+ employers', 15, 20, 14, 39, 's'], ['Attended 2+ fairs', 16, 25, 13, 34, 'l'], ['Connected in the first hour', 10, 18, 12, 28, 'e']]],
    ['Timing', [['First career fair by sophomore year', 13, 18, 15, 40, 'l']]],
    ['Profile', [['Uploaded a résumé', 14, 20, 14, 38, 'l'], ['Profile 80%+ complete', 19, 29, 12, 31, 'l'], ['Has a profile photo', 23, 39, 7, 19, 'l'], ['Added links (LinkedIn, portfolio)', 12, 21, 16, 37, 'e'], ['Wrote an About section', 25, 48, 5, 11, 'n'], ['Shows GPA', 12, 24, 17, 35, 'n'], ['Shows work authorization', 9, 18, 20, 41, 'n']]],
    ['Preferences', [['Open to relocating', 16, 26, 14, 34, 'l'], ['Listed specific target roles', 17, 30, 13, 30, 'e']]]
  ];
  const CONF = { s: 'Strong', l: 'Likely', e: 'Early signal', n: 'No clear difference' };
  const lift = r => (r[1] / r[2]) / (r[3] / r[4]);
  const fmtLift = r => r[5] === 'n' ? '—' : lift(r).toFixed(1) + '×';
  const people = (a, b) => Array.from({ length: Math.min(b, 30) }, (_, k) => `<i class="fa-solid fa-user ${k < Math.round(a * Math.min(b, 30) / b) ? 'on' : ''}"></i>`).join('');
  let open = null, showAll = false;

  const css = document.createElement('style');
  css.textContent = `
  .ui-sample{display:flex;gap:10px;align-items:center;background:#fff7e6;color:#7a5a12;border-radius:12px;padding:10px 14px;font-size:.88rem;font-weight:600;margin:0 0 16px}
  .ui-top{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0 0 20px}
  .ui-tc{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px;display:grid;gap:6px}.ui-tc .cat{font-size:.76rem;font-weight:800;color:var(--mut);text-transform:uppercase;letter-spacing:.06em}
  .ui-lift{font-size:2.2rem;font-weight:900;color:var(--g);line-height:1;letter-spacing:-.02em}.ui-lift small{font-size:.9rem;color:var(--mut);font-weight:700;letter-spacing:0}.ui-tc strong{font-size:1rem}
  .ui-stages{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
  .ui-stage{background:#fff;border:1px solid var(--line);border-radius:18px;overflow:hidden;display:flex;flex-direction:column}
  .ui-sh{display:flex;align-items:center;gap:12px;padding:14px 16px;border-bottom:1px solid #eef1ee}.ui-sh>i{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;background:#e8f1e6;color:var(--g);font-size:1rem}
  .ui-sh strong{display:block;font-size:1.05rem}.ui-sh small{color:var(--mut);font-size:.8rem}.ui-step{margin-left:auto;font-size:.72rem;font-weight:900;color:var(--mut)}
  .ui-r{display:grid;grid-template-columns:minmax(0,1fr) 120px 62px 18px;gap:12px;align-items:center;padding:12px 16px;border-bottom:1px solid #f0f3ef;cursor:pointer}.ui-r:hover,.ui-r.open{background:#f8fbf7}
  .ui-r .nm{font-weight:700;font-size:.92rem}.ui-r .cf{font-size:.72rem;font-weight:800;padding:2px 8px;border-radius:999px;display:inline-block;margin-top:4px}
  .cf.s{background:#e8f1e6;color:#1d5c37}.cf.l{background:#fff4d6;color:#8a6a10}.cf.e{background:#eef1ee;color:#5d6f65}.cf.n{background:#f2f4f2;color:#8a968f}
  .ui-cmp{display:grid;gap:4px}.ui-ln{display:grid;grid-template-columns:1fr 44px;gap:6px;align-items:center;font-size:.72rem;color:var(--mut)}.ui-tr{height:8px;border-radius:4px;background:#eef2ee;overflow:hidden}.ui-tr i{display:block;height:100%;border-radius:4px;background:#1d6a4a}.ui-tr.base i{background:#c4cfc6}
  .ui-x{font-size:1.15rem;font-weight:900;color:var(--g);text-align:right}.ui-x.n{color:#a3b2a8}
  .ui-chev{color:#a3b2a8;font-size:.8rem;transition:transform .15s}.ui-r.open .ui-chev{transform:rotate(90deg)}
  .ui-det{padding:4px 16px 16px;background:#f8fbf7;border-bottom:1px solid #f0f3ef}
  .ui-pp{display:grid;grid-template-columns:62px 1fr auto;gap:8px;align-items:center;font-size:.78rem;color:var(--mut);margin:6px 0}.ui-pp span.p{display:flex;flex-wrap:wrap;gap:2px}.ui-pp i{color:#cfd8d1;font-size:.9rem}.ui-pp i.on{color:var(--g)}
  .ui-tell{margin-top:10px;background:#fff;border:1px solid #e3e8e0;border-radius:10px;padding:10px 12px;font-size:.88rem}.ui-tell b{color:var(--g)}
  .ui-prog{margin-top:auto;display:flex;gap:8px;align-items:center;padding:11px 16px;background:#f4f8f2;font-size:.82rem;font-weight:700;color:#1d5c37}
  .ui-all{margin-top:20px}.ui-allbtn{display:flex;align-items:center;gap:8px;border:1px solid var(--line);background:#fff;border-radius:12px;padding:11px 16px;font-weight:800;color:var(--g);cursor:pointer;width:100%;justify-content:center}
  .ui-cat{margin-top:12px;background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden}.ui-cat h3{margin:0;padding:12px 16px;font-size:.98rem;border-bottom:1px solid #eef1ee;background:#fafcf9}
  .ui-cat .ui-r{cursor:default}.ui-cat .ui-r:hover{background:none}
  @media(max-width:900px){.ui-top{grid-template-columns:minmax(0,1fr)}.ui-stages{grid-template-columns:minmax(0,1fr)}.ui-r{grid-template-columns:minmax(0,1fr) 92px 54px 14px;gap:8px}}`;
  document.head.appendChild(css);

  const row = (r, id, expandable) => `<div class="ui-r ${open === id ? 'open' : ''}" ${expandable ? `data-k="${id}"` : ''}>
      <span><span class="nm">${esc(r[0])}</span><br><span class="cf ${r[5]}">${CONF[r[5]]}</span></span>
      <span class="ui-cmp"><span class="ui-ln"><span class="ui-tr"><i style="width:${Math.round(100 * r[1] / r[2])}%"></i></span><span>${r[1]} of ${r[2]}</span></span><span class="ui-ln"><span class="ui-tr base"><i style="width:${Math.round(100 * r[3] / r[4])}%"></i></span><span>${r[3]} of ${r[4]}</span></span></span>
      <span class="ui-x ${r[5] === 'n' ? 'n' : ''}">${fmtLift(r)}</span>${expandable ? '<i class="fa-solid fa-chevron-right ui-chev"></i>' : '<span></span>'}</div>`;

  function render(body) {
    const top = STAGES.flatMap(s => s.rows.map(r => ({ r, s }))).sort((a, b) => lift(b.r) - lift(a.r)).slice(0, 3);
    body.innerHTML = (SAMPLE ? '<div class="ui-sample"><i class="fa-solid fa-circle-info"></i>Sample data for demonstration. Real findings fill in automatically as students and employers use TapID.</div>' : '')
      + `<div class="ui-top">${top.map(({ r, s }) => `<div class="ui-tc"><span class="cat">${esc(s.name)}</span><div class="ui-lift">${fmtLift(r)} <small>more likely</small></div><strong>${esc(r[0])}</strong></div>`).join('')}</div>`
      + `<div class="ui-stages">${STAGES.map((s, si) => `<section class="ui-stage"><div class="ui-sh"><i class="fa-solid ${s.icon}"></i><span><strong>${esc(s.name)}</strong><small>Students more likely to get an interview</small></span><span class="ui-step">${si + 1} / 4</span></div>
        ${s.rows.map((r, ri) => { const id = `${s.key}-${ri}`; return row(r, id, true) + (open === id ? `<div class="ui-det"><div class="ui-pp"><span>With</span><span class="p">${people(r[1], r[2])}</span><span>${r[1]} of ${r[2]}</span></div><div class="ui-pp"><span>Without</span><span class="p">${people(r[3], r[4])}</span><span>${r[3]} of ${r[4]}</span></div><div class="ui-tell"><b>What to tell students:</b> ${esc(r[6])}</div></div>` : ''); }).join('')}
        <div class="ui-prog"><i class="fa-solid fa-arrow-right"></i>${esc(s.program)}</div></section>`).join('')}</div>`
      + `<div class="ui-all"><button type="button" class="ui-allbtn" id="uiAll">${showAll ? 'Hide' : 'See'} all factors <i class="fa-solid fa-chevron-${showAll ? 'up' : 'down'}"></i></button>
        ${showAll ? ALL.map(([cat, rows]) => `<div class="ui-cat"><h3>${esc(cat)}</h3>${[...rows].sort((a, b) => (a[5] === 'n') - (b[5] === 'n') || lift(b) - lift(a)).map(r => row(r, '', false)).join('')}</div>`).join('') : ''}</div>`;
    body.querySelectorAll('[data-k]').forEach(el => el.onclick = () => { open = open === el.dataset.k ? null : el.dataset.k; render(body); });
    $('uiAll').onclick = () => { showAll = !showAll; render(body); };
  }

  UW.start({ title: 'Insights', noYear: SAMPLE, actions: '<button type="button" class="btn btn-secondary" id="uwPrint"><i class="fa-solid fa-print"></i> Print / PDF</button>', render });
})();
