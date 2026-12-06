/* TapID university: "What gets students hired".
   Turns connection and interview outcomes into guidance career services can teach first- and second-years:
   which skills and profile habits go with getting interviews, what the most-interviewed students look like,
   and when students start landing interviews. Aggregates only; standout profiles are anonymous. */
(function () {
  const e = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
  const MIN = 3; // a pattern needs at least 3 students on each side before we call it out
  const css = document.createElement('style');
  css.textContent = `
  .ui-sec{margin:18px 0}.ui-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}.ui-head h2{margin:0 0 4px}.ui-head p{margin:0}
  .ui-early{margin:12px 0 0;padding:9px 12px;border-radius:10px;background:#fff7e6;color:#7a5a12;font-size:.82rem;font-weight:600}
  .ui-advice{margin:16px 0 4px;padding:16px 18px;border-radius:14px;background:#0f4d38;color:#fff}.ui-advice h3{margin:0 0 10px;font-size:1rem;color:#fff}
  .ui-advice ol{margin:0;padding:0;list-style:none;display:grid;gap:10px;counter-reset:a}.ui-advice li{counter-increment:a;display:grid;grid-template-columns:26px 1fr;gap:10px;line-height:1.45}
  .ui-advice li::before{content:counter(a);display:grid;place-items:center;width:26px;height:26px;border-radius:999px;background:rgba(255,255,255,.16);font-weight:900;font-size:.82rem}
  .ui-advice li b{color:#ffe08a}.ui-advice small{display:block;color:rgba(255,255,255,.7);font-size:.78rem}
  .ui-copy{border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);color:#fff;border-radius:9px;padding:7px 12px;font-weight:800;cursor:pointer}
  .ui-advice-top{display:flex;justify-content:space-between;align-items:center;gap:10px}
  .ui-grid{display:grid;grid-template-columns:1.1fr .9fr;gap:14px;margin-top:14px}.ui-box{border:1px solid var(--line,#e2e7e2);border-radius:14px;padding:16px;background:#fff;min-width:0}
  .ui-box h3{margin:0 0 2px;font-size:1rem}.ui-box>p{margin:0 0 12px;color:var(--muted,#667);font-size:.8rem}
  .ui-sk{display:grid;grid-template-columns:minmax(90px,140px) 1fr 64px;gap:10px;align-items:center;font-size:.85rem;padding:5px 0}.ui-sk strong{font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .ui-bars{display:grid;gap:3px}.ui-bar{height:9px;border-radius:5px;background:#eef2ee;overflow:hidden}.ui-bar i{display:block;height:100%;border-radius:5px;background:#0a5a43}.ui-bar.base i{background:#c4cfc6}
  .ui-sk span{text-align:right;font-size:.76rem;color:#4c5e55}.ui-sk span b{display:block;font-size:.9rem;color:#0a5a43}
  .ui-key{display:flex;gap:14px;font-size:.74rem;color:#5d6f65;margin-top:8px}.ui-key i{display:inline-block;width:10px;height:10px;border-radius:3px;background:#0a5a43;margin-right:5px;vertical-align:-1px}.ui-key i.base{background:#c4cfc6}
  .ui-stand{display:grid;gap:8px}.ui-st{border:1px solid #edf1ea;border-radius:12px;padding:11px 12px;background:#fafcf9}.ui-st strong{display:block;font-size:.88rem}
  .ui-st .out{font-size:.8rem;color:#0a5a43;font-weight:800;margin:2px 0 6px}.ui-st .has{font-size:.78rem;color:#4c5e55}.ui-tags{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}.ui-tags span{font-size:.7rem;font-weight:800;padding:2px 8px;border-radius:999px;background:#e8f1e6;color:#1d5c37}
  .ui-years{display:grid;gap:8px}.ui-yr{display:grid;grid-template-columns:130px 1fr 130px;gap:10px;align-items:center;font-size:.85rem}.ui-yr span{text-align:right;font-size:.78rem;color:#4c5e55}
  .ui-habits{width:100%;border-collapse:collapse;font-size:.84rem}.ui-habits th{text-align:left;color:var(--muted,#667);font-weight:700;padding:6px 4px;border-bottom:1px solid #eef1ee}.ui-habits td{padding:7px 4px;border-bottom:1px solid #f2f4f2}.ui-habits .up{color:#0a5a43;font-weight:800}
  @media(max-width:900px){.ui-grid{grid-template-columns:minmax(0,1fr)}.ui-sk{grid-template-columns:96px 1fr 56px}.ui-yr{grid-template-columns:90px 1fr 76px}}`;
  document.head.appendChild(css);

  const rate = x => ({ w: pct(x.iv_with, x.n_with), wo: pct(x.iv_without, x.n_without) });
  const usable = x => x.n_with >= MIN && x.n_without >= MIN;
  // Rank by the gap, weighted by how many students it rests on, so 6 of 7 beats 4 of 4.
  const score = x => { const r = rate(x); return (r.w - r.wo) * Math.sqrt(x.n_with); };
  const ranked = list => list.filter(usable).sort((a, b) => score(b) - score(a));

  function advice(d) {
    const tips = [];
    const skills = ranked(d.skills).filter(s => rate(s).w > rate(s).wo);
    skills.slice(0, 2).forEach(s => { const r = rate(s);
      tips.push({ html: `Learn <b>${e(s.name)}</b>. ${s.iv_with} of ${s.n_with} students who list it got an interview (${r.w}%), compared with ${r.wo}% of students who don't.`,
        text: `Learn ${s.name}: ${s.iv_with} of ${s.n_with} students who list it got an interview (${r.w}%), vs ${r.wo}% of those who don't.` }); });
    ranked(d.signals).filter(x => rate(x).w - rate(x).wo >= 5).slice(0, 2).forEach(x => { const r = rate(x);
      tips.push({ html: `<b>${e(x.label)}.</b> ${r.w}% of students who do got an interview, compared with ${r.wo}% of those who don't.`, text: `${x.label}: ${r.w}% of students who do got an interview, vs ${r.wo}% of those who don't.` }); });
    const yrs = d.by_year.filter(y => y.connected > 0);
    const first = yrs.find(y => y.interviewed > 0);
    const early = yrs.filter(y => ['Freshman', 'Sophomore'].includes(y.year));
    if (first) {
      const earlyNote = early.length ? ` So far ${early.map(y => `${y.interviewed} of ${y.connected} connected ${y.year.toLowerCase()}s`).join(' and ')} have had one.` : '';
      tips.push({ html: `Interviews start in <b>${e(first.year.toLowerCase())} year</b>.${e(earlyNote)} Use the first two years to build the skills and experience above.`,
        text: `Interviews start in ${first.year.toLowerCase()} year.${earlyNote} Use the first two years to build the skills and experience above.` });
    }
    const top = d.standouts[0];
    if (top) tips.push({ html: `The most-interviewed students pair <b>hands-on experience</b> (internships and projects) with a short list of tools employers use, like ${e((top.skills || []).slice(0, 3).join(', '))}.`,
      text: `The most-interviewed students pair hands-on experience (internships and projects) with tools employers use, like ${(top.skills || []).slice(0, 3).join(', ')}.` });
    return tips.slice(0, 4);
  }

  function html(d) {
    const s = d.summary || {};
    const tips = advice(d);
    const skills = ranked(d.skills).slice(0, 7);
    const habits = ranked(d.signals);
    const years = d.by_year.filter(y => y.students > 0);
    const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
    const standCard = (x, i) => {
      const has = [x.internships ? plural(x.internships, 'internship') : '', x.jobs > x.internships ? plural(x.jobs - x.internships, 'other job') : '', x.projects ? plural(x.projects, 'project') : '', x.leadership ? 'leadership role' : '', x.certs ? plural(x.certs, 'certification') : ''].filter(Boolean).join(' · ');
      return `<div class="ui-st"><strong>Student ${String.fromCharCode(65 + i)} · ${e(x.year || '')} · ${e(x.major)}</strong>
        <div class="out">${plural(x.connections, 'employer')} connected → ${plural(x.interviews, 'interview')}${x.offers ? ` → ${plural(x.offers, 'offer')}` : ''}</div>
        <div class="has">${e(has)}</div>${(x.skills || []).length ? `<div class="ui-tags">${x.skills.map(k => `<span>${e(k)}</span>`).join('')}</div>` : ''}</div>`;
    };
    return `
      <div class="ui-head"><div><h2>What gets students hired</h2><p class="subtle">From ${s.connected || 0} students with employer connections. ${s.interviewed || 0} got at least one interview and ${s.offers || 0} got an offer.</p></div></div>
      ${(s.connected || 0) < 50 ? '<p class="ui-early">Early data: these patterns get more reliable as more students connect with employers. Each one names how many students it is based on.</p>' : ''}
      ${tips.length ? `<div class="ui-advice"><div class="ui-advice-top"><h3>What to tell first- and second-years</h3><button type="button" class="ui-copy" id="uiCopy"><i class="fa-regular fa-copy"></i> Copy</button></div>
        <ol>${tips.map(t => `<li><span>${t.html}</span></li>`).join('')}</ol></div>` : ''}
      <div class="ui-grid">
        <div class="ui-box"><h3>Skills behind interviews</h3><p>Share of students who got an interview, with the skill vs without it. Skills listed by at least ${MIN} students.</p>
          ${skills.length ? skills.map(k => { const r = rate(k); return `<div class="ui-sk"><strong title="${e(k.name)}">${e(k.name)}</strong><div class="ui-bars"><div class="ui-bar"><i style="width:${r.w}%"></i></div><div class="ui-bar base"><i style="width:${r.wo}%"></i></div></div><span><b>${r.w}%</b>${k.iv_with} of ${k.n_with}</span></div>`; }).join('')
            + '<div class="ui-key"><span><i></i>Students with the skill</span><span><i class="base"></i>Students without it</span></div>' : '<p class="subtle">Not enough students yet.</p>'}
        </div>
        <div class="ui-box"><h3>What the most-interviewed students look like</h3><p>Anonymous profiles of the students with the most interviews.</p>
          ${d.standouts.length ? `<div class="ui-stand">${d.standouts.slice(0, 3).map(standCard).join('')}</div>` : '<p class="subtle">No interviews recorded yet.</p>'}
        </div>
      </div>
      <div class="ui-grid">
        <div class="ui-box"><h3>When students land interviews</h3><p>By year in school.</p>
          <div class="ui-years">${years.map(y => `<div class="ui-yr"><strong>${e(y.year)}</strong><div class="ui-bar"><i style="width:${pct(y.interviewed, y.connected)}%"></i></div><span>${y.interviewed} of ${y.connected} connected</span></div>`).join('')}</div>
        </div>
        <div class="ui-box"><h3>Profile habits</h3><p>Interview rate with vs without each habit. Shown once at least ${MIN} students are on each side.</p>
          ${habits.length ? `<table class="ui-habits"><thead><tr><th>Habit</th><th>With</th><th>Without</th></tr></thead><tbody>${habits.map(x => { const r = rate(x); return `<tr><td>${e(x.label)}</td><td class="${r.w > r.wo ? 'up' : ''}">${r.w}% <small>(${x.iv_with}/${x.n_with})</small></td><td>${r.wo}% <small>(${x.iv_without}/${x.n_without})</small></td></tr>`; }).join('')}</tbody></table>` : '<p class="subtle">Not enough variation yet.</p>'}
        </div>
      </div>`;
  }

  async function render() {
    const main = document.querySelector('main.university-page'); if (!main || !window.tapid) return;
    const { data, error } = await tapid.client.rpc('university_hiring_insights');
    if (error || !data) return;
    let sec = document.getElementById('universityInsights');
    if (!sec) {
      sec = document.createElement('section'); sec.id = 'universityInsights'; sec.className = 'card ui-sec';
      const kpis = document.getElementById('overviewKpis'), stats = document.getElementById('universityPipelineStats');
      if (stats) stats.before(sec); else if (kpis) kpis.after(sec); else main.prepend(sec);
    }
    sec.innerHTML = html(data);
    const btn = document.getElementById('uiCopy');
    if (btn) btn.onclick = async () => {
      const text = 'What gets students interviews (TapID data)\n' + advice(data).map((t, i) => `${i + 1}. ${t.text}`).join('\n');
      try { await navigator.clipboard.writeText(text); btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied'; } catch (_) { btn.textContent = 'Copy failed'; }
      setTimeout(() => { btn.innerHTML = '<i class="fa-regular fa-copy"></i> Copy'; }, 1800);
    };
  }
  const start = () => tapid.getUser().then(u => { if (u) render(); });
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
