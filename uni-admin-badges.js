/* Administration page: show how many things are waiting in each section (staff requests on Team,
   students without a card on Cards & activation, employer approvals on the approvals link). */
(function () {
  const css = document.createElement('style');
  css.textContent = `.admin-sections{grid-template-columns:repeat(auto-fill,minmax(240px,1fr))!important;gap:12px!important}
  .admin-group{grid-column:1/-1;margin:14px 0 0;font-size:1.02rem;color:#234638;padding-bottom:6px;border-bottom:1px solid #dfe7df}.admin-group:first-child{margin-top:0}
  .admin-group[data-group=students]{order:10}.admin-sections [data-admin-panel=import]{order:11}.admin-sections [data-admin-panel=cards]{order:12}.admin-sections [data-admin-panel=activity]{order:13}
  .admin-group[data-group=employers]{order:20}.admin-sections [data-admin-link]{order:21}.admin-sections [data-admin-panel=import-employers]{order:22}
  .admin-group[data-group=team]{order:30}.admin-sections [data-admin-panel=team]{order:31}
  .admin-group[data-group=setup]{order:40}.admin-sections [data-admin-panel=programs]{order:41}.admin-sections [data-admin-panel=access]{order:42}
  .admin-sections button{flex-direction:row!important;flex-wrap:wrap;align-items:center!important;column-gap:12px!important;row-gap:4px!important;padding:16px!important}.admin-sections button strong{flex:1;font-size:1rem}.admin-sections button small{flex-basis:100%;color:#5d6f65;line-height:1.4}
  .admin-sections button:hover{border-color:#236a45}
  .admin-waiting{margin:18px 0 0;padding:16px 18px;border:1px solid #f0c9c4;background:#fff6f5;border-radius:14px}.admin-waiting h2{margin:0 0 10px;font-size:1.02rem;color:#8f241b}
  .admin-waiting-list{display:grid;gap:8px}.admin-wait{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 12px;background:#fff;border:1px solid #f0d9d6;border-radius:10px}.admin-wait b{font-size:1.15rem;margin-right:2px}
  .admin-summary{padding:14px 18px!important}.admin-summary .eyebrow,.admin-summary h2{display:none}.admin-summary p{margin:0}
  .admin-sections button{position:relative}.uw-abadge{position:absolute;top:-8px;right:-8px;min-width:24px;height:24px;padding:0 7px;border-radius:999px;background:#e5372b;color:#fff;font-size:.78rem;font-weight:900;display:grid;place-items:center;box-shadow:0 2px 6px rgba(0,0,0,.18)}
  .uw-abadge.inline{position:static;display:inline-grid;margin-left:6px;vertical-align:1px;box-shadow:none}`;
  document.head.appendChild(css);
  const put = (el, n, inline) => { if (!el) return; el.querySelector('.uw-abadge')?.remove(); if (n) el.insertAdjacentHTML('beforeend', `<span class="uw-abadge${inline ? ' inline' : ''}" aria-label="${n} waiting">${n}</span>`); };
  async function run() {
    if (!window.tapid?.client) return setTimeout(run, 200);
    const u = await tapid.getUser(); if (!u) return;
    const r = await tapid.client.rpc('university_notice_counts'); if (r.error || !r.data) return;
    const n = r.data;
    put(document.querySelector('[data-admin-panel="team"]'), n.staff_requests);
    put(document.querySelector('[data-admin-panel="cards"]'), n.cards_unassigned);
    put(document.querySelector('[data-admin-link^="university-employers.html?view=approvals"]'), n.employer_approvals);
    // "Waiting on you": one button per kind of thing that needs a decision; hidden when nothing is waiting.
    const box = document.getElementById('adminWaiting'), list = document.getElementById('adminWaitingList');
    if (box && list) {
      const items = [
        [n.employer_approvals, x => `${x} ${x === 1 ? 'employer is' : 'employers are'} waiting for approval`, 'Review', '[data-admin-link^="university-employers.html?view=approvals"]'],
        [n.staff_requests, x => `${x} ${x === 1 ? 'colleague is' : 'colleagues are'} asking for access`, 'Review', '[data-admin-panel="team"]'],
        [n.cards_unassigned, x => `${x} ${x === 1 ? 'student has' : 'students have'} no card yet`, 'Issue cards', '[data-admin-panel="cards"]']
      ].filter(i => i[0]);
      list.innerHTML = items.map((i, k) => `<div class="admin-wait"><span><b>${i[0]}</b>${i[1](i[0]).replace(/^\d+/, '')}</span><button type="button" class="btn btn-primary" data-wait="${k}">${i[2]}</button></div>`).join('');
      list.querySelectorAll('[data-wait]').forEach(b => b.onclick = () => document.querySelector(items[Number(b.dataset.wait)][3])?.click());
      box.hidden = !items.length;
    }
  }
  if (document.readyState === 'complete') run(); else window.addEventListener('load', run);
  // Refresh after a staff request is approved or declined on this page.
  document.addEventListener('click', e => { if (e.target.closest('#teamList button')) setTimeout(run, 1500); });
})();
