/* TapID university Insights: what separates students who land interviews, organized by when career
   services can step in (before / at / after the fair, over four years), each tied to a program.
   Real data from university_insight_factors; a finding is hidden until 5+ students are in each group. */
(function () {
  'use strict';
  const { $, esc } = UW;
  // key -> [finding, what to tell students]. Numbers come from university_insight_factors (real data).
  const DEFS = {
    resume: ['Uploaded a résumé before connecting', 'Upload a résumé before every fair; recruiters open it right after tapping.'],
    profile: ['Finished 8+ of 9 profile steps', 'Finish the setup checklist so recruiters have something to remember you by.'],
    four: ['Talked to 4+ employers at one fair', 'Plan 4–6 booths before the fair.'],
    hour: ['Connected in the first hour', 'Arrive early, while recruiters are fresh and lines are short.'],
    twofairs: ['Attended 2+ fairs', 'Come back each term; recruiters remember repeat faces.'],
    reply: ['Replied to employers within a day', 'Turn on notifications and answer employer messages the same day.'],
    note: ['Connection request included a note', 'When requesting to connect, add one line reminding them where you met.'],
    request: ['Sent a connection request', 'Reach out to employers you missed at the fair.'],
    intern: ['Had an internship', 'Start the internship search in sophomore year.'],
    work: ['Has any work experience', 'List part-time and campus jobs; they count.'],
    early: ['First career fair by sophomore year', 'Go to a fair in your first or second year, even just to practice.'],
    leader: ['Holds a leadership role', 'Take on one leadership role in a club or project team by junior year.'],
    projects: ['Shows 2+ projects', 'Add class and club projects with what you did and what came of it.'],
    cert: ['Has a certification', 'Add certifications such as EIT, OSHA or software credentials.'],
    photo: ['Has a profile photo', 'Add a clear headshot.'],
    links: ['Added links (LinkedIn, portfolio)', 'Add LinkedIn or a portfolio link.']
  };
  const STAGE_DEFS = [
    { key: 'before', name: 'Before the fair', sub: 'Getting ready', icon: 'fa-file-lines', program: 'Résumé clinic · profile check-ins', keys: ['resume', 'profile'] },
    { key: 'at', name: 'At the fair', sub: 'Making connections', icon: 'fa-people-group', program: 'Fair prep workshop', keys: ['four', 'hour'] },
    { key: 'after', name: 'After the fair', sub: 'Following up', icon: 'fa-reply', program: 'Follow-up workshop · reminder emails', keys: ['reply', 'request'] },
    { key: 'years', name: 'Over four years', sub: 'Building experience', icon: 'fa-road', program: 'Four-year career guide · Freshman Focus', keys: ['intern', 'early', 'leader'] }
  ];
  const ALL_DEFS = [['Experience', ['intern', 'leader', 'projects', 'cert', 'work']], ['Follow-up', ['reply', 'request']], ['Career fair', ['four', 'twofairs', 'hour']], ['Timing', ['early']], ['Profile', ['resume', 'profile', 'photo', 'links']]];
  let F = null, X = null, loadedFor = null, loadErr = null, allMajors = false;
  // [finding, with interview, with total, without interview, without total, confidence, tell]; null when a group is too small to show
  const mk = k => { const v = F && F.factors ? F.factors[k] : null; if (!v) return null; const p1 = v[0] / v[1], p2 = v[2] / v[3], pp = (v[0] + v[2]) / (v[1] + v[3]), se = Math.sqrt(pp * (1 - pp) * (1 / v[1] + 1 / v[3])), z = se ? Math.abs(p1 - p2) / se : 0; /* two-proportion z-test */ const c = z >= 2.58 ? 's' : z >= 1.96 ? 'l' : z >= 1.44 ? 'e' : 'n'; return [DEFS[k][0], v[0], v[1], v[2], v[3], c, DEFS[k][1]]; };
  const CONF = { s: 'Strong evidence', l: 'Likely', e: 'Early signal', n: 'No clear difference' };
  const CONF_TIP = { s: 'A gap this size would show up by luck less than 1 time in 100', l: 'A gap this size would show up by luck less than 1 time in 20', e: 'Could be real, but a gap this size shows up by luck up to about 1 time in 7. Watch it as more students join', n: 'The gap is small enough to be luck with this many students' };
  const pc = (a, b) => Math.round(100 * a / b);
  // "Had an internship" -> "had an internship"; "Profile 80%+ complete" -> "had a profile 80%+ complete"
  const verb = name => { const n = name.charAt(0).toLowerCase() + name.slice(1); return /^(had|has|finished|replied|talked|uploaded|connected|holds|sent|wrote|shows|added|attended|listed|open)/.test(n) ? n.replace(/^holds/, 'held').replace(/^has /, 'had ').replace(/^shows/, 'showed').replace(/^open to/, 'were open to') : n.startsWith('first career fair') ? 'went to their ' + n : n.startsWith('connection request') ? 'sent a ' + n.replace('connection request included', 'connection request with') : 'had a ' + n; };
  const lift = r => (r[1] / r[2]) / (r[3] / r[4]);
  const less = r => lift(r) < 1;
  const fmtLift = r => { const L = less(r) ? 1 / lift(r) : lift(r); return isFinite(L) ? L.toFixed(1) + '×' : '—'; };
  const people = (a, b) => Array.from({ length: Math.min(b, 30) }, (_, k) => `<i class="fa-solid fa-user ${k < Math.round(a * Math.min(b, 30) / b) ? 'on' : ''}"></i>`).join('');
  let open = null, showAll = false;

  const css = document.createElement('style');
  css.textContent = `
  .ui-intro{margin:-6px 0 14px;color:var(--mut);font-size:.95rem;max-width:760px}.ui-intro b{color:var(--ink)}.ui-sub{color:var(--mut);font-size:.84rem}.ui-key{margin-left:auto;font-size:.72rem;font-weight:800;color:var(--mut);text-transform:uppercase;letter-spacing:.05em}
  .ui-sample{display:flex;gap:10px;align-items:center;background:#fff7e6;color:#7a5a12;border-radius:12px;padding:10px 14px;font-size:.88rem;font-weight:600;margin:0 0 16px}
  .ui-top{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0 0 20px}
  .ui-tc{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px;display:grid;gap:6px}.ui-tc .cat{font-size:.76rem;font-weight:800;color:var(--mut);text-transform:uppercase;letter-spacing:.06em}
  .ui-lift{font-size:2rem;font-weight:900;color:var(--g);line-height:1;letter-spacing:-.02em}.ui-lift small{font-size:.9rem;color:var(--mut);font-weight:700;letter-spacing:0}.ui-tc strong{font-size:1rem}
  .ui-stages{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
  .ui-stage{background:#fff;border:1px solid var(--line);border-radius:18px;overflow:hidden;display:flex;flex-direction:column}
  .ui-sh{display:flex;align-items:center;gap:12px;padding:14px 16px;border-bottom:1px solid #eef1ee}.ui-sh>i{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;background:#e8f1e6;color:var(--g);font-size:1rem}
  .ui-sh strong{display:block;font-size:1.05rem}.ui-sh small{color:var(--mut);font-size:.8rem}.ui-step{margin-left:auto;font-size:.72rem;font-weight:900;color:var(--mut)}
  .ui-r{display:grid;grid-template-columns:minmax(0,1fr) 190px 78px 14px;gap:12px;align-items:center;padding:12px 16px;border-bottom:1px solid #f0f3ef;cursor:pointer}.ui-r:hover,.ui-r.open{background:#f8fbf7}
  .ui-r .nm{display:block;font-weight:700;font-size:.92rem}.ui-r .cf{font-size:.7rem;font-weight:800;padding:2px 8px;border-radius:999px;display:inline-block;margin-top:4px;cursor:help}
  .cf.s{background:#e8f1e6;color:#1d5c37}.cf.l{background:#fff4d6;color:#8a6a10}.cf.e{background:#eef1ee;color:#5d6f65}.cf.n{background:#f2f4f2;color:#8a968f}
  .ui-cmp{display:grid;gap:4px}.ui-ln{display:grid;grid-template-columns:52px 1fr 34px;gap:6px;align-items:center;font-size:.74rem;color:var(--mut)}.ui-ln .lb{font-weight:700}.ui-ln b{color:var(--g);text-align:right}.ui-ln>span:last-child{text-align:right}.ui-tr{height:8px;border-radius:4px;background:#eef2ee;overflow:hidden}.ui-tr i{display:block;height:100%;border-radius:4px;background:#1d6a4a}.ui-tr.base i{background:#c4cfc6}
  .ui-x{font-size:1.15rem;font-weight:900;color:var(--g);text-align:right;line-height:1.1}.ui-x small{display:block;font-size:.66rem;font-weight:700;color:var(--mut)}.ui-x.n{color:#a3b2a8}
  .ui-chev{color:#a3b2a8;font-size:.8rem;transition:transform .15s}.ui-r.open .ui-chev{transform:rotate(90deg)}
  .ui-det{padding:4px 16px 16px;background:#f8fbf7;border-bottom:1px solid #f0f3ef}
  .ui-pp{display:grid;grid-template-columns:62px 1fr auto;gap:8px;align-items:center;font-size:.78rem;color:var(--mut);margin:6px 0}.ui-pp span.p{display:flex;flex-wrap:wrap;gap:2px}.ui-pp i{color:#cfd8d1;font-size:.9rem}.ui-pp i.on{color:var(--g)}
  .ui-tell{margin-top:10px;background:#fff;border:1px solid #e3e8e0;border-radius:10px;padding:10px 12px;font-size:.88rem}.ui-tell b{color:var(--g)}
  .ui-prog{margin-top:auto;display:grid;gap:1px;padding:11px 16px;background:#f4f8f2;font-size:.84rem;color:#1d5c37}.ui-prog span{font-size:.7rem;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:#5d7a66}
  .ui-all{margin-top:20px}.ui-allbtn{display:flex;align-items:center;gap:8px;border:1px solid var(--line);background:#fff;border-radius:12px;padding:11px 16px;font-weight:800;color:var(--g);cursor:pointer;width:100%;justify-content:center}
  .ui-cat{margin-top:12px;background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden}.ui-cat h3{margin:0;padding:12px 16px;font-size:.98rem;border-bottom:1px solid #eef1ee;background:#fafcf9}
  .ui-cat .ui-r{cursor:default}.ui-cat .ui-r:hover{background:none}
  @media(max-width:900px){.ui-top{grid-template-columns:minmax(0,1fr)}.ui-stages{grid-template-columns:minmax(0,1fr)}.ui-r{grid-template-columns:minmax(0,1fr) 128px 62px 12px;gap:8px}.ui-ln{grid-template-columns:40px 1fr 30px}}`;
  css.textContent += `
  .ui-jump{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 4px}.ui-jump a{border:1px solid var(--line);background:#fff;border-radius:999px;padding:7px 14px;font-weight:800;font-size:.84rem;color:var(--g);text-decoration:none}.ui-jump a:hover{border-color:#a9c3b0}
  .ui-sec{margin:26px 0 12px;scroll-margin-top:16px}.ui-sec h2{margin:0;font-size:1.25rem}.ui-sec p{margin:4px 0 0;color:var(--mut);font-size:.9rem;max-width:820px}
  .ui-three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:start}.ui-stack{display:grid;gap:16px}
  .ui-three .ui-sh{align-items:flex-start}.ui-three .ui-key{display:none}.ui-three .ui-r{padding-left:16px;padding-right:16px;gap:10px}.ui-three .ui-r .nm{font-size:.88rem}
  @media(max-width:1150px){.ui-three{grid-template-columns:minmax(0,1fr)}}
  .ui-x.n{font-size:.86rem;white-space:nowrap}.ui-top{grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}
  @media print{.ui-jump{display:none}}`;
  document.head.appendChild(css);

  const row = (r, id, expandable) => `<div class="ui-r ${open === id ? 'open' : ''}" ${expandable ? `data-k="${id}"` : ''}>
      <span><span class="nm">${esc(r[0])}</span><span class="cf ${r[5]}" title="${CONF_TIP[r[5]]}">${CONF[r[5]]}</span></span>
      <span class="ui-cmp"><span class="ui-ln"><span class="lb">Did this</span><span class="ui-tr"><i style="width:${pc(r[1], r[2])}%"></i></span><b>${pc(r[1], r[2])}%</b></span><span class="ui-ln"><span class="lb">Didn't</span><span class="ui-tr base"><i style="width:${pc(r[3], r[4])}%"></i></span><span>${pc(r[3], r[4])}%</span></span></span>
      <span class="ui-x ${r[5] === 'n' ? 'n' : ''}">${r[5] === 'n' ? 'Not clear' : `${fmtLift(r)}<small>${less(r) ? 'less likely' : 'more likely'}</small>`}</span>${expandable ? '<i class="fa-solid fa-chevron-right ui-chev"></i>' : '<span></span>'}</div>`;

  const missing = k => `<div class="ui-r" style="cursor:default"><span><span class="nm">${esc(DEFS[k][0])}</span><span class="cf n">Not enough students yet</span></span><span class="ui-sub" style="grid-column:2 / -1">Shown once at least ${F?.min_group || 5} students did this and ${F?.min_group || 5} didn't.</span></div>`;
  const G3 = 'cursor:default;grid-template-columns:118px minmax(0,1fr) auto';
  const bandRows = (list, min, what) => (list || []).map(b => b.n == null
    ? `<div class="ui-r" style="${G3}"><span class="nm">${esc(b.band)}</span><span class="ui-sub">Shown once ${min} ${what} are in this group.</span><span></span></div>`
    : `<div class="ui-r" style="${G3}"><span class="nm">${esc(b.band)}</span><span class="ui-tr" style="height:10px"><i style="width:${pc(b.iv, b.n)}%"></i></span><span style="text-align:right"><b style="color:var(--g);font-size:1.05rem">${pc(b.iv, b.n)}%</b> <span class="ui-sub">${b.iv} of ${b.n}</span></span></div>`).join('');
  const card = (icon, title, sub, key, body, foot) => `<section class="ui-stage"><div class="ui-sh"><i class="fa-solid ${icon}"></i><span><strong>${title}</strong><small>${sub}</small></span>${key ? `<span class="ui-key">${key}</span>` : ''}</div>${body}${foot ? `<div class="ui-prog"><span>${foot[0]}</span><strong>${foot[1]}</strong></div>` : ''}</section>`;
  const tbl = (heads, rows) => `<div style="overflow-x:auto"><table class="uw-table" style="width:100%;border-collapse:collapse;font-size:.9rem"><thead><tr>${heads.map((h, i) => `<th style="text-align:${i ? 'right' : 'left'};padding:10px 16px;font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--mut);border-bottom:1px solid #eef1ee">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td style="text-align:${i ? 'right' : 'left'};padding:10px 16px;border-bottom:1px solid #f0f3ef;${i ? '' : 'font-weight:700'}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const sec = (id, title, sub) => `<div class="ui-sec" id="${id}"><h2>${title}</h2><p>${sub}</p></div>`;
  const share = (a, b) => b ? `${pc(a, b)}% <span class="ui-sub">${a}</span>` : '—';
  function participationCard() {
    if (!X || !(X.participation || []).length) return '';
    const R = X.has_roster;
    const rows = X.participation.map(p => [esc(p.college), R ? fmtN(p.roster) : null, R ? share(p.joined, p.total) : fmtN(p.joined), share(p.card, R ? p.total : p.joined), share(p.connected, R ? p.total : p.joined)].filter(c => c !== null));
    return card('fa-building-columns', 'Participation by college', R ? 'Of the students on your roster, how many joined, activated a card and connected with an employer' : 'Students on TapID, and how many activated a card and connected with an employer', '',
      tbl(R ? ['College', 'On roster', 'Joined TapID', 'Card activated', 'Connected'] : ['College', 'On TapID', 'Card activated', 'Connected'], rows),
      R ? null : ['To see reach', 'Import your student roster under Administration. Each college will then show what share of its students joined.']);
  }
  const fmtN = n => Number(n || 0).toLocaleString();
  function boothCard() { return X && X.booths ? card('fa-people-group', 'Employers talked to at one fair', 'Counted at each student’s busiest fair', 'Got an interview', bandRows(X.booths, X.min_group, 'students'), ['How Career Services can help', 'Fair prep workshop: plan which booths to visit']) : ''; }
  function followCard() {
    if (!X || !X.followup) return '';
    const never = X.followup.find(b => /never/i.test(b.band)), rows = X.followup.filter(b => b !== never);
    return card('fa-stopwatch', 'How fast the employer followed up', 'Connections at least a week old, by when the employer first made contact', 'Led to an interview', bandRows(rows, X.min_group, 'connections'),
      ['What this is for', `Shows whether quick follow-up goes with more interviews.${never && never.n ? ` ${fmtN(never.n)} more connections were never contacted by the employer.` : ''} See follow-through by employer on the Employers page.`]);
  }
  function majorsCard() {
    if (!X || !(X.majors || []).length) return '';
    const per = m => m.employers ? m.students / m.employers : Infinity;
    const list = [...X.majors].sort((a, b) => per(b) - per(a) || b.students - a.students), shown = allMajors ? list : list.slice(0, 8);
    return card('fa-scale-balanced', 'Students and employers by major', 'Most students per recruiting employer first: where students have the fewest employers to talk to', '',
      tbl(['Major', 'Students', 'Connected', 'Employers recruiting', 'Students per employer'], shown.map(m => [esc(m.major), fmtN(m.students), share(m.connected, m.students), m.employers ? fmtN(m.employers) : '<span style="color:#b4442f;font-weight:700">None</span>', m.employers ? `<b>${(m.students / m.employers).toFixed(1)}</b>` : '<span class="ui-sub">—</span>']))
      + (list.length > 8 ? `<button type="button" class="ui-allbtn" id="uiMajors" style="border-top:1px solid #eef1ee">${allMajors ? 'Show fewer majors' : `Show all ${list.length} majors`}</button>` : ''),
      ['How to read this', 'Employers recruiting comes from the majors each employer lists on its company profile.']);
  }
  function payCard() {
    if (!X || !(X.pay || []).length) return '';
    return card('fa-dollar-sign', 'Offered salary by college', 'Average yearly salary on offers sent through TapID', '',
      tbl(['College', 'Offers with salary', 'Average'], X.pay.map(p => [esc(p.college), p.offers == null ? '<span class="ui-sub">Fewer than ' + X.min_group + '</span>' : fmtN(p.offers), p.avg == null ? '<span class="ui-sub">Shown at ' + X.min_group + ' offers</span>' : '$' + fmtN(p.avg)])), null);
  }
  function gpaCard() {
    const g = F.gpa || [], rep = F.gpa_reported || 0, min = F.min_group || 5;
    const rows = g.map(b => b.n == null
      ? `<div class="ui-r" style="cursor:default;grid-template-columns:118px minmax(0,1fr) auto"><span class="nm">${esc(b.band)}</span><span class="ui-sub">Shown once ${min} students are in this range.</span><span></span></div>`
      : `<div class="ui-r" style="cursor:default;grid-template-columns:118px minmax(0,1fr) auto"><span class="nm">${esc(b.band)}</span><span class="ui-tr" style="height:10px"><i style="width:${pc(b.iv, b.n)}%"></i></span><span style="text-align:right"><b style="color:var(--g);font-size:1.05rem">${pc(b.iv, b.n)}%</b> <span class="ui-sub">${b.iv} of ${b.n}</span></span></div>`).join('');
    return `<section class="ui-stage"><div class="ui-sh"><i class="fa-solid fa-graduation-cap"></i><span><strong>GPA</strong><small>Share of students in each range who got an interview</small></span><span class="ui-key">Got an interview</span></div>
      ${rows}
      <div class="ui-prog"><span>How to read this</span><strong>${rep} of ${F.students} students entered a GPA. It is self-reported and optional, so students with a lower GPA are more likely to leave it blank. No individual GPA is ever shown here.</strong></div></section>`;
  }
  async function load() {
    const all = UW.year === 'all', [a, b] = all ? [null, null] : UW.range();
    const { data, error } = await tapid.client.rpc('university_insight_factors', { p_from: a ? a.toISOString() : null, p_to: b ? b.toISOString() : null });
    loadErr = error ? (error.message || 'Insights could not be loaded.') : null; F = error ? null : data;
    X = null;
    if (!error) { try { const x = await tapid.client.rpc('university_insight_extras', { p_from: a ? a.toISOString() : null, p_to: b ? b.toISOString() : null }); if (!x.error) X = x.data; } catch (_) { } }
    loadedFor = UW.year;
  }
  function render(body) {
    if (loadedFor !== UW.year) { body.innerHTML = '<div class="uw-empty">Working out the findings…</div>'; load().then(() => render(body)); return; }
    if (loadErr || !F) { body.innerHTML = `<div class="uw-empty">${esc(loadErr || 'Insights could not be loaded.')}</div>`; return; }
    const STAGES = STAGE_DEFS.map(s => ({ ...s, items: s.keys.map(k => ({ k, r: mk(k) })) }));
    const shown = STAGES.flatMap(s => s.items.filter(x => x.r).map(x => ({ r: x.r, s })));
    const top = shown.filter(x => (x.r[5] === 's' || x.r[5] === 'l') && isFinite(lift(x.r)) && lift(x.r) > 1).sort((a, b) => lift(b.r) - lift(a.r)).slice(0, 3);
    body.innerHTML = `<p class="ui-intro">What students who got <b>interviews</b> had in common. Each finding compares students who did something with students who didn't, and shows what share of each group got an interview.</p>`
      + `<div class="ui-sample" style="background:#eef5ef;color:#1d5c37"><i class="fa-solid fa-circle-info"></i><span>Based on ${F.students} ${F.students === 1 ? 'student' : 'students'} with at least one employer connection ${UW.year === 'all' ? 'so far' : 'in ' + esc(UW.yearText())}; ${F.interviewed} got an interview. A finding appears once at least ${F.min_group} students are in each group. These show what goes together, not what causes it.</span></div>`
      + `<nav class="ui-jump" aria-label="On this page"><a href="#ui-a">What goes with interviews</a><a href="#ui-b">A closer look</a><a href="#ui-c">Who is taking part</a></nav>`
      + sec('ui-a', 'What goes with getting an interview', top.length ? 'The clearest findings first, then every finding by stage. Click a row to see the students behind it and what to tell students.' : 'Every finding by stage. Click a row to see the students behind it and what to tell students.')
      + (top.length ? `<div class="ui-top">${top.map(({ r, s }) => `<div class="ui-tc"><span class="cat">${esc(s.name)}</span><div class="ui-lift">${fmtLift(r)}</div><strong>Students who ${esc(verb(r[0]))} were ${fmtLift(r)} more likely to get an interview</strong><span class="ui-sub">${pc(r[1], r[2])}% got one, vs ${pc(r[3], r[4])}% of students who didn't</span></div>`).join('')}</div>` : '')
      + `<div class="ui-stages">${STAGES.map(s => `<section class="ui-stage"><div class="ui-sh"><i class="fa-solid ${s.icon}"></i><span><strong>${esc(s.name)}</strong><small>${esc(s.sub)}</small></span><span class="ui-key">Got an interview</span></div>
        ${s.items.map(({ k, r }) => { if (!r) return missing(k); const id = `${s.key}-${k}`; return row(r, id, true) + (open === id ? `<div class="ui-det"><div class="ui-pp"><span>Did this</span><span class="p">${people(r[1], r[2])}</span><span>${r[1]} of ${r[2]} got an interview</span></div><div class="ui-pp"><span>Didn't</span><span class="p">${people(r[3], r[4])}</span><span>${r[3]} of ${r[4]} got an interview</span></div><div class="ui-tell"><b>What to tell students:</b> ${esc(r[6])}</div></div>` : ''); }).join('')}
        <div class="ui-prog"><span>How Career Services can help</span><strong>${esc(s.program)}</strong></div></section>`).join('')}</div>`
      + sec('ui-b', 'A closer look', 'Three questions broken into ranges: how many employers a student talked to, how fast employers followed up, and GPA.')
      + `<div class="ui-three">${boothCard()}${followCard()}${gpaCard()}</div>`
      + sec('ui-c', 'Who is taking part', 'How far TapID has reached in each college, and which majors have the fewest employers recruiting them.')
      + `<div class="ui-stack">${participationCard()}${majorsCard()}</div>`
      + `<div class="ui-all"><button type="button" class="ui-allbtn" id="uiAll">${showAll ? 'Hide' : 'See'} everything we measure <i class="fa-solid fa-chevron-${showAll ? 'up' : 'down'}"></i></button>
        ${showAll ? ALL_DEFS.map(([cat, keys]) => { const have = keys.map(k => ({ k, r: mk(k) })); return `<div class="ui-cat"><h3>${esc(cat)}</h3>${have.filter(x => x.r).sort((a, b) => (a.r[5] === 'n') - (b.r[5] === 'n') || lift(b.r) - lift(a.r)).map(x => row(x.r, '', false)).join('')}${have.filter(x => !x.r).map(x => missing(x.k)).join('')}</div>`; }).join('') : ''}</div>`;
    body.querySelectorAll('[data-k]').forEach(el => el.onclick = () => { open = open === el.dataset.k ? null : el.dataset.k; render(body); });
    $('uiAll').onclick = () => { showAll = !showAll; render(body); };
    const mj = $('uiMajors'); if (mj) mj.onclick = () => { allMajors = !allMajors; render(body); };
  }

  UW.start({ title: 'Insights', actions: '<button type="button" class="btn btn-secondary" id="uwPrint"><i class="fa-solid fa-print"></i> Print / PDF</button>', render });
})();
