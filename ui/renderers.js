import { marked } from 'marked';
import * as pdfjsLib from 'pdfjs-dist/build/pdf.min.mjs';
import * as pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs';

// Run PDF.js worker logic in-thread so it works under strict CSP (default-src 'none')
if (!globalThis.pdfjsWorker) {
  globalThis.pdfjsWorker = pdfjsWorker;
}

marked.setOptions({
  gfm: true,
  breaks: true,
});

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

export function formatBytes(bytes) {
  if (bytes === null || bytes === undefined) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function formatDate(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return iso;
  }
}

export function colIndexToLetter(idx) {
  let n = idx;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode((n % 26) + 65) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

export function getKindBadge(kind, ext = '') {
  const map = {
    spreadsheet: { label: ext ? ext.replace('.', '').toUpperCase() : 'XLSX', cls: 'badge-spreadsheet' },
    docx: { label: 'WORD', cls: 'badge-docx' },
    pptx: { label: 'PPT', cls: 'badge-pptx' },
    pdf: { label: 'PDF', cls: 'badge-pdf' },
    markdown: { label: 'MD', cls: 'badge-markdown' },
    json: { label: 'JSON', cls: 'badge-json' },
    code: { label: ext ? ext.replace('.', '').toUpperCase() : 'TEXT', cls: 'badge-code' },
    image: { label: ext ? ext.replace('.', '').toUpperCase() : 'IMG', cls: 'badge-image' },
    audio: { label: 'AUDIO', cls: 'badge-audio' },
    video: { label: 'VIDEO', cls: 'badge-video' },
    zip: { label: 'ZIP', cls: 'badge-zip' },
    dir: { label: 'DIR', cls: 'badge-dir' },
    binary: { label: ext ? ext.replace('.', '').toUpperCase() : 'BIN', cls: 'badge-binary' },
  };
  return map[kind] || map.binary;
}

function getCellText(cell) {
  if (cell === null || cell === undefined) return '';
  if (typeof cell === 'string') return cell;
  return cell.v ?? '';
}

function getCellNumeric(cell) {
  if (cell && typeof cell === 'object' && typeof cell.n === 'number') return cell.n;
  const txt = getCellText(cell).replace(/[,¥$%]/g, '').trim();
  if (txt !== '' && !Number.isNaN(Number(txt))) return Number(txt);
  return null;
}

/* =========================
   1. SPREADSHEET RENDERER
========================= */
export function renderSpreadsheet(container, payload, callbacks) {
  const { data } = payload;
  const rows = data.rows || [];
  const totalCols = data.totalCols || 0;
  const offset = data.offset || 0;
  const limit = data.limit || 500;
  const startRowIndex = data.startRowIndex || 0;
  const startColIndex = data.startColIndex || 0;
  const hasMerges = (data.merges || []).length > 0;

  let query = '';
  let filterMatchesOnly = false;
  let freezeFirstRow = offset === 0 && rows.length > 1;
  let sortCol = null;
  let sortDir = 0; // 1 asc, -1 desc

  container.innerHTML = `
    <div class="subbar">
      <input id="sheet-search" class="search-input" type="text" placeholder="搜索表格内容…" />
      <button id="sheet-filter-btn" class="chip-btn" title="仅显示包含搜索关键词的行">仅看匹配行</button>
      <button id="sheet-freeze-btn" class="chip-btn ${freezeFirstRow ? 'active' : ''}" title="冻结首行作为表头">冻结首行</button>
      <button id="sheet-copy-csv" class="chip-btn" title="复制当前页为制表符表格（可直接粘贴回 Excel）">复制当前页</button>
      <div class="subbar-spacer"></div>
      <span id="sheet-stat" class="subbar-stat"></span>
      ${
        data.totalRows > limit
          ? `
        <button id="sheet-prev-page" class="chip-btn" ${offset <= 0 ? 'disabled' : ''}>上一页</button>
        <button id="sheet-next-page" class="chip-btn" ${!data.hasMore ? 'disabled' : ''}>下一页</button>
      `
          : ''
      }
    </div>
    <div class="formula-bar">
      <span id="cell-ref" class="cell-ref">—</span>
      <span id="cell-formula" class="cell-formula">点击任意单元格查看完整内容与公式</span>
      <button id="cell-copy" class="chip-btn hidden">复制单元格</button>
    </div>
    <div class="sheet-viewport" id="sheet-viewport"></div>
    <div class="sheet-tabs-bar" id="sheet-tabs"></div>
  `;

  const searchInput = container.querySelector('#sheet-search');
  const filterBtn = container.querySelector('#sheet-filter-btn');
  const freezeBtn = container.querySelector('#sheet-freeze-btn');
  const copyCsvBtn = container.querySelector('#sheet-copy-csv');
  const statEl = container.querySelector('#sheet-stat');
  const cellRefEl = container.querySelector('#cell-ref');
  const cellFormulaEl = container.querySelector('#cell-formula');
  const cellCopyBtn = container.querySelector('#cell-copy');
  const viewport = container.querySelector('#sheet-viewport');
  const tabsEl = container.querySelector('#sheet-tabs');

  let selectedCellText = '';

  // Render Sheet Tabs
  const metaMap = new Map((data.sheetMeta || []).map((m) => [m.name, m]));
  tabsEl.innerHTML = (data.sheetNames || [])
    .map((name) => {
      const m = metaMap.get(name);
      const active = name === data.activeSheet ? 'active' : '';
      const count = m ? `<span class="sheet-tab-count">${m.rows}×${m.cols}</span>` : '';
      return `<button class="sheet-tab ${active}" data-sheet="${escapeHtml(name)}">${escapeHtml(name)}${count}</button>`;
    })
    .join('');

  tabsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.sheet-tab');
    if (!btn) return;
    const sheet = btn.dataset.sheet;
    if (sheet && sheet !== data.activeSheet) {
      callbacks.onReloadSpreadsheet({ sheetName: sheet, offset: 0 });
    }
  });

  // Pagination buttons
  const prevBtn = container.querySelector('#sheet-prev-page');
  const nextBtn = container.querySelector('#sheet-next-page');
  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      callbacks.onReloadSpreadsheet({ sheetName: data.activeSheet, offset: Math.max(0, offset - limit) });
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      callbacks.onReloadSpreadsheet({ sheetName: data.activeSheet, offset: offset + limit });
    });
  }

  // Merge lookup maps (only active when not sorting/filtering)
  const mergeStartMap = new Map();
  const mergeSkipSet = new Set();
  for (const m of data.merges || []) {
    const sr = Math.max(m.sr, offset) - offset;
    const er = Math.min(m.er, offset + rows.length - 1) - offset;
    const sc = m.sc;
    const ec = Math.min(m.ec, totalCols - 1);
    if (sr > er || sc > ec) continue;
    mergeStartMap.set(`${sr}:${sc}`, { rowSpan: er - sr + 1, colSpan: ec - sc + 1 });
    for (let r = sr; r <= er; r++) {
      for (let c = sc; c <= ec; c++) {
        if (r === sr && c === sc) continue;
        mergeSkipSet.add(`${r}:${c}`);
      }
    }
  }

  function renderTable() {
    if (rows.length === 0 || totalCols === 0) {
      viewport.innerHTML = `<div class="empty-state"><p>当前工作表为空</p></div>`;
      statEl.textContent = '0 行 × 0 列';
      return;
    }

    const q = query.trim().toLowerCase();
    const useMerges = hasMerges && !filterMatchesOnly && sortCol === null;

    // Build list of row indices to display
    let displayRows = rows.map((row, idx) => ({ row, origIdx: idx }));

    if (sortCol !== null && sortDir !== 0) {
      const hasHeader = freezeFirstRow && displayRows.length > 1;
      const head = hasHeader ? [displayRows[0]] : [];
      const body = hasHeader ? displayRows.slice(1) : displayRows.slice();
      body.sort((a, b) => {
        const ca = a.row[sortCol];
        const cb = b.row[sortCol];
        const na = getCellNumeric(ca);
        const nb = getCellNumeric(cb);
        if (na !== null && nb !== null) return (na - nb) * sortDir;
        const sa = getCellText(ca);
        const sb = getCellText(cb);
        return sa.localeCompare(sb, 'zh-CN', { numeric: true }) * sortDir;
      });
      displayRows = [...head, ...body];
    }

    let matchCount = 0;
    if (q) {
      const filtered = [];
      for (let i = 0; i < displayRows.length; i++) {
        const item = displayRows[i];
        let rowHasMatch = false;
        for (let c = 0; c < totalCols; c++) {
          const txt = getCellText(item.row[c]);
          if (txt && txt.toLowerCase().includes(q)) {
            rowHasMatch = true;
            matchCount++;
          }
        }
        if (!filterMatchesOnly || rowHasMatch || (freezeFirstRow && i === 0)) {
          filtered.push(item);
        }
      }
      displayRows = filtered;
    }

    const rangeText =
      data.totalRows > rows.length
        ? `显示第 ${offset + 1}-${offset + rows.length} 行 / 共 ${data.totalRows} 行 × ${totalCols} 列`
        : `共 ${data.totalRows} 行 × ${totalCols} 列`;
    statEl.textContent = q ? `匹配 ${matchCount} 处 · ${rangeText}` : rangeText;

    const colGroup = [
      '<col style="width:46px" />',
      ...(data.colWidths || []).map((w) => (w ? `<col style="width:${w}px" />` : '<col />')),
    ].join('');

    const headerCells = [];
    headerCells.push('<th class="corner-cell">#</th>');
    for (let c = 0; c < totalCols; c++) {
      const letter = colIndexToLetter(startColIndex + c);
      const sortIndicator = sortCol === c ? (sortDir === 1 ? ' ▲' : ' ▼') : '';
      headerCells.push(
        `<th class="sortable" data-col="${c}" title="点击按 ${letter} 列排序">${letter}${sortIndicator}</th>`
      );
    }

    const bodyHtml = [];
    for (const { row, origIdx } of displayRows) {
      const excelRowNum = startRowIndex + offset + origIdx + 1;
      const tds = [`<td class="row-num">${excelRowNum}</td>`];
      for (let c = 0; c < totalCols; c++) {
        const key = `${origIdx}:${c}`;
        if (useMerges && mergeSkipSet.has(key)) continue;
        const merge = useMerges ? mergeStartMap.get(key) : null;
        const spanAttrs = merge
          ? `${merge.rowSpan > 1 ? ` rowspan="${merge.rowSpan}"` : ''}${merge.colSpan > 1 ? ` colspan="${merge.colSpan}"` : ''}`
          : '';
        const cell = row[c];
        const text = getCellText(cell);
        const classes = [];
        if (cell && typeof cell === 'object') {
          if (cell.t === 'n') classes.push('num-cell');
          if (cell.t === 'e') classes.push('err-cell');
        }
        if (q && text.toLowerCase().includes(q)) {
          classes.push('match-cell');
        }
        const clsAttr = classes.length ? ` class="${classes.join(' ')}"` : '';
        tds.push(
          `<td${clsAttr}${spanAttrs} data-r="${origIdx}" data-c="${c}" title="${escapeHtml(text)}">${escapeHtml(text)}</td>`
        );
      }
      bodyHtml.push(`<tr>${tds.join('')}</tr>`);
    }

    viewport.innerHTML = `
      <table class="sheet-table ${freezeFirstRow ? 'freeze-first-row' : ''}">
        <colgroup>${colGroup}</colgroup>
        <thead><tr>${headerCells.join('')}</tr></thead>
        <tbody>${bodyHtml.join('')}</tbody>
      </table>
    `;
  }

  viewport.addEventListener('click', (e) => {
    const th = e.target.closest('th[data-col]');
    if (th) {
      const col = Number(th.dataset.col);
      if (sortCol === col) {
        sortDir = sortDir === 1 ? -1 : sortDir === -1 ? 0 : 1;
        if (sortDir === 0) sortCol = null;
      } else {
        sortCol = col;
        sortDir = 1;
      }
      renderTable();
      return;
    }

    const td = e.target.closest('td[data-r]');
    if (!td) return;
    viewport.querySelector('.selected-cell')?.classList.remove('selected-cell');
    td.classList.add('selected-cell');
    const r = Number(td.dataset.r);
    const c = Number(td.dataset.c);
    const cell = rows[r]?.[c];
    const ref = `${colIndexToLetter(startColIndex + c)}${startRowIndex + offset + r + 1}`;
    const val = getCellText(cell);
    const formula = cell && typeof cell === 'object' && cell.f ? cell.f : '';
    selectedCellText = val;
    cellRefEl.textContent = ref;
    cellFormulaEl.textContent = formula ? `${formula}   →   ${val}` : val || '(空单元格)';
    cellFormulaEl.title = cellFormulaEl.textContent;
    cellCopyBtn.classList.toggle('hidden', !val);
  });

  cellCopyBtn.addEventListener('click', () => {
    callbacks.onCopy(selectedCellText, '已复制单元格内容');
  });

  copyCsvBtn.addEventListener('click', () => {
    const tsv = rows
      .map((r) => r.map((c) => getCellText(c).replace(/\t/g, ' ').replace(/\r?\n/g, ' ')).join('\t'))
      .join('\n');
    callbacks.onCopy(tsv, '已复制当前页表格数据（可直接粘贴到 Excel）');
  });

  searchInput.addEventListener('input', () => {
    query = searchInput.value;
    renderTable();
  });

  filterBtn.addEventListener('click', () => {
    filterMatchesOnly = !filterMatchesOnly;
    filterBtn.classList.toggle('active', filterMatchesOnly);
    renderTable();
  });

  freezeBtn.addEventListener('click', () => {
    freezeFirstRow = !freezeFirstRow;
    freezeBtn.classList.toggle('active', freezeFirstRow);
    renderTable();
  });

  renderTable();
}

/* =========================
   2. WORD (.docx) RENDERER
========================= */
export function renderDocx(container, payload) {
  const { data } = payload;
  let fontSize = 14;
  let showOutline = (data.headings || []).length > 0;

  // Inject heading IDs into sanitized HTML for anchor jumps
  let hIdx = 0;
  const htmlWithIds = sanitizeHtml(data.html).replace(/<h([1-4])([^>]*)>/gi, (_, lvl, attrs) => {
    return `<h${lvl}${attrs} id="doc-h-${hIdx++}">`;
  });

  container.innerHTML = `
    <div class="subbar">
      ${
        data.headings?.length
          ? `<button id="doc-outline-btn" class="chip-btn active">目录大纲 (${data.headings.length})</button>`
          : ''
      }
      <button id="doc-font-dec" class="chip-btn">A-</button>
      <button id="doc-font-inc" class="chip-btn">A+</button>
      <div class="subbar-spacer"></div>
      <span class="subbar-stat">约 ${data.charCount || 0} 字</span>
    </div>
    <div class="doc-layout">
      ${
        data.headings?.length
          ? `
        <aside id="doc-outline" class="doc-outline">
          <h4>文档目录</h4>
          ${data.headings
            .map(
              (h) =>
                `<button class="outline-item" data-target="${h.id}" style="padding-left:${(h.level - 1) * 12 + 8}px" title="${escapeHtml(h.text)}">${escapeHtml(h.text)}</button>`
            )
            .join('')}
        </aside>
      `
          : ''
      }
      <div class="scroll-body" id="doc-scroll">
        <article id="doc-page" class="doc-page" style="font-size:${fontSize}px">${htmlWithIds || '<p style="color:var(--text-tertiary)">文档内容为空</p>'}</article>
      </div>
    </div>
  `;

  const pageEl = container.querySelector('#doc-page');
  const outlineEl = container.querySelector('#doc-outline');
  const outlineBtn = container.querySelector('#doc-outline-btn');

  container.querySelector('#doc-font-dec')?.addEventListener('click', () => {
    fontSize = Math.max(11, fontSize - 1);
    pageEl.style.fontSize = `${fontSize}px`;
  });
  container.querySelector('#doc-font-inc')?.addEventListener('click', () => {
    fontSize = Math.min(22, fontSize + 1);
    pageEl.style.fontSize = `${fontSize}px`;
  });

  if (outlineBtn && outlineEl) {
    outlineBtn.addEventListener('click', () => {
      showOutline = !showOutline;
      outlineBtn.classList.toggle('active', showOutline);
      outlineEl.classList.toggle('hidden', !showOutline);
    });
    outlineEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.outline-item');
      if (!btn) return;
      const target = container.querySelector(`#${btn.dataset.target}`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
}

/* =========================
   3. PPTX RENDERER
========================= */
export function renderPptx(container, payload) {
  const slides = payload.data.slides || [];
  if (slides.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>未在 PPTX 中检测到幻灯片</p></div>`;
    return;
  }

  let currentIdx = 0;

  container.innerHTML = `
    <div class="subbar">
      <button id="ppt-prev" class="chip-btn">← 上一页</button>
      <span id="ppt-counter" class="subbar-stat"></span>
      <button id="ppt-next" class="chip-btn">下一页 →</button>
      <div class="subbar-spacer"></div>
      <span class="subbar-stat">支持键盘 ← / → 翻页</span>
    </div>
    <div class="pptx-layout">
      <aside id="ppt-sidebar" class="pptx-sidebar"></aside>
      <section id="ppt-stage" class="pptx-stage"></section>
    </div>
  `;

  const sidebar = container.querySelector('#ppt-sidebar');
  const stage = container.querySelector('#ppt-stage');
  const counter = container.querySelector('#ppt-counter');
  const prevBtn = container.querySelector('#ppt-prev');
  const nextBtn = container.querySelector('#ppt-next');

  function renderSlide() {
    const s = slides[currentIdx];
    counter.textContent = `第 ${currentIdx + 1} / ${slides.length} 页`;
    prevBtn.disabled = currentIdx === 0;
    nextBtn.disabled = currentIdx === slides.length - 1;

    sidebar.innerHTML = slides
      .map(
        (sl, i) => `
        <button class="slide-thumb ${i === currentIdx ? 'active' : ''}" data-idx="${i}">
          <span class="slide-num">${sl.index}</span>
          <span>${escapeHtml(sl.title)}</span>
        </button>
      `
      )
      .join('');

    const blocksHtml = (s.blocks || [])
      .map((block) => {
        if (block.type === 'title') {
          return `<h2 class="slide-title">${escapeHtml(block.paragraphs.map((p) => p.text).join(' '))}</h2>`;
        }
        if (block.type === 'subtitle') {
          return `<p class="slide-subtitle">${escapeHtml(block.paragraphs.map((p) => p.text).join(' '))}</p>`;
        }
        if (block.type === 'table') {
          const rowsHtml = (block.rows || [])
            .map((r, ri) => {
              const tag = ri === 0 ? 'th' : 'td';
              return `<tr>${r.map((cell) => `<${tag}>${escapeHtml(cell)}</${tag}>`).join('')}</tr>`;
            })
            .join('');
          return `<div class="doc-page" style="padding:0;border:none;max-width:none;margin:0"><table>${rowsHtml}</table></div>`;
        }
        return `<ul class="slide-list">${block.paragraphs
          .map(
            (p) =>
              `<li style="margin-left:${Math.min(p.level || 0, 4) * 18}px">${escapeHtml(p.text)}</li>`
          )
          .join('')}</ul>`;
      })
      .join('');

    const imagesHtml =
      s.images && s.images.length
        ? `<div class="slide-images">${s.images.map((src) => `<img src="${src}" alt="幻灯片插图" />`).join('')}</div>`
        : '';

    const notesHtml = s.notes
      ? `<div class="slide-notes"><strong>演讲者备注：</strong>\n${escapeHtml(s.notes)}</div>`
      : '';

    stage.innerHTML = `
      <div class="slide-canvas">
        ${blocksHtml || imagesHtml ? '' : '<div class="empty-state"><p>此页无文本或图片内容（可能为矢量图形/母版页）</p></div>'}
        ${blocksHtml}
        ${imagesHtml}
      </div>
      ${notesHtml}
    `;
  }

  sidebar.addEventListener('click', (e) => {
    const btn = e.target.closest('.slide-thumb');
    if (!btn) return;
    currentIdx = Number(btn.dataset.idx);
    renderSlide();
  });

  prevBtn.addEventListener('click', () => {
    if (currentIdx > 0) {
      currentIdx--;
      renderSlide();
    }
  });
  nextBtn.addEventListener('click', () => {
    if (currentIdx < slides.length - 1) {
      currentIdx++;
      renderSlide();
    }
  });

  const onKey = (e) => {
    if (!container.isConnected) {
      window.removeEventListener('keydown', onKey);
      return;
    }
    if (document.activeElement?.tagName === 'INPUT') return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') {
      if (currentIdx < slides.length - 1) {
        currentIdx++;
        renderSlide();
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      if (currentIdx > 0) {
        currentIdx--;
        renderSlide();
      }
    }
  };
  window.addEventListener('keydown', onKey);

  renderSlide();
}

/* =========================
   4. PDF RENDERER (Canvas)
========================= */
export async function renderPdf(container, payload, callbacks) {
  const { data } = payload;
  if (data.tooLarge) {
    container.innerHTML = `
      <div class="empty-state">
        <p>${escapeHtml(data.message)}</p>
        <button id="pdf-ext-btn" class="chip-btn primary">用默认程序打开 PDF</button>
      </div>
    `;
    container.querySelector('#pdf-ext-btn')?.addEventListener('click', callbacks.onOpenExternal);
    return;
  }

  container.innerHTML = `
    <div class="subbar">
      <button id="pdf-prev" class="chip-btn">上一页</button>
      <span id="pdf-page-info" class="subbar-stat">加载中…</span>
      <button id="pdf-next" class="chip-btn">下一页</button>
      <button id="pdf-mode" class="chip-btn active" title="切换单页/连续浏览">连续浏览</button>
      <div class="subbar-spacer"></div>
      <button id="pdf-zoom-out" class="chip-btn">−</button>
      <span id="pdf-zoom-label" class="subbar-stat">115%</span>
      <button id="pdf-zoom-in" class="chip-btn">+</button>
    </div>
    <div id="pdf-stage" class="pdf-stage">
      <div class="loading-state"><div class="spinner"></div><p>正在渲染 PDF 页面…</p></div>
    </div>
  `;

  const stage = container.querySelector('#pdf-stage');
  const pageInfo = container.querySelector('#pdf-page-info');
  const zoomLabel = container.querySelector('#pdf-zoom-label');
  const prevBtn = container.querySelector('#pdf-prev');
  const nextBtn = container.querySelector('#pdf-next');
  const modeBtn = container.querySelector('#pdf-mode');

  try {
    const raw = atob(data.dataBase64);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);

    const pdf = await pdfjsLib.getDocument({ data: bytes, isEvalSupported: false }).promise;
    const totalPages = pdf.numPages;
    let currentPage = 1;
    let scale = 1.15;
    let continuous = true;
    let renderToken = 0;

    async function drawPage(pageNum, parentEl) {
      const page = await pdf.getPage(pageNum);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale });
      const wrap = document.createElement('div');
      wrap.className = 'pdf-page-wrap';
      wrap.style.width = `${Math.floor(viewport.width)}px`;
      wrap.style.height = `${Math.floor(viewport.height)}px`;

      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;
      wrap.appendChild(canvas);
      parentEl.appendChild(wrap);

      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);
      await page.render({ canvasContext: ctx, viewport }).promise;
    }

    async function renderPages() {
      const token = ++renderToken;
      stage.innerHTML = '';
      zoomLabel.textContent = `${Math.round(scale * 100)}%`;

      if (continuous) {
        const batchEnd = Math.min(totalPages, currentPage + 14);
        pageInfo.textContent = `第 ${currentPage}-${batchEnd} / ${totalPages} 页`;
        prevBtn.disabled = currentPage <= 1;
        nextBtn.disabled = batchEnd >= totalPages;
        for (let p = currentPage; p <= batchEnd; p++) {
          if (token !== renderToken) return;
          await drawPage(p, stage);
        }
        if (batchEnd < totalPages && token === renderToken) {
          const moreBtn = document.createElement('button');
          moreBtn.className = 'chip-btn primary';
          moreBtn.textContent = `加载后续页面（剩余 ${totalPages - batchEnd} 页）`;
          moreBtn.addEventListener('click', () => {
            currentPage = batchEnd + 1;
            renderPages();
          });
          stage.appendChild(moreBtn);
        }
      } else {
        pageInfo.textContent = `第 ${currentPage} / ${totalPages} 页`;
        prevBtn.disabled = currentPage <= 1;
        nextBtn.disabled = currentPage >= totalPages;
        await drawPage(currentPage, stage);
      }
    }

    prevBtn.addEventListener('click', () => {
      if (continuous) {
        currentPage = Math.max(1, currentPage - 15);
      } else {
        currentPage = Math.max(1, currentPage - 1);
      }
      renderPages();
    });
    nextBtn.addEventListener('click', () => {
      if (continuous) {
        currentPage = Math.min(totalPages, currentPage + 15);
      } else {
        currentPage = Math.min(totalPages, currentPage + 1);
      }
      renderPages();
    });
    modeBtn.addEventListener('click', () => {
      continuous = !continuous;
      modeBtn.classList.toggle('active', continuous);
      modeBtn.textContent = continuous ? '连续浏览' : '单页模式';
      renderPages();
    });
    container.querySelector('#pdf-zoom-out')?.addEventListener('click', () => {
      scale = Math.max(0.5, Number((scale - 0.15).toFixed(2)));
      renderPages();
    });
    container.querySelector('#pdf-zoom-in')?.addEventListener('click', () => {
      scale = Math.min(2.5, Number((scale + 0.15).toFixed(2)));
      renderPages();
    });

    await renderPages();
  } catch (err) {
    stage.innerHTML = `
      <div class="error-card">
        <h3>PDF 渲染失败</h3>
        <p>${escapeHtml(err?.message || String(err))}</p>
      </div>
    `;
  }
}

/* =========================
   5. MARKDOWN RENDERER
========================= */
export function renderMarkdown(container, payload, callbacks) {
  const { data } = payload;
  let showRaw = false;

  container.innerHTML = `
    <div class="subbar">
      <button id="md-toggle" class="chip-btn active">渲染预览</button>
      <button id="md-copy" class="chip-btn">复制源码</button>
      <div class="subbar-spacer"></div>
      <span class="subbar-stat">${data.lineCount || 0} 行 · ${escapeHtml(data.encoding || 'UTF-8')}</span>
    </div>
    <div id="md-body" class="scroll-body"></div>
  `;

  const body = container.querySelector('#md-body');
  const toggleBtn = container.querySelector('#md-toggle');

  function draw() {
    if (showRaw) {
      toggleBtn.textContent = '源码视图';
      toggleBtn.classList.remove('active');
      body.className = 'code-view';
      renderCodeLines(body, data.text || '', 'markdown', '');
    } else {
      toggleBtn.textContent = '渲染预览';
      toggleBtn.classList.add('active');
      body.className = 'scroll-body';
      const html = sanitizeHtml(marked.parse(data.text || ''));
      body.innerHTML = `<article class="doc-page">${html}</article>`;
    }
  }

  toggleBtn.addEventListener('click', () => {
    showRaw = !showRaw;
    draw();
  });

  container.querySelector('#md-copy')?.addEventListener('click', () => {
    callbacks.onCopy(data.text || '', '已复制 Markdown 源码');
  });

  draw();
}

/* =========================
   6. JSON RENDERER
========================= */
function buildJsonNode(key, value, depth = 0) {
  const keyHtml = key !== null ? `<span class="json-key">"${escapeHtml(key)}"</span>: ` : '';
  if (value === null) return `<div>${keyHtml}<span class="json-null">null</span></div>`;
  if (typeof value === 'boolean') return `<div>${keyHtml}<span class="json-bool">${value}</span></div>`;
  if (typeof value === 'number') return `<div>${keyHtml}<span class="json-num">${value}</span></div>`;
  if (typeof value === 'string') return `<div>${keyHtml}<span class="json-str">"${escapeHtml(value)}"</span></div>`;

  const isArr = Array.isArray(value);
  const entries = isArr ? value.map((v, i) => [String(i), v]) : Object.entries(value);
  const openChar = isArr ? '[' : '{';
  const closeChar = isArr ? ']' : '}';

  if (entries.length === 0) {
    return `<div>${keyHtml}${openChar}${closeChar}</div>`;
  }

  const expanded = depth < 2;
  const maxShow = 300;
  const shown = entries.slice(0, maxShow);
  const childrenHtml = shown.map(([k, v]) => buildJsonNode(isArr ? null : k, v, depth + 1)).join('');
  const moreNote =
    entries.length > maxShow
      ? `<div class="json-null">… 其余 ${entries.length - maxShow} 项已折叠，请切换格式化源码查看全部</div>`
      : '';

  return `
    <details ${expanded ? 'open' : ''}>
      <summary class="json-toggle">${keyHtml}${openChar} <span class="json-null">${entries.length} ${isArr ? '项' : '键'}</span> ${closeChar}</summary>
      <div class="json-node">${childrenHtml}${moreNote}</div>
    </details>
  `;
}

export function renderJson(container, payload, callbacks) {
  const { data } = payload;
  const canTree = data.parsed !== null && data.parsed !== undefined && !data.parseError;
  let treeMode = canTree;

  container.innerHTML = `
    <div class="subbar">
      ${canTree ? `<button id="json-mode" class="chip-btn active">树形视图</button>` : ''}
      ${canTree ? `<button id="json-expand" class="chip-btn">全部展开</button>` : ''}
      ${canTree ? `<button id="json-collapse" class="chip-btn">全部折叠</button>` : ''}
      <button id="json-copy" class="chip-btn">复制格式化 JSON</button>
      <div class="subbar-spacer"></div>
      <span class="subbar-stat">${data.parseError ? `解析提示：${escapeHtml(data.parseError)}` : `${data.lineCount || 0} 行 · ${escapeHtml(data.encoding || 'UTF-8')}`}</span>
    </div>
    <div id="json-body" class="scroll-body"></div>
  `;

  const body = container.querySelector('#json-body');
  const modeBtn = container.querySelector('#json-mode');
  const formattedText = canTree ? JSON.stringify(data.parsed, null, 2) : data.text || '';

  function draw() {
    if (treeMode && canTree) {
      if (modeBtn) {
        modeBtn.textContent = '树形视图';
        modeBtn.classList.add('active');
      }
      body.className = 'scroll-body';
      body.innerHTML = `<div class="json-tree">${buildJsonNode(null, data.parsed, 0)}</div>`;
    } else {
      if (modeBtn) {
        modeBtn.textContent = '源码视图';
        modeBtn.classList.remove('active');
      }
      body.className = 'code-view';
      renderCodeLines(body, formattedText, 'json', '');
    }
  }

  modeBtn?.addEventListener('click', () => {
    treeMode = !treeMode;
    draw();
  });
  container.querySelector('#json-expand')?.addEventListener('click', () => {
    body.querySelectorAll('details').forEach((d) => (d.open = true));
  });
  container.querySelector('#json-collapse')?.addEventListener('click', () => {
    body.querySelectorAll('details').forEach((d, idx) => {
      if (idx > 0) d.open = false;
    });
  });
  container.querySelector('#json-copy')?.addEventListener('click', () => {
    callbacks.onCopy(formattedText, '已复制 JSON 内容');
  });

  draw();
}

/* =========================
   7. CODE / TEXT RENDERER
========================= */
const KW_REGEX =
  /\b(import|export|from|const|let|var|function|return|async|await|class|extends|new|if|else|for|while|switch|case|break|continue|try|catch|finally|throw|def|class|elif|pass|with|as|lambda|yield|SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|GROUP|ORDER|BY|INSERT|INTO|UPDATE|DELETE|CREATE|TABLE|true|false|null|None|True|False|public|private|protected|static|void|int|string|bool|struct|impl|fn|pub|package|type|interface)\b/g;

function highlightLine(line, lang) {
  const esc = escapeHtml(line);
  if (!esc || lang === 'plaintext' || lang === 'log') return esc;
  // Simple safe single-pass token highlighting
  const trimmed = esc.trimStart();
  if (trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('--')) {
    return `<span class="tok-cmt">${esc}</span>`;
  }
  return esc
    .replace(/(&quot;[^&]*?&quot;|&#39;[^&]*?&#39;)/g, '<span class="tok-str">$1</span>')
    .replace(KW_REGEX, '<span class="tok-kw">$1</span>')
    .replace(/\b(\d+(\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
}

function renderCodeLines(targetEl, text, lang, query) {
  const lines = String(text || '').split(/\r?\n/);
  const maxLines = 10000;
  const shown = lines.slice(0, maxLines);
  const q = (query || '').trim().toLowerCase();
  let matchLines = 0;

  const rowsHtml = shown.map((line, i) => {
    const matched = q && line.toLowerCase().includes(q);
    if (matched) matchLines++;
    return `<tr class="${matched ? 'match-line' : ''}"><td class="ln">${i + 1}</td><td class="code-line">${highlightLine(line, lang)}</td></tr>`;
  });

  if (lines.length > maxLines) {
    rowsHtml.push(
      `<tr><td class="ln">…</td><td class="code-line" style="color:var(--text-tertiary)">文件共 ${lines.length} 行，仅展示前 ${maxLines} 行</td></tr>`
    );
  }

  targetEl.innerHTML = `<table class="code-table"><tbody>${rowsHtml.join('')}</tbody></table>`;
  return matchLines;
}

export function renderCode(container, payload, callbacks) {
  const { data } = payload;
  let wrap = false;
  let query = '';

  container.innerHTML = `
    <div class="subbar">
      <input id="code-search" class="search-input" type="text" placeholder="搜索文本行…" />
      <button id="code-wrap" class="chip-btn">自动换行</button>
      <button id="code-copy" class="chip-btn">复制全文</button>
      <div class="subbar-spacer"></div>
      <span id="code-stat" class="subbar-stat"></span>
    </div>
    <div id="code-view" class="code-view"></div>
  `;

  const view = container.querySelector('#code-view');
  const stat = container.querySelector('#code-stat');
  const search = container.querySelector('#code-search');
  const wrapBtn = container.querySelector('#code-wrap');

  function draw() {
    view.classList.toggle('wrap-lines', wrap);
    const matches = renderCodeLines(view, data.text || '', data.language || 'plaintext', query);
    const base = `${data.lineCount || 0} 行 · ${escapeHtml(data.language || 'text')} · ${escapeHtml(data.encoding || 'UTF-8')}${data.truncated ? '（已截断前 2MB）' : ''}`;
    stat.textContent = query.trim() ? `命中 ${matches} 行 · ${base}` : base;
  }

  search.addEventListener('input', () => {
    query = search.value;
    draw();
  });
  wrapBtn.addEventListener('click', () => {
    wrap = !wrap;
    wrapBtn.classList.toggle('active', wrap);
    draw();
  });
  container.querySelector('#code-copy')?.addEventListener('click', () => {
    callbacks.onCopy(data.text || '', '已复制文本内容');
  });

  draw();
}

/* =========================
   8. IMAGE / MEDIA RENDERERS
========================= */
export function renderImage(container, payload, callbacks) {
  const { data, meta } = payload;
  if (data.tooLarge) {
    container.innerHTML = `
      <div class="empty-state">
        <p>${escapeHtml(data.message)}</p>
        <button id="img-ext" class="chip-btn primary">用默认程序打开</button>
      </div>
    `;
    container.querySelector('#img-ext')?.addEventListener('click', callbacks.onOpenExternal);
    return;
  }

  let zoom = 1;
  let rotate = 0;
  let checker = true;
  let showSvgSource = false;

  container.innerHTML = `
    <div class="subbar">
      <button id="img-out" class="chip-btn">缩小</button>
      <span id="img-zoom" class="subbar-stat">100%</span>
      <button id="img-in" class="chip-btn">放大</button>
      <button id="img-reset" class="chip-btn">重置</button>
      <button id="img-rot" class="chip-btn">旋转 90°</button>
      <button id="img-bg" class="chip-btn active">透明棋盘格</button>
      ${data.svgSource ? `<button id="img-svg-src" class="chip-btn">SVG 源码</button>` : ''}
      <div class="subbar-spacer"></div>
      <span id="img-dim" class="subbar-stat"></span>
    </div>
    <div id="img-stage" class="media-stage checkerboard">
      <img id="preview-img" class="preview-img" src="${data.dataUri}" alt="${escapeHtml(meta.fileName)}" />
    </div>
  `;

  const stage = container.querySelector('#img-stage');
  const img = container.querySelector('#preview-img');
  const zoomEl = container.querySelector('#img-zoom');
  const dimEl = container.querySelector('#img-dim');

  img.addEventListener('load', () => {
    dimEl.textContent = `${img.naturalWidth} × ${img.naturalHeight} px`;
  });

  function applyTransform() {
    zoomEl.textContent = `${Math.round(zoom * 100)}%`;
    img.style.transform = `scale(${zoom}) rotate(${rotate}deg)`;
  }

  container.querySelector('#img-in')?.addEventListener('click', () => {
    zoom = Math.min(5, Number((zoom + 0.25).toFixed(2)));
    applyTransform();
  });
  container.querySelector('#img-out')?.addEventListener('click', () => {
    zoom = Math.max(0.2, Number((zoom - 0.25).toFixed(2)));
    applyTransform();
  });
  container.querySelector('#img-reset')?.addEventListener('click', () => {
    zoom = 1;
    rotate = 0;
    applyTransform();
  });
  container.querySelector('#img-rot')?.addEventListener('click', () => {
    rotate = (rotate + 90) % 360;
    applyTransform();
  });
  container.querySelector('#img-bg')?.addEventListener('click', (e) => {
    checker = !checker;
    e.currentTarget.classList.toggle('active', checker);
    stage.classList.toggle('checkerboard', checker);
  });
  container.querySelector('#img-svg-src')?.addEventListener('click', (e) => {
    showSvgSource = !showSvgSource;
    e.currentTarget.classList.toggle('active', showSvgSource);
    if (showSvgSource) {
      stage.className = 'code-view';
      renderCodeLines(stage, data.svgSource, 'xml', '');
    } else {
      stage.className = `media-stage ${checker ? 'checkerboard' : ''}`;
      stage.innerHTML = '';
      stage.appendChild(img);
    }
  });
}

export function renderMedia(container, payload, callbacks) {
  const { data, meta } = payload;
  if (data.tooLarge) {
    container.innerHTML = `
      <div class="empty-state">
        <p>${escapeHtml(data.message)}</p>
        <button id="media-ext" class="chip-btn primary">用默认程序播放</button>
      </div>
    `;
    container.querySelector('#media-ext')?.addEventListener('click', callbacks.onOpenExternal);
    return;
  }

  if (data.kind === 'video') {
    container.innerHTML = `
      <div class="media-stage">
        <video class="preview-video" controls src="${data.dataUri}"></video>
      </div>
    `;
  } else {
    container.innerHTML = `
      <div class="media-stage">
        <div class="audio-card">
          <div style="font-weight:600;font-size:14px">${escapeHtml(meta.fileName)}</div>
          <div style="color:var(--text-secondary);font-size:12px">${escapeHtml(data.mime)} · ${formatBytes(meta.size)}</div>
          <audio controls src="${data.dataUri}"></audio>
        </div>
      </div>
    `;
  }
}

/* =========================
   9. ZIP ARCHIVE RENDERER
========================= */
export function renderZip(container, payload, callbacks) {
  const { data, meta } = payload;
  let query = '';

  container.innerHTML = `
    <div class="subbar">
      <input id="zip-search" class="search-input" type="text" placeholder="搜索压缩包内文件…" />
      <div class="subbar-spacer"></div>
      <span id="zip-stat" class="subbar-stat"></span>
    </div>
    <div class="scroll-body" style="padding:0">
      <table class="zip-table">
        <thead>
          <tr>
            <th>文件路径（点击支持的文件可直接预览）</th>
            <th style="width:90px">类型</th>
            <th style="width:100px">原始大小</th>
            <th style="width:100px">压缩后</th>
          </tr>
        </thead>
        <tbody id="zip-tbody"></tbody>
      </table>
    </div>
  `;

  const tbody = container.querySelector('#zip-tbody');
  const stat = container.querySelector('#zip-stat');
  const search = container.querySelector('#zip-search');

  function draw() {
    const q = query.trim().toLowerCase();
    const filtered = (data.entries || []).filter((e) => !q || e.path.toLowerCase().includes(q));
    stat.textContent = `共 ${filtered.length} / ${data.entryCount} 项${data.truncated ? '（仅显示前 2000 项）' : ''}`;
    tbody.innerHTML = filtered
      .map((entry) => {
        const badge = entry.dir
          ? '<span class="type-badge badge-dir">DIR</span>'
          : `<span class="type-badge ${entry.previewable ? 'badge-code' : 'badge-binary'}">${escapeHtml((entry.ext || 'FILE').replace('.', '').toUpperCase())}</span>`;
        const clickable = entry.previewable ? 'clickable' : '';
        return `
          <tr class="${clickable}" data-entry="${escapeHtml(entry.path)}" data-previewable="${entry.previewable ? '1' : '0'}">
            <td style="font-family:var(--font-mono);font-size:12px">${entry.dir ? '📁 ' : ''}${escapeHtml(entry.path)}</td>
            <td>${badge}</td>
            <td>${entry.dir ? '—' : formatBytes(entry.size)}</td>
            <td>${entry.dir ? '—' : formatBytes(entry.compressedSize)}</td>
          </tr>
        `;
      })
      .join('');
  }

  tbody.addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-entry]');
    if (!tr || tr.dataset.previewable !== '1') return;
    callbacks.onOpenZipEntry(meta.path, tr.dataset.entry);
  });

  search.addEventListener('input', () => {
    query = search.value;
    draw();
  });

  draw();
}

/* =========================
   10. BINARY FALLBACK
========================= */
export function renderBinary(container, payload, callbacks) {
  const { data, meta } = payload;
  container.innerHTML = `
    <div class="scroll-body">
      <div class="hero-card" style="margin-bottom:14px">
        <h2>二进制 / 暂不支持直接渲染的格式</h2>
        <p>${escapeHtml(data.message || `当前文件（${meta.ext || '无扩展名'}）无法直接可视化预览，下方为文件头十六进制视图。`)}</p>
        <div style="display:flex;gap:8px;margin-top:10px">
          <button id="bin-ext" class="chip-btn primary">用系统默认程序打开</button>
          <button id="bin-reveal" class="chip-btn">在资源管理器中定位</button>
        </div>
      </div>
      ${
        data.hexDump
          ? `<div class="doc-page" style="max-width:none;padding:14px"><pre style="margin:0;font-size:11.5px">${escapeHtml(data.hexDump)}</pre></div>`
          : ''
      }
    </div>
  `;
  container.querySelector('#bin-ext')?.addEventListener('click', callbacks.onOpenExternal);
  container.querySelector('#bin-reveal')?.addEventListener('click', callbacks.onRevealExternal);
}
