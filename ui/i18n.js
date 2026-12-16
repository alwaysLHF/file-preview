const MESSAGES = {
  zh: {
    appTitle: '通用文件预览',
    connecting: '正在连接文件预览服务…',
    loading: '正在加载…',
    loadingHome: '正在加载主页…',
    loadingDir: (p) => `正在读取目录 ${p || '磁盘列表'}…`,
    loadingFile: (name) => `正在解析 ${name}…`,
    loadingZipEntry: (entry) => `正在从压缩包解压并预览 ${entry}…`,
    openingPath: (p) => `正在打开 ${p}…`,

    // Topbar
    homeTitle: '主页与最近文件',
    browseTitle: '浏览当前目录',
    backToZip: '← 返回压缩包',
    backToZipTitle: '返回压缩包列表',
    pathPlaceholder: '输入本地文件或文件夹路径，回车打开（如 D:\\绩效文件\\xxx.xlsx）',
    openBtn: '打开',
    openBtnTitle: '打开路径',
    reloadTitle: '重新加载',
    attachBtn: '发给 AI',
    attachTitle: '将当前文件内容摘要附加到对话上下文',
    revealTitle: '在资源管理器中定位',
    openExtBtn: '外部打开',
    openExtTitle: '用系统默认软件打开',
    langTitle: (mode) =>
      mode === 'auto'
        ? '当前语言：跟随系统（中文）— 点击切换语言'
        : '当前语言：中文（手动）— 点击切换语言',
    langBadge: (mode) => (mode === 'auto' ? '中/EN' : '中文'),

    // Home
    heroTitle: '通用本地文件预览器',
    heroDesc: '在上方地址栏粘贴任意本地文件路径（支持直接粘贴带引号的路径或目录），或点击下方快捷入口浏览并预览。',
    pillSpreadsheet: 'Excel / CSV',
    pillDocx: 'Word (.docx)',
    pillPptx: 'PPT (.pptx)',
    pillPdf: 'PDF',
    pillMarkdown: 'Markdown',
    pillJson: 'JSON / JSONL',
    pillCode: '代码 / 文本',
    pillImage: '图片 / SVG',
    pillMedia: '音频 / 视频',
    pillZip: 'ZIP 压缩包',
    quickPlacesTitle: '常用目录与磁盘',
    placeDesktop: '桌面',
    placeDocuments: '文档',
    placeDownloads: '下载',
    placeHome: '主目录',
    localDisk: (name) => `本地磁盘 (${name})`,
    recentTitle: (n) => `最近打开 (${n})`,
    clearRecent: '清空记录',
    removeRecord: '移除记录',
    emptyRecent: '暂无最近打开的文件。可在上方输入路径，或点击磁盘目录开始浏览。',

    // Directory
    dirUp: '↑ 上一级',
    dirFilterPlaceholder: '按文件名筛选…',
    dirStat: (n, truncated) => `共 ${n} 项${truncated ? '（仅显示前 1000 项）' : ''}`,
    dirEmpty: '没有匹配的文件或文件夹',

    // Header & Meta
    inArchiveSuffix: '（压缩包内）',
    sheetsCount: (n) => `${n} 个工作表`,
    slidesCount: (n) => `${n} 页幻灯片`,

    // Toasts & Errors
    copiedDefault: '已复制到剪贴板',
    copiedCell: '已复制单元格内容',
    copiedSheetTsv: '已复制当前页表格数据（可直接粘贴到 Excel）',
    copiedMarkdown: '已复制 Markdown 源码',
    copiedJson: '已复制 JSON 内容',
    copiedText: '已复制文本内容',
    revealedToast: '已在资源管理器中定位',
    openedExtToast: '已调用系统默认程序打开',
    openExtFailed: (msg) => `打开失败：${msg}`,
    attachedToast: '已将当前文件摘要附加到下次对话',
    attachFailed: (msg) => `附加上下文失败：${msg}`,
    attachPillLabel: (name) => `预览文件: ${name}`,
    errToolCall: '调用工具失败',
    errLoadHome: '加载主页失败',
    errLoadDir: '读取目录失败',
    errOpenFile: '无法打开文件',
    errOpenZipEntry: '无法预览压缩包内文件',
    errPreview: '预览失败',
    errInit: '初始化预览应用失败',
    langSwitched: (mode, lang) =>
      mode === 'auto'
        ? `语言已切换为跟随系统（${lang === 'zh' ? '中文' : 'English'}）`
        : '语言已切换为中文',

    // Spreadsheet
    sheetSearchPlaceholder: '搜索表格内容…',
    sheetFilterBtn: '仅看匹配行',
    sheetFilterTitle: '仅显示包含搜索关键词的行',
    sheetFreezeBtn: '冻结首行',
    sheetFreezeTitle: '冻结首行作为表头',
    sheetCopyPageBtn: '复制当前页',
    sheetCopyPageTitle: '复制当前页为制表符表格（可直接粘贴回 Excel）',
    prevPage: '上一页',
    nextPage: '下一页',
    formulaHint: '点击任意单元格查看完整内容与公式',
    copyCellBtn: '复制单元格',
    emptyCell: '(空单元格)',
    emptySheet: '当前工作表为空',
    zeroGrid: '0 行 × 0 列',
    sheetRangeStat: (start, end, total, cols) => `显示第 ${start}-${end} 行 / 共 ${total} 行 × ${cols} 列`,
    sheetTotalStat: (total, cols) => `共 ${total} 行 × ${cols} 列`,
    sheetMatchesPrefix: (n, rest) => `匹配 ${n} 处 · ${rest}`,
    sortColTitle: (letter) => `点击按 ${letter} 列排序`,

    // Word
    docOutlineBtn: (n) => `目录大纲 (${n})`,
    docOutlineTitle: '文档目录',
    docCharCount: (n) => `约 ${n} 字`,
    docEmpty: '文档内容为空',

    // PPTX
    pptEmpty: '未在 PPTX 中检测到幻灯片',
    pptPrev: '← 上一页',
    pptNext: '下一页 →',
    pptCounter: (cur, total) => `第 ${cur} / ${total} 页`,
    pptKeyHint: '支持键盘 ← / → 翻页',
    pptDefaultTitle: (n) => `幻灯片 ${n}`,
    pptImgAlt: '幻灯片插图',
    pptEmptySlide: '此页无文本或图片内容（可能为矢量图形/母版页）',
    pptNotesLabel: '演讲者备注：',

    // PDF
    pdfTooLarge: (mb) => `PDF 文件体积过大（${mb} MB，上限 25 MB），建议使用系统默认程序打开。`,
    pdfOpenExt: '用默认程序打开 PDF',
    pdfLoading: '加载中…',
    pdfRendering: '正在渲染 PDF 页面…',
    pdfContinuous: '连续浏览',
    pdfSingle: '单页模式',
    pdfModeTitle: '切换单页/连续浏览',
    pdfPageRange: (s, e, t) => `第 ${s}-${e} / ${t} 页`,
    pdfPageSingle: (c, t) => `第 ${c} / ${t} 页`,
    pdfLoadMore: (rem) => `加载后续页面（剩余 ${rem} 页）`,
    pdfRenderError: 'PDF 渲染失败',

    // Markdown
    mdRendered: '渲染预览',
    mdRaw: '源码视图',
    mdCopyRaw: '复制源码',
    linesMeta: (n, enc) => `${n} 行 · ${enc}`,

    // JSON
    jsonTree: '树形视图',
    jsonSource: '源码视图',
    jsonExpandAll: '全部展开',
    jsonCollapseAll: '全部折叠',
    jsonCopy: '复制格式化 JSON',
    jsonParseHint: (msg) => `解析提示：${msg}`,
    jsonItems: (n) => `${n} 项`,
    jsonKeys: (n) => `${n} 键`,
    jsonCollapsedMore: (n) => `… 其余 ${n} 项已折叠，请切换源码视图查看全部`,

    // Code
    codeSearchPlaceholder: '搜索文本行…',
    codeWrap: '自动换行',
    codeCopy: '复制全文',
    codeTruncated: '（已截断前 2MB）',
    codeStat: (lines, lang, enc, truncated) =>
      `${lines} 行 · ${lang} · ${enc}${truncated ? '（已截断前 2MB）' : ''}`,
    codeMatchesPrefix: (n, rest) => `命中 ${n} 行 · ${rest}`,
    codeMaxLinesNote: (total, max) => `文件共 ${total} 行，仅展示前 ${max} 行`,

    // Image & Media
    imgTooLarge: (mb) => `图片文件过大（${mb} MB，上限 15 MB），建议使用外部图片查看器打开。`,
    mediaTooLarge: (mb) => `媒体文件过大（${mb} MB，上限 25 MB），请点击「外部打开」播放。`,
    mediaPlayExt: '用默认程序播放',
    zoomOut: '缩小',
    zoomIn: '放大',
    reset: '重置',
    rotate90: '旋转 90°',
    checkerboard: '透明棋盘格',
    svgSource: 'SVG 源码',

    // ZIP
    zipSearchPlaceholder: '搜索压缩包内文件…',
    zipColPath: '文件路径（点击支持的文件可直接预览）',
    zipColType: '类型',
    zipColOrigSize: '原始大小',
    zipColCompSize: '压缩后',
    zipStat: (shown, total, truncated) =>
      `共 ${shown} / ${total} 项${truncated ? '（仅显示前 2000 项）' : ''}`,

    // Binary
    binTitle: '二进制 / 暂不支持直接渲染的格式',
    binOversized: (mb) => `文件体积过大（${mb} MB），为保证流畅度未完整载入，请点击「用系统默认程序打开」。`,
    binFallbackDesc: (ext) =>
      `当前文件（${ext || '无扩展名'}）无法直接可视化预览，下方为文件头十六进制视图。`,
    binOpenExt: '用系统默认程序打开',
    binReveal: '在资源管理器中定位',

    // Context summary
    ctxHeader: (p, size) => `当前正在预览文件：${p}（${size}）`,
    ctxSheet: (active, rows, cols, all) =>
      `当前工作表：${active}（共 ${rows} 行 × ${cols} 列，全部工作表：${all}）\n前 30 行预览：`,
    ctxDocx: (chars) => `Word 文档摘要（约 ${chars} 字）：`,
    ctxPptx: (count) => `PPT 共 ${count} 页，大纲：`,
    ctxText: '文本预览（前 2500 字符）：',
  },

  en: {
    appTitle: 'File Preview',
    connecting: 'Connecting to File Preview server…',
    loading: 'Loading…',
    loadingHome: 'Loading home…',
    loadingDir: (p) => `Listing ${p || 'drives'}…`,
    loadingFile: (name) => `Parsing ${name}…`,
    loadingZipEntry: (entry) => `Extracting and previewing ${entry}…`,
    openingPath: (p) => `Opening ${p}…`,

    // Topbar
    homeTitle: 'Home & Recent Files',
    browseTitle: 'Browse Current Folder',
    backToZip: '← Back to Archive',
    backToZipTitle: 'Return to archive file list',
    pathPlaceholder: 'Enter a local file or folder path and press Enter (e.g. D:\\reports\\Q4.xlsx)',
    openBtn: 'Open',
    openBtnTitle: 'Open path',
    reloadTitle: 'Reload',
    attachBtn: 'Attach to AI',
    attachTitle: 'Attach a summary of this file to the conversation context',
    revealTitle: 'Reveal in File Explorer / Finder',
    openExtBtn: 'Open Externally',
    openExtTitle: 'Open with system default app',
    langTitle: (mode) =>
      mode === 'auto'
        ? 'Language: System (English) — Click to switch'
        : 'Language: English (Manual) — Click to switch',
    langBadge: (mode) => (mode === 'auto' ? 'EN/中' : 'EN'),

    // Home
    heroTitle: 'Local File Preview',
    heroDesc: 'Paste any local file or folder path above (quoted paths supported), or browse drives and recent files below.',
    pillSpreadsheet: 'Excel / CSV',
    pillDocx: 'Word (.docx)',
    pillPptx: 'PPT (.pptx)',
    pillPdf: 'PDF',
    pillMarkdown: 'Markdown',
    pillJson: 'JSON / JSONL',
    pillCode: 'Code / Text',
    pillImage: 'Images / SVG',
    pillMedia: 'Audio / Video',
    pillZip: 'ZIP Archives',
    quickPlacesTitle: 'Quick Access & Drives',
    placeDesktop: 'Desktop',
    placeDocuments: 'Documents',
    placeDownloads: 'Downloads',
    placeHome: 'Home',
    localDisk: (name) => `Local Disk (${name})`,
    recentTitle: (n) => `Recent Files (${n})`,
    clearRecent: 'Clear History',
    removeRecord: 'Remove from history',
    emptyRecent: 'No recent files yet. Enter a path above or select a drive/folder to start browsing.',

    // Directory
    dirUp: '↑ Up',
    dirFilterPlaceholder: 'Filter by name…',
    dirStat: (n, truncated) => `${n} items${truncated ? ' (showing first 1,000)' : ''}`,
    dirEmpty: 'No matching files or folders',

    // Header & Meta
    inArchiveSuffix: ' (inside archive)',
    sheetsCount: (n) => `${n} ${n === 1 ? 'sheet' : 'sheets'}`,
    slidesCount: (n) => `${n} ${n === 1 ? 'slide' : 'slides'}`,

    // Toasts & Errors
    copiedDefault: 'Copied to clipboard',
    copiedCell: 'Cell value copied',
    copiedSheetTsv: 'Current sheet page copied (paste directly into Excel)',
    copiedMarkdown: 'Markdown source copied',
    copiedJson: 'Formatted JSON copied',
    copiedText: 'Text copied to clipboard',
    revealedToast: 'Revealed in file manager',
    openedExtToast: 'Opened with default application',
    openExtFailed: (msg) => `Failed to open: ${msg}`,
    attachedToast: 'File summary attached to your next message',
    attachFailed: (msg) => `Failed to attach context: ${msg}`,
    attachPillLabel: (name) => `Preview: ${name}`,
    errToolCall: 'Tool call failed',
    errLoadHome: 'Failed to load home',
    errLoadDir: 'Failed to list directory',
    errOpenFile: 'Unable to open file',
    errOpenZipEntry: 'Unable to preview archive entry',
    errPreview: 'Preview failed',
    errInit: 'Failed to initialize File Preview',
    langSwitched: (mode, lang) =>
      mode === 'auto'
        ? `Language set to System (${lang === 'zh' ? '中文' : 'English'})`
        : 'Language switched to English',

    // Spreadsheet
    sheetSearchPlaceholder: 'Search cells…',
    sheetFilterBtn: 'Matches Only',
    sheetFilterTitle: 'Show only rows containing the search query',
    sheetFreezeBtn: 'Freeze Row 1',
    sheetFreezeTitle: 'Keep the first row sticky as a header',
    sheetCopyPageBtn: 'Copy Page',
    sheetCopyPageTitle: 'Copy current page as tab-separated values (paste into Excel)',
    prevPage: 'Prev',
    nextPage: 'Next',
    formulaHint: 'Click any cell to inspect full value and formula',
    copyCellBtn: 'Copy Cell',
    emptyCell: '(empty cell)',
    emptySheet: 'This worksheet is empty',
    zeroGrid: '0 rows × 0 cols',
    sheetRangeStat: (start, end, total, cols) => `Rows ${start}–${end} of ${total} × ${cols} cols`,
    sheetTotalStat: (total, cols) => `${total} rows × ${cols} cols`,
    sheetMatchesPrefix: (n, rest) => `${n} ${n === 1 ? 'match' : 'matches'} · ${rest}`,
    sortColTitle: (letter) => `Click to sort by column ${letter}`,

    // Word
    docOutlineBtn: (n) => `Outline (${n})`,
    docOutlineTitle: 'Document Outline',
    docCharCount: (n) => `~${n} chars`,
    docEmpty: 'This document is empty',

    // PPTX
    pptEmpty: 'No slides detected in this PPTX file',
    pptPrev: '← Prev',
    pptNext: 'Next →',
    pptCounter: (cur, total) => `Slide ${cur} / ${total}`,
    pptKeyHint: 'Use ← / → keys to navigate',
    pptDefaultTitle: (n) => `Slide ${n}`,
    pptImgAlt: 'Slide image',
    pptEmptySlide: 'No text or image content on this slide (may contain vector shapes/master layout)',
    pptNotesLabel: 'Speaker Notes:',

    // PDF
    pdfTooLarge: (mb) => `PDF file is too large (${mb} MB, limit 25 MB). Please open it with your default PDF reader.`,
    pdfOpenExt: 'Open PDF Externally',
    pdfLoading: 'Loading…',
    pdfRendering: 'Rendering PDF pages…',
    pdfContinuous: 'Continuous',
    pdfSingle: 'Single Page',
    pdfModeTitle: 'Toggle single-page or continuous scroll mode',
    pdfPageRange: (s, e, t) => `Pages ${s}–${e} / ${t}`,
    pdfPageSingle: (c, t) => `Page ${c} / ${t}`,
    pdfLoadMore: (rem) => `Load more pages (${rem} remaining)`,
    pdfRenderError: 'Failed to render PDF',

    // Markdown
    mdRendered: 'Rendered',
    mdRaw: 'Raw Source',
    mdCopyRaw: 'Copy Source',
    linesMeta: (n, enc) => `${n} lines · ${enc}`,

    // JSON
    jsonTree: 'Tree View',
    jsonSource: 'Raw JSON',
    jsonExpandAll: 'Expand All',
    jsonCollapseAll: 'Collapse All',
    jsonCopy: 'Copy Formatted JSON',
    jsonParseHint: (msg) => `Parse error: ${msg}`,
    jsonItems: (n) => `${n} ${n === 1 ? 'item' : 'items'}`,
    jsonKeys: (n) => `${n} ${n === 1 ? 'key' : 'keys'}`,
    jsonCollapsedMore: (n) => `… ${n} more entries hidden; switch to Raw JSON to inspect all`,

    // Code
    codeSearchPlaceholder: 'Search lines…',
    codeWrap: 'Word Wrap',
    codeCopy: 'Copy All',
    codeTruncated: ' (truncated to first 2 MB)',
    codeStat: (lines, lang, enc, truncated) =>
      `${lines} lines · ${lang} · ${enc}${truncated ? ' (truncated to first 2 MB)' : ''}`,
    codeMatchesPrefix: (n, rest) => `${n} matching ${n === 1 ? 'line' : 'lines'} · ${rest}`,
    codeMaxLinesNote: (total, max) => `${total} total lines; displaying first ${max} lines`,

    // Image & Media
    imgTooLarge: (mb) => `Image file is too large (${mb} MB, limit 15 MB). Please open externally.`,
    mediaTooLarge: (mb) => `Media file is too large (${mb} MB, limit 25 MB). Click "Open Externally" to play.`,
    mediaPlayExt: 'Play Externally',
    zoomOut: 'Zoom Out',
    zoomIn: 'Zoom In',
    reset: 'Reset',
    rotate90: 'Rotate 90°',
    checkerboard: 'Checkerboard',
    svgSource: 'SVG Source',

    // ZIP
    zipSearchPlaceholder: 'Search archive entries…',
    zipColPath: 'File Path (click any supported file to preview)',
    zipColType: 'Type',
    zipColOrigSize: 'Original',
    zipColCompSize: 'Compressed',
    zipStat: (shown, total, truncated) =>
      `${shown} / ${total} entries${truncated ? ' (showing first 2,000)' : ''}`,

    // Binary
    binTitle: 'Binary / Unsupported Visual Format',
    binOversized: (mb) =>
      `File is too large (${mb} MB) to load in-memory. Click "Open in Default App" to view it.`,
    binFallbackDesc: (ext) =>
      `Direct visual preview is not available for this file (${ext || 'no extension'}). Hex header dump shown below.`,
    binOpenExt: 'Open in Default App',
    binReveal: 'Reveal in Explorer',

    // Context summary
    ctxHeader: (p, size) => `Currently previewing file: ${p} (${size})`,
    ctxSheet: (active, rows, cols, all) =>
      `Active sheet: ${active} (${rows} rows × ${cols} cols; all sheets: ${all})\nFirst 30 rows preview:`,
    ctxDocx: (chars) => `Word document excerpt (~${chars} chars):`,
    ctxPptx: (count) => `PowerPoint presentation (${count} slides), outline:`,
    ctxText: 'Text preview (first 2,500 chars):',
  },
};

let hostLocale = '';
let manualMode = 'auto'; // 'auto' | 'zh' | 'en'

export function resolveLangFromLocale(localeStr) {
  const s = String(localeStr || '').toLowerCase();
  if (s.startsWith('zh')) return 'zh';
  return 'en';
}

export function getSystemLocale() {
  if (hostLocale) return hostLocale;
  if (typeof navigator !== 'undefined') {
    return (navigator.languages && navigator.languages[0]) || navigator.language || 'en';
  }
  return 'en';
}

export function getActiveLang() {
  if (manualMode === 'zh' || manualMode === 'en') return manualMode;
  return resolveLangFromLocale(getSystemLocale());
}

export function getLangMode() {
  return manualMode;
}

export function setHostLocale(locale) {
  if (locale && typeof locale === 'string') {
    hostLocale = locale;
  }
  syncDocumentLang();
}

export function cycleLangMode() {
  // auto -> opposite of system -> system explicit -> auto
  const sysLang = resolveLangFromLocale(getSystemLocale());
  if (manualMode === 'auto') {
    manualMode = sysLang === 'zh' ? 'en' : 'zh';
  } else if (manualMode !== sysLang) {
    manualMode = 'auto';
  } else {
    manualMode = 'auto';
  }
  syncDocumentLang();
  return { mode: manualMode, lang: getActiveLang() };
}

export function syncDocumentLang() {
  const lang = getActiveLang();
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = MESSAGES[lang].appTitle;
  }
}

export function t(key, ...args) {
  const lang = getActiveLang();
  const entry = MESSAGES[lang]?.[key] ?? MESSAGES.en[key] ?? key;
  return typeof entry === 'function' ? entry(...args) : entry;
}

export function getPlaceLabel(place) {
  if (!place) return '';
  const map = {
    desktop: 'placeDesktop',
    documents: 'placeDocuments',
    downloads: 'placeDownloads',
    home: 'placeHome',
  };
  if (place.key && map[place.key]) return t(map[place.key]);
  return place.label || place.path || '';
}
