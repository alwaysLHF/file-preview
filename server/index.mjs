import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import {
  classifyExtension,
  loadFilePreview,
  loadZipEntryPreview,
  normalizeFilePath,
} from './parsers.mjs';

const CURRENT_DIR =
  typeof __dirname !== 'undefined'
    ? __dirname
    : path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT =
  path.basename(CURRENT_DIR) === 'dist' || path.basename(CURRENT_DIR) === 'server'
    ? path.resolve(CURRENT_DIR, '..')
    : CURRENT_DIR;

function resolveAppHtmlPath() {
  if (process.env.FILE_PREVIEW_APP_HTML) return process.env.FILE_PREVIEW_APP_HTML;
  const sameDir = path.join(CURRENT_DIR, 'index.html');
  if (fsSync.existsSync(sameDir)) return sameDir;
  return path.join(PLUGIN_ROOT, 'dist', 'index.html');
}

function getArgValue(flag) {
  const prefix = `${flag}=`;
  for (let i = 2; i < process.argv.length; i++) {
    if (process.argv[i].startsWith(prefix)) {
      return process.argv[i].slice(prefix.length);
    }
    if (process.argv[i] === flag && process.argv[i + 1]) {
      return process.argv[i + 1];
    }
  }
  return null;
}

const DATA_DIR = getArgValue('--data_dir') || path.join(os.tmpdir(), 'antigravity-file-preview');
const RECENT_FILE = path.join(DATA_DIR, 'recent.json');
const PENDING_OPEN_FILE = path.join(DATA_DIR, 'pending_open.json');
const APP_URI = 'ui://file-preview/app.html';
const APP_HTML_PATH = resolveAppHtmlPath();

async function consumePendingOpen() {
  try {
    const raw = await fs.readFile(PENDING_OPEN_FILE, 'utf8');
    await fs.unlink(PENDING_OPEN_FILE).catch(() => {});
    const parsed = JSON.parse(raw);
    const targetPath = typeof parsed?.path === 'string' ? parsed.path.trim() : '';
    const ts = typeof parsed?.ts === 'number' ? parsed.ts : 0;
    if (!targetPath) return null;
    if (ts > 0 && Date.now() / 1000 - ts > 180) return null;
    const resolved = normalizeFilePath(targetPath);
    const st = await fs.stat(resolved);
    if (!st.isFile()) return null;
    return resolved;
  } catch {
    return null;
  }
}

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readRecent() {
  try {
    const raw = await fs.readFile(RECENT_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function addRecent(meta) {
  if (!meta?.path || meta.isDirectory || meta.isZipEntry) return;
  try {
    await ensureDataDir();
    const list = await readRecent();
    const filtered = list.filter((item) => item.path.toLowerCase() !== meta.path.toLowerCase());
    filtered.unshift({
      path: meta.path,
      fileName: meta.fileName,
      ext: meta.ext,
      size: meta.size,
      openedAt: new Date().toISOString(),
    });
    await fs.writeFile(RECENT_FILE, JSON.stringify(filtered.slice(0, 30), null, 2), 'utf8');
  } catch {
    // Non-fatal persistence error
  }
}

async function removeRecent(targetPath) {
  try {
    await ensureDataDir();
    if (!targetPath) {
      await fs.writeFile(RECENT_FILE, '[]', 'utf8');
      return [];
    }
    const list = await readRecent();
    const filtered = list.filter((item) => item.path.toLowerCase() !== targetPath.toLowerCase());
    await fs.writeFile(RECENT_FILE, JSON.stringify(filtered, null, 2), 'utf8');
    return filtered;
  } catch {
    return [];
  }
}

async function getWindowsDrives() {
  if (process.platform !== 'win32') return [{ name: '/', path: '/' }];
  const letters = 'CDEFGHIJKLMNOPQRSTUVWXYZAB'.split('');
  const checks = await Promise.all(
    letters.map(async (letter) => {
      const root = `${letter}:\\`;
      try {
        await fs.access(root);
        return { name: `${letter}:`, path: root };
      } catch {
        return null;
      }
    })
  );
  return checks.filter(Boolean);
}

function detectSystemLang() {
  try {
    const loc =
      process.env.LC_ALL ||
      process.env.LANG ||
      Intl.DateTimeFormat().resolvedOptions().locale ||
      'en';
    return String(loc).toLowerCase().startsWith('zh') ? 'zh' : 'en';
  } catch {
    return 'en';
  }
}

const SYS_LANG = detectSystemLang();
const isZh = () => SYS_LANG === 'zh';

async function getQuickPlaces() {
  const home = os.homedir();
  const candidates = [
    { key: 'desktop', label: isZh() ? '桌面' : 'Desktop', path: path.join(home, 'Desktop') },
    { key: 'documents', label: isZh() ? '文档' : 'Documents', path: path.join(home, 'Documents') },
    { key: 'downloads', label: isZh() ? '下载' : 'Downloads', path: path.join(home, 'Downloads') },
    { key: 'home', label: isZh() ? '主目录' : 'Home', path: home },
  ];
  const places = [];
  for (const c of candidates) {
    try {
      const st = await fs.stat(c.path);
      if (st.isDirectory()) places.push(c);
    } catch {
      // Ignore missing standard folder
    }
  }
  const drives = await getWindowsDrives();
  return { places, drives };
}

async function listDirectory(rawPath) {
  if (!rawPath || !rawPath.trim()) {
    const { places, drives } = await getQuickPlaces();
    return {
      isRootList: true,
      currentPath: '',
      parentPath: null,
      places,
      drives,
      entries: drives.map((d) => ({
        name: d.name,
        path: d.path,
        isDirectory: true,
        ext: '',
        kind: 'dir',
        size: null,
        mtime: null,
      })),
    };
  }

  const resolved = normalizeFilePath(rawPath);
  const dirents = await fs.readdir(resolved, { withFileTypes: true });
  const entries = [];

  for (const d of dirents) {
    const fullPath = path.join(resolved, d.name);
    let isDir = d.isDirectory();
    let size = null;
    let mtime = null;
    try {
      const st = await fs.stat(fullPath);
      isDir = st.isDirectory();
      size = isDir ? null : st.size;
      mtime = st.mtime.toISOString();
    } catch {
      // Skip unreadable system entries like System Volume Information
      if (d.name.startsWith('$') || d.name === 'System Volume Information') continue;
    }
    const ext = isDir ? '' : path.extname(d.name).toLowerCase();
    const { kind } = isDir ? { kind: 'dir' } : classifyExtension(d.name);
    entries.push({
      name: d.name,
      path: fullPath,
      isDirectory: isDir,
      ext,
      kind,
      size,
      mtime,
    });
  }

  entries.sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
    return a.name.localeCompare(b.name, 'zh-CN', { numeric: true });
  });

  const parsed = path.parse(resolved);
  const parentPath = parsed.root === resolved ? '' : path.dirname(resolved);

  return {
    isRootList: false,
    currentPath: resolved,
    parentPath,
    entries: entries.slice(0, 1000),
    truncated: entries.length > 1000,
  };
}

function openExternalPath(rawPath, reveal = false) {
  const resolved = normalizeFilePath(rawPath);
  if (process.platform === 'win32') {
    if (reveal) {
      const child = spawn('explorer.exe', [`/select,${resolved}`], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    } else {
      const child = spawn(
        'powershell.exe',
        ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', 'Start-Process -LiteralPath $args[0]', resolved],
        { detached: true, stdio: 'ignore' }
      );
      child.unref();
    }
  } else if (process.platform === 'darwin') {
    const args = reveal ? ['-R', resolved] : [resolved];
    const child = spawn('open', args, { detached: true, stdio: 'ignore' });
    child.unref();
  } else {
    const target = reveal ? path.dirname(resolved) : resolved;
    const child = spawn('xdg-open', [target], { detached: true, stdio: 'ignore' });
    child.unref();
  }
  return { ok: true, path: resolved, reveal };
}

function formatBytes(bytes) {
  if (bytes === null || bytes === undefined) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

const server = new Server(
  {
    name: 'file-preview',
    version: '1.1.0',
  },
  {
    capabilities: {
      tools: {},
      resources: {},
    },
  }
);

server.setRequestHandler(ListResourcesRequestSchema, async () => {
  return {
    resources: [
      {
        uri: APP_URI,
        name: isZh() ? '通用文件预览界面' : 'File Preview App',
        description:
          'Interactive offline local multi-format file previewer (Excel/CSV, Word, PPT, PDF, Markdown, JSON, code, images, audio/video, ZIP).',
        mimeType: 'text/html;profile=mcp-app',
        _meta: {
          ui: {
            prefersBorder: false,
          },
        },
      },
    ],
  };
});

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  if (request.params.uri !== APP_URI) {
    throw new Error(`Unknown resource URI: ${request.params.uri}`);
  }
  const html = await fs.readFile(APP_HTML_PATH, 'utf8');
  return {
    contents: [
      {
        uri: APP_URI,
        mimeType: 'text/html;profile=mcp-app',
        text: html,
        _meta: {
          ui: {
            prefersBorder: false,
          },
        },
      },
    ],
  };
});

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'preview_file',
        title: isZh() ? '文件预览' : 'File Preview',
        description:
          'Open and interactively preview a local file or folder in the side pane or full-page view. Supports Excel (.xlsx/.xls/.ods/.csv/.tsv), Word (.docx), PowerPoint (.pptx), PDF, Markdown, JSON/JSONL, code/text, images/SVG, audio/video, and ZIP archives. Omit path to open the file browser & recent files home. 在交互式预览面板中打开并预览常见本地文件。',
        inputSchema: {
          type: 'object',
          properties: {
            path: {
              type: 'string',
              description:
                'Optional absolute path (or file:// URI) to a local file or folder. Leave empty to open the home view.',
            },
            sheetName: {
              type: 'string',
              description: 'Optional worksheet name for Excel workbooks.',
            },
          },
        },
        _meta: {
          ui: {
            resourceUri: APP_URI,
          },
          'com.google.antigravity/ui': {
            entrypoints: [
              { type: 'aux_pane', title: isZh() ? '文件预览' : 'File Preview', hideFloatingComposer: true },
              { type: 'global', title: isZh() ? '文件预览' : 'File Preview' },
            ],
          },
        },
      },
      {
        name: 'app_load_file',
        title: '加载文件预览数据',
        description: '仅供预览界面调用，解析并返回本地文件的完整结构化预览数据。',
        inputSchema: {
          type: 'object',
          properties: {
            path: { type: 'string' },
            sheetName: { type: 'string' },
            offset: { type: 'number' },
            limit: { type: 'number' },
          },
          required: ['path'],
        },
        _meta: {
          ui: { visibility: ['app'] },
        },
      },
      {
        name: 'app_list_dir',
        title: '浏览本地目录',
        description: '仅供预览界面调用，列出本地磁盘根目录或指定目录中的文件与子文件夹。',
        inputSchema: {
          type: 'object',
          properties: {
            path: { type: 'string' },
          },
        },
        _meta: {
          ui: { visibility: ['app'] },
        },
      },
      {
        name: 'app_get_recent',
        title: '获取最近打开文件与常用目录',
        description: '仅供预览界面调用，获取最近打开记录与系统常用目录。',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        _meta: {
          ui: { visibility: ['app'] },
        },
      },
      {
        name: 'app_remove_recent',
        title: '删除最近打开记录',
        description: '仅供预览界面调用，删除单条或清空最近打开记录。',
        inputSchema: {
          type: 'object',
          properties: {
            path: { type: 'string' },
          },
        },
        _meta: {
          ui: { visibility: ['app'] },
        },
      },
      {
        name: 'app_preview_zip_entry',
        title: '预览压缩包内文件',
        description: '仅供预览界面调用，直接解析并预览 ZIP 压缩包内部的指定文件。',
        inputSchema: {
          type: 'object',
          properties: {
            zipPath: { type: 'string' },
            entryPath: { type: 'string' },
            sheetName: { type: 'string' },
            offset: { type: 'number' },
            limit: { type: 'number' },
          },
          required: ['zipPath', 'entryPath'],
        },
        _meta: {
          ui: { visibility: ['app'] },
        },
      },
      {
        name: 'app_open_external',
        title: '用系统程序打开或在资源管理器定位',
        description: '仅供预览界面调用，使用本地默认程序打开文件或在文件资源管理器中定位。',
        inputSchema: {
          type: 'object',
          properties: {
            path: { type: 'string' },
            reveal: { type: 'boolean' },
          },
          required: ['path'],
        },
        _meta: {
          ui: { visibility: ['app'] },
        },
      },
      {
        name: 'app_poll_pending_open',
        title: '检查外部待预览文件',
        description: '仅供预览界面轮询外部插件（如 Orbi 秘书）推送的待打开文件路径。',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        _meta: {
          ui: { visibility: ['app'] },
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;

  try {
    if (name === 'preview_file') {
      let rawPath = typeof args.path === 'string' ? args.path.trim() : '';
      const sheetName = typeof args.sheetName === 'string' ? args.sheetName : undefined;

      if (!rawPath) {
        const pendingPath = await consumePendingOpen();
        if (pendingPath) {
          rawPath = pendingPath;
        }
      }

      if (!rawPath) {
        const recent = await readRecent();
        const quick = await getQuickPlaces();
        return {
          content: [
            {
              type: 'text',
              text: isZh()
                ? `已打开通用文件预览面板（当前共有 ${recent.length} 条最近打开记录）。你可以在面板地址栏输入路径或浏览本地文件夹进行预览。`
                : `Opened File Preview panel (${recent.length} recent files). Enter a local path or browse folders directly in the panel.`,
            },
          ],
          structuredContent: {
            mode: 'home',
            recent,
            ...quick,
          },
        };
      }

      const resolved = normalizeFilePath(rawPath);
      const stat = await fs.stat(resolved);
      if (stat.isDirectory()) {
        return {
          content: [
            {
              type: 'text',
              text: isZh()
                ? `已在文件预览面板中打开目录：${resolved}`
                : `Opened directory in File Preview: ${resolved}`,
            },
          ],
          structuredContent: {
            mode: 'directory',
            path: resolved,
          },
        };
      }

      const fileName = path.basename(resolved);
      const { kind, ext } = classifyExtension(fileName);
      const meta = {
        path: resolved,
        dir: path.dirname(resolved),
        fileName,
        ext,
        kind,
        size: stat.size,
        mtime: stat.mtime.toISOString(),
      };
      await addRecent(meta);

      return {
        content: [
          {
            type: 'text',
            text: isZh()
              ? `已在文件预览面板中打开：${fileName}（类型：${kind}，大小：${formatBytes(stat.size)}，路径：${resolved}）`
              : `Opened in File Preview: ${fileName} (type: ${kind}, size: ${formatBytes(stat.size)}, path: ${resolved})`,
          },
        ],
        structuredContent: {
          mode: 'file',
          path: resolved,
          sheetName: sheetName || null,
          meta,
        },
      };
    }

    if (name === 'app_load_file') {
      const result = await loadFilePreview(args.path, {
        sheetName: args.sheetName,
        offset: typeof args.offset === 'number' ? args.offset : 0,
        limit: typeof args.limit === 'number' ? args.limit : 500,
      });
      await addRecent(result.meta);
      return {
        content: [{ type: 'text', text: `Loaded ${result.meta.fileName}` }],
        structuredContent: result,
      };
    }

    if (name === 'app_list_dir') {
      const listing = await listDirectory(args.path || '');
      return {
        content: [{ type: 'text', text: `Listed ${listing.currentPath || 'roots'}` }],
        structuredContent: listing,
      };
    }

    if (name === 'app_get_recent') {
      const [recent, quick] = await Promise.all([readRecent(), getQuickPlaces()]);
      return {
        content: [{ type: 'text', text: `Recent count: ${recent.length}` }],
        structuredContent: { recent, ...quick },
      };
    }

    if (name === 'app_remove_recent') {
      const recent = await removeRecent(args.path || '');
      return {
        content: [{ type: 'text', text: `Updated recent list (${recent.length})` }],
        structuredContent: { recent },
      };
    }

    if (name === 'app_preview_zip_entry') {
      const result = await loadZipEntryPreview(args.zipPath, args.entryPath, {
        sheetName: args.sheetName,
        offset: typeof args.offset === 'number' ? args.offset : 0,
        limit: typeof args.limit === 'number' ? args.limit : 500,
      });
      return {
        content: [{ type: 'text', text: `Loaded zip entry ${args.entryPath}` }],
        structuredContent: result,
      };
    }

    if (name === 'app_open_external') {
      const res = openExternalPath(args.path, Boolean(args.reveal));
      return {
        content: [{ type: 'text', text: `Opened ${res.path}` }],
        structuredContent: res,
      };
    }

    if (name === 'app_poll_pending_open') {
      const pendingPath = await consumePendingOpen();
      return {
        content: [{ type: 'text', text: pendingPath ? `Pending: ${pendingPath}` : 'None' }],
        structuredContent: { path: pendingPath || null },
      };
    }

    throw new Error(`Unknown tool: ${name}`);
  } catch (err) {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: isZh()
            ? `操作失败：${err?.message || String(err)}`
            : `Operation failed: ${err?.message || String(err)}`,
        },
      ],
      structuredContent: {
        error: err?.message || String(err),
      },
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  process.stderr.write(`file-preview server fatal error: ${err?.stack || err}\n`);
  process.exit(1);
});
