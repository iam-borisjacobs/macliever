/* ==========================================================================
   MACLIEVER Admin Core — State, RBAC, API Client, XHR Progress, Rich Text,
   SEO Builder, Section Stack, Draft Autosave, Preview & Global Search
   ========================================================================== */
(function () {
  'use strict';

  const API_BASE = '../api';

  const CONTENT_SECTIONS = new Set([
    'global', 'community', 'home', 'about', 'operating_model',
    'organization', 'ventures', 'impact', 'dispatch', 'partnerships', 'contact',
  ]);

  const SECTION_ROUTES = {
    home: '#/',
    about: '#/about',
    operating_model: '#/operating-model',
    organization: '#/organization',
    ventures: '#/ventures',
    impact: '#/impact',
    dispatch: '#/stories',
    partnerships: '#/partnerships',
    contact: '#/contact',
    global: '#/',
    community: '#/',
  };

  const SECTION_PERM = {
    home: 'pages',
    about: 'pages',
    operating_model: 'pages',
    organization: 'organization',
    ventures: 'ventures',
    impact: 'impact',
    dispatch: 'dispatch',
    partnerships: 'partnerships',
    contact: 'contact',
    community: 'community',
    global: 'settings',
  };

  const NAV_ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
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
    activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    team: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  };

  const state = {
    csrfToken: '',
    admin: null,
    roles: {},
    activeTab: 'dashboard',
    content: {},
    sectionUpdatedAt: {},
    draft: null,
    dirty: false,
    uploadingCount: 0,
    assets: [],
    submissions: [],
    assignees: [],
    revisions: [],
    logs: [],
    users: [],
    analytics: null,
    analyticsRange: '30d',
    analyticsFrom: '',
    analyticsTo: '',
    pendingTotp: null,
    vaultPickerCb: null,
    vaultPickerKind: 'image',
    openSections: {},
    sidebarFilter: '',
    inboxState: { folder: 'all', search: '', status: 'all', selectedId: null, selectedIds: new Set() },
    vaultState: { view: 'grid', folder: 'All', type: 'all', search: '', sort: 'newest', selectedIds: new Set() },
    dispatchState: { search: '', status: 'all', category: 'all', sort: 'order', page: 1 },
    autosaveTimer: null,
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj ?? {}));
  }

  function makeIcon(name, size = 16, cls = 'nav-icon') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    if (cls) svg.setAttribute('class', cls);
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = NAV_ICONS[name] || NAV_ICONS.file;
    return svg;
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

  function hasPerm(perm) {
    if (!perm) return true;
    const perms = (state.admin && Array.isArray(state.admin.permissions)) ? state.admin.permissions : ['*'];
    return perms.includes('*') || perms.includes(perm);
  }

  function canEditSection(secKey) {
    return hasPerm(SECTION_PERM[secKey] || 'pages');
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
    if (!stack) return;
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
    }, 3200);
  }

  /* ========================================================================
     Theme & Collapsible Sidebar Persistence
     ======================================================================== */

  function applyTheme(theme) {
    const t = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('macliever_admin_theme', t); } catch (_) {}
    $$('[data-theme-icon]').forEach((n) => { n.textContent = t === 'dark' ? '☀️' : '🌙'; });
    $$('[data-theme-label]').forEach((n) => { n.textContent = t === 'dark' ? 'White' : 'Dark'; });
  }

  function initTheme() {
    let saved = 'dark';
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
     Hardened API Client + XHR Upload with Live Progress Bar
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
      if (typeof window.MACLIEVER_ADMIN.showLoginScreen === 'function') {
        window.MACLIEVER_ADMIN.showLoginScreen('Your session timed out for security. Please sign in again.');
      }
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

  function uploadMediaWithProgress(formData, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/media.php`, true);
      xhr.withCredentials = true;
      if (state.csrfToken) xhr.setRequestHeader('X-CSRF-Token', state.csrfToken);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && typeof onProgress === 'function') {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      };
      xhr.onload = () => {
        let data = {};
        try { data = JSON.parse(xhr.responseText || '{}'); } catch (_) {}
        if (data && data.csrfToken) state.csrfToken = data.csrfToken;
        if (xhr.status >= 200 && xhr.status < 300 && data.ok !== false) {
          resolve(data);
        } else {
          reject(new Error(data.error || `Upload failed (HTTP ${xhr.status})`));
        }
      };
      xhr.onerror = () => reject(new Error('Network error while uploading file.'));
      xhr.send(formData);
    });
  }

  /* ========================================================================
     Local Autosave Drafts & Dirty State
     ======================================================================== */

  function draftStorageKey(tabId) {
    return `macliever_cms_draft_v2_${tabId}`;
  }

  function scheduleAutosaveDraft() {
    if (!CONTENT_SECTIONS.has(state.activeTab) || !state.draft) return;
    if (state.autosaveTimer) clearTimeout(state.autosaveTimer);
    state.autosaveTimer = setTimeout(() => {
      try {
        localStorage.setItem(draftStorageKey(state.activeTab), JSON.stringify({
          savedAt: new Date().toLocaleTimeString(),
          data: state.draft,
        }));
        const hint = $('#autosave-hint');
        if (hint && state.dirty) {
          hint.textContent = `Draft autosaved at ${new Date().toLocaleTimeString()}`;
          hint.hidden = false;
        }
      } catch (_) {}
    }, 900);
  }

  function clearLocalDraft(tabId) {
    try { localStorage.removeItem(draftStorageKey(tabId)); } catch (_) {}
    const b = $('#draft-banner');
    if (b) b.hidden = true;
  }

  function checkLocalDraftBanner(tabId) {
    const b = $('#draft-banner');
    if (!b) return;
    if (!CONTENT_SECTIONS.has(tabId)) { b.hidden = true; return; }
    try {
      const raw = localStorage.getItem(draftStorageKey(tabId));
      if (!raw) { b.hidden = true; return; }
      const parsed = JSON.parse(raw);
      if (parsed && parsed.data && JSON.stringify(parsed.data) !== JSON.stringify(state.content[tabId] || {})) {
        $('#draft-banner-time').textContent = parsed.savedAt ? `(saved locally at ${parsed.savedAt})` : '';
        b.hidden = false;
        return;
      }
    } catch (_) {}
    b.hidden = true;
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

  function setDirty(flag) {
    state.dirty = Boolean(flag);
    const bar = $('#save-bar');
    if (!bar) return;
    if (!CONTENT_SECTIONS.has(state.activeTab)) {
      bar.hidden = true;
      bar.classList.remove('is-dirty');
      return;
    }
    const editable = canEditSection(state.activeTab);
    bar.hidden = false;
    bar.classList.toggle('is-dirty', state.dirty);
    $('#dirty-dot').hidden = !state.dirty;
    $('#btn-discard').hidden = !state.dirty || !editable;
    $('#btn-save-section').hidden = !editable;
    $('#save-bar-text').textContent = !editable
      ? 'Read-only access for your role'
      : (state.dirty ? 'Unsaved changes' : 'All changes saved');
    if (state.dirty) {
      scheduleAutosaveDraft();
    } else {
      const hint = $('#autosave-hint');
      if (hint) hint.hidden = true;
    }
  }

  /* ========================================================================
     Form Field Builders (Counters, Rich Text, Media w/ Progress, SEO)
     ======================================================================== */

  function makeCharCounter(val, maxChars) {
    if (!maxChars) return null;
    const len = String(val ?? '').length;
    const cls = len > maxChars ? 'char-counter over' : (len > maxChars * 0.85 ? 'char-counter warn' : 'char-counter');
    return el('span', { className: cls, text: `${len}/${maxChars}` });
  }

  function updateCharCounter(counterNode, val, maxChars) {
    if (!counterNode || !maxChars) return;
    const len = String(val ?? '').length;
    counterNode.textContent = `${len}/${maxChars}`;
    counterNode.className = len > maxChars ? 'char-counter over' : (len > maxChars * 0.85 ? 'char-counter warn' : 'char-counter');
  }

  function textField(label, value, onChange, opts = {}) {
    const counter = makeCharCounter(value, opts.maxChars);
    const input = el('input', {
      className: `input${opts.mono ? ' input-mono' : ''}`,
      type: opts.type || 'text',
      value: value ?? '',
      placeholder: opts.placeholder || '',
      on: {
        input: (e) => {
          const val = opts.type === 'number' ? Number(e.target.value || 0) : e.target.value;
          onChange(val);
          updateCharCounter(counter, e.target.value, opts.maxChars);
          setDirty(true);
          if (typeof opts.onAfterInput === 'function') opts.onAfterInput(val);
        },
      },
    });
    return el('div', { className: `field${opts.span2 ? ' span-2' : ''}` }, [
      el('label', { className: 'field-label' }, [el('span', { text: label }), counter]),
      input,
      opts.hint ? el('p', { className: 'field-hint', text: opts.hint }) : null,
    ]);
  }

  function textareaField(label, value, onChange, opts = {}) {
    const counter = makeCharCounter(value, opts.maxChars);
    const ta = el('textarea', {
      className: `textarea${opts.large ? ' textarea-lg' : ''}`,
      value: value ?? '',
      placeholder: opts.placeholder || '',
      on: {
        input: (e) => {
          onChange(e.target.value);
          updateCharCounter(counter, e.target.value, opts.maxChars);
          setDirty(true);
          if (typeof opts.onAfterInput === 'function') opts.onAfterInput(e.target.value);
        },
      },
    });
    return el('div', { className: `field${opts.span2 ? ' span-2' : ''}` }, [
      el('label', { className: 'field-label' }, [el('span', { text: label }), counter]),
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
          if (typeof opts.onAfterChange === 'function') opts.onAfterChange(e.target.value);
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

  function toggleField(title, subtitle, checked, onChange, opts = {}) {
    const checkbox = el('input', {
      type: 'checkbox',
      checked: Boolean(checked),
      on: {
        change: (e) => {
          onChange(e.target.checked);
          setDirty(true);
          if (typeof opts.onAfterChange === 'function') opts.onAfterChange(e.target.checked);
        },
      },
    });
    return el('label', { className: `toggle-row${opts.span2 ? ' span-2' : ''}` }, [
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

  // Safe client-side HTML allowlist sanitizer matching api/bootstrap.php sanitize_rich_html()
  function sanitizeRichHtmlClient(rawHtml) {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(rawHtml || '');
    const allowed = new Set(['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A']);
    function walk(node) {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === 1) {
          const tag = child.tagName;
          if (!allowed.has(tag)) {
            if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'SVG'].includes(tag)) {
              child.remove();
              return;
            }
            walk(child);
            const frag = document.createDocumentFragment();
            while (child.firstChild) frag.appendChild(child.firstChild);
            child.replaceWith(frag);
            return;
          }
          Array.from(child.attributes).forEach((attr) => {
            if (tag === 'A' && attr.name.toLowerCase() === 'href') {
              const v = attr.value.trim();
              if (!/^(https?:\/\/|mailto:|#\/)/i.test(v)) child.removeAttribute('href');
              else if (v.startsWith('http')) {
                child.setAttribute('target', '_blank');
                child.setAttribute('rel', 'noopener noreferrer');
              }
            } else {
              child.removeAttribute(attr.name);
            }
          });
          walk(child);
        }
      });
    }
    walk(tpl.content);
    return tpl.innerHTML.trim();
  }

  function richTextField(label, htmlValue, onChange, opts = {}) {
    const editor = el('div', {
      className: 'rte-editor',
      contenteditable: 'true',
      role: 'textbox',
      'aria-multiline': 'true',
      'aria-label': label,
    });
    editor.innerHTML = sanitizeRichHtmlClient(htmlValue || '');

    const sync = () => {
      const clean = sanitizeRichHtmlClient(editor.innerHTML);
      onChange(clean);
      setDirty(true);
    };
    editor.addEventListener('input', sync);
    editor.addEventListener('blur', () => {
      const clean = sanitizeRichHtmlClient(editor.innerHTML);
      if (editor.innerHTML !== clean) editor.innerHTML = clean;
      onChange(clean);
    });

    const cmdBtn = (txt, title, fn) => el('button', {
      type: 'button',
      className: 'rte-btn',
      title,
      text: txt,
      on: {
        mousedown: (e) => e.preventDefault(),
        click: () => {
          editor.focus();
          fn();
          sync();
        },
      },
    });

    const toolbar = el('div', { className: 'rte-toolbar' }, [
      cmdBtn('B', 'Bold', () => document.execCommand('bold')),
      cmdBtn('I', 'Italic', () => document.execCommand('italic')),
      cmdBtn('U', 'Underline', () => document.execCommand('underline')),
      el('span', { className: 'rte-sep' }),
      cmdBtn('H2', 'Heading 2', () => document.execCommand('formatBlock', false, 'h2')),
      cmdBtn('H3', 'Heading 3', () => document.execCommand('formatBlock', false, 'h3')),
      cmdBtn('P', 'Paragraph', () => document.execCommand('formatBlock', false, 'p')),
      el('span', { className: 'rte-sep' }),
      cmdBtn('• List', 'Bullet list', () => document.execCommand('insertUnorderedList')),
      cmdBtn('1. List', 'Numbered list', () => document.execCommand('insertOrderedList')),
      cmdBtn('“Quote”', 'Blockquote', () => document.execCommand('formatBlock', false, 'blockquote')),
      el('span', { className: 'rte-sep' }),
      cmdBtn('Link', 'Insert Link', () => {
        const url = prompt('Enter destination URL (https://..., mailto:..., or #/...):', 'https://');
        if (url && /^(https?:\/\/|mailto:|#\/)/i.test(url.trim())) {
          document.execCommand('createLink', false, url.trim());
        }
      }),
      cmdBtn('Clear', 'Remove formatting', () => document.execCommand('removeFormat')),
    ]);

    return el('div', { className: `field${opts.span2 ? ' span-2' : ''}` }, [
      el('label', { className: 'field-label', text: label }),
      el('div', { className: 'rte-wrap' }, [toolbar, editor]),
      opts.hint ? el('p', { className: 'field-hint', text: opts.hint }) : null,
    ]);
  }

  function mediaField(label, currentValue, slotKey, kind, onChange, opts = {}) {
    const isPdf = kind === 'pdf';
    const thumb = el('div', { className: 'media-thumb' });
    const specsLine = el('div', { className: 'media-specs' });
    const progTrack = el('div', { className: 'upload-progress-track', hidden: true });
    const progFill = el('div', { className: 'upload-progress-fill' });
    progTrack.appendChild(progFill);

    const urlInput = el('input', {
      className: 'input input-mono',
      type: 'text',
      value: currentValue || '',
      placeholder: isPdf ? '/src/assets/docs/...' : '/src/assets/images/... or /api/file.php?id=...',
      on: {
        input: (e) => {
          const val = e.target.value.trim();
          onChange(val);
          setDirty(true);
          renderPreview(val);
        },
      },
    });

    function renderSpecs(val) {
      specsLine.innerHTML = '';
      if (!val) return;
      const m = val.match(/\/api\/file\.php\?id=([0-9a-f]{32})/);
      if (m) {
        const asset = state.assets.find((a) => a.id === m[1]);
        if (asset) {
          specsLine.appendChild(el('span', { text: formatBytes(asset.file_size) }));
          if (asset.width && asset.height) {
            specsLine.appendChild(el('span', { text: `${asset.width}×${asset.height}px` }));
          }
          specsLine.appendChild(el('span', { text: asset.folder || 'General' }));
        }
      }
    }

    function renderPreview(val) {
      thumb.innerHTML = '';
      renderSpecs(val);
      if (!val) {
        thumb.textContent = isPdf ? 'No PDF' : 'No Image';
        return;
      }
      if (isPdf) {
        thumb.appendChild(el('div', {}, [
          el('div', { style: { fontSize: '16px', color: 'var(--gold)' }, text: 'PDF' }),
          el('div', { style: { fontSize: '10px', opacity: '0.8' }, text: 'Encrypted' }),
        ]));
      } else {
        const img = el('img', { src: resolveAssetUrl(val), alt: label });
        img.addEventListener('load', () => {
          if (!specsLine.textContent && img.naturalWidth) {
            specsLine.appendChild(el('span', { text: `${img.naturalWidth}×${img.naturalHeight}px` }));
          }
        });
        img.addEventListener('error', () => { thumb.textContent = 'Preview unavailable'; });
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
      text: currentValue ? (isPdf ? 'Replace PDF' : 'Replace / Upload') : (isPdf ? 'Upload Encrypted PDF' : 'Upload Encrypted Image'),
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
      uploadBtn.textContent = 'Uploading 0%...';
      progTrack.hidden = false;
      progFill.style.width = '5%';

      try {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('kind', isPdf ? 'pdf' : 'image');
        fd.append('slot', slotKey);
        fd.append('folder', opts.folder || (state.activeTab || 'General'));
        const res = await uploadMediaWithProgress(fd, (pct) => {
          progFill.style.width = `${pct}%`;
          uploadBtn.textContent = pct < 100 ? `Uploading ${pct}%...` : 'Encrypting...';
        });
        const newUrl = res.asset.url;
        urlInput.value = newUrl;
        onChange(newUrl);
        setDirty(true);
        // Update local assets cache immediately so dimensions/size show right away
        state.assets.unshift({
          id: res.asset.id,
          slot_key: res.asset.slotKey,
          folder: res.asset.folder || 'General',
          original_name: res.asset.originalName,
          mime_type: res.asset.mimeType,
          file_size: res.asset.fileSize,
          width: res.asset.width,
          height: res.asset.height,
          url: newUrl,
          created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
        });
        renderPreview(newUrl);
        if (typeof window.MACLIEVER_ADMIN.renderSidebar === 'function') {
          window.MACLIEVER_ADMIN.renderSidebar();
        }
        toast(`${isPdf ? 'PDF' : 'Image'} encrypted & attached! Click Save Changes to publish.`);
      } catch (err) {
        toast(err.message, 'danger');
      } finally {
        state.uploadingCount = Math.max(0, state.uploadingCount - 1);
        updateSaveBtnUploadState();
        uploadBtn.disabled = false;
        uploadBtn.textContent = isPdf ? 'Replace PDF' : 'Replace / Upload';
        setTimeout(() => { progTrack.hidden = true; progFill.style.width = '0%'; }, 400);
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
          text: 'Remove',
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
            progTrack,
            urlInput,
            specsLine,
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
    let dragFromIdx = null;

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
            type: 'button', className: 'btn btn-secondary btn-xs', text: '↑', title: 'Move up',
            on: { click: () => { [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]]; setDirty(true); redraw(); } },
          }));
        }
        if (idx < items.length - 1) {
          controls.push(el('button', {
            type: 'button', className: 'btn btn-secondary btn-xs', text: '↓', title: 'Move down',
            on: { click: () => { [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]]; setDirty(true); redraw(); } },
          }));
        }
        if (opts.allowDuplicate) {
          controls.push(el('button', {
            type: 'button', className: 'btn btn-secondary btn-xs', text: 'Duplicate',
            on: {
              click: () => {
                const copy = clone(item);
                if (copy.slug) copy.slug = copy.slug + '-copy';
                items.splice(idx + 1, 0, copy);
                setDirty(true);
                redraw();
              },
            },
          }));
        }
        if (!opts.fixedCount) {
          controls.push(el('button', {
            type: 'button', className: 'btn btn-danger btn-xs', text: 'Remove',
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

        const row = el('div', {
          className: 'repeater-item',
          draggable: opts.draggable ? 'true' : null,
        }, [
          el('div', { className: 'repeater-head' }, [
            el('div', { className: 'repeater-title-wrap' }, [
              opts.draggable ? el('span', { className: 'drag-handle', title: 'Drag to reorder', text: '⋮⋮' }) : null,
              el('span', { className: 'repeater-title', text: headingText }),
            ]),
            el('div', { className: 'repeater-controls' }, controls),
          ]),
          renderItemFields(item, idx, redraw),
        ]);

        if (opts.draggable) {
          row.addEventListener('dragstart', (e) => {
            dragFromIdx = idx;
            row.classList.add('is-dragging');
            try { e.dataTransfer.effectAllowed = 'move'; } catch (_) {}
          });
          row.addEventListener('dragend', () => {
            row.classList.remove('is-dragging');
            $$('.repeater-item.is-drag-over', listWrap).forEach((n) => n.classList.remove('is-drag-over'));
            dragFromIdx = null;
          });
          row.addEventListener('dragover', (e) => {
            e.preventDefault();
            if (dragFromIdx !== null && dragFromIdx !== idx) row.classList.add('is-drag-over');
          });
          row.addEventListener('dragleave', () => row.classList.remove('is-drag-over'));
          row.addEventListener('drop', (e) => {
            e.preventDefault();
            row.classList.remove('is-drag-over');
            if (dragFromIdx === null || dragFromIdx === idx) return;
            const [moved] = items.splice(dragFromIdx, 1);
            items.splice(idx, 0, moved);
            dragFromIdx = null;
            setDirty(true);
            redraw();
          });
        }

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
     Reusable SEO Metadata + Live Google Search Snippet Card
     ======================================================================== */

  function seoSectionDef(d, defaults = {}) {
    d.seo = (d.seo && typeof d.seo === 'object') ? d.seo : {};
    const defTitle = defaults.title || 'MACLIEVER | Believe. Build. Impact.';
    const defDesc = defaults.description || 'MACLIEVER is a multisector parent company and venture building platform.';
    const defSlug = defaults.slug || '';

    return {
      id: 'seo',
      title: 'SEO & Social Metadata',
      shortTitle: 'SEO',
      desc: 'Search engine title, meta description, canonical URL, and Open Graph sharing card',
      hideable: false,
      pinnedBottom: true,
      render: () => {
        const previewUrl = el('div', { className: 'seo-preview-url' });
        const previewTitle = el('div', { className: 'seo-preview-title' });
        const previewDesc = el('div', { className: 'seo-preview-desc' });

        function syncPreview() {
          const slug = String(d.seo.slug || defSlug).replace(/^\/+/, '');
          previewUrl.textContent = d.seo.canonical || `https://macliever.com/${slug ? '#/' + slug : ''}`;
          previewTitle.textContent = d.seo.metaTitle || defTitle;
          previewDesc.textContent = d.seo.metaDescription || defDesc;
        }
        syncPreview();

        return [
          el('div', { className: 'seo-preview' }, [
            el('span', { className: 'field-hint', text: 'LIVE SEARCH SNIPPET PREVIEW' }),
            previewUrl,
            previewTitle,
            previewDesc,
          ]),
          el('div', { className: 'grid-2' }, [
            textField('Meta Title', d.seo.metaTitle ?? '', (v) => { d.seo.metaTitle = v; }, {
              maxChars: 60,
              placeholder: defTitle,
              onAfterInput: syncPreview,
            }),
            textField('URL Slug', d.seo.slug ?? defSlug, (v) => { d.seo.slug = v; }, {
              mono: true,
              placeholder: defSlug || 'home',
              onAfterInput: syncPreview,
            }),
            textareaField('Meta Description', d.seo.metaDescription ?? '', (v) => { d.seo.metaDescription = v; }, {
              span2: true,
              maxChars: 160,
              placeholder: defDesc,
              onAfterInput: syncPreview,
            }),
            textField('Canonical URL', d.seo.canonical ?? '', (v) => { d.seo.canonical = v; }, {
              mono: true,
              placeholder: `https://macliever.com/${defSlug ? '#/' + defSlug : ''}`,
              onAfterInput: syncPreview,
            }),
            textField('Open Graph Title', d.seo.ogTitle ?? '', (v) => { d.seo.ogTitle = v; }, {
              placeholder: 'Defaults to Meta Title',
            }),
            textareaField('Open Graph Description', d.seo.ogDescription ?? '', (v) => { d.seo.ogDescription = v; }, {
              span2: true,
              placeholder: 'Defaults to Meta Description when shared on WhatsApp/LinkedIn/X',
            }),
            mediaField('Open Graph Share Image (1200×630)', d.seo.ogImage ?? '', `seo_og_${state.activeTab}`, 'image', (v) => { d.seo.ogImage = v; }, {
              span2: true,
              allowEmpty: true,
              folder: 'SEO',
              hint: 'Leave blank to use default MACLIEVER social card (/src/assets/images/macliever-social-card.jpg).',
            }),
          ]),
        ];
      },
    };
  }

  /* ========================================================================
     Upgraded Section Stack (Tabs · Enable/Disable · Reorder · Duplicate · Preview)
     ======================================================================== */

  function getOpenSectionSet(tabId, defaultOpenId) {
    if (!state.openSections[tabId]) {
      state.openSections[tabId] = new Set(defaultOpenId ? [defaultOpenId] : []);
    }
    return state.openSections[tabId];
  }

  function normalizeSectionOrder(d, defs, pinnedFirst = null) {
    const pinnedBottomIds = defs.filter((s) => s.pinnedBottom).map((s) => s.id);
    const reorderableIds = defs.filter((s) => !s.pinnedBottom).map((s) => s.id);
    const valid = new Set(reorderableIds);
    const saved = Array.isArray(d.sectionOrder) ? d.sectionOrder.filter((id) => valid.has(id)) : [];
    const seen = new Set(saved);
    const merged = [...saved];
    reorderableIds.forEach((id) => { if (!seen.has(id)) merged.push(id); });
    if (pinnedFirst && valid.has(pinnedFirst)) {
      const idx = merged.indexOf(pinnedFirst);
      if (idx > 0) { merged.splice(idx, 1); merged.unshift(pinnedFirst); }
    }
    d.sectionOrder = merged;
    return [...merged, ...pinnedBottomIds];
  }

  const COMING_SOON_PAGES = [
    { key: 'about', label: 'About Us', route: '#/about' },
    { key: 'operating_model', label: 'Operating Model', route: '#/operating-model' },
    { key: 'organization', label: 'Organization', route: '#/organization' },
    { key: 'ventures', label: 'Ventures Hub', route: '#/ventures' },
    { key: 'impact', label: 'Impact & Community', route: '#/impact' },
    { key: 'dispatch', label: 'Ideas & Dispatch', route: '#/stories' },
    { key: 'partnerships', label: 'Partnerships & Careers', route: '#/partnerships' },
    { key: 'contact', label: 'Contact Page', route: '#/contact' },
  ];

  async function quickToggleComingSoon(targetType, key, enabled) {
    const sectionKey = targetType === 'venture' ? 'ventures' : key;
    if (!canEditSection(sectionKey)) {
      throw new Error('Your role does not have permission to update this section.');
    }
    const base = clone(state.content[sectionKey] || {});
    let label = sectionKey;

    if (targetType === 'venture') {
      base.items = Array.isArray(base.items) ? base.items : [];
      const item = base.items.find((x) => String(x.slug || '') === String(key));
      if (!item) throw new Error('Venture not found.');
      item.comingSoon = Boolean(enabled);
      if (enabled && !item.comingSoonTitle) {
        item.comingSoonTitle = `${item.name || 'Venture'} is Coming Soon.`;
      }
      label = item.name || key;
    } else {
      const meta = COMING_SOON_PAGES.find((p) => p.key === key);
      base.comingSoon = Boolean(enabled);
      label = meta ? meta.label : key;
    }

    const res = await apiFetch('content.php', {
      method: 'POST',
      body: {
        section: sectionKey,
        data: base,
        expectedUpdatedAt: state.sectionUpdatedAt[sectionKey] || '',
        force: true,
      },
    });
    state.content[sectionKey] = clone(res.data);
    if (res.savedAt) state.sectionUpdatedAt[sectionKey] = res.savedAt;
    if (state.activeTab === sectionKey) {
      state.draft = clone(res.data);
    }
    if (typeof window.MACLIEVER_ADMIN.renderSidebar === 'function') {
      window.MACLIEVER_ADMIN.renderSidebar();
    }
    toast(`${label}: Coming Soon turned ${enabled ? 'ON' : 'OFF'}`);
    return res.data;
  }

  function renderPageComingSoonControl(d, tabId) {
    const meta = COMING_SOON_PAGES.find((p) => p.key === tabId);
    if (!meta) return null;

    const wrap = el('div', { className: `coming-soon-bar${d.comingSoon ? ' is-on' : ''}` });
    const statusBadge = el('span', {
      className: `badge ${d.comingSoon ? 'badge-gold' : 'badge-success'}`,
      text: d.comingSoon ? 'COMING SOON ACTIVE' : 'LIVE PAGE',
    });
    const fieldsWrap = el('div', {
      className: 'grid-2',
      style: { display: d.comingSoon ? '' : 'none' },
    }, [
      textField('Coming Soon Headline (Optional)', d.comingSoonTitle ?? '', (v) => { d.comingSoonTitle = v; }, {
        placeholder: `${meta.label} is Coming Soon.`,
        span2: true,
      }),
      textareaField('Coming Soon Message (Optional)', d.comingSoonMessage ?? '', (v) => { d.comingSoonMessage = v; }, {
        placeholder: `We are preparing an updated experience for ${meta.label}. Check back soon or connect with MACLIEVER for direct updates.`,
        span2: true,
      }),
    ]);

    const inp = el('input', {
      type: 'checkbox',
      checked: Boolean(d.comingSoon),
      on: {
        change: (e) => {
          d.comingSoon = e.target.checked;
          wrap.classList.toggle('is-on', d.comingSoon);
          statusBadge.className = `badge ${d.comingSoon ? 'badge-gold' : 'badge-success'}`;
          statusBadge.textContent = d.comingSoon ? 'COMING SOON ACTIVE' : 'LIVE PAGE';
          fieldsWrap.style.display = d.comingSoon ? '' : 'none';
          setDirty(true);
        },
      },
    });

    wrap.appendChild(el('div', { className: 'coming-soon-bar-top' }, [
      el('div', { className: 'coming-soon-bar-info' }, [
        el('div', { className: 'coming-soon-bar-title' }, [
          el('span', { text: `${meta.label} · Coming Soon Mode` }),
          statusBadge,
        ]),
        el('span', {
          className: 'coming-soon-bar-sub',
          text: 'Turn ON to temporarily display a Coming Soon notice on this page (your content below stays safely saved). Turn OFF anytime to bring the page back live.',
        }),
      ]),
      el('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', flexShrink: '0' } }, [
        el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-xs',
          text: 'Preview Page ↗',
          on: { click: () => openPreviewModal(meta.route, `Preview · ${meta.label}`) },
        }),
        el('label', { className: 'switch', title: `Toggle Coming Soon for ${meta.label}` }, [
          inp,
          el('span', { className: 'switch-slider' }),
        ]),
      ]),
    ]));
    wrap.appendChild(fieldsWrap);
    return wrap;
  }

  function renderSectionStack(ws, d, getDefs, opts = {}) {
    const tabId = state.activeTab;
    const reorderable = opts.reorderable !== false;
    const pinnedFirst = reorderable ? (opts.pinnedFirst || null) : null;
    if (reorderable && !Array.isArray(d.hiddenSections)) {
      d.hiddenSections = [];
    }
    const pageSoonControl = opts.comingSoonControl !== false ? renderPageComingSoonControl(d, tabId) : null;
    if (pageSoonControl) {
      ws.appendChild(pageSoonControl);
    }
    const host = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px' } });
    ws.appendChild(host);

    function redraw(scrollToId = null) {
      host.innerHTML = '';
      const defs = getDefs();
      const defMap = new Map(defs.map((s) => [s.id, s]));
      const fullOrder = reorderable
        ? normalizeSectionOrder(d, defs, pinnedFirst)
        : defs.map((s) => s.id);
      const openSet = getOpenSectionSet(tabId, fullOrder[0]);
      const orderedDefs = fullOrder.map((id) => defMap.get(id)).filter(Boolean);
      const movableDefs = orderedDefs.filter((s) => !s.pinnedBottom);
      const hiddenSet = new Set(Array.isArray(d.hiddenSections) ? d.hiddenSections : []);

      const subEl = $('#topbar-sub');
      if (subEl) {
        const movableCount = reorderable
          ? (pinnedFirst ? Math.max(0, movableDefs.length - 1) : movableDefs.length)
          : 0;
        subEl.textContent = movableCount > 1
          ? `${orderedDefs.length} sections · Reorder with ↑ ↓ · Toggle visibility per section`
          : `${orderedDefs.length} ${reorderable ? 'sections' : 'settings groups'}`;
      }

      // 1. Section Navigation Tabs Bar
      const chipsWrap = el('div', { className: 'section-flow-chips' });
      orderedDefs.forEach((sec, idx) => {
        if (idx > 0 && !sec.pinnedBottom) chipsWrap.appendChild(el('span', { className: 'flow-arrow', text: '→' }));
        const isOpen = openSet.has(sec.id);
        const isHidden = hiddenSet.has(sec.id);
        chipsWrap.appendChild(el('button', {
          type: 'button',
          className: `flow-chip${isOpen ? ' is-active' : ''}${isHidden ? ' is-hidden' : ''}`,
          on: {
            click: () => {
              openSet.add(sec.id);
              redraw(sec.id);
            },
          },
        }, [
          el('span', { className: 'flow-chip-num', text: sec.pinnedBottom ? 'SEO' : String(idx + 1).padStart(2, '0') }),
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

      // 2. Numbered Collapsible Section Cards
      const stack = el('div', { className: 'sec-stack' });
      const minMovableIdx = pinnedFirst ? 1 : 0;

      orderedDefs.forEach((sec, idx) => {
        const isOpen = openSet.has(sec.id);
        const isBottom = Boolean(sec.pinnedBottom);
        const isPinned = !reorderable || isBottom || (pinnedFirst && sec.id === pinnedFirst);
        const isHidden = hiddenSet.has(sec.id);
        const canUp = reorderable && !isPinned && idx > minMovableIdx;
        const canDown = reorderable && !isPinned && idx < movableDefs.length - 1;
        const numLabel = isBottom ? 'SEO' : String(idx + 1).padStart(2, '0');
        const prevSec = idx > 0 ? orderedDefs[idx - 1] : null;
        const afterLabel = sec.desc
          ? sec.desc
          : (!reorderable || isBottom)
            ? `Settings group ${numLabel}`
            : idx === 0
              ? 'Top of page'
              : `After ${String(idx).padStart(2, '0')} · ${prevSec.shortTitle || prevSec.title}`;

        const chev = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        chev.setAttribute('width', '15');
        chev.setAttribute('height', '15');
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

        // Enable/Disable live visibility toggle (except pinned hero & SEO)
        if (reorderable && !isPinned && sec.hideable !== false) {
          const chk = el('input', {
            type: 'checkbox',
            checked: !isHidden,
            on: {
              click: (e) => e.stopPropagation(),
              change: (e) => {
                const show = e.target.checked;
                const set = new Set(Array.isArray(d.hiddenSections) ? d.hiddenSections : []);
                if (show) set.delete(sec.id);
                else set.add(sec.id);
                d.hiddenSections = Array.from(set);
                setDirty(true);
                redraw();
              },
            },
          });
          controls.push(el('label', {
            className: `mini-switch${isHidden ? ' is-off' : ''}`,
            title: isHidden ? 'Hidden on public site — toggle to show' : 'Visible on public site — toggle to hide',
            on: { click: (e) => e.stopPropagation() },
          }, [chk, el('span', { text: isHidden ? 'Hidden' : 'Visible' })]));
        }

        if (reorderable && !isPinned && movableDefs.length - minMovableIdx > 1) {
          controls.push(el('button', {
            type: 'button',
            className: 'sec-move-btn',
            title: 'Move section up',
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

        if (typeof sec.onDuplicate === 'function') {
          controls.push(el('button', {
            type: 'button',
            className: 'btn btn-secondary btn-xs',
            text: 'Duplicate',
            on: {
              click: (e) => {
                e.stopPropagation();
                sec.onDuplicate();
                setDirty(true);
                redraw();
              },
            },
          }));
        }

        if (typeof sec.onRemove === 'function') {
          controls.push(el('button', {
            type: 'button',
            className: 'btn btn-danger btn-xs',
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
          className: `sec-card${isOpen ? ' is-open' : ''}${isHidden ? ' is-section-hidden' : ''}`,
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
                  isHidden ? el('span', { className: 'badge badge-warn', text: 'Hidden on Site' }) : null,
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

  /* ========================================================================
     Enhanced Vault Picker Modal (Search + Folder Filter + Instant Upload)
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

    let query = '';
    let folder = 'All';

    function draw() {
      body.innerHTML = '';
      const base = state.assets.filter((a) =>
        kind === 'pdf' ? a.mime_type === 'application/pdf' : a.mime_type.startsWith('image/')
      );
      const folders = ['All', ...Array.from(new Set(base.map((a) => a.folder || 'General')))];
      const filtered = base.filter((a) => {
        if (folder !== 'All' && (a.folder || 'General') !== folder) return false;
        if (query && !String(a.original_name || '').toLowerCase().includes(query.toLowerCase())) return false;
        return true;
      });

      const searchInp = el('input', {
        className: 'input',
        type: 'search',
        value: query,
        placeholder: 'Search vault assets by name...',
        on: { input: (e) => { query = e.target.value; drawGrid(); } },
      });
      const folderSel = el('select', {
        className: 'select',
        style: { maxWidth: '180px' },
        on: { change: (e) => { folder = e.target.value; drawGrid(); } },
      }, folders.map((f) => {
        const opt = el('option', { value: f, text: f });
        if (f === folder) opt.selected = true;
        return opt;
      }));

      const gridHost = el('div');
      function drawGrid() {
        gridHost.innerHTML = '';
        const list = base.filter((a) => {
          if (folder !== 'All' && (a.folder || 'General') !== folder) return false;
          if (query && !String(a.original_name || '').toLowerCase().includes(query.toLowerCase())) return false;
          return true;
        });
        if (!list.length) {
          gridHost.appendChild(el('div', { className: 'empty-state' }, [
            el('strong', { text: 'No matching assets found' }),
            el('p', { text: 'Try another search term or upload a new file directly on the field.' }),
          ]));
          return;
        }
        const grid = el('div', { className: 'vault-grid' });
        list.forEach((a) => {
          grid.appendChild(el('div', { className: 'vault-card' }, [
            el('div', { className: 'vault-thumb', on: { click: () => { if (state.vaultPickerCb) state.vaultPickerCb(a.url); closeVaultModal(); } } }, [
              a.mime_type === 'application/pdf'
                ? el('span', { className: 'badge badge-gold', text: 'PDF DOCUMENT' })
                : el('img', { src: resolveAssetUrl(a.url), alt: a.original_name }),
            ]),
            el('div', { className: 'vault-body' }, [
              el('div', { className: 'vault-name', text: a.original_name }),
              el('div', { className: 'vault-info', text: `${formatBytes(a.file_size)}${a.width ? ` · ${a.width}×${a.height}` : ''} · ${a.folder || 'General'}` }),
              el('button', {
                type: 'button',
                className: 'btn btn-primary btn-sm btn-block',
                text: 'Use Asset',
                on: { click: () => { if (state.vaultPickerCb) state.vaultPickerCb(a.url); closeVaultModal(); } },
              }),
            ]),
          ]));
        });
        gridHost.appendChild(grid);
      }

      body.appendChild(el('div', { className: 'input-row' }, [searchInp, folderSel]));
      body.appendChild(gridHost);
      drawGrid();
    }
    draw();
  }

  function closeVaultModal() {
    $('#vault-modal').hidden = true;
    state.vaultPickerCb = null;
  }

  /* ========================================================================
     Live Website Preview Modal & Detail Modal
     ======================================================================== */

  function openPreviewModal(routeHash, label = 'Live Website Preview') {
    const cleanRoute = routeHash || SECTION_ROUTES[state.activeTab] || '#/';
    const fullUrl = `../${cleanRoute}`;
    $('#preview-modal-title').textContent = label;
    $('#preview-modal-sub').textContent = state.dirty
      ? 'Showing published site (save changes to publish your latest edits)'
      : `Live route: ${cleanRoute}`;
    const ext = $('#preview-external-link');
    if (ext) ext.href = fullUrl;

    const body = $('#preview-modal-body');
    body.innerHTML = '';
    const iframe = el('iframe', {
      className: 'preview-iframe',
      src: fullUrl,
      title: label,
    });
    body.appendChild(iframe);

    $$('#preview-viewport-switch .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.vp === 'desktop');
      b.onclick = () => {
        $$('#preview-viewport-switch .seg-btn').forEach((x) => x.classList.toggle('active', x === b));
        iframe.className = `preview-iframe${b.dataset.vp !== 'desktop' ? ' vp-' + b.dataset.vp : ''}`;
      };
    });

    $('#preview-modal').hidden = false;
  }

  function closePreviewModal() {
    $('#preview-modal').hidden = true;
    $('#preview-modal-body').innerHTML = '';
  }

  function openDetailModal(title, sub, nodes) {
    $('#detail-modal-title').textContent = title;
    $('#detail-modal-sub').textContent = sub || '';
    const body = $('#detail-modal-body');
    body.innerHTML = '';
    (Array.isArray(nodes) ? nodes : [nodes]).filter(Boolean).forEach((n) => body.appendChild(n));
    $('#detail-modal').hidden = false;
  }

  function closeDetailModal() {
    $('#detail-modal').hidden = true;
    $('#detail-modal-body').innerHTML = '';
  }

  /* ========================================================================
     Global Admin Search Command Palette (Ctrl+K / Cmd+K)
     ======================================================================== */

  let searchDebounce = null;
  let searchFlatItems = [];
  let searchActiveIdx = 0;

  function openSearchModal() {
    if (!state.admin) return;
    $('#search-modal').hidden = false;
    const inp = $('#global-search-input');
    inp.value = '';
    inp.focus();
    renderSearchHint();
  }

  function closeSearchModal() {
    $('#search-modal').hidden = true;
  }

  function renderSearchHint() {
    const body = $('#global-search-results');
    body.innerHTML = '';
    body.appendChild(el('div', { className: 'empty-state' }, [
      el('strong', { text: 'Search across MACLIEVER CMS' }),
      el('p', { text: 'Type a page name, venture (M1, MX), leadership member, dispatch article, media filename, or enquiry.' }),
    ]));
  }

  async function runGlobalSearch(q) {
    const body = $('#global-search-results');
    if (!q.trim()) { renderSearchHint(); return; }
    body.innerHTML = '<p class="field-hint" style="padding:12px;">Searching...</p>';
    try {
      const res = await apiFetch(`search.php?q=${encodeURIComponent(q.trim())}`);
      const r = res.results || {};
      const groups = [
        ['Pages & Sections', r.pages || []],
        ['Ventures', r.ventures || []],
        ['Dispatch Articles', r.articles || []],
        ['Leadership Profiles', r.leadership || []],
        ['Media Vault', r.media || []],
        ['Messages & Enquiries', r.messages || []],
      ].filter(([, arr]) => arr.length > 0);

      body.innerHTML = '';
      searchFlatItems = [];
      searchActiveIdx = 0;

      if (!groups.length) {
        body.appendChild(el('div', { className: 'empty-state' }, [
          el('strong', { text: `No matches for "${q}"` }),
          el('p', { text: 'Only sections and records your role has permission to access are searched.' }),
        ]));
        return;
      }

      groups.forEach(([groupName, items]) => {
        body.appendChild(el('div', { className: 'search-group-title', text: `${groupName} (${items.length})` }));
        items.forEach((item) => {
          const idx = searchFlatItems.length;
          const btn = el('button', {
            type: 'button',
            className: `search-result-btn${idx === 0 ? ' active' : ''}`,
            on: {
              click: () => jumpToSearchResult(item),
              mouseenter: () => {
                searchActiveIdx = idx;
                highlightSearchActive();
              },
            },
          }, [
            el('div', {}, [
              el('strong', { text: item.title }),
              el('small', { text: item.subtitle || '' }),
            ]),
            el('span', { className: 'badge', text: item.tab }),
          ]);
          searchFlatItems.push({ item, btn });
          body.appendChild(btn);
        });
      });
    } catch (err) {
      body.innerHTML = '';
      body.appendChild(el('div', { className: 'alert alert-danger', text: err.message }));
    }
  }

  function highlightSearchActive() {
    searchFlatItems.forEach((entry, i) => entry.btn.classList.toggle('active', i === searchActiveIdx));
  }

  function jumpToSearchResult(item) {
    closeSearchModal();
    if (item.tab === 'inbox' && item.id) {
      state.inboxState.selectedId = item.id;
    }
    if (item.sectionId && item.tab) {
      getOpenSectionSet(item.tab).add(item.sectionId);
    }
    if (typeof window.MACLIEVER_ADMIN.openTab === 'function') {
      window.MACLIEVER_ADMIN.openTab(item.tab);
    }
  }

  function bindGlobalModals() {
    $('#vault-modal-close')?.addEventListener('click', closeVaultModal);
    $('#vault-modal')?.addEventListener('click', (e) => { if (e.target === $('#vault-modal')) closeVaultModal(); });

    $('#preview-modal-close')?.addEventListener('click', closePreviewModal);
    $('#preview-modal')?.addEventListener('click', (e) => { if (e.target === $('#preview-modal')) closePreviewModal(); });

    $('#detail-modal-close')?.addEventListener('click', closeDetailModal);
    $('#detail-modal')?.addEventListener('click', (e) => { if (e.target === $('#detail-modal')) closeDetailModal(); });

    $('#btn-open-search')?.addEventListener('click', openSearchModal);
    $('#search-modal')?.addEventListener('click', (e) => { if (e.target === $('#search-modal')) closeSearchModal(); });

    const sInput = $('#global-search-input');
    sInput?.addEventListener('input', (e) => {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => runGlobalSearch(e.target.value), 180);
    });
    sInput?.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' && searchFlatItems.length) {
        e.preventDefault();
        searchActiveIdx = (searchActiveIdx + 1) % searchFlatItems.length;
        highlightSearchActive();
      } else if (e.key === 'ArrowUp' && searchFlatItems.length) {
        e.preventDefault();
        searchActiveIdx = (searchActiveIdx - 1 + searchFlatItems.length) % searchFlatItems.length;
        highlightSearchActive();
      } else if (e.key === 'Enter' && searchFlatItems[searchActiveIdx]) {
        e.preventDefault();
        jumpToSearchResult(searchFlatItems[searchActiveIdx].item);
      }
    });

    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if ($('#search-modal').hidden) openSearchModal();
        else closeSearchModal();
      } else if (e.key === 'Escape') {
        if (!$('#search-modal').hidden) closeSearchModal();
        else if (!$('#preview-modal').hidden) closePreviewModal();
        else if (!$('#detail-modal').hidden) closeDetailModal();
        else if (!$('#vault-modal').hidden) closeVaultModal();
      }
    });
  }

  window.MACLIEVER_ADMIN = {
    API_BASE,
    CONTENT_SECTIONS,
    SECTION_ROUTES,
    SECTION_PERM,
    COMING_SOON_PAGES,
    NAV_ICONS,
    state,
    $, $$,
    clone,
    el,
    makeIcon,
    hasPerm,
    canEditSection,
    quickToggleComingSoon,
    resolveAssetUrl,
    formatBytes,
    toast,
    initTheme,
    apiFetch,
    uploadMediaWithProgress,
    setDirty,
    clearLocalDraft,
    checkLocalDraftBanner,
    updateSaveBtnUploadState,
    textField,
    textareaField,
    selectField,
    toggleField,
    richTextField,
    mediaField,
    card,
    repeaterSection,
    seoSectionDef,
    getOpenSectionSet,
    renderSectionStack,
    openVaultModal,
    closeVaultModal,
    openPreviewModal,
    openDetailModal,
    closeDetailModal,
    openSearchModal,
    bindGlobalModals,
  };
})();
