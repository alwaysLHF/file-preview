# File Preview (通用文件预览)

An offline, zero-dependency **Antigravity MCP App plugin** for interactively previewing common local file formats directly in the Antigravity side pane or full-page sidebar — solving `"Preview is not available for this file type"` for Excel, Word, PowerPoint, ZIP archives, and more.

面向 **Antigravity** 的本地通用多格式文件交互式预览插件（基于 MCP App），100% 本地离线解析、开箱即用，解决内置预览器无法直接查看 Excel / Word / PPT / 压缩包等常见文件的问题。

## Supported Formats / 支持格式

| Category / 类别 | Extensions / 扩展名 | Highlights / 预览特性 |
| :--- | :--- | :--- |
| **Spreadsheets / 电子表格** | `.xlsx`, `.xls`, `.xlsm`, `.xlsb`, `.ods`, `.csv`, `.tsv` | Multi-sheet tabs, merged cells, formula bar, freeze first row, column sort, search & row filter, auto UTF-8 / GB18030 detection |
| **Word Documents / Word 文档** | `.docx` | Headings, paragraphs, tables, embedded images, clickable document outline, font-size controls |
| **Presentations / 演示文稿** | `.pptx` | Slide-by-slide navigation, slide sidebar, keyboard `←`/`→`, tables, embedded images, speaker notes |
| **PDF Documents / PDF 文档** | `.pdf` | Offline Canvas rendering (bundled PDF.js, strict CSP compliant), zoom, single-page / continuous scroll |
| **Markdown** | `.md`, `.markdown`, `.mdx` | GFM rendered view & raw source toggle |
| **Structured Data / 结构化数据** | `.json`, `.jsonl`, `.jsonc`, `.geojson` | Collapsible interactive JSON tree view + formatted source view |
| **Code & Text / 代码与文本** | `.js`, `.ts`, `.py`, `.java`, `.go`, `.rs`, `.sql`, `.yaml`, `.xml`, `.log`, `.txt`, etc. | Line numbers, syntax highlighting, search highlight, word-wrap toggle |
| **Images & Media / 图片与音视频** | `.png`, `.jpg`, `.webp`, `.svg`, `.gif`, `.mp3`, `.wav`, `.mp4`, `.webm`, etc. | Zoom, rotate, transparency checkerboard, SVG source toggle, HTML5 player |
| **Archives / 压缩包** | `.zip`, `.jar`, `.whl`, `.epub` | Searchable archive file list + click to preview supported files directly inside the archive |
| **Other Binary / 其他文件** | Any file | File header Hex/ASCII dump + one-click Open in Default App / Reveal in Explorer |

## Installation / 安装方式

> **Prerequisite / 前置要求**: Node.js 18+

### Option 1: Install via Antigravity CLI (Recommended / 推荐)

```bash
agy plugin install https://github.com/alwaysLHF/file-preview
```

### Option 2: Manual Local Install / 手动安装

Clone or download this repository into your Antigravity global plugins directory:

```bash
git clone https://github.com/alwaysLHF/file-preview.git ~/.gemini/config/plugins/file-preview
```

No `npm install` is required — both the MCP server (`dist/server.cjs`) and single-file UI (`dist/index.html`) are pre-bundled and ready to run immediately.

无需执行 `npm install`，仓库已内置零依赖单文件服务端（`dist/server.cjs`）和单文件界面（`dist/index.html`），安装后即插即用。

## Usage / 使用方法

1. **Side Pane (`+` menu)** / **Left Sidebar**: Open **File Preview (文件预览)** to browse local folders, jump to drives/Desktop/Documents/Downloads, reopen recent files, or paste any file path into the address bar.
2. **In Chat**: Ask Antigravity directly, e.g. *"Preview `D:\reports\Q4.xlsx`"* or *"预览 `D:\绩效文件\xxx.xlsx`"*.
3. **Quick Actions**: Use toolbar buttons to **Open Externally** (launch Excel/WPS/Word), **Reveal in Explorer/Finder**, or **Attach Summary to Chat** (`发给 AI`).

## Privacy & Security / 隐私与安全

- **100% Local & Offline**: All files are parsed locally on your machine. No file contents are uploaded to any external server.
- **Strict CSP Compliant**: The UI is a self-contained single HTML bundle requiring zero external CDN requests.
- **Bilingual UI (Auto System Language / 中英文自适应)**: Automatically follows your Antigravity / OS locale (Chinese & English), with a one-click `中/EN` toggle in the toolbar.

## Development / 本地开发与重新构建

```bash
npm install
npm run build
```

## License

[MIT](./LICENSE) © 2026 [liuhongfei](https://github.com/alwaysLHF)
