/* ==========================================================================
   MACLIEVER Content Manager — Shell Orchestrator, Collapsible Sidebar,
   Auth/Setup Flows, Save Changes, Draft Recovery & Workspace Router
   ========================================================================== */
(function () {
  'use strict';

  const A = window.MACLIEVER_ADMIN;
  const {
    CONTENT_SECTIONS, SECTION_ROUTES, state, $, $$, clone, el, makeIcon,
    hasPerm, toast, initTheme, apiFetch, setDirty, clearLocalDraft,
    checkLocalDraftBanner, openPreviewModal, bindGlobalModals,
  } = A;

  const NAV_GROUPS = [
    {
      label: 'Overview',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', perm: 'dashboard', desc: 'Executive overview, KPIs & live status' },
        { id: 'analytics', label: 'Analytics', icon: 'chart', perm: 'analytics', desc: 'Real visitor traffic, top pages & devices' },
      ],
    },
    {
      label: 'Pages',
      items: [
        { id: 'home', label: 'Home', icon: 'home', perm: 'pages', desc: 'Hero, metrics, glance, founder video, ventures & CAC' },
        { id: 'about', label: 'About Us', icon: 'book', perm: 'pages', desc: '10s showcase, founder note & ventures' },
        { id: 'operating_model', label: 'Operating Model', icon: 'layers', perm: 'pages', desc: 'Group architecture, mandates & governance' },
        { id: 'organization', label: 'Organization', icon: 'users', perm: 'organization', desc: 'Leadership profiles, org chart & custom sections' },
        { id: 'ventures', label: 'Ventures', icon: 'grid', perm: 'ventures', desc: 'M1, MX, MacHenry Foundation & M-Studios' },
        { id: 'impact', label: 'Impact', icon: 'globe', perm: 'impact', desc: 'Foundation, programmes & verified statistics' },
        { id: 'dispatch', label: 'Dispatch', icon: 'file', perm: 'dispatch', desc: 'Editorial articles, drafts, schedule & newsletter' },
        { id: 'partnerships', label: 'Partnerships', icon: 'briefcase', perm: 'partnerships', desc: 'Pathways, careers & partnership enquiries' },
        { id: 'contact', label: 'Contact', icon: 'pin', perm: 'contact', desc: 'Phone, routing & Commerce Plaza map' },
      ],
    },
    {
      label: 'Site Controls',
      items: [
        { id: 'global', label: 'Global & Emails', icon: 'sliders', perm: 'settings', desc: 'Identity, emails, socials, GA4/GSC & templates' },
        { id: 'community', label: 'Community Popup', icon: 'bell', perm: 'community', desc: 'Popup preview, schedule, timing & channels' },
      ],
    },
    {
      label: 'Media & Inbox',
      items: [
        { id: 'vault', label: 'Media Vault', icon: 'image', perm: 'media', desc: 'Encrypted images, videos, PDFs & folders' },
        { id: 'inbox', label: 'Inbox & Emails', icon: 'mail', perm: 'inbox', desc: '3-pane enquiries CRM, community & newsletter' },
      ],
    },
    {
      label: 'System',
      items: [
        { id: 'revisions', label: 'Revisions', icon: 'clock', perm: 'revisions', desc: 'Version history, visual diff & 1-click rollback' },
        { id: 'activity', label: 'Activity Logs', icon: 'activity', perm: 'activity', desc: 'Audit trail of all admin operations' },
        { id: 'users', label: 'Team & Roles', icon: 'team', perm: 'users', desc: 'Authorized administrators & RBAC permissions' },
        { id: 'security', label: 'Security & 2FA', icon: 'shield', perm: null, desc: 'Password rotation & RFC 6238 TOTP 2FA' },
      ],
    },
  ];

  function findTabMeta(id) {
    for (const g of NAV_GROUPS) {
      const found = g.items.find((i) => i.id === id);
      if (found) return found;
    }
    return NAV_GROUPS[0].items[0];
  }

  /* ========================================================================
     Auth, Setup & Boot
     ======================================================================== */

  function showAuthScreen(mode, message = '') {
    $('#app-shell').hidden = true;
    $('#save-bar').hidden = true;
    $('#draft-banner').hidden = true;
    $('#auth-screen').hidden = false;
    $('#db-missing-box').hidden = mode !== 'db_missing';
    $('#setup-view').hidden = mode !== 'setup';
    $('#login-view').hidden = mode !== 'login';

    if (mode === 'db_missing' && message) {
      $('#db-missing-detail').textContent = message;
    }
    if (mode === 'login') {
      const errBox = $('#login-error');
      if (message) { errBox.textContent = message; errBox.hidden = false; }
      else errBox.hidden = true;
      $('#login-totp-wrap').hidden = true;
      $('#login-totp').value = '';
    }
  }

  function showLoginScreen(msg = '') {
    showAuthScreen('login', msg);
  }

  function updateSidebarAdminInfo() {
    if (!state.admin) return;
    const name = state.admin.displayName || state.admin.username || 'Admin';
    const roleMeta = (state.roles && state.roles[state.admin.role]) ? state.roles[state.admin.role].label : (state.admin.role || 'Super Admin');
    $('#sidebar-admin-name').textContent = name;
    $('#sidebar-admin-2fa').textContent = `${roleMeta}${state.admin.totpEnabled ? ' · 2FA' : ''}`;
    const av = $('#sidebar-admin-avatar');
    if (av) av.textContent = name.charAt(0).toUpperCase();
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
      state.roles = status.roles || {};
      await enterDashboard();
    } catch (e) {
      showAuthScreen('db_missing', e.message || 'Unable to reach PHP API or MySQL database.');
    }
  }

  async function enterDashboard() {
    $('#auth-screen').hidden = true;
    $('#app-shell').hidden = false;
    updateSidebarAdminInfo();

    const [contentRes, assetsRes, inboxRes] = await Promise.all([
      apiFetch('content.php?fresh=1'),
      hasPerm('media') ? apiFetch('media.php').catch(() => ({ assets: [] })) : Promise.resolve({ assets: [] }),
      hasPerm('inbox') ? apiFetch('submissions.php').catch(() => ({ submissions: [] })) : Promise.resolve({ submissions: [] }),
    ]);

    state.content = contentRes.content || {};
    state.sectionUpdatedAt = contentRes.sectionUpdatedAt || {};
    state.assets = assetsRes.assets || [];
    state.submissions = inboxRes.submissions || [];
    state.assignees = inboxRes.assignees || [];

    renderSidebar();
    const initialTab = hasPerm('dashboard') ? 'dashboard' : 'home';
    await openTab(initialTab, true);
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

  function bindAuthEvents() {
    $$('[data-toggle-pw]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.getAttribute('data-toggle-pw'));
        if (!input) return;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.textContent = show ? 'Hide' : 'Show';
      });
    });

    $('#btn-retry-boot')?.addEventListener('click', boot);
    $('#setup-password')?.addEventListener('input', (e) => updatePasswordChecklist(e.target.value, '#setup-pw-rules'));

    $('#setup-form')?.addEventListener('submit', async (e) => {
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

    $('#btn-enter-dashboard')?.addEventListener('click', async () => {
      toast('2FA active. Welcome to MACLIEVER Content Manager.');
      await enterDashboard();
    });

    $('#login-form')?.addEventListener('submit', async (e) => {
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
        state.roles = res.roles || {};
        $('#login-password').value = '';
        $('#login-totp').value = '';
        toast(`Welcome back, ${res.admin.displayName || res.admin.username}`);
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

    $('#btn-logout')?.addEventListener('click', async () => {
      if (state.dirty && !confirm('You have unsaved edits. Sign out anyway?')) return;
      try { await apiFetch('auth.php', { method: 'POST', body: { action: 'logout' } }); } catch (_) {}
      state.admin = null;
      state.dirty = false;
      showLoginScreen('');
      toast('Signed out securely.');
    });
  }

  /* ========================================================================
     Collapsible Sidebar Navigation, Search Filter & Tab Routing
     ======================================================================== */

  function closeMobileDrawer() {
    $('#sidebar')?.classList.remove('open');
    $('#sidebar-overlay')?.classList.remove('open');
  }

  function renderSidebar() {
    const nav = $('#sidebar-nav');
    if (!nav) return;
    nav.innerHTML = '';
    const unreadCount = state.submissions.filter((s) => !s.isRead && !s.isArchived).length;
    const totalInbox = state.submissions.filter((s) => !s.isArchived).length;
    const vaultCount = state.assets.length;
    const q = (state.sidebarFilter || '').trim().toLowerCase();

    NAV_GROUPS.forEach((group) => {
      const visibleItems = group.items.filter((item) => {
        if (!hasPerm(item.perm)) return false;
        if (q && !`${item.label} ${item.desc} ${group.label}`.toLowerCase().includes(q)) return false;
        return true;
      });
      if (!visibleItems.length) return;

      nav.appendChild(el('div', { className: 'nav-group-label', text: group.label }));
      visibleItems.forEach((item) => {
        const isActive = state.activeTab === item.id;
        let badge = null;
        if (item.id === 'inbox' && unreadCount > 0) {
          badge = el('span', { className: 'nav-pill', text: String(unreadCount) });
        } else if (item.id === 'inbox' && totalInbox > 0) {
          badge = el('span', { className: 'nav-pill nav-pill--muted', text: String(totalInbox) });
        } else if (item.id === 'vault' && vaultCount > 0) {
          badge = el('span', { className: 'nav-pill nav-pill--muted', text: String(vaultCount) });
        } else if (state.content[item.id] && state.content[item.id].comingSoon) {
          badge = el('span', { className: 'nav-pill nav-pill--soon', text: 'Soon' });
        } else if (item.id === 'ventures' && Array.isArray((state.content.ventures || {}).items)) {
          const soonCnt = state.content.ventures.items.filter((v) => v && v.comingSoon).length;
          if (soonCnt > 0) {
            badge = el('span', { className: 'nav-pill nav-pill--soon', text: `${soonCnt} soon` });
          }
        }

        nav.appendChild(el('button', {
          type: 'button',
          className: `nav-item${isActive ? ' active' : ''}`,
          'data-tooltip': item.label,
          on: {
            click: () => {
              closeMobileDrawer();
              openTab(item.id);
            },
          },
        }, [
          el('span', { className: 'nav-item-left' }, [
            makeIcon(item.icon, 16, 'nav-icon'),
            el('span', { className: 'nav-item-label', text: item.label }),
          ]),
          badge,
        ]));
      });
    });
  }

  async function openTab(tabId, force = false) {
    const meta = findTabMeta(tabId);
    if (!hasPerm(meta.perm)) {
      toast('Your role does not have access to this module.', 'danger');
      return;
    }
    if (!force && state.dirty && tabId !== state.activeTab) {
      if (!confirm('You have unsaved changes in this section. Leave without saving?')) {
        return;
      }
    }
    state.activeTab = tabId;
    $('#topbar-title').textContent = meta.label;
    $('#topbar-sub').textContent = meta.desc;

    if (CONTENT_SECTIONS.has(tabId)) {
      state.draft = clone(state.content[tabId] || {});
      setDirty(false);
      checkLocalDraftBanner(tabId);
    } else {
      state.draft = null;
      setDirty(false);
      $('#draft-banner').hidden = true;
    }

    renderSidebar();
    await renderWorkspace();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  async function renderWorkspace() {
    const ws = $('#workspace');
    ws.innerHTML = '';
    const tab = state.activeTab;

    if (tab === 'dashboard') {
      await A.renderDashboardPage(ws);
    } else if (tab === 'analytics') {
      await A.renderAnalyticsPage(ws);
    } else if (A.editors && typeof A.editors[tab] === 'function') {
      A.editors[tab](ws, state.draft);
    } else if (A.modules && typeof A.modules[tab] === 'function') {
      await A.modules[tab](ws);
    }
  }

  /* ========================================================================
     Save Changes (Atomic Optimistic Concurrency + In-Place Re-Bind + Draft Clear)
     ======================================================================== */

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
      const res = await apiFetch('content.php', { method: 'POST', body: payload });
      state.content[state.activeTab] = clone(res.data);
      state.draft = clone(res.data);
      if (res.savedAt) state.sectionUpdatedAt[state.activeTab] = res.savedAt;
      clearLocalDraft(state.activeTab);
      setDirty(false);

      // Re-render workspace in place preserving scroll so every uploader/input binds cleanly to fresh state.draft
      const scrollY = window.scrollY;
      renderSidebar();
      await renderWorkspace();
      window.scrollTo({ top: scrollY, behavior: 'instant' });

      toast(res.unchanged ? `${findTabMeta(state.activeTab).label} already up to date` : `${findTabMeta(state.activeTab).label} saved`);
    } catch (err) {
      if (err.status === 409 && !force) {
        if (confirm('This section was modified in another session or tab.\n\nClick OK to overwrite with your current edits, or Cancel to load the latest server version.')) {
          btn.disabled = false;
          btn.textContent = 'Save Changes';
          return saveCurrentSection(true);
        }
        try {
          const fresh = await apiFetch('content.php?fresh=1');
          state.content = fresh.content || {};
          state.sectionUpdatedAt = fresh.sectionUpdatedAt || {};
          state.draft = clone(state.content[state.activeTab] || {});
          clearLocalDraft(state.activeTab);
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
    // Collapsible Sidebar Persistence
    const sidebar = $('#sidebar');
    try {
      if (localStorage.getItem('macliever_sidebar_collapsed') === '1') {
        sidebar.classList.add('is-collapsed');
      }
    } catch (_) {}

    $('#btn-collapse-sidebar')?.addEventListener('click', () => {
      const collapsed = sidebar.classList.toggle('is-collapsed');
      try { localStorage.setItem('macliever_sidebar_collapsed', collapsed ? '1' : '0'); } catch (_) {}
    });

    $('#sidebar-filter')?.addEventListener('input', (e) => {
      state.sidebarFilter = e.target.value;
      renderSidebar();
    });

    $('#btn-open-menu')?.addEventListener('click', () => {
      sidebar.classList.add('open');
      $('#sidebar-overlay').classList.add('open');
    });
    $('#sidebar-close')?.addEventListener('click', closeMobileDrawer);
    $('#sidebar-overlay')?.addEventListener('click', closeMobileDrawer);

    $('#btn-save-section')?.addEventListener('click', () => saveCurrentSection(false));
    $('#btn-preview-page')?.addEventListener('click', () => {
      const meta = findTabMeta(state.activeTab);
      openPreviewModal(SECTION_ROUTES[state.activeTab] || '#/', `Preview · ${meta.label}`);
    });
    $('#btn-discard')?.addEventListener('click', () => {
      if (!confirm('Discard all unsaved changes in this section?')) return;
      state.draft = clone(state.content[state.activeTab] || {});
      clearLocalDraft(state.activeTab);
      setDirty(false);
      renderWorkspace();
      toast('Changes reverted.');
    });

    // Draft recovery controls
    $('#btn-restore-draft')?.addEventListener('click', () => {
      try {
        const raw = localStorage.getItem(`macliever_cms_draft_v2_${state.activeTab}`);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && parsed.data) {
          state.draft = clone(parsed.data);
          $('#draft-banner').hidden = true;
          setDirty(true);
          renderWorkspace();
          toast('Local draft restored. Click Save Changes to publish.');
        }
      } catch (_) {}
    });
    $('#btn-clear-draft')?.addEventListener('click', () => {
      clearLocalDraft(state.activeTab);
      toast('Local draft dismissed.');
    });

    // Ctrl+S / Cmd+S shortcut
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && CONTENT_SECTIONS.has(state.activeTab)) {
        e.preventDefault();
        saveCurrentSection(false);
      }
    });

    // Never silently lose unsaved edits on tab close / reload
    window.addEventListener('beforeunload', (e) => {
      if (state.dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }

  // Expose shell hooks onto shared namespace
  A.findTabMeta = findTabMeta;
  A.showLoginScreen = showLoginScreen;
  A.renderSidebar = renderSidebar;
  A.updateSidebarAdminInfo = updateSidebarAdminInfo;
  A.openTab = openTab;

  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    bindAuthEvents();
    bindShellEvents();
    bindGlobalModals();
    boot();
  });
})();
