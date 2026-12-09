/* TapID employer pipeline: next-step actions, dated timeline, ratings, nudges and a drag-and-drop board.
   Every change goes through the employer_pipeline_action database function, so stage, dates,
   reminders and the timeline always stay consistent. Loaded after the employer dashboard script. */
(function () {
  const RATING = { strong: 'Strong', maybe: 'Maybe', not_fit: 'Not a fit' };
  const OFFER = { internship: 'Internship', full_time: 'Full-time', co_op: 'Co-op' };
  const COLS = [
    ['connected', 'New'], ['contacted', 'Interested'], ['screening', 'Interested'],
    ['interview', 'Interviewing'], ['offer', 'Offer'], ['hired', 'Hired'], ['passed', 'Closed']
  ];
  const col = s => (['accepted_offer', 'job', 'internship'].includes(s) ? 'hired' : s === 'follow_up' ? 'connected' : s || 'connected');
  const nameOf = c => { const p = profiles.get(c.student_user_id); return [p?.first_name, p?.last_name].filter(Boolean).join(' ') || 'Student'; };
  const first = c => profiles.get(c.student_user_id)?.first_name || 'this student';
  const when = v => v ? new Date(v).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  const day = v => v ? d(v) : '';
  const daysSince = v => v ? (Date.now() - new Date(v).getTime()) / 864e5 : 0;

  const css = document.createElement('style');
  css.textContent = `
  .pipe-panel{border:1px solid var(--line,#e2e7e2);border-radius:14px;padding:14px;margin:12px 0;background:#fbfcfa;display:grid;gap:12px}
  .pipe-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
  .pipe-stage{font-weight:900;font-size:.95rem}.pipe-stage small{display:block;font-weight:600;color:var(--muted,#667);font-size:.78rem}
  .pipe-rating{display:flex;gap:6px}.pipe-rating button{border:1px solid var(--line,#dfe5df);background:#fff;border-radius:999px;padding:6px 11px;font-weight:800;font-size:.78rem;cursor:pointer}
  .pipe-rating button.on[data-r=strong]{background:#e7f4ec;border-color:#2f7d4f;color:#1d5c37}.pipe-rating button.on[data-r=maybe]{background:#fff6df;border-color:#c69214;color:#7a5600}.pipe-rating button.on[data-r=not_fit]{background:#f6eded;border-color:#a65b5b;color:#7a3434}
  .pipe-next{border-top:1px solid var(--line,#e2e7e2);padding-top:12px;display:grid;gap:10px}.pipe-next h4{margin:0;font-size:.8rem;text-transform:uppercase;letter-spacing:.08em;color:var(--muted,#667)}
  .pipe-row{display:flex;gap:8px;flex-wrap:wrap;align-items:end}.pipe-row .field{margin:0;flex:1 1 150px}
  .pipe-more{display:flex;gap:14px;flex-wrap:wrap}.pipe-more button{border:0;background:none;color:var(--green,#0a5a43);font-weight:800;cursor:pointer;padding:0;font-size:.82rem}.pipe-more button.danger{color:#9a3b3b}
  .pipe-msg{font-size:.82rem;color:#9a3b3b}.pipe-ok{font-size:.85rem;color:#1d5c37;font-weight:700}
  .pipe-tl{display:grid;gap:0;margin:6px 0 0}.pipe-tl-item{display:grid;grid-template-columns:14px 1fr;gap:10px;padding:0 0 12px;position:relative}
  .pipe-tl-item:before{content:"";position:absolute;left:6px;top:14px;bottom:0;width:2px;background:#e3e8e3}.pipe-tl-item:last-child:before{display:none}
  .pipe-tl-item i{width:14px;height:14px;border-radius:50%;background:#cfd8cf;margin-top:3px}.pipe-tl-item.k-offer i,.pipe-tl-item.k-accepted_offer i{background:#c69214}.pipe-tl-item.k-interview i{background:#2f7d4f}.pipe-tl-item.k-passed i{background:#a65b5b}
  .pipe-tl-item strong{display:block;font-size:.88rem}.pipe-tl-item small{color:var(--muted,#667);font-size:.76rem}
  .pipe-chip{display:inline-block;font-size:.68rem;font-weight:900;border-radius:999px;padding:2px 7px;margin-left:6px;vertical-align:1px}
  .pipe-chip.strong{background:#e7f4ec;color:#1d5c37}.pipe-chip.maybe{background:#fff6df;color:#7a5600}.pipe-chip.not_fit{background:#f6eded;color:#7a3434}
  .pipe-board{display:grid;grid-template-columns:repeat(7,minmax(150px,1fr));gap:10px;overflow-x:auto}
  .pipe-start{padding:20px}.pipe-start h2{margin:0 0 4px;font-size:1.25rem}.pipe-start ol{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:10px}.pipe-start li{display:flex;gap:12px;align-items:center;padding:12px;border:1px solid #e3e8e0;border-radius:12px;background:#fbfcfa}.pipe-start li b{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#15533a;color:#fff}.pipe-start li span{flex:1;display:grid;gap:2px}.pipe-start li small{color:#5d6f65;line-height:1.45}.pipe-start-alt{margin:12px 0 0}.linkish{border:0;background:none;padding:0;color:#15533a;font-weight:800;text-decoration:underline;cursor:pointer}.employer-attention-grid .attention-card i{color:#15533a!important}.dashboard-sidebar .dashboard-section-nav{justify-content:flex-start!important}.pipe-nudges{background:#fff;border:1px solid #e3e8e0;border-radius:18px;padding:18px;margin-bottom:16px}.pipe-att-head{display:flex;align-items:center;gap:10px;margin-bottom:10px}.pipe-seeall{margin-left:auto;font-weight:800}.pipe-nudge.k-follow .pipe-nudge-ic{background:#e6efff;color:#2b4f99}.pipe-nudge.k-follow .btn{background:#15533a;color:#fff;border-color:#15533a}.pipe-att-head h2{margin:0;font-size:1.15rem}.pipe-att-head span{background:#15533a;color:#fff;border-radius:999px;padding:2px 9px;font-size:.78rem;font-weight:800}.pipe-nudge{display:flex!important;align-items:center;gap:12px;padding:10px 0!important;border:0!important;border-top:1px solid #eef2ec!important;background:none!important;border-radius:0!important;margin:0!important}.pipe-nudge>span:nth-child(2){flex:1;min-width:0;display:grid}.pipe-nudge small{color:#5d6f65}.pipe-nudge-ic{flex:none;width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:#eef4ec;color:#15533a}.k-request .pipe-nudge-ic{background:#fff3d6;color:#9a6b00}.k-interview .pipe-nudge-ic{background:#e6efff;color:#2b5bb5}.pipe-caught{margin:0;color:#4d6157}.pipe-caught i{color:#2f7d4f}.pipe-col{background:#f6f8f5;border-radius:14px;padding:10px;min-height:180px;display:flex;flex-direction:column;gap:8px}@media(max-width:760px){.pipe-board{display:flex;flex-direction:column;overflow:visible}.pipe-col{min-height:0}.pipe-col:not(:has(.pipe-card)){flex-direction:row;justify-content:space-between;padding:10px 12px;opacity:.7}.pipe-col:not(:has(.pipe-card))>small{display:none}.pipe-col-head{width:100%}}.pipe-col.over{outline:2px dashed var(--green,#0a5a43)}
  .pipe-col-head{display:flex;justify-content:space-between;font-weight:900;font-size:.82rem}.pipe-col-head span{color:var(--muted,#667)}
  .pipe-card{background:#fff;border:1px solid var(--line,#e2e7e2);border-radius:12px;padding:9px 10px;text-align:left;cursor:grab;display:grid;gap:2px}.pipe-card strong{font-size:.86rem}.pipe-card small{color:var(--muted,#667);font-size:.74rem}
  .pipe-nudges{display:grid;gap:8px;margin:0 0 16px}.pipe-nudge{display:flex;justify-content:space-between;gap:12px;align-items:center;border:1px solid #f0d9a0;background:#fffaf0;border-radius:12px;padding:10px 12px}
  .pipe-nudge span{display:grid;gap:2px}.pipe-nudge small{color:var(--muted,#667)}.pipe-nudge button{white-space:nowrap}
  #pipeAsk{max-width:420px}`;
  document.head.appendChild(css);

  /* ---------- small modal for reasons ---------- */
  const ask = document.createElement('dialog');
  ask.id = 'pipeAsk'; ask.className = 'dialog-card';
  ask.innerHTML = `<h3 id="pipeAskTitle" style="margin-top:0"></h3><div class="field"><label for="pipeAskSelect">Reason</label><select id="pipeAskSelect"></select></div>
    <div class="field"><input id="pipeAskText" maxlength="200" placeholder="Add detail (optional)"></div>
    <div class="form-actions"><button class="btn btn-secondary" type="button" id="pipeAskCancel">Cancel</button><button class="btn btn-primary" type="button" id="pipeAskOk">Save</button></div>`;
  document.body.appendChild(ask);
  function askReason(title, options) {
    return new Promise(resolve => {
      $('pipeAskTitle').textContent = title;
      $('pipeAskSelect').innerHTML = options.map(o => `<option>${esc(o)}</option>`).join('');
      $('pipeAskText').value = '';
      const done = v => { ask.close(); $('pipeAskOk').onclick = $('pipeAskCancel').onclick = null; resolve(v); };
      $('pipeAskOk').onclick = () => { const s = $('pipeAskSelect').value, t = $('pipeAskText').value.trim(); done(t ? `${s}: ${t}` : s); };
      $('pipeAskCancel').onclick = () => done(null);
      ask.showModal();
    });
  }
  const PASS_REASONS = ['Role filled', 'Not the right fit for this role', 'Timing or availability', 'Location', 'Student withdrew', 'Other'];
  const BACK_REASONS = ['Reopening for a new role', 'Moved too far by mistake', 'Interview postponed', 'Other'];

  async function act(c, action, data, after) {
    const { data: row, error } = await tapid.client.rpc('employer_pipeline_action', { p_connection_id: c.id, p_action: action, p_data: data || {} });
    if (error) throw error;
    await refresh();
    const fresh = connections.find(x => x.id === c.id);
    if (after !== 'close' && fresh && $('candidateDialog').open) openCandidate(fresh);
    return row;
  }

  /* ---------- candidate dialog: next step + rating + timeline ---------- */
  function nextStepHtml(c) {
    const s = c.candidate_status, f = esc(first(c));
    if (['accepted_offer', 'job', 'internship'].includes(s)) return `<div class="pipe-ok">${f} accepted your ${esc(OFFER[c.offer_type] || '')} offer${c.student_responded_at ? ' on ' + day(c.student_responded_at) : ''}. Verified by the student.</div>`;
    if (s === 'passed') return `<div class="subtle">Closed${c.pass_reason ? ' · ' + esc(c.pass_reason) : ''}.</div><div class="pipe-row"><button class="btn btn-secondary" data-pa="reopen">Reopen</button></div>`;
    if (s === 'offer') return c.student_response ? '' : `<div>Offer sent ${day(c.offer_sent_at)} · ${esc(OFFER[c.offer_type] || 'Offer')}${c.offer_start_date ? ' · starts ' + day(c.offer_start_date) : ''}${c.offer_deadline ? ' · decision by ' + day(c.offer_deadline) : ''}.</div><small class="subtle">${f} accepts or declines in their TapID. You'll see it here automatically.</small>`;
    if (s === 'interview' && (!c.interview_at || new Date(c.interview_at) > new Date()) && !c.interview_result)
      return `<div>Interview ${c.interview_at ? 'on <strong>' + esc(when(c.interview_at)) + '</strong>' : 'scheduled'}.</div><div class="pipe-row"><div class="field"><label>Reschedule</label><input type="datetime-local" id="paAt"></div><button class="btn btn-secondary" data-pa="schedule">Update</button><button class="btn btn-secondary" data-pa="result-now">Record result now</button></div>`;
    if (s === 'interview' && c.interview_result !== 'advance')
      return `<div>How did the interview${c.interview_at ? ' on ' + esc(day(c.interview_at)) : ''} go?</div><div class="pipe-row"><button class="btn btn-primary" data-pa="advance">Moving forward</button><button class="btn btn-secondary" data-pa="hold">On hold</button><button class="btn btn-secondary" data-pa="ipass">Not moving forward</button></div>`;
    if (s === 'interview' && c.interview_result === 'advance') return offerForm(f);
    if (s === 'screening') return `<div class="pipe-row"><div class="field"><label>Interview date &amp; time</label><input type="datetime-local" id="paAt"></div><button class="btn btn-primary" data-pa="schedule">Schedule interview</button></div><div class="pipe-more"><button data-pa="offer-direct">Skip to offer</button></div>`;
    if (s === 'contacted') return `<div class="pipe-row"><div class="field"><label>Interview date &amp; time</label><input type="datetime-local" id="paAt"></div><button class="btn btn-primary" data-pa="schedule">Schedule interview</button><button class="btn btn-secondary" data-pa="review">Move to review</button></div>`;
    return `<div class="pipe-row"><button class="btn btn-primary" data-pa="message">Message ${f}</button><button class="btn btn-secondary" data-pa="contacted">I already contacted them</button></div><small class="subtle">Sending a message marks them as contacted automatically.</small>`;
  }
  function offerForm(f) {
    return `<div>Record the offer for ${f}:</div><div class="pipe-row"><div class="field"><label>Type</label><select id="paType"><option value="internship">Internship</option><option value="full_time">Full-time</option><option value="co_op">Co-op</option></select></div>
      <div class="field"><label>Start date</label><input type="date" id="paStart"></div><div class="field"><label>Decision by</label><input type="date" id="paDeadline"></div><button class="btn btn-primary" data-pa="offer">Record offer</button></div>`;
  }
  function stageLine(c) {
    const s = c.candidate_status;
    const label = ['accepted_offer', 'job', 'internship'].includes(s) ? 'Hired · verified' : s === 'offer' ? (c.student_response === 'declined' ? 'Offer declined' : 'Offer extended') :
      s === 'interview' ? (c.interview_result === 'advance' ? 'Interviewed · moving forward' : c.interview_result === 'hold' ? 'Interviewed · on hold' : c.interview_at && new Date(c.interview_at) < new Date() ? 'Interviewed · result needed' : 'Interview scheduled') :
      stage(s);
    const met = c.event_name && c.event_name !== 'Direct connection' ? `Met at ${c.event_name}` : 'Direct connection';
    return `<div class="pipe-stage">${esc(label)}<small>${esc(met)} · saved ${esc(day(c.connected_at))}</small></div>`;
  }
  function renderPanel(c) {
    let panel = $('pipePanel');
    const row = document.querySelector('#candidateDialog .candidate-control-row');
    if (row) row.hidden = true;
    if (!panel) { panel = document.createElement('div'); panel.id = 'pipePanel'; panel.className = 'pipe-panel'; (row || $('candidateNotes').closest('.field')).before(panel); }
    panel.innerHTML = `<div class="pipe-top">${stageLine(c)}<div class="pipe-rating" role="group" aria-label="Rating">${Object.entries(RATING).map(([k, v]) => `<button type="button" data-r="${k}" class="${c.rating === k ? 'on' : ''}">${v}</button>`).join('')}</div></div>
      <div class="pipe-next"><h4>Next step</h4>${nextStepHtml(c)}<div class="pipe-msg" id="pipeMsg" hidden></div>
      ${!['passed', 'accepted_offer', 'job', 'internship'].includes(c.candidate_status) ? `<div class="pipe-more">${c.candidate_status !== 'connected' ? '<button data-pa="back">Move back a stage</button>' : ''}<button class="danger" data-pa="pass">Not moving forward</button></div>` : ''}</div>`;
    panel.querySelectorAll('[data-r]').forEach(b => b.onclick = () => run(c, 'rate', { rating: c.rating === b.dataset.r ? null : b.dataset.r }));
    panel.querySelectorAll('[data-pa]').forEach(b => b.onclick = () => handle(c, b.dataset.pa, b));
  }
  async function run(c, action, data, btn) {
    const msg = $('pipeMsg');
    if (btn) btn.disabled = true;
    try { if (msg) msg.hidden = true; await act(c, action, data); }
    catch (e) { if (msg) { msg.textContent = e.message || 'Could not save'; msg.hidden = false; } if (btn) btn.disabled = false; }
  }
  const atValue = () => { const v = $('paAt')?.value; return v ? new Date(v).toISOString() : ''; };
  async function handle(c, a, btn) {
    if (a === 'message') { $('candidateDialog').close(); $('messageStudent')?.click(); return; }
    if (a === 'contacted' || a === 'review') return run(c, a, {}, btn);
    if (a === 'schedule') { if (!atValue()) { $('pipeMsg').textContent = 'Choose the interview date and time.'; $('pipeMsg').hidden = false; return; } return run(c, 'schedule_interview', { at: atValue() }, btn); }
    if (a === 'result-now') {
      const next = $('pipePanel').querySelector('.pipe-next');
      next.innerHTML = `<h4>Next step</h4><div>How did the interview${c.interview_at ? ' on ' + esc(day(c.interview_at)) : ''} go?</div><div class="pipe-row"><button class="btn btn-primary" data-pa="advance">Moving forward</button><button class="btn btn-secondary" data-pa="hold">On hold</button><button class="btn btn-secondary" data-pa="ipass">Not moving forward</button></div><div class="pipe-msg" id="pipeMsg" hidden></div>`;
      next.querySelectorAll('[data-pa]').forEach(b => b.onclick = () => handle(c, b.dataset.pa, b));
      return;
    }
    if (a === 'advance') return run(c, 'interview_result', { result: 'advance' }, btn);
    if (a === 'hold') return run(c, 'interview_result', { result: 'hold' }, btn);
    if (a === 'ipass') { const r = await askReason(`Not moving forward with ${first(c)}`, PASS_REASONS); if (r) run(c, 'interview_result', { result: 'pass', reason: r }, btn); return; }
    if (a === 'offer-direct') { $('pipePanel').querySelector('.pipe-next').innerHTML = '<h4>Next step</h4>' + offerForm(esc(first(c))) + '<div class="pipe-msg" id="pipeMsg" hidden></div>'; $('pipePanel').querySelector('[data-pa=offer]').onclick = e => handle(c, 'offer', e.target); return; }
    if (a === 'offer') return run(c, 'record_offer', { type: $('paType').value, start_date: $('paStart').value, deadline: $('paDeadline').value }, btn);
    if (a === 'pass') { const r = await askReason(`Not moving forward with ${first(c)}`, PASS_REASONS); if (r) run(c, 'pass', { reason: r }, btn); return; }
    if (a === 'back' || a === 'reopen') {
      const order = ['connected', 'contacted', 'screening', 'interview', 'offer'];
      const i = order.indexOf(col(c.candidate_status));
      const target = a === 'reopen' ? 'contacted' : order[Math.max(0, Math.min(i, order.length) - 1)];
      const r = await askReason(a === 'reopen' ? `Reopen ${first(c)}` : `Move ${first(c)} back to ${stage(target)}`, BACK_REASONS);
      if (r) run(c, 'move', { stage: target === 'interview' || target === 'offer' ? 'screening' : target, reason: r }, btn);
    }
  }
  function renderTimeline(c) {
    const list = activities.filter(a => a.student_user_id === c.student_user_id).slice().sort((x, y) => new Date(x.created_at) - new Date(y.created_at));
    const extra = a => {
      const m = a.metadata || {};
      if (m.at) return ` · ${when(m.at)}`;
      if (m.type) return ` · ${OFFER[m.type] || m.type}${m.start_date ? ', starts ' + day(m.start_date) : ''}${m.deadline ? ', decide by ' + day(m.deadline) : ''}`;
      if (m.reason) return ` · ${m.reason}`;
      return '';
    };
    const items = list.map(a => `<div class="pipe-tl-item k-${esc(a.activity_type)}"><i></i><span><strong>${esc(a.activity_label)}${esc(extra(a))}</strong><small>${esc(when(a.created_at))}${a.event_name && a.activity_type === 'connected' ? ' · ' + esc(a.event_name) : ''}</small></span></div>`).join('');
    $('candidateHistory').innerHTML = `<div class="pipe-tl">${items || '<div class="inline-empty">Connection created.</div>'}</div>`;
    const det = $('candidateHistory').closest('details'); if (det) { det.open = true; const s = det.querySelector('summary'); if (s) s.textContent = 'Timeline'; }
  }
  const baseOpen = openCandidate;
  openCandidate = function (c) { baseOpen(c); if (!c) return; renderPanel(c); renderTimeline(c); };

  /* ---------- board with drag and drop ---------- */
  renderPipeline = function () {
    const el = $('pipeline'); el.className = 'pipe-board';
    el.innerHTML = COLS.map(([k, label]) => {
      const cards = connections.filter(c => col(c.candidate_status) === k);
      return `<div class="pipe-col" data-col="${k}"><div class="pipe-col-head"><strong>${label}</strong><span>${cards.length}</span></div>${cards.map(c => {
        const p = profiles.get(c.student_user_id);
        const sub = c.candidate_status === 'interview' && c.interview_at ? `Interview ${day(c.interview_at)}` : c.candidate_status === 'offer' && c.offer_deadline ? `Decide by ${day(c.offer_deadline)}` : (c.next_action || c.event_name || 'Direct connection');
        return `<button class="pipe-card" draggable="true" data-card="${c.id}"><strong>${esc(nameOf(c))}${c.rating ? `<span class="pipe-chip ${c.rating}">${RATING[c.rating]}</span>` : ''}</strong><small>${esc([p?.major, p?.school_year].filter(Boolean).join(' · '))}</small><small>${esc(sub)}</small></button>`;
      }).join('') || '<small class="subtle">No students</small>'}</div>`;
    }).join('');
    el.querySelectorAll('[data-card]').forEach(b => {
      b.onclick = () => openCandidate(connections.find(c => c.id === Number(b.dataset.card)));
      b.ondragstart = e => e.dataTransfer.setData('text/plain', b.dataset.card);
    });
    el.querySelectorAll('[data-col]').forEach(colEl => {
      colEl.ondragover = e => { e.preventDefault(); colEl.classList.add('over'); };
      colEl.ondragleave = () => colEl.classList.remove('over');
      colEl.ondrop = async e => { e.preventDefault(); colEl.classList.remove('over'); dropTo(Number(e.dataTransfer.getData('text/plain')), colEl.dataset.col); };
    });
  };
  async function dropTo(id, target) {
    const c = connections.find(x => x.id === id); if (!c || col(c.candidate_status) === target) return;
    try {
      if (target === 'interview' || target === 'offer') { openCandidate(c); if (target === 'offer') handle(c, 'offer-direct'); else $('paAt')?.focus(); return; }
      if (target === 'hired') { tapid.setMessage($('globalMessage'), 'Hired is confirmed by the student when they accept your offer in TapID. Record an offer first.', 'error'); return; }
      if (target === 'passed') { const r = await askReason(`Not moving forward with ${first(c)}`, PASS_REASONS); if (r) await act(c, 'pass', { reason: r }, 'close'); return; }
      const order = ['connected', 'contacted', 'screening', 'interview', 'offer'];
      const back = c.candidate_status === 'passed' || order.indexOf(target) < order.indexOf(col(c.candidate_status));
      const reason = back ? await askReason(`Move ${first(c)} back to ${stage(target)}`, BACK_REASONS) : null;
      if (back && !reason) return;
      await act(c, 'move', { stage: target, reason }, 'close');
    } catch (e) { tapid.setMessage($('globalMessage'), e.message, 'error'); }
  }

  /* ---------- nudges on Home ----------
     After a fair there can be dozens of saves, so Home groups instead of listing everyone:
     one row per fair for students who haven't heard from you (with "Follow up with all"),
     one row for a pile of requests, then the time-sensitive items. Ranked by urgency, top 5. */
  const P_REQ = 1, P_SOON = 2, P_RESULT = 3, P_OFFER = 3, P_FOLLOW = 4, P_LATER = 6;
  const waitingFor = c => ['connected', 'follow_up'].includes(c.candidate_status) && !c.first_contacted_at;
  function nudges() {
    const out = [], now = new Date();
    connections.forEach(c => {
      const f = first(c);
      if (c.candidate_status === 'interview' && c.interview_at && new Date(c.interview_at) < now && !c.interview_result)
        out.push({ p: P_RESULT, t: `${f}'s interview was ${day(c.interview_at)}`, b: 'Send an offer, new times, or close them out', c, btn: 'Next step' });
      if (c.candidate_status === 'offer' && !c.student_response && c.offer_deadline && (new Date(c.offer_deadline + 'T23:59:59') - now) / 864e5 <= 2)
        out.push({ p: P_OFFER, t: `${f}'s offer decision is due ${day(c.offer_deadline)}`, b: 'Check in before the deadline', c, btn: 'Open' });
      if (c.student_responded_at && daysSince(c.student_responded_at) <= 7)
        out.push({ p: P_OFFER, t: `${f} ${c.student_response === 'accepted' ? 'accepted' : 'declined'} your offer`, b: day(c.student_responded_at), c, btn: 'Open' });
      if (c.candidate_status === 'interview' && c.interview_at) {
        const d = (new Date(c.interview_at) - now) / 864e5;
        if (d >= 0 && d <= 14) out.push({ p: d <= 2 ? P_SOON : P_LATER, t: `Interview with ${f}`, b: new Date(c.interview_at).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), c, btn: 'Open', kind: 'interview' });
      }
    });
    const reqs = typeof requests !== 'undefined' ? requests : [];
    if (reqs.length > 2) out.push({ p: P_REQ, t: `${reqs.length} students want to connect`, b: reqs.slice(0, 3).map(r => r.first_name).filter(Boolean).join(', ') + (reqs.length > 3 ? ` and ${reqs.length - 3} more` : ''), jump: 'requests', btn: 'Review', kind: 'request' });
    else reqs.forEach(r => out.push({ p: P_REQ, t: `${[r.first_name, r.last_name].filter(Boolean).join(' ')} wants to connect`, b: [r.major, r.event_name].filter(Boolean).join(' · ') || 'Connection request', jump: 'requests', btn: 'Review', kind: 'request' }));
    // Students who haven't heard from you: grouped by fair (or "saved directly").
    const groups = new Map();
    connections.forEach(c => {
      if (!waitingFor(c) || daysSince(c.connected_at) < 1) return;
      const key = c.career_fair_id ? 'f' + c.career_fair_id : 'direct';
      const g = groups.get(key) || { name: c.career_fair_id ? c.event_name : null, total: 0, list: [] };
      g.list.push(c); groups.set(key, g);
    });
    connections.forEach(c => { if (c.career_fair_id && groups.has('f' + c.career_fair_id)) groups.get('f' + c.career_fair_id).total++; });
    groups.forEach(g => {
      const names = g.list.slice(0, 3).map(first).join(', ') + (g.list.length > 3 ? ` and ${g.list.length - 3} more` : '');
      const oldest = Math.floor(Math.max(...g.list.map(c => daysSince(c.connected_at))));
      if (g.list.length === 1) { const c = g.list[0]; out.push({ p: P_FOLLOW, t: `${first(c)} is waiting to hear from you`, b: `Saved ${oldest} ${oldest === 1 ? 'day' : 'days'} ago${g.name ? ' at ' + g.name : ''}`, c, btn: 'Message' }); return; }
      out.push({ p: P_FOLLOW, t: g.name ? `${g.list.length} of the ${g.total} students you met at ${g.name} haven't heard from you` : `${g.list.length} students you saved haven't heard from you`, b: `${names} · students remember who follows up first`, follow: g.list.map(c => c.id), btn: 'Follow up with all', kind: 'follow' });
    });
    // Dated reminders that are due, unless that student is already in the list above.
    const covered = new Set(); out.forEach(n => { if (n.c) covered.add(n.c.id); (n.follow || []).forEach(id => covered.add(id)); });
    const todayKey = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
    connections.forEach(c => {
      if (!c.next_follow_up_at || covered.has(c.id) || ['passed', 'accepted_offer', 'job', 'internship'].includes(c.candidate_status)) return;
      const dt = new Date(c.next_follow_up_at), key = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
      if (key > todayKey) return;
      out.push({ p: P_FOLLOW + 0.5, t: c.next_action || `Follow up with ${first(c)}`, b: key < todayKey ? `Reminder · due ${day(c.next_follow_up_at)}` : 'Reminder · due today', c, btn: 'Open', kind: 'reminder', done: c.id });
    });
    return out.sort((x, y) => x.p - y.p);
  }
  let showAllNudges = false;
  const baseHome = renderHome;
  renderHome = function () {
    baseHome();
    if (typeof recruiter !== 'undefined' && recruiter) document.body.classList.add('em-ready');
    const home = document.querySelector('[data-section="home"]'); if (!home) return;
    let box = $('pipeNudges');
    if (!box) { box = document.createElement('div'); box.id = 'pipeNudges'; box.className = 'pipe-nudges'; home.prepend(box); }
    const list = nudges();
    box.innerHTML = `<div class="pipe-att-head"><h2>Needs your attention</h2>${list.length ? `<span>${list.length}</span>` : ''}${list.length > 5 ? `<button type="button" class="linkish pipe-seeall" data-seeall>${showAllNudges ? 'Show fewer' : 'See all ' + list.length}</button>` : ''}</div>` + (list.length ? list.slice(0, showAllNudges ? list.length : 5).map((n, i) => `<div class="pipe-nudge ${n.kind ? 'k-' + n.kind : ''}"><span class="pipe-nudge-ic"><i class="fa-solid ${n.kind === 'request' ? 'fa-user-plus' : n.kind === 'interview' ? 'fa-calendar-check' : n.kind === 'follow' ? 'fa-paper-plane' : 'fa-bell'}"></i></span><span><strong>${esc(n.t)}</strong><small>${esc(n.b)}</small></span><button class="btn btn-secondary" data-nudge="${i}">${esc(n.btn)}</button>${n.done ? `<button class="btn btn-secondary" data-nudge-done="${n.done}" title="Mark this reminder done">Done</button>` : ''}</div>`).join('') : '<p class="pipe-caught"><i class="fa-solid fa-circle-check"></i> You\'re all caught up.</p>');
    { const sa = box.querySelector('[data-seeall]'); if (sa) sa.onclick = () => { showAllNudges = !showAllNudges; renderHome(); }; }
    box.querySelectorAll('[data-nudge-done]').forEach(b => b.onclick = () => document.querySelector(`[data-reminder-done="${b.dataset.nudgeDone}"]`)?.click());
    box.querySelectorAll('[data-nudge]').forEach(b => b.onclick = () => { const n = list[Number(b.dataset.nudge)]; if (n.follow && window.tapidFollowUp) window.tapidFollowUp(n.follow); else if (n.jump) show(n.jump); else openCandidate(n.c); });

    let start = $('pipeStart');
    if (!connections.length) {
      if (!start) { start = document.createElement('section'); start.id = 'pipeStart'; start.className = 'card pipe-start'; box.after(start); }
      start.innerHTML = `<h2>How to add students</h2><p class="subtle">Students only show up here when you save them. Here's the flow.</p>
        <ol><li><b>1</b><span><strong>Finish your company profile</strong><small>Students see it when you connect.</small></span><button type="button" class="btn btn-secondary" data-jump="company">Open</button></li>
        <li><b>2</b><span><strong>At the fair, tap a student's TapID card</strong><small>Hold your phone near their card, or scan the QR code. Their profile opens. Press <em>Save to Employer Portal</em>.</small></span></li>
        <li><b>3</b><span><strong>Track them in Candidates</strong><small>Rate them, then use Interested, Request interview and Send offer.</small></span><button type="button" class="btn btn-secondary" data-jump="students">Candidates</button></li></ol>
        <p class="subtle pipe-start-alt">Already have connections? Use <button type="button" class="linkish" data-jump="match">Find the best fit</button> to see who matches a role.</p>`;
    } else if (start) start.remove();
  };

  /* ---------- rating chip in the student list ---------- */
  const baseFilter = filterStudents;
  filterStudents = function () {
    baseFilter();
    document.querySelectorAll('#studentList [data-conn]').forEach(b => {
      const c = connections.find(x => x.id === Number(b.dataset.conn));
      const strong = b.querySelector('.editable-copy strong');
      if (c?.rating && strong && !strong.querySelector('.pipe-chip')) strong.insertAdjacentHTML('beforeend', `<span class="pipe-chip ${c.rating}">${RATING[c.rating]}</span>`);
    });
  };
})();
