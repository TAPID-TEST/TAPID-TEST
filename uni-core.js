/* TapID university workspace: shared core for Overview, Students, Employers and Career Fairs.
   - checks the university login, loads one dataset (university_dashboard_data)
   - academic-year filter (July 1 – June 30), remembered across pages and in the URL (?year=2026 or ?year=all)
   - Administration button with a notification count and menu
   - shared helpers and styles */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
  const fmt = n => Number(n || 0).toLocaleString();
  const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : (many || one + 's')}`;
  const day = v => v ? new Date(v).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  const median = arr => { if (!arr.length) return null; const a = [...arr].sort((x, y) => x - y), m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };

  /* ---------- academic years ---------- */
  const ayStart = d => { const x = new Date(d); return x.getMonth() >= 6 ? x.getFullYear() : x.getFullYear() - 1; };
  const ayLabel = y => `${y}–${String((y + 1) % 100).padStart(2, '0')}`;
  const currentAY = ayStart(new Date());
  function readYear() {
    const q = new URLSearchParams(location.search).get('year');
    const v = q || (() => { try { return localStorage.getItem('tapid-uni-year'); } catch (_) { return null; } })() || String(currentAY);
    return v === 'all' ? 'all' : (Number.isFinite(Number(v)) ? Number(v) : currentAY);
  }
  let year = readYear();
  const range = () => year === 'all' ? [null, null] : [new Date(year, 6, 1), new Date(year + 1, 6, 1)];
  const inYear = v => { if (year === 'all') return true; if (!v) return false; const [a, b] = range(), t = new Date(v); return t >= a && t < b; };

  /* ---------- styles ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .uw{--g:#0f4d38;--g2:#1d6a4a;--ink:#16241d;--mut:#5d6f65;--line:#e3e8e0;--soft:#f5f8f3}
  .uw-title{display:flex;justify-content:space-between;align-items:flex-end;gap:14px;flex-wrap:wrap;margin:6px 0 18px}.uw-title h1{margin:2px 0 0;font-size:clamp(1.7rem,3vw,2.2rem);line-height:1.1;letter-spacing:-.02em}.uw-title .eyebrow{margin:0}
  .uw-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .uw-year{display:inline-flex;align-items:center;gap:8px;border:1px solid var(--line);background:#fff;border-radius:12px;padding:0 4px 0 12px;font-weight:800;color:var(--g)}
  .uw-year select{border:0;background:transparent;font-weight:800;color:var(--ink);padding:10px 6px;font-size:.92rem;cursor:pointer}
  .uw-card{background:#fff;border:1px solid var(--line);border-radius:18px;padding:20px;margin:0 0 16px;min-width:0}
  .uw-card>h2,.uw-head h2{margin:0;font-size:1.12rem}.uw-head{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px}.uw-head p{margin:2px 0 0;color:var(--mut);font-size:.84rem}
  .uw-link{font-weight:800;color:var(--g);text-decoration:none;white-space:nowrap}.uw-link:hover{text-decoration:underline}
  .uw-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:0 0 16px}
  .uw-kpi{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px;display:grid;gap:4px;text-decoration:none;color:inherit;transition:border-color .15s}a.uw-kpi:hover{border-color:#a9c2ad}
  .uw-kpi strong{font-size:2rem;line-height:1;color:var(--ink);letter-spacing:-.02em}.uw-kpi span{font-weight:800;font-size:.88rem;color:var(--ink)}.uw-kpi small{color:var(--mut);font-size:.76rem;line-height:1.35}
  .uw-kpi.lead{background:var(--g);border-color:var(--g)}.uw-kpi.lead strong,.uw-kpi.lead span{color:#fff}.uw-kpi.lead small{color:rgba(255,255,255,.75)}
  .uw-two{display:grid;grid-template-columns:1.25fr .75fr;gap:16px}.uw-two>.uw-card{margin:0}.uw-row-gap{margin-bottom:16px}
  .uw-funnel{display:grid;gap:10px}.uw-step{display:grid;grid-template-columns:130px 1fr 62px;gap:12px;align-items:center}
  .uw-step b{font-size:.88rem}.uw-step em{font-style:normal;text-align:right;font-weight:900;font-size:1rem}.uw-step small{display:block;color:var(--mut);font-size:.72rem;font-weight:600}
  .uw-track{height:26px;border-radius:8px;background:#eef2ee;overflow:hidden;position:relative}.uw-fill{height:100%;background:linear-gradient(90deg,var(--g),var(--g2));border-radius:8px;min-width:2px}
  .uw-conv{font-size:.72rem;color:var(--mut);font-weight:700;margin:-4px 0 0 142px}
  .uw-stat{display:grid;gap:2px;padding:14px 0;border-bottom:1px solid #eef1ee}.uw-stats2{display:grid;grid-template-columns:1fr 1fr;column-gap:22px}.uw-stats2 .uw-stat:nth-last-child(-n+2){border-bottom:0}.uw-stat:last-child{border-bottom:0}.uw-stat strong{font-size:1.6rem;line-height:1.1}.uw-stat span{font-weight:800;font-size:.86rem}.uw-stat small{color:var(--mut);font-size:.76rem}
  .uw-fair{display:grid;grid-template-columns:1fr auto;gap:12px;align-items:start}.uw-fair h3{margin:0;font-size:1.25rem}.uw-fair p{margin:2px 0 0;color:var(--mut);font-size:.84rem}
  .uw-fstats{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:10px;margin-top:16px}.uw-fstats div{background:var(--soft);border-radius:12px;padding:12px;display:grid;gap:2px}
  .uw-fstats strong{font-size:1.35rem;line-height:1.1}.uw-fstats span{font-size:.75rem;font-weight:800;color:var(--mut)}.uw-delta{font-size:.72rem;font-weight:800}.uw-delta.up{color:#1b7a46}.uw-delta.down{color:#a2412f}.uw-delta.same{color:#8a968f}
  .uw-btns{display:flex;gap:8px;flex-wrap:wrap}
  .uw-lead{list-style:none;margin:0;padding:0;display:grid;gap:2px}.uw-lead li{display:grid;grid-template-columns:28px 1fr auto;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid #f0f3ef}.uw-lead li:last-child{border-bottom:0}
  .uw-rank{width:26px;height:26px;border-radius:999px;display:grid;place-items:center;font-size:.76rem;font-weight:900;background:#eef2ee;color:var(--g)}.uw-lead li:first-child .uw-rank{background:var(--g);color:#fff}
  .uw-lead strong{display:block;font-size:.92rem}.uw-lead small{color:var(--mut);font-size:.76rem}.uw-lead em{font-style:normal;font-weight:900;text-align:right}.uw-lead em small{display:block;font-weight:700}
  .uw-empty{padding:18px;border-radius:12px;background:var(--soft);color:var(--mut);text-align:center;font-size:.9rem}
  .uw-filters{position:sticky;top:8px;z-index:20;display:flex;gap:8px;flex-wrap:wrap;align-items:center;background:rgba(244,247,243,.94);backdrop-filter:blur(6px);border:1px solid var(--line);border-radius:16px;padding:10px;margin:0 0 16px}
  .uw-filters label.s{flex:1 1 220px;display:flex;align-items:center;gap:8px;background:#fff;border:1px solid var(--line);border-radius:11px;padding:0 12px}.uw-filters label.s input{border:0;outline:0;flex:1;padding:10px 0;background:transparent;font-size:.92rem}
  .uw-filters select{flex:1 1 150px;max-width:230px;padding:10px;border:1px solid var(--line);border-radius:11px;background:#fff;font-size:.9rem;min-width:0}.uw-clear{border:0;background:none;font-weight:800;color:var(--g);cursor:pointer;padding:6px}
  .uw-sum{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;margin:0 0 16px}.uw-sum div{background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 14px;display:grid;gap:2px}.uw-sum strong{font-size:1.45rem;line-height:1.1}.uw-sum span{font-size:.76rem;font-weight:800;color:var(--mut)}
  .uw-table{width:100%;border-collapse:separate;border-spacing:0}.uw-table th{position:sticky;top:0;text-align:left;font-size:.72rem;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);font-weight:800;padding:8px 10px;border-bottom:1px solid var(--line);background:#fff;white-space:nowrap}
  .uw-table th.n,.uw-table td.n{text-align:right}.uw-table td{padding:11px 10px;border-bottom:1px solid #f0f3ef;font-size:.9rem;vertical-align:middle}.uw-table tr.row{cursor:pointer}.uw-table tr.row:hover td{background:#f8fbf7}.uw-table tr.open td{background:#f4f8f2}
  .uw-table td strong{display:block}.uw-table td small{color:var(--mut);font-size:.78rem}.uw-table .zero{color:#b3bdb6}
  .uw-pbar{display:inline-flex;align-items:center;gap:8px}.uw-pbar i{width:60px;height:7px;border-radius:4px;background:#eef2ee;overflow:hidden;display:inline-block}.uw-pbar i b{display:block;height:100%;background:var(--g)}
  .uw-detail td{background:#fafcf9!important;padding:0!important}.uw-detail-in{padding:14px 16px 16px 52px;display:grid;gap:10px}
  .uw-chips{display:flex;flex-wrap:wrap;gap:6px}.uw-chip{font-size:.74rem;font-weight:800;padding:3px 9px;border-radius:999px;background:#e8f1e6;color:#1d5c37}.uw-chip.grey{background:#eef1ee;color:#4c5e55}
  .uw-stage{font-size:.72rem;font-weight:900;padding:3px 9px;border-radius:999px;background:#eef2ec;color:#33453b;white-space:nowrap}.uw-stage.contacted{background:#e6efff;color:#2b4f99}.uw-stage.interview{background:#fff4d6;color:#8a6a10}.uw-stage.offer{background:#ffe9dc;color:#9a4a16}.uw-stage.hired{background:var(--g);color:#fff}.uw-stage.closed{background:#f6e6e6;color:#8a3a3a}
  .uw-sort{display:flex;align-items:center;gap:8px;font-size:.84rem;font-weight:700;color:var(--mut)}.uw-sort select{padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:#fff;font-weight:700}
  .uw-more{display:block;margin:12px auto 0;border:1px solid var(--line);background:#fff;border-radius:11px;padding:9px 16px;font-weight:800;color:var(--g);cursor:pointer}
  .uw-bars{display:grid;gap:8px}.uw-bar{display:grid;grid-template-columns:minmax(120px,190px) 1fr 170px;gap:12px;align-items:center;font-size:.86rem}.uw-bar>span:last-child{text-align:right;color:var(--mut);font-size:.78rem}
  .uw-bar .uw-track{height:10px}
  .uw-tabs{display:flex;gap:4px;border-bottom:1px solid var(--line);margin:0 0 16px}.uw-tabs button{border:0;background:none;padding:10px 14px 11px;font-weight:800;color:var(--mut);cursor:pointer;border-bottom:3px solid transparent;margin-bottom:-1px;font-size:.95rem}.uw-tabs button.on{color:var(--g);border-bottom-color:var(--g)}
  .uw-badge{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:#e5372b;color:#fff;font-size:.72rem;font-weight:900;margin-left:6px;vertical-align:1px}
  .uw-admin{position:relative}.uw-admin-menu{position:absolute;right:0;top:calc(100% + 8px);z-index:60;width:320px;background:#fff;border:1px solid var(--line);border-radius:14px;box-shadow:0 18px 40px rgba(20,40,30,.16);padding:8px}
  .uw-admin-menu a{display:grid;grid-template-columns:34px 1fr;gap:10px;align-items:center;padding:10px;border-radius:10px;text-decoration:none;color:var(--ink)}.uw-admin-menu a:hover{background:var(--soft)}
  .uw-admin-menu a i{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:#fff1e6;color:#c2410c}.uw-admin-menu a.plain i{background:#eef2ee;color:var(--g)}
  .uw-admin-menu strong{display:block;font-size:.88rem}.uw-admin-menu small{color:var(--mut);font-size:.76rem}.uw-admin-menu .none{padding:12px;color:var(--mut);font-size:.86rem}.uw-admin-menu hr{border:0;border-top:1px solid var(--line);margin:6px 0}
  .uw-count{display:inline-grid;place-items:center;min-width:28px;height:22px;padding:0 8px;margin-left:6px;border-radius:999px;background:#eef2ee;color:var(--g);font-size:.78rem;font-weight:900;vertical-align:2px}
  .uw-morebtn{border:1px dashed #b9c8bc;background:#fff;border-radius:11px;padding:9px 12px;font-weight:800;color:var(--g);cursor:pointer}.uw-morebtn.on{border-style:solid;background:#eef5ef}
  .uw-morerow{flex-basis:100%;display:flex;gap:8px;flex-wrap:wrap}
  .uw-inslink{display:grid;grid-template-columns:40px 1fr auto;gap:12px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:16px;padding:14px 18px;margin:0 0 16px;text-decoration:none;color:var(--ink)}.uw-inslink:hover{border-color:#a9c2ad}.uw-inslink>i:first-child{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:#fff4d6;color:#8a6a10;font-size:1.1rem}.uw-inslink strong{display:block}.uw-inslink small{color:var(--mut)}.uw-inslink>i:last-child{color:var(--g)}
  .uw-loading{padding:40px;text-align:center;color:var(--mut)}
  .uw-note{color:var(--mut);font-size:.78rem;margin:10px 0 0}
  @media(max-width:1100px){.uw-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}.uw-fstats{grid-template-columns:repeat(4,minmax(0,1fr))}.uw-sum{grid-template-columns:repeat(3,minmax(0,1fr))}}
  @media(max-width:820px){.uw-two{grid-template-columns:minmax(0,1fr)}.uw-stats2{grid-template-columns:1fr}.uw-stats2 .uw-stat:nth-last-child(2){border-bottom:1px solid #eef1ee}.uw-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.uw-kpi strong{font-size:1.6rem}.uw-step{grid-template-columns:96px 1fr 52px}.uw-conv{margin-left:108px}
    .uw-fstats{grid-template-columns:repeat(2,minmax(0,1fr))}.uw-sum{grid-template-columns:repeat(2,minmax(0,1fr))}.uw-filters{position:static}.uw-filters select{flex:1 1 140px}.uw-table .hide-sm{display:none}.uw-bar{grid-template-columns:100px 1fr 90px}.uw-detail-in{padding-left:16px}.uw-admin-menu{position:fixed;left:12px;right:12px;width:auto;top:64px}}
  @media print{.uw-filters,.uw-actions,.workspace-nav,.uw-admin{display:none!important}.uw-card{break-inside:avoid}}`;
  document.head.appendChild(css);

  /* ---------- Administration notification count ----------
     The button keeps going straight to Administration; it just shows how many things are waiting there
     (staff requests, employer approvals, students without a card). Each section there shows its own count. */
  async function adminBadge() {
    const btn = document.querySelector('.workspace-nav a[href="university-admin.html"]'); if (!btn) return;
    const r = await tapid.client.rpc('university_notice_counts'); if (r.error || !r.data) return;
    const n = r.data, total = (n.staff_requests || 0) + (n.employer_approvals || 0) + (n.cards_unassigned || 0);
    btn.querySelector('.uw-badge')?.remove();
    if (total) btn.insertAdjacentHTML('beforeend', `<span class="uw-badge" title="${total} waiting for you">${total}</span>`);
  }

  /* Offers & pay tab in the main nav (added before Insights) */
  (function addOffersTab() {
    const nav = document.querySelector('.workspace-nav'); if (!nav || nav.querySelector('a[href="university-offers.html"]')) return;
    const a = document.createElement('a'); a.href = 'university-offers.html'; a.textContent = 'Offers & pay';
    if (/university-offers\.html/.test(location.pathname)) a.className = 'active';
    nav.appendChild(a);
  })();
  /* Insights tab in the main nav */
  (function addInsightsTab() {
    const nav = document.querySelector('.workspace-nav'); if (!nav || nav.querySelector('a[href="university-insights.html"]')) return;
    const a = document.createElement('a'); a.href = 'university-insights.html'; a.textContent = 'Insights';
    if (/university-insights\.html/.test(location.pathname)) a.className = 'active';
    nav.appendChild(a);
  })();
  /* Reports tab in the main nav */
  (function addReportsTab() {
    const nav = document.querySelector('.workspace-nav'); if (!nav || nav.querySelector('a[href="university-reports.html"]')) return;
    const a = document.createElement('a'); a.href = 'university-reports.html'; a.textContent = 'Reports';
    if (/university-reports\.html/.test(location.pathname)) a.className = 'active';
    nav.appendChild(a);
  })();
  /* Administration is a tab like the others (it used to be a separate header button). */
  (function addAdminTab() {
    const nav = document.querySelector('.workspace-nav'); if (!nav || nav.querySelector('a[href="university-admin.html"]')) return;
    const a = document.createElement('a'); a.href = 'university-admin.html'; a.textContent = 'Administration';
    nav.appendChild(a);
    document.querySelectorAll('a.btn[href="university-admin.html"]').forEach(x => x.remove());
  })();

  /* ---------- page shell ---------- */
  function yearSelect(data) {
    const years = new Set([currentAY]);
    (data.connections || []).forEach(c => c.at && years.add(ayStart(c.at)));
    (data.fairs || []).forEach(f => f.starts && years.add(ayStart(f.starts)));
    const opts = [...years].filter(y => y <= currentAY).sort((a, b) => b - a);
    return `<label class="uw-year"><i class="fa-regular fa-calendar"></i><select id="uwYear" aria-label="Academic year">${opts.map(y => `<option value="${y}" ${year === y ? 'selected' : ''}>${y === currentAY ? 'This academic year · ' : ''}${ayLabel(y)}</option>`).join('')}<option value="all" ${year === 'all' ? 'selected' : ''}>All time</option></select></label>`;
  }
  function yearText() { return year === 'all' ? 'all time' : `the ${ayLabel(year)} academic year`; }

  let cache = null;
  async function load() {
    const r = await tapid.client.rpc('university_dashboard_data');
    if (r.error) throw r.error;
    cache = r.data; return cache;
  }

  async function start({ title, actions = '', render, noYear = false }) {
    const main = document.querySelector('main.university-page');
    const root = document.createElement('div'); root.className = 'uw'; root.id = 'uw';
    main.appendChild(root);
    root.innerHTML = '<div class="uw-loading">Loading…</div>';
    const logout = $('logoutBtn');
    if (logout) logout.onclick = async () => { await tapid.client.auth.signOut(); sessionStorage.removeItem('tapid-university-explicit-login'); location.replace('university-login.html'); };
    let ctx;
    try { ctx = await requireUniversityCardAccess(); }
    catch (e) { root.innerHTML = `<div class="uw-card"><h2>Sign in to continue</h2><p class="uw-note" style="font-size:.9rem">${esc(e.message)}</p><a class="btn btn-primary" href="university-login.html">Go to University sign in</a></div>`; return; }
    let data;
    try { data = await load(); }
    catch (e) { root.innerHTML = `<div class="uw-card"><h2>Couldn't load data</h2><p class="uw-note">${esc(e.message)}</p></div>`; return; }
    adminBadge();
    const draw = () => {
      root.innerHTML = `<div class="uw-title"><div><p class="eyebrow">${esc(ctx.admin.school_name)}</p><h1>${esc(title)}</h1></div><div class="uw-actions">${noYear ? '' : yearSelect(data)}${actions}</div></div><div id="uwBody"></div>`;
      if ($('uwYear')) $('uwYear').onchange = ev => {
        year = ev.target.value === 'all' ? 'all' : Number(ev.target.value);
        try { localStorage.setItem('tapid-uni-year', String(year)); } catch (_) { }
        const u = new URL(location.href); u.searchParams.set('year', String(year)); history.replaceState(null, '', u);
        draw();
      };
      const pr = $('uwPrint'); if (pr) pr.onclick = () => window.print();
      render($('uwBody'), data, ctx);
    };
    draw();
  }

  /* ---------- shared calculations ---------- */
  const STAGES = { connected: 'New', follow_up: 'New', contacted: 'Contacted', screening: 'Contacted', interview: 'Interview', offer: 'Offer', accepted_offer: 'Hired', internship: 'Hired', job: 'Hired', passed: 'Closed' };
  const stageKey = c => c.accepted ? 'hired' : c.declined ? 'closed' : ({ interview: 'interview', offer: 'offer', accepted_offer: 'hired', internship: 'hired', job: 'hired', passed: 'closed', contacted: 'contacted', screening: 'contacted' }[c.stage] || (c.contacted ? 'contacted' : 'new'));
  const stageLabel = k => ({ new: 'New', contacted: 'Contacted', interview: 'Interview', offer: 'Offer', hired: 'Hired', closed: 'Closed' }[k]);
  function totals(conns) {
    const t = { connections: conns.length, contacted: 0, interviews: 0, offers: 0, accepted: 0, declined: 0, students: new Set(), companies: new Set(), onTime: 0, eligible: 0, days: [] };
    const now = Date.now();
    conns.forEach(c => {
      t.students.add(c.s); t.companies.add(c.c);
      if (c.contacted) { t.contacted++; t.days.push((new Date(c.contacted) - new Date(c.at)) / 864e5); }
      if (c.iv) t.interviews++; if (c.offer) t.offers++; if (c.accepted) t.accepted++; else if (c.declined) t.declined++;
      if (now - new Date(c.at) >= 7 * 864e5) { t.eligible++; if (c.contacted && (new Date(c.contacted) - new Date(c.at)) <= 7 * 864e5) t.onTime++; }
    });
    t.followRate = t.eligible ? pct(t.onTime, t.eligible) : null;
    const m = median(t.days.filter(d => d >= 0)); t.medianDays = m == null ? null : Math.round(m * 10) / 10;
    return t;
  }
  const delta = (cur, prev, unit = '') => {
    if (prev == null) return '';
    const d = cur - prev; if (!d) return '<span class="uw-delta same">—</span>';
    return `<span class="uw-delta ${d > 0 ? 'up' : 'down'}" title="vs the previous fair">${d > 0 ? '▲' : '▼'}${Math.abs(d)}${unit}</span>`;
  };

  window.UW = { adminBadge, $, esc, pct, fmt, plural, day, median, start, range, inYear, yearText, ayLabel, get year() { return year; }, totals, delta, stageKey, stageLabel, STAGES };
})();
