/* ==========================================================================
   MACLIEVER Admin — Media Vault, 3-Pane Inbox CRM, Revisions Diff,
   Activity Logs, Multi-Admin Users & Roles (RBAC), and Security & 2FA
   ========================================================================== */
(function () {
  'use strict';

  const A = window.MACLIEVER_ADMIN;
  const {
    state, el, apiFetch, uploadMediaWithProgress, resolveAssetUrl,
    formatBytes, toast, card, openDetailModal, closeDetailModal, hasPerm,
  } = A;

  function assetCategory(mime) {
    const m = String(mime || '');
    if (m.startsWith('image/')) return 'image';
    if (m.startsWith('video/')) return 'video';
    if (m === 'application/pdf') return 'pdf';
    return 'document';
  }

  /* ========================================================================
     12. UPGRADED ENCRYPTED MEDIA VAULT
     ======================================================================== */
  async function renderVaultPage(ws) {
    try {
      const res = await apiFetch('media.php');
      state.assets = res.assets || [];
      if (typeof A.renderSidebar === 'function') A.renderSidebar();
    } catch (err) {
      ws.appendChild(el('div', { className: 'alert alert-danger', text: err.message }));
      return;
    }

    const vs = state.vaultState;
    const defaultFolders = ['General', 'Homepage', 'Leadership', 'Ventures', 'Dispatch', 'Impact', 'Partners', 'Community', 'Documents', 'SEO'];
    const allFolders = Array.from(new Set([...defaultFolders, ...state.assets.map((a) => a.folder || 'General')]));
    let uploadFolder = vs.folder !== 'All' ? vs.folder : 'General';

    const progTrack = el('div', { className: 'upload-progress-track', style: { width: '100%', maxWidth: '380px' }, hidden: true });
    const progFill = el('div', { className: 'upload-progress-fill' });
    progTrack.appendChild(progFill);
    const progStatus = el('span', { className: 'field-hint', hidden: true });

    async function uploadFiles(fileList, forcedKind = null) {
      const files = Array.from(fileList || []);
      if (!files.length) return;
      progTrack.hidden = false;
      progStatus.hidden = false;
      let okCount = 0;

      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        let kind = forcedKind;
        if (!kind) {
          if (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) kind = 'pdf';
          else if (f.type.startsWith('video/') || /\.(mp4|webm)$/i.test(f.name)) kind = 'video';
          else if (/\.(docx|txt|csv)$/i.test(f.name)) kind = 'document';
          else kind = 'image';
        }
        progStatus.textContent = `Uploading ${i + 1}/${files.length}: ${f.name}...`;
        progFill.style.width = '5%';
        const fd = new FormData();
        fd.append('file', f);
        fd.append('kind', kind);
        fd.append('slot', 'vault_direct');
        fd.append('folder', uploadFolder);
        try {
          await uploadMediaWithProgress(fd, (pct) => { progFill.style.width = `${pct}%`; });
          okCount++;
        } catch (err) {
          toast(`${f.name}: ${err.message}`, 'danger');
        }
      }
      progTrack.hidden = true;
      progStatus.hidden = true;
      if (okCount > 0) {
        toast(`Encrypted & stored ${okCount} file(s) in "${uploadFolder}".`);
        await renderVaultPage((ws.innerHTML = '', ws));
      }
    }

    const imgInput = el('input', { type: 'file', hidden: true, multiple: true, accept: 'image/jpeg,image/png,image/webp' });
    const vidInput = el('input', { type: 'file', hidden: true, accept: 'video/mp4,video/webm' });
    const pdfInput = el('input', { type: 'file', hidden: true, accept: 'application/pdf' });
    const docInput = el('input', { type: 'file', hidden: true, accept: '.docx,.txt,.csv' });
    imgInput.addEventListener('change', () => { const fl = imgInput.files; imgInput.value = ''; uploadFiles(fl, 'image'); });
    vidInput.addEventListener('change', () => { const fl = vidInput.files; vidInput.value = ''; uploadFiles(fl, 'video'); });
    pdfInput.addEventListener('change', () => { const fl = pdfInput.files; pdfInput.value = ''; uploadFiles(fl, 'pdf'); });
    docInput.addEventListener('change', () => { const fl = docInput.files; docInput.value = ''; uploadFiles(fl, 'document'); });

    const folderUploadSel = el('select', {
      className: 'select',
      style: { maxWidth: '170px', minHeight: '36px', padding: '5px 10px' },
      on: { change: (e) => { uploadFolder = e.target.value; } },
    }, allFolders.map((f) => { const o = el('option', { value: f, text: `Folder: ${f}` }); if (f === uploadFolder) o.selected = true; return o; }));

    const dropzone = el('div', { className: 'dropzone' }, [
      el('strong', { text: 'Drag & Drop files here to AES-256-GCM encrypt into Vault' }),
      el('span', { className: 'field-hint', text: 'Supports JPEG, PNG, WebP (pixel-rebuilt), MP4/WebM videos (max 25MB), PDFs, and DOCX/TXT/CSV documents.' }),
      el('div', { className: 'media-actions', style: { justifyContent: 'center', alignItems: 'center' } }, [
        folderUploadSel,
        el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: '+ Images', on: { click: () => imgInput.click() } }),
        el('button', { type: 'button', className: 'btn btn-secondary btn-sm', text: '+ Video', on: { click: () => vidInput.click() } }),
        el('button', { type: 'button', className: 'btn btn-secondary btn-sm', text: '+ PDF', on: { click: () => pdfInput.click() } }),
        el('button', { type: 'button', className: 'btn btn-secondary btn-sm', text: '+ Document', on: { click: () => docInput.click() } }),
        imgInput, vidInput, pdfInput, docInput,
      ]),
      progTrack,
      progStatus,
    ]);

    dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('is-over'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-over'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-over');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        uploadFiles(e.dataTransfer.files, null);
      }
    });

    ws.appendChild(card('Encrypted Media Vault (AES-256-GCM)', 'Magic-byte verified, sanitized, and encrypted on disk inside non-executable storage/vault/.', [dropzone]));

    // Asset Inspector / Lightbox / Replace Modal
    function openAssetLightbox(asset) {
      const cat = assetCategory(asset.mime_type);
      const fullUrl = `${window.location.origin}${asset.url}`;
      const replaceInput = el('input', {
        type: 'file',
        hidden: true,
        accept: cat === 'image' ? 'image/jpeg,image/png,image/webp' : (cat === 'pdf' ? 'application/pdf' : (cat === 'video' ? 'video/mp4,video/webm' : '.docx,.txt,.csv')),
      });
      replaceInput.addEventListener('change', async () => {
        const f = replaceInput.files && replaceInput.files[0];
        replaceInput.value = '';
        if (!f) return;
        const fd = new FormData();
        fd.append('file', f);
        fd.append('kind', cat);
        fd.append('replaceId', asset.id);
        try {
          await uploadMediaWithProgress(fd);
          toast('Asset replaced in-place! All pages referencing this URL now use the updated file.');
          closeDetailModal();
          await renderVaultPage((ws.innerHTML = '', ws));
        } catch (err) { toast(err.message, 'danger'); }
      });

      const folderSel = el('select', { className: 'select' }, allFolders.map((f) => {
        const o = el('option', { value: f, text: f });
        if ((asset.folder || 'General') === f) o.selected = true;
        return o;
      }));

      const previewNode = cat === 'image'
        ? el('img', { src: `${resolveAssetUrl(asset.url)}&t=${Date.now()}`, alt: asset.original_name, style: { maxWidth: '100%', maxHeight: '340px', objectFit: 'contain', borderRadius: '10px', background: 'var(--bg-subtle)' } })
        : cat === 'video'
          ? el('video', { src: resolveAssetUrl(asset.url), controls: true, style: { maxWidth: '100%', maxHeight: '340px', borderRadius: '10px' } })
          : el('div', { className: 'empty-state' }, [
              el('span', { className: 'badge badge-gold', text: asset.mime_type }),
              el('strong', { text: asset.original_name }),
              el('a', { href: resolveAssetUrl(asset.url), target: '_blank', rel: 'noopener', className: 'btn btn-secondary btn-sm', text: 'Download / Open File ↗' }),
            ]);

      openDetailModal(asset.original_name, `${asset.mime_type} · ${formatBytes(asset.file_size)}${asset.width ? ` · ${asset.width}×${asset.height}px` : ''}`, [
        previewNode,
        el('div', { className: 'grid-2' }, [
          el('div', { className: 'field' }, [
            el('label', { className: 'field-label', text: 'Move to Folder' }),
            el('div', { className: 'input-row' }, [
              folderSel,
              el('button', {
                type: 'button', className: 'btn btn-secondary btn-sm', text: 'Move',
                on: {
                  click: async () => {
                    try {
                      await apiFetch('media.php', { method: 'PATCH', body: { id: asset.id, folder: folderSel.value } });
                      toast(`Moved to "${folderSel.value}".`);
                      closeDetailModal();
                      await renderVaultPage((ws.innerHTML = '', ws));
                    } catch (err) { toast(err.message, 'danger'); }
                  },
                },
              }),
            ]),
          ]),
          el('div', { className: 'field' }, [
            el('label', { className: 'field-label', text: 'Vault Path' }),
            el('input', { className: 'input input-mono', value: asset.url, readonly: true }),
          ]),
        ]),
        el('div', { className: 'media-actions' }, [
          el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Replace File In-Place', on: { click: () => replaceInput.click() } }),
          el('button', { type: 'button', className: 'btn btn-secondary btn-sm', text: 'Copy Path', on: { click: () => { navigator.clipboard?.writeText(asset.url); toast('Copied path: ' + asset.url); } } }),
          el('button', { type: 'button', className: 'btn btn-secondary btn-sm', text: 'Copy Full URL', on: { click: () => { navigator.clipboard?.writeText(fullUrl); toast('Copied URL: ' + fullUrl); } } }),
          el('button', {
            type: 'button', className: 'btn btn-danger btn-sm', text: 'Delete Permanently',
            on: {
              click: async () => {
                if (!confirm(`Permanently delete "${asset.original_name}"?`)) return;
                try {
                  await apiFetch('media.php', { method: 'DELETE', body: { id: asset.id } });
                  toast('Asset removed.');
                  closeDetailModal();
                  await renderVaultPage((ws.innerHTML = '', ws));
                } catch (err) { toast(err.message, 'danger'); }
              },
            },
          }),
          replaceInput,
        ]),
      ]);
    }

    // Browser Toolbar + Folder Tabs + Grid/List Views
    const browserBody = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px' } });

    function drawBrowser() {
      browserBody.innerHTML = '';
      const folderTabs = ['All', ...Array.from(new Set(state.assets.map((a) => a.folder || 'General')))];

      let list = state.assets.filter((a) => {
        if (vs.folder !== 'All' && (a.folder || 'General') !== vs.folder) return false;
        if (vs.type !== 'all' && assetCategory(a.mime_type) !== vs.type) return false;
        if (vs.search.trim() && !`${a.original_name} ${a.slot_key} ${a.folder}`.toLowerCase().includes(vs.search.trim().toLowerCase())) return false;
        return true;
      });
      if (vs.sort === 'oldest') list = [...list].reverse();
      else if (vs.sort === 'largest') list = [...list].sort((a, b) => Number(b.file_size) - Number(a.file_size));
      else if (vs.sort === 'name') list = [...list].sort((a, b) => String(a.original_name).localeCompare(String(b.original_name)));

      const bulkCount = vs.selectedIds.size;

      const folderBar = el('div', { className: 'dash-date-pills' }, folderTabs.map((f) => el('button', {
        type: 'button',
        className: `date-pill${vs.folder === f ? ' active' : ''}`,
        text: f === 'All' ? `All (${state.assets.length})` : f,
        on: { click: () => { vs.folder = f; drawBrowser(); } },
      })));

      const controlsBar = el('div', { className: 'vault-toolbar' }, [
        el('div', { className: 'input-row', style: { flex: '1', minWidth: '240px' } }, [
          el('input', {
            type: 'search',
            className: 'input',
            value: vs.search,
            placeholder: 'Search assets by filename or slot...',
            on: { input: (e) => { vs.search = e.target.value; drawBrowser(); } },
          }),
          el('select', {
            className: 'select',
            style: { maxWidth: '140px' },
            on: { change: (e) => { vs.type = e.target.value; drawBrowser(); } },
          }, [
            ['all', 'All Types'], ['image', 'Images'], ['video', 'Videos'], ['pdf', 'PDFs'], ['document', 'Documents'],
          ].map(([v, l]) => { const o = el('option', { value: v, text: l }); if (v === vs.type) o.selected = true; return o; })),
          el('select', {
            className: 'select',
            style: { maxWidth: '140px' },
            on: { change: (e) => { vs.sort = e.target.value; drawBrowser(); } },
          }, [
            ['newest', 'Newest'], ['oldest', 'Oldest'], ['largest', 'Largest'], ['name', 'Name A–Z'],
          ].map(([v, l]) => { const o = el('option', { value: v, text: l }); if (v === vs.sort) o.selected = true; return o; })),
        ]),
        el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, [
          bulkCount > 0 ? el('button', {
            type: 'button', className: 'btn btn-danger btn-sm', text: `Delete Selected (${bulkCount})`,
            on: {
              click: async () => {
                if (!confirm(`Permanently delete ${bulkCount} selected asset(s)?`)) return;
                try {
                  await apiFetch('media.php', { method: 'DELETE', body: { ids: Array.from(vs.selectedIds) } });
                  vs.selectedIds.clear();
                  toast(`Removed ${bulkCount} asset(s).`);
                  await renderVaultPage((ws.innerHTML = '', ws));
                } catch (err) { toast(err.message, 'danger'); }
              },
            },
          }) : null,
          el('div', { className: 'segmented' }, [
            el('button', { type: 'button', className: `seg-btn${vs.view === 'grid' ? ' active' : ''}`, text: 'Grid', on: { click: () => { vs.view = 'grid'; drawBrowser(); } } }),
            el('button', { type: 'button', className: `seg-btn${vs.view === 'list' ? ' active' : ''}`, text: 'List', on: { click: () => { vs.view = 'list'; drawBrowser(); } } }),
          ]),
        ]),
      ]);

      browserBody.appendChild(folderBar);
      browserBody.appendChild(controlsBar);

      if (!list.length) {
        browserBody.appendChild(el('div', { className: 'empty-state' }, [
          el('strong', { text: 'No matching assets in Vault' }),
          el('p', { text: 'Upload files above or adjust your search/folder filters.' }),
        ]));
        return;
      }

      if (vs.view === 'list') {
        browserBody.appendChild(el('div', { className: 'table-wrap' }, [
          el('table', { className: 'data-table' }, [
            el('thead', {}, [el('tr', {}, [
              el('th', { text: '' }), el('th', { text: 'File' }), el('th', { text: 'Folder' }),
              el('th', { text: 'Type' }), el('th', { text: 'Size / Dims' }), el('th', { text: 'Actions' }),
            ])]),
            el('tbody', {}, list.map((a) => el('tr', {}, [
              el('td', {}, [el('input', {
                type: 'checkbox',
                checked: vs.selectedIds.has(a.id),
                on: { change: (e) => { if (e.target.checked) vs.selectedIds.add(a.id); else vs.selectedIds.delete(a.id); drawBrowser(); } },
              })]),
              el('td', {}, [el('strong', { text: a.original_name })]),
              el('td', {}, [el('span', { className: 'badge', text: a.folder || 'General' })]),
              el('td', { className: 'input-mono', text: a.mime_type }),
              el('td', { text: `${formatBytes(a.file_size)}${a.width ? ` · ${a.width}×${a.height}` : ''}` }),
              el('td', {}, [
                el('div', { style: { display: 'flex', gap: '6px' } }, [
                  el('button', { type: 'button', className: 'btn btn-secondary btn-xs', text: 'Inspect', on: { click: () => openAssetLightbox(a) } }),
                  el('button', { type: 'button', className: 'btn btn-ghost btn-xs', text: 'Copy Path', on: { click: () => { navigator.clipboard?.writeText(a.url); toast('Copied path'); } } }),
                ]),
              ]),
            ]))),
          ]),
        ]));
        return;
      }

      const grid = el('div', { className: 'vault-grid' });
      list.forEach((a) => {
        const cat = assetCategory(a.mime_type);
        const sel = vs.selectedIds.has(a.id);
        grid.appendChild(el('div', { className: `vault-card${sel ? ' is-selected' : ''}` }, [
          el('input', {
            type: 'checkbox',
            className: 'vault-check',
            checked: sel,
            on: { change: (e) => { if (e.target.checked) vs.selectedIds.add(a.id); else vs.selectedIds.delete(a.id); drawBrowser(); } },
          }),
          el('div', { className: 'vault-thumb', on: { click: () => openAssetLightbox(a) } }, [
            cat === 'image'
              ? el('img', { src: resolveAssetUrl(a.url), alt: a.original_name })
              : el('span', { className: 'badge badge-gold', text: cat.toUpperCase() }),
          ]),
          el('div', { className: 'vault-body' }, [
            el('div', { className: 'vault-name', text: a.original_name }),
            el('div', { className: 'vault-info', text: `${formatBytes(a.file_size)}${a.width ? ` · ${a.width}×${a.height}px` : ''}` }),
            el('div', { className: 'vault-info', text: `${a.folder || 'General'} · ${(a.created_at || '').slice(0, 10)}` }),
            el('div', { className: 'vault-actions' }, [
              el('button', { type: 'button', className: 'btn btn-secondary btn-xs', text: 'Inspect', on: { click: () => openAssetLightbox(a) } }),
              el('button', { type: 'button', className: 'btn btn-ghost btn-xs', text: 'Copy Path', on: { click: () => { navigator.clipboard?.writeText(a.url); toast('Copied path'); } } }),
            ]),
          ]),
        ]));
      });
      browserBody.appendChild(grid);
    }

    drawBrowser();
    ws.appendChild(card(`Vault Library (${state.assets.length} Encrypted Assets)`, 'Click any asset to preview, move folders, copy URL, or replace in-place.', [browserBody]));
  }

  /* ========================================================================
     13. 3-PANE PROFESSIONAL INBOX & ENQUIRY CRM
     ======================================================================== */
  async function renderInboxPage(ws) {
    try {
      const res = await apiFetch('submissions.php');
      state.submissions = res.submissions || [];
      state.assignees = res.assignees || [];
      if (typeof A.renderSidebar === 'function') A.renderSidebar();
    } catch (err) {
      ws.appendChild(el('div', { className: 'alert alert-danger', text: err.message }));
      return;
    }

    const st = state.inboxState;
    const getChannelsList = (sd) => {
      if (!sd || typeof sd !== 'object') return [];
      if (Array.isArray(sd.channels) && sd.channels.length) {
        return sd.channels.map((c) => String(c || '').trim()).filter(Boolean);
      }
      return String(sd.channel || '').split(',').map((c) => c.trim()).filter(Boolean);
    };
    const uniqueEmails = Array.from(new Set(
      state.submissions.map((s) => String((s.data && s.data.email) || '').trim().toLowerCase()).filter(Boolean)
    ));

    // Top export & summary bar
    ws.appendChild(el('div', { className: 'dash-toolbar' }, [
      el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, [
        el('span', { className: 'badge badge-gold', text: `${state.submissions.length} Total Records` }),
        el('span', { className: 'badge badge-success', text: `${uniqueEmails.length} Unique Emails` }),
      ]),
      el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, [
        el('button', {
          type: 'button', className: 'btn btn-secondary btn-sm', text: 'Copy All Emails',
          on: { click: () => { navigator.clipboard?.writeText(uniqueEmails.join(', ')); toast(`Copied ${uniqueEmails.length} email(s).`); } },
        }),
        el('button', {
          type: 'button', className: 'btn btn-secondary btn-sm', text: 'Export CSV',
          on: {
            click: () => {
              const escCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
              const rows = [['ID', 'Type', 'Status', 'Ref Code', 'Name', 'Email', 'Venture/Channel', 'Assigned To', 'Notes', 'Created At'].map(escCsv).join(',')];
              state.submissions.forEach((s) => {
                const sd = s.data || {};
                const chList = getChannelsList(sd).join(', ');
                rows.push([s.id, s.kind, s.status || 'new', s.refCode || '', sd.name || '', sd.email || '', sd.venture || chList || '', s.assignedTo || '', s.internalNotes || '', s.createdAt].map(escCsv).join(','));
              });
              const blob = new Blob([rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `macliever-inbox-${new Date().toISOString().slice(0, 10)}.csv`;
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            },
          },
        }),
      ]),
    ]));

    const shell = el('div', { className: 'inbox-shell' });
    ws.appendChild(shell);

    function drawInbox() {
      shell.innerHTML = '';

      const counts = {
        all: state.submissions.filter((s) => !s.isArchived).length,
        unread: state.submissions.filter((s) => !s.isArchived && !s.isRead).length,
        read: state.submissions.filter((s) => !s.isArchived && s.isRead).length,
        contact: state.submissions.filter((s) => !s.isArchived && s.kind === 'contact').length,
        community: state.submissions.filter((s) => !s.isArchived && s.kind === 'community').length,
        newsletter: state.submissions.filter((s) => !s.isArchived && s.kind === 'newsletter').length,
        archived: state.submissions.filter((s) => s.isArchived).length,
      };

      const folders = [
        ['all', 'All Messages', counts.all],
        ['unread', 'Unread', counts.unread],
        ['read', 'Read', counts.read],
        ['contact', 'Enquiries', counts.contact],
        ['community', 'Community', counts.community],
        ['newsletter', 'Newsletter', counts.newsletter],
        ['archived', 'Archived', counts.archived],
      ];

      // LEFT PANE: Folders
      const leftPane = el('div', { className: 'inbox-folders' }, folders.map(([key, label, cnt]) => el('button', {
        type: 'button',
        className: `inbox-folder-btn${st.folder === key ? ' active' : ''}`,
        on: { click: () => { st.folder = key; st.selectedIds.clear(); drawInbox(); } },
      }, [
        el('span', { text: label }),
        el('span', { className: 'badge', text: String(cnt) }),
      ])));

      // Filter list
      const filtered = state.submissions.filter((s) => {
        if (st.folder === 'archived') { if (!s.isArchived) return false; }
        else { if (s.isArchived) return false; }
        if (st.folder === 'unread' && s.isRead) return false;
        if (st.folder === 'read' && !s.isRead) return false;
        if (['contact', 'community', 'newsletter'].includes(st.folder) && s.kind !== st.folder) return false;
        if (st.status !== 'all' && (s.status || 'new') !== st.status) return false;
        if (st.search.trim()) {
          const d = s.data || {};
          const chStr = getChannelsList(d).join(' ');
          const hay = `${s.refCode || ''} ${d.name || ''} ${d.email || ''} ${d.venture || ''} ${chStr} ${d.message || ''}`.toLowerCase();
          if (!hay.includes(st.search.trim().toLowerCase())) return false;
        }
        return true;
      });

      if (!st.selectedId || !filtered.some((x) => x.id === st.selectedId)) {
        st.selectedId = filtered.length ? filtered[0].id : null;
      }

      // CENTER PANE: Message List + Bulk Actions
      const bulkSize = st.selectedIds.size;
      async function runBulk(method, body, msg) {
        try {
          await apiFetch('submissions.php', { method, body: Object.assign({ ids: Array.from(st.selectedIds) }, body) });
          st.selectedIds.clear();
          toast(msg);
          await renderInboxPage((ws.innerHTML = '', ws));
        } catch (err) { toast(err.message, 'danger'); }
      }

      const listHead = el('div', { className: 'inbox-list-head' }, [
        el('div', { className: 'input-row' }, [
          el('input', {
            type: 'search', className: 'input', style: { minHeight: '34px', padding: '5px 10px', fontSize: '12.5px' },
            value: st.search, placeholder: 'Search inbox...',
            on: { input: (e) => { st.search = e.target.value; drawInbox(); } },
          }),
          el('select', {
            className: 'select', style: { minHeight: '34px', padding: '5px 8px', fontSize: '12px', maxWidth: '115px' },
            on: { change: (e) => { st.status = e.target.value; drawInbox(); } },
          }, [
            ['all', 'All Status'], ['new', 'New'], ['reviewed', 'Reviewed'], ['in_progress', 'In Progress'], ['completed', 'Completed'], ['rejected', 'Rejected'],
          ].map(([v, l]) => { const o = el('option', { value: v, text: l }); if (v === st.status) o.selected = true; return o; })),
        ]),
        bulkSize > 0 ? el('div', { style: { display: 'flex', gap: '5px', flexWrap: 'wrap' } }, [
          el('button', { type: 'button', className: 'btn btn-secondary btn-xs', text: `Read (${bulkSize})`, on: { click: () => runBulk('PATCH', { isRead: true }, 'Marked read.') } }),
          el('button', { type: 'button', className: 'btn btn-secondary btn-xs', text: 'Archive', on: { click: () => runBulk('PATCH', { isArchived: true }, 'Archived selected.') } }),
          el('button', { type: 'button', className: 'btn btn-danger btn-xs', text: 'Delete', on: { click: () => { if (confirm(`Delete ${bulkSize} selected message(s)?`)) runBulk('DELETE', {}, 'Deleted selected.'); } } }),
        ]) : null,
      ]);

      const listScroll = el('div', { className: 'inbox-list-scroll' });
      if (!filtered.length) {
        listScroll.appendChild(el('div', { className: 'empty-state', style: { margin: '14px' } }, [
          el('strong', { text: 'No messages here' }),
          el('p', { text: 'Switch folders or adjust your search filter.' }),
        ]));
      } else {
        filtered.forEach((item) => {
          const d = item.data || {};
          const active = item.id === st.selectedId;
          listScroll.appendChild(el('div', {
            className: `inbox-row${active ? ' active' : ''}${item.isRead ? '' : ' unread'}`,
            on: {
              click: async () => {
                st.selectedId = item.id;
                if (!item.isRead) {
                  item.isRead = true;
                  apiFetch('submissions.php', { method: 'PATCH', body: { id: item.id, isRead: true } }).catch(() => {});
                  if (typeof A.renderSidebar === 'function') A.renderSidebar();
                }
                drawInbox();
              },
            },
          }, [
            el('input', {
              type: 'checkbox',
              checked: st.selectedIds.has(item.id),
              on: {
                click: (e) => e.stopPropagation(),
                change: (e) => { if (e.target.checked) st.selectedIds.add(item.id); else st.selectedIds.delete(item.id); drawInbox(); },
              },
            }),
            el('div', { className: 'inbox-row-main' }, [
              el('div', { className: 'inbox-row-top' }, [
                el('span', { className: 'inbox-row-sender', text: d.name || d.email || 'Submission' }),
                el('span', { className: 'inbox-row-date', text: (item.createdAt || '').slice(5, 16) }),
              ]),
              el('div', {
                className: 'inbox-row-sub',
                text: item.kind === 'contact'
                  ? `${d.type || 'Enquiry'} · ${d.message || ''}`
                  : item.kind === 'community'
                    ? `COMMUNITY · ${getChannelsList(d).join(', ') || 'Community Channel'}`
                    : `${item.kind.toUpperCase()} · ${d.email || ''}`,
              }),
              el('div', { style: { display: 'flex', gap: '5px', marginTop: '5px', flexWrap: 'wrap' } }, [
                el('span', { className: `badge ${item.kind === 'contact' ? 'badge-gold' : 'badge-success'}`, style: { fontSize: '10px', padding: '1px 6px' }, text: item.kind }),
                item.kind === 'community' && getChannelsList(d).length > 1
                  ? el('span', { className: 'badge badge-gold', style: { fontSize: '10px', padding: '1px 6px' }, text: `${getChannelsList(d).length} channels` })
                  : null,
                el('span', { className: 'badge', style: { fontSize: '10px', padding: '1px 6px' }, text: (item.status || 'new').replace('_', ' ') }),
              ]),
            ]),
          ]));
        });
      }

      const centerPane = el('div', { className: 'inbox-list-pane' }, [listHead, listScroll]);

      // RIGHT PANE: Full Detail + Status + Assignee + Reply + Internal Notes
      const rightPane = el('div', { className: 'inbox-detail-pane' });
      const selected = filtered.find((x) => x.id === st.selectedId);
      if (!selected) {
        rightPane.appendChild(el('div', { className: 'empty-state', style: { margin: 'auto' } }, [
          el('strong', { text: 'Select a message to inspect' }),
          el('p', { text: 'View encrypted contact enquiries, community joins, update status, assign team members, and add internal notes.' }),
        ]));
      } else {
        const d = selected.data || {};
        const statusSel = el('select', {
          className: 'select',
          on: {
            change: async (e) => {
              try {
                await apiFetch('submissions.php', { method: 'PATCH', body: { id: selected.id, status: e.target.value } });
                selected.status = e.target.value;
                toast(`Status updated to ${e.target.value.replace('_', ' ')}`);
                drawInbox();
              } catch (err) { toast(err.message, 'danger'); }
            },
          },
        }, ['new', 'reviewed', 'in_progress', 'completed', 'rejected'].map((v) => {
          const o = el('option', { value: v, text: v.replace('_', ' ').toUpperCase() });
          if ((selected.status || 'new') === v) o.selected = true;
          return o;
        }));

        const assigneeSel = el('select', {
          className: 'select',
          on: {
            change: async (e) => {
              try {
                await apiFetch('submissions.php', { method: 'PATCH', body: { id: selected.id, assignedTo: e.target.value } });
                selected.assignedTo = e.target.value;
                toast(e.target.value ? `Assigned to ${e.target.value}` : 'Unassigned');
              } catch (err) { toast(err.message, 'danger'); }
            },
          },
        }, [
          el('option', { value: '', text: 'Unassigned' }),
          ...state.assignees.map((u) => {
            const o = el('option', { value: u.username, text: `${u.label} (${u.role})` });
            if (selected.assignedTo === u.username) o.selected = true;
            return o;
          }),
        ]);

        const notesArea = el('textarea', {
          className: 'textarea',
          value: selected.internalNotes || '',
          placeholder: 'Add private internal team notes about this enquiry...',
        });

        const mailtoSubject = encodeURIComponent(`Re: MACLIEVER ${d.type || 'Enquiry'}${selected.refCode ? ' (' + selected.refCode + ')' : ''}`);
        const replyHref = d.email ? `mailto:${encodeURIComponent(d.email)}?subject=${mailtoSubject}` : null;

        rightPane.appendChild(el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap', paddingBottom: '12px', borderBottom: '1px solid var(--border)' } }, [
          el('div', {}, [
            el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '6px' } }, [
              el('span', { className: `badge ${selected.kind === 'contact' ? 'badge-gold' : 'badge-success'}`, text: selected.kind.toUpperCase() }),
              selected.refCode ? el('span', { className: 'badge input-mono', text: selected.refCode }) : null,
              selected.isArchived ? el('span', { className: 'badge badge-warn', text: 'ARCHIVED' }) : null,
            ]),
            el('h2', { style: { margin: '0', fontSize: '18px' }, text: d.name || d.email || 'Submission' }),
            el('p', { className: 'field-hint', text: `${d.email || ''} · Received ${selected.createdAt}` }),
          ]),
          el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } }, [
            replyHref ? el('a', { href: replyHref, className: 'btn btn-primary btn-xs', text: 'Reply via Email ↗' }) : null,
            el('button', {
              type: 'button', className: 'btn btn-secondary btn-xs', text: selected.isRead ? 'Mark Unread' : 'Mark Read',
              on: {
                click: async () => {
                  await apiFetch('submissions.php', { method: 'PATCH', body: { id: selected.id, isRead: !selected.isRead } });
                  selected.isRead = !selected.isRead;
                  if (typeof A.renderSidebar === 'function') A.renderSidebar();
                  drawInbox();
                },
              },
            }),
            el('button', {
              type: 'button', className: 'btn btn-secondary btn-xs', text: selected.isArchived ? 'Unarchive' : 'Archive',
              on: {
                click: async () => {
                  await apiFetch('submissions.php', { method: 'PATCH', body: { id: selected.id, isArchived: !selected.isArchived } });
                  selected.isArchived = !selected.isArchived;
                  toast(selected.isArchived ? 'Archived.' : 'Restored to Inbox.');
                  drawInbox();
                },
              },
            }),
            el('button', {
              type: 'button', className: 'btn btn-danger btn-xs', text: 'Delete',
              on: {
                click: async () => {
                  if (!confirm('Permanently delete this encrypted record?')) return;
                  await apiFetch('submissions.php', { method: 'DELETE', body: { id: selected.id } });
                  toast('Submission deleted.');
                  await renderInboxPage((ws.innerHTML = '', ws));
                },
              },
            }),
          ]),
        ]));

        if (selected.kind === 'contact') {
          rightPane.appendChild(el('div', { className: 'grid-3' }, [
            el('div', { className: 'status-item' }, [el('span', { text: 'Enquiry Type' }), el('strong', { text: d.type || 'General' })]),
            el('div', { className: 'status-item' }, [el('span', { text: 'Routed Venture' }), el('strong', { text: d.venture || 'MACLIEVER Group' })]),
            el('div', { className: 'status-item' }, [el('span', { text: 'Organisation' }), el('strong', { text: d.org || '—' })]),
          ]));
          rightPane.appendChild(el('p', { className: 'inbox-msg', text: d.message || '' }));
        } else if (selected.kind === 'community') {
          const chs = getChannelsList(d);
          rightPane.appendChild(el('div', { className: 'status-item' }, [
            el('span', { text: `Joined Channels (${chs.length})` }),
            el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' } }, (chs.length ? chs : ['Community Channel']).map((ch) =>
              el('span', { className: 'badge badge-gold', text: ch })
            )),
          ]));
          rightPane.appendChild(el('p', {
            className: 'inbox-msg',
            text: chs.length > 1
              ? `Verified community email joined ${chs.length} channels: ${chs.join(', ')}.`
              : `Verified community email joined via ${chs[0] || 'Community Channel'}.`,
          }));
        } else {
          rightPane.appendChild(el('p', {
            className: 'inbox-msg',
            text: 'Verified email subscribed to MACLIEVER Ideas & Dispatch newsletter.',
          }));
        }

        rightPane.appendChild(el('div', { className: 'grid-2' }, [
          el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Workflow Status' }), statusSel]),
          el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Assigned Team Member' }), assigneeSel]),
        ]));

        rightPane.appendChild(el('div', { className: 'field' }, [
          el('label', { className: 'field-label', text: 'Internal Notes (Private to Admins)' }),
          notesArea,
          el('div', {}, [el('button', {
            type: 'button', className: 'btn btn-secondary btn-sm', text: 'Save Internal Notes',
            on: {
              click: async () => {
                try {
                  await apiFetch('submissions.php', { method: 'PATCH', body: { id: selected.id, internalNotes: notesArea.value } });
                  selected.internalNotes = notesArea.value;
                  toast('Internal notes saved.');
                } catch (err) { toast(err.message, 'danger'); }
              },
            },
          })]),
        ]));
      }

      shell.appendChild(leftPane);
      shell.appendChild(centerPane);
      shell.appendChild(rightPane);
    }

    drawInbox();
  }

  /* ========================================================================
     14. REVISIONS WITH PREVIEW, DIFF COMPARISON & CONFIRMED RESTORE
     ======================================================================== */
  async function renderRevisionsPage(ws) {
    try {
      const res = await apiFetch('revisions.php');
      state.revisions = res.revisions || [];
    } catch (err) {
      ws.appendChild(el('div', { className: 'alert alert-danger', text: err.message }));
      return;
    }

    let secFilter = 'all';

    async function openDiffModal(revId) {
      try {
        const res = await apiFetch(`revisions.php?id=${revId}`);
        const rev = res.revision;
        const live = res.live ? res.live.payload : {};
        const oldP = rev.payload || {};
        const keys = Array.from(new Set([...Object.keys(oldP), ...Object.keys(live)]));
        const diffs = [];
        keys.forEach((k) => {
          const a = JSON.stringify(oldP[k], null, 2) ?? 'undefined';
          const b = JSON.stringify(live[k], null, 2) ?? 'undefined';
          if (a !== b) {
            diffs.push(el('div', { className: 'diff-row' }, [
              el('div', { className: 'diff-key', text: k }),
              el('div', { className: 'diff-cols' }, [
                el('div', {}, [el('span', { className: 'field-hint', text: `Revision #${rev.id} (${rev.saved_at})` }), el('pre', { className: 'diff-pre diff-old', text: a.slice(0, 1200) })]),
                el('div', {}, [el('span', { className: 'field-hint', text: 'Current Live Version' }), el('pre', { className: 'diff-pre diff-new', text: b.slice(0, 1200) })]),
              ]),
            ]));
          }
        });

        const restoreBtn = el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          text: `Restore Revision #${rev.id}`,
          on: {
            click: async () => {
              if (!confirm(`Restore "${A.findTabMeta(rev.section_key).label}" to revision #${rev.id}? Your current version will be backed up first.`)) return;
              try {
                const rr = await apiFetch('revisions.php', { method: 'POST', body: { revisionId: rev.id } });
                state.content[rr.section] = rr.data;
                if (rr.savedAt) state.sectionUpdatedAt[rr.section] = rr.savedAt;
                toast(`Restored ${A.findTabMeta(rr.section).label} from revision #${rev.id}.`);
                closeDetailModal();
                await renderRevisionsPage((ws.innerHTML = '', ws));
              } catch (err) { toast(err.message, 'danger'); }
            },
          },
        });

        openDetailModal(
          `Revision #${rev.id} · ${A.findTabMeta(rev.section_key).label}`,
          `${rev.change_summary} · Saved by ${rev.saved_by} at ${rev.saved_at}`,
          [
            el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' } }, [
              el('span', { className: 'badge badge-gold', text: `${diffs.length} changed field(s) vs live` }),
              restoreBtn,
            ]),
            ...(diffs.length ? diffs : [el('div', { className: 'alert alert-success', text: 'This revision matches the current live version identically.' })]),
          ]
        );
      } catch (err) {
        toast(err.message, 'danger');
      }
    }

    const host = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px' } });
    ws.appendChild(host);

    function draw() {
      host.innerHTML = '';
      const sections = ['all', ...Array.from(new Set(state.revisions.map((r) => r.section_key)))];
      host.appendChild(el('div', { className: 'dash-date-pills' }, sections.map((s) => el('button', {
        type: 'button',
        className: `date-pill${secFilter === s ? ' active' : ''}`,
        text: s === 'all' ? `All (${state.revisions.length})` : A.findTabMeta(s).label,
        on: { click: () => { secFilter = s; draw(); } },
      }))));

      const filtered = secFilter === 'all' ? state.revisions : state.revisions.filter((r) => r.section_key === secFilter);
      if (!filtered.length) {
        host.appendChild(el('div', { className: 'empty-state' }, [
          el('strong', { text: 'No revisions recorded yet' }),
          el('p', { text: 'Every time you save a section, the previous version is snapshotted automatically.' }),
        ]));
        return;
      }

      host.appendChild(card(`Content Version History (${filtered.length})`, 'Compare any historical snapshot against current live content or restore with one click.', [
        el('div', { className: 'table-wrap' }, [
          el('table', { className: 'data-table' }, [
            el('thead', {}, [el('tr', {}, [
              el('th', { text: 'ID' }), el('th', { text: 'Section' }), el('th', { text: 'Change Summary' }),
              el('th', { text: 'Editor' }), el('th', { text: 'Timestamp' }), el('th', { text: 'Actions' }),
            ])]),
            el('tbody', {}, filtered.map((r) => el('tr', {}, [
              el('td', { className: 'input-mono', text: `#${r.id}` }),
              el('td', {}, [el('strong', { text: A.findTabMeta(r.section_key).label })]),
              el('td', { text: r.change_summary || 'Previous version snapshot' }),
              el('td', { text: r.saved_by }),
              el('td', { className: 'input-mono', text: r.saved_at }),
              el('td', {}, [
                el('div', { style: { display: 'flex', gap: '6px' } }, [
                  el('button', { type: 'button', className: 'btn btn-secondary btn-xs', text: 'Compare / Preview', on: { click: () => openDiffModal(r.id) } }),
                  el('button', {
                    type: 'button', className: 'btn btn-primary btn-xs', text: 'Restore',
                    on: {
                      click: async () => {
                        if (!confirm(`Restore "${A.findTabMeta(r.section_key).label}" to revision #${r.id}? Your live version is backed up first.`)) return;
                        try {
                          const rr = await apiFetch('revisions.php', { method: 'POST', body: { revisionId: r.id } });
                          state.content[rr.section] = rr.data;
                          if (rr.savedAt) state.sectionUpdatedAt[rr.section] = rr.savedAt;
                          toast(`Restored ${A.findTabMeta(rr.section).label}.`);
                          await renderRevisionsPage((ws.innerHTML = '', ws));
                        } catch (err) { toast(err.message, 'danger'); }
                      },
                    },
                  }),
                ]),
              ]),
            ]))),
          ]),
        ]),
      ]));
    }
    draw();
  }

  /* ========================================================================
     15. ADMIN ACTIVITY LOGS PAGE
     ======================================================================== */
  async function renderActivityPage(ws) {
    try {
      const res = await apiFetch('auth.php?action=logs&limit=120');
      state.logs = res.logs || [];
    } catch (err) {
      ws.appendChild(el('div', { className: 'alert alert-danger', text: err.message }));
      return;
    }

    let filterEvent = 'all';
    let filterQuery = '';
    const host = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px' } });
    ws.appendChild(host);

    function draw() {
      host.innerHTML = '';
      const eventTypes = ['all', ...Array.from(new Set(state.logs.map((l) => l.event_type)))];
      const filtered = state.logs.filter((l) => {
        if (filterEvent !== 'all' && l.event_type !== filterEvent) return false;
        if (filterQuery.trim() && !`${l.actor || ''} ${l.details || ''} ${l.ip_address || ''}`.toLowerCase().includes(filterQuery.trim().toLowerCase())) return false;
        return true;
      });

      host.appendChild(card(`Admin Activity & Audit Logs (${filtered.length})`, 'Tracks logins, logouts, content saves, media uploads, revisions, inbox actions, and account changes.', [
        el('div', { className: 'input-row' }, [
          el('input', {
            type: 'search', className: 'input', value: filterQuery, placeholder: 'Filter by admin name, record affected, or IP...',
            on: { input: (e) => { filterQuery = e.target.value; draw(); } },
          }),
          el('select', {
            className: 'select', style: { maxWidth: '220px' },
            on: { change: (e) => { filterEvent = e.target.value; draw(); } },
          }, eventTypes.map((ev) => { const o = el('option', { value: ev, text: ev === 'all' ? 'All Actions' : ev }); if (ev === filterEvent) o.selected = true; return o; })),
        ]),
        el('div', { className: 'table-wrap' }, [
          el('table', { className: 'data-table' }, [
            el('thead', {}, [el('tr', {}, [
              el('th', { text: 'Action' }), el('th', { text: 'Admin' }), el('th', { text: 'Record / Details' }),
              el('th', { text: 'IP Address' }), el('th', { text: 'Date & Time' }),
            ])]),
            el('tbody', {}, filtered.map((l) => {
              const bad = /failed|blocked|replay|disabled/i.test(l.event_type);
              return el('tr', {}, [
                el('td', {}, [el('span', { className: `badge ${bad ? 'badge-danger' : 'badge-success'}`, text: l.event_type })]),
                el('td', {}, [el('strong', { text: l.actor || 'system' })]),
                el('td', { text: l.details || '' }),
                el('td', { className: 'input-mono', text: l.ip_address || '—' }),
                el('td', { className: 'input-mono', text: l.created_at }),
              ]);
            })),
          ]),
        ]),
      ]));
    }
    draw();
  }

  /* ========================================================================
     16. MULTI-ADMIN USERS & RBAC ROLES MANAGER (Super Admin Only)
     ======================================================================== */
  async function renderUsersPage(ws) {
    if (!hasPerm('users')) {
      ws.appendChild(el('div', { className: 'alert alert-danger', text: 'Only Super Admins can manage administrator accounts and role permissions.' }));
      return;
    }

    try {
      const res = await apiFetch('users.php');
      state.users = res.users || [];
      state.roles = res.roles || state.roles;
    } catch (err) {
      ws.appendChild(el('div', { className: 'alert alert-danger', text: err.message }));
      return;
    }

    const roleEntries = Object.entries(state.roles || {});

    // Create new admin card
    const uName = el('input', { className: 'input', placeholder: 'e.g. editorial_lead' });
    const dName = el('input', { className: 'input', placeholder: 'Full Display Name' });
    const uEmail = el('input', { className: 'input', type: 'email', placeholder: 'team@macliever.com' });
    const uRole = el('select', { className: 'select' }, roleEntries.map(([k, r]) => el('option', { value: k, text: r.label })));
    const uPass = el('input', { className: 'input', type: 'password', placeholder: 'Min 12 chars, mixed case, number & symbol' });
    const createBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary btn-sm',
      text: '+ Create Authorized Admin',
      on: {
        click: async () => {
          createBtn.disabled = true;
          try {
            await apiFetch('users.php', {
              method: 'POST',
              body: { username: uName.value.trim(), displayName: dName.value.trim(), email: uEmail.value.trim(), role: uRole.value, password: uPass.value },
            });
            toast(`Created admin "${uName.value.trim()}".`);
            await renderUsersPage((ws.innerHTML = '', ws));
          } catch (err) { toast(err.message, 'danger'); }
          finally { createBtn.disabled = false; }
        },
      },
    });

    ws.appendChild(card('Add Authorized Administrator', 'Permissions are enforced strictly on the PHP backend for every endpoint.', [
      el('div', { className: 'grid-2' }, [
        el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Username' }), uName]),
        el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Display Name' }), dName]),
        el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Email Address' }), uEmail]),
        el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Assigned Role' }), uRole]),
        el('div', { className: 'field span-2' }, [el('label', { className: 'field-label', text: 'Initial Strong Password' }), uPass]),
      ]),
      el('div', {}, [createBtn]),
    ]));

    // Active admins table
    ws.appendChild(card(`Authorized Administrators (${state.users.length})`, 'The primary Super Admin account is always protected against accidental lockout or deletion.', [
      el('div', { className: 'table-wrap' }, [
        el('table', { className: 'data-table' }, [
          el('thead', {}, [el('tr', {}, [
            el('th', { text: 'Admin' }), el('th', { text: 'Role' }), el('th', { text: 'Status & 2FA' }),
            el('th', { text: 'Last Login' }), el('th', { text: 'Actions' }),
          ])]),
          el('tbody', {}, state.users.map((u) => {
            const isSelf = state.admin && u.id === state.admin.id;
            const rSel = el('select', {
              className: 'select',
              style: { minHeight: '32px', padding: '4px 8px', fontSize: '12px', maxWidth: '185px' },
              on: {
                change: async (e) => {
                  try {
                    await apiFetch('users.php', { method: 'PATCH', body: { id: u.id, role: e.target.value } });
                    toast(`Updated ${u.username} role.`);
                    await renderUsersPage((ws.innerHTML = '', ws));
                  } catch (err) { toast(err.message, 'danger'); rSel.value = u.role; }
                },
              },
            }, roleEntries.map(([k, r]) => {
              const o = el('option', { value: k, text: r.label });
              if (k === u.role) o.selected = true;
              return o;
            }));

            return el('tr', {}, [
              el('td', {}, [
                el('strong', { text: `${u.displayName}${isSelf ? ' (You)' : ''}` }),
                el('div', { className: 'field-hint', text: `${u.username} · ${u.email}` }),
              ]),
              el('td', {}, [rSel]),
              el('td', {}, [
                el('div', { style: { display: 'flex', gap: '5px', flexWrap: 'wrap' } }, [
                  el('span', { className: `badge ${u.isActive ? 'badge-success' : 'badge-danger'}`, text: u.isActive ? 'Active' : 'Disabled' }),
                  el('span', { className: `badge ${u.totpEnabled ? 'badge-gold' : ''}`, text: u.totpEnabled ? '2FA On' : 'No 2FA' }),
                ]),
              ]),
              el('td', { className: 'input-mono', text: u.lastLoginAt || 'Never' }),
              el('td', {}, [
                el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } }, [
                  !isSelf ? el('button', {
                    type: 'button', className: 'btn btn-secondary btn-xs', text: u.isActive ? 'Disable' : 'Activate',
                    on: {
                      click: async () => {
                        try {
                          await apiFetch('users.php', { method: 'PATCH', body: { id: u.id, isActive: !u.isActive } });
                          toast(`${u.username} ${u.isActive ? 'deactivated' : 'activated'}.`);
                          await renderUsersPage((ws.innerHTML = '', ws));
                        } catch (err) { toast(err.message, 'danger'); }
                      },
                    },
                  }) : null,
                  el('button', {
                    type: 'button', className: 'btn btn-secondary btn-xs', text: 'Reset PW',
                    on: {
                      click: async () => {
                        const np = prompt(`Enter new strong password (12+ chars, mixed case, number, symbol) for ${u.username}:`);
                        if (!np) return;
                        try {
                          await apiFetch('users.php', { method: 'PATCH', body: { id: u.id, newPassword: np } });
                          toast(`Password reset for ${u.username}.`);
                        } catch (err) { toast(err.message, 'danger'); }
                      },
                    },
                  }),
                  !isSelf ? el('button', {
                    type: 'button', className: 'btn btn-danger btn-xs', text: 'Delete',
                    on: {
                      click: async () => {
                        if (!confirm(`Permanently remove administrator "${u.username}"?`)) return;
                        try {
                          await apiFetch('users.php', { method: 'DELETE', body: { id: u.id } });
                          toast(`Removed ${u.username}.`);
                          await renderUsersPage((ws.innerHTML = '', ws));
                        } catch (err) { toast(err.message, 'danger'); }
                      },
                    },
                  }) : null,
                ]),
              ]),
            ]);
          })),
        ]),
      ]),
    ]));

    // Role Permissions Matrix Reference
    ws.appendChild(card('Role Permission Matrix', 'Enforced automatically on both UI navigation and PHP API endpoints.', [
      el('div', { className: 'status-pills' }, roleEntries.map(([, r]) => el('div', { className: 'status-item' }, [
        el('span', { text: r.label }),
        el('strong', { style: { fontSize: '12px', fontWeight: '600' }, text: r.desc }),
      ]))),
    ]));
  }

  /* ========================================================================
     17. SECURITY & 2FA PAGE
     ======================================================================== */
  async function renderSecurityPage(ws) {
    try {
      const res = await apiFetch('auth.php');
      if (res.admin) {
        state.admin = res.admin;
        if (typeof A.updateSidebarAdminInfo === 'function') A.updateSidebarAdminInfo();
      }
    } catch (err) {
      ws.appendChild(el('div', { className: 'alert alert-danger', text: err.message }));
      return;
    }

    const curPw = el('input', { className: 'input', type: 'password', placeholder: 'Current password', autocomplete: 'current-password' });
    const newPw = el('input', { className: 'input', type: 'password', placeholder: '12–128 chars, mixed case, number & symbol', autocomplete: 'new-password' });
    const pwBtn = el('button', {
      type: 'button', className: 'btn btn-primary btn-sm', text: 'Update Password',
      on: {
        click: async () => {
          pwBtn.disabled = true;
          try {
            await apiFetch('auth.php', { method: 'POST', body: { action: 'change_password', currentPassword: curPw.value, newPassword: newPw.value } });
            curPw.value = '';
            newPw.value = '';
            toast('Admin password rotated securely!');
          } catch (err) { toast(err.message, 'danger'); }
          finally { pwBtn.disabled = false; }
        },
      },
    });

    ws.appendChild(card('Change Administrator Password', 'Hashed with Argon2id. Rotating rotates your session ID and CSRF token automatically.', [
      el('div', { className: 'grid-2' }, [
        el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Current Password' }), curPw]),
        el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'New Strong Password' }), newPw]),
      ]),
      el('div', {}, [pwBtn]),
    ]));

    const totpBody = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } });
    if (state.admin && state.admin.totpEnabled) {
      const disPw = el('input', { className: 'input', type: 'password', placeholder: 'Confirm password to disable 2FA' });
      totpBody.appendChild(el('div', { className: 'alert alert-success', text: '2FA Authenticator App is ACTIVE with single-use anti-replay protection.' }));
      totpBody.appendChild(el('div', { className: 'input-row' }, [
        disPw,
        el('button', {
          type: 'button', className: 'btn btn-danger btn-sm', text: 'Disable 2FA',
          on: {
            click: async () => {
              try {
                await apiFetch('auth.php', { method: 'POST', body: { action: 'totp_disable', password: disPw.value } });
                state.admin.totpEnabled = false;
                if (typeof A.updateSidebarAdminInfo === 'function') A.updateSidebarAdminInfo();
                toast('2FA disabled.');
                await renderSecurityPage((ws.innerHTML = '', ws));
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
            type: 'button', className: 'btn btn-primary btn-sm', text: 'Verify & Activate 2FA',
            on: {
              click: async () => {
                try {
                  await apiFetch('auth.php', { method: 'POST', body: { action: 'totp_confirm', code: codeInput.value.trim() } });
                  state.pendingTotp = null;
                  state.admin.totpEnabled = true;
                  if (typeof A.updateSidebarAdminInfo === 'function') A.updateSidebarAdminInfo();
                  toast('2FA Authenticator App activated!');
                  await renderSecurityPage((ws.innerHTML = '', ws));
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
          type: 'button', className: 'btn btn-primary btn-sm', text: 'Set Up 2FA Authenticator App',
          on: {
            click: async () => {
              try {
                state.pendingTotp = await apiFetch('auth.php', { method: 'POST', body: { action: 'totp_init' } });
                await renderSecurityPage((ws.innerHTML = '', ws));
              } catch (err) { toast(err.message, 'danger'); }
            },
          },
        }),
      ]));
    }

    ws.appendChild(card('Two-Factor Authentication (RFC 6238 TOTP)', 'Single-use 30-second codes protect login against password theft and replay attacks.', [totpBody]));
  }

  A.modules = {
    vault: renderVaultPage,
    inbox: renderInboxPage,
    revisions: renderRevisionsPage,
    activity: renderActivityPage,
    users: renderUsersPage,
    security: renderSecurityPage,
  };
})();
