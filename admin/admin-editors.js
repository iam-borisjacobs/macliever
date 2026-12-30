/* ==========================================================================
   MACLIEVER Admin — All 11 Upgraded Page & Settings Editors
   Section Controls · Rich Text · Drag-Drop · SEO Preview · Live Popups · CRM
   ========================================================================== */
(function () {
  'use strict';

  const A = window.MACLIEVER_ADMIN;
  const {
    state, el, clone, apiFetch, setDirty, toast, hasPerm,
    textField, textareaField, selectField, toggleField, richTextField,
    mediaField, card, repeaterSection, seoSectionDef,
    getOpenSectionSet, renderSectionStack, openPreviewModal,
  } = A;

  /* ------------------------------------------------------------------------
     1. HOMEPAGE EDITOR (Dynamic Add/Remove/Reorder Metrics + SEO)
     ------------------------------------------------------------------------ */
  function renderHomeEditor(ws, d) {
    d.metrics = Array.isArray(d.metrics) ? d.metrics : [];
    d.glanceLedger = Array.isArray(d.glanceLedger) ? d.glanceLedger : [];

    renderSectionStack(ws, d, () => [
      {
        id: 'hero',
        title: 'Hero Banner & Metrics',
        shortTitle: 'Hero',
        desc: 'Primary landing headline, photography, CTAs, and frosted metric cards',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Eyebrow Kicker', d.heroEyebrow, (v) => { d.heroEyebrow = v; }, { maxChars: 60 }),
            textField('Primary CTA Label', d.heroPrimaryCtaLabel, (v) => { d.heroPrimaryCtaLabel = v; }, { maxChars: 40 }),
            textField('Headline Line 1', d.heroLine1, (v) => { d.heroLine1 = v; }, { maxChars: 45 }),
            textField('Headline Line 2', d.heroLine2, (v) => { d.heroLine2 = v; }, { maxChars: 45 }),
            textField('Secondary CTA Label', d.heroSecondaryCtaLabel, (v) => { d.heroSecondaryCtaLabel = v; }, { maxChars: 40 }),
            textareaField('Hero Description', d.heroDescription, (v) => { d.heroDescription = v; }, { span2: true, maxChars: 280 }),
            mediaField('Hero Photograph', d.heroImage, 'home_hero', 'image', (v) => { d.heroImage = v; }, { span2: true, folder: 'Homepage' }),
          ]),
          repeaterSection(
            'Hero Metric Cards',
            'Add, remove, or drag to reorder hero snapshot metric cards.',
            d.metrics,
            () => ({ label: 'Metric', value: '04', sub: 'Subtitle', href: '#/ventures' }),
            (m) => el('div', { className: 'grid-2' }, [
              textField('Top Label', m.label, (v) => { m.label = v; }, { maxChars: 24 }),
              textField('Value', m.value, (v) => { m.value = v; }, { maxChars: 18 }),
              textField('Subtitle', m.sub, (v) => { m.sub = v; }, { maxChars: 30 }),
              textField('Destination Route', m.href, (v) => { m.href = v; }, { mono: true, placeholder: '#/ventures' }),
            ]),
            { draggable: true, addLabel: '+ Add Metric Card', itemLabel: (m, i) => `Metric ${i + 1}: ${m.label || ''} (${m.value || ''})` }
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
            textField('Section Heading', d.glanceTitle, (v) => { d.glanceTitle = v; }, { span2: true, maxChars: 90 }),
            textareaField('Lead Paragraph', d.glanceLead, (v) => { d.glanceLead = v; }, { span2: true }),
            textareaField('Second Paragraph', d.glanceProse, (v) => { d.glanceProse = v; }, { span2: true }),
            textareaField('Highlighted Quote', d.glanceQuote, (v) => { d.glanceQuote = v; }, { span2: true }),
          ]),
          repeaterSection(
            'Corporate Identity Ledger',
            'Structured corporate summary rows.',
            d.glanceLedger,
            () => ({ key: 'Label', val: 'Description' }),
            (row) => el('div', { className: 'grid-2' }, [
              textField('Key', row.key, (v) => { row.key = v; }),
              textareaField('Value', row.val, (v) => { row.val = v; }),
            ]),
            { draggable: true, addLabel: '+ Add Row', itemLabel: (r, i) => `Row ${i + 1}: ${r.key || ''}` }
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
          el('p', { className: 'field-hint', text: 'Displays the full-bleed Venture Ecosystem showcase. Use ↑ ↓ to change its order on Home, toggle visibility above, or edit ventures directly.' }),
          el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, [
            el('button', { type: 'button', className: 'btn btn-secondary btn-sm', text: 'Open Ventures Manager →', on: { click: () => A.openTab('ventures') } }),
            el('button', { type: 'button', className: 'btn btn-ghost btn-sm', text: 'Preview Homepage', on: { click: () => openPreviewModal('#/', 'Homepage Preview') } }),
          ]),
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
            mediaField('Official CAC Certificate PDF', d.cacPdfUrl, 'home_cac_pdf', 'pdf', (v) => { d.cacPdfUrl = v; }, { span2: true, folder: 'Documents' }),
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
      seoSectionDef(d, {
        title: 'MACLIEVER | Believe. Build. Impact.',
        description: d.heroDescription || 'Multisector parent company and venture building platform.',
        slug: '',
      }),
    ], { pinnedFirst: 'hero' });
  }

  /* ------------------------------------------------------------------------
     2. GLOBAL SETTINGS, EMAILS, SOCIALS & ANALYTICS INTEGRATIONS
     ------------------------------------------------------------------------ */
  function renderGlobalEditor(ws, d) {
    d.socials = (d.socials && typeof d.socials === 'object') ? d.socials : {};
    d.emailTemplates = (d.emailTemplates && typeof d.emailTemplates === 'object') ? d.emailTemplates : {};
    d.notifications = (d.notifications && typeof d.notifications === 'object') ? d.notifications : {};

    renderSectionStack(ws, d, () => [
      {
        id: 'coming_soon_switchboard',
        title: 'Coming Soon Switchboard (Quick ON / OFF)',
        shortTitle: 'Coming Soon',
        desc: 'Instantly turn Coming Soon mode ON or OFF for M-Studios, any Venture, or any website page',
        render: () => {
          const venturesList = Array.isArray((state.content.ventures || {}).items) ? state.content.ventures.items : [];

          function makeSwitchTile(title, sub, isOn, canEdit, onToggle, previewHash) {
            const statusPill = el('span', {
              className: `badge ${isOn ? 'badge-gold' : 'badge-success'}`,
              text: isOn ? 'COMING SOON' : 'LIVE',
            });
            const tile = el('div', { className: `switchboard-item${isOn ? ' is-on' : ''}` });
            const checkbox = el('input', {
              type: 'checkbox',
              checked: Boolean(isOn),
              disabled: !canEdit,
              on: {
                change: async (e) => {
                  const nextVal = e.target.checked;
                  checkbox.disabled = true;
                  try {
                    await onToggle(nextVal);
                    tile.classList.toggle('is-on', nextVal);
                    statusPill.className = `badge ${nextVal ? 'badge-gold' : 'badge-success'}`;
                    statusPill.textContent = nextVal ? 'COMING SOON' : 'LIVE';
                  } catch (err) {
                    checkbox.checked = !nextVal;
                    toast(err.message, 'danger');
                  } finally {
                    checkbox.disabled = !canEdit;
                  }
                },
              },
            });

            tile.appendChild(el('div', { className: 'switchboard-item-info' }, [
              el('strong', {}, [el('span', { text: title }), statusPill]),
              el('span', { text: sub }),
            ]));
            tile.appendChild(el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexShrink: '0' } }, [
              previewHash ? el('button', {
                type: 'button',
                className: 'btn btn-ghost btn-xs',
                text: 'Preview',
                on: { click: () => openPreviewModal(previewHash, `Preview · ${title}`) },
              }) : null,
              el('label', { className: 'switch' }, [checkbox, el('span', { className: 'switch-slider' })]),
            ]));
            return tile;
          }

          return [
            el('p', {
              className: 'field-hint',
              text: 'Every switch below saves immediately to MySQL. Turn a switch ON to show a Coming Soon screen and badge across the site; turn it OFF to bring the live page back instantly.',
            }),
            el('div', { className: 'field' }, [
              el('label', { className: 'field-label', text: 'Ventures (M1 · MX · MacHenry Foundation · M-Studios)' }),
              el('div', { className: 'switchboard-grid' }, venturesList.map((v) =>
                makeSwitchTile(
                  v.name || v.code || 'Venture',
                  `${v.sector || 'Operating Venture'} · #/ventures/${v.slug || ''}`,
                  Boolean(v.comingSoon),
                  A.canEditSection('ventures'),
                  (val) => A.quickToggleComingSoon('venture', v.slug, val),
                  `#/ventures/${v.slug || ''}`
                )
              )),
            ]),
            el('div', { className: 'field' }, [
              el('label', { className: 'field-label', text: 'Website Pages (Global ON / OFF)' }),
              el('div', { className: 'switchboard-grid' }, (A.COMING_SOON_PAGES || []).map((p) => {
                const secData = state.content[p.key] || {};
                return makeSwitchTile(
                  p.label,
                  p.route,
                  Boolean(secData.comingSoon),
                  A.canEditSection(p.key),
                  (val) => A.quickToggleComingSoon('page', p.key, val),
                  p.route
                );
              })),
            ]),
          ];
        },
      },
      {
        id: 'identity',
        title: 'Website Identity, SEO Defaults & Preloader',
        shortTitle: 'Identity',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Browser Site Title', d.siteTitle, (v) => { d.siteTitle = v; }, { maxChars: 65 }),
            textField('Header CTA Button', d.headerCtaLabel, (v) => { d.headerCtaLabel = v; }, { maxChars: 30 }),
            textareaField('Default SEO Meta Description', d.metaDescription, (v) => { d.metaDescription = v; }, { span2: true, maxChars: 160 }),
            textField('Preloader Duration (ms)', d.preloaderMinMs, (v) => { d.preloaderMinMs = v; }, { type: 'number' }),
            textField('Domain Label', d.domain, (v) => { d.domain = v; }),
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
        id: 'emails',
        title: 'Official Emails, Location & Footer',
        shortTitle: 'Emails & Footer',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('General Email', d.emailGeneral, (v) => { d.emailGeneral = v; }),
            textField('Partnerships Email', d.emailPartners, (v) => { d.emailPartners = v; }),
            textField('Careers Email', d.emailCareers, (v) => { d.emailCareers = v; }),
            textField('Headquarters Location', d.location, (v) => { d.location = v; }),
            textField('Footer Tagline', d.footerTagline, (v) => { d.footerTagline = v; }, { span2: true }),
            textareaField('Footer About Paragraph', d.footerDesc, (v) => { d.footerDesc = v; }, { span2: true }),
            textField('Copyright Line', d.footerCopyright, (v) => { d.footerCopyright = v; }, { span2: true }),
            textareaField('Legal Footer Note', d.footerLegalNote, (v) => { d.footerLegalNote = v; }, { span2: true }),
          ]),
        ],
      },
      {
        id: 'socials',
        title: 'Social Media Links',
        shortTitle: 'Socials',
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('LinkedIn URL', d.socials.linkedin ?? '', (v) => { d.socials.linkedin = v; }, { mono: true, placeholder: 'https://linkedin.com/company/macliever' }),
            textField('Instagram URL', d.socials.instagram ?? '', (v) => { d.socials.instagram = v; }, { mono: true, placeholder: 'https://instagram.com/macliever' }),
            textField('X / Twitter URL', d.socials.x ?? '', (v) => { d.socials.x = v; }, { mono: true, placeholder: 'https://x.com/macliever' }),
            textField('YouTube Channel URL', d.socials.youtube ?? '', (v) => { d.socials.youtube = v; }, { mono: true, placeholder: 'https://youtube.com/@macliever' }),
            textField('WhatsApp Channel URL', d.socials.whatsapp ?? '', (v) => { d.socials.whatsapp = v; }, { mono: true, span2: true }),
          ]),
        ],
      },
      {
        id: 'analytics_config',
        title: 'Google Analytics 4 & Search Console',
        shortTitle: 'GA4 & GSC',
        render: () => [
          el('div', { className: 'alert alert-success', text: 'First-party privacy-respecting analytics is built in and active automatically. Optionally attach GA4 and Search Console below.' }),
          el('div', { className: 'grid-2' }, [
            textField('GA4 Measurement ID', d.ga4MeasurementId ?? '', (v) => { d.ga4MeasurementId = v; }, { mono: true, placeholder: 'G-XXXXXXXXXX', hint: 'Automatically activates gtag.js on public pages when valid.' }),
            textField('Google Search Console Verification Token', d.gscVerificationMeta ?? '', (v) => { d.gscVerificationMeta = v; }, { mono: true, placeholder: 'Paste token or full <meta> tag', hint: 'Auto-extracts the verification token. Note: Google Search Console checks static HTML in index.html (already embedded for macliever.com).' }),
          ]),
        ],
      },
      {
        id: 'email_templates',
        title: 'Email Templates & Notification Preferences',
        shortTitle: 'Templates',
        render: () => [
          el('p', { className: 'field-hint', text: 'SMTP credentials are stored strictly in server environment variables (.env) and are never exposed in the browser.' }),
          el('div', { className: 'grid-2' }, [
            textField('Enquiry Acknowledgement Subject', d.emailTemplates.contactSubject ?? 'We received your enquiry — MACLIEVER', (v) => { d.emailTemplates.contactSubject = v; }, { span2: true }),
            textareaField('Enquiry Acknowledgement Template', d.emailTemplates.contactBody ?? 'Thank you for contacting MACLIEVER. Reference: {{refCode}}. Our team will review your message promptly.', (v) => { d.emailTemplates.contactBody = v; }, { span2: true }),
            textField('Newsletter Welcome Subject', d.emailTemplates.newsletterSubject ?? 'Welcome to MACLIEVER Ideas & Dispatch', (v) => { d.emailTemplates.newsletterSubject = v; }, { span2: true }),
          ]),
          toggleField('Notify Admin on New Enquiries', 'Highlight new enquiries immediately in Dashboard and Inbox badges.', d.notifications.onEnquiry !== false, (v) => { d.notifications.onEnquiry = v; }),
          toggleField('Notify Admin on Security Lockouts', 'Log and surface failed login lockout events in Activity Logs.', d.notifications.onSecurity !== false, (v) => { d.notifications.onSecurity = v; }),
        ],
      },
    ], { reorderable: false });
  }

  /* ------------------------------------------------------------------------
     3. COMMUNITY POPUP EDITOR (Live Desktop/Mobile Preview + Schedule)
     ------------------------------------------------------------------------ */
  function renderCommunityEditor(ws, d) {
    d.channels = Array.isArray(d.channels) ? d.channels : [];
    let previewMode = 'desktop';

    renderSectionStack(ws, d, () => [
      {
        id: 'preview',
        title: 'Live Popup Preview',
        shortTitle: 'Preview',
        render: () => {
          const stage = el('div', { className: 'popup-preview-stage' });
          const drawPreview = () => {
            stage.innerHTML = '';
            const mock = el('div', { className: `popup-mock${previewMode === 'mobile' ? ' is-mobile' : ''}` }, [
              d.image ? el('img', { src: A.resolveAssetUrl(d.image), alt: 'Popup banner', style: { width: '100%', height: '130px', objectFit: 'cover', display: 'block' } }) : null,
              el('div', { className: 'popup-mock-head' }, [
                el('div', { style: { fontSize: '10px', letterSpacing: '0.14em', textTransform: 'uppercase', color: '#E5BA4E', fontWeight: '700', marginBottom: '6px' }, text: d.badge || 'MACLIEVER Community' }),
                el('div', { style: { fontSize: '20px', fontWeight: '700', lineHeight: '1.2', marginBottom: '6px' }, text: d.title || 'Join the MACLIEVER Community.' }),
                el('div', { style: { fontSize: '12.5px', opacity: '0.84', lineHeight: '1.45' }, text: d.description || '' }),
              ]),
              el('div', { className: 'popup-mock-body' }, [
                el('div', { style: { padding: '8px 10px', borderRadius: '8px', background: '#FFFFFF', border: '1px solid rgba(22,38,30,0.18)', fontSize: '12px', color: '#556' }, text: 'Enter your email address to unlock channels...' }),
                ...d.channels.slice(0, 3).map((ch) => el('div', {
                  style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 11px', borderRadius: '10px', background: 'rgba(255,255,255,0.65)', border: '1px solid rgba(22,38,30,0.12)' },
                }, [
                  el('div', {}, [
                    el('strong', { style: { fontSize: '12.5px', display: 'block' }, text: ch.name || 'Channel' }),
                    el('span', { style: { fontSize: '11px', opacity: '0.72' }, text: ch.subtitle || '' }),
                  ]),
                  el('span', { style: { padding: '4px 10px', borderRadius: '99px', background: '#1B3025', color: '#FFF', fontSize: '11px', fontWeight: '700' }, text: ch.cta || 'Join' }),
                ])),
                d.ctaText ? el('div', { style: { textAlign: 'center', padding: '8px', borderRadius: '99px', background: '#1B3025', color: '#E5BA4E', fontSize: '12px', fontWeight: '700' }, text: d.ctaText }) : null,
              ]),
            ]);
            stage.appendChild(mock);
          };
          drawPreview();

          const switcher = el('div', { className: 'segmented' }, [
            el('button', {
              type: 'button', className: `seg-btn${previewMode === 'desktop' ? ' active' : ''}`, text: 'Desktop Preview',
              on: { click: () => { previewMode = 'desktop'; switcher.querySelectorAll('.seg-btn').forEach((b, i) => b.classList.toggle('active', i === 0)); drawPreview(); } },
            }),
            el('button', {
              type: 'button', className: `seg-btn${previewMode === 'mobile' ? ' active' : ''}`, text: 'Mobile Preview',
              on: { click: () => { previewMode = 'mobile'; switcher.querySelectorAll('.seg-btn').forEach((b, i) => b.classList.toggle('active', i === 1)); drawPreview(); } },
            }),
          ]);

          return [el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' } }, [
            el('span', { className: 'field-hint', text: 'Reflects your current popup copy, optional image, and channels.' }),
            switcher,
          ]), stage];
        },
      },
      {
        id: 'settings',
        title: 'Popup Copy, Schedule & Trigger Timing',
        shortTitle: 'Timing & Copy',
        render: () => [
          toggleField(
            'Enable Auto-Open Community Popup',
            'Shows on Home Page (initial visit + every configured refresh cadence). Visitors must enter a valid email to unlock channels.',
            d.autoOpen !== false,
            (v) => { d.autoOpen = v; }
          ),
          el('div', { className: 'grid-2' }, [
            textField('Trigger Delay (ms)', d.autoOpenDelayMs ?? 1600, (v) => { d.autoOpenDelayMs = v; }, { type: 'number' }),
            textField('Display Frequency (Every N Home Loads)', d.frequencyLoads ?? 3, (v) => { d.frequencyLoads = v; }, { type: 'number', hint: 'Default 3: opens on 1st load, skips 2 refreshes, opens on 3rd.' }),
            textField('Start Date (Optional Schedule)', d.startDate ?? '', (v) => { d.startDate = v; }, { type: 'date' }),
            textField('End Date (Optional Schedule)', d.endDate ?? '', (v) => { d.endDate = v; }, { type: 'date' }),
            textField('Top Badge', d.badge, (v) => { d.badge = v; }),
            textField('Channels Label', d.channelsLabel, (v) => { d.channelsLabel = v; }),
            textField('Popup Heading', d.title, (v) => { d.title = v; }, { span2: true, maxChars: 80 }),
            textareaField('Popup Description', d.description, (v) => { d.description = v; }, { span2: true, maxChars: 300 }),
            mediaField('Optional Popup Banner Image', d.image ?? '', 'community_popup_img', 'image', (v) => { d.image = v; }, { span2: true, allowEmpty: true, folder: 'Community' }),
            textField('Optional Extra CTA Text', d.ctaText ?? '', (v) => { d.ctaText = v; }),
            textField('Optional Extra CTA Link', d.ctaLink ?? '', (v) => { d.ctaLink = v; }, { mono: true }),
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
            'Drag or use arrows to reorder channels.',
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
            { draggable: true, addLabel: '+ Add Channel', itemLabel: (c, i) => `Channel ${i + 1}: ${c.name || ''}` }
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
            textField('Page Title', d.heroTitle, (v) => { d.heroTitle = v; }, { span2: true, maxChars: 90 }),
            textareaField('Page Subtitle', d.heroSubtitle, (v) => { d.heroSubtitle = v; }, { span2: true, maxChars: 300 }),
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
            'Auto-slides every 10 seconds and pauses on hover.',
            d.pillars,
            () => ({ key: 'pillar-' + Date.now(), label: 'Slide', kicker: 'SECTION', heading: 'Subtitle', body: '', practice: '' }),
            (p) => el('div', { className: 'grid-2' }, [
              textField('Tab Label', p.label, (v) => { p.label = v; }),
              textField('Kicker', p.kicker, (v) => { p.kicker = v; }),
              textField('Heading', p.heading, (v) => { p.heading = v; }, { span2: true }),
              textareaField('Body Copy', p.body, (v) => { p.body = v; }, { span2: true, large: true }),
              textareaField('In Practice (Optional)', p.practice, (v) => { p.practice = v; }, { span2: true }),
            ]),
            { draggable: true, allowDuplicate: true, addLabel: '+ Add Slide', itemLabel: (p, i) => `Slide ${String(i + 1).padStart(2, '0')}: ${p.label || ''}` }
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
            mediaField('Founder Portrait', d.founderPortraitImage, 'about_founder_portrait', 'image', (v) => { d.founderPortraitImage = v; }, { span2: true, folder: 'Leadership' }),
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
      seoSectionDef(d, { title: 'About Us | MACLIEVER', description: d.heroSubtitle, slug: 'about' }),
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
            'Drag to reorder mandates.',
            d.mandates,
            () => ({ tag: 'Mandate', title: 'New Mandate', copy: '' }),
            (m) => el('div', { className: 'grid-2' }, [
              textField('Tag', m.tag, (v) => { m.tag = v; }),
              textField('Title', m.title, (v) => { m.title = v; }),
              textareaField('Description', m.copy, (v) => { m.copy = v; }, { span2: true }),
            ]),
            { draggable: true, addLabel: '+ Add Mandate', itemLabel: (m, i) => `0${i + 1} · ${m.title || ''}` }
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
      seoSectionDef(d, { title: 'Operating Model | MACLIEVER', description: d.heroSubtitle, slug: 'operating-model' }),
    ], { pinnedFirst: 'hero' });
  }

  /* ------------------------------------------------------------------------
     6. ORGANIZATION & LEADERSHIP EDITOR (Org Chart Preview + Drag-Drop + Full Fields)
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

    d.customSections.forEach((sec, idx) => {
      if (!sec.id) sec.id = `sec-${idx + 1}`;
    });

    function buildOrgChartPreview() {
      return el('div', { className: 'org-chart-box' }, [
        el('div', { className: 'org-node' }, [
          el('span', { text: 'PARENT COMPANY · CHAIRMAN & FOUNDER' }),
          el('strong', { text: d.chairmanName || 'Chairman & Founder' }),
        ]),
        el('div', { className: 'org-connector' }),
        el('div', { className: 'org-node' }, [
          el('span', { text: 'EXECUTIVE MANAGEMENT' }),
          el('strong', { text: d.mdName || 'Managing Director' }),
        ]),
        el('div', { className: 'org-connector' }),
        el('div', { className: 'org-branch-row' }, [
          ...d.csuite.filter((x) => (x.status || 'active') !== 'hidden').map((o) => el('div', { className: 'org-node', style: { minWidth: '140px' } }, [
            el('span', { text: o.code || 'CXO' }),
            el('strong', { text: o.name || o.title }),
          ])),
          ...d.branchDirectors.filter((x) => (x.status || 'active') !== 'hidden').map((b) => el('div', { className: 'org-node', style: { minWidth: '140px' } }, [
            el('span', { text: b.branch || 'Branch' }),
            el('strong', { text: b.name || b.title }),
          ])),
        ]),
      ]);
    }

    renderSectionStack(ws, d, () => {
      const baseSections = [
        {
          id: 'hero',
          title: 'Page Header & Live Org Chart',
          shortTitle: 'Header & Chart',
          render: () => [
            buildOrgChartPreview(),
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
              textField('Position / Sub-Role', d.chairmanSubrole, (v) => { d.chairmanSubrole = v; }),
              textField('LinkedIn URL (Optional)', d.chairmanLinkedin ?? '', (v) => { d.chairmanLinkedin = v; }, { mono: true }),
              textareaField('Biography', d.chairmanBio, (v) => { d.chairmanBio = v; }, { span2: true, large: true }),
              mediaField('Portrait Image', d.chairmanPhoto, 'org_chairman_photo', 'image', (v) => { d.chairmanPhoto = v; }, { span2: true, allowEmpty: true, folder: 'Leadership' }),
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
              textField('Position / Sub-Role', d.mdSubrole, (v) => { d.mdSubrole = v; }),
              textField('Reports To', d.mdReportsTo ?? 'Chairman & Founder', (v) => { d.mdReportsTo = v; }),
              textField('LinkedIn URL (Optional)', d.mdLinkedin ?? '', (v) => { d.mdLinkedin = v; }, { mono: true, span2: true }),
              textareaField('Biography / Mandate', d.mdBio, (v) => { d.mdBio = v; }, { span2: true, large: true }),
              mediaField('Portrait Image', d.mdPhoto, 'org_md_photo', 'image', (v) => { d.mdPhoto = v; }, { span2: true, allowEmpty: true, folder: 'Leadership' }),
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
              'Executive Officers (Drag to Reorder)',
              '',
              d.csuite,
              () => ({ code: 'CXO', scope: 'Executive Office', title: 'Executive Officer', name: '', venture: 'MACLIEVER Group', reportsTo: 'Managing Director', linkedin: '', status: 'active', photo: '', bio: '' }),
              (o, idx) => el('div', { className: 'grid-2' }, [
                textField('Code', o.code, (v) => { o.code = v; }),
                textField('Department', o.scope, (v) => { o.scope = v; }),
                textField('Position / Role Title', o.title, (v) => { o.title = v; }),
                textField('Full Name', o.name, (v) => { o.name = v; }),
                textField('Venture / Group', o.venture ?? 'MACLIEVER Group', (v) => { o.venture = v; }),
                textField('Reports To', o.reportsTo ?? 'Managing Director', (v) => { o.reportsTo = v; }),
                textField('LinkedIn URL', o.linkedin ?? '', (v) => { o.linkedin = v; }, { mono: true }),
                selectField('Status', o.status || 'active', [{ value: 'active', label: 'Active (Visible)' }, { value: 'hidden', label: 'Hidden' }], (v) => { o.status = v; }),
                mediaField('Portrait Image', o.photo, `org_csuite_${idx}`, 'image', (v) => { o.photo = v; }, { span2: true, allowEmpty: true, folder: 'Leadership' }),
                textareaField('Biography / Description', o.bio, (v) => { o.bio = v; }, { span2: true }),
              ]),
              { draggable: true, allowDuplicate: true, addLabel: '+ Add Officer', itemLabel: (o) => `${o.code || 'CXO'} · ${o.name || o.title || ''}` }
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
              'Board Members (Drag to Reorder)',
              '',
              d.ebmMembers,
              () => ({ name: `Board Member ${d.ebmMembers.length + 1}`, designation: 'External Board · Trustee', role: 'Counseling and managerial advisory support.', linkedin: '', status: 'active', photo: '' }),
              (m, idx) => el('div', { className: 'grid-2' }, [
                textField('Name', m.name, (v) => { m.name = v; }),
                textField('Designation', m.designation, (v) => { m.designation = v; }),
                textField('LinkedIn URL', m.linkedin ?? '', (v) => { m.linkedin = v; }, { mono: true }),
                selectField('Status', m.status || 'active', [{ value: 'active', label: 'Active' }, { value: 'hidden', label: 'Hidden' }], (v) => { m.status = v; }),
                mediaField('Portrait Image', m.photo, `org_ebm_${idx}`, 'image', (v) => { m.photo = v; }, { span2: true, allowEmpty: true, folder: 'Leadership' }),
                textField('Role Note', m.role, (v) => { m.role = v; }, { span2: true }),
              ]),
              { draggable: true, addLabel: '+ Add Member', itemLabel: (m, i) => `0${i + 1} · ${m.name || ''}` }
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
              'Directors (Drag to Reorder)',
              '',
              d.branchDirectors,
              () => ({ branch: 'Branch', title: 'Director', name: '', ventureSlug: 'm1', linkLabel: 'Explore Venture', linkedin: '', status: 'active', photo: '', bio: '' }),
              (b, idx) => el('div', { className: 'grid-2' }, [
                textField('Branch / Department', b.branch, (v) => { b.branch = v; }),
                textField('Position Title', b.title, (v) => { b.title = v; }),
                textField('Full Name', b.name, (v) => { b.name = v; }),
                textField('Venture Slug', b.ventureSlug, (v) => { b.ventureSlug = v; }, { mono: true }),
                textField('Link Label', b.linkLabel, (v) => { b.linkLabel = v; }),
                textField('LinkedIn URL', b.linkedin ?? '', (v) => { b.linkedin = v; }, { mono: true }),
                mediaField('Portrait Image', b.photo, `org_director_${idx}`, 'image', (v) => { b.photo = v; }, { span2: true, allowEmpty: true, folder: 'Leadership' }),
                textareaField('Biography', b.bio, (v) => { b.bio = v; }, { span2: true }),
              ]),
              { draggable: true, addLabel: '+ Add Director', itemLabel: (b) => `${b.name || b.title || 'Director'} (${b.branch || ''})` }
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
                mediaField('Logo Image', p.logoImage, `org_partner_${idx}`, 'image', (v) => { p.logoImage = v; }, { span2: true, allowEmpty: true, folder: 'Partners' }),
              ]),
              { draggable: true, addLabel: '+ Add Partner', itemLabel: (p, i) => `Partner ${i + 1}: ${p.name || ''}` }
            ),
          ],
        },
      ];

      const customDefs = d.customSections.map((sec, sIdx) => {
        sec.members = Array.isArray(sec.members) ? sec.members : [];
        const customId = `custom:${sec.id}`;
        return {
          id: customId,
          title: sec.title || `Custom Section ${sIdx + 1}`,
          shortTitle: sec.title || `Custom ${sIdx + 1}`,
          badge: `Custom · ${sec.members.length}`,
          onDuplicate: () => {
            const copy = clone(sec);
            copy.id = 'sec-' + Date.now();
            copy.title = (copy.title || 'Section') + ' (Copy)';
            d.customSections.push(copy);
            const key = `custom:${copy.id}`;
            if (Array.isArray(d.sectionOrder)) {
              const idx = d.sectionOrder.indexOf(customId);
              if (idx >= 0) d.sectionOrder.splice(idx + 1, 0, key);
              else d.sectionOrder.push(key);
            }
            getOpenSectionSet('organization').add(key);
          },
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
              mediaField('Section Cover Image (Optional)', sec.coverImage, `org_custom_sec_${sIdx}`, 'image', (v) => { sec.coverImage = v; }, { span2: true, allowEmpty: true, folder: 'Leadership' }),
            ]),
            repeaterSection(
              'People in This Section',
              '',
              sec.members,
              () => ({ name: 'Full Name / Title', role: 'Role / Designation', tag: '', department: '', linkedin: '', bio: '', photo: '' }),
              (person, pIdx) => el('div', { className: 'grid-2' }, [
                textField('Full Name / Title', person.name, (v) => { person.name = v; }),
                textField('Sub-Role / Designation', person.role, (v) => { person.role = v; }),
                textField('Role Kicker (Optional)', person.tag, (v) => { person.tag = v; }),
                textField('LinkedIn URL (Optional)', person.linkedin ?? '', (v) => { person.linkedin = v; }, { mono: true }),
                mediaField('Portrait Image', person.photo, `org_custom_${sIdx}_m_${pIdx}`, 'image', (v) => { person.photo = v; }, { span2: true, allowEmpty: true, folder: 'Leadership' }),
                textareaField('Bio / Write-Up', person.bio, (v) => { person.bio = v; }, { span2: true, large: true }),
              ]),
              { draggable: true, addLabel: '+ Add Person', itemLabel: (p, i) => `Person ${i + 1}: ${p.name || ''}` }
            ),
          ],
        };
      });

      const afterMdDefs = customDefs.filter((_, idx) => (d.customSections[idx]?.placement || 'after_md') === 'after_md');
      const afterDirDefs = customDefs.filter((_, idx) => (d.customSections[idx]?.placement || 'after_md') !== 'after_md');
      return [
        ...baseSections.slice(0, 3),
        ...afterMdDefs,
        ...baseSections.slice(3, 6),
        ...afterDirDefs,
        ...baseSections.slice(6),
        seoSectionDef(d, { title: 'Organization & Governance | MACLIEVER', description: d.heroSubtitle, slug: 'organization' }),
      ];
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
              members: [{ name: 'Full Name', role: 'Official Role', tag: 'Director', bio: '', photo: '' }],
            });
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
     7. VENTURES MANAGER (Logo, Banner, Gallery, Status, Leadership, URL, SEO)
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
        shortTitle: 'Ventures',
        badge: `${d.items.length} ventures`,
        render: () => [
          repeaterSection(
            'Portfolio Ventures (Drag to Reorder)',
            'Manage M1, MX, MacHenry Foundation, M-Studios, or add new operating ventures.',
            d.items,
            () => ({
              slug: 'new-venture-' + (d.items.length + 1),
              index: String(d.items.length + 1).padStart(2, '0'),
              code: 'MV',
              name: 'New Venture',
              fullTitle: 'New Venture: Subtitle',
              sector: 'Sector Name',
              category: 'technology',
              status: 'published',
              websiteUrl: '',
              leadership: '',
              logoImage: '',
              tagline: 'Tagline',
              summary: '',
              fullDescHtml: '',
              positioning: '',
              image: '',
              imageAlt: '',
              gallery: [],
              focusAreas: [{ title: 'Core Capability', copy: 'Description' }],
              governanceNote: '',
              contactVenture: 'MACLIEVER Group',
              contactCta: 'Connect with Venture',
              seoTitle: '',
              seoDescription: '',
            }),
            (v, vIdx) => {
              v.focusAreas = Array.isArray(v.focusAreas) ? v.focusAreas : [];
              v.gallery = Array.isArray(v.gallery) ? v.gallery : [];
              const faWrap = el('div', { className: 'repeater-list' });
              const galWrap = el('div', { className: 'repeater-list' });

              function drawFocusAreas() {
                faWrap.innerHTML = '';
                v.focusAreas.forEach((fa, faIdx) => {
                  faWrap.appendChild(el('div', { className: 'repeater-item' }, [
                    el('div', { className: 'repeater-head' }, [
                      el('span', { className: 'repeater-title', text: `Focus Area ${faIdx + 1}: ${fa.title || ''}` }),
                      el('button', { type: 'button', className: 'btn btn-danger btn-xs', text: 'Remove', on: { click: () => { v.focusAreas.splice(faIdx, 1); setDirty(true); drawFocusAreas(); } } }),
                    ]),
                    el('div', { className: 'grid-2' }, [
                      textField('Title', fa.title, (val) => { fa.title = val; }),
                      textareaField('Description', fa.copy, (val) => { fa.copy = val; }),
                    ]),
                  ]));
                });
                faWrap.appendChild(el('button', { type: 'button', className: 'btn btn-secondary btn-sm', text: '+ Add Focus Area', on: { click: () => { v.focusAreas.push({ title: 'New Focus Area', copy: '' }); setDirty(true); drawFocusAreas(); } } }));
              }
              drawFocusAreas();

              function drawGallery() {
                galWrap.innerHTML = '';
                v.gallery.forEach((g, gIdx) => {
                  galWrap.appendChild(el('div', { className: 'repeater-item' }, [
                    el('div', { className: 'repeater-head' }, [
                      el('span', { className: 'repeater-title', text: `Gallery Image ${gIdx + 1}` }),
                      el('button', { type: 'button', className: 'btn btn-danger btn-xs', text: 'Remove', on: { click: () => { v.gallery.splice(gIdx, 1); setDirty(true); drawGallery(); } } }),
                    ]),
                    el('div', { className: 'grid-2' }, [
                      mediaField('Image', g.url || '', `venture_${v.slug}_gal_${gIdx}`, 'image', (val) => { g.url = val; }, { span2: true, allowEmpty: true, folder: 'Ventures' }),
                      textField('Caption', g.caption || '', (val) => { g.caption = val; }, { span2: true }),
                    ]),
                  ]));
                });
                galWrap.appendChild(el('button', { type: 'button', className: 'btn btn-secondary btn-sm', text: '+ Add Gallery Image', on: { click: () => { v.gallery.push({ url: '', caption: '' }); setDirty(true); drawGallery(); } } }));
              }
              drawGallery();

              const soonBadge = el('span', {
                className: `badge ${v.comingSoon ? 'badge-gold' : 'badge-success'}`,
                text: v.comingSoon ? 'COMING SOON ACTIVE' : 'LIVE VENTURE',
              });
              const soonFields = el('div', {
                className: 'grid-2',
                style: { display: v.comingSoon ? '' : 'none' },
              }, [
                textField('Coming Soon Headline', v.comingSoonTitle ?? '', (val) => { v.comingSoonTitle = val; }, {
                  placeholder: `${v.name || 'Venture'} is Coming Soon.`,
                  span2: true,
                }),
                textareaField('Coming Soon Message', v.comingSoonMessage ?? '', (val) => { v.comingSoonMessage = val; }, {
                  placeholder: `We are building ${v.name || 'this venture'} under the MACLIEVER Group. Launch details will be shared soon.`,
                  span2: true,
                }),
              ]);
              const soonBar = el('div', { className: `coming-soon-bar${v.comingSoon ? ' is-on' : ''}` }, [
                el('div', { className: 'coming-soon-bar-top' }, [
                  el('div', { className: 'coming-soon-bar-info' }, [
                    el('div', { className: 'coming-soon-bar-title' }, [
                      el('span', { text: `${v.name || 'Venture'} · Coming Soon Mode` }),
                      soonBadge,
                    ]),
                    el('span', {
                      className: 'coming-soon-bar-sub',
                      text: 'When ON, shows a Coming Soon badge on the Home/About Venture Ecosystem strip, Ventures Hub, Organization, Footer & Mobile menu, and displays a Coming Soon notice page when clicked.',
                    }),
                  ]),
                  el('label', { className: 'switch', title: `Toggle Coming Soon for ${v.name || 'Venture'}` }, [
                    el('input', {
                      type: 'checkbox',
                      checked: Boolean(v.comingSoon),
                      on: {
                        change: (e) => {
                          v.comingSoon = e.target.checked;
                          soonBar.classList.toggle('is-on', v.comingSoon);
                          soonBadge.className = `badge ${v.comingSoon ? 'badge-gold' : 'badge-success'}`;
                          soonBadge.textContent = v.comingSoon ? 'COMING SOON ACTIVE' : 'LIVE VENTURE';
                          soonFields.style.display = v.comingSoon ? '' : 'none';
                          setDirty(true);
                        },
                      },
                    }),
                    el('span', { className: 'switch-slider' }),
                  ]),
                ]),
                soonFields,
              ]);

              return el('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } }, [
                el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' } }, [
                  el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, [
                    el('span', { className: `badge ${(v.status || 'published') === 'published' ? 'badge-success' : 'badge-warn'}`, text: `Status: ${(v.status || 'published').toUpperCase()}` }),
                    v.comingSoon ? el('span', { className: 'badge badge-gold', text: 'Coming Soon' }) : null,
                  ]),
                  el('button', { type: 'button', className: 'btn btn-secondary btn-xs', text: `Preview ${v.name} ↗`, on: { click: () => openPreviewModal(`#/ventures/${v.slug}`, `Venture Preview · ${v.name}`) } }),
                ]),
                soonBar,
                el('div', { className: 'grid-2' }, [
                  textField('Venture Name', v.name, (val) => { v.name = val; }),
                  textField('URL Slug', v.slug, (val) => { v.slug = val; }, { mono: true }),
                  selectField('Publication Status', v.status || 'published', [
                    { value: 'published', label: 'Published (Live)' },
                    { value: 'draft', label: 'Draft (Hidden on Live Site)' },
                    { value: 'archived', label: 'Archived' },
                  ], (val) => { v.status = val; }),
                  selectField('Category', v.category || 'healthcare', [
                    { value: 'healthcare', label: 'Healthcare' },
                    { value: 'technology', label: 'Technology' },
                    { value: 'impact', label: 'Social Impact' },
                    { value: 'media', label: 'Media & Creative' },
                  ], (val) => { v.category = val; }),
                  textField('Code Badge', v.code, (val) => { v.code = val; }),
                  textField('Sector Label', v.sector, (val) => { v.sector = val; }),
                  textField('Detail Page Title', v.fullTitle, (val) => { v.fullTitle = val; }, { span2: true }),
                  textField('Venture Website URL (Optional)', v.websiteUrl ?? '', (val) => { v.websiteUrl = val; }, { mono: true, placeholder: 'https://...' }),
                  textField('Leadership / Lead Director', v.leadership ?? '', (val) => { v.leadership = val; }),
                  textField('Tagline', v.tagline, (val) => { v.tagline = val; }, { span2: true }),
                  textareaField('Short Description / Summary', v.summary, (val) => { v.summary = val; }, { span2: true }),
                  richTextField('Full Description (Optional Rich Text)', v.fullDescHtml ?? '', (val) => { v.fullDescHtml = val; }, { span2: true }),
                  textareaField('Positioning Statement', v.positioning, (val) => { v.positioning = val; }, { span2: true }),
                  mediaField('Venture Logo (Optional)', v.logoImage ?? '', `venture_logo_${v.slug || vIdx}`, 'image', (val) => { v.logoImage = val; }, { span2: true, allowEmpty: true, folder: 'Ventures' }),
                  mediaField('Banner / Cover Photograph', v.image, `venture_${v.slug || vIdx}`, 'image', (val) => { v.image = val; }, { span2: true, folder: 'Ventures' }),
                  textField('Banner Alt Text', v.imageAlt, (val) => { v.imageAlt = val; }, { span2: true }),
                  textareaField('Governance Note', v.governanceNote, (val) => { v.governanceNote = val; }, { span2: true }),
                  textField('Contact CTA Button', v.contactCta, (val) => { v.contactCta = val; }),
                  textField('Contact Routing', v.contactVenture, (val) => { v.contactVenture = val; }),
                  textField('SEO Meta Title (Optional)', v.seoTitle ?? '', (val) => { v.seoTitle = val; }, { maxChars: 60 }),
                  textField('SEO Meta Description (Optional)', v.seoDescription ?? '', (val) => { v.seoDescription = val; }, { maxChars: 160 }),
                ]),
                el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Focus Areas' }), faWrap]),
                el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Venture Gallery' }), galWrap]),
              ]);
            },
            { draggable: true, allowDuplicate: true, addLabel: '+ Add Venture', itemLabel: (v) => `${v.code || ''} · ${v.name || 'Venture'}${v.comingSoon ? ' · COMING SOON' : ''} (${v.status || 'published'})` }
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
      seoSectionDef(d, { title: 'Our Ventures | MACLIEVER', description: d.hubSubtitle, slug: 'ventures' }),
    ], { pinnedFirst: 'hero' });
  }

  /* ------------------------------------------------------------------------
     8. IMPACT MANAGEMENT (Programmes, Milestones, Reports & Verified Stats)
     ------------------------------------------------------------------------ */
  function renderImpactEditor(ws, d) {
    d.pillars = Array.isArray(d.pillars) ? d.pillars : [];
    d.programmes = Array.isArray(d.programmes) ? d.programmes : [];
    d.verifiedStats = Array.isArray(d.verifiedStats) ? d.verifiedStats : [];

    renderSectionStack(ws, d, () => [
      {
        id: 'hero',
        title: 'Impact Hero & Core Pillars',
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
            { draggable: true, addLabel: '+ Add Pillar', itemLabel: (p, i) => `0${i + 1} · ${p.title || ''}` }
          ),
        ],
      },
      {
        id: 'foundation',
        title: 'MacHenry Foundation Feature',
        shortTitle: 'Foundation',
        render: () => [
          el('div', { className: 'grid-2' }, [
            mediaField('Foundation Photo', d.foundationImage, 'impact_foundation', 'image', (v) => { d.foundationImage = v; }, { span2: true, folder: 'Impact' }),
            textField('Kicker', d.foundationKicker, (v) => { d.foundationKicker = v; }),
            textField('Heading', d.foundationTitle, (v) => { d.foundationTitle = v; }),
            textareaField('Paragraph 1', d.foundationProse1, (v) => { d.foundationProse1 = v; }, { span2: true }),
            textareaField('Paragraph 2', d.foundationProse2, (v) => { d.foundationProse2 = v; }, { span2: true }),
          ]),
        ],
      },
      {
        id: 'programmes',
        title: 'Impact Programmes, Reports & Verified Metrics',
        shortTitle: 'Programmes',
        badge: `${d.programmes.length} programmes`,
        render: () => [
          repeaterSection(
            'Impact Programmes',
            'Manage active or completed community programmes, locations, milestones, and reports.',
            d.programmes,
            () => ({ title: 'Community Programme', category: 'Education', location: 'Abuja, Nigeria', status: 'published', description: '', milestones: '', image: '', reportPdf: '' }),
            (pr, idx) => el('div', { className: 'grid-2' }, [
              textField('Programme Title', pr.title, (v) => { pr.title = v; }),
              textField('Category', pr.category, (v) => { pr.category = v; }),
              textField('Location', pr.location, (v) => { pr.location = v; }),
              selectField('Publication Status', pr.status || 'published', [
                { value: 'published', label: 'Published' },
                { value: 'draft', label: 'Draft' },
                { value: 'archived', label: 'Archived' },
              ], (v) => { pr.status = v; }),
              textareaField('Description', pr.description, (v) => { pr.description = v; }, { span2: true }),
              textareaField('Verified Milestones', pr.milestones, (v) => { pr.milestones = v; }, { span2: true }),
              mediaField('Programme Image', pr.image ?? '', `impact_prog_${idx}`, 'image', (v) => { pr.image = v; }, { span2: true, allowEmpty: true, folder: 'Impact' }),
              mediaField('Impact Report PDF (Optional)', pr.reportPdf ?? '', `impact_report_${idx}`, 'pdf', (v) => { pr.reportPdf = v; }, { span2: true, allowEmpty: true, folder: 'Documents' }),
            ]),
            { draggable: true, addLabel: '+ Add Programme', itemLabel: (p, i) => `${i + 1}. ${p.title || 'Programme'} (${p.status || 'published'})` }
          ),
          repeaterSection(
            'Verified Impact Statistics',
            'Only add figures backed by verified internal records.',
            d.verifiedStats,
            () => ({ label: 'Metric Label', value: '', verificationNote: 'Verified record reference' }),
            (st) => el('div', { className: 'grid-3' }, [
              textField('Label', st.label, (v) => { st.label = v; }),
              textField('Verified Value', st.value, (v) => { st.value = v; }),
              textField('Verification Source', st.verificationNote, (v) => { st.verificationNote = v; }),
            ]),
            { addLabel: '+ Add Verified Stat', itemLabel: (s) => `${s.label || 'Stat'}: ${s.value || '—'}` }
          ),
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
      seoSectionDef(d, { title: 'Impact & Community | MACLIEVER', description: d.heroSubtitle, slug: 'impact' }),
    ], { pinnedFirst: 'hero' });
  }

  /* ------------------------------------------------------------------------
     9. DISPATCH EDITORIAL MANAGER (Search · Filter · Sort · Pagination · Rich Text · Schedule · SEO)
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
        title: 'Editorial Dispatches & Articles',
        shortTitle: 'Articles',
        badge: `${d.stories.length} articles`,
        render: (redrawStack) => {
          const ds = state.dispatchState;
          const wrap = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px' } });

          function drawArticles() {
            wrap.innerHTML = '';
            const cats = ['all', ...Array.from(new Set(d.stories.map((s) => s.category).filter(Boolean)))];

            const toolbar = el('div', { className: 'vault-toolbar' }, [
              el('div', { className: 'input-row', style: { flex: '1', minWidth: '240px' } }, [
                el('input', {
                  type: 'search',
                  className: 'input',
                  value: ds.search,
                  placeholder: 'Search articles by title, tag, or author...',
                  on: { input: (e) => { ds.search = e.target.value; ds.page = 1; drawList(); } },
                }),
                el('select', {
                  className: 'select',
                  style: { maxWidth: '150px' },
                  on: { change: (e) => { ds.status = e.target.value; ds.page = 1; drawList(); } },
                }, [
                  ['all', 'All Statuses'],
                  ['published', 'Published'],
                  ['draft', 'Draft'],
                  ['scheduled', 'Scheduled'],
                  ['archived', 'Archived'],
                ].map(([v, l]) => { const o = el('option', { value: v, text: l }); if (v === ds.status) o.selected = true; return o; })),
                el('select', {
                  className: 'select',
                  style: { maxWidth: '150px' },
                  on: { change: (e) => { ds.category = e.target.value; ds.page = 1; drawList(); } },
                }, cats.map((c) => { const o = el('option', { value: c, text: c === 'all' ? 'All Categories' : c }); if (c === ds.category) o.selected = true; return o; })),
                el('select', {
                  className: 'select',
                  style: { maxWidth: '140px' },
                  on: { change: (e) => { ds.sort = e.target.value; drawList(); } },
                }, [
                  ['order', 'Manual Order'],
                  ['title', 'Title A–Z'],
                  ['updated', 'Recently Updated'],
                ].map(([v, l]) => { const o = el('option', { value: v, text: l }); if (v === ds.sort) o.selected = true; return o; })),
              ]),
              el('button', {
                type: 'button',
                className: 'btn btn-primary btn-sm',
                text: '+ Create Article',
                on: {
                  click: () => {
                    const nowIso = new Date().toISOString().slice(0, 10);
                    d.stories.unshift({
                      slug: 'dispatch-' + Date.now(),
                      status: 'draft',
                      category: 'Philosophy',
                      tags: '',
                      author: (state.admin && state.admin.displayName) || 'MACLIEVER Editorial',
                      readTime: '3 min read',
                      date: 'Group Dispatch',
                      publishAt: nowIso,
                      updatedAt: nowIso,
                      featuredImage: '',
                      title: 'Untitled Dispatch',
                      excerpt: '',
                      paragraphs: ['Write your article content here.'],
                      bodyHtml: '<p>Write your article content here.</p>',
                      seoTitle: '',
                      seoDescription: '',
                    });
                    ds.status = 'all';
                    ds.category = 'all';
                    ds.search = '';
                    ds.page = 1;
                    setDirty(true);
                    drawArticles();
                  },
                },
              }),
            ]);

            const listHost = el('div', { className: 'repeater-list' });
            const pagerHost = el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } });

            function drawList() {
              listHost.innerHTML = '';
              pagerHost.innerHTML = '';

              let indexed = d.stories.map((st, realIdx) => ({ st, realIdx }));
              if (ds.status !== 'all') indexed = indexed.filter(({ st }) => (st.status || 'published') === ds.status);
              if (ds.category !== 'all') indexed = indexed.filter(({ st }) => st.category === ds.category);
              if (ds.search.trim()) {
                const q = ds.search.trim().toLowerCase();
                indexed = indexed.filter(({ st }) =>
                  `${st.title || ''} ${st.tags || ''} ${st.author || ''} ${st.excerpt || ''}`.toLowerCase().includes(q)
                );
              }
              if (ds.sort === 'title') indexed.sort((a, b) => String(a.st.title || '').localeCompare(String(b.st.title || '')));
              else if (ds.sort === 'updated') indexed.sort((a, b) => String(b.st.updatedAt || '').localeCompare(String(a.st.updatedAt || '')));

              const perPage = 5;
              const totalPages = Math.max(1, Math.ceil(indexed.length / perPage));
              if (ds.page > totalPages) ds.page = totalPages;
              const slice = indexed.slice((ds.page - 1) * perPage, ds.page * perPage);

              if (!slice.length) {
                listHost.appendChild(el('div', { className: 'empty-state' }, [
                  el('strong', { text: 'No matching articles' }),
                  el('p', { text: 'Adjust your filters or click "+ Create Article" to compose a new dispatch.' }),
                ]));
                return;
              }

              slice.forEach(({ st, realIdx }) => {
                const statusVal = st.status || 'published';
                const statusCls = statusVal === 'published' ? 'badge-success' : (statusVal === 'scheduled' ? 'badge-info' : 'badge-warn');
                const initHtml = st.bodyHtml || (Array.isArray(st.paragraphs) ? st.paragraphs.map((p) => `<p>${p.replace(/</g, '&lt;')}</p>`).join('') : '');

                listHost.appendChild(el('div', { className: 'repeater-item' }, [
                  el('div', { className: 'repeater-head' }, [
                    el('div', { className: 'repeater-title-wrap' }, [
                      el('span', { className: `badge ${statusCls}`, text: statusVal.toUpperCase() }),
                      el('span', { className: 'repeater-title', text: realIdx === 0 ? `LEAD · ${st.title || 'Untitled'}` : (st.title || 'Untitled') }),
                    ]),
                    el('div', { className: 'repeater-controls' }, [
                      realIdx > 0 ? el('button', { type: 'button', className: 'btn btn-secondary btn-xs', text: '↑', on: { click: () => { [d.stories[realIdx - 1], d.stories[realIdx]] = [d.stories[realIdx], d.stories[realIdx - 1]]; setDirty(true); drawList(); } } }) : null,
                      realIdx < d.stories.length - 1 ? el('button', { type: 'button', className: 'btn btn-secondary btn-xs', text: '↓', on: { click: () => { [d.stories[realIdx + 1], d.stories[realIdx]] = [d.stories[realIdx], d.stories[realIdx + 1]]; setDirty(true); drawList(); } } }) : null,
                      el('button', { type: 'button', className: 'btn btn-secondary btn-xs', text: 'Preview', on: { click: () => openPreviewModal(`#/stories/${st.slug}`, `Dispatch Preview · ${st.title}`) } }),
                      el('button', {
                        type: 'button', className: 'btn btn-danger btn-xs', text: 'Delete',
                        on: {
                          click: () => {
                            if (!confirm(`Delete article "${st.title}"?`)) return;
                            d.stories.splice(realIdx, 1);
                            setDirty(true);
                            drawArticles();
                          },
                        },
                      }),
                    ]),
                  ]),
                  el('div', { className: 'grid-2' }, [
                    textField('Article Title', st.title, (v) => { st.title = v; st.updatedAt = new Date().toISOString().slice(0, 10); }, { span2: true, maxChars: 110 }),
                    selectField('Publication Status', statusVal, [
                      { value: 'published', label: 'Published (Live)' },
                      { value: 'draft', label: 'Draft (Hidden)' },
                      { value: 'scheduled', label: 'Scheduled (Publish on Date)' },
                      { value: 'archived', label: 'Archived' },
                    ], (v) => { st.status = v; drawList(); }),
                    textField('Publish / Schedule Date', st.publishAt ?? '', (v) => { st.publishAt = v; }, { type: 'date' }),
                    textField('Category', st.category, (v) => { st.category = v; }),
                    textField('Author', st.author ?? 'MACLIEVER Editorial', (v) => { st.author = v; }),
                    textField('Tags (comma-separated)', st.tags ?? '', (v) => { st.tags = v; }, { placeholder: 'Healthcare, Strategy, Africa' }),
                    textField('Read Time', st.readTime, (v) => { st.readTime = v; }),
                    textField('Display Date / Tag', st.date, (v) => { st.date = v; }),
                    textField('URL Slug', st.slug, (v) => { st.slug = v; }, { mono: true }),
                    mediaField('Featured Image (Optional)', st.featuredImage ?? '', `dispatch_img_${realIdx}`, 'image', (v) => { st.featuredImage = v; }, { span2: true, allowEmpty: true, folder: 'Dispatch' }),
                    textareaField('Excerpt', st.excerpt, (v) => { st.excerpt = v; }, { span2: true, maxChars: 240 }),
                    richTextField('Article Body (Rich Text)', initHtml, (html) => {
                      st.bodyHtml = html;
                      st.updatedAt = new Date().toISOString().slice(0, 10);
                      // Keep plain paragraphs synced for backwards compatibility
                      const tmp = document.createElement('div');
                      tmp.innerHTML = html;
                      const ps = Array.from(tmp.querySelectorAll('p, h2, h3, blockquote, li')).map((n) => n.textContent.trim()).filter(Boolean);
                      st.paragraphs = ps.length ? ps : [tmp.textContent.trim()].filter(Boolean);
                    }, { span2: true }),
                    textField('SEO Meta Title', st.seoTitle ?? '', (v) => { st.seoTitle = v; }, { maxChars: 60 }),
                    textField('SEO Meta Description', st.seoDescription ?? '', (v) => { st.seoDescription = v; }, { maxChars: 160 }),
                  ]),
                ]));
              });

              if (totalPages > 1) {
                pagerHost.appendChild(el('span', { className: 'field-hint', text: `Page ${ds.page} of ${totalPages} (${indexed.length} matching articles)` }));
                pagerHost.appendChild(el('div', { style: { display: 'flex', gap: '6px' } }, [
                  el('button', { type: 'button', className: 'btn btn-secondary btn-xs', text: '← Prev', disabled: ds.page <= 1, on: { click: () => { ds.page--; drawList(); } } }),
                  el('button', { type: 'button', className: 'btn btn-secondary btn-xs', text: 'Next →', disabled: ds.page >= totalPages, on: { click: () => { ds.page++; drawList(); } } }),
                ]));
              }
            }

            wrap.appendChild(toolbar);
            wrap.appendChild(listHost);
            wrap.appendChild(pagerHost);
            drawList();
          }
          drawArticles();
          return [wrap];
        },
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
      seoSectionDef(d, { title: 'Ideas & Dispatch | MACLIEVER', description: d.heroSubtitle, slug: 'stories' }),
    ], { pinnedFirst: 'hero' });
  }

  /* ------------------------------------------------------------------------
     10. PARTNERSHIPS & CAREERS + INTEGRATED PARTNERSHIP ENQUIRIES QUEUE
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
        title: 'Partnership Pathways & Opportunities',
        shortTitle: 'Partnerships',
        badge: `${d.tracks.length} tracks`,
        render: () => [
          el('div', { className: 'grid-2' }, [
            textField('Kicker', d.tracksKicker, (v) => { d.tracksKicker = v; }),
            textField('Title', d.tracksTitle, (v) => { d.tracksTitle = v; }),
          ]),
          repeaterSection(
            'Partnership Tracks (Drag to Reorder)',
            '',
            d.tracks,
            () => ({ kicker: 'Track', title: 'New Track', desc: '', presetType: 'Partnership', presetVenture: 'MACLIEVER Group', cta: 'Start a Conversation' }),
            (t) => el('div', { className: 'grid-2' }, [
              textField('Kicker / Category', t.kicker, (v) => { t.kicker = v; }),
              textField('Title', t.title, (v) => { t.title = v; }),
              textareaField('Description', t.desc, (v) => { t.desc = v; }, { span2: true }),
              textField('CTA Label', t.cta, (v) => { t.cta = v; }),
              textField('Enquiry Preset Type', t.presetType, (v) => { t.presetType = v; }),
              textField('Related Venture', t.presetVenture, (v) => { t.presetVenture = v; }),
            ]),
            { draggable: true, allowDuplicate: true, addLabel: '+ Add Track', itemLabel: (t, i) => `Track ${i + 1}: ${t.title || ''}` }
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
              textField('Venture / Code', c.code, (v) => { c.code = v; }),
              textField('Title', c.title, (v) => { c.title = v; }),
              textareaField('Description', c.copy, (v) => { c.copy = v; }, { span2: true }),
            ]),
            { draggable: true, addLabel: '+ Add Career Track', itemLabel: (c) => `${c.code || ''} · ${c.title || ''}` }
          ),
        ],
      },
      {
        id: 'enquiries_queue',
        title: 'Partnership & Venture Enquiries Queue',
        shortTitle: 'Enquiries',
        hideable: false,
        pinnedBottom: true,
        render: () => {
          const box = el('div', { className: 'timeline-list' });
          if (!hasPerm('inbox')) {
            box.appendChild(el('p', { className: 'field-hint', text: 'Your role does not have Inbox access.' }));
            return [box];
          }
          const relevant = state.submissions.filter((s) => s.kind === 'contact' && !s.isArchived);
          if (!relevant.length) {
            box.appendChild(el('div', { className: 'empty-state' }, [
              el('strong', { text: 'No active partnership or venture enquiries yet' }),
              el('p', { text: 'Submissions sent via the public Contact or Partnerships forms appear here automatically.' }),
            ]));
          } else {
            relevant.slice(0, 12).forEach((item) => {
              const sd = item.data || {};
              const statusSel = el('select', {
                className: 'select',
                style: { minHeight: '30px', padding: '4px 8px', width: '135px', fontSize: '12px' },
                on: {
                  change: async (e) => {
                    try {
                      await apiFetch('submissions.php', { method: 'PATCH', body: { id: item.id, status: e.target.value, isRead: true } });
                      item.status = e.target.value;
                      item.isRead = true;
                      toast(`Status updated to ${e.target.value}`);
                    } catch (err) { toast(err.message, 'danger'); }
                  },
                },
              }, ['new', 'reviewed', 'in_progress', 'completed', 'rejected'].map((st) => {
                const o = el('option', { value: st, text: st.replace('_', ' ').toUpperCase() });
                if ((item.status || 'new') === st) o.selected = true;
                return o;
              }));
              box.appendChild(el('div', { className: 'timeline-row' }, [
                el('div', {}, [
                  el('strong', { text: `${sd.name || sd.email || 'Enquiry'} ${item.refCode ? '· ' + item.refCode : ''}` }),
                  el('small', { text: `${sd.type || 'Partnership'} · ${sd.venture || 'MACLIEVER'} · ${sd.org || sd.email || ''}` }),
                ]),
                el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, [
                  statusSel,
                  el('button', {
                    type: 'button', className: 'btn btn-secondary btn-xs', text: 'Inspect',
                    on: { click: () => { state.inboxState.selectedId = item.id; A.openTab('inbox'); } },
                  }),
                ]),
              ]));
            });
          }
          return [box];
        },
      },
      seoSectionDef(d, { title: 'Partnerships & Careers | MACLIEVER', description: d.heroSubtitle, slug: 'partnerships' }),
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
            textField('Official Phone Number', d.phone ?? '', (v) => { d.phone = v; }, { span2: true, placeholder: 'e.g. +234 800 000 0000' }),
            textareaField('Enquiry Routing Note', d.routingNote, (v) => { d.routingNote = v; }, { span2: true }),
          ]),
        ],
      },
      {
        id: 'map',
        title: 'Location Map (Commerce Plaza)',
        shortTitle: 'Map',
        render: () => [
          toggleField('Show Map on Contact Page', 'Toggle embedded location map visibility.', d.mapEnabled !== false, (v) => { d.mapEnabled = v; }),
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
      seoSectionDef(d, { title: 'Contact | MACLIEVER', description: d.heroSubtitle, slug: 'contact' }),
    ], { pinnedFirst: 'hero' });
  }

  A.editors = {
    home: renderHomeEditor,
    global: renderGlobalEditor,
    community: renderCommunityEditor,
    about: renderAboutEditor,
    operating_model: renderOperatingModelEditor,
    organization: renderOrganizationEditor,
    ventures: renderVenturesEditor,
    impact: renderImpactEditor,
    dispatch: renderDispatchEditor,
    partnerships: renderPartnershipsEditor,
    contact: renderContactEditor,
  };
})();
