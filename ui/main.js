import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
import {
  cycleLangMode,
  getActiveLang,
  getLangMode,
  getPlaceLabel,
  setHostLocale,
  syncDocumentLang,
  t,
} from './i18n.js';
import {
  escapeHtml,
  formatBytes,
  formatDate,
  getKindBadge,
  renderBinary,
  renderCode,
  renderDocx,
  renderImage,
  renderJson,
  renderMarkdown,
  renderMedia,
  renderPdf,
  renderPptx,
  renderSpreadsheet,
  renderZip,
} from './renderers.js';

const app = new App({ name: 'FilePreview', version: '1.1.0' }, {});

const state = {
  view: 'home', // 'home' | 'dir' | 'file'
  currentPath: '',
  currentDir: '',
  zipParentPath: null,
  lastHomeData: null,
  lastDirListing: null,
  lastPayload: null,
  canAttachContext: false,
};

const els = {
  pathForm: document.getElementById('path-form'),
  pathInput: document.getElementById('path-input'),
  btnGo: document.getElementById('btn-go'),
  btnHome: document.getElementById('btn-home'),
  btnBrowse: document.getElementById('btn-browse'),
  btnBackZip: document.getElementById('btn-back-zip'),
  btnReload: document.getElementById('btn-reload'),
  btnAttach: document.getElementById('btn-attach'),
  btnReveal: document.getElementById('btn-reveal'),
  btnOpenExt: document.getElementById('btn-open-ext'),
  btnLang: document.getElementById('btn-lang'),
  fileHeader: document.getElementById('file-header'),
  fileBadge: document.getElementById('file-badge'),
  fileTitle: document.getElementById('file-title'),
  fileMeta: document.getElementById('file-meta'),
  content: document.getElementById('content'),
  toast: document.getElementById('toast'),
  initLoadingText: document.getElementById('init-loading-text'),
};

function applyStaticTranslations() {
  syncDocumentLang();
  const mode = getLangMode();
  els.btnHome.title = t('homeTitle');
  els.btnBrowse.title = t('browseTitle');
  els.btnBackZip.textContent = t('backToZip');
  els.btnBackZip.title = t('backToZipTitle');
  els.pathInput.placeholder = t('pathPlaceholder');
  els.btnGo.textContent = t('openBtn');
  els.btnGo.title = t('openBtnTitle');
  els.btnReload.title = t('reloadTitle');
  els.btnAttach.textContent = t('attachBtn');
  els.btnAttach.title = t('attachTitle');
  els.btnReveal.title = t('revealTitle');
  els.btnOpenExt.textContent = t('openExtBtn');
  els.btnOpenExt.title = t('openExtTitle');
  els.btnLang.textContent = t('langBadge', mode);
  els.btnLang.title = t('langTitle', mode);
  if (els.initLoadingText) {
    els.initLoadingText.textContent = t('connecting');
  }
}

function rerenderActiveView() {
  applyStaticTranslations();
  if (state.view === 'home' && state.lastHomeData) {
    renderHome(state.lastHomeData);
  } else if (state.view === 'dir' && state.lastDirListing) {
    renderDirectory(state.lastDirListing);
  } else if (state.view === 'file' && state.lastPayload) {
    renderLoadedPayload(state.lastPayload);
  }
}

// Apply browser/OS locale immediately before host handshake completes
applyStaticTranslations();

let toastTimer = null;
function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 2400);
}

async function copyText(text, successMsg) {
  const msg = successMsg || t('copiedDefault');
  try {
    await navigator.clipboard.writeText(text);
    showToast(msg);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(msg);
  }
}

function showLoading(msg) {
  els.content.innerHTML = `
    <div class="loading-state">
      <div class="spinner"></div>
      <p>${escapeHtml(msg || t('loading'))}</p>
    </div>
  `;
}

function showError(title, msg) {
  els.content.innerHTML = `
    <div class="scroll-body">
      <div class="error-card">
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(msg)}</p>
      </div>
    </div>
  `;
}

function updateToolbarState() {
  const isFile = state.view === 'file' && Boolean(state.currentPath);
  const isZipEntry = Boolean(state.zipParentPath);
  els.btnBackZip.classList.toggle('hidden', !isZipEntry);
  els.btnReload.classList.toggle('hidden', state.view === 'home');
  els.btnReveal.classList.toggle('hidden', !isFile || isZipEntry);
  els.btnOpenExt.classList.toggle('hidden', !isFile || isZipEntry);
  els.btnAttach.classList.toggle('hidden', !isFile || !state.canAttachContext);
  els.fileHeader.classList.toggle('hidden', !isFile);
}

async function callTool(name, args = {}) {
  const res = await app.callServerTool({ name, arguments: args });
  if (res?.isError) {
    const errText =
      res?.structuredContent?.error ||
      res?.content?.map((c) => c.text).join('\n') ||
      t('errToolCall');
    throw new Error(errText);
  }
  return res?.structuredContent;
}

/* =========================
   HOME VIEW
========================= */
async function openHome(preloadedData = null) {
  state.view = 'home';
  state.zipParentPath = null;
  state.lastPayload = null;
  updateToolbarState();

  if (!preloadedData) showLoading(t('loadingHome'));
  try {
    const data = preloadedData || (await callTool('app_get_recent'));
    state.lastHomeData = data;
    renderHome(data);
  } catch (err) {
    showError(t('errLoadHome'), err.message);
  }
}

function renderHome(data) {
  const recent = data?.recent || [];
  const places = data?.places || [];
  const drives = data?.drives || [];

  const supportedPills = [
    [t('pillSpreadsheet'), 'badge-spreadsheet'],
    [t('pillDocx'), 'badge-docx'],
    [t('pillPptx'), 'badge-pptx'],
    [t('pillPdf'), 'badge-pdf'],
    [t('pillMarkdown'), 'badge-markdown'],
    [t('pillJson'), 'badge-json'],
    [t('pillCode'), 'badge-code'],
    [t('pillImage'), 'badge-image'],
    [t('pillMedia'), 'badge-audio'],
    [t('pillZip'), 'badge-zip'],
  ];

  els.content.innerHTML = `
    <div class="scroll-body">
      <div class="home-container">
        <section class="hero-card">
          <h2>${escapeHtml(t('heroTitle'))}</h2>
          <p>${escapeHtml(t('heroDesc'))}</p>
          <div class="format-pills">
            ${supportedPills
              .map(([label, cls]) => `<span class="type-badge ${cls}">${escapeHtml(label)}</span>`)
              .join('')}
          </div>
        </section>

        <section>
          <div class="section-header">
            <h3>${escapeHtml(t('quickPlacesTitle'))}</h3>
          </div>
          <div class="quick-grid" id="quick-grid">
            ${places
              .map(
                (p) =>
                  `<button class="quick-card" data-dir="${escapeHtml(p.path)}">📁 ${escapeHtml(getPlaceLabel(p))}</button>`
              )
              .join('')}
            ${drives
              .map(
                (d) =>
                  `<button class="quick-card" data-dir="${escapeHtml(d.path)}">💾 ${escapeHtml(t('localDisk', d.name))}</button>`
              )
              .join('')}
          </div>
        </section>

        <section>
          <div class="section-header">
            <h3>${escapeHtml(t('recentTitle', recent.length))}</h3>
            ${
              recent.length
                ? `<button id="clear-recent" class="chip-btn">${escapeHtml(t('clearRecent'))}</button>`
                : ''
            }
          </div>
          ${
            recent.length
              ? `
            <div class="file-list" id="recent-list">
              ${recent
                .map((item) => {
                  const ext = item.ext || '';
                  const badge = getKindBadge(guessKindFromExt(ext), ext);
                  return `
                    <div class="file-row" data-open="${escapeHtml(item.path)}">
                      <span class="type-badge ${badge.cls}">${escapeHtml(badge.label)}</span>
                      <div class="file-row-info">
                        <div class="file-row-name">${escapeHtml(item.fileName)}</div>
                        <div class="file-row-sub">${escapeHtml(item.path)}</div>
                      </div>
                      <span class="file-row-meta">${formatBytes(item.size)}</span>
                      <button class="row-delete" data-del="${escapeHtml(item.path)}" title="${escapeHtml(t('removeRecord'))}">✕</button>
                    </div>
                  `;
                })
                .join('')}
            </div>
          `
              : `<div class="hero-card" style="text-align:center;color:var(--text-secondary)">${escapeHtml(t('emptyRecent'))}</div>`
          }
        </section>
      </div>
    </div>
  `;

  els.content.querySelector('#quick-grid')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.quick-card');
    if (btn?.dataset.dir) openDirectory(btn.dataset.dir);
  });

  els.content.querySelector('#recent-list')?.addEventListener('click', async (e) => {
    const delBtn = e.target.closest('.row-delete');
    if (delBtn) {
      e.stopPropagation();
      const updated = await callTool('app_remove_recent', { path: delBtn.dataset.del });
      state.lastHomeData = { ...data, recent: updated.recent };
      renderHome(state.lastHomeData);
      return;
    }
    const row = e.target.closest('.file-row');
    if (row?.dataset.open) openPath(row.dataset.open);
  });

  els.content.querySelector('#clear-recent')?.addEventListener('click', async () => {
    const updated = await callTool('app_remove_recent', { path: '' });
    state.lastHomeData = { ...data, recent: updated.recent };
    renderHome(state.lastHomeData);
  });
}

function guessKindFromExt(ext) {
  const e = (ext || '').toLowerCase();
  if (['.xlsx', '.xls', '.xlsm', '.xlsb', '.ods', '.csv', '.tsv'].includes(e)) return 'spreadsheet';
  if (e === '.docx') return 'docx';
  if (e === '.pptx') return 'pptx';
  if (e === '.pdf') return 'pdf';
  if (['.md', '.markdown', '.mdx'].includes(e)) return 'markdown';
  if (['.json', '.jsonl', '.jsonc'].includes(e)) return 'json';
  if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.ico'].includes(e)) return 'image';
  if (['.mp3', '.wav', '.ogg', '.m4a', '.flac'].includes(e)) return 'audio';
  if (['.mp4', '.webm', '.mov'].includes(e)) return 'video';
  if (['.zip', '.jar', '.whl', '.epub'].includes(e)) return 'zip';
  return 'code';
}

/* =========================
   DIRECTORY BROWSER VIEW
========================= */
async function openDirectory(dirPath = '') {
  state.view = 'dir';
  state.zipParentPath = null;
  state.currentDir = dirPath;
  state.currentPath = dirPath;
  els.pathInput.value = dirPath;
  updateToolbarState();
  showLoading(t('loadingDir', dirPath));

  try {
    const listing = await callTool('app_list_dir', { path: dirPath });
    state.lastDirListing = listing;
    renderDirectory(listing);
  } catch (err) {
    showError(t('errLoadDir'), err.message);
  }
}

function renderDirectory(listing) {
  let filter = '';
  const entries = listing.entries || [];

  els.content.innerHTML = `
    <div class="subbar">
      ${
        listing.parentPath !== null && listing.parentPath !== undefined
          ? `<button id="dir-up" class="chip-btn">${escapeHtml(t('dirUp'))}</button>`
          : ''
      }
      <input id="dir-filter" class="search-input" type="text" placeholder="${escapeHtml(t('dirFilterPlaceholder'))}" />
      <div class="subbar-spacer"></div>
      <span id="dir-stat" class="subbar-stat"></span>
    </div>
    <div class="scroll-body" style="padding:12px">
      <div id="dir-list" class="file-list"></div>
    </div>
  `;

  const listEl = els.content.querySelector('#dir-list');
  const statEl = els.content.querySelector('#dir-stat');
  const filterInput = els.content.querySelector('#dir-filter');

  function draw() {
    const q = filter.trim().toLowerCase();
    const shown = entries.filter((e) => !q || e.name.toLowerCase().includes(q));
    statEl.textContent = t('dirStat', shown.length, Boolean(listing.truncated));
    if (shown.length === 0) {
      listEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--text-tertiary)">${escapeHtml(t('dirEmpty'))}</div>`;
      return;
    }
    listEl.innerHTML = shown
      .map((item) => {
        const badge = getKindBadge(item.kind, item.ext);
        return `
          <div class="file-row" data-path="${escapeHtml(item.path)}" data-dir="${item.isDirectory ? '1' : '0'}">
            <span class="type-badge ${badge.cls}">${escapeHtml(badge.label)}</span>
            <div class="file-row-info">
              <div class="file-row-name">${item.isDirectory ? '📁 ' : ''}${escapeHtml(item.name)}</div>
            </div>
            <span class="file-row-meta">${item.isDirectory ? '' : formatBytes(item.size)}</span>
            <span class="file-row-meta" style="min-width:115px;text-align:right">${formatDate(item.mtime)}</span>
          </div>
        `;
      })
      .join('');
  }

  els.content.querySelector('#dir-up')?.addEventListener('click', () => {
    openDirectory(listing.parentPath);
  });

  listEl.addEventListener('click', (e) => {
    const row = e.target.closest('.file-row');
    if (!row) return;
    if (row.dataset.dir === '1') {
      openDirectory(row.dataset.path);
    } else {
      openFile(row.dataset.path);
    }
  });

  filterInput.addEventListener('input', () => {
    filter = filterInput.value;
    draw();
  });

  draw();
}

/* =========================
   FILE PREVIEW VIEW
========================= */
async function openPath(rawPath, options = {}) {
  const trimmed = (rawPath || '').trim();
  if (!trimmed) {
    openHome();
    return;
  }
  await openFile(trimmed, options);
}

async function openFile(filePath, options = {}) {
  state.zipParentPath = null;
  state.currentPath = filePath;
  els.pathInput.value = filePath;
  showLoading(t('loadingFile', filePath.split(/[\\/]/).pop() || filePath));

  try {
    const payload = await callTool('app_load_file', {
      path: filePath,
      sheetName: options.sheetName,
      offset: options.offset ?? 0,
      limit: options.limit ?? 500,
    });

    if (payload?.meta?.isDirectory || payload?.data?.kind === 'directory') {
      await openDirectory(payload.meta.path);
      return;
    }

    state.view = 'file';
    state.currentPath = payload.meta.path;
    state.currentDir = payload.meta.dir || '';
    state.lastPayload = payload;
    els.pathInput.value = payload.meta.path;
    renderLoadedPayload(payload);
  } catch (err) {
    state.view = 'file';
    updateToolbarState();
    showError(t('errOpenFile'), err.message);
  }
}

async function openZipEntry(zipPath, entryPath, options = {}) {
  state.zipParentPath = zipPath;
  showLoading(t('loadingZipEntry', entryPath));
  try {
    const payload = await callTool('app_preview_zip_entry', {
      zipPath,
      entryPath,
      sheetName: options.sheetName,
      offset: options.offset ?? 0,
      limit: options.limit ?? 500,
    });
    state.view = 'file';
    state.lastPayload = payload;
    renderLoadedPayload(payload);
  } catch (err) {
    showError(t('errOpenZipEntry'), err.message);
  }
}

function renderLoadedPayload(payload) {
  const { meta, data } = payload;
  const badge = getKindBadge(data.kind, meta.ext);
  els.fileBadge.className = `type-badge ${badge.cls}`;
  els.fileBadge.textContent = badge.label;
  els.fileTitle.textContent = meta.isZipEntry ? `${meta.fileName}${t('inArchiveSuffix')}` : meta.fileName;
  els.fileTitle.title = meta.path;

  const metaParts = [formatBytes(meta.size)];
  if (meta.mtime) metaParts.push(formatDate(meta.mtime));
  if (data.kind === 'spreadsheet' && data.sheetNames?.length) {
    metaParts.unshift(t('sheetsCount', data.sheetNames.length));
  }
  if (data.kind === 'pptx') {
    metaParts.unshift(t('slidesCount', data.slideCount));
  }
  els.fileMeta.textContent = metaParts.join(' · ');

  updateToolbarState();

  const callbacks = {
    onCopy: copyText,
    onOpenExternal: () => triggerExternalOpen(false),
    onRevealExternal: () => triggerExternalOpen(true),
    onOpenZipEntry: (zipPath, entryPath) => openZipEntry(zipPath, entryPath),
    onReloadSpreadsheet: (opts) => {
      if (state.zipParentPath && meta.entryPath) {
        openZipEntry(state.zipParentPath, meta.entryPath, opts);
      } else {
        openFile(meta.path, opts);
      }
    },
  };

  switch (data.kind) {
    case 'spreadsheet':
      renderSpreadsheet(els.content, payload, callbacks);
      break;
    case 'docx':
      renderDocx(els.content, payload, callbacks);
      break;
    case 'pptx':
      renderPptx(els.content, payload, callbacks);
      break;
    case 'pdf':
      renderPdf(els.content, payload, callbacks);
      break;
    case 'markdown':
      renderMarkdown(els.content, payload, callbacks);
      break;
    case 'json':
      renderJson(els.content, payload, callbacks);
      break;
    case 'code':
      renderCode(els.content, payload, callbacks);
      break;
    case 'image':
      renderImage(els.content, payload, callbacks);
      break;
    case 'audio':
    case 'video':
      renderMedia(els.content, payload, callbacks);
      break;
    case 'zip':
      renderZip(els.content, payload, callbacks);
      break;
    default:
      renderBinary(els.content, payload, callbacks);
      break;
  }
}

async function triggerExternalOpen(reveal) {
  if (!state.currentPath || state.zipParentPath) return;
  try {
    await callTool('app_open_external', { path: state.currentPath, reveal });
    showToast(reveal ? t('revealedToast') : t('openedExtToast'));
  } catch (err) {
    showToast(t('openExtFailed', err.message));
  }
}

function buildContextSummary(payload) {
  if (!payload) return '';
  const { meta, data } = payload;
  const header = t('ctxHeader', meta.path, formatBytes(meta.size));
  const sep = getActiveLang() === 'zh' ? '、' : ', ';
  if (data.kind === 'spreadsheet') {
    const sample = (data.rows || [])
      .slice(0, 30)
      .map((r) => r.map((c) => (c && typeof c === 'object' ? c.v : c ?? '')).join('\t'))
      .join('\n');
    return `${header}\n${t('ctxSheet', data.activeSheet, data.totalRows, data.totalCols, (data.sheetNames || []).join(sep))}\n${sample}`;
  }
  if (data.kind === 'docx') {
    return `${header}\n${t('ctxDocx', data.charCount)}\n${data.excerpt || ''}`;
  }
  if (data.kind === 'pptx') {
    const outline = (data.slides || [])
      .map((s) => `P${s.index}: ${s.title || t('pptDefaultTitle', s.index)}`)
      .join('\n');
    return `${header}\n${t('ctxPptx', data.slideCount)}\n${outline}`;
  }
  if (data.text) {
    return `${header}\n${t('ctxText')}\n${data.text.slice(0, 2500)}`;
  }
  return header;
}

/* =========================
   UI EVENTS
========================= */
els.pathForm.addEventListener('submit', (e) => {
  e.preventDefault();
  openPath(els.pathInput.value);
});

els.btnHome.addEventListener('click', () => openHome());
els.btnBrowse.addEventListener('click', () => openDirectory(state.currentDir || ''));
els.btnBackZip.addEventListener('click', () => {
  if (state.zipParentPath) openFile(state.zipParentPath);
});
els.btnReload.addEventListener('click', () => {
  if (state.view === 'dir') openDirectory(state.currentDir);
  else if (state.zipParentPath && state.lastPayload?.meta?.entryPath) {
    openZipEntry(state.zipParentPath, state.lastPayload.meta.entryPath);
  } else if (state.currentPath) {
    openFile(state.currentPath);
  }
});
els.btnOpenExt.addEventListener('click', () => triggerExternalOpen(false));
els.btnReveal.addEventListener('click', () => triggerExternalOpen(true));
els.btnLang.addEventListener('click', () => {
  const { mode, lang } = cycleLangMode();
  rerenderActiveView();
  showToast(t('langSwitched', mode, lang));
});
els.btnAttach.addEventListener('click', async () => {
  if (!state.lastPayload || !state.canAttachContext) return;
  try {
    const summary = buildContextSummary(state.lastPayload);
    await app.updateModelContext({
      content: [
        {
          type: 'text',
          text: summary,
          _meta: {
            'com.google.antigravity/ui': {
              label: t('attachPillLabel', state.lastPayload.meta.fileName),
            },
          },
        },
      ],
    });
    showToast(t('attachedToast'));
  } catch (err) {
    showToast(t('attachFailed', err.message));
  }
});

/* =========================
   MCP APP LIFECYCLE
========================= */
function applyHostContext(ctx, shouldRerender = false) {
  if (!ctx) return;
  if (ctx.theme) {
    applyDocumentTheme(ctx.theme);
    document.documentElement.dataset.theme = ctx.theme;
  }
  if (ctx.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
  if (ctx.locale) {
    const prevLang = getActiveLang();
    setHostLocale(ctx.locale);
    if (shouldRerender && getActiveLang() !== prevLang) {
      rerenderActiveView();
    } else {
      applyStaticTranslations();
    }
  }
}

let handledInitialResult = false;

app.ontoolinput = ({ arguments: args }) => {
  if (args?.path) {
    els.pathInput.value = args.path;
    showLoading(t('openingPath', args.path));
  }
};

app.ontoolresult = (result) => {
  handledInitialResult = true;
  const sc = result?.structuredContent;
  if (!sc) {
    openHome();
    return;
  }
  if (sc.error) {
    showError(t('errPreview'), sc.error);
    return;
  }
  if (sc.mode === 'file' && sc.path) {
    openFile(sc.path, { sheetName: sc.sheetName || undefined });
  } else if (sc.mode === 'directory' && sc.path) {
    openDirectory(sc.path);
  } else {
    openHome(sc.recent ? sc : null);
  }
};

app.onhostcontextchanged = (ctx) => {
  applyHostContext(ctx, true);
};

let pendingPollInFlight = false;
async function checkPendingOpenFromExternal() {
  if (pendingPollInFlight) return false;
  pendingPollInFlight = true;
  try {
    const res = await callTool('app_poll_pending_open');
    if (res?.path) {
      await openFile(res.path);
      return true;
    }
  } catch {
    // Ignore transient polling errors
  } finally {
    pendingPollInFlight = false;
  }
  return false;
}

async function init() {
  await app.connect();
  const ctx = app.getHostContext();
  applyHostContext(ctx, false);
  const caps = app.getHostCapabilities();
  state.canAttachContext = Boolean(caps?.updateModelContext);
  updateToolbarState();

  setTimeout(async () => {
    if (!handledInitialResult) {
      const opened = await checkPendingOpenFromExternal();
      if (!opened) {
        openHome();
      }
    }
  }, 150);

  setInterval(() => {
    if (document.visibilityState === 'visible') {
      checkPendingOpenFromExternal();
    }
  }, 1200);
}

init().catch((err) => {
  showError(t('errInit'), err?.message || String(err));
});
