---
name: file-preview
description: >-
  Preview, open, or view common local files in an interactive offline Antigravity
  side pane or full-page viewer, including Excel spreadsheets (.xlsx/.xls/.ods/.csv/.tsv),
  Word documents (.docx), PowerPoint decks (.pptx), PDF (.pdf), Markdown (.md),
  JSON/JSONL, source code/text, images/SVG, audio/video, and ZIP archives. Use
  whenever the user asks to preview, open, inspect, or browse a local file or
  folder, when the built-in viewer says "Preview is not available for this file
  type", or right after generating a visual report/document (.xlsx/.docx/.pptx/.pdf)
  so the user can inspect it interactively. 当用户要求打开、查看、预览本地 Excel/CSV
  表格、Word 文档、PPT 演示文稿、PDF、Markdown、JSON、代码、图片、音视频、ZIP
  压缩包或浏览本地文件夹，或刚生成报表/文档需要展示预览时自动使用。
---

# File Preview (通用文件预览)

This plugin ships an interactive MCP App (`preview_file`) that opens in both the Antigravity side pane (`aux_pane`) and left sidebar (`global`).

## When to use

- The user asks to preview, open, view, or inspect a local `.xlsx`, `.xls`, `.ods`, `.csv`, `.tsv`, `.docx`, `.pptx`, `.pdf`, `.zip`, image/SVG, audio/video, JSON/JSONL, Markdown, or code file.
- The built-in file viewer reports `Preview is not available for this file type`.
- You just generated or edited a visual document deliverable (`.xlsx`, `.docx`, `.pptx`, `.pdf`) and want to show it interactively to the user instead of only printing a file path.
- The user wants to browse local folders or reopen recent files.

## How to invoke

Call the `preview_file` tool from MCP server `file-preview_file-preview`:

- **Preview a file**: Pass the absolute local file path in `path` (supports `file://` URIs). For Excel workbooks, optionally pass `sheetName` to open a specific sheet.
- **Browse a directory or home**: Pass a folder path in `path`, or call `preview_file` with `{}` to open the home view (quick folders, drives, and recent files).

## Built-in capabilities

- **Spreadsheets**: Multi-sheet tabs, merged cells, Excel-style formula/cell inspector bar, freeze header row, column sorting, search & row filtering, copy to clipboard, pagination, automatic UTF-8 / GB18030 detection for CSV/TSV.
- **Word (`.docx`)**: Rich HTML rendering with headings, tables, embedded images, clickable outline sidebar, and font-size controls.
- **PowerPoint (`.pptx`)**: Slide-by-slide viewer with sidebar outline, keyboard navigation, tables, embedded images, and speaker notes.
- **PDF (`.pdf`)**: Offline Canvas rendering via bundled PDF.js (zero external requests), zoom, single-page and continuous modes.
- **Markdown / JSON / Code**: Rendered & raw Markdown toggle, collapsible JSON tree viewer, syntax-highlighted code with line numbers and search.
- **Images / Media / ZIP**: Zoom, rotate, transparency checkerboard, SVG source toggle, HTML5 audio/video playback, and direct preview of files inside `.zip` archives.
- **Desktop integration**: One-click Open in Default App, Reveal in File Explorer / Finder, and Attach Summary to Chat.
