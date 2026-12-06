/* TapID student pipeline card: friendly status per employer, offer confirmation and profile views.
   Students never see recruiter notes, ratings or "not moving forward". Accepting an offer here is
   what makes a hire verified for the university. */
(function () {
  const OFFER = { internship: 'internship', full_time: 'full-time role', co_op: 'co-op' };
  const e = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const day = v => v ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + 'T12:00:00' : v).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  const when = v => v ? new Date(v).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  const style = document.createElement('style');
  style.textContent = `.sp-card{margin-bottom:18px}.sp-head{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}.sp-head h2{margin:0}
  .sp-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0;max-width:520px}.sp-stat{border:1px solid var(--line,#e2e7e2);border-radius:12px;padding:10px 14px;display:grid}.sp-stat strong{font-size:1.3rem}.sp-stat small{color:var(--muted,#667);font-size:.75rem}
  .sp-offer{border:1px solid #e8c56a;background:#fffaf0;border-radius:14px;padding:14px;display:grid;gap:10px;margin:10px 0}.sp-offer .row{display:flex;gap:8px;flex-wrap:wrap}
  .sp-list{display:grid;gap:6px;margin-top:8px}.sp-item{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--line,#eef1ee)}.sp-item:last-child{border-bottom:0}
  .sp-item small{color:var(--muted,#667)}.sp-badge{font-size:.74rem;font-weight:800;border-radius:999px;padding:3px 9px;background:#eef3ef;color:#1d4d39;white-space:nowrap;align-self:center}
  .sp-badge.offer{background:#fff1cf;color:#7a5600}.sp-badge.ok{background:#e7f4ec;color:#1d5c37}`;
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
    let card = document.getElementById('studentPipelineCard');
    if (!card) { card = document.createElement('section'); card.id = 'studentPipelineCard'; card.className = 'card sp-card'; home.prepend(card); }
    const quiet = !rows.length && !(s.views_total > 0);
    const grid = home.querySelector('.home-grid'); if (quiet && grid && card.nextElementSibling === grid) grid.after(card); else if (!quiet && home.firstElementChild !== card) home.prepend(card);
    const offers = rows.filter(r => r.offer_pending);
    card.innerHTML = `<div class="sp-head"><h2>Your activity</h2><small class="subtle">Only you see this</small></div>
      <div class="sp-stats"><div class="sp-stat"><strong>${s.views_total || 0}</strong><small>profile views</small></div><div class="sp-stat"><strong>${s.recruiter_views || 0}</strong><small>views by recruiters</small></div><div class="sp-stat"><strong>${rows.length}</strong><small>employer connections</small></div></div>
      ${offers.map(o => `<div class="sp-offer" data-offer="${o.id}"><div><strong>${e(o.company_name)} offered you ${/^[aeiou]/i.test(OFFER[o.offer_type] || 'position') ? 'an' : 'a'} ${e(OFFER[o.offer_type] || 'position')}</strong><br><small>${o.offer_start_date ? 'Starts ' + e(day(o.offer_start_date)) + ' · ' : ''}${o.offer_deadline ? 'Decide by ' + e(day(o.offer_deadline)) : 'No deadline set'}</small></div>
        <small class="subtle">Confirm here once you've decided. Accepting records a verified outcome with Cal Poly Career Services.</small>
        <div class="row"><button class="btn btn-primary" data-resp="accept">I accepted this offer</button><button class="btn btn-secondary" data-resp="decline">I declined</button></div><div class="message" hidden></div></div>`).join('')}
      <div class="sp-list">${rows.map(r => {
        const cls = r.status_label === 'Offer received' ? 'offer' : r.status_label === 'Offer accepted' ? 'ok' : '';
        const extra = r.interview_at ? ' · ' + when(r.interview_at) : '';
        return `<div class="sp-item"><span><strong>${e(r.company_name)}</strong><br><small>${e(r._met.join(' · '))} · Connected ${e(day(r.connected_at))}</small></span><span class="sp-badge ${cls}">${e(r.status_label + extra)}</span></div>`;
      }).join('') || '<div class="inline-empty">Nothing yet. When a recruiter views or saves your profile, you will see it here.</div>'}</div>`;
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
