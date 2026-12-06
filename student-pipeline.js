/* TapID student pipeline card: friendly status per employer, offer confirmation and profile views.
   Students never see recruiter notes, ratings or "not moving forward". Accepting an offer here is
   what makes a hire verified for the university. */
(function () {
  const OFFER = { internship: 'internship', full_time: 'full-time role', co_op: 'co-op' };
  const e = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const day = v => v ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + 'T12:00:00' : v).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  const when = v => v ? new Date(v).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  const style = document.createElement('style');
  style.textContent = `
  /* Home: numbers on top, what's happening on the left, profile/fair/share on the right */
  #dash-home:not([hidden]){display:block!important}
  #dash-home .home-grid{display:contents}
  #dash-home .home-network{display:none!important}
  .sp-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 16px}
  .sp-kpi{all:unset;box-sizing:border-box;cursor:pointer;background:#fff;border:1px solid var(--line,#e2e7e2);border-radius:14px;padding:12px 14px;display:flex;align-items:center;gap:12px;min-width:0}
  .sp-kpi:hover{border-color:#b9cdbf;box-shadow:0 2px 10px rgba(16,58,40,.06)}
  .sp-kpi i{width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:#eef3ef;color:#1d4d39;flex:none}
  .sp-kpi strong{display:block;font-size:1.35rem;line-height:1.1}.sp-kpi small{display:block;color:var(--muted,#667);font-size:.76rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .sp-kpi.alert i{background:#fff1cf;color:#7a5600}
  .sp-cols{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:16px;align-items:start}
  .sp-side{display:grid;gap:16px;min-width:0}
  #dash-home .sp-side>.card{margin:0!important;padding:18px 20px!important}
  #dash-home .sp-side .home-panel-heading{margin-bottom:6px}
  #dash-home .sp-side h2{font-size:1.05rem!important}
  #dash-home .sp-side .subtle:first-of-type{display:none}
  .sp-card{margin:0!important;padding:18px 20px!important}
  .sp-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px}.sp-head h2{margin:0;font-size:1.05rem}
  .sp-sub{font-size:.72rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted,#667);margin:14px 0 4px}
  .sp-offer{border:1px solid #e8c56a;background:#fffaf0;border-radius:14px;padding:14px;display:grid;gap:10px;margin:8px 0}.sp-offer .row{display:flex;gap:8px;flex-wrap:wrap}
  .sp-next{display:flex;gap:12px;align-items:center;border:1px solid #cfe0d4;background:#f4f9f5;border-radius:12px;padding:10px 12px;margin:6px 0}
  .sp-next i{color:#1d4d39}.sp-next small{color:var(--muted,#667)}
  .sp-list{display:grid}.sp-item{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line,#eef1ee)}.sp-item:last-child{border-bottom:0}
  .sp-item small{color:var(--muted,#667)}.sp-badge{font-size:.74rem;font-weight:800;border-radius:999px;padding:3px 9px;background:#eef3ef;color:#1d4d39;white-space:nowrap}
  .sp-badge.offer{background:#fff1cf;color:#7a5600}.sp-badge.ok{background:#e7f4ec;color:#1d5c37}
  .sp-empty{display:grid;gap:10px;justify-items:start;padding:8px 0}.sp-empty p{margin:0;color:var(--muted,#667)}
  .sp-more{margin-top:8px}
  @media(max-width:980px){.sp-cols{grid-template-columns:minmax(0,1fr)}}
  @media(max-width:640px){.sp-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}`;
  document.head.appendChild(style);

  async function render() {
    const home = document.getElementById('dash-home'); if (!home || !window.tapid) return;
    const [conn, stats] = await Promise.all([tapid.client.rpc('my_employer_connections'), tapid.client.rpc('my_profile_stats')]);
    if (conn.error) return;
    // One row per company: keep the furthest-along connection (offer > interview > conversation > connected) and list every place you met.
    const RANK = r => r.offer_pending ? 5 : /accepted/i.test(r.status_label || '') ? 6 : /offer/i.test(r.status_label || '') ? 4 : r.interview_at ? 3 : /conversation|contacted|review/i.test(r.status_label || '') ? 2 : 1;
    const byCo = new Map();
    for (const r of conn.data || []) { const cur = byCo.get(r.company_id); const met = new Set([...(cur?._met || []), r.event_name && r.event_name !== 'Direct connection' ? r.event_name : 'Direct connection']);
      const keep = !cur || RANK(r) > RANK(cur) ? r : cur; byCo.set(r.company_id, { ...keep, _met: [...met] }); }
    const rows = [...byCo.values()], s = stats.data || {};
    const unreadRes = await tapid.client.from('connection_messages').select('id', { count: 'exact', head: true }).eq('sender_role', 'employer').is('read_at', null);
    const unread = unreadRes.count || 0;
    // Build the layout once: KPI strip, then two columns. Existing profile, fair and share cards move into the side column.
    let wrap = document.getElementById('spHome');
    if (!wrap) {
      wrap = document.createElement('div'); wrap.id = 'spHome';
      wrap.innerHTML = '<div class="sp-kpis" id="spKpis"></div><div class="sp-cols"><section class="card sp-card" id="studentPipelineCard"></section><div class="sp-side" id="spSide"></div></div>';
      home.prepend(wrap);
      const side = wrap.querySelector('#spSide');
      ['.home-readiness', '.home-fairs', '.sd-share'].forEach(sel => { const el = home.querySelector(sel); if (el) side.appendChild(el); });
    }
    const card = document.getElementById('studentPipelineCard');
    const offers = rows.filter(r => r.offer_pending);
    const upcoming = rows.filter(r => r.interview_at && new Date(r.interview_at) > new Date()).sort((a, b) => new Date(a.interview_at) - new Date(b.interview_at));
    const kpi = (icon, n, label, jump, alert) => `<button type="button" class="sp-kpi${alert ? ' alert' : ''}" data-jump="${jump}"><i class="fa-solid ${icon}"></i><span><strong>${n}</strong><small>${label}</small></span></button>`;
    document.getElementById('spKpis').innerHTML =
      kpi('fa-eye', s.views_total || 0, 'Profile views', 'share') +
      kpi('fa-user-tie', s.recruiter_views || 0, 'Viewed by recruiters', 'share') +
      kpi('fa-building', rows.length, rows.length === 1 ? 'Employer connected' : 'Employers connected', 'connections') +
      kpi('fa-comment', unread, unread === 1 ? 'Unread message' : 'Unread messages', 'messages', unread > 0);
    const list = rows.slice().sort((a, b) => RANK(b) - RANK(a) || new Date(b.connected_at) - new Date(a.connected_at));
    card.innerHTML = `<div class="sp-head"><h2>What's happening</h2><small class="subtle">Only you see this</small></div>
      ${offers.map(o => `<div class="sp-offer" data-offer="${o.id}"><div><strong>${e(o.company_name)} offered you ${/^[aeiou]/i.test(OFFER[o.offer_type] || 'position') ? 'an' : 'a'} ${e(OFFER[o.offer_type] || 'position')}</strong><br><small>${o.offer_start_date ? 'Starts ' + e(day(o.offer_start_date)) + ' · ' : ''}${o.offer_deadline ? 'Decide by ' + e(day(o.offer_deadline)) : 'No deadline set'}</small></div>
        <small class="subtle">Confirm here once you've decided. Accepting records a verified outcome with Cal Poly Career Services.</small>
        <div class="row"><button class="btn btn-primary" data-resp="accept">I accepted this offer</button><button class="btn btn-secondary" data-resp="decline">I declined</button></div><div class="message" hidden></div></div>`).join('')}
      ${upcoming.map(r => `<div class="sp-next"><i class="fa-solid fa-calendar-check"></i><span><strong>Interview with ${e(r.company_name)}</strong><br><small>${e(when(r.interview_at))}</small></span></div>`).join('')}
      ${list.length ? `<div class="sp-sub">Employers you're connected with</div><div class="sp-list">${list.slice(0, 6).map(r => {
        const cls = r.status_label === 'Offer received' ? 'offer' : r.status_label === 'Offer accepted' ? 'ok' : '';
        return `<div class="sp-item"><span><strong>${e(r.company_name)}</strong><br><small>${e(r._met.join(' · '))} · ${e(day(r.connected_at))}</small></span><span class="sp-badge ${cls}">${e(r.status_label)}</span></div>`;
      }).join('')}</div>${list.length > 6 ? `<button type="button" class="text-action sp-more" data-jump="connections">See all ${list.length} employers <i class="fa-solid fa-arrow-right"></i></button>` : ''}`
      : `<div class="sp-empty"><p>No employer connections yet. When a recruiter taps your card or accepts your request, they show up here with where things stand.</p><button type="button" class="btn btn-secondary" data-jump="career-fairs">See employers at the next fair</button></div>`}`;
    card.querySelectorAll('[data-offer]').forEach(box => box.querySelectorAll('[data-resp]').forEach(b => b.onclick = async () => {
      const accept = b.dataset.resp === 'accept';
      const company = rows.find(r => r.id === Number(box.dataset.offer))?.company_name || 'this employer';
      if (!window.confirm(accept ? `Confirm you accepted the offer from ${company}?` : `Confirm you declined the offer from ${company}?`)) return;
      box.querySelectorAll('button').forEach(x => x.disabled = true);
      const { error } = await tapid.client.rpc('student_respond_offer', { p_connection_id: Number(box.dataset.offer), p_accept: accept });
      if (error) { const m = box.querySelector('.message'); tapid.setMessage(m, error.message, 'error'); box.querySelectorAll('button').forEach(x => x.disabled = false); return; }
      render();
    }));
  }
  const start = () => tapid.getUser().then(u => { if (u) render(); });
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
