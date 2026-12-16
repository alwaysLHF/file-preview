import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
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

const app = new App({ name: 'FilePreview', version: '1.0.0' }, {});

const state = {
  view: 'home', // 'home' | 'dir' | 'file'
  currentPath: '',
  currentDir: '',
  zipParentPath: null,
  lastPayload: null,
  canAttachContext: false,
};

const els = {
  pathForm: document.getElementById('path-form'),
  pathInput: document.getElementById('path-input'),
  btnHome: document.getElementById('btn-home'),
  btnBrowse: document.getElementById('btn-browse'),
  btnBackZip: document.getElementById('btn-back-zip'),
  btnReload: document.getElementById('btn-reload'),
  btnAttach: document.getElementById('btn-attach'),
  btnReveal: document.getElementById('btn-reveal'),
  btnOpenExt: document.getElementById('btn-open-ext'),
  fileHeader: document.getElementById('file-header'),
  fileBadge: document.getElementById('file-badge'),
  fileTitle: document.getElementById('file-title'),
  fileMeta: document.getElementById('file-meta'),
  content: document.getElementById('content'),
  toast: document.getElementById('toast'),
};

let toastTimer = null;
function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 2400);
}

async function copyText(text, successMsg = '已复制到剪贴板') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(successMsg);
  }
}

function showLoading(msg = '正在加载…') {
  els.content.innerHTML = `
    <div class="loading-state">
      <div class="spinner"></div>
      <p>${escapeHtml(msg)}</p>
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
      '调用工具失败';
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

  if (!preloadedData) showLoading('正在加载主页…');
  try {
    const data = preloadedData || (await callTool('app_get_recent'));
    renderHome(data);
  } catch (err) {
    showError('加载主页失败', err.message);
  }
}

function renderHome(data) {
  const recent = data?.recent || [];
  const places = data?.places || [];
  const drives = data?.drives || [];

  const supportedPills = [
    ['Excel / CSV', 'badge-spreadsheet'],
    ['Word (.docx)', 'badge-docx'],
    ['PPT (.pptx)', 'badge-pptx'],
    ['PDF', 'badge-pdf'],
    ['Markdown', 'badge-markdown'],
    ['JSON / JSONL', 'badge-json'],
    ['代码 / 文本', 'badge-code'],
    ['图片 / SVG', 'badge-image'],
    ['音频 / 视频', 'badge-audio'],
    ['ZIP 压缩包', 'badge-zip'],
  ];

  els.content.innerHTML = `
    <div class="scroll-body">
      <div class="home-container">
        <section class="hero-card">
          <h2>通用本地文件预览器</h2>
          <p>在上方地址栏粘贴任意本地文件路径（支持直接粘贴带引号的路径或目录），或点击下方快捷入口浏览并预览。</p>
          <div class="format-pills">
            ${supportedPills
              .map(([label, cls]) => `<span class="type-badge ${cls}">${label}</span>`)
              .join('')}
          </div>
        </section>

        <section>
          <div class="section-header">
            <h3>常用目录与磁盘</h3>
          </div>
          <div class="quick-grid" id="quick-grid">
            ${places
              .map(
                (p) =>
                  `<button class="quick-card" data-dir="${escapeHtml(p.path)}">📁 ${escapeHtml(p.label)}</button>`
              )
              .join('')}
            ${drives
              .map(
                (d) =>
                  `<button class="quick-card" data-dir="${escapeHtml(d.path)}">💾 本地磁盘 (${escapeHtml(d.name)})</button>`
              )
              .join('')}
          </div>
        </section>

        <section>
          <div class="section-header">
            <h3>最近打开 (${recent.length})</h3>
            ${
              recent.length
                ? `<button id="clear-recent" class="chip-btn">清空记录</button>`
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
                      <button class="row-delete" data-del="${escapeHtml(item.path)}" title="移除记录">✕</button>
                    </div>
                  `;
                })
                .join('')}
            </div>
          `
              : `<div class="hero-card" style="text-align:center;color:var(--text-secondary)">暂无最近打开的文件。可在上方输入路径，或点击磁盘目录开始浏览。</div>`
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
      renderHome({ ...data, recent: updated.recent });
      return;
    }
    const row = e.target.closest('.file-row');
    if (row?.dataset.open) openPath(row.dataset.open);
  });

  els.content.querySelector('#clear-recent')?.addEventListener('click', async () => {
    const updated = await callTool('app_remove_recent', { path: '' });
    renderHome({ ...data, recent: updated.recent });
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
  showLoading(`正在读取目录 ${dirPath || '磁盘列表'}…`);

  try {
    const listing = await callTool('app_list_dir', { path: dirPath });
    renderDirectory(listing);
  } catch (err) {
    showError('读取目录失败', err.message);
  }
}

function renderDirectory(listing) {
  let filter = '';
  const entries = listing.entries || [];

  els.content.innerHTML = `
    <div class="subbar">
      ${
        listing.parentPath !== null && listing.parentPath !== undefined
          ? `<button id="dir-up" class="chip-btn">↑ 上一级</button>`
          : ''
      }
      <input id="dir-filter" class="search-input" type="text" placeholder="按文件名筛选…" />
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
    statEl.textContent = `共 ${shown.length} 项${listing.truncated ? '（仅显示前 1000 项）' : ''}`;
    if (shown.length === 0) {
      listEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--text-tertiary)">没有匹配的文件或文件夹</div>`;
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
  showLoading(`正在解析 ${filePath.split(/[\\/]/).pop() || filePath}…`);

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
    showError('无法打开文件', err.message);
  }
}

async function openZipEntry(zipPath, entryPath, options = {}) {
  state.zipParentPath = zipPath;
  showLoading(`正在从压缩包解压并预览 ${entryPath}…`);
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
    showError('无法预览压缩包内文件', err.message);
  }
}

function renderLoadedPayload(payload) {
  const { meta, data } = payload;
  const badge = getKindBadge(data.kind, meta.ext);
  els.fileBadge.className = `type-badge ${badge.cls}`;
  els.fileBadge.textContent = badge.label;
  els.fileTitle.textContent = meta.isZipEntry ? `${meta.fileName}（压缩包内）` : meta.fileName;
  els.fileTitle.title = meta.path;

  const metaParts = [formatBytes(meta.size)];
  if (meta.mtime) metaParts.push(formatDate(meta.mtime));
  if (data.kind === 'spreadsheet' && data.sheetNames?.length) {
    metaParts.unshift(`${data.sheetNames.length} 个工作表`);
  }
  if (data.kind === 'pptx') {
    metaParts.unshift(`${data.slideCount} 页幻灯片`);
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
    showToast(reveal ? '已在资源管理器中定位' : '已调用系统默认程序打开');
  } catch (err) {
    showToast(`打开失败：${err.message}`);
  }
}

function buildContextSummary(payload) {
  if (!payload) return '';
  const { meta, data } = payload;
  const header = `当前正在预览文件：${meta.path}（${formatBytes(meta.size)}）`;
  if (data.kind === 'spreadsheet') {
    const sample = (data.rows || [])
      .slice(0, 30)
      .map((r) => r.map((c) => (c && typeof c === 'object' ? c.v : c ?? '')).join('\t'))
      .join('\n');
    return `${header}\n当前工作表：${data.activeSheet}（共 ${data.totalRows} 行 × ${data.totalCols} 列，全部工作表：${(data.sheetNames || []).join('、')}）\n前 30 行预览：\n${sample}`;
  }
  if (data.kind === 'docx') {
    return `${header}\nWord 文档摘要（约 ${data.charCount} 字）：\n${data.excerpt || ''}`;
  }
  if (data.kind === 'pptx') {
    const outline = (data.slides || [])
      .map((s) => `P${s.index}: ${s.title}`)
      .join('\n');
    return `${header}\nPPT 共 ${data.slideCount} 页，大纲：\n${outline}`;
  }
  if (data.text) {
    return `${header}\n文本预览（前 2500 字符）：\n${data.text.slice(0, 2500)}`;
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
              label: `预览文件: ${state.lastPayload.meta.fileName}`,
            },
          },
        },
      ],
    });
    showToast('已将当前文件摘要附加到下次对话');
  } catch (err) {
    showToast(`附加上下文失败：${err.message}`);
  }
});

/* =========================
   MCP APP LIFECYCLE
========================= */
function applyHostTheme(ctx) {
  if (!ctx) return;
  if (ctx.theme) {
    applyDocumentTheme(ctx.theme);
    document.documentElement.dataset.theme = ctx.theme;
  }
  if (ctx.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
}

let handledInitialResult = false;

app.ontoolinput = ({ arguments: args }) => {
  if (args?.path) {
    els.pathInput.value = args.path;
    showLoading(`正在打开 ${args.path}…`);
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
    showError('预览失败', sc.error);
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
  applyHostTheme(ctx);
};

async function init() {
  await app.connect();
  const ctx = app.getHostContext();
  applyHostTheme(ctx);
  const caps = app.getHostCapabilities();
  state.canAttachContext = Boolean(caps?.updateModelContext);
  updateToolbarState();

  // If opened standalone without an immediate tool result, load Home
  setTimeout(() => {
    if (!handledInitialResult) {
      openHome();
    }
  }, 150);
}

init().catch((err) => {
  showError('初始化预览应用失败', err?.message || String(err));
});
