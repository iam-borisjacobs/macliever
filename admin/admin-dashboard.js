/* ==========================================================================
   MACLIEVER Admin — Overview Dashboard & Website Analytics (100% Real Data)
   Pure Zero-Dependency SVG Charts · Date Range Filters · GA4/GSC Setup State
   ========================================================================== */
(function () {
  'use strict';

  const A = window.MACLIEVER_ADMIN;
  const { state, el, makeIcon, apiFetch, card, hasPerm } = A;

  function fmtNum(n) {
    return Number(n || 0).toLocaleString();
  }

  function deltaChip(delta, suffix = 'vs prev') {
    const val = Number(delta || 0);
    const cls = val > 0 ? 'up' : (val < 0 ? 'down' : 'flat');
    const arrow = val > 0 ? '↑' : (val < 0 ? '↓' : '•');
    return el('span', { className: `kpi-trend ${cls}`, text: `${arrow} ${Math.abs(val)}% ${suffix}` });
  }

  /* ========================================================================
     Pure-SVG Responsive Charts (Zero External Libraries, Strict-CSP Safe)
     ======================================================================== */

  function svgLineChart(series, lines, height = 190) {
    const W = 560;
    const H = height;
    const padL = 36;
    const padR = 14;
    const padT = 16;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const allVals = [];
    series.forEach((pt) => lines.forEach((l) => allVals.push(Number(pt[l.key] || 0))));
    const maxVal = Math.max(4, ...allVals);
    const stepX = series.length > 1 ? (plotW / (series.length - 1)) : plotW;

    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'chart-svg');

    // Horizontal grid lines & Y axis labels
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4;
      const val = Math.round(maxVal - (maxVal * i) / 4);
      const gl = document.createElementNS(ns, 'line');
      gl.setAttribute('x1', String(padL));
      gl.setAttribute('x2', String(W - padR));
      gl.setAttribute('y1', String(y));
      gl.setAttribute('y2', String(y));
      gl.setAttribute('stroke', 'currentColor');
      gl.setAttribute('stroke-opacity', '0.12');
      gl.setAttribute('stroke-dasharray', i === 4 ? '' : '3 3');
      svg.appendChild(gl);

      const lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', String(padL - 8));
      lbl.setAttribute('y', String(y + 4));
      lbl.setAttribute('text-anchor', 'end');
      lbl.setAttribute('font-size', '10');
      lbl.setAttribute('fill', 'currentColor');
      lbl.setAttribute('opacity', '0.55');
      lbl.textContent = String(val);
      svg.appendChild(lbl);
    }

    // Series areas & lines
    lines.forEach((l) => {
      if (!series.length) return;
      const pts = series.map((pt, idx) => {
        const x = series.length === 1 ? (padL + plotW / 2) : (padL + idx * stepX);
        const y = padT + plotH - (Number(pt[l.key] || 0) / maxVal) * plotH;
        return [x, y, pt];
      });

      if (l.fill) {
        const dArea = `M ${pts[0][0]} ${padT + plotH} ` +
          pts.map(([x, y]) => `L ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ') +
          ` L ${pts[pts.length - 1][0]} ${padT + plotH} Z`;
        const area = document.createElementNS(ns, 'path');
        area.setAttribute('d', dArea);
        area.setAttribute('fill', l.color);
        area.setAttribute('fill-opacity', '0.14');
        svg.appendChild(area);
      }

      const dLine = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', dLine);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', l.color);
      path.setAttribute('stroke-width', '2.4');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(path);

      if (pts.length <= 31) {
        pts.forEach(([x, y, pt]) => {
          const dot = document.createElementNS(ns, 'circle');
          dot.setAttribute('cx', x.toFixed(1));
          dot.setAttribute('cy', y.toFixed(1));
          dot.setAttribute('r', '3');
          dot.setAttribute('fill', l.color);
          const title = document.createElementNS(ns, 'title');
          title.textContent = `${pt.label}: ${pt[l.key] || 0} ${l.label}`;
          dot.appendChild(title);
          svg.appendChild(dot);
        });
      }
    });

    // X-axis tick labels (up to 6 evenly spaced)
    const tickCount = Math.min(6, series.length);
    for (let t = 0; t < tickCount; t++) {
      const idx = tickCount === 1 ? 0 : Math.round((t * (series.length - 1)) / (tickCount - 1));
      const x = series.length === 1 ? (padL + plotW / 2) : (padL + idx * stepX);
      const lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', x.toFixed(1));
      lbl.setAttribute('y', String(H - 6));
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('font-size', '10');
      lbl.setAttribute('fill', 'currentColor');
      lbl.setAttribute('opacity', '0.58');
      lbl.textContent = series[idx].label;
      svg.appendChild(lbl);
    }

    return svg;
  }

  function svgBarChart(series, key, color, label, height = 165) {
    const W = 520;
    const H = height;
    const padL = 32;
    const padR = 10;
    const padT = 14;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const maxVal = Math.max(4, ...series.map((p) => Number(p[key] || 0)));

    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'chart-svg');

    for (let i = 0; i <= 3; i++) {
      const y = padT + (plotH * i) / 3;
      const val = Math.round(maxVal - (maxVal * i) / 3);
      const gl = document.createElementNS(ns, 'line');
      gl.setAttribute('x1', String(padL));
      gl.setAttribute('x2', String(W - padR));
      gl.setAttribute('y1', String(y));
      gl.setAttribute('y2', String(y));
      gl.setAttribute('stroke', 'currentColor');
      gl.setAttribute('stroke-opacity', '0.11');
      svg.appendChild(gl);
      const lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', String(padL - 6));
      lbl.setAttribute('y', String(y + 4));
      lbl.setAttribute('text-anchor', 'end');
      lbl.setAttribute('font-size', '10');
      lbl.setAttribute('fill', 'currentColor');
      lbl.setAttribute('opacity', '0.55');
      lbl.textContent = String(val);
      svg.appendChild(lbl);
    }

    const n = Math.max(1, series.length);
    const slotW = plotW / n;
    const barW = Math.max(3, Math.min(26, slotW * 0.62));

    series.forEach((pt, idx) => {
      const v = Number(pt[key] || 0);
      const bh = (v / maxVal) * plotH;
      const x = padL + idx * slotW + (slotW - barW) / 2;
      const y = padT + plotH - bh;
      const rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', x.toFixed(1));
      rect.setAttribute('y', y.toFixed(1));
      rect.setAttribute('width', barW.toFixed(1));
      rect.setAttribute('height', Math.max(1, bh).toFixed(1));
      rect.setAttribute('rx', '3');
      rect.setAttribute('fill', color);
      rect.setAttribute('fill-opacity', v > 0 ? '0.9' : '0.18');
      const title = document.createElementNS(ns, 'title');
      title.textContent = `${pt.label}: ${v} ${label}`;
      rect.appendChild(title);
      svg.appendChild(rect);
    });

    const tickCount = Math.min(5, series.length);
    for (let t = 0; t < tickCount; t++) {
      const idx = tickCount === 1 ? 0 : Math.round((t * (series.length - 1)) / (tickCount - 1));
      const x = padL + idx * slotW + slotW / 2;
      const lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', x.toFixed(1));
      lbl.setAttribute('y', String(H - 6));
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('font-size', '10');
      lbl.setAttribute('fill', 'currentColor');
      lbl.setAttribute('opacity', '0.58');
      lbl.textContent = series[idx].label;
      svg.appendChild(lbl);
    }

    return svg;
  }

  function donutWidget(items, labelKey, valKey, emptyMsg) {
    const palette = ['#E5BA4E', '#4ADE80', '#60A5FA', '#C084FC', '#F97316', '#94A3B8'];
    const total = items.reduce((sum, x) => sum + Number(x[valKey] || 0), 0);
    if (!items.length || total === 0) {
      return el('div', { className: 'empty-state' }, [
        el('strong', { text: 'No recorded data in this period' }),
        el('p', { text: emptyMsg }),
      ]);
    }

    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '132');
    svg.setAttribute('height', '132');
    svg.setAttribute('viewBox', '0 0 132 132');
    const r = 46;
    const circ = 2 * Math.PI * r;
    let offset = 0;

    items.forEach((it, idx) => {
      const frac = Number(it[valKey] || 0) / total;
      const dash = frac * circ;
      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', '66');
      c.setAttribute('cy', '66');
      c.setAttribute('r', String(r));
      c.setAttribute('fill', 'none');
      c.setAttribute('stroke', palette[idx % palette.length]);
      c.setAttribute('stroke-width', '18');
      c.setAttribute('stroke-dasharray', `${dash.toFixed(2)} ${(circ - dash).toFixed(2)}`);
      c.setAttribute('stroke-dashoffset', (-offset).toFixed(2));
      c.setAttribute('transform', 'rotate(-90 66 66)');
      svg.appendChild(c);
      offset += dash;
    });

    const centerTxt = document.createElementNS(ns, 'text');
    centerTxt.setAttribute('x', '66');
    centerTxt.setAttribute('y', '70');
    centerTxt.setAttribute('text-anchor', 'middle');
    centerTxt.setAttribute('font-size', '18');
    centerTxt.setAttribute('font-weight', '800');
    centerTxt.setAttribute('fill', 'currentColor');
    centerTxt.textContent = fmtNum(total);
    svg.appendChild(centerTxt);

    const list = el('div', { className: 'donut-list' }, items.map((it, idx) => {
      const v = Number(it[valKey] || 0);
      const pct = Math.round((v / total) * 100);
      return el('div', {}, [
        el('div', { className: 'donut-row' }, [
          el('span', {}, [
            el('span', { className: 'legend-dot', style: { background: palette[idx % palette.length] } }),
            String(it[labelKey] || 'Unknown'),
          ]),
          el('strong', { text: `${fmtNum(v)} (${pct}%)` }),
        ]),
        el('div', { className: 'donut-bar-track' }, [
          el('div', { className: 'donut-bar-fill', style: { width: `${pct}%`, background: palette[idx % palette.length] } }),
        ]),
      ]);
    }));

    return el('div', { className: 'donut-wrap' }, [svg, list]);
  }

  /* ========================================================================
     Shared Date Filter Toolbar & Data Loader
     ======================================================================== */

  async function fetchAnalyticsData() {
    const qs = new URLSearchParams({ range: state.analyticsRange || '30d' });
    if (state.analyticsRange === 'custom' && state.analyticsFrom && state.analyticsTo) {
      qs.set('from', state.analyticsFrom);
      qs.set('to', state.analyticsTo);
    }
    const res = await apiFetch(`analytics.php?${qs.toString()}`);
    state.analytics = res;
    return res;
  }

  function dateRangeBar(onReload) {
    const presets = [
      ['today', 'Today'],
      ['7d', 'Last 7 Days'],
      ['30d', 'Last 30 Days'],
      ['90d', 'Last 90 Days'],
      ['month', 'This Month'],
      ['custom', 'Custom'],
    ];

    const fromInp = el('input', {
      type: 'date',
      className: 'input',
      value: state.analyticsFrom || (state.analytics ? state.analytics.from : ''),
      on: { change: (e) => { state.analyticsFrom = e.target.value; } },
    });
    const toInp = el('input', {
      type: 'date',
      className: 'input',
      value: state.analyticsTo || (state.analytics ? state.analytics.to : ''),
      on: { change: (e) => { state.analyticsTo = e.target.value; } },
    });
    const customWrap = el('div', {
      className: 'custom-date-row',
      hidden: state.analyticsRange !== 'custom',
    }, [
      fromInp,
      el('span', { className: 'field-hint', text: 'to' }),
      toInp,
      el('button', {
        type: 'button',
        className: 'btn btn-primary btn-xs',
        text: 'Apply',
        on: {
          click: () => {
            state.analyticsRange = 'custom';
            state.analyticsFrom = fromInp.value;
            state.analyticsTo = toInp.value;
            onReload();
          },
        },
      }),
    ]);

    const pills = el('div', { className: 'dash-date-pills' }, presets.map(([id, label]) => el('button', {
      type: 'button',
      className: `date-pill${state.analyticsRange === id ? ' active' : ''}`,
      text: label,
      on: {
        click: () => {
          state.analyticsRange = id;
          if (id === 'custom') {
            customWrap.hidden = false;
          } else {
            onReload();
          }
        },
      },
    })));

    const periodInfo = state.analytics
      ? el('span', { className: 'badge badge-gold', text: `${state.analytics.from} → ${state.analytics.to}` })
      : null;

    return el('div', { className: 'dash-toolbar' }, [
      pills,
      el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } }, [customWrap, periodInfo]),
    ]);
  }

  /* ========================================================================
     1. ADMIN OVERVIEW DASHBOARD
     ======================================================================== */

  async function renderDashboardPage(ws) {
    ws.appendChild(el('p', { className: 'field-hint', text: 'Loading live overview metrics...' }));
    let data;
    try {
      data = await fetchAnalyticsData();
    } catch (err) {
      ws.innerHTML = '';
      ws.appendChild(el('div', { className: 'alert alert-danger', text: err.message }));
      return;
    }
    ws.innerHTML = '';

    const reload = () => renderDashboardPage(ws);
    ws.appendChild(dateRangeBar(reload));

    // Honest status banner when no public traffic events have been recorded yet
    if (!data.analyticsState.hasFirstPartyData) {
      ws.appendChild(el('div', { className: 'alert alert-warn', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' } }, [
        el('div', {}, [
          el('strong', { text: 'First-Party Analytics Active · Awaiting Live Visits — ' }),
          el('span', { text: 'Zero synthetic stats are shown. Visit your public site pages to start recording real visitor, page view, referrer, and device analytics immediately.' }),
        ]),
        el('div', { style: { display: 'flex', gap: '8px' } }, [
          el('a', { href: '../', target: '_blank', rel: 'noopener', className: 'btn btn-secondary btn-xs', text: 'Open Live Site ↗' }),
          hasPerm('settings') ? el('button', { type: 'button', className: 'btn btn-primary btn-xs', text: 'Configure GA4 / GSC', on: { click: () => A.openTab('global') } }) : null,
        ]),
      ]));
    }

    // 9 KPI Cards (click-through navigation)
    const k = data.kpis;
    const kpiDefs = [
      { label: 'Total Visitors', value: fmtNum(k.totalVisitors.value), icon: 'users', foot: deltaChip(k.totalVisitors.delta), sub: `Prev: ${fmtNum(k.totalVisitors.prev)}`, tab: 'analytics' },
      { label: 'Unique Visitors', value: fmtNum(k.uniqueVisitors.value), icon: 'globe', foot: deltaChip(k.uniqueVisitors.delta), sub: `Prev: ${fmtNum(k.uniqueVisitors.prev)}`, tab: 'analytics' },
      { label: 'Page Views', value: fmtNum(k.pageViews.value), icon: 'chart', foot: deltaChip(k.pageViews.delta), sub: `Prev: ${fmtNum(k.pageViews.prev)}`, tab: 'analytics' },
      { label: 'Published Pages', value: fmtNum(k.publishedPages.value), icon: 'home', foot: el('span', { className: 'badge badge-success', text: 'All Live' }), sub: 'Core site routes', tab: 'home' },
      { label: 'Published Articles', value: fmtNum(k.publishedArticles.value), icon: 'file', foot: el('span', { className: 'badge', text: `${k.publishedArticles.total} total` }), sub: 'Ideas & Dispatch', tab: 'dispatch' },
      { label: 'Total Ventures', value: fmtNum(k.totalVentures.value), icon: 'grid', foot: el('span', { className: 'badge badge-gold', text: `${k.totalVentures.total} configured` }), sub: 'Operating arms', tab: 'ventures' },
      { label: 'Total Enquiries', value: fmtNum(k.totalEnquiries.value), icon: 'briefcase', foot: deltaChip(k.totalEnquiries.delta, 'period'), sub: `${k.totalEnquiries.period} in range`, tab: 'inbox' },
      { label: 'Newsletter & Community', value: fmtNum(k.newsletterSubscribers.value), icon: 'bell', foot: deltaChip(k.newsletterSubscribers.delta, 'period'), sub: `${k.newsletterSubscribers.period} in range`, tab: 'inbox' },
      { label: 'Unread Messages', value: fmtNum(k.unreadMessages.value), icon: 'mail', foot: el('span', { className: `badge ${k.unreadMessages.value > 0 ? 'badge-danger' : 'badge-success'}`, text: k.unreadMessages.value > 0 ? 'Needs Review' : 'All Caught Up' }), sub: 'Encrypted Inbox', tab: 'inbox' },
    ];

    const kpiGrid = el('div', { className: 'kpi-grid' }, kpiDefs.map((item) => el('button', {
      type: 'button',
      className: 'kpi-card',
      on: { click: () => A.openTab(item.tab) },
    }, [
      el('div', { className: 'kpi-top' }, [
        el('span', { className: 'kpi-label', text: item.label }),
        el('span', { className: 'kpi-icon' }, [makeIcon(item.icon, 16, '')]),
      ]),
      el('div', { className: 'kpi-value', text: item.value }),
      el('div', { className: 'kpi-foot' }, [item.foot, el('span', { text: item.sub })]),
    ])));
    ws.appendChild(kpiGrid);

    // Quick Actions
    const quickDefs = [
      { label: 'Edit Homepage', icon: 'home', perm: 'pages', fn: () => A.openTab('home') },
      { label: 'Create Dispatch Article', icon: 'file', perm: 'dispatch', fn: () => A.openTab('dispatch') },
      { label: 'Manage Ventures', icon: 'grid', perm: 'ventures', fn: () => A.openTab('ventures') },
      { label: 'Coming Soon Controls', icon: 'sliders', perm: 'settings', fn: () => { A.getOpenSectionSet('global', 'coming_soon_switchboard').add('coming_soon_switchboard'); A.openTab('global'); } },
      { label: 'View Inbox', icon: 'mail', perm: 'inbox', fn: () => A.openTab('inbox') },
      { label: 'Upload Media', icon: 'image', perm: 'media', fn: () => A.openTab('vault') },
      { label: 'Manage Enquiries', icon: 'briefcase', perm: 'partnerships', fn: () => A.openTab('partnerships') },
    ].filter((q) => hasPerm(q.perm));

    if (quickDefs.length) {
      ws.appendChild(card('Quick Actions', 'Jump straight into common management workflows.', [
        el('div', { className: 'quick-actions-grid' }, quickDefs.map((q) => el('button', {
          type: 'button',
          className: 'quick-action-btn',
          on: { click: q.fn },
        }, [
          el('span', { className: 'quick-action-icon' }, [makeIcon(q.icon, 15, '')]),
          el('span', { text: q.label }),
        ]))),
      ]));
    }

    // Dashboard Charts (Traffic Overview, Visitor Growth, Page Views, Enquiry & Subscriber Growth, Sources, Devices)
    const series = data.series || [];
    ws.appendChild(el('div', { className: 'charts-grid' }, [
      card('Website Traffic Overview', 'Visitors & page views recorded by first-party tracker.', [
        el('div', { className: 'chart-legend' }, [
          el('span', {}, [el('span', { className: 'legend-dot', style: { background: '#E5BA4E' } }), 'Page Views']),
          el('span', {}, [el('span', { className: 'legend-dot', style: { background: '#4ADE80' } }), 'Visitors']),
        ]),
        svgLineChart(series, [
          { key: 'views', label: 'views', color: '#E5BA4E', fill: true },
          { key: 'visitors', label: 'visitors', color: '#4ADE80', fill: false },
        ]),
      ]),
      card('Visitor & Unique Growth', 'Daily unique visitors vs total sessions.', [
        el('div', { className: 'chart-legend' }, [
          el('span', {}, [el('span', { className: 'legend-dot', style: { background: '#60A5FA' } }), 'Unique Visitors']),
          el('span', {}, [el('span', { className: 'legend-dot', style: { background: '#4ADE80' } }), 'Sessions']),
        ]),
        svgLineChart(series, [
          { key: 'unique', label: 'unique', color: '#60A5FA', fill: true },
          { key: 'visitors', label: 'sessions', color: '#4ADE80', fill: false },
        ]),
      ]),
      card('Enquiry Growth', 'Contact & partnership enquiries over selected period.', [
        svgBarChart(series, 'enquiries', '#E5BA4E', 'enquiries'),
      ]),
      card('Newsletter & Community Growth', 'New subscribers and community joins over selected period.', [
        svgBarChart(series, 'subscribers', '#4ADE80', 'subscribers'),
      ]),
      card('Traffic Sources', 'Referring domains sending visitors to MACLIEVER.', [
        donutWidget(data.sources || [], 'source', 'visits', 'Referrer sources appear automatically as live visitors arrive.'),
      ]),
      card('Device Distribution', 'Desktop, tablet, and mobile breakdown.', [
        donutWidget(data.devices || [], 'device', 'visits', 'Device breakdown populates automatically from live website visits.'),
      ]),
    ]));

    // Operational Panels: Recent Enquiries/Messages, Recent Activity, Recently Edited Pages, Recently Published Articles
    const recentEnqNodes = (data.recentEnquiries || []).length
      ? el('div', { className: 'timeline-list' }, data.recentEnquiries.map((e) => el('div', { className: 'timeline-row' }, [
          el('div', {}, [
            el('strong', { text: `${e.name || e.email} ${e.refCode ? '· ' + e.refCode : ''}` }),
            el('small', { text: `${e.type || 'Enquiry'} · ${e.venture || 'MACLIEVER'} · ${e.excerpt || ''}` }),
          ]),
          el('span', { className: `badge ${e.isRead ? '' : 'badge-gold'}`, text: e.status || 'new' }),
        ])))
      : el('p', { className: 'field-hint', text: 'No contact enquiries received yet.' });

    const recentActNodes = (data.recentActivities || []).length
      ? el('div', { className: 'timeline-list' }, data.recentActivities.slice(0, 7).map((l) => el('div', { className: 'timeline-row' }, [
          el('div', {}, [
            el('strong', { text: `${l.event_type} · ${l.actor || 'system'}` }),
            el('small', { text: l.details || '' }),
          ]),
          el('small', { className: 'input-mono', text: (l.created_at || '').slice(5, 16) }),
        ])))
      : el('p', { className: 'field-hint', text: 'No admin activities recorded yet.' });

    const recentPagesNodes = el('div', { className: 'timeline-list' }, (data.recentPages || []).map((p) => el('div', { className: 'timeline-row' }, [
      el('div', {}, [
        el('strong', { text: A.findTabMeta ? A.findTabMeta(p.sectionKey).label : p.sectionKey }),
        el('small', { text: `Updated by ${p.updatedBy} · ${p.updatedAt}` }),
      ]),
      el('button', { type: 'button', className: 'btn btn-secondary btn-xs', text: 'Edit', on: { click: () => A.openTab(p.sectionKey) } }),
    ])));

    const recentArtNodes = el('div', { className: 'timeline-list' }, (data.recentArticles || []).map((a) => el('div', { className: 'timeline-row' }, [
      el('div', {}, [
        el('strong', { text: a.title }),
        el('small', { text: `${a.category} · ${a.author} · ${a.date}` }),
      ]),
      el('span', { className: `badge ${a.status === 'published' ? 'badge-success' : 'badge-warn'}`, text: a.status }),
    ])));

    ws.appendChild(el('div', { className: 'charts-grid' }, [
      card('Recent Enquiries', 'Latest encrypted contact & partnership submissions.', [recentEnqNodes],
        hasPerm('inbox') ? el('button', { type: 'button', className: 'btn btn-secondary btn-xs', text: 'Open Inbox →', on: { click: () => A.openTab('inbox') } }) : null
      ),
      card('Recent Admin Activities', 'Live audit log of logins, saves, uploads, and changes.', [recentActNodes],
        hasPerm('activity') ? el('button', { type: 'button', className: 'btn btn-secondary btn-xs', text: 'Full Log →', on: { click: () => A.openTab('activity') } }) : null
      ),
      card('Recently Edited Pages', 'Latest database updates across CMS sections.', [recentPagesNodes]),
      card('Published Dispatch Articles', 'Current editorial articles in Ideas & Dispatch.', [recentArtNodes],
        hasPerm('dispatch') ? el('button', { type: 'button', className: 'btn btn-secondary btn-xs', text: 'Manage Dispatch →', on: { click: () => A.openTab('dispatch') } }) : null
      ),
    ]));

    // Website & System Health Status
    const st = data.status || {};
    ws.appendChild(card('Website & Platform Status', 'Live runtime, database, encryption, and integration health.', [
      el('div', { className: 'status-pills' }, [
        el('div', { className: 'status-item' }, [el('span', { text: 'Database' }), el('strong', { style: { color: 'var(--success)' }, text: `● ${st.database || 'Connected'}` })]),
        el('div', { className: 'status-item' }, [el('span', { text: 'Encryption' }), el('strong', { text: st.encryption || 'AES-256-GCM' })]),
        el('div', { className: 'status-item' }, [el('span', { text: 'Environment' }), el('strong', { text: `${st.environment || 'local'} · ${st.https ? 'HTTPS' : 'HTTP'}` })]),
        el('div', { className: 'status-item' }, [el('span', { text: 'Media Vault' }), el('strong', { text: `${fmtNum(st.mediaAssets)} encrypted files` })]),
        el('div', { className: 'status-item' }, [el('span', { text: 'Revisions' }), el('strong', { text: `${fmtNum(st.revisions)} snapshots` })]),
        el('div', { className: 'status-item' }, [el('span', { text: 'GA4 Integration' }), el('strong', { text: data.analyticsState.ga4Configured ? `Connected (${data.analyticsState.ga4MeasurementId})` : 'Not Configured' })]),
      ]),
    ]));
  }

  /* ========================================================================
     2. DEDICATED WEBSITE ANALYTICS PAGE
     ======================================================================== */

  async function renderAnalyticsPage(ws) {
    ws.appendChild(el('p', { className: 'field-hint', text: 'Loading website analytics...' }));
    let data;
    try {
      data = await fetchAnalyticsData();
    } catch (err) {
      ws.innerHTML = '';
      ws.appendChild(el('div', { className: 'alert alert-danger', text: err.message }));
      return;
    }
    ws.innerHTML = '';

    ws.appendChild(dateRangeBar(() => renderAnalyticsPage(ws)));

    const k = data.kpis;
    ws.appendChild(el('div', { className: 'kpi-grid' }, [
      el('div', { className: 'kpi-card' }, [
        el('div', { className: 'kpi-top' }, [el('span', { className: 'kpi-label', text: 'Total Visitors' }), el('span', { className: 'kpi-icon' }, [makeIcon('users', 16, '')])]),
        el('div', { className: 'kpi-value', text: fmtNum(k.totalVisitors.value) }),
        el('div', { className: 'kpi-foot' }, [deltaChip(k.totalVisitors.delta), el('span', { text: `Prev: ${fmtNum(k.totalVisitors.prev)}` })]),
      ]),
      el('div', { className: 'kpi-card' }, [
        el('div', { className: 'kpi-top' }, [el('span', { className: 'kpi-label', text: 'Unique Visitors' }), el('span', { className: 'kpi-icon' }, [makeIcon('globe', 16, '')])]),
        el('div', { className: 'kpi-value', text: fmtNum(k.uniqueVisitors.value) }),
        el('div', { className: 'kpi-foot' }, [deltaChip(k.uniqueVisitors.delta), el('span', { text: `Prev: ${fmtNum(k.uniqueVisitors.prev)}` })]),
      ]),
      el('div', { className: 'kpi-card' }, [
        el('div', { className: 'kpi-top' }, [el('span', { className: 'kpi-label', text: 'Page Views' }), el('span', { className: 'kpi-icon' }, [makeIcon('chart', 16, '')])]),
        el('div', { className: 'kpi-value', text: fmtNum(k.pageViews.value) }),
        el('div', { className: 'kpi-foot' }, [deltaChip(k.pageViews.delta), el('span', { text: `Prev: ${fmtNum(k.pageViews.prev)}` })]),
      ]),
      el('div', { className: 'kpi-card' }, [
        el('div', { className: 'kpi-top' }, [el('span', { className: 'kpi-label', text: 'Enquiries (Period)' }), el('span', { className: 'kpi-icon' }, [makeIcon('briefcase', 16, '')])]),
        el('div', { className: 'kpi-value', text: fmtNum(k.totalEnquiries.period) }),
        el('div', { className: 'kpi-foot' }, [deltaChip(k.totalEnquiries.delta), el('span', { text: `All-time: ${fmtNum(k.totalEnquiries.value)}` })]),
      ]),
      el('div', { className: 'kpi-card' }, [
        el('div', { className: 'kpi-top' }, [el('span', { className: 'kpi-label', text: 'Subscribers (Period)' }), el('span', { className: 'kpi-icon' }, [makeIcon('bell', 16, '')])]),
        el('div', { className: 'kpi-value', text: fmtNum(k.newsletterSubscribers.period) }),
        el('div', { className: 'kpi-foot' }, [deltaChip(k.newsletterSubscribers.delta), el('span', { text: `All-time: ${fmtNum(k.newsletterSubscribers.value)}` })]),
      ]),
    ]));

    // Primary Page Views & Visitors Graph
    const series = data.series || [];
    ws.appendChild(card('Page Views & Visitor Trend', 'Real daily traffic recorded on MACLIEVER.', [
      el('div', { className: 'chart-legend' }, [
        el('span', {}, [el('span', { className: 'legend-dot', style: { background: '#E5BA4E' } }), 'Page Views']),
        el('span', {}, [el('span', { className: 'legend-dot', style: { background: '#4ADE80' } }), 'Visitors']),
        el('span', {}, [el('span', { className: 'legend-dot', style: { background: '#60A5FA' } }), 'Unique Visitors']),
      ]),
      svgLineChart(series, [
        { key: 'views', label: 'views', color: '#E5BA4E', fill: true },
        { key: 'visitors', label: 'visitors', color: '#4ADE80', fill: false },
        { key: 'unique', label: 'unique', color: '#60A5FA', fill: false },
      ], 220),
    ]));

    // Top Pages & Top Ventures Tables
    const makeRankTable = (rows, colLabel, emptyText) => {
      if (!rows.length) {
        return el('div', { className: 'empty-state' }, [el('strong', { text: 'No visits recorded yet' }), el('p', { text: emptyText })]);
      }
      return el('div', { className: 'table-wrap' }, [
        el('table', { className: 'data-table' }, [
          el('thead', {}, [el('tr', {}, [el('th', { text: colLabel }), el('th', { text: 'Views' }), el('th', { text: 'Unique' })])]),
          el('tbody', {}, rows.map((r) => el('tr', {}, [
            el('td', { className: 'input-mono', text: r.route }),
            el('td', {}, [el('strong', { text: fmtNum(r.views) })]),
            el('td', { text: fmtNum(r.uniq) }),
          ]))),
        ]),
      ]);
    };

    ws.appendChild(el('div', { className: 'charts-grid' }, [
      card('Top Pages', 'Most visited routes on macliever.com.', [makeRankTable(data.topPages || [], 'Route', 'Browse public pages to start populating Top Pages.')]),
      card('Top Ventures', 'Most viewed venture detail pages (M1, MX, Foundation, M-Studios).', [makeRankTable(data.topVentures || [], 'Venture Route', 'Visits to /ventures/m1, /ventures/mx, etc. appear here.')]),
      card('Traffic Sources', 'Referring domains & direct traffic.', [donutWidget(data.sources || [], 'source', 'visits', 'Traffic sources record automatically on live site visits.')]),
      card('Device Distribution', 'Visitor device categories.', [donutWidget(data.devices || [], 'device', 'visits', 'Desktop, tablet, and mobile breakdown appears here.')]),
      card('Geographic Distribution', 'Country headers reported by CDN/proxy (Cloudflare / GeoIP).', [donutWidget(data.geos || [], 'country', 'visits', 'Enable Cloudflare or server GeoIP headers on production for automatic country detection.')]),
      card('Enquiry & Subscriber Conversion Trend', 'Daily enquiries vs newsletter & community signups.', [
        el('div', { className: 'chart-legend' }, [
          el('span', {}, [el('span', { className: 'legend-dot', style: { background: '#E5BA4E' } }), 'Enquiries']),
          el('span', {}, [el('span', { className: 'legend-dot', style: { background: '#4ADE80' } }), 'Subscribers']),
        ]),
        svgLineChart(series, [
          { key: 'enquiries', label: 'enquiries', color: '#E5BA4E', fill: true },
          { key: 'subscribers', label: 'subscribers', color: '#4ADE80', fill: false },
        ]),
      ]),
    ]));

    // Google Analytics 4 & Google Search Console Integration Card
    const gaOk = data.analyticsState.ga4Configured;
    const gscOk = data.analyticsState.gscConfigured;
    ws.appendChild(card(
      'External Analytics Integrations (GA4 & Google Search Console)',
      'First-party analytics runs natively out of the box. Connect GA4 and Search Console in Global Settings for external search & cohort reporting.',
      [
        el('div', { className: 'grid-2' }, [
          el('div', { className: 'status-item' }, [
            el('span', { text: 'Google Analytics 4 (GA4)' }),
            el('strong', { style: { color: gaOk ? 'var(--success)' : 'var(--warn)' }, text: gaOk ? `Active · ${data.analyticsState.ga4MeasurementId}` : 'Not Configured Yet' }),
            el('p', { className: 'field-hint', style: { marginTop: '4px' }, text: gaOk ? 'GA4 gtag script is active on your live public website.' : 'Add your G-XXXXXXXXXX Measurement ID in Global & Emails → Analytics & Integrations.' }),
          ]),
          el('div', { className: 'status-item' }, [
            el('span', { text: 'Google Search Console' }),
            el('strong', { style: { color: gscOk ? 'var(--success)' : 'var(--warn)' }, text: gscOk ? 'Verification Tag Active' : 'Not Configured Yet' }),
            el('p', { className: 'field-hint', style: { marginTop: '4px' }, text: gscOk ? 'Site verification meta tag is injected in your public page head.' : 'Add your Google Search Console verification token in Global & Emails.' }),
          ]),
        ]),
        hasPerm('settings')
          ? el('div', {}, [el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Open Analytics Integration Settings →', on: { click: () => A.openTab('global') } })])
          : null,
      ]
    ));
  }

  A.renderDashboardPage = renderDashboardPage;
  A.renderAnalyticsPage = renderAnalyticsPage;
})();
