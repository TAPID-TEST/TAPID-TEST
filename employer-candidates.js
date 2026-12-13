/* TapID employer Candidates: one page for every saved student.
   Search, filters (fair, major, year, stage, rating, looking for, start date, location, GPA, work authorization, owner),
   sorting, list or board view, bulk actions, side-by-side compare, owner assignment and CSV export.
   Loaded after employer-dashboard.html's main script and employer-pipeline.js; reuses their globals. */
(function () {
  'use strict';
  const COLS = [['connected', 'New'], ['contacted', 'Contacted'], ['interview', 'Interviewing'], ['offer', 'Offer'], ['hired', 'Hired'], ['passed', 'Closed']];
  const colOf = s => (['accepted_offer', 'job', 'internship'].includes(s) ? 'hired' : s === 'follow_up' ? 'connected' : s === 'screening' ? 'contacted' : s || 'connected');
  const STAGE_LABEL = Object.fromEntries(COLS);
  const RATING = { strong: 'Strong', maybe: 'Maybe', not_fit: 'Not a fit' };
  const AUTH = { authorized_no_sponsorship: 'Authorized, no sponsorship', will_need_sponsorship: 'Needs sponsorship', prefer_not_to_say: 'Prefer not to say' };
  const sec = document.querySelector('[data-section="students"]');
  if (!sec) return;

  const st = { q: '', mode: 'filter', view: 'list', sort: 'newest', f: {}, selected: new Set() };
  let facts = new Map(), team = [], contacts = new Map(), factsLoaded = false;
  const e = v => String(v ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
  const P = c => profiles.get(c.student_user_id) || {};
  const nameOf = c => [P(c).first_name, P(c).last_name].filter(Boolean).join(' ') || 'Student';
  const F = c => facts.get(c.student_user_id) || {};
  const monthYear = v => v ? new Date(v + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : '';
  const shortDay = v => v ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + 'T12:00:00' : v).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
  const fairOf = c => c.event_name && c.event_name !== 'Direct connection' ? c.event_name : 'Direct connection';

  /* ---------- shell ---------- */
  const legacy = document.createElement('div'); legacy.hidden = true; legacy.id = 'candLegacy';
  [...sec.children].forEach(ch => { if (!ch.classList.contains('section-head') && !ch.classList.contains('em-back')) legacy.appendChild(ch); });
  sec.appendChild(legacy);
  const head = sec.querySelector('.section-head h2'); if (head) head.textContent = 'Candidates';
  const root = document.createElement('div'); root.id = 'cand'; sec.insertBefore(root, legacy);
  root.innerHTML = `
  <div id="candFilterUi">
    <div class="cand-fairs" id="candFairs" aria-label="Career fair"></div>
    <div class="cand-searchrow"><label class="candidate-search-wrap"><i class="fa-solid fa-magnifying-glass"></i><textarea id="candQ" rows="1" aria-label="Search candidates" placeholder="Describe who you need, or type a name, major or skill"></textarea><button type="button" class="cand-ask" id="candAskBtn"><span>Find best fit</span></button></label><button type="button" class="cand-filter-toggle" id="candFilterToggle"><i class="fa-solid fa-sliders"></i> <span>Filters</span></button></div>
    <div class="cand-stages" id="candStages" role="tablist"></div>
    <div class="cand-filters cand-basic">
      <select data-f="fair" hidden style="display:none"><option value="">All fairs</option></select>
      <select data-f="major"><option value="">All majors</option></select>
      <select data-f="year"><option value="">All grad years</option></select>
      <select data-f="rating"><option value="">Any rating</option><option value="strong">Strong</option><option value="maybe">Maybe</option><option value="not_fit">Not a fit</option><option value="none">Not rated</option></select>
      <button type="button" class="cand-more-btn" id="candMoreBtn">More filters</button>
      <button type="button" class="linkish cand-clear" id="candClear" hidden>Clear all</button>
    </div>
    <div class="cand-filters cand-more" id="candMore" hidden>
      <select data-f="type"><option value="">Looking for: any</option><option>Internship</option><option>Full-time</option><option>Co-op</option><option>Part-time</option></select>
      <label class="cand-inline">Available by <input type="month" data-f="startBy"></label>
      <select data-f="relocate"><option value="">Relocation: any</option><option value="yes">Open to relocating</option></select>
      <input data-f="location" type="text" placeholder="Preferred location contains…">
      <select data-f="gpa"><option value="">GPA: any</option><option value="3.5">3.5+</option><option value="3.0">3.0+</option><option value="2.5">2.5+</option></select>
      <select data-f="auth"><option value="">Work authorization: any</option><option value="authorized_no_sponsorship">No sponsorship needed</option><option value="will_need_sponsorship">Needs sponsorship</option></select>
      <select data-f="owner"><option value="">Any owner</option><option value="me">Assigned to me</option><option value="none">Unassigned</option></select>
      <label class="cand-inline"><input type="checkbox" data-f="fav"> Favorites only</label>
    </div>
  </div>
  <div id="candRequests" hidden><p class="subtle" style="margin:14px 0 10px">Students who asked to connect. They only join your candidates if you accept.</p></div>
  <div id="candDescribe" hidden></div>
  <div id="candFit" hidden aria-live="polite"></div>
  <div id="candFair"></div>
  <div class="cand-bar">
    <label class="cand-all"><input type="checkbox" id="candAll"> <span id="candCount">0 students</span></label>
    <div class="cand-bar-right">
      <select id="candSort"><option value="newest">Newest first</option><option value="rating">Best rated</option><option value="stage">By stage</option><option value="name">Name A–Z</option><option value="start">Earliest start</option></select>
      <div class="cand-view" role="group"><button type="button" data-view="list" class="on" title="List"><i class="fa-solid fa-list"></i></button><button type="button" data-view="board" title="Board"><i class="fa-solid fa-table-columns"></i></button></div>
      <button type="button" class="btn btn-secondary" id="candExport"><i class="fa-solid fa-file-arrow-down"></i><span> Export CSV</span></button>
    </div>
  </div>
  <div id="candBulk" class="cand-bulk" hidden>
    <strong id="candSelCount">0 selected</strong>
    <button type="button" data-bulk="contacted">Mark contacted</button>
    <button type="button" data-bulk="message">Message</button>
    <button type="button" data-bulk="assign">Assign</button>
    <button type="button" data-bulk="compare">Compare</button>
    <button type="button" data-bulk="export">Export</button>
    <button type="button" data-bulk="pass" class="danger">Not moving forward</button>
    <button type="button" data-bulk="clear" class="ghost">Clear</button>
  </div>
  <div id="candList" class="cand-list"></div>
  <div id="candBoardWrap" hidden></div>
  <dialog id="candDialog" class="dialog-card cand-dialog"><div class="section-head"><div><h2 id="candDlgTitle"></h2><p id="candDlgSub" class="subtle"></p></div><button type="button" class="icon-btn" data-close>×</button></div><div id="candDlgBody"></div><div id="candDlgMsg" class="message" hidden></div><div class="dialog-actions" id="candDlgActions"></div></dialog>`;

  const $c = id => document.getElementById(id);
  const dlg = $c('candDialog');
  dlg.querySelector('[data-close]').onclick = () => dlg.close();

  /* ---------- data ---------- */
  async function loadExtras() {
    try {
      const [fr, tr] = await Promise.all([tapid.client.rpc('employer_candidate_facts'), tapid.client.rpc('employer_company_team')]);
      facts = new Map((fr.data || []).map(r => [r.student_user_id, r])); team = tr.data || [];
      const ids = [...new Set(connections.map(c => c.student_user_id))];
      if (ids.length) { const pc = await tapid.client.from('public_contacts').select('*').in('user_id', ids); if (!pc.error) contacts = new Map((pc.data || []).map(r => [r.user_id, r])); }
    } catch (_) { }
    factsLoaded = true; fillOptions(); render();
  }
  function fillOptions() {
    const set = (sel, vals) => { const cur = sel.value; const first = sel.options[0].outerHTML; sel.innerHTML = first + vals.map(v => `<option value="${e(v)}">${e(v)}</option>`).join(''); sel.value = vals.includes(cur) ? cur : ''; };
    set(root.querySelector('[data-f=fair]'), [...new Set(connections.map(fairOf))].sort());
    set(root.querySelector('[data-f=major]'), [...new Set(connections.map(c => P(c).major).filter(Boolean))].sort());
    set(root.querySelector('[data-f=year]'), [...new Set(connections.map(c => P(c).graduation_year).filter(Boolean).map(String))].sort());
    const own = root.querySelector('[data-f=owner]'); const keep = own.value;
    own.innerHTML = '<option value="">Any owner</option><option value="me">Assigned to me</option><option value="none">Unassigned</option>' + team.filter(t => !t.is_me).map(t => `<option value="${e(t.user_id)}">${e(t.recruiter_name)}</option>`).join('');
    own.value = keep;
  }

  const REQ = '__requests';
  { // The old Connection Requests page now lives here as a tab.
    const box = $c('candRequests'), rl = document.getElementById('requestList'), re = document.getElementById('requestEmpty'), rb = document.getElementById('requestBadge');
    if (rl) box.appendChild(rl); if (re) box.appendChild(re);
    if (rb) new MutationObserver(() => { if (st.mode === 'filter') render(); }).observe(rb, { childList: true, characterData: true, subtree: true });
    window.tapidCandidates = { showRequests() { st.f.fair = REQ; st.fairInit = true; render(); }, showAll() { if (st.f.fair === REQ) { st.f.fair = ''; render(); } } };
  }

  /* ---------- filtering ---------- */
  function matches(c) {
    const p = P(c), f = F(c), x = st.f;
    if (x.fair && fairOf(c) !== x.fair) return false;
    if (x.stage === 'fav') { if (!favorites.has(c.student_user_id) || colOf(c.candidate_status) === 'passed') return false; }
    else if (x.stage && colOf(c.candidate_status) !== x.stage) return false;
    if (!x.stage && !st.withClosed && colOf(c.candidate_status) === 'passed') return false;
    if (x.rating && (x.rating === 'none' ? c.rating : c.rating !== x.rating)) return false;
    if (x.type && !(f.opportunity_types || []).some(t => t.toLowerCase() === x.type.toLowerCase())) return false;
    if (x.major && p.major !== x.major) return false;
    if (x.year && String(p.graduation_year) !== x.year) return false;
    if (x.startBy && !(f.available_start_date && f.available_start_date.slice(0, 7) <= x.startBy)) return false;
    if (x.relocate === 'yes' && !f.willing_to_relocate) return false;
    if (x.location && !(f.preferred_locations || []).join(' ').toLowerCase().includes(x.location.toLowerCase())) return false;
    if (x.gpa && !(f.gpa != null && Number(f.gpa) >= Number(x.gpa))) return false;
    if (x.auth && f.work_authorization !== x.auth) return false;
    if (x.owner === 'me' && c.owner_user_id !== user.id) return false;
    if (x.owner === 'none' && c.owner_user_id) return false;
    if (x.owner && !['me', 'none'].includes(x.owner) && c.owner_user_id !== x.owner) return false;
    if (x.fav && !favorites.has(c.student_user_id)) return false;
    if (st.q && !st.qDesc) {
      const sk = (skills.get(c.student_user_id) || []).map(s => s.name || s).join(' ');
      const hay = [nameOf(c), p.major, p.school, c.event_name, c.private_notes, sk, (f.desired_roles || []).join(' '), (f.preferred_locations || []).join(' ')].join(' ').toLowerCase();
      if (!st.q.split(/\s+/).every(w => hay.includes(w))) return false;
    }
    return true;
  }
  function sorted(list) {
    const r = { strong: 0, maybe: 1, not_fit: 3 }, so = Object.fromEntries(COLS.map(([k], i) => [k, i]));
    return [...list].sort((a, b) => st.sort === 'name' ? nameOf(a).localeCompare(nameOf(b))
      : st.sort === 'rating' ? ((r[a.rating] ?? 2) - (r[b.rating] ?? 2)) || (new Date(b.connected_at) - new Date(a.connected_at))
        : st.sort === 'stage' ? (so[colOf(b.candidate_status)] - so[colOf(a.candidate_status)])
          : st.sort === 'start' ? String(F(a).available_start_date || '9999').localeCompare(String(F(b).available_start_date || '9999'))
            : new Date(b.connected_at) - new Date(a.connected_at));
  }
  /* One row per student. A student met at two fairs (or saved and also accepted) has two
     connections; show the furthest-along one and list every place you met them. */
  const RANKS = { passed: 0, connected: 1, contacted: 2, interview: 4, offer: 5, hired: 6 };
  // On a tie, keep the record that holds your team's work (rating, notes, owner, reminder), else the original one.
  const weight = c => (c.rating ? 1 : 0) + (c.private_notes ? 1 : 0) + (c.owner_user_id ? 1 : 0) + (c.next_follow_up_at ? 1 : 0);
  function onePerStudent(list) {
    const by = new Map();
    for (const c of list) {
      const cur = by.get(c.student_user_id);
      const better = !cur || RANKS[colOf(c.candidate_status)] > RANKS[colOf(cur.candidate_status)]
        || (RANKS[colOf(c.candidate_status)] === RANKS[colOf(cur.candidate_status)] && weight(c) > weight(cur))
        || (RANKS[colOf(c.candidate_status)] === RANKS[colOf(cur.candidate_status)] && weight(c) === weight(cur) && new Date(c.connected_at) < new Date(cur.connected_at));
      if (better) by.set(c.student_user_id, c);
    }
    return [...by.values()];
  }
  const sourcesOf = c => [...new Set(connections.filter(x => x.student_user_id === c.student_user_id).map(fairOf))];
  const studentTotal = () => new Set(connections.map(c => c.student_user_id)).size;
  // Candidates still in play (not closed), which is what the tabs and the list count.
  const inPlayTotal = () => new Set(connections.filter(c => colOf(c.candidate_status) !== 'passed').map(c => c.student_user_id)).size;
  const visible = () => sorted(onePerStudent(connections.filter(matches)));

  /* ---------- render ---------- */
  function ownerName(id) { if (!id) return ''; const t = team.find(x => x.user_id === id); return t ? (t.is_me ? 'You' : t.recruiter_name) : 'Teammate'; }
  function row(c) {
    const p = P(c), f = F(c), sel = st.selected.has(c.id);
    const types = (f.opportunity_types || []).filter(t => !/network/i.test(t));
    const tags = [types[0], f.available_start_date ? 'From ' + monthYear(f.available_start_date) : '', f.willing_to_relocate ? 'Will relocate' : ''].filter(Boolean).slice(0, 2);
    const stage = colOf(c.candidate_status);
    const when = c.candidate_status === 'interview' && c.interview_at ? `Interview ${shortDay(c.interview_at)}` : c.candidate_status === 'offer' && c.offer_deadline ? `Decide by ${shortDay(c.offer_deadline)}` : '';
    const src = sourcesOf(c).join(' · ') + (c.owner_user_id ? ' · ' + ownerName(c.owner_user_id) : '');
    return `<div class="cand-row ${sel ? 'sel' : ''}" data-id="${c.id}">
      <label class="cand-check" aria-label="Select ${e(nameOf(c))}"><input type="checkbox" ${sel ? 'checked' : ''} data-sel="${c.id}"></label>
      <button type="button" class="cand-main" data-open="${c.id}">
        <span class="connection-avatar">${e((p.first_name || '?')[0])}</span>
        <span class="cand-who"><strong>${e(nameOf(c))}${favorites.has(c.student_user_id) ? ' <i class="fa-solid fa-star cand-fav"></i>' : ''}${c.rating ? ` <span class="pipe-chip ${e(c.rating)}">${e(RATING[c.rating])}</span>` : ''}</strong>
          <small>${e([p.major, p.graduation_year ? 'Class of ' + p.graduation_year : p.school_year].filter(Boolean).join(' · '))}</small></span>
        <span class="cand-tags">${tags.map(t => `<span class="cand-chip soft">${e(t)}</span>`).join('')}</span>
        <span class="cand-src"><small title="${e(src)}">${e(src)}</small>${when ? `<small>${e(when)}</small>` : ''}</span>
        <span class="cand-stage s-${stage}">${e(STAGE_LABEL[stage])}</span>
      </button></div>`;
  }
  function renderStages() {
    const keep = st.f.stage; st.f.stage = ''; st.withClosed = true;
    const base = onePerStudent(connections.filter(matches)); st.f.stage = keep; st.withClosed = false;
    const n = k => base.filter(c => colOf(c.candidate_status) === k).length;
    st.closedCount = n('passed');
    const favN = base.filter(c => favorites.has(c.student_user_id) && colOf(c.candidate_status) !== 'passed').length;
    const tabs = [['', 'All', base.length - st.closedCount], ...COLS.map(([k, l]) => k === 'contacted' ? ['fav', 'Favorites', favN] : [k, l, n(k)])];
    $c('candStages').innerHTML = tabs.map(([k, l, v]) => `<button type="button" role="tab" data-stage="${k}" class="${(keep || '') === k ? 'on' : ''}${v ? '' : ' zero'}">${e(l)} <b class="${k === 'connected' && v ? 'hot' : ''}">${v}</b></button>`).join('');
  }
  // Where you met comes first: one tab per fair or event, newest first, then everyone.
  function renderFairs() {
    const latest = new Map();
    connections.forEach(c => { const f = fairOf(c), t = new Date(c.connected_at).getTime(); if (!latest.has(f) || t > latest.get(f)) latest.set(f, t); });
    const fairs = [...latest.keys()].sort((a, b) => (a === 'Direct connection') - (b === 'Direct connection') || latest.get(b) - latest.get(a));
    if (!st.fairInit && connections.length) { st.fairInit = true; if (fairs.length > 1 && !st.f.fair) st.f.fair = fairs[0]; }
    const inPlay = list => new Set(list.filter(c => colOf(c.candidate_status) !== 'passed').map(c => c.student_user_id)).size;
    const reqN = parseInt(document.getElementById('requestBadge')?.textContent, 10) || 0;
    const tabs = fairs.length > 1 ? [...fairs.map(f => [f, f === 'Direct connection' ? 'Direct connections' : f, inPlay(connections.filter(c => fairOf(c) === f))]), ['', 'All candidates', inPlay(connections)]] : (reqN || st.f.fair === REQ ? [['', 'All candidates', inPlay(connections)]] : []);
    if (reqN || st.f.fair === REQ) tabs.unshift([REQ, 'Requests', reqN, true]);
    const newN = connections.filter(c => colOf(c.candidate_status) === 'connected').length, navN = reqN + newN; const navCount = document.getElementById('candReqCount'); if (navCount) { navCount.hidden = !navN; navCount.textContent = navN; navCount.title = `${newN} new ${newN === 1 ? 'candidate' : 'candidates'}${reqN ? ` · ${reqN} ${reqN === 1 ? 'request' : 'requests'} to connect` : ''}`; }
    const box = $c('candFairs'); box.hidden = !tabs.length;
    const cur = st.f.fair || '';
    box.innerHTML = `<label class="cand-fairlabel" for="candFairSel"><i class="fa-solid fa-calendar-days"></i> Career fair</label>
      <select id="candFairSel" class="cand-fairsel" aria-label="Select a career fair">${tabs.filter(t => t[0] !== REQ).map(([k, l, v]) => `<option value="${e(k)}"${cur === k ? ' selected' : ''}>${e(l)} (${v})</option>`).join('')}${cur === REQ ? '<option value="' + REQ + '" selected>Requests to connect</option>' : ''}</select>
      ${reqN || cur === REQ ? `<button type="button" data-fair="${REQ}" class="cand-reqbtn${cur === REQ ? ' on' : ''}">Requests to connect${reqN ? `<b class="hot">${reqN}</b>` : ''}</button>` : ''}`;
    const sel = root.querySelector('[data-f=fair]'); if (sel) sel.value = st.f.fair || '';
  }
  function fairSummary(list) {
    const box = $c('candFair');
    if (!st.f.fair) { box.innerHTML = ''; return; }
    const all = connections.filter(c => fairOf(c) === st.f.fair);
    const n = k => all.filter(c => colOf(c.candidate_status) === k).length;
    const contacted = all.filter(c => c.first_contacted_at || !['connected', 'follow_up'].includes(c.candidate_status)).length;
    box.innerHTML = `<div class="cand-fair"><div><span class="eyebrow">Fair results</span><strong>${e(st.f.fair)}</strong></div>
      <div class="cand-fair-stats"><span><b>${all.length}</b>saved</span><span><b>${contacted}</b>contacted</span><span><b>${n('interview') + n('offer') + n('hired')}</b>interviewed</span><span><b>${n('offer') + n('hired')}</b>offers</span><span><b>${n('hired')}</b>hired</span><span><b>${all.length ? Math.round(contacted / all.length * 100) : 0}%</b>followed up</span></div></div>`;
  }
  function render() {
    if (st.mode !== 'filter') return;
    renderFairs();
    { // Requests tab: people asking to connect, shown in place of the list.
      const req = st.f.fair === REQ; $c('candRequests').hidden = !req;
      [root.querySelector('.cand-searchrow'), $c('candStages'), root.querySelector('.cand-basic'), $c('candMore'), $c('candFair'), root.querySelector('.cand-bar'), $c('candBulk'), $c('candList'), $c('candBoardWrap')].forEach(el => { if (el) el.style.display = req ? 'none' : ''; });
      if (req) return;
    }
    const list = visible();
    [...st.selected].forEach(id => { if (!connections.some(c => c.id === id)) st.selected.delete(id); });
    { const rc = document.getElementById('studentBadge'); if (rc) rc.textContent = String(inPlayTotal()); const hu = document.getElementById('homeUpcoming'); if (hu) { hu.textContent = String(inPlayTotal()); const lab = hu.nextElementSibling; if (lab) lab.textContent = inPlayTotal() === 1 ? 'Candidate' : 'Candidates'; } }
    { const total = st.f.stage === 'passed' ? st.closedCount || list.length : inPlayTotal(); $c('candCount').textContent = `${list.length} ${list.length === 1 ? 'student' : 'students'}${list.length !== total ? ` of ${total}` : ''}`; }
    $c('candAll').checked = list.length > 0 && list.every(c => st.selected.has(c.id));
    $c('candBulk').hidden = !st.selected.size; $c('candSelCount').textContent = `${st.selected.size} selected`;
    fairSummary(list); renderStages();
    { const hint = $c('candClosedHint'); if (hint) hint.remove(); }
    $c('candClear').hidden = !(Object.entries(st.f).some(([k, v]) => k !== 'stage' && k !== 'fair' && v) || st.q);
    const active = Object.values(st.f).filter(Boolean).length + (st.q ? 1 : 0);
    { const n = Object.values(st.f).filter(Boolean).length; $c('candFilterToggle').querySelector('span').textContent = n ? `Filters (${n})` : 'Filters'; }
    $c('candMoreBtn').textContent = $c('candMore').hidden ? `More filters${countMore() ? ` (${countMore()})` : ''}` : 'Fewer filters';
    if (st.view === 'board') {
      $c('candList').hidden = true; const wrap = $c('candBoardWrap'); wrap.hidden = false;
      const board = $c('pipeline'); if (board && board.parentElement !== wrap) wrap.appendChild(board);
      const all = connections; try { connections = list; renderPipeline(); } finally { connections = all; }
      return;
    }
    $c('candBoardWrap').hidden = true; $c('candList').hidden = false;
    $c('candList').innerHTML = list.length ? list.map(row).join('') : `<div class="inline-empty">${connections.length ? (active ? 'No students match these filters. <button type="button" class="linkish" id="candReset">Clear filters</button>' : 'No students yet.') : 'No students yet. Save students from their TapID profile at a fair, or accept their requests.'}</div>`;
    const reset = $c('candReset'); if (reset) reset.onclick = clearFilters;
    if (!st.f.stage && st.closedCount) $c('candList').insertAdjacentHTML('beforeend', `<div id="candClosedHint" class="cand-closed-hint"><button type="button" class="linkish" data-stage-jump="passed">Show closed (${st.closedCount})</button></div>`);
  }
  function countMore() { return ['rating', 'type', 'startBy', 'relocate', 'location', 'gpa', 'auth', 'owner', 'fav'].filter(k => st.f[k]).length; }
  function clearFilters() { st.f = {}; st.q = ''; st.qDesc = false; root.querySelectorAll('[data-f]').forEach(el => el.type === 'checkbox' ? (el.checked = false) : (el.value = '')); $c('candQ').value = ''; render(); }

  /* ---------- events ---------- */
  const hayOf = c => { const p = P(c), f = F(c); return [nameOf(c), p.major, p.school, c.event_name, c.private_notes, (skills.get(c.student_user_id) || []).map(s => s.name || s).join(' '), (f.desired_roles || []).join(' '), (f.preferred_locations || []).join(' ')].join(' ').toLowerCase(); };
  document.addEventListener('tapid:favorites', () => render());
  const syncAskW = () => { const b = $c('candAskBtn'), w = b && b.getBoundingClientRect().width; if (w) root.style.setProperty('--askw', Math.round(w) + 8 + 'px'); };
  addEventListener('resize', syncAskW); requestAnimationFrame(syncAskW); setTimeout(syncAskW, 400);
  const setQ = v => { st.q = v.trim().toLowerCase(); const w = st.q.split(/\s+/).filter(Boolean); st.qDesc = w.length >= 4 && !connections.some(c => { const h = hayOf(c); return w.every(x => h.includes(x)); }); };
  $c('candQ').addEventListener('input', ev => { setQ(ev.target.value); render(); });
  root.querySelectorAll('[data-f]').forEach(el => el.addEventListener(el.tagName === 'INPUT' && el.type === 'text' ? 'input' : 'change', () => { st.f[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; render(); }));
  $c('candFilterToggle').onclick = () => { root.classList.toggle('show-filters'); };
  $c('candStages').addEventListener('click', ev => { const b = ev.target.closest('[data-stage]'); if (!b) return; st.f.stage = b.dataset.stage; render(); });
  $c('candClear').onclick = () => { const keep = st.f.stage, kf = st.f.fair; clearFilters(); st.f.stage = keep; st.f.fair = kf; render(); };
  /* ---------- best-fit search: answers appear where the list is; clearing the search brings the list back ---------- */
  let fitGen = 0;
  const clearFit = () => { fitGen++; st.fit = null; root.classList.remove('fit-on'); const b = $c('candFit'); b.hidden = true; b.innerHTML = ''; $c('candQ').value = ''; setQ(''); sizeQ(); render(); };
  const sizeQ = () => { const q = $c('candQ'); if (!q) return; q.style.height = ''; if (q.value) { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 196) + 'px'; } };
  function drawFit() {
    const f = st.fit, box = $c('candFit'); if (!f) return;
    root.classList.add('fit-on'); box.hidden = false;
    const d = f.data || {}, rows = d.results || [], n = rows.length, labels = (d.criteria || []).map(c => c.label);
    const full = labels.length && d.mode !== 'any' && Number.isInteger(d.full_matches) ? Math.min(d.full_matches, n) : n, partial = n > 0 && full < n;
    const title = f.busy ? 'Searching the students you met…' : f.error ? 'The search could not finish' : d.clarification ? 'One more detail needed' : !n ? 'No students match yet' : partial ? (full ? `${full} ${full === 1 ? 'student meets' : 'students meet'} every requirement` : 'No one meets every requirement') : `${n} ${n === 1 ? 'student matches' : 'students match'}`;
    const note = f.error ? f.error : f.busy ? '' : (d.clarification || !n) ? (d.assistant_message || '') : '';
    const card = r => {
      const c = connections.find(x => x.student_user_id === r.student_id), p = c ? P(c) : {}, nm = r.name || (c && nameOf(c)) || 'Student';
      const fallback = (r.matches || []).length ? 'Based on their profile, ' + nm.split(' ')[0] + ' shows: ' + r.matches.map(m => m.label).join(', ') + '.' : (r.explanation || '');
      const text = f.sum && f.sum[r.student_id] ? f.sum[r.student_id].replace(/\[NAME\]/g, nm.split(' ')[0]) : f.sumDone ? fallback : '';
      const crit = (r.matches || []).map(m => `<li class="ok"><i class="fa-solid fa-check"></i>${e(m.label)}</li>`).join('') + (r.missing_criteria || []).map(l => `<li class="no"><i class="fa-solid fa-xmark"></i>${e(l)}<small>not met</small></li>`).join('');
      return `<article class="fit-card${(r.missing_criteria || []).length ? ' fit-partial' : ''}"><div class="fit-top"><span class="fit-rank">${e(r.position)}</span><span class="connection-avatar">${e(nm[0])}</span><span class="fit-who"><strong>${e(nm)}</strong><small>${e([r.major || p.major, p.graduation_year ? 'Class of ' + p.graduation_year : r.year, c ? fairOf(c) : ''].filter(Boolean).join(' · '))}</small></span>${c ? `<button type="button" class="btn btn-secondary" data-fit-open="${c.id}">Open</button>` : ''}</div><p class="fit-why">${text ? e(text) : '<span class="fit-wait">Writing why this student matches…</span>'}</p>${crit ? `<ul class="fit-crit">${crit}</ul>` : ''}</article>`;
    };
    const scope = !f.busy && !f.error && !d.clarification && labels.length && Number.isInteger(d.searched) && d.searched > 0 ? `Checked all ${d.searched} ${d.searched === 1 ? 'student' : 'students'} you met${d.screened && Number.isInteger(d.compared) && d.compared < d.searched ? `, then read the ${d.compared} closest profiles in full` : ''}.` : '';
    const looked = !f.busy && !f.error && labels.length ? `<div class="fit-looked"><span>Looked for</span>${labels.map(l => `<b>${e(l)}</b>`).join('')}</div>` : '';
    const list = partial ? rows.slice(0, full).map(card).join('') + `<div class="fit-divider"><strong>Next closest</strong><span>${n - full} ${n - full === 1 ? 'student who meets' : 'students who meet'} most of what you asked for</span></div>` + rows.slice(full).map(card).join('') : rows.map(card).join('');
    box.innerHTML = `<div class="fit-head"><div><h3>${e(title)}</h3>${scope ? `<p class="fit-scope">${e(scope)}</p>` : ''}<p class="subtle">For “${e(f.q)}”</p>${note ? `<p class="fit-note">${e(note)}</p>` : ''}</div><button type="button" class="btn btn-secondary" id="fitClear">Clear search</button></div>${looked}${f.busy ? '<div class="fit-busy"><i></i><i></i><i></i></div>' : ''}<div class="fit-list">${list}</div>`;
  }
  $c('candFit').addEventListener('click', ev => {
    if (ev.target.closest('#fitClear')) { clearFit(); return; }
    const o = ev.target.closest('[data-fit-open]'); if (o) { const c = connections.find(x => x.id === Number(o.dataset.fitOpen)); if (c) openCandidate(c); }
  });
  $c('candQ').addEventListener('input', ev => { sizeQ(); if (st.fit && !ev.target.value.trim()) clearFit(); });
  window.addEventListener('resize', sizeQ);
  const runBestFit = async () => {
    const q = $c('candQ').value.trim();
    if (q.length < 8) { const h = root.querySelector('.cand-searchrow .candidate-search-wrap'); h.classList.add('flash'); setTimeout(() => h.classList.remove('flash'), 1600); $c('candQ').focus(); return; }
    const mine = ++fitGen; st.fit = { q, busy: true }; drawFit();
    try {
      const body = { query: q, follow_up: false, filter_overrides: [], history: [], previous_ids: [] };
      let r = await tapid.client.functions.invoke('search-students', { body });
      const st1 = r.error && r.error.context && r.error.context.status;
      if (r.error && (!st1 || st1 === 404 || st1 >= 500)) { const r2 = await tapid.client.functions.invoke('search-student-experience', { body }); if (!r2.error) r = r2; }
      if (r.error) { let msg = 'Search is unavailable right now. Try again in a moment.'; try { const d = await r.error.context?.json(); if (d?.error && !/api key|openai|secret|deploy|supabase|function/i.test(d.error)) msg = d.error; } catch (_) {} throw new Error(msg); }
      if (mine !== fitGen) return;
      const data = r.data; if (!data || !Array.isArray(data.results)) throw new Error('Unexpected search response. Try again.');
      const labels = (data.criteria || []).map(c => c.label);
      st.fit = { q, data, sum: null, sumDone: !data.results.length || !labels.length }; drawFit();
      if (!st.fit.sumDone) {
        let sum = {};
        try { const s = await tapid.client.functions.invoke('summarize-search-matches', { body: { query: q, criteria: labels, mode: data.mode, students: data.results.slice(0, 10).map(x => ({ id: x.student_id, met: (x.matches || []).map(m => m.label), missing: x.missing_criteria || [] })) } }); if (!s.error && s.data && s.data.summaries) sum = s.data.summaries; } catch (_) {}
        if (mine !== fitGen) return; st.fit.sum = sum; st.fit.sumDone = true; drawFit();
      }
    } catch (x) { if (mine === fitGen) { st.fit = { q, error: x.message || 'Search could not finish.' }; drawFit(); } }
  };
  $c('candAskBtn').onclick = runBestFit;
  $c('candQ').addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); runBestFit(); } });
  $c('candMoreBtn').onclick = () => { $c('candMore').hidden = !$c('candMore').hidden; render(); };
  $c('candSort').onchange = ev => { st.sort = ev.target.value; render(); };
  root.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { st.view = b.dataset.view; root.querySelectorAll('[data-view]').forEach(x => x.classList.toggle('on', x === b)); render(); });
  $c('candFairs').addEventListener('click', ev => { const b = ev.target.closest('[data-fair]'); if (!b) return; st.f.fair = b.dataset.fair; st.selected.clear(); render(); });
  $c('candFairs').addEventListener('change', ev => { if (ev.target.id !== 'candFairSel') return; st.f.fair = ev.target.value; st.selected.clear(); render(); });
  let toastTimer;
  function toast(text, undo) {
    let t = document.getElementById('candToast');
    if (!t) { t = document.createElement('div'); t.id = 'candToast'; t.className = 'cand-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = `<span>${e(text)}</span>${undo ? '<button type="button">Undo</button>' : ''}`; t.hidden = false;
    if (undo) t.querySelector('button').onclick = async () => { t.hidden = true; try { await undo(); } catch (x) { toast(x.message || 'Could not undo.'); } };
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 8000);
  }
  async function quickPass(c, btn) {
    const stage = colOf(c.candidate_status), name = nameOf(c);
    // Later stages get the reason prompt; early ones are one click with Undo.
    if ((stage === 'interview' && c.candidate_status === 'interview') || stage === 'offer') { if (window.tapidHiring) window.tapidHiring.open('pass', { id: c.id, name }); return; }
    const prev = c.candidate_status === 'follow_up' ? 'connected' : c.candidate_status;
    btn.disabled = true;
    try {
      await act(c, 'pass', { reason: 'Removed from the list' }); await refresh();
      toast(`${name} moved to Closed.`, async () => { await act(c, 'move', { stage: prev, reason: 'Undo' }); await refresh(); });
    } catch (x) { btn.disabled = false; toast(x.message || 'Could not update.'); }
  }
  $c('candList').addEventListener('click', ev => {
    const j = ev.target.closest('[data-stage-jump]'); if (j) { st.f.stage = j.dataset.stageJump; render(); return; }
    const q = ev.target.closest('[data-quickpass]'); if (q) { const c = connections.find(x => x.id === Number(q.dataset.quickpass)); if (c) quickPass(c, q); return; }
    const ro = ev.target.closest('[data-reopen]'); if (ro) { const c = connections.find(x => x.id === Number(ro.dataset.reopen)); if (c) { ro.disabled = true; act(c, 'move', { stage: 'connected', reason: 'Reopened' }).then(() => refresh()).then(() => toast(`${nameOf(c)} is back in New.`)).catch(x => { ro.disabled = false; toast(x.message || 'Could not reopen.'); }); } return; }
    const s = ev.target.closest('[data-sel]'); if (s) { const id = Number(s.dataset.sel); s.checked ? st.selected.add(id) : st.selected.delete(id); render(); return; }
    const o = ev.target.closest('[data-open]'); if (o) { const c = connections.find(x => x.id === Number(o.dataset.open)); if (c) openCandidate(c); }
  });
  $c('candAll').onchange = ev => { visible().forEach(c => ev.target.checked ? st.selected.add(c.id) : st.selected.delete(c.id)); render(); };
  $c('candExport').onclick = () => exportCsv(st.selected.size ? connections.filter(c => st.selected.has(c.id)) : visible());
  $c('candBulk').addEventListener('click', ev => { const b = ev.target.closest('[data-bulk]'); if (b) bulk(b.dataset.bulk); });

  function setMode(m) {
    st.mode = m;
    const describe = $c('candDescribe'), isD = m === 'describe';
    $c('candFilterUi').hidden = isD; describe.hidden = !isD;
    ['candFair'].forEach(id => $c(id).hidden = isD);
    root.querySelector('.cand-bar').hidden = isD; $c('candList').hidden = isD; $c('candBoardWrap').hidden = isD || st.view !== 'board';
    if (isD) {
      if (!describe.childElementCount) {
        const ms = document.querySelector('[data-section="match"]');
        if (ms) [...ms.children].filter(ch => !ch.classList.contains('em-back') && !ch.classList.contains('candidate-match-heading')).forEach(ch => describe.appendChild(ch));
        const note = document.createElement('div'); note.className = 'cand-ask-head'; note.innerHTML = '<button type="button" class="linkish" id="candBack"><i class="fa-solid fa-arrow-left"></i> All candidates</button><p class="subtle">Describe the role in plain words. TapID reads the profiles of students you’ve saved and ranks who fits best, with the evidence behind each match.</p>'; describe.prepend(note);
        note.querySelector('#candBack').onclick = () => setMode('filter');
      }
      $c('candBulk').hidden = true;
    } else render();
  }

  /* ---------- export ---------- */
  function exportCsv(list) {
    if (!list.length) return;
    const site = 'https://tapidcard.com/profile.html?u=';
    const cols = ['Name', 'Email', 'Phone', 'Major', 'Graduation year', 'Year in school', 'Looking for', 'Roles', 'Available from', 'Preferred locations', 'Open to relocating', 'GPA', 'Work authorization', 'Stage', 'Rating', 'Owner', 'Career fair', 'Saved on', 'First contacted', 'Interview', 'Interview result', 'Offer', 'Offer deadline', 'Student response', 'Notes', 'TapID profile'];
    const q = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const rows = list.map(c => { const p = P(c), f = F(c), ct = contacts.get(c.student_user_id) || {};
      return [nameOf(c), ct.email || '', ct.phone || '', p.major, p.graduation_year, p.school_year, (f.opportunity_types || []).join('; '), (f.desired_roles || []).join('; '), f.available_start_date || '', (f.preferred_locations || []).join('; '), f.willing_to_relocate ? 'Yes' : '', f.gpa ?? '', AUTH[f.work_authorization] || '', STAGE_LABEL[colOf(c.candidate_status)], RATING[c.rating] || '', (team.find(t => t.user_id === c.owner_user_id) || {}).recruiter_name || '', sourcesOf(c).join('; '), (c.connected_at || '').slice(0, 10), (c.first_contacted_at || '').slice(0, 10), c.interview_at ? new Date(c.interview_at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '', c.interview_result || '', c.offer_type || '', c.offer_deadline || '', c.student_response || '', c.private_notes || '', p.username ? site + encodeURIComponent(p.username) : ''].map(q).join(','); });
    const blob = new Blob(['﻿' + [cols.join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `TapID-candidates-${(company?.name || 'export').replace(/[^a-z0-9]+/gi, '-')}-${new Date().toLocaleDateString('en-CA')}.csv`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- bulk ---------- */
  function openDlg(title, sub, body, actions) {
    $c('candDlgTitle').textContent = title; $c('candDlgSub').textContent = sub || ''; $c('candDlgBody').innerHTML = body;
    $c('candDlgMsg').hidden = true; $c('candDlgActions').innerHTML = actions; dlg.classList.toggle('wide', title.startsWith('Compare')); dlg.showModal();
  }
  const selList = () => connections.filter(c => st.selected.has(c.id));
  async function runAll(list, fn, done) {
    const btns = $c('candDlgActions').querySelectorAll('button'); btns.forEach(b => b.disabled = true);
    let ok = 0, fail = 0; for (const c of list) { try { await fn(c); ok++; } catch (_) { fail++; } }
    await refresh(); st.selected.clear(); render();
    tapid.setMessage($c('candDlgMsg'), `${done(ok)}${fail ? ` ${fail} could not be updated.` : ''}`, fail ? 'error' : 'success');
    $c('candDlgActions').innerHTML = '<button type="button" class="btn btn-primary" data-close2>Done</button>'; $c('candDlgActions').querySelector('[data-close2]').onclick = () => dlg.close();
  }
  const act = (c, action, data = {}) => tapid.client.rpc('employer_pipeline_action', { p_connection_id: c.id, p_action: action, p_data: data }).then(r => { if (r.error) throw r.error; });
  function bulk(kind) {
    const list = selList(); if (!list.length && kind !== 'clear') return;
    if (kind === 'clear') { st.selected.clear(); render(); return; }
    if (kind === 'export') return exportCsv(list);
    if (kind === 'contacted') {
      const todo = list.filter(c => ['connected', 'follow_up'].includes(c.candidate_status));
      openDlg('Mark as contacted', `${todo.length} of ${list.length} selected are still New.`, '<p>Use this after you have reached out outside TapID (email, phone, at the booth).</p>', `<button type="button" class="btn btn-primary" id="bGo" ${todo.length ? '' : 'disabled'}>Mark ${todo.length} contacted</button>`);
      $c('bGo').onclick = () => runAll(todo, c => act(c, 'contacted'), n => `${n} marked as contacted.`); return;
    }
    if (kind === 'pass') {
      openDlg('Not moving forward', `${list.length} selected`, '<label class="field"><span>Reason (private to your team)</span><select id="bReason"><option>Not the right fit for current roles</option><option>Role filled</option><option>Timing or graduation date</option><option>Location</option><option>Student withdrew</option><option>Other</option></select></label><p class="subtle">Students only see that the application is closed. Your reason stays private.</p>', '<button type="button" class="btn btn-secondary danger" id="bGo">Close these candidates</button>');
      $c('bGo').onclick = () => runAll(list, c => act(c, 'pass', { reason: $c('bReason').value }), n => `${n} closed.`); return;
    }
    if (kind === 'message') {
      openDlg('Message selected students', `${list.length} ${list.length === 1 ? 'student' : 'students'} · each gets their own private message`, '<label class="field"><span>Message</span><textarea id="bBody" rows="6" maxlength="2000">Hi {first}, thanks for stopping by our booth. </textarea></label><p class="subtle">{first} is replaced with each student’s first name.</p>', `<button type="button" class="btn btn-primary" id="bGo">Send ${list.length === 1 ? 'message' : list.length + ' messages'}</button>`);
      $c('bGo').onclick = () => { const body = $c('bBody').value.trim(); if (!body) return; runAll(list, c => tapid.client.from('connection_messages').insert({ student_user_id: c.student_user_id, company_id: company.id, sender_user_id: user.id, sender_role: 'employer', body: body.replace(/\{first\}/g, P(c).first_name || 'there') }).then(r => { if (r.error) throw r.error; }), n => `${n} ${n === 1 ? 'message' : 'messages'} sent.`); };
      return;
    }
    if (kind === 'assign') {
      openDlg('Assign an owner', `${list.length} selected`, `<label class="field"><span>Owner</span><select id="bOwner"><option value="">No owner</option>${team.map(t => `<option value="${e(t.user_id)}">${e(t.is_me ? t.recruiter_name + ' (you)' : t.recruiter_name)}</option>`).join('')}</select></label><p class="subtle">The owner is the recruiter responsible for next steps. Everyone on your team still sees the student.</p>`, '<button type="button" class="btn btn-primary" id="bGo">Assign</button>');
      $c('bOwner').value = user.id;
      $c('bGo').onclick = async () => { const owner = $c('bOwner').value || null; const r = await tapid.client.rpc('employer_assign_owner', { p_connection_ids: list.map(c => c.id), p_owner: owner }); if (r.error) { tapid.setMessage($c('candDlgMsg'), r.error.message, 'error'); return; } list.forEach(c => c.owner_user_id = owner); st.selected.clear(); render(); dlg.close(); };
      return;
    }
    if (kind === 'compare') {
      if (list.length < 2 || list.length > 4) { openDlg('Compare', '', '<p>Select 2 to 4 students to compare side by side.</p>', '<button type="button" class="btn btn-secondary" data-x>OK</button>'); $c('candDlgActions').querySelector('[data-x]').onclick = () => dlg.close(); return; }
      const rowsDef = [
        ['Major', c => P(c).major], ['Class of', c => P(c).graduation_year], ['Looking for', c => (F(c).opportunity_types || []).filter(t => !/network/i.test(t)).join(', ')], ['Roles', c => (F(c).desired_roles || []).join(', ')],
        ['Available', c => monthYear(F(c).available_start_date)], ['Locations', c => (F(c).preferred_locations || []).join(', ') + (F(c).willing_to_relocate ? ' · will relocate' : '')],
        ['GPA', c => F(c).gpa ?? ''], ['Work authorization', c => AUTH[F(c).work_authorization] || ''], ['Rating', c => RATING[c.rating] || ''], ['Stage', c => STAGE_LABEL[colOf(c.candidate_status)]],
        ['Top skills', c => (skills.get(c.student_user_id) || []).slice(0, 6).map(s => s.name || s).join(', ')], ['Career fair', fairOf], ['Your notes', c => c.private_notes || '']];
      const tbl = `<div class="cand-compare"><table><thead><tr><th></th>${list.map(c => `<th><button type="button" class="linkish" data-open-c="${c.id}">${e(nameOf(c))}</button></th>`).join('')}</tr></thead><tbody>${rowsDef.map(([l, fn]) => `<tr><th>${l}</th>${list.map(c => `<td>${e(fn(c) || '—')}</td>`).join('')}</tr>`).join('')}<tr><th>Profile</th>${list.map(c => P(c).username ? `<td><a href="profile.html?u=${encodeURIComponent(P(c).username)}" target="_blank" rel="noopener">Open TapID ↗</a></td>` : '<td>—</td>').join('')}</tr></tbody></table></div>`;
      openDlg(`Compare ${list.length} students`, 'Only details students chose to share are shown.', tbl, '<button type="button" class="btn btn-secondary" data-x>Close</button>');
      $c('candDlgActions').querySelector('[data-x]').onclick = () => dlg.close();
      $c('candDlgBody').querySelectorAll('[data-open-c]').forEach(b => b.onclick = () => { dlg.close(); openCandidate(connections.find(x => x.id === Number(b.dataset.openC))); });
    }
  }

  /* Home's "Follow up with all": open Candidates on those students, selected, with the message ready. */
  window.tapidFollowUp = ids => {
    show('students'); setMode('filter'); clearFilters();
    const list = connections.filter(c => ids.includes(c.id)); const fairs = [...new Set(list.map(fairOf))];
    if (fairs.length === 1) { st.f.fair = fairs[0]; root.querySelector('[data-f=fair]').value = fairs[0]; }
    st.f.stage = 'connected'; st.selected = new Set(list.map(c => c.id)); render(); bulk('message');
    const box = $c('bBody'), where = fairs.length === 1 && fairs[0] !== 'Direct connection' ? ` at ${fairs[0]}` : '';
    if (box) box.value = `Hi {first}, thanks for stopping by the ${company?.name || 'our'} booth${where}. I'd like to keep the conversation going. Are you free for a quick call this week?`;
  };

  /* ---------- wire into the dashboard ---------- */
  const baseRefresh = window.refresh;
  if (typeof baseRefresh === 'function') window.refresh = async function () { const r = await baseRefresh.apply(this, arguments); fillOptions(); render(); return r; };
  const baseFilter = window.filterStudents;
  window.filterStudents = function () { try { baseFilter && baseFilter.apply(this, arguments); } catch (_) { } render(); };
  /* Old pages now live inside Candidates. */
  document.addEventListener('click', ev => {
    const j = ev.target.closest('[data-jump],[data-target]'); if (!j) return;
    const t = j.dataset.jump || j.dataset.target;
    if (t === 'pipeline' || t === 'events' || t === 'match') {
      ev.preventDefault(); ev.stopImmediatePropagation(); show('students');
      if (t === 'pipeline') root.querySelector('[data-view=board]').click();
      if (t === 'match') setMode('describe'); else setMode('filter');
      if (t === 'events') { const fairs = [...new Set(connections.map(fairOf))].filter(x => x !== 'Direct connection'); if (fairs.length) { st.f.fair = fairs[0]; root.querySelector('[data-f=fair]').value = fairs[0]; render(); } }
    }
  }, true);
  ['pipeline', 'match', 'events'].forEach(t => document.querySelectorAll(`.dashboard-nav-item[data-target="${t}"]`).forEach(b => b.hidden = true));
  document.querySelectorAll('.dashboard-nav-item[data-target="students"] span').forEach(s => s.textContent = 'Candidates');
  if (/^#(pipeline|match|events)$/.test(location.hash)) setTimeout(() => { const t = location.hash.slice(1); document.body.dispatchEvent(new Event('noop')); show('students'); if (t === 'pipeline') root.querySelector('[data-view=board]').click(); if (t === 'match') setMode('describe'); }, 50);

  const css = document.createElement('style');
  css.textContent = `
  #cand [hidden]{display:none!important}
  .cand-ask{flex:none;display:inline-flex;align-items:center;gap:8px;border:0;border-radius:12px;padding:0 16px;font-weight:800;background:#15533a;color:#fff;cursor:pointer}.cand-ask:hover{background:#1d6a4a}
  .cand-fairs{display:flex;gap:8px;overflow-x:auto;margin:0 0 14px;scrollbar-width:none}.cand-fairs button{flex:none;display:flex;align-items:center;gap:8px;border:1px solid #dfe5e1;background:#fff;border-radius:12px;padding:10px 14px;font-weight:800;color:#33453b;cursor:pointer}.cand-fairs button.on{background:#15533a;border-color:#15533a;color:#fff}
  .cand-fairs b,.cand-stages button b{min-width:20px;height:20px;padding:0 6px;display:inline-grid;place-items:center;border-radius:999px;font-size:.72rem;font-weight:800;line-height:1}.cand-fairs b{background:#e7f1ea;color:#15533a}.cand-fairs button.on b{background:#fff;color:#15533a}.cand-fairs b.hot{background:#e5372b!important;color:#fff!important}
  .cand-stages button b.hot{background:#e5372b!important;color:#fff!important}
  .cand-x{flex:none;align-self:center;margin-right:10px;width:32px;height:32px;border-radius:50%;border:1px solid #dfe5e1;background:#fff;color:#7a8a80;cursor:pointer}.cand-x:hover{background:#fdeee4;border-color:#e9b9a0;color:#9a3412}
  .cand-closed-hint{text-align:center;padding:10px}.cand-next.sent{border-color:#e3d6a8;background:#fbf1d8;color:#7a5a0c}.cand-next.sent:hover{background:#f5e6bd;color:#7a5a0c}
  .cand-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:60;background:#17211d;color:#fff;border-radius:999px;padding:10px 16px;display:flex;gap:14px;align-items:center;font-size:.9rem;box-shadow:0 6px 24px rgba(0,0,0,.22)}.cand-toast[hidden]{display:none}.cand-toast button{border:0;background:none;color:#ffe08a;font-weight:800;cursor:pointer;padding:0}
  #candFilterUi{display:flex;flex-direction:column}#candFilterUi>.cand-fairs{order:1}#candFilterUi>.cand-searchrow{order:2}#candFilterUi>.cand-qhelp{order:3}#candFilterUi>.cand-basic{order:4}#candFilterUi>.cand-more{order:5}#candFilterUi>.cand-stages{order:6}.cand-qhelp{margin:8px 2px 12px;font-size:.84rem;color:#5d6f65;line-height:1.45;border-radius:8px;transition:background .3s}.cand-qhelp strong{color:#17211d}.cand-qhelp.flash{background:#fff3d6;padding:6px 8px}.cand-stages{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;margin:14px 0 6px;padding:2px}.cand-stages button.zero b{color:#b4c0b8!important}.cand-stages button.zero{color:#8a968f}@media(max-width:900px){.cand-stages{display:flex;overflow-x:auto;scrollbar-width:none}}.cand-stages button{flex:1 0 auto;min-width:92px;display:flex;flex-direction:column-reverse;align-items:flex-start;gap:2px;border:1px solid #dfe5e1;background:#fff;border-radius:14px;padding:10px 14px;font-weight:700;font-size:.86rem;color:#4c5e55;cursor:pointer;text-align:left}.cand-stages button:hover{border-color:#15533a}.cand-stages button b{margin:0!important;min-width:0!important;height:auto!important;padding:0!important;background:none!important;color:#17211d;font-size:1.45rem!important;font-weight:800;line-height:1.1;border-radius:0!important;display:block!important}.cand-stages button b.hot{color:#e5372b!important;background:none!important}.cand-stages button.on{background:#15533a;border-color:#15533a;color:#dfeee6}.cand-stages button.on b,.cand-stages button.on b.hot{color:#fff!important}.cand-fairs{align-items:center;flex-wrap:wrap}.cand-fairlabel{font-weight:800;color:#17211d;display:inline-flex;align-items:center;gap:8px;font-size:.95rem}.cand-fairlabel i{color:#15533a}.cand-fairsel{flex:1 1 260px;max-width:440px;min-height:46px;padding:0 14px;border:1.5px solid #15533a;border-radius:12px;background:#fff;font:inherit;font-weight:800;color:#15533a}.cand-reqbtn{margin-left:auto}.cand-reqbtn.on{background:#15533a!important;color:#fff!important;border-color:#15533a!important}
  .cand-basic select{flex:0 1 190px!important}.cand-clear{align-self:center;font-weight:800;margin-left:4px}
  .cand-ask-head{display:grid;gap:4px;margin-bottom:12px}.cand-ask-head .linkish{justify-self:start;font-weight:800}.cand-ask-head p{margin:0}
  #candDescribe .match-hard-filters{display:none!important}
  .cand-searchrow{display:flex;gap:8px}.cand-searchrow .candidate-search-wrap{flex:1}.cand-filter-toggle{display:none;flex:none;border:1px solid #dfe6dc;background:#fff;border-radius:12px;padding:0 14px;font-weight:800;color:#15533a;cursor:pointer}
  .cand-modes{display:inline-flex;background:#f1f5ef;border-radius:12px;padding:3px;margin-bottom:12px}.cand-modes button{border:0;background:none;padding:8px 14px;border-radius:9px;font-weight:800;color:#4c5e55;cursor:pointer}.cand-modes button.on{background:#fff;color:#15533a;box-shadow:0 1px 3px rgba(0,0,0,.08)}
  .cand-filters{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.cand-filters select,.cand-filters input[type=text],.cand-filters input[type=month]{flex:1 1 150px;min-width:0;padding:9px 10px;border:1px solid #dfe6dc;border-radius:10px;background:#fff;font:inherit;min-height:40px}
  .cand-more-btn{border:1px dashed #b9c8b6;background:#fff;border-radius:10px;padding:8px 12px;font-weight:800;color:#15533a;cursor:pointer}
  .cand-inline{display:inline-flex;align-items:center;gap:8px;font-weight:600;color:#33453b;flex:1 1 180px}.cand-inline input[type=month]{flex:1}
  .cand-fair{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin:14px 0 0;padding:14px 16px;border-radius:14px;background:#f5f8f3;border:1px solid #e3e8e0}.cand-fair strong{display:block;font-size:1.05rem}
  .cand-fair-stats{display:flex;gap:16px;flex-wrap:wrap}.cand-fair-stats span{display:grid;text-align:center;font-size:.74rem;color:#5d6f65}.cand-fair-stats b{font-size:1.25rem;color:#15533a}
  .cand-bar{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin:14px 0 8px}.cand-bar-right{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .cand-bar select{padding:8px 10px;border:1px solid #dfe6dc;border-radius:10px;background:#fff}.cand-all{display:flex;align-items:center;gap:8px;font-weight:700;color:#33453b}
  .cand-view{display:flex;border:1px solid #dfe6dc;border-radius:10px;overflow:hidden}.cand-view button{border:0;background:#fff;padding:8px 11px;color:#6b7c72;cursor:pointer}.cand-view button.on{background:#15533a;color:#fff}
  .cand-bulk{position:sticky;top:8px;z-index:15;display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:10px 12px;margin:6px 0 10px;border-radius:14px;background:#15533a;color:#fff;box-shadow:0 8px 20px rgba(20,50,35,.18)}
  .cand-bulk strong{margin-right:6px}.cand-bulk button{border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);color:#fff;border-radius:9px;padding:7px 11px;font-weight:700;cursor:pointer}.cand-bulk button:hover{background:rgba(255,255,255,.2)}.cand-bulk .danger{border-color:#f0b4a8;color:#ffd9d1}.cand-bulk .ghost{border-color:transparent}
  .cand-list{display:grid;gap:6px}.cand-row{display:flex;align-items:stretch;border:1px solid #e3e8e0;border-radius:14px;background:#fff;transition:border-color .15s}.cand-row:hover{border-color:#b9cbb4}.cand-row.sel{border-color:#15533a;background:#f6faf4}
  .cand-check{display:grid;place-items:center;padding:0 4px 0 14px;cursor:pointer}.cand-check input{width:18px;height:18px}
  .cand-main{flex:1;min-width:0;display:grid;grid-template-columns:40px minmax(170px,1.3fr) minmax(0,1fr) minmax(150px,1fr) 112px 14px;align-items:center;gap:14px;padding:10px 16px 10px 8px;border:0;background:none;text-align:left;cursor:pointer;color:inherit}
  .cand-who{flex:1;min-width:0;display:grid;gap:2px}.cand-who small{color:#5d6f65}.cand-fav{color:#c69214;font-size:.8rem}
  .cand-chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:4px}.cand-chip{font-size:.72rem;font-weight:800;padding:3px 8px;border-radius:999px;background:#e8f1e6;color:#1d5c37}.cand-chip.soft{background:#f1f4f0;color:#4d6157}
  #cand .cand-main .connection-avatar{width:40px;height:40px;font-size:.95rem}.cand-tags{display:flex;gap:5px;overflow:hidden;flex-wrap:nowrap}.cand-tags .cand-chip{white-space:nowrap}
  .cand-src{display:grid;gap:1px;min-width:0}.cand-src small{color:#6b7c72;font-size:.78rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cand-src small:first-child{color:#33453b;font-weight:600}
  .cand-main .cand-stage{justify-self:start;white-space:nowrap}.cand-go{color:#a3b2a8;font-size:.8rem}.cand-row:hover .cand-go{color:#15533a}
  @media(max-width:1100px){.cand-main{grid-template-columns:40px minmax(0,1fr) minmax(130px,.8fr) auto 14px}.cand-tags{display:none}}
  @media(max-width:1040px){#cand .cand-main{grid-template-columns:40px minmax(0,1fr) auto;gap:4px 12px}#cand .cand-src{grid-column:2/4;grid-row:2}#cand .cand-go{display:none}}
  .cand-meta{display:grid;justify-items:end;gap:2px;text-align:right;flex:none;max-width:42%}.cand-meta small{color:#6b7c72;font-size:.76rem}.cand-fairname{max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .cand-stage{font-size:.74rem;font-weight:900;padding:4px 10px;border-radius:999px;background:#eef2ec;color:#33453b}.cand-stage.s-contacted{background:#e6efff;color:#2b4f99}.cand-stage.s-screening{background:#f3ecff;color:#5b3d99}.cand-stage.s-interview{background:#e5f4ea;color:#1d6b3e}.cand-stage.s-offer{background:#fff3d6;color:#8a5f00}.cand-stage.s-hired{background:#15533a;color:#fff}.cand-stage.s-passed{background:#f4ecec;color:#7a3a3a}
  .cand-dialog{max-width:560px!important;width:min(560px,94vw)!important}.cand-dialog.wide{max-width:min(980px,96vw)!important;width:min(980px,96vw)!important}.cand-dialog .field{display:grid;gap:6px}.cand-dialog textarea,.cand-dialog select{width:100%;padding:10px;border:1px solid #dfe6dc;border-radius:10px;font:inherit}
  .cand-compare{overflow-x:auto}.cand-compare table{width:100%;border-collapse:collapse;font-size:.88rem}.cand-compare th,.cand-compare td{padding:9px 10px;border-bottom:1px solid #edf1ea;text-align:left;vertical-align:top}.cand-compare tbody th{color:#5d6f65;font-weight:700;white-space:nowrap;width:140px}.cand-compare thead th{font-size:.95rem}
  #candDescribe{margin-top:4px}
  @media(max-width:760px){.cand-filter-toggle{display:inline-flex;align-items:center;gap:6px}#cand:not(.show-filters) .cand-basic,#cand:not(.show-filters) .cand-more{display:none!important}#cand .cand-main{grid-template-columns:40px minmax(0,1fr) auto;gap:4px 12px}#cand .cand-src{grid-column:2/4;grid-row:2}#cand .cand-go{display:none}.cand-ask span{display:none}.cand-ask{padding:0 13px}#candFilterToggle span{display:none}#candFilterToggle{padding:0 13px}#cand .cand-who small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#cand .cand-meta{max-width:none!important;width:100%;display:flex;justify-content:flex-start;align-items:center;gap:8px;padding-left:52px;text-align:left}#cand .cand-bar-right{flex-wrap:nowrap}#candExport{padding:8px 11px}#candExport span{display:none}#cand .cand-sub,[data-section=students] .section-head .badge,[data-section=students] .section-head span{display:none}.cand-modes{display:flex}.cand-modes button{flex:1;padding:8px 6px;font-size:.85rem}.cand-fairname{display:none}.cand-bar-right{width:100%}.cand-bar-right select{flex:1}.cand-filters select{flex:1 1 45%}}`;
  document.head.appendChild(css);

  /* Candidate dialog: "Assigned recruiter" becomes a team picker that writes the same owner the
     Candidates filter and bulk "Assign" use (owner_user_id), instead of a separate free-text name. */
  function ownerPicker() {
    const inp = document.getElementById('candidateOwner'); if (!inp || typeof selected === 'undefined' || !selected) return;
    let sel = document.getElementById('candOwnerSel');
    if (!sel) {
      sel = document.createElement('select'); sel.id = 'candOwnerSel'; inp.hidden = true; inp.after(sel);
      const lab = document.querySelector('label[for="candidateOwner"]'); if (lab) lab.htmlFor = 'candOwnerSel';
      sel.onchange = async () => {
        const c = selected, owner = sel.value || null; sel.disabled = true;
        const r = await tapid.client.rpc('employer_assign_owner', { p_connection_ids: [c.id], p_owner: owner });
        sel.disabled = false;
        if (r.error) { tapid.setMessage($('candidateMessage'), r.error.message, 'error'); sel.value = c.owner_user_id || ''; return; }
        c.owner_user_id = owner; const live = connections.find(x => x.id === c.id); if (live) live.owner_user_id = owner;
        tapid.setMessage($('candidateMessage'), owner ? `Assigned to ${ownerName(owner) === 'You' ? 'you' : ownerName(owner)}.` : 'Owner removed.', 'success'); render();
      };
    }
    sel.innerHTML = '<option value="">No owner</option>' + team.map(t => `<option value="${e(t.user_id)}">${e(t.is_me ? t.recruiter_name + ' (you)' : t.recruiter_name)}</option>`).join('');
    sel.value = selected.owner_user_id || '';
  }
  /* Candidate dialog: the facts recruiters filter on (looking for, timing, GPA, work authorization), shown up top. */
  function factsStrip(c) {
    const f = F(c); let box = document.getElementById('candFacts');
    const bio = document.getElementById('candidateBio'); if (!bio) return;
    if (!box) { box = document.createElement('div'); box.id = 'candFacts'; box.className = 'cand-chips'; box.style.cssText = 'margin:10px 0 4px;gap:6px'; bio.after(box); }
    const items = [
      (f.opportunity_types || []).length ? 'Looking for ' + f.opportunity_types.join(' / ').toLowerCase() : '',
      (f.desired_roles || []).length ? f.desired_roles.join(', ') : '',
      f.available_start_date ? 'Available ' + monthYear(f.available_start_date) : '',
      (f.preferred_locations || []).length ? 'Prefers ' + f.preferred_locations.join(', ') : '',
      f.willing_to_relocate ? 'Open to relocating' : '',
      f.gpa != null ? 'GPA ' + Number(f.gpa).toFixed(2) : '',
      AUTH[f.work_authorization] || '',
      sourcesOf(c).length > 1 ? 'Met at ' + sourcesOf(c).join(' and ') : ''
    ].filter(Boolean);
    box.innerHTML = items.map(t => `<span class="cand-chip soft">${e(t)}</span>`).join('');
    box.hidden = !items.length;
  }
  const baseOpen = window.openCandidate;
  if (typeof baseOpen === 'function') window.openCandidate = function (c) { const out = baseOpen.apply(this, arguments); try { ownerPicker(); factsStrip(c); } catch (_) {} return out; };

  /* Wait for the dashboard's first load, then fetch the extra facts. */
  (function wait() { if (typeof recruiter !== 'undefined' && recruiter && typeof company !== 'undefined' && company && document.body.classList.contains('em-ready')) { fillOptions(); render(); loadExtras(); } else setTimeout(wait, 200); })();
})();
