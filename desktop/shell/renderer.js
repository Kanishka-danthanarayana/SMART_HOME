const api = window.auraDesktop;

const STAGES = [
  { id: 'survey', label: 'Survey', num: 1 },
  { id: 'cad', label: '2D CAD', num: 2 },
  { id: 'mapping', label: '3D & Map', num: 3 },
  { id: 'quote', label: 'Quote & BOM', num: 4 },
  { id: 'install', label: 'Installation', num: 5 },
  { id: 'deploy', label: 'Hub Deploy', num: 6 },
  { id: 'handover', label: 'Handed Over', num: 7 },
];

const HW_LABELS = {
  universal: 'AURA Hub (Intel / Pi)',
  intel_micro_pc: 'AURA Hub (Intel / Pi)',
  intel_n100_mini_pc: 'AURA Hub (Intel / Pi)',
  raspberry_pi_5: 'AURA Hub (Intel / Pi)',
  laptop_dev: 'AURA Hub (Intel / Pi)',
};

// Default internal COSTS (your actual buying cost / electrician cost) and default customer RATES for services
const QUOTE_DEFAULTS = {
  LKR: {
    marginPct: 25,
    carePlan: 48000,
    costs: {
      universal_hub: 38000,
      coordinator: 13500,
      bulb: 7200,
      strip: 9000,
      fan: 9800,
      ac: 12500,
      tv: 6500,
      modeling_3d: 0, // Your own time / design tool
      ha_setup: 0, // Your own engineering / mapping time
      installPoint: 4500, // Paid to licensed electrician per point
    },
    servicePrices: {
      modeling_3d: 25000, // Per floor custom 2D CAD & 3D Digital Twin
      ha_setup: 45000, // HA OS setup, automation & 3D mapping labor
      installPoint: 6500, // Billed to customer per point (includes LKR 2,000 supervision margin)
    },
  },
  USD: {
    marginPct: 25,
    carePlan: 180,
    costs: {
      universal_hub: 125,
      coordinator: 45,
      bulb: 24,
      strip: 30,
      fan: 32,
      ac: 42,
      tv: 22,
      modeling_3d: 0,
      ha_setup: 0,
      installPoint: 15,
    },
    servicePrices: {
      modeling_3d: 85,
      ha_setup: 150,
      installPoint: 22,
    },
  },
};

let hubStatus = null;
let allProjects = [];
let stageFilter = 'all';
let activeProject = null;
let activeStep = 'overview';
let isDirty = false;
let cadReady = false;
let loadedSlugInCad = null;
let view3dReady = false;
let pendingSnapshotResolve = null;
let quoteCurrency = 'LKR';
let quoteMarginPct = QUOTE_DEFAULTS.LKR.marginPct;
let customCosts = { ...QUOTE_DEFAULTS.LKR.costs };
let customPrices = { ...QUOTE_DEFAULTS.LKR.servicePrices };
let installFilter = 'all';

const STAGE_TO_STEP = {
  survey: 'overview',
  cad: 'cad',
  quote: 'quote',
  mapping: '3d',
  install: 'install',
  deploy: 'deploy',
  handover: 'handover',
};

function stageIndex(id) {
  const idx = STAGES.findIndex((s) => s.id === id);
  return idx >= 0 ? idx : 0;
}

function stageLabel(id) {
  return STAGES.find((s) => s.id === id)?.label || 'Survey';
}

function showToast(id, text, isErr = false) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = `toast show${isErr ? ' err' : ''}`;
  setTimeout(() => el.classList.remove('show'), 4500);
}

function setSaveState(state) {
  const el = document.getElementById('save-state');
  if (state === 'dirty') {
    isDirty = true;
    el.textContent = 'Unsaved changes';
    el.className = 'save-state dirty';
  } else if (state === 'saving') {
    el.textContent = 'Saving…';
    el.className = 'save-state';
  } else {
    isDirty = false;
    el.textContent = 'Saved ✓';
    el.className = 'save-state saved';
  }
}

function formatDate(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ==================== SCREEN SWITCHING ====================

function showScreen(name) {
  document.getElementById('screen-welcome').classList.toggle('active', name === 'welcome');
  document.getElementById('screen-workspace').classList.toggle('active', name === 'workspace');
}

async function refreshProjectsList() {
  allProjects = await api.projects.list();
  renderProjectsGrid();
}

function renderProjectsGrid() {
  const grid = document.getElementById('projects-grid');
  const q = document.getElementById('project-search').value.trim().toLowerCase();
  const filtered = allProjects.filter((p) => {
    if (stageFilter !== 'all' && p.stage !== stageFilter) return false;
    if (!q) return true;
    return (
      (p.homeName || '').toLowerCase().includes(q) ||
      (p.customerName || '').toLowerCase().includes(q) ||
      (p.address || '').toLowerCase().includes(q) ||
      (p.phone || '').toLowerCase().includes(q) ||
      (p.phone2 || '').toLowerCase().includes(q) ||
      (p.slug || '').toLowerCase().includes(q)
    );
  });

  if (window.__auraWebNeedsAuth && allProjects.length === 0) {
    const errHtml = window.__auraWebAuthError
      ? `<p style="color:var(--rose); margin:6px 0 12px">${escapeHtml(window.__auraWebAuthError)}</p>`
      : `<p style="color:var(--muted); margin:6px 0 14px">Enter your Admin Token once on this device to load all your saved homes, 2D CAD blueprints, and quotes from Cloudflare D1.</p>`;
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1; max-width:520px; margin:12px auto; border-style:solid; border-color:rgba(240,203,120,0.3); background:var(--panel)">
        <h3 style="margin:0 0 6px; font-size:17px; color:var(--gold)">Admin Sign-In Required</h3>
        ${errHtml}
        <button type="button" class="btn btn-gold" id="btn-grid-unlock">Enter Admin Token &amp; Load Projects →</button>
      </div>`;
    const unlockBtn = document.getElementById('btn-grid-unlock');
    if (unlockBtn) unlockBtn.addEventListener('click', () => document.getElementById('btn-cloud-settings').click());
    return;
  }

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">No projects match your filter yet. Click <strong>+ Create New Project</strong> or <strong>Import Existing Blueprint</strong> to get started.</div>`;
    return;
  }

  grid.innerHTML = filtered
    .map((p) => {
      const sIdx = stageIndex(p.stage);
      const bars = STAGES.map((s, i) => {
        const cls = i < sIdx ? 'done' : i === sIdx ? 'current' : '';
        return `<div class="progress-seg ${cls}" title="${s.label}"></div>`;
      }).join('');
      const subParts = [];
      if (p.address) subParts.push(escapeHtml(p.address));
      const phones = [p.phone, p.phone2].filter(Boolean).map(escapeHtml).join(' / ');
      if (phones) subParts.push(phones);
      return `
        <article class="project-card">
          <div class="pc-top">
            <div style="min-width:0">
              <h3 class="pc-title">${escapeHtml(p.homeName)}</h3>
              <p class="pc-sub">${subParts.length > 0 ? subParts.join(' · ') : 'No address/phone added yet'}</p>
            </div>
            <span class="stage-badge stage-${escapeHtml(p.stage)}">${escapeHtml(stageLabel(p.stage))}</span>
          </div>
          <div>
            <div class="progress-track">${bars}</div>
            <div class="progress-label"><span>Step ${sIdx + 1} of 7: ${escapeHtml(stageLabel(p.stage))}</span><span>AURA Hub (Intel / Pi)</span></div>
          </div>
          <div class="pc-stats">
            <span><strong>${p.floorCount || 0}</strong> Floors</span>
            <span><strong>${p.wallCount || 0}</strong> Walls</span>
            <span><strong>${p.deviceCount || 0}</strong> Devices (${p.installedDeviceCount || 0} installed)</span>
            ${p.username ? `<span>Login: <strong>${escapeHtml(p.username)}</strong></span>` : ''}
          </div>
          <div class="pc-actions">
            <span class="pc-time">Updated ${formatDate(p.updatedAt)}</span>
            <div class="row">
              <button class="btn btn-danger btn-sm" data-del="${escapeHtml(p.slug)}">Delete</button>
              <button class="btn btn-gold btn-sm" data-open="${escapeHtml(p.slug)}">Open Project →</button>
            </div>
          </div>
        </article>`;
    })
    .join('');

  grid.querySelectorAll('[data-open]').forEach((btn) => {
    btn.addEventListener('click', () => openProject(btn.dataset.open));
  });
  grid.querySelectorAll('[data-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const slug = btn.dataset.del;
      const proj = allProjects.find((p) => p.slug === slug);
      if (!confirm(`Delete "${proj?.homeName || slug}" permanently?`)) return;
      await api.projects.delete(slug);
      await refreshProjectsList();
    });
  });
}

// ==================== OPEN / SAVE PROJECT ====================

function pushCadToIframe(force = false) {
  const frame = document.getElementById('frame-cad');
  if (activeProject && frame?.contentWindow && cadReady) {
    if (!force && loadedSlugInCad === activeProject.slug) return;
    loadedSlugInCad = activeProject.slug;
    frame.contentWindow.postMessage(
      { type: 'aura-load-project', project: activeProject.cadProject },
      '*'
    );
  }
}

function push3dToIframe() {
  const frame = document.getElementById('frame-3d');
  if (activeProject && frame?.contentWindow && view3dReady) {
    frame.contentWindow.postMessage(
      {
        type: 'aura-load-blueprint',
        aiBlueprint: activeProject.aiBlueprint,
        homeName: activeProject.homeName,
        customerName: activeProject.customerName || 'AURA Smart Home',
        homeId: `home_${activeProject.slug}`,
      },
      '*'
    );
  }
}

function requestCadSnapshot() {
  return new Promise((resolve) => {
    const frame = document.getElementById('frame-cad');
    if (!frame?.contentWindow || !cadReady) {
      resolve(null);
      return;
    }
    const requestId = `snap_${Date.now()}`;
    const timer = setTimeout(() => {
      pendingSnapshotResolve = null;
      resolve(null);
    }, 1500);
    pendingSnapshotResolve = (msg) => {
      if (msg.requestId !== requestId) return;
      clearTimeout(timer);
      pendingSnapshotResolve = null;
      resolve(msg);
    };
    frame.contentWindow.postMessage({ type: 'aura-request-snapshot', requestId }, '*');
  });
}

async function openProject(slug, initialStep = 'overview') {
  const proj = await api.projects.get(slug);
  if (!proj) return;
  activeProject = proj;
  if (proj.quoteConfig) {
    quoteCurrency = proj.quoteConfig.currency || 'LKR';
    quoteMarginPct = Number.isFinite(Number(proj.quoteConfig.marginPct))
      ? Number(proj.quoteConfig.marginPct)
      : QUOTE_DEFAULTS[quoteCurrency].marginPct;
    customCosts = { ...QUOTE_DEFAULTS[quoteCurrency].costs, ...(proj.quoteConfig.customCosts || {}) };
    customPrices = { ...QUOTE_DEFAULTS[quoteCurrency].servicePrices, ...(proj.quoteConfig.customPrices || {}) };
    document.getElementById('q-currency').value = quoteCurrency;
    document.getElementById('q-margin-pct').value = quoteMarginPct;
    document.getElementById('q-care-plan').value =
      Number.isFinite(Number(proj.quoteConfig.carePlan))
        ? Number(proj.quoteConfig.carePlan)
        : QUOTE_DEFAULTS[quoteCurrency].carePlan;
  } else {
    quoteCurrency = 'LKR';
    quoteMarginPct = QUOTE_DEFAULTS.LKR.marginPct;
    customCosts = { ...QUOTE_DEFAULTS.LKR.costs };
    customPrices = { ...QUOTE_DEFAULTS.LKR.servicePrices };
    document.getElementById('q-currency').value = 'LKR';
    document.getElementById('q-margin-pct').value = quoteMarginPct;
    document.getElementById('q-care-plan').value = QUOTE_DEFAULTS.LKR.carePlan;
  }
  setSaveState('saved');
  renderWorkspaceMeta();
  showScreen('workspace');

  // Ensure iframes are pointed at the live embedded hub server
  const cadFrame = document.getElementById('frame-cad');
  const appFrame = document.getElementById('frame-3d');
  if (!cadFrame.src || cadFrame.src === 'about:blank') {
    cadReady = false;
    loadedSlugInCad = null;
    cadFrame.src = hubStatus.cadUrl;
  } else {
    pushCadToIframe(true);
  }
  if (!appFrame.src || appFrame.src === 'about:blank') {
    view3dReady = false;
    appFrame.src = hubStatus.localUrl;
  } else {
    push3dToIframe();
  }

  setWorkspaceStep(initialStep);
}

function renderWorkspaceMeta() {
  if (!activeProject) return;
  document.getElementById('ws-project-title').textContent = activeProject.homeName;
  const badge = document.getElementById('ws-stage-badge');
  badge.textContent = stageLabel(activeProject.stage);
  badge.className = `stage-badge stage-${activeProject.stage}`;

  document.getElementById('ov-name').value = activeProject.homeName || activeProject.customerName || '';
  document.getElementById('ov-address').value = activeProject.address || '';
  document.getElementById('ov-phone1').value = activeProject.phone || '';
  document.getElementById('ov-phone2').value = activeProject.phone2 || '';
  document.getElementById('ov-username').value = activeProject.username || '';
  const ovPassEl = document.getElementById('ov-password');
  ovPassEl.value = activeProject.pin || '';
  ovPassEl.placeholder = activeProject.hasPin && !activeProject.pin ? 'Saved (type new to change)' : '0000';
  const ovRemoteEl = document.getElementById('ov-remote-hub');
  if (ovRemoteEl) ovRemoteEl.value = activeProject.remoteHubUrl || '';
  document.getElementById('ov-notes').value = activeProject.notes || '';
  const ownerInput = document.getElementById('owner-email');
  if (ownerInput) ownerInput.value = activeProject.username || '';
  const ownerPassInput = document.getElementById('owner-pass');
  if (ownerPassInput && !ownerPassInput.value) ownerPassInput.value = activeProject.pin || '';

  document.getElementById('ov-stats').innerHTML = `
    <span><strong>${activeProject.floorCount || 0}</strong> Floors</span>
    <span><strong>${activeProject.wallCount || 0}</strong> Walls</span>
    <span><strong>${activeProject.deviceCount || 0}</strong> Smart Devices</span>
    <span><strong>${activeProject.installedDeviceCount || 0}</strong> Installed</span>
  `;

  const hoSummary = document.getElementById('handover-summary');
  if (hoSummary) {
    hoSummary.textContent = `Complete all four acceptance checks for ${activeProject.homeName} (${activeProject.deviceCount || 0} smart points, ${activeProject.installedDeviceCount || 0} installed) before final handover.`;
  }
  const hoContact = document.getElementById('handover-contact');
  if (hoContact) {
    const phones = [activeProject.phone, activeProject.phone2].filter(Boolean).join(' / ');
    hoContact.textContent = [activeProject.address, phones].filter(Boolean).join(' · ') || 'No address/phone recorded';
  }

  renderQuoteTable();
}

async function saveActiveProject(captureCad = true) {
  if (!activeProject) return;
  setSaveState('saving');

  const displayName = document.getElementById('ov-name').value.trim() || activeProject.homeName;
  activeProject.homeName = displayName;
  activeProject.customerName = displayName;
  activeProject.address = document.getElementById('ov-address').value.trim();
  activeProject.phone = document.getElementById('ov-phone1').value.trim();
  activeProject.phone2 = document.getElementById('ov-phone2').value.trim();
  activeProject.username = document.getElementById('ov-username').value.trim().toLowerCase();
  const typedPass = document.getElementById('ov-password').value.trim();
  if (typedPass) {
    activeProject.pin = typedPass;
  } else if (!activeProject.hasPin) {
    activeProject.pin = '0000';
  } else {
    delete activeProject.pin;
  }
  const ovRemoteEl = document.getElementById('ov-remote-hub');
  if (ovRemoteEl) activeProject.remoteHubUrl = ovRemoteEl.value.trim();
  activeProject.hardwareProfile = 'universal';
  activeProject.notes = document.getElementById('ov-notes').value.trim();
  activeProject.quoteConfig = {
    currency: quoteCurrency,
    marginPct: quoteMarginPct,
    carePlan: Math.max(0, Number(document.getElementById('q-care-plan').value) || 0),
    customCosts: { ...customCosts },
    customPrices: { ...customPrices },
  };

  if (captureCad) {
    const snap = await requestCadSnapshot();
    if (snap && snap.project) {
      activeProject.cadProject = { ...snap.project, projectName: activeProject.homeName };
      activeProject.aiBlueprint = { ...snap.aiBlueprint, projectName: activeProject.homeName };
    }
  }

  const res = await api.projects.save(activeProject);
  if (res?.ok && res.project) {
    activeProject = res.project;
    const stateEl = document.getElementById('save-state');
    setSaveState('saved');
    if (res.cloudSynced) {
      stateEl.textContent = 'Saved Online ✓';
    } else if (res.cloudError) {
      stateEl.textContent = 'Saved Locally (Cloud offline)';
    }
    renderWorkspaceMeta();
    push3dToIframe();
    await refreshProjectsList();
  }
}

const STEP_TO_STAGE = {
  overview: 'survey',
  cad: 'cad',
  quote: 'quote',
  '3d': 'mapping',
  install: 'install',
  deploy: 'deploy',
  handover: 'handover',
};

async function setWorkspaceStep(step) {
  // Always capture latest CAD changes before leaving CAD tab
  if (activeStep === 'cad' && step !== 'cad') {
    await saveActiveProject(true);
  }
  activeStep = step;
  if (activeProject && STEP_TO_STAGE[step] && stageIndex(STEP_TO_STAGE[step]) > stageIndex(activeProject.stage)) {
    activeProject.stage = STEP_TO_STAGE[step];
    renderWorkspaceMeta();
    await saveActiveProject(false);
  }
  document.querySelectorAll('.step-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.step === step);
  });
  document.querySelectorAll('.pane').forEach((p) => {
    p.classList.toggle('active', p.id === `pane-${step}`);
  });
  if (step === 'cad') pushCadToIframe();
  if (step === 'quote') renderQuoteTable();
  if (step === '3d') push3dToIframe();
  if (step === 'install') renderInstallGuides();
}

// ==================== INSTALLATION PICTURE GUIDES ====================

function renderInstallGuides() {
  const guides = Array.isArray(window.AURA_INSTALL_GUIDES) ? window.AURA_INSTALL_GUIDES : [];
  const devs = activeProject?.cadProject?.devices || activeProject?.aiBlueprint?.smartDevices || [];
  const countByKind = { bulb: 0, strip: 0, fan: 0, ac: 0, tv: 0, hub: 1 };
  devs.forEach((d) => {
    if (countByKind[d.kind] !== undefined) countByKind[d.kind]++;
  });

  const filtersEl = document.getElementById('install-type-filters');
  if (filtersEl) {
    const pills = [
      { id: 'all', label: `All Guides (${guides.length})` },
      ...guides.map((g) => ({
        id: g.id,
        label: `${g.label} (${countByKind[g.id] ?? 0})`,
      })),
    ];
    filtersEl.innerHTML = pills
      .map(
        (p) =>
          `<button type="button" class="pill ${installFilter === p.id ? 'active' : ''}" data-install-filter="${p.id}">${escapeHtml(p.label)}</button>`
      )
      .join('');
    filtersEl.querySelectorAll('[data-install-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        installFilter = btn.dataset.installFilter;
        renderInstallGuides();
      });
    });
  }

  const listEl = document.getElementById('install-guides-list');
  if (!listEl) return;
  const visible = installFilter === 'all' ? guides : guides.filter((g) => g.id === installFilter);
  listEl.innerHTML = visible
    .map((g) => {
      const matchingDevs = g.id === 'hub' ? [] : devs.filter((d) => d.kind === g.id);
      const countLabel =
        g.id === 'hub'
          ? '1 AURA Hub per House'
          : `${matchingDevs.length} in this project`;
      const devChips = matchingDevs.length
        ? `<div class="guide-devices">${matchingDevs
            .map(
              (d) =>
                `<span class="guide-chip">${escapeHtml(d.name || g.label)} · ${escapeHtml(d.room || 'Room')} (${d.installationStatus === 'installed' ? 'Installed' : 'Proposed'})</span>`
            )
            .join('')}</div>`
        : '';
      return `
        <article class="guide-card">
          <div class="row" style="justify-content:space-between; flex-wrap:wrap">
            <div>
              <h2 style="margin:0">${escapeHtml(g.label)} — Installation Guide</h2>
              <p style="margin-top:3px"><strong>Hardware:</strong> ${escapeHtml(g.hardware)}</p>
            </div>
            <span class="stage-badge">${escapeHtml(countLabel)}</span>
          </div>
          ${g.svg}
          <div class="guide-warn"><strong>Important:</strong> ${escapeHtml(g.warning)}</div>
          <ol class="guide-steps">
            ${g.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
          </ol>
          ${devChips}
        </article>`;
    })
    .join('');
}

// ==================== QUOTE & BOM ====================

function computeQuoteItems() {
  const devs = activeProject?.cadProject?.devices || activeProject?.aiBlueprint?.smartDevices || [];
  const layers = activeProject?.cadProject?.layers || activeProject?.aiBlueprint?.layers || [];
  const floorCount = Math.max(1, layers.filter((l) => l.kind === 'floor').length || 1);
  const counts = { bulb: 0, strip: 0, fan: 0, ac: 0, tv: 0 };
  devs.forEach((d) => {
    if (counts[d.kind] !== undefined) counts[d.kind]++;
  });

  const hwItem = (key, label, qty) => {
    const cost = Number(customCosts[key] ?? QUOTE_DEFAULTS[quoteCurrency].costs[key] ?? 0);
    const unit =
      customPrices[key] !== undefined
        ? Number(customPrices[key])
        : Math.round(cost * (1 + quoteMarginPct / 100));
    return { key, kind: 'hardware', label, qty, cost, unit };
  };

  const svcItem = (key, label, qty) => {
    const cost = Number(customCosts[key] ?? QUOTE_DEFAULTS[quoteCurrency].costs[key] ?? 0);
    const unit = Number(customPrices[key] ?? QUOTE_DEFAULTS[quoteCurrency].servicePrices[key] ?? 0);
    return { key, kind: 'service', label, qty, cost, unit };
  };

  const items = [
    hwItem('universal_hub', 'AURA Hub + Mini DC UPS (Intel Mini PC / Raspberry Pi 5 + SSD)', 1),
    hwItem('coordinator', 'Zigbee Coordinator (SONOFF ZBDongle-E / SLZB-06)', 1),
  ];
  if (counts.bulb) items.push(hwItem('bulb', 'Light / Bulb — Smart Light Relay', counts.bulb));
  if (counts.strip) items.push(hwItem('strip', 'LED Strip — Smart LED Controller', counts.strip));
  if (counts.fan) items.push(hwItem('fan', 'Ceiling Fan — Smart Fan Controller', counts.fan));
  if (counts.ac) items.push(hwItem('ac', 'Air Conditioner (AC) — Smart IR Blaster', counts.ac));
  if (counts.tv) items.push(hwItem('tv', 'Smart TV — Integration / Power Monitor Plug', counts.tv));

  // Explicit 3D Digital Twin Modeling & Labor items
  items.push(svcItem('modeling_3d', 'Custom 2D CAD & Interactive 3D Digital Twin View (per floor)', floorCount));
  items.push(svcItem('ha_setup', 'AURA Hub Setup, Automation & 3D Device Mapping Labor', 1));
  if (devs.length) {
    items.push(svcItem('installPoint', 'Licensed Electrician On-Site Installation Labor (per point)', devs.length));
  }

  return { items, deviceCount: devs.length, floorCount };
}

function renderQuoteTable() {
  if (!activeProject) return;
  const { items, deviceCount, floorCount } = computeQuoteItems();
  document.getElementById('quote-subtitle').textContent = `${activeProject.homeName} — ${floorCount} floor(s), ${deviceCount} smart point(s) pulled live from 2D CAD.`;
  const tbody = document.getElementById('q-tbody');
  let grandTotal = 0;
  let grandCost = 0;
  tbody.innerHTML = items
    .map((it) => {
      const lineTotal = it.qty * it.unit;
      const lineCost = it.qty * it.cost;
      grandTotal += lineTotal;
      grandCost += lineCost;
      return `
        <tr>
          <td>${escapeHtml(it.label)}</td>
          <td style="text-align:center; font-family:monospace">${it.qty}</td>
          <td class="no-print" style="text-align:right"><input type="number" min="0" data-cost-key="${it.key}" value="${it.cost}" style="width:105px; text-align:right; font-family:monospace; color:#fcd34d" /></td>
          <td style="text-align:right"><input type="number" min="0" data-price-key="${it.key}" value="${it.unit}" style="width:110px; text-align:right; font-family:monospace" /></td>
          <td style="text-align:right; font-family:monospace">${quoteCurrency} ${lineTotal.toLocaleString()}</td>
        </tr>`;
    })
    .join('');

  const netProfit = grandTotal - grandCost;
  const netPct = grandTotal > 0 ? Math.round((netProfit / grandTotal) * 100) : 0;
  document.getElementById('q-total').textContent = `${quoteCurrency} ${grandTotal.toLocaleString()}`;
  document.getElementById('q-cost-total').textContent = `${quoteCurrency} ${grandCost.toLocaleString()}`;
  document.getElementById('q-quote-summary').textContent = `${quoteCurrency} ${grandTotal.toLocaleString()}`;
  document.getElementById('q-profit-total').textContent = `${quoteCurrency} ${netProfit.toLocaleString()} (${netPct}%)`;

  tbody.querySelectorAll('[data-cost-key]').forEach((inp) => {
    inp.addEventListener('change', () => {
      const key = inp.dataset.costKey;
      customCosts[key] = Math.max(0, Number(inp.value) || 0);
      // Auto-recompute customer price for hardware items when cost changes
      if (!['modeling_3d', 'ha_setup', 'installPoint'].includes(key)) {
        customPrices[key] = Math.round(customCosts[key] * (1 + quoteMarginPct / 100));
      }
      setSaveState('dirty');
      renderQuoteTable();
    });
  });

  tbody.querySelectorAll('[data-price-key]').forEach((inp) => {
    inp.addEventListener('change', () => {
      customPrices[inp.dataset.priceKey] = Math.max(0, Number(inp.value) || 0);
      setSaveState('dirty');
      renderQuoteTable();
    });
  });
}

function exportQuoteCsv() {
  const { items } = computeQuoteItems();
  const carePlan = Number(document.getElementById('q-care-plan').value) || 0;
  let total = 0;
  // Customer-facing CSV only (excludes internal costs & profit margin)
  const rows = [['Item', 'Qty', `Unit Price (${quoteCurrency})`, `Line Total (${quoteCurrency})`]];
  items.forEach((it) => {
    const line = it.qty * it.unit;
    total += line;
    rows.push([it.label, it.qty, it.unit, line]);
  });
  rows.push(['Turnkey Hardware, 3D Design & Installation Total', '', '', total]);
  rows.push(['Annual Care Plan (after 3 months free)', 1, carePlan, carePlan]);
  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${(activeProject?.slug || 'aura')}_quote.csv`;
  a.click();
}

// ==================== HUB STATUS ====================

function renderHubStatus(status) {
  hubStatus = status;
  const label = status.webMode
    ? 'Cloudflare D1 • Online'
    : `Hub :${status.port} • ${status.mode === 'real' ? `Real HA (${status.haStatus})` : 'Offline Simulator'}`;
  const pillHub = document.getElementById('pill-hub-status');
  if (pillHub && status.webMode) pillHub.style.display = 'none';
  document.getElementById('welcome-hub-status').textContent = label;
  document.getElementById('url-local').textContent = status.localUrl;

  const lanRow = document.getElementById('row-lan');
  if (status.lanUrl) {
    lanRow.style.display = 'flex';
    document.getElementById('url-lan').textContent = status.lanUrl;
  } else {
    lanRow.style.display = 'none';
  }
  document.getElementById('admin-token-view').value = status.adminToken || '';
  document.getElementById('cfg-mode').value = status.mode;
  document.getElementById('cfg-ha-url').value = status.haBaseUrl || '';
  document.getElementById('demo-creds').style.display = status.demoCredentials ? 'block' : 'none';
  document.getElementById('btn-3d-sim').style.display = status.mode === 'mock' ? 'inline-block' : 'none';
  document.getElementById('real-ha-fields').style.display = status.mode === 'real' ? 'flex' : 'none';
}

// ==================== IFRAME MESSAGE HANDLER ====================

window.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'aura-cad-ready') {
    cadReady = true;
    pushCadToIframe(true);
  } else if (msg.type === 'aura-3d-ready') {
    view3dReady = true;
    push3dToIframe();
  } else if (msg.type === 'aura-cad-changed') {
    setSaveState('dirty');
  } else if ((msg.type === 'aura-cad-autosave' || msg.type === 'aura-cad-save-now') && activeProject && loadedSlugInCad === activeProject.slug) {
    if (msg.project) {
      activeProject.cadProject = { ...msg.project, projectName: activeProject.homeName };
      if (msg.aiBlueprint) {
        activeProject.aiBlueprint = { ...msg.aiBlueprint, projectName: activeProject.homeName };
      }
      saveActiveProject(false);
    }
  } else if (msg.type === 'aura-cad-snapshot' && pendingSnapshotResolve) {
    pendingSnapshotResolve(msg);
  }
});

// ==================== EVENT WIRING ====================

// Welcome & Filters
document.querySelectorAll('#stage-filters .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    stageFilter = btn.dataset.stage;
    document.querySelectorAll('#stage-filters .pill').forEach((b) => b.classList.toggle('active', b === btn));
    renderProjectsGrid();
  });
});
document.getElementById('project-search').addEventListener('input', renderProjectsGrid);

const openNewModal = () => {
  document.getElementById('new-name').value = '';
  document.getElementById('new-address').value = '';
  document.getElementById('new-phone1').value = '';
  document.getElementById('new-phone2').value = '';
  document.getElementById('modal-new').classList.add('open');
  setTimeout(() => document.getElementById('new-name').focus(), 50);
};
document.getElementById('btn-welcome-new').addEventListener('click', openNewModal);
document.getElementById('btn-hero-new').addEventListener('click', openNewModal);
document.getElementById('btn-new-cancel').addEventListener('click', () => {
  document.getElementById('modal-new').classList.remove('open');
});

document.getElementById('form-new-project').addEventListener('submit', async (e) => {
  e.preventDefault();
  const created = await api.projects.create({
    name: document.getElementById('new-name').value.trim(),
    address: document.getElementById('new-address').value.trim(),
    phone: document.getElementById('new-phone1').value.trim(),
    phone2: document.getElementById('new-phone2').value.trim(),
    hardwareProfile: 'universal',
  });
  document.getElementById('modal-new').classList.remove('open');
  await refreshProjectsList();
  if (created?.slug) await openProject(created.slug, 'overview');
});

const handleImportFile = async () => {
  try {
    const res = await api.projects.importFile();
    if (res.canceled) return;
    await refreshProjectsList();
    if (res.project?.slug) await openProject(res.project.slug, 'cad');
  } catch (err) {
    alert(err.message || 'Could not import JSON file.');
  }
};
document.getElementById('btn-welcome-import').addEventListener('click', handleImportFile);
document.getElementById('btn-hero-import').addEventListener('click', handleImportFile);

// Workspace Nav & Saving
document.getElementById('btn-back-projects').addEventListener('click', async () => {
  if (activeStep === 'cad' || isDirty) await saveActiveProject(true);
  activeProject = null;
  loadedSlugInCad = null;
  await refreshProjectsList();
  showScreen('welcome');
});
document.querySelectorAll('.step-tab').forEach((t) => {
  t.addEventListener('click', () => setWorkspaceStep(t.dataset.step));
});
document.getElementById('btn-save-project').addEventListener('click', () => saveActiveProject(true));
document.getElementById('btn-ov-save').addEventListener('click', async () => {
  await saveActiveProject(false);
  showToast('toast-ov', 'Project details saved.');
});
document.getElementById('btn-ov-next-cad').addEventListener('click', async () => {
  if (isDirty) await saveActiveProject(false);
  setWorkspaceStep('cad');
});
document.getElementById('btn-cad-save').addEventListener('click', () => saveActiveProject(true));
document.getElementById('btn-cad-next-3d').addEventListener('click', async () => {
  await saveActiveProject(true);
  setWorkspaceStep('3d');
});
['ov-name', 'ov-address', 'ov-phone1', 'ov-phone2', 'ov-username', 'ov-password', 'ov-remote-hub', 'ov-notes'].forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('input', () => setSaveState('dirty'));
});

// Quote controls
document.getElementById('q-currency').addEventListener('change', (e) => {
  quoteCurrency = e.target.value;
  quoteMarginPct = QUOTE_DEFAULTS[quoteCurrency].marginPct;
  customCosts = { ...QUOTE_DEFAULTS[quoteCurrency].costs };
  customPrices = { ...QUOTE_DEFAULTS[quoteCurrency].servicePrices };
  document.getElementById('q-margin-pct').value = quoteMarginPct;
  document.getElementById('q-care-plan').value = QUOTE_DEFAULTS[quoteCurrency].carePlan;
  setSaveState('dirty');
  renderQuoteTable();
});
document.getElementById('q-margin-pct').addEventListener('change', (e) => {
  quoteMarginPct = Math.max(0, Math.min(500, Number(e.target.value) || 0));
  // Re-apply margin to hardware items while keeping custom service/labor rates untouched
  ['universal_hub', 'coordinator', 'bulb', 'strip', 'fan', 'ac', 'tv'].forEach((key) => {
    delete customPrices[key];
  });
  setSaveState('dirty');
  renderQuoteTable();
});
document.getElementById('q-care-plan').addEventListener('change', () => setSaveState('dirty'));
document.getElementById('btn-q-print').addEventListener('click', () => window.print());
document.getElementById('btn-q-csv').addEventListener('click', exportQuoteCsv);
document.getElementById('btn-q-next-install').addEventListener('click', () => setWorkspaceStep('install'));
document.getElementById('btn-install-next-deploy').addEventListener('click', () => setWorkspaceStep('deploy'));
document.getElementById('btn-install-print').addEventListener('click', () => {
  document.body.classList.add('print-install');
  window.print();
  document.body.classList.remove('print-install');
});

// 3D & Deploy controls
document.getElementById('btn-3d-copy-admin').addEventListener('click', () => {
  if (hubStatus?.adminToken) navigator.clipboard.writeText(hubStatus.adminToken);
});
document.getElementById('btn-3d-sim').addEventListener('click', () => api.simulateToggle('light.living_room_main'));
document.getElementById('btn-3d-next-quote').addEventListener('click', () => setWorkspaceStep('quote'));

document.getElementById('cfg-mode').addEventListener('change', (e) => {
  document.getElementById('real-ha-fields').style.display = e.target.value === 'real' ? 'flex' : 'none';
});
document.getElementById('btn-copy-local').addEventListener('click', () => hubStatus?.localUrl && navigator.clipboard.writeText(hubStatus.localUrl));
document.getElementById('btn-open-local').addEventListener('click', () => hubStatus?.localUrl && api.openExternal(hubStatus.localUrl));
document.getElementById('btn-copy-lan').addEventListener('click', () => hubStatus?.lanUrl && navigator.clipboard.writeText(hubStatus.lanUrl));
document.getElementById('btn-toggle-admin').addEventListener('click', (e) => {
  const input = document.getElementById('admin-token-view');
  input.type = input.type === 'password' ? 'text' : 'password';
  e.target.textContent = input.type === 'password' ? 'Show' : 'Hide';
});
document.getElementById('btn-copy-admin').addEventListener('click', () => hubStatus?.adminToken && navigator.clipboard.writeText(hubStatus.adminToken));

document.getElementById('btn-check-ha').addEventListener('click', async () => {
  const url = document.getElementById('cfg-ha-url').value || 'http://127.0.0.1:8123';
  showToast('toast-ha-check', `Checking ${url}…`);
  try {
    const res = await api.checkHa(url);
    showToast('toast-ha-check', res.message, !res.running);
  } catch (err) {
    showToast('toast-ha-check', err.message || 'Check failed', true);
  }
});
document.getElementById('btn-open-ha').addEventListener('click', () => {
  const url = document.getElementById('cfg-ha-url').value || 'http://127.0.0.1:8123';
  api.openExternal(url);
});
document.getElementById('btn-dl-ha').addEventListener('click', () => api.openExternal('https://www.home-assistant.io/installation/'));
document.getElementById('btn-dl-vbox').addEventListener('click', () => api.openExternal('https://www.virtualbox.org/wiki/Downloads'));

document.getElementById('btn-test-ha').addEventListener('click', async () => {
  showToast('toast-cfg', 'Testing Home Assistant connection…');
  try {
    const res = await api.testHa({
      haBaseUrl: document.getElementById('cfg-ha-url').value,
      haToken: document.getElementById('cfg-ha-token').value,
    });
    showToast('toast-cfg', res.ok ? res.message : res.error, !res.ok);
  } catch (err) {
    showToast('toast-cfg', err.message || 'Connection test failed', true);
  }
});

document.getElementById('btn-save-cfg').addEventListener('click', async () => {
  try {
    const updated = await api.saveConfig({
      mode: document.getElementById('cfg-mode').value,
      hardwareProfile: 'universal',
      haBaseUrl: document.getElementById('cfg-ha-url').value,
      haToken: document.getElementById('cfg-ha-token').value,
    });
    document.getElementById('cfg-ha-token').value = '';
    renderHubStatus(updated);
    showToast('toast-cfg', `AURA Hub saved & restarted in ${updated.mode === 'real' ? 'Real Home Assistant' : 'Offline Bench Simulator'} mode.`);
  } catch (err) {
    showToast('toast-cfg', err.message || 'Failed to restart hub', true);
  }
});

document.getElementById('btn-create-owner').addEventListener('click', async () => {
  const email = document.getElementById('owner-email').value.trim();
  const password = document.getElementById('owner-pass').value;
  try {
    const res = await api.createOwner({
      email,
      password,
      displayName: activeProject?.homeName || 'Homeowner',
      projectSlug: activeProject?.slug || '',
      homeName: activeProject?.homeName || 'Smart Home',
    });
    if (res.ok) {
      document.getElementById('owner-pass').value = '';
      showToast('toast-owner', `Homeowner login ${res.updated ? 'updated' : 'created'}: ${res.email} (home: ${res.homeId}).`);
    } else {
      showToast('toast-owner', res.error || 'Could not save homeowner login.', true);
    }
  } catch (err) {
    showToast('toast-owner', err.message || 'Could not save homeowner login.', true);
  }
});

document.getElementById('btn-deploy-folder').addEventListener('click', async () => {
  try {
    const res = await api.deployFolder({
      includeSecrets: document.getElementById('chk-include-secrets').checked,
      projectSlug: activeProject?.slug,
      hardwareProfile: activeProject?.hardwareProfile || hubStatus?.hardwareProfile,
    });
    if (!res.canceled) showToast('toast-deploy', `Created deploy folder at ${res.targetDir}`);
  } catch (err) {
    showToast('toast-deploy', err.message || 'Deploy failed', true);
  }
});
document.getElementById('btn-export-bundle').addEventListener('click', async () => {
  const res = await api.exportBundle({ includeSecrets: document.getElementById('chk-include-secrets').checked });
  if (!res.canceled) showToast('toast-deploy', `Backup saved to ${res.outPath}`);
});
document.getElementById('btn-import-bundle').addEventListener('click', async () => {
  const res = await api.importBundle();
  if (!res.canceled) {
    renderHubStatus(res.status);
    await refreshProjectsList();
    showToast('toast-deploy', `Restored ${res.restored.length} file(s).`);
  }
});
document.getElementById('btn-open-data').addEventListener('click', () => api.openDataFolder());
document.getElementById('btn-deploy-open-3d').addEventListener('click', () => setWorkspaceStep('3d'));
document.getElementById('btn-deploy-next-handover').addEventListener('click', () => setWorkspaceStep('handover'));

// Deploy step completion checkboxes & progress badge
const updateDeployProgress = () => {
  const checks = Array.from(document.querySelectorAll('.deploy-step-chk'));
  const doneCount = checks.filter((c) => {
    const step = c.closest('.deploy-step');
    if (step) step.classList.toggle('done', c.checked);
    return c.checked;
  }).length;
  const badge = document.getElementById('deploy-progress-badge');
  if (badge) badge.textContent = `${doneCount} / ${checks.length} done`;
};
document.querySelectorAll('.deploy-step-chk').forEach((chk) => {
  chk.addEventListener('change', updateDeployProgress);
});
document.getElementById('btn-mark-handover').addEventListener('click', async () => {
  if (!activeProject) return;
  activeProject.stage = 'handover';
  await saveActiveProject(false);
  showToast('toast-handover', `"${activeProject.homeName}" marked as Handed Over!`);
});

// ==================== BOOT ====================
function renderDeployAnimations() {
  const anims = window.AURA_DEPLOY_ANIMATIONS || {};
  document.querySelectorAll('.deploy-anim[data-anim]').forEach((el) => {
    const svg = anims[el.dataset.anim] || '';
    if (!svg) return;
    el.classList.add('paused');
    el.innerHTML = `
      <div class="deploy-anim-bar">
        <span class="deploy-anim-status">Stopped — click Run</span>
        <div class="deploy-anim-actions">
          <button type="button" class="btn btn-gold btn-sm deploy-anim-run">▶ Run</button>
          <button type="button" class="btn btn-sm deploy-anim-reset">↺ Restart</button>
        </div>
      </div>
      <div class="deploy-anim-stage">${svg}</div>`;
    const statusEl = el.querySelector('.deploy-anim-status');
    const runBtn = el.querySelector('.deploy-anim-run');
    const resetBtn = el.querySelector('.deploy-anim-reset');
    const stageEl = el.querySelector('.deploy-anim-stage');

    runBtn.addEventListener('click', () => {
      const isPaused = el.classList.toggle('paused');
      runBtn.textContent = isPaused ? '▶ Run' : '⏸ Pause';
      statusEl.textContent = isPaused ? 'Paused' : 'Playing (slow)…';
    });

    resetBtn.addEventListener('click', () => {
      stageEl.innerHTML = svg;
      el.classList.remove('paused');
      runBtn.textContent = '⏸ Pause';
      statusEl.textContent = 'Playing (slow)…';
    });
  });
}

async function refreshCloudBadge(lastSyncRes) {
  const textEl = document.getElementById('cloud-status-text');
  const dotEl = document.getElementById('cloud-dot');
  if (!textEl || !dotEl || !api.cloud) return;
  const cfg = await api.cloud.getConfig();
  if (!cfg.configured || window.__auraWebNeedsAuth) {
    textEl.textContent = cfg.webMode ? 'Sign In Required' : 'Cloud: Setup Needed';
    dotEl.style.background = '#f59e0b';
    return;
  }
  if (lastSyncRes && lastSyncRes.synced === false) {
    textEl.textContent = 'Cloud: Offline Cache';
    dotEl.style.background = '#f59e0b';
    return;
  }
  if (cfg.webMode) {
    textEl.textContent = 'Online: D1 Connected';
  } else {
    const host = cfg.cloudUrl.replace(/^https?:\/\//, '');
    textEl.textContent = `Online: ${host}`;
  }
  dotEl.style.background = '#34d399';
}

document.getElementById('btn-cloud-settings').addEventListener('click', async () => {
  const cfg = await api.cloud.getConfig();
  const urlField = document.getElementById('cloud-url').closest('.field');
  if (urlField) urlField.style.display = cfg.webMode ? 'none' : 'flex';
  const titleEl = document.getElementById('cloud-modal-title');
  const descEl = document.getElementById('cloud-modal-desc');
  const tokenEl = document.getElementById('cloud-token');
  const submitEl = document.getElementById('btn-cloud-submit');
  const signoutEl = document.getElementById('btn-cloud-signout');
  if (cfg.webMode) {
    if (titleEl) titleEl.textContent = 'Sign In to Online Studio';
    if (descEl) descEl.textContent = 'Paste your Admin Token once to load your online projects, CAD blueprints, and quotes from Cloudflare D1.';
    if (submitEl) submitEl.textContent = 'Unlock & Load Projects';
  } else {
    if (titleEl) titleEl.textContent = 'Cloudflare Online Sync & Backup';
    if (descEl) descEl.textContent = 'Every project, quote, survey note, and CAD blueprint syncs directly to your Cloudflare D1 database.';
    if (submitEl) submitEl.textContent = 'Save & Sync Now';
  }
  if (signoutEl) signoutEl.style.display = cfg.webMode && cfg.hasToken ? 'inline-block' : 'none';
  if (tokenEl) {
    tokenEl.type = 'password';
    tokenEl.value = '';
    tokenEl.placeholder = cfg.hasToken && !window.__auraWebNeedsAuth ? 'Leave blank to keep saved token' : 'Paste your Admin Token';
  }
  const toggleBtn = document.getElementById('btn-cloud-toggle');
  if (toggleBtn) toggleBtn.textContent = 'Show';
  document.getElementById('cloud-url').value = cfg.cloudUrl || 'https://aura-smart-home-642.pages.dev';
  const toastEl = document.getElementById('toast-cloud');
  if (toastEl) toastEl.className = 'toast';
  document.getElementById('modal-cloud').classList.add('open');
  setTimeout(() => tokenEl && tokenEl.focus(), 60);
});
document.getElementById('btn-cloud-toggle').addEventListener('click', () => {
  const tokenEl = document.getElementById('cloud-token');
  const toggleBtn = document.getElementById('btn-cloud-toggle');
  if (!tokenEl || !toggleBtn) return;
  tokenEl.type = tokenEl.type === 'password' ? 'text' : 'password';
  toggleBtn.textContent = tokenEl.type === 'password' ? 'Show' : 'Hide';
});
document.getElementById('btn-cloud-signout').addEventListener('click', async () => {
  await api.cloud.saveConfig({ clearToken: true });
  await refreshProjectsList();
  await refreshCloudBadge();
  document.getElementById('modal-cloud').classList.remove('open');
});
document.getElementById('btn-cloud-cancel').addEventListener('click', () => {
  document.getElementById('modal-cloud').classList.remove('open');
});
document.getElementById('form-cloud-settings').addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await api.cloud.saveConfig({
    cloudUrl: document.getElementById('cloud-url').value.trim(),
    cloudAdminToken: document.getElementById('cloud-token').value.trim(),
  });
  await refreshCloudBadge(res.syncRes);
  if (res.syncRes?.synced) {
    await refreshProjectsList();
    showToast('toast-cloud', `Unlocked! Loaded ${res.syncRes.count} project(s).`);
    setTimeout(() => document.getElementById('modal-cloud').classList.remove('open'), 700);
  } else {
    await refreshProjectsList();
    showToast('toast-cloud', res.syncRes?.error || 'Could not sync with Cloudflare', true);
  }
});
document.getElementById('btn-cloud-backup').addEventListener('click', async () => {
  try {
    const res = await api.cloud.exportBackup();
    if (!res.canceled) alert(`Cloudflare backup saved (${res.count} projects):\n${res.outPath}`);
  } catch (err) {
    alert(err.message || 'Cloud backup failed.');
  }
});
document.getElementById('btn-cloud-restore').addEventListener('click', async () => {
  try {
    const res = await api.cloud.restoreBackup();
    if (!res.canceled) {
      await refreshProjectsList();
      alert(`Restored ${res.restored} customer project(s) to Cloudflare D1!`);
    }
  } catch (err) {
    alert(err.message || 'Cloud restore failed.');
  }
});

(async () => {
  renderDeployAnimations();
  renderHubStatus(await api.getStatus());
  await refreshProjectsList();
  await refreshCloudBadge();
  if (window.__auraWebNeedsAuth) {
    document.getElementById('btn-cloud-settings').click();
  }
})();
