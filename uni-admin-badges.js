/* Administration page: show how many things are waiting in each section (staff requests on Team,
   students without a card on Cards & activation, employer approvals on the approvals link). */
(function () {
  const css = document.createElement('style');
  css.textContent = `.admin-sections button{position:relative}.uw-abadge{position:absolute;top:-8px;right:-8px;min-width:24px;height:24px;padding:0 7px;border-radius:999px;background:#c2410c;color:#fff;font-size:.78rem;font-weight:900;display:grid;place-items:center;box-shadow:0 2px 6px rgba(0,0,0,.18)}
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
    put(document.querySelector('a[href^="university-employers.html?view=approvals"]'), n.employer_approvals, true);
  }
  if (document.readyState === 'complete') run(); else window.addEventListener('load', run);
  // Refresh after a staff request is approved or declined on this page.
  document.addEventListener('click', e => { if (e.target.closest('#teamList button')) setTimeout(run, 1500); });
})();
