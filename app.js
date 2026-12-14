// Security guard (2026-12-14). Runs on every page that loads app.js.
// 1) Never let a link run code: an <a href="javascript:..."> (or vbscript:, or a data: link that is not a plain
//    image) has its href removed, whether it was in the page or added later. Links people type are also checked
//    when they are saved, so this is a second line of defence.
// 2) Refuse to be shown inside another site's frame (stops "clickjacking" tricks on the sign-in pages).
(function () {
  'use strict';
  try {
    if (window.top !== window.self) window.top.location = window.self.location.href;
  } catch (_) {
    document.documentElement.style.display = 'none';
  }
  const BAD = /^(javascript|vbscript):|^data:(?!image\/(png|jpe?g|gif|webp);)/i;
  const isBad = v => v != null && BAD.test(String(v).replace(/[\u0000- \u007f]+/g, ''));
  const clean = el => { if (el && el.getAttribute && isBad(el.getAttribute('href'))) el.removeAttribute('href'); };
  const sweep = node => {
    if (!node || node.nodeType !== 1) return;
    if (node.matches('a[href],area[href]')) clean(node);
    node.querySelectorAll('a[href],area[href]').forEach(clean);
  };
  sweep(document.documentElement);
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'attributes') clean(m.target);
      else m.addedNodes.forEach(sweep);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['href'] });
  document.addEventListener('click', ev => {
    const a = ev.target && ev.target.closest ? ev.target.closest('a[href],area[href]') : null;
    if (a && isBad(a.getAttribute('href'))) { ev.preventDefault(); ev.stopImmediatePropagation(); a.removeAttribute('href'); }
  }, true);
})();

(function () {
  'use strict';

  if (!window.TAPID_CONFIG || !window.supabase) {
    throw new Error('TapID configuration or Supabase library failed to load.');
  }

  // University administration must not inherit a student/employer login from another tab.
  const universitySession = document.body.classList.contains('university-auth-page') ||
    document.body.classList.contains('university-dashboard-page') ||
    (['forgot-password.html', 'reset-password.html'].includes(window.location.pathname.split('/').pop()) &&
      new URLSearchParams(window.location.search).get('role') === 'university');
  const universityAuth = universitySession ? {
    storageKey: `tapid-university-${new URL(window.TAPID_CONFIG.SUPABASE_URL).hostname}-auth`
  } : {};
  const client = window.supabase.createClient(
    window.TAPID_CONFIG.SUPABASE_URL,
    window.TAPID_CONFIG.SUPABASE_KEY,
    {
      auth: {
        ...universityAuth,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    }
  );

  const platforms = {
    linkedin: { label: 'LinkedIn', icon: 'fa-brands fa-linkedin-in', className: 'social-linkedin' },
    instagram: { label: 'Instagram', icon: 'fa-brands fa-instagram', className: 'social-instagram' },
    github: { label: 'GitHub', icon: 'fa-brands fa-github', className: 'social-github' },
    tiktok: { label: 'TikTok', icon: 'fa-brands fa-tiktok', className: 'social-tiktok' },
    youtube: { label: 'YouTube', icon: 'fa-brands fa-youtube', className: 'social-youtube' },
    x: { label: 'X', icon: 'fa-brands fa-x-twitter', className: 'social-x' },
    twitter: { label: 'X', icon: 'fa-brands fa-x-twitter', className: 'social-x' },
    facebook: { label: 'Facebook', icon: 'fa-brands fa-facebook-f', className: 'social-facebook' },
    website: { label: 'Website', icon: 'fa-solid fa-globe', className: 'social-website' },
    portfolio: { label: 'Portfolio', icon: 'fa-solid fa-briefcase', className: 'social-portfolio' },
    other: { label: 'Link', icon: 'fa-solid fa-link', className: 'social-other' }
  };

  window.tapid = {
    client,

    async getUser() {
      const { data, error } = await client.auth.getUser();
      if (error) return null;
      return data.user || null;
    },

    async requireUser() {
      const user = await this.getUser();
      if (!user) {
        const page = window.location.pathname.split('/').pop() || '';
        const next = encodeURIComponent(page + window.location.search);
        const portal = page.startsWith('employer') ? 'employer-login.html' : page.startsWith('university') ? 'university-login.html' : 'login.html';
        window.location.replace(`${portal}?next=${next}`);
        return null;
      }
      return user;
    },

    async getProfileById(id) {
      const { data: sessionData } = await client.auth.getSession();
      if (!universitySession && sessionData.session?.user?.id === id &&
          /@calpoly\.edu$/i.test(sessionData.session.user.email || '')) {
        // Optional provisioning must not make a successful login unusable.
        try {
          const assignment = await client.rpc('ensure_my_calpoly_card');
          if (assignment.error) console.warn('TapID automatic card setup deferred:', assignment.error.code || 'request failed');
        } catch (_) { console.warn('TapID automatic card setup deferred.'); }
      }
      const { data, error } = await client.from('profiles').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data;
    },

    async getProfileByUsername(username) {
      const { data, error } = await client.from('profiles').select('*').eq('username', username).maybeSingle();
      if (error) throw error;
      return data;
    },

    onboardingComplete(profile) {
      if (!profile) return false;
      if (profile.onboarding_complete === true) return true;
      return Boolean(profile.first_name && profile.last_name && profile.username && profile.school && profile.major && profile.school_year && profile.graduation_year);
    },

    cardActivated(profile) {
      return Boolean(profile && profile.card_activated === true);
    },

    cleanUsername(value) {
      return String(value || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').replace(/^[._-]+|[._-]+$/g, '');
    },

    normalizeUrl(value) {
      const raw = String(value || '').trim();
      if (!raw) return '';
      if (/^https?:\/\//i.test(raw)) return raw;
      return `https://${raw}`;
    },

    siteUrl(path = '') {
      const configured = String(window.TAPID_CONFIG.SITE_URL || '').replace(/\/$/, '');
      const base = configured || window.location.origin;
      const cleanPath = String(path || '').replace(/^\//, '');
      return cleanPath ? `${base}/${cleanPath}` : base;
    },

    profileUrl(username) {
      return this.siteUrl(`profile.html?u=${encodeURIComponent(username)}`);
    },

    // Backward-compatible name used by earlier dashboard builds.
    publicProfileUrl(username) {
      return this.profileUrl(username);
    },

    async signedFileUrl(bucket, path, expiresIn = 3600) {
      if (!bucket || !path) return '';
      const { data, error } = await client.storage.from(bucket).createSignedUrl(path, expiresIn);
      if (error) throw error;
      return data?.signedUrl || '';
    },

    platformMeta(platform) {
      const key = String(platform || 'other').trim().toLowerCase();
      return platforms[key] || { ...platforms.other, label: platform || 'Link' };
    },

    setMessage(element, message, type = 'info') {
      if (!element) return;
      element.textContent = message || '';
      element.className = `message ${type}`;
      element.hidden = !message;
    },

    setBusy(button, busy, busyText = 'Working…') {
      if (!button) return;
      if (busy) {
        button.dataset.originalText = button.textContent;
        button.textContent = busyText;
        button.disabled = true;
      } else {
        button.textContent = button.dataset.originalText || button.textContent;
        button.disabled = false;
      }
    },

    friendlyAuthError(error) {
      const raw = (error && error.message) ? error.message : 'Something went wrong.';
      const msg = raw.toLowerCase();
      if (msg.includes('user already registered')) return 'An account already exists for that email. Try logging in.';
      if (msg.includes('duplicate') || msg.includes('unique') || msg.includes('database error saving new user')) return 'That TapID username may already be taken. Try a different username.';
      return raw;
    },

    downloadVCard(profile, contact, links) {
      const name = [profile.first_name, profile.last_name].filter(Boolean).join(' ');
      const notes = [profile.major, profile.school, profile.school_year, profile.graduation_year ? `Class of ${profile.graduation_year}` : null].filter(Boolean).join(' | ');
      const linkedin = (links || []).find(link => String(link.platform).toLowerCase() === 'linkedin');
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${this.escapeVCard(name)}`,
        `N:${this.escapeVCard(profile.last_name || '')};${this.escapeVCard(profile.first_name || '')};;;`
      ];
      if (contact && contact.email) lines.push(`EMAIL;TYPE=INTERNET:${this.escapeVCard(contact.email)}`);
      if (contact && contact.phone) lines.push(`TEL;TYPE=CELL:${this.escapeVCard(contact.phone)}`);
      if (contact && contact.website) lines.push(`URL:${this.escapeVCard(contact.website)}`);
      lines.push(`URL:${this.escapeVCard(this.profileUrl(profile.username))}`);
      if (linkedin) lines.push(`X-SOCIALPROFILE;TYPE=linkedin:${this.escapeVCard(linkedin.url)}`);
      if (notes) lines.push(`NOTE:${this.escapeVCard(notes)}`);
      lines.push('END:VCARD');

      const blob = new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(profile.first_name || 'tapid').toLowerCase()}-${(profile.last_name || 'contact').toLowerCase()}.vcf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    escapeVCard(value) {
      return String(value || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
    }
  };
})();
