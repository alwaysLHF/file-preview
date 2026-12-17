import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import JSZip from 'jszip';
import { XMLParser } from 'fast-xml-parser';

const SPREADSHEET_EXTS = new Set(['.xlsx', '.xls', '.xlsm', '.xlsb', '.ods', '.csv', '.tsv']);
const DOCX_EXTS = new Set(['.docx']);
const PPTX_EXTS = new Set(['.pptx']);
const PDF_EXTS = new Set(['.pdf']);
const MARKDOWN_EXTS = new Set(['.md', '.markdown', '.mdx']);
const JSON_EXTS = new Set(['.json', '.jsonl', '.jsonc', '.geojson']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.ico', '.avif']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac']);
const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.ogv']);
const ZIP_EXTS = new Set(['.zip', '.jar', '.whl', '.epub']);

const CODE_LANG_MAP = {
  '.txt': 'plaintext',
  '.log': 'log',
  '.xml': 'xml',
  '.xsl': 'xml',
  '.xsd': 'xml',
  '.yaml': 'yaml',
  '.yml': 'yaml',
  '.toml': 'toml',
  '.ini': 'ini',
  '.cfg': 'ini',
  '.conf': 'ini',
  '.env': 'ini',
  '.properties': 'properties',
  '.html': 'html',
  '.htm': 'html',
  '.css': 'css',
  '.scss': 'scss',
  '.less': 'less',
  '.js': 'javascript',
  '.jsx': 'jsx',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
  '.ts': 'typescript',
  '.tsx': 'tsx',
  '.py': 'python',
  '.pyw': 'python',
  '.java': 'java',
  '.kt': 'kotlin',
  '.kts': 'kotlin',
  '.go': 'go',
  '.rs': 'rust',
  '.c': 'c',
  '.h': 'c',
  '.cpp': 'cpp',
  '.cc': 'cpp',
  '.cxx': 'cpp',
  '.hpp': 'cpp',
  '.cs': 'csharp',
  '.php': 'php',
  '.rb': 'ruby',
  '.swift': 'swift',
  '.sql': 'sql',
  '.sh': 'bash',
  '.bash': 'bash',
  '.zsh': 'bash',
  '.ps1': 'powershell',
  '.psm1': 'powershell',
  '.bat': 'batch',
  '.cmd': 'batch',
  '.vue': 'vue',
  '.svelte': 'svelte',
  '.graphql': 'graphql',
  '.gql': 'graphql',
  '.proto': 'protobuf',
  '.r': 'r',
  '.lua': 'lua',
  '.dart': 'dart',
  '.dockerfile': 'dockerfile',
  '.gitignore': 'plaintext',
  '.editorconfig': 'ini',
};

const MIME_MAP = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.avif': 'image/avif',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.flac': 'audio/flac',
  '.aac': 'audio/aac',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ogv': 'video/ogg',
  '.pdf': 'application/pdf',
};

export const SUPPORTED_CATEGORIES = {
  spreadsheet: [...SPREADSHEET_EXTS],
  docx: [...DOCX_EXTS],
  pptx: [...PPTX_EXTS],
  pdf: [...PDF_EXTS],
  markdown: [...MARKDOWN_EXTS],
  json: [...JSON_EXTS],
  image: [...IMAGE_EXTS],
  audio: [...AUDIO_EXTS],
  video: [...VIDEO_EXTS],
  zip: [...ZIP_EXTS],
  code: Object.keys(CODE_LANG_MAP),
};

export function normalizeFilePath(input) {
  if (!input || typeof input !== 'string') return '';
  let p = input.trim();
  if ((p.startsWith('"') && p.endsWith('"')) || (p.startsWith("'") && p.endsWith("'"))) {
    p = p.slice(1, -1).trim();
  }
  if (/^file:\/\//i.test(p)) {
    try {
      p = fileURLToPath(p);
    } catch {
      p = decodeURIComponent(p.replace(/^file:\/\/\/?/i, ''));
      if (/^\/[a-zA-Z]:/.test(p)) p = p.slice(1);
    }
  }
  return path.resolve(p);
}

export function classifyExtension(fileName) {
  const lower = path.basename(fileName).toLowerCase();
  const ext = path.extname(lower);
  if (SPREADSHEET_EXTS.has(ext)) return { kind: 'spreadsheet', ext };
  if (DOCX_EXTS.has(ext)) return { kind: 'docx', ext };
  if (PPTX_EXTS.has(ext)) return { kind: 'pptx', ext };
  if (PDF_EXTS.has(ext)) return { kind: 'pdf', ext };
  if (MARKDOWN_EXTS.has(ext)) return { kind: 'markdown', ext };
  if (JSON_EXTS.has(ext)) return { kind: 'json', ext };
  if (IMAGE_EXTS.has(ext)) return { kind: 'image', ext };
  if (AUDIO_EXTS.has(ext)) return { kind: 'audio', ext };
  if (VIDEO_EXTS.has(ext)) return { kind: 'video', ext };
  if (ZIP_EXTS.has(ext)) return { kind: 'zip', ext };
  if (CODE_LANG_MAP[ext] || lower === 'dockerfile' || lower === 'makefile' || lower === 'license' || lower === 'readme') {
    return { kind: 'code', ext, language: CODE_LANG_MAP[ext] || 'plaintext' };
  }
  return { kind: 'binary', ext };
}

export function decodeTextBuffer(buffer) {
  // Handle UTF-16 LE / BE BOM
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return { text: new TextDecoder('utf-16le').decode(buffer.subarray(2)), encoding: 'UTF-16LE' };
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    return { text: new TextDecoder('utf-16be').decode(buffer.subarray(2)), encoding: 'UTF-16BE' };
  }
  // Handle UTF-8 BOM
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return { text: new TextDecoder('utf-8').decode(buffer.subarray(3)), encoding: 'UTF-8 (BOM)' };
  }
  // Strict UTF-8 check
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    return { text, encoding: 'UTF-8' };
  } catch {
    // Fallback to GB18030 (common for Windows Chinese CSV/TXT files)
    try {
      const text = new TextDecoder('gb18030').decode(buffer);
      return { text, encoding: 'GB18030' };
    } catch {
      return { text: new TextDecoder('latin1').decode(buffer), encoding: 'Latin-1' };
    }
  }
}

function isProbablyText(buffer) {
  const sampleLen = Math.min(buffer.length, 8192);
  if (sampleLen === 0) return true;
  let suspicious = 0;
  for (let i = 0; i < sampleLen; i++) {
    const b = buffer[i];
    if (b === 0) return false;
    if (b < 7 || (b > 14 && b < 32 && b !== 27)) suspicious++;
  }
  return suspicious / sampleLen < 0.05;
}

function formatCellDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return String(date);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  if (hh === '00' && mm === '00' && ss === '00') return `${y}-${m}-${d}`;
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

export function parseSpreadsheetBuffer(buffer, ext, options = {}) {
  const { sheetName, offset = 0, limit = 500 } = options;
  let workbook;
  let encoding = 'Binary';

  if (ext === '.csv' || ext === '.tsv') {
    const decoded = decodeTextBuffer(buffer);
    encoding = decoded.encoding;
    workbook = XLSX.read(decoded.text, {
      type: 'string',
      FS: ext === '.tsv' ? '\t' : undefined,
      raw: false,
      cellDates: true,
    });
  } else {
    workbook = XLSX.read(buffer, {
      type: 'buffer',
      cellDates: true,
      cellNF: true,
      cellStyles: false,
    });
  }

  const sheetNames = workbook.SheetNames || [];
  const activeSheet = sheetName && sheetNames.includes(sheetName) ? sheetName : sheetNames[0];
  if (!activeSheet) {
    return {
      kind: 'spreadsheet',
      encoding,
      sheetNames: [],
      activeSheet: '',
      totalRows: 0,
      totalCols: 0,
      offset: 0,
      limit,
      colWidths: [],
      merges: [],
      rows: [],
      sheetMeta: [],
    };
  }

  const sheetMeta = sheetNames.map((name) => {
    const s = workbook.Sheets[name];
    const ref = s && s['!ref'];
    if (!ref) return { name, rows: 0, cols: 0 };
    const r = XLSX.utils.decode_range(ref);
    return { name, rows: r.e.r - r.s.r + 1, cols: r.e.c - r.s.c + 1 };
  });

  const ws = workbook.Sheets[activeSheet];
  const ref = ws['!ref'];
  if (!ref) {
    return {
      kind: 'spreadsheet',
      encoding,
      sheetNames,
      activeSheet,
      totalRows: 0,
      totalCols: 0,
      offset: 0,
      limit,
      colWidths: [],
      merges: [],
      rows: [],
      sheetMeta,
    };
  }

  const range = XLSX.utils.decode_range(ref);
  const totalRows = range.e.r - range.s.r + 1;
  const totalCols = Math.min(range.e.c - range.s.c + 1, 200); // cap extreme empty col counts
  const safeOffset = Math.max(0, Math.min(offset, Math.max(0, totalRows - 1)));
  const safeLimit = Math.max(1, Math.min(limit, 2000));
  const endRowIdx = Math.min(range.e.r, range.s.r + safeOffset + safeLimit - 1);

  const rows = [];
  for (let r = range.s.r + safeOffset; r <= endRowIdx; r++) {
    const rowArr = [];
    for (let c = range.s.c; c < range.s.c + totalCols; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = ws[addr];
      if (!cell || (cell.v === undefined && cell.w === undefined)) {
        rowArr.push(null);
        continue;
      }
      let display = '';
      if (cell.w !== undefined && cell.w !== '') {
        display = String(cell.w);
      } else if (cell.v instanceof Date) {
        display = formatCellDate(cell.v);
      } else if (cell.v !== undefined && cell.v !== null) {
        display = String(cell.v);
      }

      if (cell.t === 'n' || cell.f || cell.t === 'b' || cell.t === 'e' || cell.t === 'd') {
        const entry = { v: display, t: cell.t };
        if (cell.f) entry.f = `=${cell.f}`;
        if (cell.t === 'n' && typeof cell.v === 'number') entry.n = cell.v;
        rowArr.push(entry);
      } else {
        rowArr.push(display);
      }
    }
    rows.push(rowArr);
  }

  const rawCols = ws['!cols'] || [];
  const colWidths = [];
  for (let c = 0; c < totalCols; c++) {
    const colInfo = rawCols[range.s.c + c];
    if (colInfo && colInfo.wpx) {
      colWidths.push(Math.max(60, Math.min(420, Math.round(colInfo.wpx))));
    } else if (colInfo && colInfo.wch) {
      colWidths.push(Math.max(60, Math.min(420, Math.round(colInfo.wch * 8.5 + 16))));
    } else {
      colWidths.push(null);
    }
  }

  const merges = (ws['!merges'] || [])
    .map((m) => ({
      sr: m.s.r - range.s.r,
      sc: m.s.c - range.s.c,
      er: m.e.r - range.s.r,
      ec: m.e.c - range.s.c,
    }))
    .filter((m) => m.er >= safeOffset && m.sr <= safeOffset + rows.length - 1 && m.sc < totalCols);

  return {
    kind: 'spreadsheet',
    encoding,
    sheetNames,
    activeSheet,
    totalRows,
    totalCols,
    startRowIndex: range.s.r,
    startColIndex: range.s.c,
    offset: safeOffset,
    limit: safeLimit,
    hasMore: safeOffset + rows.length < totalRows,
    colWidths,
    merges,
    rows,
    sheetMeta,
  };
}

export async function parseDocxBuffer(buffer) {
  const result = await mammoth.convertToHtml(
    { buffer },
    {
      convertImage: mammoth.images.imgElement(async (image) => {
        const base64 = await image.read('base64');
        return { src: `data:${image.contentType};base64,${base64}` };
      }),
    }
  );
  // Strip any unexpected script tags defensively
  const safeHtml = result.value.replace(/<script[\s\S]*?<\/script>/gi, '');
  const textResult = await mammoth.extractRawText({ buffer });
  const plainText = textResult.value || '';
  const charCount = plainText.replace(/\s+/g, '').length;

  // Extract headings for outline
  const headings = [];
  const headingRegex = /<h([1-4])[^>]*>([\s\S]*?)<\/h\1>/gi;
  let match;
  let idx = 0;
  while ((match = headingRegex.exec(safeHtml)) !== null) {
    const clean = match[2]
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .trim();
    if (clean) {
      headings.push({ id: `doc-h-${idx++}`, level: Number(match[1]), text: clean });
    }
  }

  return {
    kind: 'docx',
    html: safeHtml,
    charCount,
    headings,
    warnings: (result.messages || [])
      .filter((m) => m.type === 'warning')
      .slice(0, 10)
      .map((m) => m.message),
    excerpt: plainText.slice(0, 1200),
  };
}

function asArray(val) {
  if (val === undefined || val === null) return [];
  return Array.isArray(val) ? val : [val];
}

function collectTextRuns(node) {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  let out = '';
  if (node['a:t'] !== undefined) {
    out += typeof node['a:t'] === 'object' ? (node['a:t']['#text'] ?? '') : String(node['a:t']);
  }
  if (node['a:r']) {
    for (const r of asArray(node['a:r'])) out += collectTextRuns(r);
  }
  if (node['a:fld']) {
    for (const f of asArray(node['a:fld'])) out += collectTextRuns(f);
  }
  if (node['a:br']) {
    out += '\n';
  }
  return out;
}

function extractParagraphsFromTxBody(txBody) {
  if (!txBody) return [];
  const paragraphs = [];
  for (const p of asArray(txBody['a:p'])) {
    const text = collectTextRuns(p).trim();
    if (!text) continue;
    const lvl = Number(p['a:pPr']?.['@_lvl'] ?? 0);
    paragraphs.push({ text, level: Number.isFinite(lvl) ? lvl : 0 });
  }
  return paragraphs;
}

function collectPptxElements(tree, relMap, out) {
  if (!tree || typeof tree !== 'object') return;

  // Shapes (text boxes, titles, callouts)
  for (const sp of asArray(tree['p:sp'])) {
    const phType = sp?.['p:nvSpPr']?.['p:nvPr']?.['p:ph']?.['@_type'] || '';
    const paras = extractParagraphsFromTxBody(sp?.['p:txBody']);
    if (paras.length > 0) {
      const isTitle = phType === 'title' || phType === 'ctrTitle';
      const isSubtitle = phType === 'subTitle';
      out.blocks.push({
        type: isTitle ? 'title' : isSubtitle ? 'subtitle' : 'text',
        paragraphs: paras,
      });
      if (isTitle && !out.title) {
        out.title = paras.map((p) => p.text).join(' ');
      }
    }
  }

  // Pictures
  for (const pic of asArray(tree['p:pic'])) {
    const embedId = pic?.['p:blipFill']?.['a:blip']?.['@_r:embed'];
    if (embedId && relMap[embedId]) {
      out.images.push(relMap[embedId]);
    }
  }

  // GraphicFrames (tables)
  for (const gf of asArray(tree['p:graphicFrame'])) {
    const tbl = gf?.['a:graphic']?.['a:graphicData']?.['a:tbl'];
    if (tbl) {
      const rows = [];
      for (const tr of asArray(tbl['a:tr'])) {
        const cells = [];
        for (const tc of asArray(tr['a:tc'])) {
          const paras = extractParagraphsFromTxBody(tc?.['a:txBody']);
          cells.push(paras.map((p) => p.text).join('\n'));
        }
        rows.push(cells);
      }
      if (rows.length > 0) {
        out.blocks.push({ type: 'table', rows });
      }
    }
  }

  // Grouped shapes
  for (const grp of asArray(tree['p:grpSp'])) {
    collectPptxElements(grp, relMap, out);
  }
}

export async function parsePptxBuffer(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    trimValues: false,
  });

  const slidePaths = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
      return na - nb;
    });

  const mediaCache = new Map();
  async function loadMediaDataUri(targetPath) {
    const normalized = path.posix.normalize(path.posix.join('ppt/slides', targetPath));
    if (mediaCache.has(normalized)) return mediaCache.get(normalized);
    const file = zip.file(normalized);
    if (!file) return null;
    const ext = path.posix.extname(normalized).toLowerCase();
    const mime = MIME_MAP[ext];
    if (!mime || !mime.startsWith('image/')) return null;
    const buf = await file.async('nodebuffer');
    if (buf.length > 3 * 1024 * 1024) return null;
    const uri = `data:${mime};base64,${buf.toString('base64')}`;
    mediaCache.set(normalized, uri);
    return uri;
  }

  const slides = [];
  for (let i = 0; i < slidePaths.length; i++) {
    const slidePath = slidePaths[i];
    const slideXml = await zip.file(slidePath).async('string');
    const slideDoc = parser.parse(slideXml);
    const slideNum = i + 1;

    // Parse slide relationships for images and speaker notes
    const relsPath = slidePath.replace('ppt/slides/', 'ppt/slides/_rels/') + '.rels';
    const relMap = {};
    let notesTarget = null;
    if (zip.file(relsPath)) {
      const relsXml = await zip.file(relsPath).async('string');
      const relsDoc = parser.parse(relsXml);
      const rels = asArray(relsDoc?.Relationships?.Relationship);
      for (const rel of rels) {
        const id = rel?.['@_Id'];
        const target = rel?.['@_Target'];
        const type = rel?.['@_Type'] || '';
        if (!id || !target) continue;
        if (type.includes('/image')) {
          const uri = await loadMediaDataUri(target);
          if (uri) relMap[id] = uri;
        } else if (type.includes('/notesSlide')) {
          notesTarget = path.posix.normalize(path.posix.join('ppt/slides', target));
        }
      }
    }

    const extracted = { title: '', blocks: [], images: [] };
    const spTree = slideDoc?.['p:sld']?.['p:cSld']?.['p:spTree'];
    collectPptxElements(spTree, relMap, extracted);

    let notes = '';
    if (notesTarget && zip.file(notesTarget)) {
      const notesXml = await zip.file(notesTarget).async('string');
      const notesDoc = parser.parse(notesXml);
      const notesTree = notesDoc?.['p:notes']?.['p:cSld']?.['p:spTree'];
      const noteOut = { title: '', blocks: [], images: [] };
      collectPptxElements(notesTree, {}, noteOut);
      notes = noteOut.blocks
        .flatMap((b) => (b.paragraphs ? b.paragraphs.map((p) => p.text) : []))
        .filter((t) => !/^\d+$/.test(t.trim()))
        .join('\n');
    }

    slides.push({
      index: slideNum,
      title: extracted.title || '',
      blocks: extracted.blocks,
      images: extracted.images,
      notes,
    });
  }

  return {
    kind: 'pptx',
    slideCount: slides.length,
    slides,
  };
}

export async function parseZipBuffer(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const entries = [];
  zip.forEach((relativePath, zipEntry) => {
    const cleanPath = relativePath.replace(/\/$/, '');
    const ext = zipEntry.dir ? '' : path.posix.extname(cleanPath).toLowerCase();
    const { kind } = zipEntry.dir ? { kind: 'dir' } : classifyExtension(cleanPath);
    entries.push({
      path: relativePath,
      name: path.posix.basename(cleanPath) || relativePath,
      dir: zipEntry.dir,
      ext,
      previewable: !zipEntry.dir && kind !== 'binary',
      size: zipEntry._data?.uncompressedSize ?? null,
      compressedSize: zipEntry._data?.compressedSize ?? null,
      date: zipEntry.date ? zipEntry.date.toISOString() : null,
    });
  });

  entries.sort((a, b) => {
    if (a.dir !== b.dir) return a.dir ? -1 : 1;
    return a.path.localeCompare(b.path, 'zh-CN');
  });

  return {
    kind: 'zip',
    entryCount: entries.length,
    entries: entries.slice(0, 2000),
    truncated: entries.length > 2000,
  };
}

function buildHexPreview(buffer, maxBytes = 2048) {
  const slice = buffer.subarray(0, Math.min(buffer.length, maxBytes));
  const lines = [];
  for (let i = 0; i < slice.length; i += 16) {
    const chunk = slice.subarray(i, i + 16);
    const offset = i.toString(16).padStart(8, '0');
    const hex = Array.from(chunk)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join(' ')
      .padEnd(47, ' ');
    const ascii = Array.from(chunk)
      .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.'))
      .join('');
    lines.push(`${offset}  ${hex}  |${ascii}|`);
  }
  return lines.join('\n');
}

export async function parseBufferByFileName(buffer, fileName, options = {}) {
  const { kind, ext, language } = classifyExtension(fileName);
  const size = buffer.length;

  if (kind === 'spreadsheet') {
    return parseSpreadsheetBuffer(buffer, ext, options);
  }

  if (kind === 'docx') {
    return parseDocxBuffer(buffer);
  }

  if (kind === 'pptx') {
    return parsePptxBuffer(buffer);
  }

  if (kind === 'pdf') {
    const MAX_PDF_BYTES = 25 * 1024 * 1024;
    if (size > MAX_PDF_BYTES) {
      return {
        kind: 'pdf',
        tooLarge: true,
        sizeMB: (size / 1024 / 1024).toFixed(1),
        maxBytes: MAX_PDF_BYTES,
      };
    }
    return {
      kind: 'pdf',
      tooLarge: false,
      dataBase64: buffer.toString('base64'),
    };
  }

  if (kind === 'image') {
    const MAX_IMG_BYTES = 15 * 1024 * 1024;
    const mime = MIME_MAP[ext] || 'application/octet-stream';
    if (size > MAX_IMG_BYTES) {
      return {
        kind: 'image',
        tooLarge: true,
        sizeMB: (size / 1024 / 1024).toFixed(1),
        mime,
      };
    }
    const result = {
      kind: 'image',
      mime,
      dataUri: `data:${mime};base64,${buffer.toString('base64')}`,
    };
    if (ext === '.svg') {
      result.svgSource = decodeTextBuffer(buffer).text;
    }
    return result;
  }

  if (kind === 'audio' || kind === 'video') {
    const MAX_MEDIA_BYTES = 25 * 1024 * 1024;
    const mime = MIME_MAP[ext] || 'application/octet-stream';
    if (size > MAX_MEDIA_BYTES) {
      return {
        kind,
        tooLarge: true,
        sizeMB: (size / 1024 / 1024).toFixed(1),
        mime,
      };
    }
    return {
      kind,
      mime,
      dataUri: `data:${mime};base64,${buffer.toString('base64')}`,
    };
  }

  if (kind === 'zip') {
    return parseZipBuffer(buffer);
  }

  const MAX_TEXT_BYTES = 2 * 1024 * 1024;
  if (kind === 'markdown' || kind === 'json' || kind === 'code') {
    const truncated = size > MAX_TEXT_BYTES;
    const slice = truncated ? buffer.subarray(0, MAX_TEXT_BYTES) : buffer;
    const { text, encoding } = decodeTextBuffer(slice);
    const lineCount = text.split(/\r?\n/).length;

    if (kind === 'json') {
      let parsed = null;
      let parseError = null;
      if (!truncated) {
        try {
          if (ext === '.jsonl') {
            parsed = text
              .split(/\r?\n/)
              .filter((l) => l.trim())
              .map((l) => JSON.parse(l));
          } else {
            parsed = JSON.parse(text);
          }
        } catch (err) {
          parseError = err.message;
        }
      }
      return {
        kind: 'json',
        encoding,
        text,
        parsed,
        parseError,
        lineCount,
        truncated,
      };
    }

    return {
      kind,
      language: language || (kind === 'markdown' ? 'markdown' : 'plaintext'),
      encoding,
      text,
      lineCount,
      truncated,
    };
  }

  // Fallback: sniff if unknown extension is actually plain text
  if (size <= MAX_TEXT_BYTES && isProbablyText(buffer)) {
    const { text, encoding } = decodeTextBuffer(buffer);
    return {
      kind: 'code',
      language: 'plaintext',
      encoding,
      text,
      lineCount: text.split(/\r?\n/).length,
      truncated: false,
    };
  }

  return {
    kind: 'binary',
    hexDump: buildHexPreview(buffer, 2048),
  };
}

export async function loadFilePreview(rawPath, options = {}) {
  const resolved = normalizeFilePath(rawPath);
  const stat = await fs.stat(resolved);
  if (stat.isDirectory()) {
    return {
      meta: {
        path: resolved,
        fileName: path.basename(resolved) || resolved,
        ext: '',
        size: 0,
        mtime: stat.mtime.toISOString(),
        isDirectory: true,
      },
      data: { kind: 'directory' },
    };
  }

  const fileName = path.basename(resolved);
  const ext = path.extname(fileName).toLowerCase();
  const MAX_READ_BYTES = 60 * 1024 * 1024;
  let buffer;
  let oversized = false;
  if (stat.size > MAX_READ_BYTES) {
    const fh = await fs.open(resolved, 'r');
    try {
      buffer = Buffer.alloc(4096);
      const { bytesRead } = await fh.read(buffer, 0, 4096, 0);
      buffer = buffer.subarray(0, bytesRead);
    } finally {
      await fh.close();
    }
    oversized = true;
  } else {
    buffer = await fs.readFile(resolved);
  }

  const data = oversized
    ? {
        kind: 'binary',
        oversized: true,
        sizeMB: (stat.size / 1024 / 1024).toFixed(1),
        hexDump: buildHexPreview(buffer, 2048),
      }
    : await parseBufferByFileName(buffer, fileName, options);

  return {
    meta: {
      path: resolved,
      dir: path.dirname(resolved),
      fileName,
      ext,
      size: stat.size,
      mtime: stat.mtime.toISOString(),
      isDirectory: false,
    },
    data,
  };
}

export async function loadZipEntryPreview(rawZipPath, entryPath, options = {}) {
  const resolved = normalizeFilePath(rawZipPath);
  const buffer = await fs.readFile(resolved);
  const zip = await JSZip.loadAsync(buffer);
  const entry = zip.file(entryPath);
  if (!entry) {
    throw new Error(`Archive entry not found: ${entryPath}`);
  }
  const entryBuf = await entry.async('nodebuffer');
  const fileName = path.posix.basename(entryPath);
  const data = await parseBufferByFileName(entryBuf, fileName, options);
  return {
    meta: {
      path: `${resolved} :: ${entryPath}`,
      zipPath: resolved,
      entryPath,
      fileName,
      ext: path.posix.extname(fileName).toLowerCase(),
      size: entryBuf.length,
      mtime: entry.date ? entry.date.toISOString() : null,
      isZipEntry: true,
    },
    data,
  };
}
