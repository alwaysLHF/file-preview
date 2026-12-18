<p align="center">
  <img src="assets/logo.svg" alt="File Preview Logo" width="84" height="84" />
</p>

<h1 align="center">File Preview for Antigravity</h1>

<p align="center">
  <strong>Stop seeing <code>"Preview is not available for this file type."</code> in Antigravity.</strong><br/>
  Interactive, 100% offline previewer for Excel, Word, PowerPoint, PDF, JSON, Markdown, Code, Media &amp; ZIP archives — right in your side pane.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Version-v1.2.0-f59e0b?style=flat-square" alt="Version v1.2.0" />
  <img src="https://img.shields.io/badge/Privacy-100%25%20Offline-10b981?style=flat-square" alt="100% Offline" />
  <img src="https://img.shields.io/badge/Telemetry-Zero-059669?style=flat-square" alt="Zero Telemetry" />
  <img src="https://img.shields.io/badge/Setup-Zero%20npm%20install-2563eb?style=flat-square" alt="Zero npm install" />
  <img src="https://img.shields.io/badge/Language-Auto%20EN%20%2F%20%E4%B8%AD%E6%96%87-0ea5e9?style=flat-square" alt="Auto EN / ZH" />
  <img src="https://img.shields.io/badge/License-MIT-64748b?style=flat-square" alt="MIT License" />
</p>

<p align="center">
  <img src="assets/demo.gif" alt="File Preview Before and After Demo" width="900" />
</p>

---

## Why I Built This

Antigravity's built-in file viewer handles source code and images well, but opening binary office files like **`.xlsx`**, **`.docx`**, **`.pptx`**, or **`.zip`** drops you onto a dead end:

> `Preview is not available for this file type.`

Switching out to Excel, WPS, Word, or Explorer constantly breaks your AI workflow. **File Preview** solves this as a native **Antigravity MCP App** — opening local files interactively inside the side pane or full-page sidebar without uploading a single byte anywhere.

---

## Quick Install (10 Seconds, Zero `npm install`)

> **Requirement:** Node.js 18+

### Option 1: Antigravity CLI (Recommended)

```bash
agy plugin install https://github.com/alwaysLHF/file-preview
```

### Option 2: Manual Clone

```bash
git clone https://github.com/alwaysLHF/file-preview.git ~/.gemini/config/plugins/file-preview
```

Both the MCP server (`dist/server.cjs`) and the single-file UI (`dist/index.html`) are pre-bundled with zero runtime `node_modules` required — works out of the box on **Windows, macOS, and Linux**.

---

## Supported Formats

| Category | Extensions | Interactive Capabilities |
| :--- | :--- | :--- |
| **Spreadsheets** | `.xlsx`, `.xls`, `.xlsm`, `.xlsb`, `.ods`, `.csv`, `.tsv` | Multi-sheet tabs, merged cells, Excel-style formula/cell inspector bar, freeze row 1, column sorting, instant cell search & row filter, copy page to Excel, pagination, auto UTF-8 / GB18030 detection |
| **Word Documents** | `.docx` | Headings, paragraphs, tables, embedded images, clickable outline sidebar, font-size controls |
| **Presentations** | `.pptx` | Slide-by-slide canvas, slide outline sidebar, keyboard `←` / `→` navigation, tables, embedded images, speaker notes |
| **PDF Documents** | `.pdf` | Offline Canvas rendering via bundled in-thread PDF.js (strict CSP safe), zoom, single-page & continuous modes |
| **Markdown** | `.md`, `.markdown`, `.mdx` | GFM rendered preview & raw source toggle |
| **Structured Data** | `.json`, `.jsonl`, `.jsonc`, `.geojson` | Collapsible interactive JSON tree view + formatted source view |
| **Code & Text** | `.js`, `.ts`, `.py`, `.go`, `.rs`, `.java`, `.sql`, `.yaml`, `.xml`, `.log`, `.txt`, etc. | Line numbers, syntax highlighting, line search highlight, word-wrap toggle |
| **Images & Media** | `.png`, `.jpg`, `.webp`, `.svg`, `.gif`, `.mp3`, `.wav`, `.mp4`, `.webm`, etc. | Zoom, rotate 90°, transparency checkerboard, SVG source toggle, HTML5 audio/video playback |
| **Archives** | `.zip`, `.jar`, `.whl`, `.epub` | Searchable file listing + **click any supported file inside to preview it directly** |
| **Other Binary** | Any file | File header Hex/ASCII dump + one-click Open in Default App / Reveal in Explorer |

---

## How to Use

1. **Side Pane (`+` menu) or Left Sidebar**: Open **File Preview** to browse local folders, jump to drives / Desktop / Documents / Downloads, reopen recent files, or paste any path into the address bar.
2. **In Chat**: Ask Antigravity naturally — e.g. *"Preview `D:\reports\Q4_Metrics.xlsx`"* — and the side pane opens and renders it automatically.
3. **One-Click Actions**:
   - **Attach to AI**: Send a structured summary of the currently open spreadsheet/document straight into your conversation context.
   - **Open Externally / Reveal**: Launch the file in Excel/Word/default app or locate it in File Explorer / Finder.
   - **Theme & Language**: Automatically matches Antigravity's dark/light theme and system locale (**English / 中文**), with a quick `EN/中` toggle in the toolbar.
   - **Instant External Companion Handoff (v1.2.0)**: Local tools and desktop companions such as **[Orbi — Desktop AI Secretary & Companion](https://github.com/alwaysLHF/orbi-antigravity-plugin)** can push generated Markdown reports straight into File Preview (`pending_open.json`), auto-opening them inside Antigravity without leaving your workspace.

### Works Great Together

Pair **File Preview** with **[Orbi — Desktop AI Secretary & Companion](https://github.com/alwaysLHF/orbi-antigravity-plugin)** to run scheduled daily/weekly AI web audits & to-dos from a floating taskbar secretary board and open full Markdown reports directly inside File Preview in 1 click:

```bash
agy plugin install https://github.com/alwaysLHF/orbi-antigravity-plugin
```

---

## Privacy, Security & Architecture

- **100% Local & Offline**: All parsing happens locally via a `stdio` MCP server. Zero file data leaves your machine; zero telemetry.
- **Strict CSP Compliant (`default-src 'none'`)**: The UI (`dist/index.html`) is a single self-contained HTML bundle with zero external CDN scripts, styles, or fonts. PDF.js runs in-thread so it works without spawning blocked workers or nested iframes.
- **Trajectory-Safe Large File Handling**: `preview_file` returns lightweight metadata to the conversation while the UI fetches full parsed payloads via `app`-only MCP tools (`visibility: ["app"]`), avoiding the 1 MiB trajectory cap.

---

## Roadmap & Feedback

What power feature would save you the most time next? Open or upvote an issue in [GitHub Issues](https://github.com/alwaysLHF/file-preview/issues):
- [ ] In-place editing & saving for Excel / CSV cells
- [ ] Side-by-side Excel / CSV Diff comparison
- [ ] High-accuracy scanned PDF / image-to-Excel extraction
- [ ] Batch export & custom report templates

*Need a custom private Antigravity plugin or internal workflow for your team? Feel free to open a discussion or reach out via GitHub.*

---

## Build from Source

```bash
npm install
npm run build
```

---

<details>
<summary><strong>中文使用说明（点击展开）</strong></summary>

### 解决什么问题？
在 Antigravity 中直接打开 `.xlsx`、`.docx`、`.pptx`、`.zip` 等文件时，内置预览器会提示 `Preview is not available for this file type`。**File Preview（通用文件预览）** 通过原生 MCP App，在侧边栏或全屏界面直接离线渲染这些常见格式，无需来回切换 Excel/WPS/Word。

### 一键安装（无需 `npm install`）
```bash
agy plugin install https://github.com/alwaysLHF/file-preview
```
或在本地克隆到 `~/.gemini/config/plugins/file-preview` 即可自动加载。

### 核心特性
- **纯本地离线、零数据上传**：所有解析都在本机完成，遵循严格 CSP 安全策略。
- **自动跟随系统语言与主题**：支持中英文自适应（右上角提供 `中/EN` 快捷切换）及深色/浅色主题。
- **支持 10+ 常见大类格式**：Excel/CSV 多表切换与搜索排序、Word 目录大纲、PPT 幻灯片与备注、离线 PDF Canvas 渲染、Markdown/JSON 树/代码高亮、图片/音视频、以及 ZIP 压缩包内文件点击直览。
- **桌面联动与跨插件秒开（v1.2.0）**：支持一键「外部打开」「在资源管理器中定位」与「发给 AI」（将表格/文档摘要附加到当前对话），并支持外部桌面伴侣（如 **[Orbi 桌面 AI 秘书](https://github.com/alwaysLHF/orbi-antigravity-plugin)**）通过本地队列一键推送 Markdown 报告并自动打开预览。

</details>

## License

[MIT](./LICENSE) © 2026 [liuhongfei](https://github.com/alwaysLHF)
