/* TapID university pipeline & outcomes: follow-through, funnel, verified hires, request response,
   profile taps, coverage by major and student readiness. Aggregates only; no private notes. */
(function () {
  const e = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
  const style = document.createElement('style');
  style.textContent = `.up-sec{margin:22px 0}.up-sec h2{margin:0 0 4px}.up-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:14px 0}
  .up-kpi{border:1px solid var(--line,#e2e7e2);border-radius:14px;padding:14px;background:#fff;display:grid;gap:4px}.up-kpi strong{font-size:1.7rem;line-height:1}.up-kpi span{font-weight:800;font-size:.85rem}.up-kpi small{color:var(--muted,#667);font-size:.75rem;line-height:1.3}
  .up-funnel{display:grid;gap:8px;margin:10px 0}.up-bar{display:grid;grid-template-columns:150px 1fr 70px;gap:10px;align-items:center;font-size:.86rem}
  .up-track{height:14px;border-radius:7px;background:#eef2ee;overflow:hidden}.up-fill{height:100%;background:#0a5a43;border-radius:7px}.up-bar b{text-align:right}
  .up-two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.up-box{border:1px solid var(--line,#e2e7e2);border-radius:14px;padding:16px;background:#fff}
  .up-box h3{margin:0 0 10px;font-size:1rem}.up-table{width:100%;border-collapse:collapse;font-size:.84rem}.up-table th{text-align:left;color:var(--muted,#667);font-weight:700;padding:6px 4px;border-bottom:1px solid #eef1ee}.up-table td{padding:7px 4px;border-bottom:1px solid #f2f4f2}
  .up-note{color:var(--muted,#667);font-size:.78rem;margin-top:8px}.up-gap{color:#9a3b3b;font-weight:800}
  .up-box{min-width:0;overflow-x:auto}.report-table-wrap{overflow-x:auto}@media(max-width:860px){.up-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.up-two{grid-template-columns:minmax(0,1fr)}.up-bar{grid-template-columns:110px 1fr 56px}}`;
  document.head.appendChild(style);

  async function render() {
    const main = document.querySelector('main.university-page'); if (!main || !window.tapid) return;
    const { data: s, error } = await tapid.client.rpc('university_pipeline_stats');
    if (error || !s) return;
    let sec = document.getElementById('universityPipelineStats');
    if (!sec) {
      sec = document.createElement('section'); sec.id = 'universityPipelineStats'; sec.className = 'card up-sec';
      // Outcomes are the headline for career services: place them right under the top numbers.
      const kpis = document.getElementById('overviewKpis');
      const ins = document.getElementById('universityInsights');
      if (ins) ins.after(sec); else if (kpis) kpis.after(sec); else main.appendChild(sec);
      // Overview order: numbers → outcomes → per-fair results → things to act on.
      // The participation cards repeat the top numbers, so they are hidden here.
      const fairs = document.getElementById('overviewFairs')?.closest('section');
      if (fairs) sec.after(fairs);
      const part = document.querySelector('.participation-grid'); if (part) part.style.display = 'none';
    }
    const f = s.funnel || {}, ft = s.follow_through || {}, rq = s.requests || {}, v = s.views || {}, rd = s.readiness || {};
    const steps = [['Saved / connected', f.saved], ['Contacted', f.contacted], ['Interviewed', f.interviewed], ['Offer extended', f.offers], ['Hired · verified by student', f.hires_verified]];
    const max = Math.max(1, f.saved || 0);
    const hires = Object.entries(s.hires_by_type || {}).map(([k, n]) => `${n} ${k === 'full_time' ? 'full-time' : k.replace('_', '-')}`).join(' · ');
    sec.innerHTML = `<h2>Recruiting pipeline &amp; outcomes</h2><p class="subtle">What happens after students and employers connect. Counts only; individual notes stay private to each employer.</p>
      <div class="up-grid">
        <div class="up-kpi"><strong>${ft.rate ?? '–'}${ft.rate != null ? '%' : ''}</strong><span>Employer follow-through</span><small>${ft.eligible ? `${ft.on_time} of ${ft.eligible} students contacted within 7 days` : 'Shows once connections are 7+ days old'}${ft.median_days != null ? ` · median ${ft.median_days} days to first contact` : ''}</small></div>
        <div class="up-kpi"><strong>${f.hires_verified || 0}</strong><span>Verified hires</span><small>${hires || 'Confirmed by the student in TapID'}${f.hires_employer_reported ? ` · ${f.hires_employer_reported} employer-reported` : ''}</small></div>
        <div class="up-kpi"><strong>${rq.acceptance_rate ?? '–'}${rq.acceptance_rate != null ? '%' : ''}</strong><span>Request acceptance</span><small>${rq.accepted || 0} accepted · ${rq.declined || 0} declined · ${rq.pending || 0} pending${rq.median_hours != null ? ` · median ${rq.median_hours} h to respond` : ''}</small></div>
        <div class="up-kpi"><strong>${v.total || 0}</strong><span>Profile views</span><small>${v.recruiter || 0} by recruiters · ${v.at_fairs || 0} during fairs · ${v.taps || 0} from card/QR · ${v.last_30d || 0} in 30 days</small></div>
      </div>
      <div class="up-two">
        <div class="up-box"><h3>Pipeline funnel</h3><div class="up-funnel">${steps.map(([l, n]) => `<div class="up-bar"><span>${l}</span><div class="up-track"><div class="up-fill" style="width:${pct(n || 0, max)}%"></div></div><b>${n || 0}${l.startsWith('Saved') ? '' : ` · ${pct(n || 0, f.saved || 0)}%`}</b></div>`).join('')}</div>
          <p class="up-note">Per-fair results are in the Career-fair results table below.</p></div>
        <div class="up-box"><h3>Coverage by major</h3><table class="up-table"><thead><tr><th>Major</th><th>Students</th><th>Connected</th><th>Interviewed</th></tr></thead><tbody>
          ${(s.by_major || []).map(r => `<tr><td>${e(r.major)}</td><td>${r.students}</td><td class="${r.connected ? '' : 'up-gap'}">${r.connected}${r.connected ? '' : ' · gap'}</td><td>${r.interviewed}</td></tr>`).join('')}</tbody></table>
          <p class="up-note">Majors with zero employer connections are flagged as gaps.</p></div>
      </div>
      <div class="up-grid">
        <div class="up-kpi"><strong>${pct(rd.activated || 0, rd.accounts || 0)}%</strong><span>Profiles activated</span><small>${rd.activated || 0} of ${rd.accounts || 0} student accounts</small></div>
        <div class="up-kpi"><strong>${rd.completeness ?? 0}%</strong><span>Average profile completeness</span><small>Bio, photo, experience, skills and résumé</small></div>
        <div class="up-kpi"><strong>${pct(rd.with_resume || 0, rd.accounts || 0)}%</strong><span>Résumé uploaded</span><small>${rd.with_resume || 0} ${(rd.with_resume||0)===1?'student':'students'}</small></div>
        <div class="up-kpi"><strong>${f.offers ? pct(f.hires_verified || 0, f.offers) : 0}%</strong><span>Offer acceptance</span><small>Verified acceptances out of offers extended</small></div>
      </div>
      <p class="up-note">Updated ${e(new Date(s.generated_at).toLocaleString())}. "Verified" means the student confirmed the outcome in TapID.</p>`;
  }
  const start = () => tapid.getUser().then(u => { if (u) render(); });
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
