/* TapID student Opportunities page: things to do, interviews (soonest first), offers and companies that are interested.
   Students never see recruiter notes, ratings or "not moving forward". */
(function () {
  const ROLE = { internship: 'Internship', full_time: 'Full-time', part_time: 'Part-time', co_op: 'Co-op' };
  const roleOf = i => i.role_type === 'other' ? (i.role_label || 'Other') : i.role_type === 'screening' ? 'Screening' : ROLE[i.role_type];
  const MODE = { video: 'Video call', in_person: 'In person', phone: 'Phone' };
  const e = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const dOnly = v => new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + 'T12:00:00' : v);
  const fmtDay = v => dOnly(v).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  const fmtShort = v => dOnly(v).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const fmtTime = v => new Date(v).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const money = o => o.salary == null ? '' : '$' + Number(o.salary).toLocaleString(undefined, { minimumFractionDigits: Number.isInteger(Number(o.salary)) ? 0 : 2, maximumFractionDigits: 2 }) + (o.salary_period === 'hour' ? '/hour' : '');
  const initials = n => ((n || '').replace(/\([^)]*\)/g, ' ').match(/[A-Za-z0-9]+/g) || ['?']).map(x => x[0]).slice(0, 2).join('').toUpperCase();
  const daysLeft = d => Math.floor((dOnly(d).setHours(23, 59, 59) - Date.now()) / 864e5);
  let data = { interested: [], interviews: [], offers: [] }, open = new Set(), sec, navBtn, dlg;

  const css = document.createElement('style');
  css.textContent = `
  .so-sec{margin:18px 0 8px;display:flex;justify-content:space-between;align-items:baseline;gap:10px}.so-sec h3{margin:0;font-size:1.02rem}.so-sec span{color:var(--muted,#66736d);font-size:.84rem}
  .so-day{display:flex;align-items:center;gap:10px;font-size:1rem;font-weight:800;color:#17211d;margin:16px 0 8px;padding-bottom:6px;border-bottom:2px solid #e3e8e0}
  .so-bar{background:#fff;border:1px solid var(--line,#e2e7e2);border-radius:14px;margin-bottom:8px;overflow:hidden}.so-bar.open{border-color:var(--green,#154734)}.so-bar.need{border-color:#e9c9a8;background:#fffdf9}
  .so-hd{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:12px;padding:12px 14px;cursor:pointer}.so-hd:hover{background:#fafbf8}.so-hd:focus-visible{outline:2px solid var(--green,#154734);outline-offset:-2px}
  .so-row{display:flex;align-items:center;gap:12px;padding:12px 14px;flex-wrap:wrap}
  .so-tm{min-width:78px;color:var(--green,#154734);font-weight:800;font-size:.92rem}
  .so-av{width:34px;height:34px;border-radius:50%;background:#e7f1ea;color:#154734;font-size:.78rem;font-weight:800;display:grid;place-items:center;flex:none}
  .so-nm{flex:1;min-width:140px}@media(max-width:640px){.so-hd{gap:8px!important;padding:10px!important}.so-nm{min-width:0}.so-tm{min-width:0}.so-hd>.so-nm~.so-pill{display:none}.so-av{display:none}}.so-nm strong{display:block;font-size:.95rem}.so-nm small{color:var(--muted,#66736d)}
  .so-pill{font-size:.74rem;font-weight:700;padding:3px 10px;border-radius:999px;white-space:nowrap;background:#eef1ee;color:#4a5650}.so-pill.g{background:#e7f1ea;color:#154734}.so-pill.y{background:#fbf1d8;color:#7a5a0c}.so-pill.r{background:#fdeee4;color:#9a3412}
  .so-ch{color:var(--muted,#66736d);transition:transform .15s}.open .so-ch{transform:rotate(180deg)}
  .so-dt{display:none;border-top:1px solid #eef1ee;padding:12px 14px 14px;background:#fcfdfb}.open .so-dt{display:block}
  .so-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px}.so-grid small{display:block;color:#778078;font-size:.74rem}.so-grid span{overflow-wrap:anywhere}
  .so-acts{display:flex;gap:8px;flex-wrap:wrap}.so-acts .btn,.so-row .btn{width:auto;padding:7px 14px;font-size:.84rem}
  .so-quote{border-left:3px solid #cfdccb;padding:2px 0 2px 12px;margin:10px 0}.so-quote small{color:var(--muted,#66736d)}.so-quote p{margin:2px 0 0;color:var(--ink,#17211d);white-space:pre-wrap}.so-file{margin-top:12px}.so-file input{display:block;margin-top:6px;font:inherit;max-width:100%}.so-dlg textarea{width:100%;box-sizing:border-box;margin-top:6px;padding:10px;border:1px solid #dfe6dc;border-radius:10px;font:inherit}.so-none{margin-top:14px;border-top:1px solid #eef1ee;padding-top:12px}.so-others{display:grid;gap:8px;margin:12px 0}.so-others label{display:flex;gap:10px;align-items:center;border:1px solid #e3e8e0;border-radius:12px;padding:10px 12px;cursor:pointer}.so-others small{display:block;color:var(--muted,#66736d)}.so-eyebrow{font-size:.7rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#8a6a10}.so-offer{margin:12px 0}.so-fine{font-size:.82rem;color:var(--muted,#66736d);margin:8px 0 0}.so-dlg-acts{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:16px}.so-dlg-acts .btn{width:auto}.so-dlg .btn-danger{background:#b42318;border-color:#b42318;color:#fff}
  .so-short{display:none}@media(max-width:1100px){.so-long{display:none}.so-short{display:inline}}
  .so-armed{outline:3px solid #f1d58a;outline-offset:2px}
  .so-start strong{display:block;color:var(--ink,#16241c);font-size:1.02rem}.so-start p{margin:6px 0 14px}
  .so-empty{border:1px dashed var(--line,#d6ddd6);border-radius:14px;padding:16px;color:var(--muted,#66736d);background:#fbfcfb}
  .so-dlg{border:0;border-radius:18px;padding:20px;width:min(460px,94vw);max-height:90vh}.so-dlg::backdrop{background:rgba(16,32,24,.45)}.so-dlg h2{margin:0 0 4px;font-size:1.15rem}.so-dlg p{margin:0 0 8px;color:var(--muted,#66736d);font-size:.9rem}
  .so-slots{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px}.so-slots button{border:1px solid #cfd8d2;background:#fff;border-radius:999px;padding:8px 14px;font-weight:700;cursor:pointer;font-size:.86rem}.so-slots button:hover{background:var(--green,#154734);color:#fff;border-color:var(--green,#154734)}
  .so-link{border:0;background:none;color:var(--green,#154734);font-weight:800;cursor:pointer;padding:0;font-size:.84rem}
  .so-err{color:#b42318;font-size:.86rem;margin-top:8px}
  .dashboard-nav-item.so-sub{padding-left:30px;font-size:.92em}#spTodo .so-bar{margin:8px 0}`;
  css.textContent += `.so-nm strong,.so-sec h3,.so-grid span,.so-tm{color:var(--ink,#17211d)}.so-tm{color:var(--green,#154734)}`;
  document.head.appendChild(css);

  const rpc = async (fn, args) => { const { data: d, error } = await tapid.client.rpc(fn, args); if (error) throw error; return d; };
  const say = (m, kind) => { const g = document.getElementById('message') || document.getElementById('globalMessage'); if (g && tapid.setMessage) tapid.setMessage(g, m, kind || 'success'); };

  function build() {
    const after = document.getElementById('dash-connections') || document.querySelector('.dashboard-section[data-section="home"]');
    const navAfter = document.querySelector('.dashboard-nav-item[data-target="messages"]') || document.querySelector('.dashboard-nav-item[data-target="home"]');
    if (!after || !navAfter) return false;
    sec = document.createElement('section'); sec.className = 'dashboard-section card'; sec.dataset.section = 'hiring'; sec.id = 'dash-hiring'; sec.hidden = true;
    sec.innerHTML = `<div class="section-head"><div><div class="eyebrow">Your job search</div><h2>Interviews &amp; offers</h2><p class="subtle">Interviews and offers from employers, in one place.</p></div></div><div id="soBody"><div class="so-empty">Loading…</div></div>`;
    after.parentNode.insertBefore(sec, after.nextSibling);
    navBtn = document.createElement('button'); navBtn.type = 'button'; navBtn.className = 'dashboard-nav-item'; navBtn.dataset.target = 'hiring';
    navBtn.innerHTML = '<i class="fa-solid fa-briefcase"></i><span><span class="so-long">Interviews &amp; offers</span><span class="so-short">Interviews</span></span><b class="nav-count" id="soCount" hidden>0</b>';
    navAfter.parentNode.insertBefore(navBtn, navAfter.nextSibling);
    navBtn.addEventListener('click', ev => { ev.stopPropagation(); showMe(); });
    // The base page does not know this section, so hide it whenever another section is opened.
    document.addEventListener('click', ev => {
      const t = ev.target.closest('.dashboard-nav-item,[data-jump],.sp-kpi'); if (!t || t === navBtn || (sec.contains(t) && !t.dataset.jump)) return;
      if (t.dataset.jump === 'hiring') { ev.preventDefault(); ev.stopPropagation(); showMe(); return; } // phone bottom bar
      sec.hidden = true; navBtn.classList.remove('active');
    }, true);
    window.addEventListener('hashchange', () => { if (location.hash === '#hiring') showMe(); });
    sec.addEventListener('click', onClick);
    return true;
  }
  // Two-click confirm in the page: the first click turns the button into the confirmation, the second one goes through.
  function sure(b, label, note) {
    if (b.dataset.armed) { delete b.dataset.armed; return true; }
    const old = b.textContent; b.dataset.armed = '1'; b.textContent = label; b.classList.add('so-armed');
    if (note) say(note, 'info');
    setTimeout(() => { if (b.isConnected && b.dataset.armed) { delete b.dataset.armed; b.textContent = old; b.classList.remove('so-armed'); } }, 12000);
    return false;
  }
  function showMe() {
    document.querySelectorAll('.dashboard-section').forEach(s => s.hidden = s !== sec);
    const chips = document.querySelector('.pf-chips'); if (chips) chips.hidden = true;
    document.querySelectorAll('.dashboard-nav-item').forEach(b => { b.classList.toggle('active', b === navBtn); b.setAttribute('aria-current', b === navBtn ? 'page' : 'false'); });
    if (history.replaceState) history.replaceState(null, '', '#hiring');
    window.scrollTo({ top: 0, behavior: 'auto' }); load();
  }
  // Home shows one line that points here, instead of a second copy of offers and interviews.
  function homeSummary() {
    const box = document.getElementById('spTodo'); if (!box) return;
    const ints = data.interviews || [], todo = ints.filter(i => i.status === 'proposed').length + (data.offers || []).filter(o => !o.response).length;
    const next = ints.filter(i => i.status === 'scheduled').sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at))[0];
    box.innerHTML = (todo ? `<div class="so-bar need"><div class="so-row"><span class="so-nm"><strong>${todo} thing${todo === 1 ? '' : 's'} to do</strong><small>An employer is waiting on you.</small></span><button type="button" class="btn btn-primary" data-so-open>See what's waiting</button></div></div>` : '')
      + (next ? `<div class="so-bar"><div class="so-row"><span class="so-nm"><strong>Interview with ${e(next.company)}</strong><small>${e(fmtDay(next.scheduled_at) + ' · ' + fmtTime(next.scheduled_at))}</small></span><button type="button" class="btn btn-secondary" data-so-open>Details</button></div></div>` : '');
    box.querySelectorAll('[data-so-open]').forEach(b => b.onclick = showMe);
    // Say what each employer actually wants, instead of a generic status.
    const want = new Map(), put = (x, label, cls, rank) => { [String(x.connection_id || ''), x.company].forEach(k => { if (k && (!want.has(k) || want.get(k)[2] < rank)) want.set(k, [label, cls, rank]); }); };
    (data.interested || []).forEach(x => put(x, 'Interested in you', '', 1));
    ints.forEach(i => { if (i.status === 'proposed') put(i, 'Wants to interview you', 'offer', 3); else if (i.status === 'reschedule_requested') put(i, 'Sending new times', '', 2); else if (i.status === 'scheduled') put(i, 'Interview booked', 'ok', 4); });
    (data.offers || []).forEach(o => put(o, o.response === 'accepted' ? 'Offer accepted' : o.response === 'declined' ? 'Offer declined' : 'Offer waiting on you', o.response === 'accepted' ? 'ok' : o.response ? '' : 'offer', o.response ? 6 : 5));
    document.querySelectorAll('#studentPipelineCard .sp-badge[data-conn]').forEach(b => { const w = want.get(b.dataset.conn) || want.get(b.dataset.co); if (w) { b.textContent = w[0]; b.className = 'sp-badge ' + w[1]; } });
  }
  // Shorter sidebar: profile sections tuck under Profile, and Messages only shows when there is something unread.
  function tidyNav() {
    const subs = ['experience', 'projects', 'skills', 'organizations', 'certifications', 'recommendations'];
    const btn = t => document.querySelector(`.dashboard-nav-item[data-target="${t}"]`);
    const prof = btn('profile'); if (!prof) return;
    const label = prof.querySelector('span'); if (label) label.textContent = 'Profile';
    const sync = () => {
      const active = document.querySelector('.dashboard-nav-item.active')?.dataset.target;
      const openGroup = active === 'profile' || subs.includes(active);
      subs.forEach(t => { const b = btn(t); if (b) b.hidden = true; }); // these live in the section list on the Profile page now
      const msg = btn('messages'); if (msg) msg.hidden = false;
    };
    document.addEventListener('click', () => setTimeout(sync, 0));
    const cnt = document.getElementById('messageNavCount'); if (cnt) new MutationObserver(sync).observe(cnt, { attributes: true });
    sync();
  }
  window.tapidOpportunities = { show: showMe, homeSummary };

  const where = i => i.mode === 'video' ? 'Link' : i.mode === 'in_person' ? 'Where' : 'Phone';
  function interviewBar(i) {
    const key = 'i' + i.id, isLink = i.mode === 'video' && /^https:\/\//i.test(i.location || '');
    return `<div class="so-bar${open.has(key) ? ' open' : ''}" data-key="${key}"><button type="button" class="so-hd" aria-expanded="${open.has(key)}"><span class="so-tm">${e(fmtTime(i.scheduled_at))}</span><span class="so-av">${e(initials(i.company))}</span><span class="so-nm"><strong>Interview · ${e(i.company)}</strong><small>${e(MODE[i.mode])} · ${i.duration_min} min${i.mode === 'in_person' && i.location ? ' · ' + e(i.location) : ''}</small></span>${i.role_type ? `<span class="so-pill g">${roleOf(i)}</span>` : ''}<i class="fa-solid fa-chevron-down so-ch"></i></button>
      <div class="so-dt"><div class="so-grid"><div><small>When</small><span>${e(fmtDay(i.scheduled_at) + ' · ' + fmtTime(i.scheduled_at))}</span></div><div><small>Interview for</small><span>${roleOf(i) || 'Not specified'}</span></div><div><small>Length</small><span>${i.duration_min} min</span></div><div><small>${where(i)}</small><span>${e(i.location || 'The company will share details')}</span></div></div>
      <div class="so-acts">${isLink ? `<a class="btn btn-primary" target="_blank" rel="noopener noreferrer" href="${e(i.location)}">Join call</a>` : ''}<button class="btn btn-secondary" data-act="ics" data-i="${i.id}">Add to calendar</button><button class="btn btn-secondary" data-act="newtimes" data-i="${i.id}">Ask for a different time</button><button class="so-link" data-act="withdraw" data-c="${i.connection_id}" data-n="${e(i.company)}">Withdraw</button></div></div></div>`;
  }
  function offerBar(o) {
    const key = 'o' + o.connection_id, openOffer = !o.response, dl = o.deadline ? daysLeft(o.deadline) : null;
    const pill = o.response === 'accepted' ? '<span class="so-pill g">Accepted</span>' : o.response === 'declined' ? '<span class="so-pill r">Declined</span>'
      : dl == null ? '<span class="so-pill">Open</span>' : dl < 0 ? '<span class="so-pill r">Deadline passed</span>' : dl === 0 ? '<span class="so-pill y">Due today</span>' : `<span class="so-pill${dl <= 3 ? ' y' : ''}">${dl} day${dl === 1 ? '' : 's'} left</span>`;
    const sub = [ROLE[o.offer_type], money(o), o.start_date ? 'starts ' + fmtShort(o.start_date) : ''].filter(Boolean).join(' · ');
    const byEmp = o.response && o.closed_by === 'employer';
    return `<div class="so-bar${open.has(key) ? ' open' : ''}" data-key="${key}"><button type="button" class="so-hd" aria-expanded="${open.has(key)}"><span class="so-tm">${pill}</span><span class="so-av">${e(initials(o.company))}</span><span class="so-nm"><strong>${e(o.title ? o.title + ' · ' + o.company : 'Offer · ' + o.company)}</strong><small>${e(sub)}</small></span><i class="fa-solid fa-chevron-down so-ch"></i></button>
      <div class="so-dt"><div class="so-grid"><div><small>Role</small><span>${e(o.title || ROLE[o.offer_type] || '')}</span></div><div><small>Pay</small><span>${e(money(o) || 'See your offer letter')}${o.salary != null && o.salary_period !== 'hour' ? ' per year' : ''}</span></div><div><small>Location</small><span>${e(o.location || 'See your offer letter')}</span></div><div><small>Start date</small><span>${o.start_date ? e(fmtShort(o.start_date)) : 'See your offer letter'}</span></div><div><small>Answer needed by</small><span>${o.deadline ? e(fmtDay(o.deadline)) : 'No deadline given'}</span></div></div>
      ${byEmp ? `<p class="subtle" style="margin:0 0 10px">${e(o.company)} marked this offer as ${e(o.response)}. If that is not right, you can change it.</p>` : ''}
      <div class="so-acts"><button class="btn btn-secondary" data-act="offer" data-c="${o.connection_id}">View offer</button>${openOffer || byEmp ? `<button class="btn ${o.response === 'accepted' ? 'btn-secondary' : 'btn-primary'}" data-act="accept" data-c="${o.connection_id}" data-n="${e(o.company)}"${o.response === 'accepted' ? ' hidden' : ''}>Accept</button><button class="btn btn-secondary" data-act="decline" data-c="${o.connection_id}" data-n="${e(o.company)}"${o.response === 'declined' ? ' hidden' : ''}>${byEmp ? 'I declined this offer' : 'Decline'}</button>` : ''}</div></div></div>`;
  }

  function render() {
    const body = document.getElementById('soBody'); if (!body) return;
    const ints = data.interviews || [], offs = data.offers || [], intr = data.interested || [];
    const toPick = ints.filter(i => i.status === 'proposed'), sched = ints.filter(i => i.status === 'scheduled'), waitCo = ints.filter(i => i.status === 'reschedule_requested');
    const openOffers = offs.filter(o => !o.response), closed = offs.filter(o => o.response);
    const todo = toPick.length + openOffers.length;
    const cnt = document.getElementById('soCount'); if (cnt) { cnt.hidden = !todo; cnt.textContent = todo; }
    const dot = document.getElementById('sdOppDot'); if (dot) dot.hidden = !todo;
    let h = '';
    if (!ints.length && !offs.length && !intr.length) { body.innerHTML = `<div class="so-empty so-start"><strong>Nothing here yet, and that's normal.</strong><p>This page fills in after you meet employers. When a company you connected with wants to interview you or sends an offer, it shows up here and you can answer in one tap.</p><button type="button" class="btn btn-primary" data-jump="career-fairs">See upcoming career fairs</button></div>`; return; }
    if (todo) {
      h += `<div class="so-sec" style="margin-top:4px"><h3>To do</h3><span>${todo}</span></div>`;
      h += toPick.map(i => `<div class="so-bar need"><div class="so-row"><span class="so-av">${e(initials(i.company))}</span><span class="so-nm"><strong>${e(i.company)} wants to interview you</strong><small>${[roleOf(i), MODE[i.mode], i.duration_min + ' min'].filter(Boolean).join(' · ')}</small></span>${(i.slots || []).length ? `<button class="btn btn-primary" data-act="pick" data-i="${i.id}">Pick a time</button>` : `<button class="btn btn-secondary" data-act="newtimes" data-i="${i.id}">Ask for new times</button>`}</div></div>`).join('');
      h += openOffers.map(o => `<div class="so-bar need"><div class="so-row"><span class="so-av">${e(initials(o.company))}</span><span class="so-nm"><strong>Offer from ${e(o.company)}</strong><small>${e([o.title, ROLE[o.offer_type], money(o), o.deadline ? 'answer by ' + fmtShort(o.deadline) : ''].filter(Boolean).join(' · '))}</small></span><button class="btn btn-primary" data-act="offer" data-c="${o.connection_id}">View offer</button></div></div>`).join('');
    }
    h += `<div class="so-sec"><h3>Interviews</h3><span>${sched.length} coming up</span></div>`;
    if (!sched.length && !waitCo.length) h += `<div class="so-empty">${toPick.length ? 'Nothing scheduled yet. Pick a time above and it will show up here.' : 'No interviews scheduled yet. When an employer sends times, they show up here.'}</div>`;
    let last = '';
    sched.forEach(i => { const d = fmtDay(i.scheduled_at); if (d !== last) { h += `<div class="so-day">${e(d)}</div>`; last = d; } h += interviewBar(i); });
    h += waitCo.map(i => `<div class="so-bar"><div class="so-row"><span class="so-tm"><span class="so-pill y">Waiting</span></span><span class="so-av">${e(initials(i.company))}</span><span class="so-nm"><strong>${e(i.company)}</strong><small>You asked for different times. Waiting on the company.</small></span></div></div>`).join('');
    h += `<div class="so-sec"><h3>Offers</h3><span>${openOffers.length} open · ${closed.filter(o => o.response === 'accepted').length} accepted</span></div>`;
    h += offs.length ? openOffers.map(offerBar).join('') + closed.map(offerBar).join('') : `<div class="so-empty">No offers yet.</div>`;
    if (intr.length) {
      h += `<div class="so-sec"><h3>Interested in you</h3><span>${intr.length} compan${intr.length === 1 ? 'y' : 'ies'}</span></div>`;
      h += intr.map(x => `<div class="so-bar"><div class="so-row"><span class="so-av">${e(initials(x.company))}</span><span class="so-nm"><strong>${e(x.company)}</strong><small>${x.note ? '“' + e(x.note) + '”' : 'Marked you as a candidate they want to talk to.'}</small></span><span class="so-pill">${e(fmtShort(x.at))}</span></div></div>`).join('');
    }
    body.innerHTML = h;
  }

  function pickDialog(i) {
    if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'so-dlg'; document.body.appendChild(dlg); }
    const byDay = {}; (i.slots || []).forEach(s => (byDay[fmtDay(s)] = byDay[fmtDay(s)] || []).push(s));
    dlg.innerHTML = `<h2>Pick a time with ${e(i.company)}</h2><p>${[roleOf(i), MODE[i.mode], i.duration_min + ' minutes'].filter(Boolean).join(' · ')}. Times are shown in your time zone.</p>
      ${Object.entries(byDay).map(([d, list]) => `<div class="so-day">${e(d)}</div><div class="so-slots">${list.map(s => `<button type="button" data-slot="${e(s)}">${e(fmtTime(s))}</button>`).join('')}</div>`).join('')}
      <div class="so-err" role="alert" hidden></div><div style="display:flex;justify-content:space-between;gap:10px;margin-top:14px;flex-wrap:wrap"><button type="button" class="so-link" data-none>None of these work</button><button type="button" class="btn btn-secondary" style="width:auto" data-x>Cancel</button></div>
      <div class="so-none" hidden><label for="soAvail"><strong>When are you free?</strong></label><textarea id="soAvail" rows="3" maxlength="400" placeholder="For example: weekdays after 2 pm, or any time Friday."></textarea><div class="so-dlg-acts"><button type="button" class="btn btn-primary" data-send-none>Ask for new times</button><button type="button" class="so-link" data-wd>I'm no longer interested</button></div></div>`;
    const err = dlg.querySelector('.so-err');
    const run = async fn => { err.hidden = true; try { await fn(); dlg.close(); await load(); } catch (x) { err.textContent = x.message || 'Could not save that.'; err.hidden = false; } };
    dlg.querySelector('[data-x]').onclick = () => dlg.close();
    dlg.querySelector('[data-none]').onclick = ev => { ev.currentTarget.hidden = true; dlg.querySelector('.so-none').hidden = false; dlg.querySelector('#soAvail').focus(); };
    dlg.querySelector('[data-wd]').onclick = () => withdrawDialog(i.connection_id, i.company);
    dlg.querySelector('[data-send-none]').onclick = () => run(async () => {
      const note = dlg.querySelector('#soAvail').value.trim();
      if (!note) { dlg.querySelector('#soAvail').focus(); throw new Error(`Tell ${i.company} when you are free.`); }
      await rpc('student_interview_action', { p_interview_id: i.id, p_action: 'new_times', p_note: note });
      say(`${i.company} was asked for different times.`);
    });
    dlg.querySelectorAll('[data-slot]').forEach(b => b.onclick = () => run(async () => { await rpc('student_interview_action', { p_interview_id: i.id, p_action: 'pick', p_slot: b.dataset.slot }); say(`Interview with ${i.company} booked for ${fmtDay(b.dataset.slot)} at ${fmtTime(b.dataset.slot)}.`); }));
    dlg.showModal();
  }

  // A typed note goes into the same message thread the company already reads.
  async function sendNote(connectionId, text) {
    try {
      const list = (typeof currentEmployerConnections !== 'undefined' && currentEmployerConnections) || [];
      const co = (list.find(x => String(x.id) === String(connectionId)) || {}).company_id, u = await tapid.getUser();
      if (!co || !u) return;
      await tapid.client.from('connection_messages').insert({ student_user_id: u.id, company_id: co, sender_user_id: u.id, sender_role: 'student', body: text.slice(0, 1900) });
    } catch (_) { /* the request itself already went through */ }
  }
  function newTimesDialog(i) {
    ensureDlg();
    dlg.innerHTML = `<h2>Ask ${e(i.company)} for a different time?</h2><p>This releases the time you booked.</p>
      <label for="soNtNote"><strong>When are you free?</strong></label><textarea id="soNtNote" rows="3" maxlength="400" placeholder="For example: weekdays after 2 pm, or any time Friday."></textarea>
      <div class="so-err" role="alert" hidden></div><div class="so-dlg-acts"><button type="button" class="btn btn-primary" data-yes>Ask for new times</button><button type="button" class="btn btn-secondary" data-x>Keep my time</button></div>`;
    dlg.querySelector('[data-x]').onclick = () => dlg.close();
    dlg.querySelector('[data-yes]').onclick = async ev => {
      const b = ev.currentTarget, err = dlg.querySelector('.so-err'); b.disabled = true; err.hidden = true;
      try { const note = dlg.querySelector('#soNtNote').value.trim(); if (!note) { dlg.querySelector('#soNtNote').focus(); throw new Error(`Tell ${i.company} when you are free.`); }
        await rpc('student_interview_action', { p_interview_id: i.id, p_action: 'new_times', p_note: note }); dlg.close(); say(`${i.company} was asked for different times.`); await load(); }
      catch (x) { b.disabled = false; err.textContent = x.message || 'Could not save that.'; err.hidden = false; }
    };
    if (!dlg.open) dlg.showModal();
  }
  function ensureDlg() { if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'so-dlg'; document.body.appendChild(dlg); } return dlg; }
  function withdrawDialog(connectionId, company) {
    ensureDlg();
    dlg.innerHTML = `<h2>Withdraw from ${e(company)}?</h2><p>This cancels any interview with them and tells ${e(company)} you are no longer in the running. You stay connected and can still message them.</p>
      <label for="soWdNote"><strong>Your message to ${e(company)}</strong></label><textarea id="soWdNote" rows="4" maxlength="300" placeholder="Write it the way you would in an email."></textarea>
      <div class="so-err" role="alert" hidden></div><div class="so-dlg-acts"><button type="button" class="btn btn-danger" data-yes>Yes, withdraw</button><button type="button" class="btn btn-secondary" data-x>Keep it</button></div>`;
    dlg.querySelector('[data-x]').onclick = () => dlg.close();
    dlg.querySelector('[data-yes]').onclick = async ev => {
      const b = ev.currentTarget, err = dlg.querySelector('.so-err'); b.disabled = true; err.hidden = true;
      try { const note = dlg.querySelector('#soWdNote').value.trim(); if (!note) { dlg.querySelector('#soWdNote').focus(); throw new Error(`Write a short message to ${company} first.`); }
        await rpc('student_withdraw', { p_connection_id: +connectionId, p_note: note }); dlg.close(); say(`You withdrew from ${company}.`); await load(); }
      catch (x) { b.disabled = false; err.textContent = x.message || 'Could not save that.'; err.hidden = false; }
    };
    if (!dlg.open) dlg.showModal();
  }
  // After accepting one offer, offer to tell every other company still waiting on this student.
  function othersDialog(acceptedId, acceptedCompany) {
    const map = new Map();
    (data.interviews || []).forEach(i => { if (String(i.connection_id) !== String(acceptedId)) map.set(String(i.connection_id), [i.company, i.status === 'scheduled' ? 'Interview booked' : 'Interview being scheduled']); });
    (data.offers || []).forEach(o => { if (!o.response && String(o.connection_id) !== String(acceptedId)) map.set(String(o.connection_id), [o.company, 'Open offer']); });
    if (!map.size) return;
    ensureDlg();
    dlg.innerHTML = `<h2>Let the other companies know?</h2><p>You accepted ${e(acceptedCompany)}. These are still waiting on you. Withdrawing is the courteous way to close them out.</p>
      <div class="so-others">${[...map].map(([id, v]) => `<label><input type="checkbox" value="${e(id)}" checked> <span><strong>${e(v[0])}</strong><small>${e(v[1])}</small></span></label>`).join('')}</div>
      <label for="soOthNote"><strong>Your message to them</strong></label><textarea id="soOthNote" rows="3" maxlength="300" placeholder="Write it the way you would in an email. Each company gets this message."></textarea>
      <div class="so-err" role="alert" hidden></div><div class="so-dlg-acts"><button type="button" class="btn btn-primary" data-yes>Withdraw from selected</button><button type="button" class="btn btn-secondary" data-x>Not now</button></div>`;
    dlg.querySelector('[data-x]').onclick = () => dlg.close();
    dlg.querySelector('[data-yes]').onclick = async ev => {
      const b = ev.currentTarget, err = dlg.querySelector('.so-err'), ids = [...dlg.querySelectorAll('.so-others input:checked')].map(x => x.value); b.disabled = true; err.hidden = true;
      try { const note = dlg.querySelector('#soOthNote').value.trim(); if (ids.length && !note) { dlg.querySelector('#soOthNote').focus(); throw new Error('Write a short message first.'); }
        for (const id of ids) await rpc('student_withdraw', { p_connection_id: +id, p_note: note }); dlg.close(); if (ids.length) say(`${ids.length} compan${ids.length === 1 ? 'y was' : 'ies were'} told you withdrew.`); await load(); }
      catch (x) { b.disabled = false; err.textContent = x.message || 'Could not save that.'; err.hidden = false; }
    };
    if (!dlg.open) dlg.showModal();
  }

  // One place to read an offer and answer it: details first, then a separate confirmation screen.
  function offerDialog(o, ask) {
    if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'so-dlg'; document.body.appendChild(dlg); }
    const openOffer = !o.response, byEmp = o.response && o.closed_by === 'employer', mine = o.response && o.closed_by === 'student', dl = o.deadline ? daysLeft(o.deadline) : null;
    const row = (k, v) => `<div><small>${k}</small><span>${v}</span></div>`;
    const view = () => {
      dlg.innerHTML = `<div class="so-eyebrow">${openOffer ? 'Offer' : o.response === 'accepted' ? 'Offer · accepted' : 'Offer · declined'}</div><h2>${e(o.title || ROLE[o.offer_type] || 'Offer')}</h2><p>${e(o.company)}</p>
        <div class="so-grid so-offer">${row('Type', e(ROLE[o.offer_type] || 'Not specified'))}${row('Pay', e(money(o) || 'See your offer letter') + (o.salary != null && o.salary_period !== 'hour' ? ' per year' : ''))}${row('Location', e(o.location || 'See your offer letter'))}${row('Start date', o.start_date ? e(fmtDay(o.start_date)) : 'See your offer letter')}${row('Answer needed by', o.deadline ? e(fmtDay(o.deadline)) + (openOffer && dl != null ? ` <b class="so-pill${dl <= 3 ? ' y' : ''}${dl < 0 ? ' r' : ''}">${dl < 0 ? 'Deadline passed' : dl === 0 ? 'Due today' : dl + ' day' + (dl === 1 ? '' : 's') + ' left'}</b>` : '') : 'No deadline given')}${o.sent_at ? row('Sent', e(fmtDay(o.sent_at))) : ''}</div>
        ${o.message ? `<div class="so-quote"><small>Message from ${e(o.company)}</small><p>${e(o.message)}</p></div>` : ''}
        ${o.letter_path ? `<button type="button" class="btn btn-secondary" style="width:auto" data-offer-file="${e(o.letter_path)}"><i class="fa-solid fa-paperclip"></i> ${e(o.letter_name || 'Offer letter')}</button>` : ''}
        <p class="so-fine">This is a summary. The official offer letter comes from ${e(o.company)}, and you still sign it with them. Your answer here tells ${e(o.company)} and your university. Your university sees pay only as part of an average, never next to your name.</p>
        ${byEmp ? `<p class="so-fine"><strong>${e(o.company)} recorded this as ${o.response}.</strong> If that is not right, you can change it.</p>` : ''}
        ${openOffer && dl != null && dl < 0 ? `<p class="so-fine"><strong>The answer-by date has passed.</strong> You can still answer here unless ${e(o.company)} closes the offer, but check with them first.</p>` : ''}
        ${mine ? `<p class="so-fine">You ${o.response} this offer. You can change your answer for 24 hours; after that, contact ${e(o.company)} directly.</p>` : ''}
        <div class="so-err" role="alert" hidden></div>
        <div class="so-dlg-acts">${mine ? `<button type="button" class="btn btn-secondary" data-go="${o.response === 'accepted' ? 'decline' : 'accept'}">Change my answer</button>` : ''}${openOffer || byEmp ? `<button type="button" class="btn btn-primary" data-go="accept">${byEmp && o.response === 'accepted' ? 'Keep as accepted' : 'Accept offer'}</button><button type="button" class="btn btn-secondary" data-go="decline">${byEmp && o.response === 'declined' ? 'Keep as declined' : 'Decline'}</button>` : ''}<button type="button" class="so-link" data-x>Close</button></div>`;
      dlg.querySelector('[data-x]').onclick = () => dlg.close();
      dlg.querySelectorAll('[data-go]').forEach(b => b.onclick = () => confirmStep(b.dataset.go === 'accept'));
    };
    const confirmStep = yes => {
      dlg.innerHTML = `<h2>${yes ? 'Accept' : 'Decline'} the offer from ${e(o.company)}?</h2>
        <p>${e([o.title, ROLE[o.offer_type], money(o)].filter(Boolean).join(' · '))}</p>
        <label for="soAnsNote"><strong>Your message to ${e(o.company)}</strong></label>
        <textarea id="soAnsNote" rows="5" maxlength="600" placeholder="${yes ? 'Write your acceptance the way you would in an email.' : 'Write your reply the way you would in an email.'}"></textarea>
        <p class="so-fine" style="margin-top:4px">${e(o.company)} reads exactly what you write here. Nothing is sent for you.</p>
        ${yes ? `<div class="so-file"><label for="soAnsFile"><strong>Signed offer letter</strong> <span class="so-fine" style="display:inline">(optional)</span></label>
          <input type="file" id="soAnsFile" accept="application/pdf,image/png,image/jpeg,image/webp">
          <p class="so-fine">If ${e(o.company)} sent you a letter to sign, attach it here to return it. PDF or photo, up to 10 MB. Only you and ${e(o.company)} can open it. Your university never sees it.</p></div>` : ''}
        <p class="so-fine">${yes ? `${e(o.company)} and your university will see that you accepted.` : `${e(o.company)} will be told you declined. This closes the offer.`}</p>
        <div class="so-err" role="alert" hidden></div>
        <div class="so-dlg-acts"><button type="button" class="btn ${yes ? 'btn-primary' : 'btn-danger'}" data-yes>${yes ? 'Accept and send' : 'Decline and send'}</button><button type="button" class="btn btn-secondary" data-back>Go back</button></div>`;
      dlg.querySelector('[data-back]').onclick = view;
      dlg.querySelector('[data-yes]').onclick = async ev => {
        const b = ev.currentTarget, err = dlg.querySelector('.so-err'), label = b.textContent; b.disabled = true; err.hidden = true;
        try {
          const note = dlg.querySelector('#soAnsNote').value.trim() || null, f = yes ? dlg.querySelector('#soAnsFile').files[0] : null;
          if (!note) { dlg.querySelector('#soAnsNote').focus(); throw new Error(`Write a short message to ${o.company} first.`); }
          let path = null;
          if (f) {
            if (f.size > 10 * 1024 * 1024) throw new Error('That file is larger than 10 MB. Try a smaller PDF or photo.');
            if (!/^(application\/pdf|image\/(png|jpeg|webp))$/.test(f.type)) throw new Error('Attach a PDF or a photo (PNG or JPG).');
            b.textContent = 'Uploading…';
            const u = await tapid.getUser(); if (!u) throw new Error('Please sign in again.');
            path = `${u.id}/${o.connection_id}/${Date.now()}-${f.name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80)}`;
            const up = await tapid.client.storage.from('offer-returns').upload(path, f, { contentType: f.type, upsert: false });
            if (up.error) throw new Error('The file could not be uploaded. ' + (up.error.message || ''));
          }
          b.textContent = 'Sending…';
          await rpc('student_respond_offer', { p_connection_id: +o.connection_id, p_accept: yes, p_note: note, p_file_path: path, p_file_name: f ? f.name.slice(0, 160) : null });
          dlg.close(); say(yes ? `You accepted the offer from ${o.company}. Congratulations!` : `You declined the offer from ${o.company}.`); await load(); if (yes) othersDialog(o.connection_id, o.company);
        } catch (x) { b.disabled = false; b.textContent = label; err.textContent = x.message || 'Could not save that.'; err.hidden = false; }
      };
    };
    if (ask === 'accept' || ask === 'decline') confirmStep(ask === 'accept'); else view();
    if (!dlg.open) dlg.showModal();
  }

  function ics(i) {
    const z = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const esc = s => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
    const end = new Date(new Date(i.scheduled_at).getTime() + i.duration_min * 6e4);
    const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TapID//Interviews//EN', 'BEGIN:VEVENT', `UID:tapid-interview-${i.id}@tapidcard.com`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(i.scheduled_at)}`, `DTEND:${z(end)}`, `SUMMARY:${esc('Interview with ' + i.company)}`, `LOCATION:${esc(i.location || MODE[i.mode])}`, `DESCRIPTION:${esc([roleOf(i), MODE[i.mode], i.location].filter(Boolean).join(' · '))}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })); a.download = 'tapid-interview.ics'; document.body.appendChild(a); a.click(); a.remove();
  }

  async function onClick(ev) {
    const hd = ev.target.closest('.so-hd');
    if (hd) { const bar = hd.parentNode, k = bar.dataset.key, o = bar.classList.toggle('open'); hd.setAttribute('aria-expanded', o); o ? open.add(k) : open.delete(k); return; }
    const b = ev.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, i = (data.interviews || []).find(x => String(x.id) === b.dataset.i);
    try {
      if (act === 'pick' && i) return pickDialog(i);
      if (act === 'ics' && i) return ics(i);
      if (act === 'withdraw') return withdrawDialog(b.dataset.c, b.dataset.n);
      if (act === 'newtimes' && i) return newTimesDialog(i);
      if (act === 'offer' || act === 'accept' || act === 'decline') { const o = (data.offers || []).find(x => String(x.connection_id) === b.dataset.c); if (o) offerDialog(o, act === 'offer' ? null : act); return; }
    } catch (x) { b.disabled = false; say(x.message || 'Could not save that.', 'error'); }
  }

  let loaded = false; // after the first load, every reload follows an action, so the message thread is refreshed too
  async function load() {
    try { data = await rpc('student_opportunities') || data; render(); homeSummary(); if (loaded && typeof loadStudentMessages === 'function') loadStudentMessages().catch(() => {}); loaded = true; }
    catch (x) { const b = document.getElementById('soBody'); if (b) b.innerHTML = `<div class="so-empty">${e(x.message || 'Could not load your interviews and offers.')}</div>`; }
  }

  (function wait(n) {
    if (window.tapid && document.getElementById('dash-home')) { if (build()) { tidyNav(); load(); if (location.hash === '#hiring') setTimeout(showMe, 300); } }
    else if (n < 40) setTimeout(() => wait(n + 1), 250);
  })(0);
})();
