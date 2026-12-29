/* ==========================================================================
   MACLIEVER Admin Console — Full Content, Encrypted Vault, Inbox & Security
   Zero inline handlers · Strict DOM escaping · Mobile-first ergonomics
   ========================================================================== */
(function () {
  'use strict';

  const API_BASE = '../api';

  const NAV_GROUPS = [
    {
      label: 'Pages',
      items: [
        { id: 'home', label: 'Home', icon: 'home', desc: '6 sections · Reorder with ↑ ↓' },
        { id: 'about', label: 'About Us', icon: 'book', desc: '4 sections · Reorder with ↑ ↓' },
        { id: 'operating_model', label: 'Operating Model', icon: 'layers', desc: '3 sections · Reorder with ↑ ↓' },
        { id: 'organization', label: 'Organization', icon: 'users', desc: 'Leadership & custom sections · Reorder with ↑ ↓' },
        { id: 'ventures', label: 'Ventures', icon: 'grid', desc: '3 sections · Reorder with ↑ ↓' },
        { id: 'impact', label: 'Impact', icon: 'globe', desc: '3 sections · Reorder with ↑ ↓' },
        { id: 'dispatch', label: 'Dispatch', icon: 'file', desc: '3 sections · Reorder with ↑ ↓' },
        { id: 'partnerships', label: 'Partnerships', icon: 'briefcase', desc: '3 sections · Reorder with ↑ ↓' },
        { id: 'contact', label: 'Contact', icon: 'pin', desc: '3 sections · Reorder with ↑ ↓' },
      ],
    },
    {
      label: 'Site Controls',
      items: [
        { id: 'global', label: 'Global & Emails', icon: 'sliders', desc: 'SEO, preloader, footer & official emails' },
        { id: 'community', label: 'Community Popup', icon: 'bell', desc: 'Home popup timing & channels' },
      ],
    },
    {
      label: 'Media & Inbox',
      items: [
        { id: 'vault', label: 'Media Vault', icon: 'image', desc: 'Encrypted images & PDFs' },
        { id: 'inbox', label: 'Inbox & Emails', icon: 'mail', desc: 'Enquiries, community joins & subscribers' },
      ],
    },
    {
      label: 'System',
      items: [
        { id: 'revisions', label: 'Revisions', icon: 'clock', desc: 'Version history & rollback' },
        { id: 'security', label: 'Security & 2FA', icon: 'shield', desc: 'Password, 2FA & audit logs' },
      ],
    },
  ];

  const NAV_ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1z"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
    briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22 6 12 13 2 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  };

  function makeNavIcon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('class', 'nav-icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = NAV_ICONS[name] || NAV_ICONS.file;
    return svg;
  }

  const CONTENT_SECTIONS = new Set([
    'global', 'community', 'home', 'about', 'operating_model',
    'organization', 'ventures', 'impact', 'dispatch', 'partnerships', 'contact',
  ]);

  const state = {
    csrfToken: '',
    admin: null,
    activeTab: 'home',
    content: {},
    sectionUpdatedAt: {},
    draft: null,
    dirty: false,
    uploadingCount: 0,
    assets: [],
    submissions: [],
    revisions: [],
    logs: [],
    pendingTotp: null,
    vaultPickerCb: null,
    vaultPickerKind: 'image',
    openSections: {},
  };

  /* ========================================================================
     DOM & Utility Helpers
     ======================================================================== */

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'className') node.className = v;
      else if (k === 'text') node.textContent = String(v);
      else if (k === 'on' && typeof v === 'object') {
        for (const [evt, fn] of Object.entries(v)) node.addEventListener(evt, fn);
      } else if (k === 'style' && typeof v === 'object') {
        Object.assign(node.style, v);
      } else if (k === 'value') {
        node.value = String(v);
      } else if (k === 'checked') {
        node.checked = Boolean(v);
      } else if (v === true) {
        node.setAttribute(k, '');
      } else {
        node.setAttribute(k, String(v));
      }
    }
    const list = Array.isArray(children) ? children : [children];
    for (const child of list) {
      if (child === null || child === undefined || child === false) continue;
      if (typeof child === 'string' || typeof child === 'number') {
        node.appendChild(document.createTextNode(String(child)));
      } else {
        node.appendChild(child);
      }
    }
    return node;
  }

  function resolveAssetUrl(path) {
    const p = String(path || '').trim();
    if (!p) return '';
    if (p.startsWith('http://') || p.startsWith('https://') || p.startsWith('/')) return p;
    return '../' + p.replace(/^\.?\//, '');
  }

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function toast(msg, type = 'success') {
    const stack = $('#toast-stack');
    const prefix = type === 'danger' ? '!' : '✓';
    const item = el('div', { className: `toast toast-${type}` }, [
      el('span', { text: prefix, style: { fontWeight: '900' } }),
      el('span', { text: msg }),
    ]);
    stack.appendChild(item);
    setTimeout(() => {
      item.style.opacity = '0';
      item.style.transform = 'translateY(6px)';
      item.style.transition = 'opacity 0.22s ease, transform 0.22s ease';
      setTimeout(() => item.remove(), 240);
    }, 3000);
  }

  /* ========================================================================
     Light (White) & Dark Mode Theme Switcher
     ======================================================================== */

  function applyTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('macliever_admin_theme', t); } catch (_) {}
    $$('[data-theme-icon]').forEach((n) => { n.textContent = t === 'dark' ? '☀️' : '🌙'; });
    $$('[data-theme-label]').forEach((n) => { n.textContent = t === 'dark' ? 'White Mode' : 'Dark Mode'; });
  }

  function initTheme() {
    let saved = 'light';
    try {
      const s = localStorage.getItem('macliever_admin_theme');
      if (s === 'dark' || s === 'light') saved = s;
    } catch (_) {}
    applyTheme(saved);
    $$('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cur = document.documentElement.getAttribute('data-theme');
        applyTheme(cur === 'dark' ? 'light' : 'dark');
      });
    });
  }

  /* ========================================================================
     Hardened API Client (Auto CSRF + Credentials)
     ======================================================================== */

  async function apiFetch(endpoint, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = Object.assign({}, options.headers || {});
    if (method !== 'GET' && state.csrfToken) {
      headers['X-CSRF-Token'] = state.csrfToken;
    }
    let body = options.body;
    if (body && !(body instanceof FormData) && typeof body === 'object') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }

    const res = await fetch(`${API_BASE}/${endpoint}`, {
      method,
      headers,
      body,
      credentials: 'same-origin',
      cache: 'no-store',
    });

    let data = {};
    try { data = await res.json(); } catch (_) { data = { ok: false, error: `Server returned HTTP ${res.status}` }; }
    if (data && data.csrfToken) state.csrfToken = data.csrfToken;

    if (res.status === 401 && state.admin && !endpoint.startsWith('auth.php')) {
      state.admin = null;
      showLoginScreen('Your session timed out for security. Please sign in again.');
      throw new Error('Session expired');
    }
    if (!res.ok || data.ok === false) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.payload = data;
      throw err;
    }
    return data;
  }

  /* ========================================================================
     Boot, First-Run Setup & Login Flows
     ======================================================================== */

  function showAuthScreen(mode, message = '') {
    $('#app-shell').hidden = true;
    $('#save-bar').hidden = true;
    $('#auth-screen').hidden = false;
    $('#db-missing-box').hidden = mode !== 'db_missing';
    $('#setup-view').hidden = mode !== 'setup';
    $('#login-view').hidden = mode !== 'login';

    if (mode === 'db_missing' && message) {
      $('#db-missing-detail').textContent = message;
    }
    if (mode === 'login') {
      const errBox = $('#login-error');
      if (message) {
        errBox.textContent = message;
        errBox.hidden = false;
      } else {
        errBox.hidden = true;
      }
      $('#login-totp-wrap').hidden = true;
      $('#login-totp').value = '';
    }
  }

  function showLoginScreen(msg = '') {
    showAuthScreen('login', msg);
  }

  async function boot() {
    try {
      const status = await apiFetch('auth.php');
      if (status.tablesReady === false) {
        showAuthScreen('db_missing', 'Database connected, but required tables are not imported yet. Import database/schema.sql in phpMyAdmin.');
        return;
      }
      if (!status.installed) {
        showAuthScreen('setup');
        return;
      }
      if (!status.authenticated) {
        showAuthScreen('login');
        return;
      }
      state.admin = status.admin;
      await enterDashboard();
    } catch (e) {
      showAuthScreen('db_missing', e.message || 'Unable to reach PHP API or MySQL database.');
    }
  }

  async function enterDashboard() {
    $('#auth-screen').hidden = true;
    $('#app-shell').hidden = false;
    updateSidebarAdminInfo();

    // Load all content, vault, and inbox counts in parallel
    const [contentRes, assetsRes, inboxRes] = await Promise.all([
      apiFetch('content.php'),
      apiFetch('media.php').catch(() => ({ assets: [] })),
      apiFetch('submissions.php').catch(() => ({ submissions: [] })),
    ]);

    state.content = contentRes.content || {};
    state.sectionUpdatedAt = contentRes.sectionUpdatedAt || {};
    state.assets = assetsRes.assets || [];
    state.submissions = inboxRes.submissions || [];

    renderSidebar();
    openTab(state.activeTab || 'home', true);
  }

  function updateSidebarAdminInfo() {
    if (!state.admin) return;
    $('#sidebar-admin-name').textContent = state.admin.username;
    $('#sidebar-admin-2fa').textContent = state.admin.totpEnabled ? '2FA Active · Protected' : 'Password Auth · Add 2FA';
  }

  function bindAuthEvents() {
    // Password visibility toggle buttons
    $$('[data-toggle-pw]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.getAttribute('data-toggle-pw'));
        if (!input) return;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.textContent = show ? 'Hide' : 'Show';
      });
    });

    $('#btn-retry-boot').addEventListener('click', boot);

    // Live password strength checklist on setup
    $('#setup-password').addEventListener('input', (e) => {
      updatePasswordChecklist(e.target.value, '#setup-pw-rules');
    });

    // First-run setup submit
    $('#setup-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = $('#setup-error');
      errBox.hidden = true;
      const btn = $('#btn-setup-submit');
      btn.disabled = true;
      btn.textContent = 'Creating Admin...';

      try {
        const res = await apiFetch('setup.php', {
          method: 'POST',
          body: {
            username: $('#setup-username').value.trim(),
            email: $('#setup-email').value.trim(),
            password: $('#setup-password').value,
            enable2fa: $('#setup-2fa').checked,
          },
        });
        state.admin = res.admin;
        if (res.totpSetup && res.totpSetup.secret) {
          $('#setup-form').hidden = true;
          $('#setup-totp-secret').textContent = res.totpSetup.secret;
          $('#setup-totp-done').hidden = false;
        } else {
          toast('Master admin created & setup permanently locked.');
          await enterDashboard();
        }
      } catch (err) {
        errBox.textContent = err.message;
        errBox.hidden = false;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Initialize Admin & Lock Setup';
      }
    });

    $('#btn-enter-dashboard').addEventListener('click', async () => {
      toast('2FA active. Welcome to MACLIEVER Admin.');
      await enterDashboard();
    });

    // Hardened login submit
    $('#login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = $('#login-error');
      errBox.hidden = true;
      const btn = $('#btn-login-submit');
      btn.disabled = true;
      btn.textContent = 'Verifying...';

      try {
        const res = await apiFetch('auth.php', {
          method: 'POST',
          body: {
            action: 'login',
            identifier: $('#login-identifier').value.trim(),
            password: $('#login-password').value,
            totpCode: $('#login-totp').value.trim(),
          },
        });
        state.admin = res.admin;
        $('#login-password').value = '';
        $('#login-totp').value = '';
        toast(`Welcome back, ${res.admin.username}`);
        await enterDashboard();
      } catch (err) {
        if (err.payload && err.payload.requires2fa) {
          $('#login-totp-wrap').hidden = false;
          $('#login-totp').focus();
        }
        errBox.textContent = err.message;
        errBox.hidden = false;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Sign In Securely';
      }
    });

    // Logout
    $('#btn-logout').addEventListener('click', async () => {
      if (state.dirty && !confirm('You have unsaved edits. Sign out anyway?')) return;
      try {
        await apiFetch('auth.php', { method: 'POST', body: { action: 'logout' } });
      } catch (_) {}
      state.admin = null;
      state.dirty = false;
      showLoginScreen('');
      toast('Signed out securely.');
    });
  }

  function updatePasswordChecklist(pw, containerSel) {
    const checks = {
      len: pw.length >= 12,
      upper: /[A-Z]/.test(pw),
      lower: /[a-z]/.test(pw),
      num: /[0-9]/.test(pw),
      sym: /[^A-Za-z0-9]/.test(pw),
    };
    const root = $(containerSel);
    if (!root) return;
    Object.entries(checks).forEach(([key, ok]) => {
      const node = root.querySelector(`[data-rule="${key}"]`);
      if (!node) return;
      node.classList.toggle('pass', ok);
      node.textContent = (ok ? '✓ ' : '○ ') + node.textContent.slice(2);
    });
  }

  /* ========================================================================
     Navigation, Mobile Drawer & Dirty-State Save Bar
     ======================================================================== */

  function findTabMeta(id) {
    for (const g of NAV_GROUPS) {
      const found = g.items.find((i) => i.id === id);
      if (found) return found;
    }
    return NAV_GROUPS[0].items[0];
  }

  function closeMobileDrawer() {
    $('#sidebar').classList.remove('open');
    $('#sidebar-overlay').classList.remove('open');
  }

  function renderSidebar() {
    const nav = $('#sidebar-nav');
    nav.innerHTML = '';
    const unreadCount = state.submissions.filter((s) => !s.isRead).length;
    const totalInbox = state.submissions.length;
    const vaultCount = state.assets.length;

    NAV_GROUPS.forEach((group) => {
      nav.appendChild(el('div', { className: 'nav-group-label', text: group.label }));
      group.items.forEach((item) => {
        const isActive = state.activeTab === item.id;
        let badge = null;
        if (item.id === 'inbox' && unreadCount > 0) {
          badge = el('span', { className: 'nav-pill', text: String(unreadCount) });
        } else if (item.id === 'inbox' && totalInbox > 0) {
          badge = el('span', { className: 'nav-pill nav-pill--muted', text: String(totalInbox) });
        } else if (item.id === 'vault' && vaultCount > 0) {
          badge = el('span', { className: 'nav-pill nav-pill--muted', text: String(vaultCount) });
        }

        const btn = el('button', {
          type: 'button',
          className: `nav-item${isActive ? ' active' : ''}`,
          on: {
            click: () => {
              closeMobileDrawer();
              openTab(item.id);
            },
          },
        }, [
          el('span', { className: 'nav-item-left' }, [
            makeNavIcon(item.icon),
            el('span', { className: 'nav-item-label', text: item.label }),
          ]),
          badge,
        ]);
        nav.appendChild(btn);
      });
    });
  }

  function setDirty(flag) {
    state.dirty = Boolean(flag);
    const bar = $('#save-bar');
    if (!CONTENT_SECTIONS.has(state.activeTab)) {
      bar.hidden = true;
      bar.classList.remove('is-dirty');
      return;
    }
    bar.hidden = false;
    bar.classList.toggle('is-dirty', state.dirty);
    $('#dirty-dot').hidden = !state.dirty;
    $('#btn-discard').hidden = !state.dirty;
    $('#save-bar-text').textContent = state.dirty
      ? 'Unsaved changes'
      : 'All changes saved';
  }

  async function openTab(tabId, force = false) {
    if (!force && state.dirty && tabId !== state.activeTab) {
      if (!confirm('You have unsaved changes in this section. Leave without saving?')) {
        return;
      }
    }
    state.activeTab = tabId;
    const meta = findTabMeta(tabId);
    $('#topbar-title').textContent = meta.label;
    $('#topbar-sub').textContent = meta.desc;

    if (CONTENT_SECTIONS.has(tabId)) {
      state.draft = clone(state.content[tabId] || {});
      setDirty(false);
    } else {
      state.draft = null;
      setDirty(false);
    }

    renderSidebar();
    await renderWorkspace();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function updateSaveBtnUploadState() {
    const btn = $('#btn-save-section');
    if (!btn) return;
    if (state.uploadingCount > 0) {
      btn.disabled = true;
      btn.textContent = 'Uploading media...';
    } else if (btn.textContent === 'Uploading media...') {
      btn.disabled = false;
      btn.textContent = 'Save Changes';
    }
  }

  async function saveCurrentSection(force = false) {
    if (!CONTENT_SECTIONS.has(state.activeTab) || !state.draft) return;
    if (state.uploadingCount > 0) {
      toast('Please wait for the media upload to finish before saving.', 'danger');
      return;
    }
    const btn = $('#btn-save-section');
    btn.disabled = true;
    btn.textContent = 'Saving...';
    try {
      const payload = {
        section: state.activeTab,
        data: state.draft,
        expectedUpdatedAt: state.sectionUpdatedAt[state.activeTab] || '',
      };
      if (force) payload.force = true;
      const res = await apiFetch('content.php', {
        method: 'POST',
        body: payload,
      });
      state.content[state.activeTab] = clone(res.data);
      state.draft = clone(res.data);
      if (res.savedAt) state.sectionUpdatedAt[state.activeTab] = res.savedAt;
      setDirty(false);
      // Re-render workspace in place so every input and mediaField binds cleanly to the fresh state.draft
      const scrollY = window.scrollY;
      await renderWorkspace();
      window.scrollTo({ top: scrollY, behavior: 'instant' });
      toast(res.unchanged ? `${findTabMeta(state.activeTab).label} already up to date` : `${findTabMeta(state.activeTab).label} saved`);
    } catch (err) {
      if (err.status === 409 && !force) {
        if (confirm('This section was modified in another session or tab.\n\nClick OK to overwrite with your current edits, or Cancel to reload the latest server version.')) {
          btn.disabled = false;
          btn.textContent = 'Save Changes';
          return saveCurrentSection(true);
        }
        try {
          const fresh = await apiFetch('content.php');
          state.content = fresh.content || {};
          state.sectionUpdatedAt = fresh.sectionUpdatedAt || {};
          state.draft = clone(state.content[state.activeTab] || {});
          setDirty(false);
          await renderWorkspace();
          toast('Loaded latest server version.');
        } catch (_) {
          toast(err.message, 'danger');
        }
        return;
      }
      toast(err.message, 'danger');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Changes';
    }
  }

  function bindShellEvents() {
    $('#btn-open-menu').addEventListener('click', () => {
      $('#sidebar').classList.add('open');
      $('#sidebar-overlay').classList.add('open');
    });
    $('#sidebar-close').addEventListener('click', closeMobileDrawer);
    $('#sidebar-overlay').addEventListener('click', closeMobileDrawer);

    $('#btn-save-section').addEventListener('click', () => saveCurrentSection(false));
    $('#btn-discard').addEventListener('click', () => {
      if (!confirm('Discard all unsaved changes in this section?')) return;
      state.draft = clone(state.content[state.activeTab] || {});
      setDirty(false);
      renderWorkspace();
      toast('Changes reverted.');
    });

    // Keyboard shortcut Cmd/Ctrl+S to save
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && CONTENT_SECTIONS.has(state.activeTab)) {
        e.preventDefault();
        saveCurrentSection();
      }
    });

    // Vault modal close
    $('#vault-modal-close').addEventListener('click', closeVaultModal);
    $('#vault-modal').addEventListener('click', (e) => {
      if (e.target === $('#vault-modal')) closeVaultModal();
    });
  }

  /* ========================================================================
     Reusable Field & Encrypted Media Uploader Builders
     ======================================================================== */

  function textField(label, value, onChange, opts = {}) {
    const input = el('input', {
      className: `input${opts.mono ? ' input-mono' : ''}`,
      type: opts.type || 'text',
      value: value ?? '',
      placeholder: opts.placeholder || '',
      on: {
        input: (e) => {
          const val = opts.type === 'number' ? Number(e.target.value || 0) : e.target.value;
          onChange(val);
          setDirty(true);
        },
      },
    });
    return el('div', { className: `field${opts.span2 ? ' span-2' : ''}` }, [
      el('label', { className: 'field-label', text: label }),
      input,
      opts.hint ? el('p', { className: 'field-hint', text: opts.hint }) : null,
    ]);
  }

  function textareaField(label, value, onChange, opts = {}) {
    const ta = el('textarea', {
      className: `textarea${opts.large ? ' textarea-lg' : ''}`,
      value: value ?? '',
      placeholder: opts.placeholder || '',
      on: {
        input: (e) => {
          onChange(e.target.value);
          setDirty(true);
        },
      },
    });
    return el('div', { className: `field${opts.span2 ? ' span-2' : ''}` }, [
      el('label', { className: 'field-label', text: label }),
      ta,
      opts.hint ? el('p', { className: 'field-hint', text: opts.hint }) : null,
    ]);
  }

  function selectField(label, value, options, onChange, opts = {}) {
    const sel = el('select', {
      className: 'select',
      on: {
        change: (e) => {
          onChange(e.target.value);
          setDirty(true);
        },
      },
    }, options.map((opt) => {
      const o = typeof opt === 'string' ? { value: opt, label: opt } : opt;
      const node = el('option', { value: o.value, text: o.label });
      if (o.value === value) node.selected = true;
      return node;
    }));
    return el('div', { className: `field${opts.span2 ? ' span-2' : ''}` }, [
      el('label', { className: 'field-label', text: label }),
      sel,
      opts.hint ? el('p', { className: 'field-hint', text: opts.hint }) : null,
    ]);
  }

  function toggleField(title, subtitle, checked, onChange) {
    const checkbox = el('input', {
      type: 'checkbox',
      checked: Boolean(checked),
      on: {
        change: (e) => {
          onChange(e.target.checked);
          setDirty(true);
        },
      },
    });
    return el('label', { className: 'toggle-row' }, [
      el('div', { className: 'toggle-info' }, [
        el('strong', { text: title }),
        el('span', { text: subtitle }),
      ]),
      el('span', { className: 'switch' }, [
        checkbox,
        el('span', { className: 'switch-slider' }),
      ]),
    ]);
  }

  function mediaField(label, currentValue, slotKey, kind, onChange, opts = {}) {
    const isPdf = kind === 'pdf';
    const thumb = el('div', { className: 'media-thumb' });
    const urlInput = el('input', {
      className: 'input input-mono',
      type: 'text',
      value: currentValue || '',
      placeholder: isPdf ? '/src/assets/docs/...' : '/src/assets/images/... or /api/file.php?id=...',
      on: {
        input: (e) => {
          onChange(e.target.value.trim());
          setDirty(true);
          renderPreview(e.target.value.trim());
        },
      },
    });

    function renderPreview(val) {
      thumb.innerHTML = '';
      if (!val) {
        thumb.textContent = isPdf ? 'No PDF' : 'No Image';
        return;
      }
      if (isPdf) {
        thumb.appendChild(el('div', {}, [
          el('div', { style: { fontSize: '18px', marginBottom: '2px' }, text: 'PDF' }),
          el('div', { style: { fontSize: '10px', opacity: '0.8' }, text: 'Encrypted / Ready' }),
        ]));
      } else {
        const img = el('img', { src: resolveAssetUrl(val), alt: label });
        img.addEventListener('error', () => {
          thumb.textContent = 'Preview unavailable';
        });
        thumb.appendChild(img);
      }
    }
    renderPreview(currentValue);

    const fileInput = el('input', {
      type: 'file',
      hidden: true,
      accept: isPdf ? 'application/pdf' : 'image/jpeg,image/png,image/webp',
    });

    const uploadBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary btn-sm',
      text: isPdf ? 'Upload Encrypted PDF' : 'Upload Encrypted Image',
      on: { click: () => fileInput.click() },
    });

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!file) return;

      const maxBytes = isPdf ? 15 * 1024 * 1024 : 8 * 1024 * 1024;
      if (file.size > maxBytes) {
        toast(`File too large. Max ${isPdf ? '15 MB' : '8 MB'}.`, 'danger');
        return;
      }

      state.uploadingCount++;
      updateSaveBtnUploadState();
      uploadBtn.disabled = true;
      uploadBtn.textContent = 'Encrypting & Uploading...';
      try {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('kind', isPdf ? 'pdf' : 'image');
        fd.append('slot', slotKey);
        const res = await apiFetch('media.php', { method: 'POST', body: fd });
        const newUrl = res.asset.url;
        urlInput.value = newUrl;
        onChange(newUrl);
        setDirty(true);
        renderPreview(newUrl);
        // Refresh vault cache & sidebar badge count
        apiFetch('media.php')
          .then((r) => {
            state.assets = r.assets || [];
            renderSidebar();
          })
          .catch(() => {});
        toast(`${isPdf ? 'PDF' : 'Image'} uploaded! Click Save Changes to publish.`);
      } catch (err) {
        toast(err.message, 'danger');
      } finally {
        state.uploadingCount = Math.max(0, state.uploadingCount - 1);
        updateSaveBtnUploadState();
        uploadBtn.disabled = false;
        uploadBtn.textContent = isPdf ? 'Upload Encrypted PDF' : 'Upload Encrypted Image';
      }
    });

    const pickBtn = el('button', {
      type: 'button',
      className: 'btn btn-secondary btn-sm',
      text: 'Pick from Vault',
      on: {
        click: () => {
          openVaultModal(isPdf ? 'pdf' : 'image', (chosenUrl) => {
            urlInput.value = chosenUrl;
            onChange(chosenUrl);
            setDirty(true);
            renderPreview(chosenUrl);
          });
        },
      },
    });

    const clearBtn = opts.allowEmpty
      ? el('button', {
          type: 'button',
          className: 'btn btn-ghost btn-sm',
          text: 'Clear',
          on: {
            click: () => {
              urlInput.value = '';
              onChange('');
              setDirty(true);
              renderPreview('');
            },
          },
        })
      : null;

    return el('div', { className: `field${opts.span2 ? ' span-2' : ''}` }, [
      el('label', { className: 'field-label', text: label }),
      el('div', { className: 'media-widget' }, [
        el('div', { className: 'media-preview-row' }, [
          thumb,
          el('div', { className: 'media-meta' }, [
            el('div', { className: 'media-actions' }, [uploadBtn, pickBtn, clearBtn, fileInput]),
            urlInput,
          ]),
        ]),
        opts.hint ? el('p', { className: 'field-hint', text: opts.hint }) : null,
      ]),
    ]);
  }

  function card(title, desc, bodyNodes, headAction = null) {
    return el('section', { className: 'card' }, [
      el('div', { className: 'card-head' }, [
        el('div', {}, [
          el('h2', { className: 'card-title', text: title }),
          desc ? el('p', { className: 'card-desc', text: desc }) : null,
        ]),
        headAction,
      ]),
      ...(Array.isArray(bodyNodes) ? bodyNodes : [bodyNodes]),
    ]);
  }

  function repeaterSection(title, desc, items, createEmpty, renderItemFields, opts = {}) {
    const listWrap = el('div', { className: 'repeater-list' });

    function redraw() {
      listWrap.innerHTML = '';
      if (!items.length) {
        listWrap.appendChild(el('p', { className: 'field-hint', text: 'No items yet. Click Add to create one.' }));
        return;
      }
      items.forEach((item, idx) => {
        const headingText = opts.itemLabel ? opts.itemLabel(item, idx) : `Item #${idx + 1}`;
        const controls = [];
        if (idx > 0) {
          controls.push(el('button', {
            type: 'button', className: 'btn btn-secondary btn-sm', text: '↑',
            on: { click: () => { [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]]; setDirty(true); redraw(); } },
          }));
        }
        if (idx < items.length - 1) {
          controls.push(el('button', {
            type: 'button', className: 'btn btn-secondary btn-sm', text: '↓',
            on: { click: () => { [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]]; setDirty(true); redraw(); } },
          }));
        }
        if (!opts.fixedCount) {
          controls.push(el('button', {
            type: 'button', className: 'btn btn-danger btn-sm', text: 'Remove',
            on: {
              click: () => {
                if (!confirm(`Remove "${headingText}"?`)) return;
                items.splice(idx, 1);
                setDirty(true);
                redraw();
              },
            },
          }));
        }

        const row = el('div', { className: 'repeater-item' }, [
          el('div', { className: 'repeater-head' }, [
            el('span', { className: 'repeater-title', text: headingText }),
            el('div', { className: 'repeater-controls' }, controls),
          ]),
          renderItemFields(item, idx, redraw),
        ]);
        listWrap.appendChild(row);
      });
    }

    redraw();

    const addBtn = !opts.fixedCount
      ? el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-sm',
          text: opts.addLabel || '+ Add Item',
          on: {
            click: () => {
              items.push(createEmpty());
              setDirty(true);
              redraw();
            },
          },
        })
      : null;

    return card(title, desc, [listWrap], addBtn);
  }

  /* ========================================================================
     Vault Picker Modal
     ======================================================================== */

  async function openVaultModal(kind, cb) {
    state.vaultPickerCb = cb;
    state.vaultPickerKind = kind;
    $('#vault-modal-title').textContent = kind === 'pdf'
      ? 'Select Encrypted PDF from Vault'
      : 'Select Encrypted Image from Vault';
    const body = $('#vault-modal-body');
    body.innerHTML = '<p class="field-hint">Loading encrypted vault...</p>';
    $('#vault-modal').hidden = false;

    try {
      const res = await apiFetch('media.php');
      state.assets = res.assets || [];
    } catch (_) {}

    const filtered = state.assets.filter((a) =>
      kind === 'pdf' ? a.mime_type === 'application/pdf' : a.mime_type !== 'application/pdf'
    );

    body.innerHTML = '';
    if (!filtered.length) {
      body.appendChild(el('p', {
        className: 'field-hint',
        text: `No encrypted ${kind === 'pdf' ? 'PDFs' : 'images'} uploaded yet. Use the Upload button directly on the field!`,
      }));
      return;
    }

    const grid = el('div', { className: 'vault-grid' });
    filtered.forEach((a) => {
      grid.appendChild(el('div', { className: 'vault-card' }, [
        el('div', { className: 'vault-thumb' }, [
          a.mime_type === 'application/pdf'
            ? el('strong', { text: 'PDF DOCUMENT' })
            : el('img', { src: resolveAssetUrl(a.url), alt: a.original_name }),
        ]),
        el('div', { className: 'vault-body' }, [
          el('div', { className: 'vault-name', text: a.original_name }),
          el('div', { className: 'vault-info', text: `${formatBytes(a.file_size)} · ${a.slot_key}` }),
          el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm btn-block',
            text: 'Use This File',
            on: {
              click: () => {
                if (state.vaultPickerCb) state.vaultPickerCb(a.url);
                closeVaultModal();
              },
            },
          }),
        ]),
      ]));
    });
    body.appendChild(grid);
  }

  function closeVaultModal() {
    $('#vault-modal').hidden = true;
    state.vaultPickerCb = null;
  }

  /* ========================================================================
     Workspace Router — Renders Every Single CMS Tab
     ======================================================================== */

  async function renderWorkspace() {
    const ws = $('#workspace');
    ws.innerHTML = '';
    const tab = state.activeTab;
    const d = state.draft;

    if (tab === 'home') renderHomeEditor(ws, d);
    else if (tab === 'global') renderGlobalEditor(ws, d);
    else if (tab === 'community') renderCommunityEditor(ws, d);
    else if (tab === 'about') renderAboutEditor(ws, d);
    else if (tab === 'operating_model') renderOperatingModelEditor(ws, d);
    else if (tab === 'organization') renderOrganizationEditor(ws, d);
    else if (tab === 'ventures') renderVenturesEditor(ws, d);
    else if (tab === 'impact') renderImpactEditor(ws, d);
    else if (tab === 'dispatch') renderDispatchEditor(ws, d);
    else if (tab === 'partnerships') renderPartnershipsEditor(ws, d);
    else if (tab === 'contact') renderContactEditor(ws, d);
    else if (tab === 'vault') await renderVaultPage(ws);
    else if (tab === 'inbox') await renderInboxPage(ws);
    else if (tab === 'revisions') await renderRevisionsPage(ws);
    else if (tab === 'security') await renderSecurityPage(ws);
  }

  /* ========================================================================
     Organized Page Section Stack (Numbered · Collapsible · Reorderable ↑ ↓)
     ======================================================================== */

  function getOpenSectionSet(tabId, defaultOpenId) {
    if (!state.openSections[tabId]) {
      state.openSections[tabId] = new Set(defaultOpenId ? [defaultOpenId] : []);
    }
    return state.openSections[tabId];
  }

  function normalizeSectionOrder(d, defaultIds, pinnedFirst = null) {
    const valid = new Set(defaultIds);
    const saved = Array.isArray(d.sectionOrder) ? d.sectionOrder.filter((id) => valid.has(id)) : [];
    const seen = new Set(saved);
    const merged = [...saved];
    defaultIds.forEach((id) => {
      if (!seen.has(id)) merged.push(id);
    });
    if (pinnedFirst && valid.has(pinnedFirst)) {
      const idx = merged.indexOf(pinnedFirst);
      if (idx > 0) {
        merged.splice(idx, 1);
        merged.unshift(pinnedFirst);
      }
    }
    d.sectionOrder = merged;
    return merged;
  }

  function renderSectionStack(ws, d, getDefs, opts = {}) {
    const tabId = state.activeTab;
    const reorderable = opts.reorderable !== false;
    const pinnedFirst = reorderable ? (opts.pinnedFirst || null) : null;
    const host = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px' } });
    ws.appendChild(host);

    function redraw(scrollToId = null) {
      host.innerHTML = '';
      const defs = getDefs();
      const defMap = new Map(defs.map((s) => [s.id, s]));
      const order = reorderable
        ? normalizeSectionOrder(d, defs.map((s) => s.id), pinnedFirst)
        : defs.map((s) => s.id);
      const openSet = getOpenSectionSet(tabId, order[0]);
      const orderedDefs = order.map((id) => defMap.get(id)).filter(Boolean);

      // Update topbar count cleanly
      const subEl = $('#topbar-sub');
      if (subEl) {
        const movableCount = reorderable
          ? (pinnedFirst ? Math.max(0, orderedDefs.length - 1) : orderedDefs.length)
          : 0;
        subEl.textContent = movableCount > 1
          ? `${orderedDefs.length} sections · Use ↑ ↓ to reorder on live site`
          : `${orderedDefs.length} ${reorderable ? 'sections' : 'settings groups'}`;
      }

      // 1. Compact Visual Page Flow Bar
      const chipsWrap = el('div', { className: 'section-flow-chips' });
      orderedDefs.forEach((sec, idx) => {
        if (idx > 0) chipsWrap.appendChild(el('span', { className: 'flow-arrow', text: '→' }));
        chipsWrap.appendChild(el('button', {
          type: 'button',
          className: 'flow-chip',
          on: {
            click: () => {
              openSet.add(sec.id);
              redraw(sec.id);
            },
          },
        }, [
          el('span', { className: 'flow-chip-num', text: String(idx + 1).padStart(2, '0') }),
          el('span', { text: sec.shortTitle || sec.title }),
        ]));
      });

      const allOpen = orderedDefs.every((s) => openSet.has(s.id));
      const flowActions = [
        opts.extraAction ? opts.extraAction(() => redraw()) : null,
        el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-sm',
          text: allOpen ? 'Collapse All' : 'Expand All',
          on: {
            click: () => {
              if (allOpen) openSet.clear();
              else orderedDefs.forEach((s) => openSet.add(s.id));
              redraw();
            },
          },
        }),
      ];

      host.appendChild(el('div', { className: 'section-flow-bar' }, [
        chipsWrap,
        el('div', { className: 'section-flow-actions' }, flowActions),
      ]));

      // 2. Numbered Collapsible Reorderable Section Cards
      const stack = el('div', { className: 'sec-stack' });
      const minMovableIdx = pinnedFirst ? 1 : 0;

      orderedDefs.forEach((sec, idx) => {
        const isOpen = openSet.has(sec.id);
        const isPinned = !reorderable || (pinnedFirst && sec.id === pinnedFirst);
        const canUp = reorderable && !isPinned && idx > minMovableIdx;
        const canDown = reorderable && !isPinned && idx < orderedDefs.length - 1;
        const numLabel = String(idx + 1).padStart(2, '0');
        const prevSec = idx > 0 ? orderedDefs[idx - 1] : null;
        const afterLabel = !reorderable
          ? `Settings group ${numLabel}`
          : idx === 0
            ? 'Top of page'
            : `After ${String(idx).padStart(2, '0')} · ${prevSec.shortTitle || prevSec.title}`;

        const chev = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        chev.setAttribute('width', '16');
        chev.setAttribute('height', '16');
        chev.setAttribute('viewBox', '0 0 24 24');
        chev.setAttribute('fill', 'none');
        chev.setAttribute('stroke', 'currentColor');
        chev.setAttribute('stroke-width', '2.2');
        chev.setAttribute('stroke-linecap', 'round');
        chev.setAttribute('stroke-linejoin', 'round');
        chev.innerHTML = '<polyline points="6 9 12 15 18 9"/>';

        const toggleOpen = () => {
          if (openSet.has(sec.id)) openSet.delete(sec.id);
          else openSet.add(sec.id);
          redraw();
        };

        const controls = [];
        if (reorderable && !isPinned && orderedDefs.length - minMovableIdx > 1) {
          controls.push(el('button', {
            type: 'button',
            className: 'sec-move-btn',
            title: 'Move section up',
            'aria-label': `Move ${sec.title} up`,
            disabled: !canUp,
            text: '↑',
            on: {
              click: (e) => {
                e.stopPropagation();
                if (!canUp) return;
                [d.sectionOrder[idx - 1], d.sectionOrder[idx]] = [d.sectionOrder[idx], d.sectionOrder[idx - 1]];
                setDirty(true);
                redraw();
              },
            },
          }));
          controls.push(el('button', {
            type: 'button',
            className: 'sec-move-btn',
            title: 'Move section down',
            'aria-label': `Move ${sec.title} down`,
            disabled: !canDown,
            text: '↓',
            on: {
              click: (e) => {
                e.stopPropagation();
                if (!canDown) return;
                [d.sectionOrder[idx + 1], d.sectionOrder[idx]] = [d.sectionOrder[idx], d.sectionOrder[idx + 1]];
                setDirty(true);
                redraw();
              },
            },
          }));
        }
        if (typeof sec.onRemove === 'function') {
          controls.push(el('button', {
            type: 'button',
            className: 'btn btn-danger btn-sm',
            text: 'Remove',
            on: {
              click: (e) => {
                e.stopPropagation();
                if (!confirm(`Remove "${sec.title}" section?`)) return;
                sec.onRemove();
                openSet.delete(sec.id);
                setDirty(true);
                redraw();
              },
            },
          }));
        }
        controls.push(el('button', {
          type: 'button',
          className: 'sec-chevron',
          'aria-label': isOpen ? 'Collapse section' : 'Expand section',
          on: { click: toggleOpen },
        }, [chev]));

        const bodyNodes = isOpen ? sec.render(() => redraw()) : [];
        const cardNode = el('section', {
          className: `sec-card${isOpen ? ' is-open' : ''}`,
          'data-sec-card': sec.id,
        }, [
          el('div', { className: 'sec-card-head' }, [
            el('button', {
              type: 'button',
              className: 'sec-head-toggle',
              'aria-expanded': String(isOpen),
              on: { click: toggleOpen },
            }, [
              el('span', { className: 'sec-num', text: numLabel }),
              el('div', { className: 'sec-head-text' }, [
                el('div', { className: 'sec-title-row' }, [
                  el('h2', { className: 'sec-title', text: sec.title }),
                  sec.badge ? el('span', { className: 'sec-meta-badge', text: sec.badge }) : null,
                ]),
                el('span', { className: 'sec-after', text: afterLabel }),
              ]),
            ]),
            el('div', { className: 'sec-controls' }, controls),
          ]),
          el('div', { className: 'sec-card-body', hidden: !isOpen }, Array.isArray(bodyNodes) ? bodyNodes : [bodyNodes]),
        ]);

        stack.appendChild(cardNode);
      });

      host.appendChild(stack);

      if (scrollToId) {
        const safeId = String(scrollToId).replace(/["\\]/g, '\\$&');
        const target = host.querySelector(`[data-sec-card="${safeId}"]`);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    redraw();
    return { redraw };
  }

  /* ------------------------------------------------------------------------
     1. HOMEPAGE EDITOR
     ------------------------------------------------------------------------ */
  function renderHomeEditor(ws, d) {
    d.metrics = Array.isArray(d.metrics) ? d.metrics : [];
    d.glanceLedger = Array.isArray(d.glanceLedger) ? d.glanceLedger : [];

    renderSectionStack(ws, d, () => [
      {
        id: 'hero',
        title: 'Hero Banner & Metrics',
        shortTitle: 'Hero',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Eyebrow Kicker', d.heroEyebrow, (v) => { d.heroEyebrow = v; }),
            textField('Primary CTA Label', d.heroPrimaryCtaLabel, (v) => { d.heroPrimaryCtaLabel = v; }),
            textField('Headline Line 1', d.heroLine1, (v) => { d.heroLine1 = v; }),
            textField('Headline Line 2', d.heroLine2, (v) => { d.heroLine2 = v; }),
            textField('Secondary CTA Label', d.heroSecondaryCtaLabel, (v) => { d.heroSecondaryCtaLabel = v; }),
            textareaField('Hero Description', d.heroDescription, (v) => { d.heroDescription = v; }, { span2: true }),
            mediaField('Hero Photograph', d.heroImage, 'home_hero', 'image', (v) => { d.heroImage = v; }, { span2: true }),
          ]),
          repeaterSection(
            'Hero Metric Cards',
            '',
            d.metrics,
            () => ({ label: 'Metric', value: '01', sub: 'Subtitle', href: '#/ventures' }),
            (m) => el('div', { className: 'grid-2' }, [
              textField('Top Label', m.label, (v) => { m.label = v; }),
              textField('Value', m.value, (v) => { m.value = v; }),
              textField('Subtitle', m.sub, (v) => { m.sub = v; }),
              textField('Route', m.href, (v) => { m.href = v; }, { mono: true }),
            ]),
            { fixedCount: true, itemLabel: (m, i) => `Metric ${i + 1}: ${m.label || ''}` }
          ),
        ],
      },
      {
        id: 'glance',
        title: 'MACLIEVER at a Glance',
        shortTitle: 'Glance',
        badge: `${d.glanceLedger.length} rows`,
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Section Kicker', d.glanceKicker, (v) => { d.glanceKicker = v; }),
            textField('Ledger Header Kicker', d.glanceLedgerKicker, (v) => { d.glanceLedgerKicker = v; }),
            textField('Section Heading', d.glanceTitle, (v) => { d.glanceTitle = v; }, { span2: true }),
            textareaField('Lead Paragraph', d.glanceLead, (v) => { d.glanceLead = v; }, { span2: true }),
            textareaField('Second Paragraph', d.glanceProse, (v) => { d.glanceProse = v; }, { span2: true }),
            textareaField('Highlighted Quote', d.glanceQuote, (v) => { d.glanceQuote = v; }, { span2: true }),
          ]),
          repeaterSection(
            'Corporate Identity Ledger',
            '',
            d.glanceLedger,
            () => ({ key: 'Label', val: 'Description' }),
            (row) => el('div', { className: 'grid-2' }, [
              textField('Key', row.key, (v) => { row.key = v; }),
              textareaField('Value', row.val, (v) => { row.val = v; }),
            ]),
            { addLabel: '+ Add Row', itemLabel: (r, i) => `Row ${i + 1}: ${r.key || ''}` }
          ),
        ],
      },
      {
        id: 'founder_address',
        title: 'Founder’s Video Address',
        shortTitle: 'Founder Video',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Section Kicker', d.founderAddressKicker, (v) => { d.founderAddressKicker = v; }),
            textField('Section Title', d.founderAddressTitle, (v) => { d.founderAddressTitle = v; }),
            textareaField('Intro Paragraph', d.founderAddressLead, (v) => { d.founderAddressLead = v; }, { span2: true }),
            textareaField('Quote', d.founderAddressQuote, (v) => { d.founderAddressQuote = v; }, { span2: true }),
            textField('Left Link Label', d.founderAddressLink1, (v) => { d.founderAddressLink1 = v; }),
            textField('Right Link Label', d.founderAddressLink2, (v) => { d.founderAddressLink2 = v; }),
            textField('YouTube Video ID or URL', d.youtubeVideoId, (v) => { d.youtubeVideoId = v; }, { mono: true, span2: true }),
            textField('Caption Author', d.youtubeMetaAuthor, (v) => { d.youtubeMetaAuthor = v; }),
            textField('Caption Role', d.youtubeMetaRole, (v) => { d.youtubeMetaRole = v; }),
          ]),
        ],
      },
      {
        id: 'ventures',
        title: 'Venture Ecosystem Strip',
        shortTitle: 'Ventures',
        badge: 'Synced from Ventures',
        render: () => [
          el('p', { className: 'field-hint', text: 'Displays your vertical strip Venture Ecosystem showcase. Use ↑ ↓ above to change its position on the Home page, or edit ventures in the Ventures tab.' }),
          el('button', { type: 'button', className: 'btn btn-secondary btn-sm', text: 'Open Ventures Editor →', on: { click: () => openTab('ventures') } }),
        ],
      },
      {
        id: 'cac',
        title: 'CAC Registration & Certificate',
        shortTitle: 'CAC Cert',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Section Kicker', d.cacKicker, (v) => { d.cacKicker = v; }),
            textField('Download Button Label', d.cacButtonLabel, (v) => { d.cacButtonLabel = v; }),
            textField('Section Title', d.cacTitle, (v) => { d.cacTitle = v; }, { span2: true }),
            textareaField('Description', d.cacLead, (v) => { d.cacLead = v; }, { span2: true }),
            textField('Registered Entity Name', d.cacEntityName, (v) => { d.cacEntityName = v; }),
            textField('RC Number', d.cacRcNumber, (v) => { d.cacRcNumber = v; }),
            textField('Registry Authority', d.cacRegistry, (v) => { d.cacRegistry = v; }, { span2: true }),
            mediaField('Official CAC Certificate PDF', d.cacPdfUrl, 'home_cac_pdf', 'pdf', (v) => { d.cacPdfUrl = v; }, { span2: true }),
          ]),
        ],
      },
      {
        id: 'work',
        title: 'Work With MACLIEVER',
        shortTitle: 'Work CTA',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Kicker', d.workKicker, (v) => { d.workKicker = v; }),
            textField('Title', d.workTitle, (v) => { d.workTitle = v; }),
            textareaField('Description', d.workLead, (v) => { d.workLead = v; }, { span2: true }),
            textField('Primary Button', d.workPrimaryCta, (v) => { d.workPrimaryCta = v; }),
            textField('Secondary Button', d.workSecondaryCta, (v) => { d.workSecondaryCta = v; }),
          ]),
        ],
      },
    ], { pinnedFirst: 'hero' });
  }

  /* ------------------------------------------------------------------------
     2. GLOBAL & PRELOADER EDITOR
     ------------------------------------------------------------------------ */
  function renderGlobalEditor(ws, d) {
    renderSectionStack(ws, d, () => [
      {
        id: 'identity',
        title: 'Site Identity, SEO & Preloader',
        shortTitle: 'Identity',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Browser Site Title', d.siteTitle, (v) => { d.siteTitle = v; }),
            textField('Header CTA Button', d.headerCtaLabel, (v) => { d.headerCtaLabel = v; }),
            textareaField('SEO Meta Description', d.metaDescription, (v) => { d.metaDescription = v; }, { span2: true }),
            textField('Preloader Duration (ms)', d.preloaderMinMs, (v) => { d.preloaderMinMs = v; }, { type: 'number' }),
          ]),
          toggleField(
            'Show Animated Logo Preloader',
            'Displays the 4-bar upward-filling MACLIEVER logo animation on site open.',
            d.preloaderEnabled !== false,
            (v) => { d.preloaderEnabled = v; }
          ),
        ],
      },
      {
        id: 'footer',
        title: 'Footer & Official Emails',
        shortTitle: 'Footer & Emails',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('General Email', d.emailGeneral, (v) => { d.emailGeneral = v; }),
            textField('Partnerships Email', d.emailPartners, (v) => { d.emailPartners = v; }),
            textField('Careers Email', d.emailCareers, (v) => { d.emailCareers = v; }),
            textField('Headquarters Location', d.location, (v) => { d.location = v; }),
            textField('Domain Label', d.domain, (v) => { d.domain = v; }),
            textField('Footer Tagline', d.footerTagline, (v) => { d.footerTagline = v; }),
            textareaField('Footer About Paragraph', d.footerDesc, (v) => { d.footerDesc = v; }, { span2: true }),
            textField('Copyright Line', d.footerCopyright, (v) => { d.footerCopyright = v; }, { span2: true }),
            textareaField('Legal Footer Note', d.footerLegalNote, (v) => { d.footerLegalNote = v; }, { span2: true }),
          ]),
        ],
      },
    ], { reorderable: false });
  }

  /* ------------------------------------------------------------------------
     3. COMMUNITY POPUP EDITOR
     ------------------------------------------------------------------------ */
  function renderCommunityEditor(ws, d) {
    d.channels = Array.isArray(d.channels) ? d.channels : [];

    renderSectionStack(ws, d, () => [
      {
        id: 'settings',
        title: 'Popup Timing & Copy',
        shortTitle: 'Timing & Copy',
        render: () => [
          toggleField(
            'Auto-Open on Home Page (Initial + Every 3rd Refresh)',
            'Never auto-opens on other pages. Visitors must enter a valid email to unlock Join.',
            d.autoOpen !== false,
            (v) => { d.autoOpen = v; }
          ),
          el('div', { className: 'grid-2' }, [
            textField('Delay (ms)', d.autoOpenDelayMs, (v) => { d.autoOpenDelayMs = v; }, { type: 'number' }),
            textField('Top Badge', d.badge, (v) => { d.badge = v; }),
            textField('Heading', d.title, (v) => { d.title = v; }, { span2: true }),
            textareaField('Description', d.description, (v) => { d.description = v; }, { span2: true }),
            textField('Channels Label', d.channelsLabel, (v) => { d.channelsLabel = v; }),
            textField('Footer Tagline', d.footerTagline, (v) => { d.footerTagline = v; }),
            textField('Footer Link Label', d.footerLinkLabel, (v) => { d.footerLinkLabel = v; }),
          ]),
        ],
      },
      {
        id: 'channels',
        title: 'Community Channels',
        shortTitle: 'Channels',
        badge: `${d.channels.length} channels`,
        render: () => [
          repeaterSection(
            'WhatsApp, Instagram & Community Links',
            '',
            d.channels,
            () => ({ id: 'channel-' + Date.now(), icon: 'globe', name: 'New Channel', subtitle: '', cta: 'Join', url: 'https://' }),
            (ch) => el('div', { className: 'grid-2' }, [
              textField('Channel Name', ch.name, (v) => { ch.name = v; }),
              selectField('Icon', ch.icon || 'globe', [
                { value: 'whatsapp', label: 'WhatsApp' },
                { value: 'instagram', label: 'Instagram' },
                { value: 'linkedin', label: 'LinkedIn' },
                { value: 'x', label: 'X / Twitter' },
                { value: 'telegram', label: 'Telegram' },
                { value: 'globe', label: 'Web / Link' },
              ], (v) => { ch.icon = v; }),
              textField('Subtitle', ch.subtitle, (v) => { ch.subtitle = v; }, { span2: true }),
              textField('Button Text', ch.cta, (v) => { ch.cta = v; }),
              textField('Invite URL', ch.url, (v) => { ch.url = v; }, { mono: true }),
            ]),
            { addLabel: '+ Add Channel', itemLabel: (c, i) => `Channel ${i + 1}: ${c.name || ''}` }
          ),
        ],
      },
    ], { reorderable: false });
  }

  /* ------------------------------------------------------------------------
     4. ABOUT US EDITOR
     ------------------------------------------------------------------------ */
  function renderAboutEditor(ws, d) {
    d.pillars = Array.isArray(d.pillars) ? d.pillars : [];
    delete d.philosophyKicker;
    delete d.philosophyTitle;
    delete d.philosophyProse;
    delete d.philosophyQuote;
    delete d.principlesKicker;
    delete d.principles;

    renderSectionStack(ws, d, () => [
      {
        id: 'hero',
        title: 'Page Header',
        shortTitle: 'Header',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Page Title', d.heroTitle, (v) => { d.heroTitle = v; }, { span2: true }),
            textareaField('Page Subtitle', d.heroSubtitle, (v) => { d.heroSubtitle = v; }, { span2: true }),
          ]),
        ],
      },
      {
        id: 'showcase',
        title: '10s Sliding Showcase',
        shortTitle: '10s Slider',
        badge: `${d.pillars.length} slides`,
        render: () => [
          repeaterSection(
            'Identity, Philosophy, Mission, Vision & Core Values',
            '',
            d.pillars,
            () => ({ key: 'pillar-' + Date.now(), label: 'Slide', kicker: 'SECTION', heading: 'Subtitle', body: '', practice: '' }),
            (p) => el('div', { className: 'grid-2' }, [
              textField('Tab Label', p.label, (v) => { p.label = v; }),
              textField('Kicker', p.kicker, (v) => { p.kicker = v; }),
              textField('Heading', p.heading, (v) => { p.heading = v; }, { span2: true }),
              textareaField('Body Copy', p.body, (v) => { p.body = v; }, { span2: true, large: true }),
              textareaField('In Practice (Optional)', p.practice, (v) => { p.practice = v; }, { span2: true }),
            ]),
            { addLabel: '+ Add Slide', itemLabel: (p, i) => `Slide ${String(i + 1).padStart(2, '0')}: ${p.label || ''}` }
          ),
        ],
      },
      {
        id: 'founder',
        title: 'Founder’s Note & Bio',
        shortTitle: 'Founder',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Note Kicker', d.founderNoteKicker, (v) => { d.founderNoteKicker = v; }, { span2: true }),
            textareaField('Opening Quote', d.founderNotePull, (v) => { d.founderNotePull = v; }, { span2: true }),
            textareaField('Note Preview', d.founderNotePreview, (v) => { d.founderNotePreview = v; }, { span2: true }),
            textareaField('Note Expandable ("More")', d.founderNoteMore, (v) => { d.founderNoteMore = v; }, { span2: true, large: true }),
            textField('Signature Name', d.founderNoteSigName, (v) => { d.founderNoteSigName = v; }),
            textField('Signature Role', d.founderNoteSigRole, (v) => { d.founderNoteSigRole = v; }),
            textField('Profile Card Kicker', d.aboutFounderKicker, (v) => { d.aboutFounderKicker = v; }),
            textField('Profile Card Heading', d.aboutFounderCardTitle, (v) => { d.aboutFounderCardTitle = v; }),
            mediaField('Founder Portrait', d.founderPortraitImage, 'about_founder_portrait', 'image', (v) => { d.founderPortraitImage = v; }, { span2: true }),
            textField('Founder Full Name', d.founderName, (v) => { d.founderName = v; }),
            textField('Credentials / Subtitle', d.founderSubtitle, (v) => { d.founderSubtitle = v; }),
            textareaField('Bio Preview', d.aboutFounderPreview, (v) => { d.aboutFounderPreview = v; }, { span2: true }),
            textareaField('Bio Expandable ("More")', d.aboutFounderMore, (v) => { d.aboutFounderMore = v; }, { span2: true }),
            textField('LinkedIn URL', d.founderLinkedinUrl, (v) => { d.founderLinkedinUrl = v; }, { mono: true }),
            textField('Instagram URL', d.founderInstagramUrl, (v) => { d.founderInstagramUrl = v; }, { mono: true }),
            textField('X URL', d.founderXUrl, (v) => { d.founderXUrl = v; }, { mono: true }),
          ]),
        ],
      },
      {
        id: 'ventures',
        title: 'Venture Ecosystem Strip',
        shortTitle: 'Ventures',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Section Kicker', d.venturesKicker, (v) => { d.venturesKicker = v; }),
            textField('Section Title', d.venturesTitle, (v) => { d.venturesTitle = v; }),
          ]),
        ],
      },
    ], { pinnedFirst: 'hero' });
  }

  /* ------------------------------------------------------------------------
     5. OPERATING MODEL EDITOR
     ------------------------------------------------------------------------ */
  function renderOperatingModelEditor(ws, d) {
    d.mandates = Array.isArray(d.mandates) ? d.mandates : [];

    renderSectionStack(ws, d, () => [
      {
        id: 'hero',
        title: 'Page Header',
        shortTitle: 'Header',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Hero Title', d.heroTitle, (v) => { d.heroTitle = v; }, { span2: true }),
            textareaField('Hero Subtitle', d.heroSubtitle, (v) => { d.heroSubtitle = v; }, { span2: true }),
          ]),
        ],
      },
      {
        id: 'architecture',
        title: 'Group Architecture & Mandates',
        shortTitle: 'Architecture',
        badge: `${d.mandates.length} mandates`,
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Kicker', d.archKicker, (v) => { d.archKicker = v; }),
            textField('Title', d.archTitle, (v) => { d.archTitle = v; }),
            textareaField('Overview Copy', d.archProse, (v) => { d.archProse = v; }, { span2: true }),
            textField('Parent Node Subtitle', d.parentNodeSubtitle, (v) => { d.parentNodeSubtitle = v; }, { span2: true }),
            textField('Mandates Kicker', d.mandatesKicker, (v) => { d.mandatesKicker = v; }),
          ]),
          repeaterSection(
            'Parent Company Mandates',
            '',
            d.mandates,
            () => ({ tag: 'Mandate', title: 'New Mandate', copy: '' }),
            (m) => el('div', { className: 'grid-2' }, [
              textField('Tag', m.tag, (v) => { m.tag = v; }),
              textField('Title', m.title, (v) => { m.title = v; }),
              textareaField('Description', m.copy, (v) => { m.copy = v; }, { span2: true }),
            ]),
            { addLabel: '+ Add Mandate', itemLabel: (m, i) => `0${i + 1} · ${m.title || ''}` }
          ),
        ],
      },
      {
        id: 'governance',
        title: 'Governance Standard',
        shortTitle: 'Governance',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Kicker', d.governanceKicker, (v) => { d.governanceKicker = v; }),
            textField('Title', d.governanceTitle, (v) => { d.governanceTitle = v; }, { span2: true }),
            textareaField('Governance Statement', d.governanceBox, (v) => { d.governanceBox = v; }, { span2: true }),
          ]),
        ],
      },
    ], { pinnedFirst: 'hero' });
  }

  /* ------------------------------------------------------------------------
     6. ORGANIZATION EDITOR (Every Section & Custom Section Reorderable ↑ ↓)
     ------------------------------------------------------------------------ */
  function renderOrganizationEditor(ws, d) {
    d.csuite = Array.isArray(d.csuite) ? d.csuite : [];
    d.ebmMembers = Array.isArray(d.ebmMembers) ? d.ebmMembers : [];
    d.branchDirectors = Array.isArray(d.branchDirectors) ? d.branchDirectors : [];
    d.customSections = Array.isArray(d.customSections) ? d.customSections : [];
    d.partners = Array.isArray(d.partners) ? d.partners : [];
    delete d.founderTierKicker;
    delete d.founderTierTitle;
    delete d.founderTierNote;
    delete d.founderKicker;
    delete d.founderName;
    delete d.founderSubrole;
    delete d.founderBio;
    delete d.founderPhoto;

    // Ensure every custom section has a stable id
    d.customSections.forEach((sec, idx) => {
      if (!sec.id) sec.id = `sec-${idx + 1}`;
    });

    renderSectionStack(ws, d, () => {
      const baseSections = [
        {
          id: 'hero',
          title: 'Page Header',
          shortTitle: 'Header',
          render: () => [
            el('div', { className: 'grid-2' }, [
              textField('Page Title', d.heroTitle, (v) => { d.heroTitle = v; }, { span2: true }),
              textareaField('Page Subtitle', d.heroSubtitle, (v) => { d.heroSubtitle = v; }, { span2: true }),
            ]),
          ],
        },
        {
          id: 'chairman',
          title: d.tier1Title || 'Parent Company, Chairman & Founder',
          shortTitle: 'Chairman & Founder',
          render: () => [
            el('div', { className: 'grid-2' }, [
              textField('Section Kicker', d.tier1Kicker || 'Holding Structure · Leadership', (v) => { d.tier1Kicker = v; }),
              textField('Section Heading', d.tier1Title || 'Parent Company, Chairman & Founder', (v) => { d.tier1Title = v; }),
              textField('Section Note', d.tier1Note || 'Group Governance · Ownership & Board Stewardship', (v) => { d.tier1Note = v; }, { span2: true }),
              textField('Parent Banner Heading', d.parentTitle, (v) => { d.parentTitle = v; }, { span2: true }),
              textareaField('Parent Overview Copy', d.parentCopy, (v) => { d.parentCopy = v; }, { span2: true }),
              textField('Portfolio Scope Line', d.parentScope, (v) => { d.parentScope = v; }, { span2: true }),
              textField('Role Kicker', d.chairmanKicker, (v) => { d.chairmanKicker = v; }),
              textField('Full Name', d.chairmanName, (v) => { d.chairmanName = v; }),
              textField('Sub-Role', d.chairmanSubrole, (v) => { d.chairmanSubrole = v; }, { span2: true }),
              textareaField('Bio / Write-Up', d.chairmanBio, (v) => { d.chairmanBio = v; }, { span2: true, large: true }),
              mediaField('Portrait Image', d.chairmanPhoto, 'org_chairman_photo', 'image', (v) => { d.chairmanPhoto = v; }, { span2: true, allowEmpty: true }),
            ]),
          ],
        },
        {
          id: 'md',
          title: d.mdTierTitle || 'Managing Director',
          shortTitle: 'Managing Director',
          render: () => [
            el('div', { className: 'grid-2' }, [
              textField('Section Kicker', d.mdTierKicker || 'Executive Management', (v) => { d.mdTierKicker = v; }),
              textField('Section Heading', d.mdTierTitle || 'Managing Director', (v) => { d.mdTierTitle = v; }),
              textField('Section Note', d.mdTierNote || 'Group Executive Office', (v) => { d.mdTierNote = v; }, { span2: true }),
              textField('Role Kicker', d.mdKicker, (v) => { d.mdKicker = v; }),
              textField('Full Name / Title', d.mdName, (v) => { d.mdName = v; }),
              textField('Sub-Role', d.mdSubrole, (v) => { d.mdSubrole = v; }, { span2: true }),
              textareaField('Bio / Mandate', d.mdBio, (v) => { d.mdBio = v; }, { span2: true, large: true }),
              mediaField('Portrait Image', d.mdPhoto, 'org_md_photo', 'image', (v) => { d.mdPhoto = v; }, { span2: true, allowEmpty: true }),
            ]),
          ],
        },
        {
          id: 'csuite',
          title: d.csuiteTitle || 'Group Executive Officers',
          shortTitle: 'Executive Suite',
          badge: `${d.csuite.length} officers`,
          render: () => [
            el('div', { className: 'grid-2' }, [
              textField('Section Kicker', d.csuiteKicker || 'Executive Suite Officers · C(X)O', (v) => { d.csuiteKicker = v; }),
              textField('Section Heading', d.csuiteTitle || 'Group Executive Officers', (v) => { d.csuiteTitle = v; }),
              textField('Section Note', d.csuiteNote || 'Strategy · Finance · Legal · Communications', (v) => { d.csuiteNote = v; }, { span2: true }),
            ]),
            repeaterSection(
              'Officers',
              '',
              d.csuite,
              () => ({ code: 'CXO', scope: 'Executive Office', title: 'Executive Officer', name: '', photo: '', bio: '' }),
              (o, idx) => el('div', { className: 'grid-2' }, [
                textField('Code', o.code, (v) => { o.code = v; }),
                textField('Department', o.scope, (v) => { o.scope = v; }),
                textField('Role Title', o.title, (v) => { o.title = v; }),
                textField('Full Name', o.name, (v) => { o.name = v; }),
                mediaField('Portrait Image', o.photo, `org_csuite_${idx}`, 'image', (v) => { o.photo = v; }, { span2: true, allowEmpty: true }),
                textareaField('Description', o.bio, (v) => { o.bio = v; }, { span2: true }),
              ]),
              { addLabel: '+ Add Officer', itemLabel: (o) => `${o.code || 'CXO'} · ${o.name || o.title || ''}` }
            ),
          ],
        },
        {
          id: 'ebm',
          title: d.ebmTitle || 'External Board Members',
          shortTitle: 'Board Members',
          badge: `${d.ebmMembers.length} members`,
          render: () => [
            el('div', { className: 'grid-2' }, [
              textField('Section Kicker', d.ebmKicker || 'Advisory Governance · EBM / Trustees', (v) => { d.ebmKicker = v; }),
              textField('Section Heading', d.ebmTitle || 'External Board Members (EBM / Trustees)', (v) => { d.ebmTitle = v; }),
              textField('Section Note', d.ebmNote, (v) => { d.ebmNote = v; }, { span2: true }),
            ]),
            repeaterSection(
              'Board Members',
              '',
              d.ebmMembers,
              () => ({ name: `Board Member ${d.ebmMembers.length + 1}`, designation: 'External Board · Trustee', role: 'Counseling and managerial advisory support.', photo: '' }),
              (m, idx) => el('div', { className: 'grid-2' }, [
                textField('Name', m.name, (v) => { m.name = v; }),
                textField('Designation', m.designation, (v) => { m.designation = v; }),
                mediaField('Portrait Image', m.photo, `org_ebm_${idx}`, 'image', (v) => { m.photo = v; }, { span2: true, allowEmpty: true }),
                textField('Role Note', m.role, (v) => { m.role = v; }, { span2: true }),
              ]),
              { addLabel: '+ Add Member', itemLabel: (m, i) => `0${i + 1} · ${m.name || ''}` }
            ),
          ],
        },
        {
          id: 'directors',
          title: d.directorsTitle || 'Branch Directors',
          shortTitle: 'Branch Directors',
          badge: `${d.branchDirectors.length} directors`,
          render: () => [
            el('div', { className: 'grid-2' }, [
              textField('Section Kicker', d.directorsKicker || 'Operating Branches', (v) => { d.directorsKicker = v; }),
              textField('Section Heading', d.directorsTitle || 'Branch Directors', (v) => { d.directorsTitle = v; }),
              textField('Section Note', d.directorsNote || 'Dedicated Leadership for Operating Subsidiaries', (v) => { d.directorsNote = v; }, { span2: true }),
            ]),
            repeaterSection(
              'Directors',
              '',
              d.branchDirectors,
              () => ({ branch: 'Branch', title: 'Director', name: '', photo: '', bio: '', ventureSlug: 'm1', linkLabel: 'Explore Venture' }),
              (b, idx) => el('div', { className: 'grid-2' }, [
                textField('Branch Label', b.branch, (v) => { b.branch = v; }),
                textField('Title', b.title, (v) => { b.title = v; }),
                textField('Full Name', b.name, (v) => { b.name = v; }),
                textField('Venture Slug', b.ventureSlug, (v) => { b.ventureSlug = v; }, { mono: true }),
                textField('Link Label', b.linkLabel, (v) => { b.linkLabel = v; }),
                mediaField('Portrait Image', b.photo, `org_director_${idx}`, 'image', (v) => { b.photo = v; }, { span2: true, allowEmpty: true }),
                textareaField('Bio', b.bio, (v) => { b.bio = v; }, { span2: true }),
              ]),
              { addLabel: '+ Add Director', itemLabel: (b) => `${b.name || b.title || 'Director'} (${b.branch || ''})` }
            ),
          ],
        },
        {
          id: 'partners',
          title: d.partnersTitle || 'Partners & Investors',
          shortTitle: 'Partners',
          badge: `${d.partners.length} partners`,
          render: () => [
            el('div', { className: 'grid-2' }, [
              textField('Section Kicker', d.partnersKicker || 'Ecosystem & Capital', (v) => { d.partnersKicker = v; }),
              textField('Section Heading', d.partnersTitle || 'Partners & Investors', (v) => { d.partnersTitle = v; }),
              textField('Section Note', d.partnersNote, (v) => { d.partnersNote = v; }),
              textField('Bottom CTA Note', d.partnersFooterNote, (v) => { d.partnersFooterNote = v; }),
            ]),
            repeaterSection(
              'Partners & Investors',
              '',
              d.partners,
              () => ({ name: 'PARTNER NAME', category: 'Strategic Partner', logoImage: '' }),
              (p, idx) => el('div', { className: 'grid-2' }, [
                textField('Name', p.name, (v) => { p.name = v; }),
                textField('Category', p.category, (v) => { p.category = v; }),
                mediaField('Logo Image', p.logoImage, `org_partner_${idx}`, 'image', (v) => { p.logoImage = v; }, { span2: true, allowEmpty: true }),
              ]),
              { addLabel: '+ Add Partner', itemLabel: (p, i) => `Partner ${i + 1}: ${p.name || ''}` }
            ),
          ],
        },
      ];

      // Each custom section becomes a first-class reorderable section!
      const customDefs = d.customSections.map((sec, sIdx) => {
        sec.members = Array.isArray(sec.members) ? sec.members : [];
        const customId = `custom:${sec.id}`;
        return {
          id: customId,
          title: sec.title || `Custom Section ${sIdx + 1}`,
          shortTitle: sec.title || `Custom ${sIdx + 1}`,
          badge: `Custom · ${sec.members.length}`,
          onRemove: () => {
            const idx = d.customSections.findIndex((x) => x.id === sec.id);
            if (idx >= 0) d.customSections.splice(idx, 1);
            if (Array.isArray(d.sectionOrder)) {
              d.sectionOrder = d.sectionOrder.filter((x) => x !== customId);
            }
          },
          render: () => [
            el('div', { className: 'grid-2' }, [
              selectField('Layout Style', sec.layout || 'executive', [
                { value: 'executive', label: 'Executive Feature Card (Same as Chairman / MD)' },
                { value: 'grid', label: 'Multi-Person Grid' },
              ], (v) => { sec.layout = v; }),
              textField('Section Kicker', sec.kicker, (v) => { sec.kicker = v; }),
              textField('Section Heading', sec.title, (v) => { sec.title = v; }),
              textField('Section Note (Optional)', sec.note, (v) => { sec.note = v; }),
              textareaField('Intro / Description (Optional)', sec.description, (v) => { sec.description = v; }, { span2: true }),
              mediaField('Section Cover Image (Optional)', sec.coverImage, `org_custom_sec_${sIdx}`, 'image', (v) => { sec.coverImage = v; }, { span2: true, allowEmpty: true }),
            ]),
            repeaterSection(
              'People in This Section',
              '',
              sec.members,
              () => ({ name: 'Full Name / Title', role: 'Role / Designation', tag: '', bio: '', photo: '' }),
              (person, pIdx) => el('div', { className: 'grid-2' }, [
                textField('Full Name / Title', person.name, (v) => { person.name = v; }),
                textField('Sub-Role / Designation', person.role, (v) => { person.role = v; }),
                textField('Role Kicker (Optional)', person.tag, (v) => { person.tag = v; }, { span2: true }),
                mediaField('Portrait Image', person.photo, `org_custom_${sIdx}_m_${pIdx}`, 'image', (v) => { person.photo = v; }, { span2: true, allowEmpty: true }),
                textareaField('Bio / Write-Up', person.bio, (v) => { person.bio = v; }, { span2: true, large: true }),
              ]),
              { addLabel: '+ Add Person', itemLabel: (p, i) => `Person ${i + 1}: ${p.name || ''}` }
            ),
          ],
        };
      });

      const afterMdDefs = customDefs.filter((_, idx) => (d.customSections[idx]?.placement || 'after_md') === 'after_md');
      const afterDirDefs = customDefs.filter((_, idx) => (d.customSections[idx]?.placement || 'after_md') !== 'after_md');
      return [...baseSections.slice(0, 3), ...afterMdDefs, ...baseSections.slice(3, 6), ...afterDirDefs, ...baseSections.slice(6)];
    }, {
      pinnedFirst: 'hero',
      extraAction: (triggerRedraw) => el('button', {
        type: 'button',
        className: 'btn btn-primary btn-sm',
        text: '+ New Section',
        on: {
          click: () => {
            const newId = 'sec-' + Date.now();
            const customKey = `custom:${newId}`;
            d.customSections.push({
              id: newId,
              layout: 'executive',
              kicker: 'Leadership',
              title: 'New Director Section',
              note: '',
              description: '',
              coverImage: '',
              members: [
                { name: 'Full Name', role: 'Official Role', tag: 'Director', bio: '', photo: '' },
              ],
            });
            // Place right after Managing Director by default (user can move anywhere with ↑ ↓)
            d.sectionOrder = Array.isArray(d.sectionOrder) ? d.sectionOrder : ['hero', 'chairman', 'md', 'csuite', 'ebm', 'directors', 'partners'];
            const mdIdx = d.sectionOrder.indexOf('md');
            if (mdIdx >= 0) d.sectionOrder.splice(mdIdx + 1, 0, customKey);
            else d.sectionOrder.push(customKey);
            getOpenSectionSet('organization').add(customKey);
            setDirty(true);
            triggerRedraw();
          },
        },
      }),
    });
  }

  /* ------------------------------------------------------------------------
     7. VENTURES EDITOR
     ------------------------------------------------------------------------ */
  function renderVenturesEditor(ws, d) {
    d.items = Array.isArray(d.items) ? d.items : [];

    renderSectionStack(ws, d, () => [
      {
        id: 'hero',
        title: 'Page Header & Filters',
        shortTitle: 'Header',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Page Title', d.hubTitle, (v) => { d.hubTitle = v; }, { span2: true }),
            textareaField('Page Subtitle', d.hubSubtitle, (v) => { d.hubSubtitle = v; }, { span2: true }),
          ]),
        ],
      },
      {
        id: 'items',
        title: 'Operating Ventures',
        shortTitle: 'Ventures Grid',
        badge: `${d.items.length} ventures`,
        render: () => [
          repeaterSection(
            'Ventures & Detail Pages',
            '',
            d.items,
            () => ({
              slug: 'new-venture-' + (d.items.length + 1),
              index: '0' + (d.items.length + 1),
              code: 'MV',
              name: 'New Venture',
              fullTitle: 'New Venture: Subtitle',
              sector: 'Sector Name',
              category: 'technology',
              tagline: 'Tagline',
              summary: '',
              positioning: '',
              image: '',
              imageAlt: '',
              focusAreas: [{ title: 'Core Capability', copy: 'Description' }],
              governanceNote: '',
              contactVenture: 'MACLIEVER Group',
              contactCta: 'Connect with Venture',
            }),
            (v, vIdx) => {
              v.focusAreas = Array.isArray(v.focusAreas) ? v.focusAreas : [];
              const faWrap = el('div', { className: 'repeater-list' });

              function drawFocusAreas() {
                faWrap.innerHTML = '';
                v.focusAreas.forEach((fa, faIdx) => {
                  faWrap.appendChild(el('div', { className: 'repeater-item', style: { background: 'var(--surface)' } }, [
                    el('div', { className: 'repeater-head' }, [
                      el('span', { className: 'repeater-title', text: `Focus Area ${faIdx + 1}: ${fa.title || ''}` }),
                      el('button', {
                        type: 'button', className: 'btn btn-danger btn-sm', text: 'Remove',
                        on: { click: () => { v.focusAreas.splice(faIdx, 1); setDirty(true); drawFocusAreas(); } },
                      }),
                    ]),
                    el('div', { className: 'grid-2' }, [
                      textField('Title', fa.title, (val) => { fa.title = val; }),
                      textareaField('Description', fa.copy, (val) => { fa.copy = val; }),
                    ]),
                  ]));
                });
                faWrap.appendChild(el('button', {
                  type: 'button',
                  className: 'btn btn-secondary btn-sm',
                  text: '+ Add Focus Area',
                  on: {
                    click: () => {
                      v.focusAreas.push({ title: 'New Focus Area', copy: '' });
                      setDirty(true);
                      drawFocusAreas();
                    },
                  },
                }));
              }
              drawFocusAreas();

              return el('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } }, [
                el('div', { className: 'grid-2' }, [
                  textField('Short Name', v.name, (val) => { v.name = val; }),
                  textField('URL Slug', v.slug, (val) => { v.slug = val; }, { mono: true }),
                  textField('Index', v.index, (val) => { v.index = val; }),
                  textField('Code Badge', v.code, (val) => { v.code = val; }),
                  textField('Detail Page Title', v.fullTitle, (val) => { v.fullTitle = val; }, { span2: true }),
                  textField('Sector', v.sector, (val) => { v.sector = val; }),
                  selectField('Filter Category', v.category || 'healthcare', [
                    { value: 'healthcare', label: 'Healthcare' },
                    { value: 'technology', label: 'Technology' },
                    { value: 'impact', label: 'Impact' },
                    { value: 'media', label: 'Media' },
                  ], (val) => { v.category = val; }),
                  textField('Tagline', v.tagline, (val) => { v.tagline = val; }, { span2: true }),
                  textareaField('Summary', v.summary, (val) => { v.summary = val; }, { span2: true }),
                  textareaField('Positioning', v.positioning, (val) => { v.positioning = val; }, { span2: true }),
                  mediaField('Cover Photograph', v.image, `venture_${v.slug || vIdx}`, 'image', (val) => { v.image = val; }, { span2: true }),
                  textField('Image Alt', v.imageAlt, (val) => { v.imageAlt = val; }, { span2: true }),
                  textareaField('Governance Note', v.governanceNote, (val) => { v.governanceNote = val; }, { span2: true }),
                  textField('Contact CTA', v.contactCta, (val) => { v.contactCta = val; }),
                  textField('Contact Routing', v.contactVenture, (val) => { v.contactVenture = val; }),
                ]),
                el('div', { className: 'field' }, [
                  el('label', { className: 'field-label', text: 'Focus Areas' }),
                  faWrap,
                ]),
              ]);
            },
            { addLabel: '+ Add Venture', itemLabel: (v) => `${v.index || ''} · ${v.name || 'Venture'}` }
          ),
        ],
      },
      {
        id: 'fit',
        title: 'How Ventures Fit Together',
        shortTitle: 'Group Fit',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Kicker', d.fitKicker, (v) => { d.fitKicker = v; }),
            textField('Title', d.fitTitle, (v) => { d.fitTitle = v; }),
            textareaField('Paragraph 1', d.fitProse1, (v) => { d.fitProse1 = v; }, { span2: true }),
            textareaField('Paragraph 2', d.fitProse2, (v) => { d.fitProse2 = v; }, { span2: true }),
          ]),
        ],
      },
    ], { pinnedFirst: 'hero' });
  }

  /* ------------------------------------------------------------------------
     8. IMPACT EDITOR
     ------------------------------------------------------------------------ */
  function renderImpactEditor(ws, d) {
    d.pillars = Array.isArray(d.pillars) ? d.pillars : [];

    renderSectionStack(ws, d, () => [
      {
        id: 'hero',
        title: 'Impact Hero & Pillars',
        shortTitle: 'Hero & Pillars',
        badge: `${d.pillars.length} pillars`,
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Hero Kicker', d.heroKicker, (v) => { d.heroKicker = v; }),
            textField('Hero Title', d.heroTitle, (v) => { d.heroTitle = v; }, { span2: true }),
            textareaField('Hero Subtitle', d.heroSubtitle, (v) => { d.heroSubtitle = v; }, { span2: true }),
          ]),
          repeaterSection(
            'Focus Pillars',
            '',
            d.pillars,
            () => ({ tag: 'Focus', title: 'New Pillar', copy: '' }),
            (p) => el('div', { className: 'grid-2' }, [
              textField('Tag', p.tag, (v) => { p.tag = v; }),
              textField('Title', p.title, (v) => { p.title = v; }),
              textareaField('Description', p.copy, (v) => { p.copy = v; }, { span2: true }),
            ]),
            { addLabel: '+ Add Pillar', itemLabel: (p, i) => `0${i + 1} · ${p.title || ''}` }
          ),
        ],
      },
      {
        id: 'foundation',
        title: 'MacHenry Foundation Feature',
        shortTitle: 'Foundation',
        render: () => [
          el('div', { className: 'grid-2' }, [
            mediaField('Foundation Photo', d.foundationImage, 'impact_foundation', 'image', (v) => { d.foundationImage = v; }, { span2: true }),
            textField('Kicker', d.foundationKicker, (v) => { d.foundationKicker = v; }),
            textField('Heading', d.foundationTitle, (v) => { d.foundationTitle = v; }),
            textareaField('Paragraph 1', d.foundationProse1, (v) => { d.foundationProse1 = v; }, { span2: true }),
            textareaField('Paragraph 2', d.foundationProse2, (v) => { d.foundationProse2 = v; }, { span2: true }),
          ]),
        ],
      },
      {
        id: 'closing',
        title: 'Closing Accountability Band',
        shortTitle: 'Closing Band',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Kicker', d.closingKicker, (v) => { d.closingKicker = v; }),
            textField('Title', d.closingTitle, (v) => { d.closingTitle = v; }),
            textareaField('Paragraph', d.closingLead, (v) => { d.closingLead = v; }, { span2: true }),
          ]),
        ],
      },
    ], { pinnedFirst: 'hero' });
  }

  /* ------------------------------------------------------------------------
     9. DISPATCH EDITOR
     ------------------------------------------------------------------------ */
  function renderDispatchEditor(ws, d) {
    d.stories = Array.isArray(d.stories) ? d.stories : [];

    renderSectionStack(ws, d, () => [
      {
        id: 'hero',
        title: 'Masthead & Header',
        shortTitle: 'Masthead',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Masthead Left', d.mastheadLeft, (v) => { d.mastheadLeft = v; }),
            textField('Masthead Right', d.mastheadRight, (v) => { d.mastheadRight = v; }),
            textField('Page Title', d.heroTitle, (v) => { d.heroTitle = v; }, { span2: true }),
            textareaField('Page Subtitle', d.heroSubtitle, (v) => { d.heroSubtitle = v; }, { span2: true }),
          ]),
        ],
      },
      {
        id: 'stories',
        title: 'Dispatches & Essays',
        shortTitle: 'Essays',
        badge: `${d.stories.length} essays`,
        render: () => [
          repeaterSection(
            'Published Essays',
            '',
            d.stories,
            () => ({
              slug: 'dispatch-' + Date.now(),
              category: 'Group Essay',
              readTime: '3 min read',
              date: 'MACLIEVER Dispatch',
              title: 'New Essay Title',
              excerpt: 'Short summary.',
              paragraphs: ['Write your dispatch paragraphs here.'],
            }),
            (st) => {
              const joined = Array.isArray(st.paragraphs) ? st.paragraphs.join('\n\n') : String(st.paragraphs || '');
              return el('div', { className: 'grid-2' }, [
                textField('Title', st.title, (v) => { st.title = v; }, { span2: true }),
                textField('Category', st.category, (v) => { st.category = v; }),
                textField('Date / Tag', st.date, (v) => { st.date = v; }),
                textField('Read Time', st.readTime, (v) => { st.readTime = v; }),
                textField('Slug', st.slug, (v) => { st.slug = v; }, { mono: true }),
                textareaField('Excerpt', st.excerpt, (v) => { st.excerpt = v; }, { span2: true }),
                textareaField('Full Body (blank line between paragraphs)', joined, (v) => {
                  st.paragraphs = v.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
                }, { span2: true, large: true }),
              ]);
            },
            { addLabel: '+ New Dispatch', itemLabel: (s, i) => (i === 0 ? `LEAD · ${s.title || ''}` : `Essay ${i + 1}: ${s.title || ''}`) }
          ),
        ],
      },
      {
        id: 'newsletter',
        title: 'Newsletter Subscribe Bar',
        shortTitle: 'Subscribe Bar',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Kicker', d.newsletterKicker, (v) => { d.newsletterKicker = v; }),
            textField('Title', d.newsletterTitle, (v) => { d.newsletterTitle = v; }),
            textareaField('Description', d.newsletterDesc, (v) => { d.newsletterDesc = v; }, { span2: true }),
          ]),
        ],
      },
    ], { pinnedFirst: 'hero' });
  }

  /* ------------------------------------------------------------------------
     10. PARTNERSHIPS & CAREERS EDITOR
     ------------------------------------------------------------------------ */
  function renderPartnershipsEditor(ws, d) {
    d.tracks = Array.isArray(d.tracks) ? d.tracks : [];
    d.careerTracks = Array.isArray(d.careerTracks) ? d.careerTracks : [];

    renderSectionStack(ws, d, () => [
      {
        id: 'hero',
        title: 'Page Header',
        shortTitle: 'Header',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Page Title', d.heroTitle, (v) => { d.heroTitle = v; }, { span2: true }),
            textareaField('Page Subtitle', d.heroSubtitle, (v) => { d.heroSubtitle = v; }, { span2: true }),
          ]),
        ],
      },
      {
        id: 'tracks',
        title: 'Partnership Pathways',
        shortTitle: 'Partnerships',
        badge: `${d.tracks.length} tracks`,
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Kicker', d.tracksKicker, (v) => { d.tracksKicker = v; }),
            textField('Title', d.tracksTitle, (v) => { d.tracksTitle = v; }),
          ]),
          repeaterSection(
            'Partnership Tracks',
            '',
            d.tracks,
            () => ({ kicker: 'Track', title: 'New Track', desc: '', presetType: 'Partnership', presetVenture: 'MACLIEVER Group', cta: 'Start a Conversation' }),
            (t) => el('div', { className: 'grid-2' }, [
              textField('Kicker', t.kicker, (v) => { t.kicker = v; }),
              textField('Title', t.title, (v) => { t.title = v; }),
              textareaField('Description', t.desc, (v) => { t.desc = v; }, { span2: true }),
              textField('CTA Label', t.cta, (v) => { t.cta = v; }),
              textField('Preset Type', t.presetType, (v) => { t.presetType = v; }),
              textField('Preset Venture', t.presetVenture, (v) => { t.presetVenture = v; }),
            ]),
            { addLabel: '+ Add Track', itemLabel: (t, i) => `Track ${i + 1}: ${t.title || ''}` }
          ),
        ],
      },
      {
        id: 'careers',
        title: 'Careers',
        shortTitle: 'Careers',
        badge: `${d.careerTracks.length} paths`,
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Kicker', d.careersKicker, (v) => { d.careersKicker = v; }),
            textField('Title', d.careersTitle, (v) => { d.careersTitle = v; }),
            textareaField('Intro', d.careersLead, (v) => { d.careersLead = v; }, { span2: true }),
          ]),
          repeaterSection(
            'Career Tracks',
            '',
            d.careerTracks,
            () => ({ code: 'Group', title: 'Role Track', copy: '' }),
            (c) => el('div', { className: 'grid-2' }, [
              textField('Code', c.code, (v) => { c.code = v; }),
              textField('Title', c.title, (v) => { c.title = v; }),
              textareaField('Description', c.copy, (v) => { c.copy = v; }, { span2: true }),
            ]),
            { addLabel: '+ Add Career Track', itemLabel: (c) => `${c.code || ''} · ${c.title || ''}` }
          ),
        ],
      },
    ], { pinnedFirst: 'hero' });
  }

  /* ------------------------------------------------------------------------
     11. CONTACT PAGE EDITOR
     ------------------------------------------------------------------------ */
  function renderContactEditor(ws, d) {
    renderSectionStack(ws, d, () => [
      {
        id: 'hero',
        title: 'Page Header',
        shortTitle: 'Header',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Page Title', d.heroTitle, (v) => { d.heroTitle = v; }, { span2: true }),
            textareaField('Page Subtitle', d.heroSubtitle, (v) => { d.heroSubtitle = v; }, { span2: true }),
          ]),
        ],
      },
      {
        id: 'form',
        title: 'Phone & Contact Form',
        shortTitle: 'Phone & Form',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Official Phone Number', d.phone ?? '', (v) => { d.phone = v; }, {
              span2: true,
              placeholder: 'e.g. +234 800 000 0000',
            }),
            textareaField('Enquiry Routing Note', d.routingNote, (v) => { d.routingNote = v; }, { span2: true }),
          ]),
        ],
      },
      {
        id: 'map',
        title: 'Location Map (Commerce Plaza)',
        shortTitle: 'Map',
        render: () => [
          toggleField(
            'Show Map on Contact Page',
            'Toggle embedded location map visibility.',
            d.mapEnabled !== false,
            (v) => { d.mapEnabled = v; }
          ),
          el('div', { className: 'grid-2' }, [
            textField('Kicker', d.mapKicker ?? 'Location & Presence', (v) => { d.mapKicker = v; }),
            textField('Heading', d.mapTitle ?? 'Find MACLIEVER at Commerce Plaza, Abuja.', (v) => { d.mapTitle = v; }),
            textField('Address Line', d.mapAddress ?? 'Commerce Plaza, Area 1, Garki, Abuja, Federal Capital Territory, Nigeria', (v) => { d.mapAddress = v; }, { span2: true }),
            textField('Map Pin / Search Query', d.mapQuery ?? 'Commerce Plaza, Area 1, Garki, Abuja, Nigeria', (v) => { d.mapQuery = v; }),
            textField('Zoom (1-20)', d.mapZoom ?? 16, (v) => { d.mapZoom = v; }, { type: 'number' }),
            textField('Custom Map Embed URL / <iframe> (Optional)', d.mapEmbedUrl ?? '', (v) => { d.mapEmbedUrl = v; }, { span2: true, mono: true }),
            textField('Directions Button Label', d.mapDirectionsLabel ?? 'Open in Google Maps', (v) => { d.mapDirectionsLabel = v; }),
          ]),
        ],
      },
    ], { pinnedFirst: 'hero' });
  }

  /* ------------------------------------------------------------------------
     12. ENCRYPTED MEDIA VAULT PAGE
     ------------------------------------------------------------------------ */
  async function renderVaultPage(ws) {
    try {
      const res = await apiFetch('media.php');
      state.assets = res.assets || [];
    } catch (err) {
      ws.appendChild(el('div', { className: 'alert alert-danger', text: err.message }));
      return;
    }

    const imgInput = el('input', { type: 'file', hidden: true, accept: 'image/jpeg,image/png,image/webp' });
    const pdfInput = el('input', { type: 'file', hidden: true, accept: 'application/pdf' });

    async function doUpload(file, kind) {
      if (!file) return;
      const fd = new FormData();
      fd.append('file', file);
      fd.append('kind', kind);
      fd.append('slot', 'vault_direct');
      try {
        await apiFetch('media.php', { method: 'POST', body: fd });
        toast('File sanitized, re-encoded & AES-256-GCM encrypted in Vault.');
        await renderWorkspace();
      } catch (err) {
        toast(err.message, 'danger');
      }
    }

    imgInput.addEventListener('change', () => { const f = imgInput.files[0]; imgInput.value = ''; doUpload(f, 'image'); });
    pdfInput.addEventListener('change', () => { const f = pdfInput.files[0]; pdfInput.value = ''; doUpload(f, 'pdf'); });

    ws.appendChild(card(
      'Encrypted Media Vault (AES-256-GCM)',
      'Every uploaded image is magic-byte verified, GD pixel-rebuilt (zero EXIF/webshells), and encrypted on disk inside non-executable storage/vault/.',
      [
        el('div', { className: 'media-actions' }, [
          el('button', { type: 'button', className: 'btn btn-primary', text: '+ Upload Encrypted Image', on: { click: () => imgInput.click() } }),
          el('button', { type: 'button', className: 'btn btn-secondary', text: '+ Upload Encrypted PDF', on: { click: () => pdfInput.click() } }),
          imgInput,
          pdfInput,
        ]),
      ]
    ));

    if (!state.assets.length) {
      ws.appendChild(card('Stored Vault Files', '0 encrypted assets stored yet.', [
        el('p', { className: 'field-hint', text: 'Upload an image or PDF above—or directly inside any page slot—and it will appear here.' }),
      ]));
      return;
    }

    const grid = el('div', { className: 'vault-grid' });
    state.assets.forEach((a) => {
      const isPdf = a.mime_type === 'application/pdf';
      grid.appendChild(el('div', { className: 'vault-card' }, [
        el('div', { className: 'vault-thumb' }, [
          isPdf
            ? el('span', { className: 'badge badge-gold', text: 'ENCRYPTED PDF' })
            : el('img', { src: resolveAssetUrl(a.url), alt: a.original_name }),
        ]),
        el('div', { className: 'vault-body' }, [
          el('div', { className: 'vault-name', text: a.original_name }),
          el('div', { className: 'vault-info', text: `${formatBytes(a.file_size)} · ${a.mime_type}` }),
          el('div', { className: 'vault-info', text: `Slot: ${a.slot_key} · ${a.created_at}` }),
          el('div', { className: 'vault-actions' }, [
            el('button', {
              type: 'button', className: 'btn btn-secondary btn-sm', text: 'Copy URL',
              on: {
                click: () => {
                  navigator.clipboard?.writeText(a.url);
                  toast('Copied vault URL: ' + a.url);
                },
              },
            }),
            el('button', {
              type: 'button', className: 'btn btn-danger btn-sm', text: 'Delete',
              on: {
                click: async () => {
                  if (!confirm(`Permanently delete "${a.original_name}" from encrypted vault?`)) return;
                  try {
                    await apiFetch('media.php', { method: 'DELETE', body: { id: a.id } });
                    toast('Asset permanently removed.');
                    await renderWorkspace();
                  } catch (err) {
                    toast(err.message, 'danger');
                  }
                },
              },
            }),
          ]),
        ]),
      ]));
    });

    ws.appendChild(card(`Stored Vault Files (${state.assets.length})`, 'All files are encrypted at rest and decrypted safely on demand.', [grid]));
  }

  /* ------------------------------------------------------------------------
     13. ENCRYPTED INBOX & SUBSCRIBERS PAGE
     ------------------------------------------------------------------------ */
  async function renderInboxPage(ws) {
    try {
      const res = await apiFetch('submissions.php');
      state.submissions = res.submissions || [];
      renderSidebar();
    } catch (err) {
      ws.appendChild(el('div', { className: 'alert alert-danger', text: err.message }));
      return;
    }

    if (!state.submissions.length) {
      ws.appendChild(card('Inbox, Community & Newsletter Emails', 'All Contact Form enquiries, Community Popup emails, and Dispatch subscriptions are AES-256-GCM encrypted in MySQL.', [
        el('p', { className: 'field-hint', text: 'No enquiries, community signups, or newsletter signups have been received yet.' }),
      ]));
      return;
    }

    const uniqueEmails = Array.from(new Set(
      state.submissions
        .map((s) => String((s.data && s.data.email) || '').trim().toLowerCase())
        .filter(Boolean)
    ));

    const exportBar = el('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '12px' } }, [
      el('span', { className: 'badge badge-success', text: `${uniqueEmails.length} Unique Email${uniqueEmails.length === 1 ? '' : 's'}` }),
      el('button', {
        type: 'button',
        className: 'btn btn-secondary btn-sm',
        text: 'Copy All Emails',
        on: {
          click: async () => {
            try {
              await navigator.clipboard.writeText(uniqueEmails.join(', '));
              toast(`Copied ${uniqueEmails.length} email(s) to clipboard.`);
            } catch (_) {
              toast('Unable to copy automatically.', 'danger');
            }
          },
        },
      }),
      el('button', {
        type: 'button',
        className: 'btn btn-secondary btn-sm',
        text: 'Export CSV',
        on: {
          click: () => {
            const escCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
            const rows = [['ID', 'Type', 'Email', 'Channel / Venture', 'Name', 'Created At'].map(escCsv).join(',')];
            state.submissions.forEach((s) => {
              const sd = s.data || {};
              rows.push([s.id, s.kind, sd.email || '', sd.channel || sd.venture || '', sd.name || '', s.createdAt].map(escCsv).join(','));
            });
            const blob = new Blob([rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `macliever-emails-${new Date().toISOString().slice(0, 10)}.csv`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          },
        },
      }),
    ]);

    const list = el('div', { className: 'repeater-list' });
    state.submissions.forEach((item) => {
      const d = item.data || {};
      const isContact = item.kind === 'contact';
      const isCommunity = item.kind === 'community';
      const badgeLabel = isContact ? 'CONTACT ENQUIRY' : (isCommunity ? 'COMMUNITY JOIN' : 'NEWSLETTER');
      list.appendChild(el('div', { className: `inbox-card${item.isRead ? '' : ' unread'}` }, [
        el('div', { className: 'inbox-head' }, [
          el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } }, [
            el('span', { className: `badge ${isContact ? 'badge-gold' : 'badge-success'}`, text: badgeLabel }),
            isCommunity && d.channel ? el('span', { className: 'badge', text: d.channel }) : null,
            !item.isRead ? el('span', { className: 'badge badge-danger', text: 'UNREAD' }) : null,
            item.refCode ? el('span', { className: 'badge', text: item.refCode }) : null,
            el('span', { className: 'field-hint', text: item.createdAt }),
          ]),
          el('div', { className: 'repeater-controls' }, [
            el('button', {
              type: 'button', className: 'btn btn-secondary btn-sm', text: item.isRead ? 'Mark Unread' : 'Mark Read',
              on: {
                click: async () => {
                  try {
                    await apiFetch('submissions.php', { method: 'PATCH', body: { id: item.id, isRead: !item.isRead } });
                    await renderWorkspace();
                  } catch (err) { toast(err.message, 'danger'); }
                },
              },
            }),
            el('button', {
              type: 'button', className: 'btn btn-danger btn-sm', text: 'Delete',
              on: {
                click: async () => {
                  if (!confirm('Delete this encrypted submission?')) return;
                  try {
                    await apiFetch('submissions.php', { method: 'DELETE', body: { id: item.id } });
                    toast('Submission deleted.');
                    await renderWorkspace();
                  } catch (err) { toast(err.message, 'danger'); }
                },
              },
            }),
          ]),
        ]),
        isContact
          ? el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, [
              el('strong', { text: `${d.name || 'Unknown'} (${d.email || ''})` }),
              el('div', { className: 'field-hint', text: `Type: ${d.type || 'General'} · Venture: ${d.venture || 'MACLIEVER Group'}${d.org ? ' · Org: ' + d.org : ''}` }),
              el('p', { className: 'inbox-msg', text: d.message || '' }),
            ])
          : isCommunity
            ? el('div', {}, [
                el('strong', { text: d.email || 'Unknown email' }),
                el('p', { className: 'field-hint', text: `Joined via Community Popup (${d.channel || 'Community Channel'}).` }),
              ])
            : el('div', {}, [
                el('strong', { text: d.email || 'Unknown email' }),
                el('p', { className: 'field-hint', text: 'Subscribed via Ideas & Dispatch newsletter bar.' }),
              ]),
      ]));
    });

    ws.appendChild(card(`Inbox, Community & Newsletter Emails (${state.submissions.length})`, 'Decrypted on-the-fly exclusively for your authenticated session.', [exportBar, list]));
  }

  /* ------------------------------------------------------------------------
     14. REVISIONS & 1-CLICK ROLLBACK PAGE
     ------------------------------------------------------------------------ */
  async function renderRevisionsPage(ws) {
    try {
      const res = await apiFetch('revisions.php');
      state.revisions = res.revisions || [];
    } catch (err) {
      ws.appendChild(el('div', { className: 'alert alert-danger', text: err.message }));
      return;
    }

    if (!state.revisions.length) {
      ws.appendChild(card('Content Revision History', 'Every time you save a section, the previous version is automatically snapshotted here.', [
        el('p', { className: 'field-hint', text: 'No previous revisions recorded yet. Edit and save any section to build version history.' }),
      ]));
      return;
    }

    const tbody = el('tbody');
    state.revisions.forEach((r) => {
      tbody.appendChild(el('tr', {}, [
        el('td', { text: `#${r.id}` }),
        el('td', {}, [el('strong', { text: findTabMeta(r.section_key).label })]),
        el('td', { text: r.saved_by }),
        el('td', { text: r.saved_at }),
        el('td', {}, [
          el('button', {
            type: 'button',
            className: 'btn btn-secondary btn-sm',
            text: 'Restore Version',
            on: {
              click: async () => {
                if (!confirm(`Restore "${findTabMeta(r.section_key).label}" to revision #${r.id}? Your current version will be saved as a backup first.`)) return;
                try {
                  const res = await apiFetch('revisions.php', { method: 'POST', body: { revisionId: r.id } });
                  state.content[res.section] = res.data;
                  if (res.savedAt) state.sectionUpdatedAt[res.section] = res.savedAt;
                  toast(`Restored ${findTabMeta(res.section).label} from revision #${r.id}.`);
                  await renderWorkspace();
                } catch (err) {
                  toast(err.message, 'danger');
                }
              },
            },
          }),
        ]),
      ]));
    });

    ws.appendChild(card('Content Revision History (Up to 30 per Section)', 'Roll back any section safely in one click.', [
      el('div', { className: 'table-wrap' }, [
        el('table', { className: 'data-table' }, [
          el('thead', {}, [
            el('tr', {}, [
              el('th', { text: 'ID' }),
              el('th', { text: 'Section' }),
              el('th', { text: 'Saved By' }),
              el('th', { text: 'Timestamp' }),
              el('th', { text: 'Action' }),
            ]),
          ]),
          tbody,
        ]),
      ]),
    ]));
  }

  /* ------------------------------------------------------------------------
     15. SECURITY, 2FA & AUDIT LOGS PAGE
     ------------------------------------------------------------------------ */
  async function renderSecurityPage(ws) {
    try {
      const res = await apiFetch('auth.php?action=logs');
      state.logs = res.logs || [];
      if (res.admin) {
        state.admin = res.admin;
        updateSidebarAdminInfo();
      }
    } catch (err) {
      ws.appendChild(el('div', { className: 'alert alert-danger', text: err.message }));
      return;
    }

    // 1. Change Password Card
    const curPw = el('input', { className: 'input', type: 'password', placeholder: 'Current password', autocomplete: 'current-password' });
    const newPw = el('input', { className: 'input', type: 'password', placeholder: 'Minimum 12 chars, mixed case, number & symbol', autocomplete: 'new-password' });
    const pwBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary',
      text: 'Update Password',
      on: {
        click: async () => {
          pwBtn.disabled = true;
          try {
            await apiFetch('auth.php', {
              method: 'POST',
              body: { action: 'change_password', currentPassword: curPw.value, newPassword: newPw.value },
            });
            curPw.value = '';
            newPw.value = '';
            toast('Admin password rotated securely!');
            await renderWorkspace();
          } catch (err) {
            toast(err.message, 'danger');
          } finally {
            pwBtn.disabled = false;
          }
        },
      },
    });

    ws.appendChild(card('Change Administrator Password', 'Hashed with Argon2id / bcrypt. Rotating rotates your session & CSRF token automatically.', [
      el('div', { className: 'grid-2' }, [
        el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Current Password' }), curPw]),
        el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'New Strong Password' }), newPw]),
      ]),
      el('div', {}, [pwBtn]),
    ]));

    // 2. Two-Factor Authentication Card
    const totpBody = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px' } });
    if (state.admin && state.admin.totpEnabled) {
      const disPw = el('input', { className: 'input', type: 'password', placeholder: 'Confirm password to disable 2FA' });
      totpBody.appendChild(el('div', { className: 'alert alert-success', text: '2FA Authenticator App is ACTIVE on this account.' }));
      totpBody.appendChild(el('div', { className: 'input-row' }, [
        disPw,
        el('button', {
          type: 'button',
          className: 'btn btn-danger',
          text: 'Disable 2FA',
          on: {
            click: async () => {
              try {
                await apiFetch('auth.php', { method: 'POST', body: { action: 'totp_disable', password: disPw.value } });
                state.admin.totpEnabled = false;
                updateSidebarAdminInfo();
                toast('2FA disabled.');
                await renderWorkspace();
              } catch (err) { toast(err.message, 'danger'); }
            },
          },
        }),
      ]));
    } else if (state.pendingTotp) {
      const codeInput = el('input', { className: 'input input-mono', type: 'text', inputmode: 'numeric', maxlength: '6', placeholder: 'Enter 6-digit code' });
      totpBody.appendChild(el('div', { className: 'totp-box' }, [
        el('strong', { text: 'Add this Secret Key in Google Authenticator or Authy:' }),
        el('div', { className: 'totp-secret', text: state.pendingTotp.secret }),
        el('div', { className: 'input-row' }, [
          codeInput,
          el('button', {
            type: 'button',
            className: 'btn btn-primary',
            text: 'Verify & Activate 2FA',
            on: {
              click: async () => {
                try {
                  await apiFetch('auth.php', { method: 'POST', body: { action: 'totp_confirm', code: codeInput.value.trim() } });
                  state.pendingTotp = null;
                  state.admin.totpEnabled = true;
                  updateSidebarAdminInfo();
                  toast('2FA Authenticator App activated!');
                  await renderWorkspace();
                } catch (err) { toast(err.message, 'danger'); }
              },
            },
          }),
        ]),
      ]));
    } else {
      totpBody.appendChild(el('div', { className: 'alert alert-warn', text: '2FA is currently off. Turn on 6-digit Authenticator App codes for maximum login protection.' }));
      totpBody.appendChild(el('div', {}, [
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: 'Set Up 2FA Authenticator App',
          on: {
            click: async () => {
              try {
                const res = await apiFetch('auth.php', { method: 'POST', body: { action: 'totp_init' } });
                state.pendingTotp = res;
                await renderWorkspace();
              } catch (err) { toast(err.message, 'danger'); }
            },
          },
        }),
      ]));
    }
    ws.appendChild(card('Two-Factor Authentication (RFC 6238 TOTP)', 'Protects your login with rotating 30-second codes even if someone guesses your password.', [totpBody]));

    // 3. Live Security Audit Log Table
    const tbody = el('tbody');
    state.logs.forEach((l) => {
      const isBad = /failed|blocked/i.test(l.event_type);
      tbody.appendChild(el('tr', {}, [
        el('td', {}, [el('span', { className: `badge ${isBad ? 'badge-danger' : 'badge-success'}`, text: l.event_type })]),
        el('td', { text: l.actor || '—' }),
        el('td', { className: 'input-mono', text: l.ip_address }),
        el('td', { text: l.details || '' }),
        el('td', { text: l.created_at }),
      ]));
    });

    ws.appendChild(card('Security Audit Log (Latest 40 Events)', 'Tracks logins, blocked attacks, encrypted uploads, content saves and rollbacks.', [
      el('div', { className: 'table-wrap' }, [
        el('table', { className: 'data-table' }, [
          el('thead', {}, [
            el('tr', {}, [
              el('th', { text: 'Event' }),
              el('th', { text: 'Actor' }),
              el('th', { text: 'IP Address' }),
              el('th', { text: 'Details' }),
              el('th', { text: 'Time' }),
            ]),
          ]),
          tbody,
        ]),
      ]),
    ]));
  }

  /* ========================================================================
     Initialize Admin Console
     ======================================================================== */

  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    bindAuthEvents();
    bindShellEvents();
    boot();
  });
})();
