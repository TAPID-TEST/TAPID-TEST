// Add to Apple Wallet button (student Home tab, top right).
// Shows only when: Apple device, Wallet is configured on the server, and Apple's official badge file exists.
(function () {
  const BADGE = 'assets/add-to-apple-wallet.svg'; // Apple's official badge artwork (do not redraw)
  const isApple = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
  if (!isApple) return;

  function fnUrl() { return window.TAPID_CONFIG.SUPABASE_URL.replace(/\/$/, '') + '/functions/v1/wallet-pass'; }

  async function ready() {
    try {
      const [s, b] = await Promise.all([
        fetch(fnUrl() + '?status=1').then(r => r.json()),
        fetch(BADGE, { method: 'HEAD' })
      ]);
      return !!(s && s.configured && b.ok);
    } catch (e) { return false; }
  }

  async function add(btn) {
    btn.disabled = true;
    try {
      const { data } = await window.tapid.client.auth.getSession();
      const jwt = data && data.session && data.session.access_token;
      if (!jwt) throw new Error('Please sign in again.');
      const r = await fetch(fnUrl(), { method: 'POST', headers: { Authorization: 'Bearer ' + jwt, apikey: window.TAPID_CONFIG.SUPABASE_KEY } });
      const j = await r.json();
      if (!r.ok || !j.url) throw new Error(j.error || 'Could not create your Wallet pass.');
      window.location.href = j.url; // Safari opens the Add to Wallet sheet
    } catch (e) {
      alert(e.message || 'Could not create your Wallet pass.');
    } finally {
      setTimeout(() => { btn.disabled = false; }, 1500);
    }
  }

  async function init() {
    const home = document.getElementById('dash-home');
    if (!home || !window.tapid || !window.TAPID_CONFIG || document.getElementById('walletBar')) return;
    if (!(await ready())) return;
    const bar = document.createElement('div');
    bar.id = 'walletBar';
    bar.style.cssText = 'display:flex;justify-content:flex-end;margin-bottom:4px';
    bar.innerHTML = '<button type="button" id="walletAdd" aria-label="Add to Apple Wallet" style="border:0;background:none;padding:0;cursor:pointer;line-height:0"><img src="' + BADGE + '" alt="Add to Apple Wallet" style="height:40px;width:auto"></button>';
    home.insertBefore(bar, home.firstChild);
    bar.querySelector('#walletAdd').addEventListener('click', e => add(e.currentTarget));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
