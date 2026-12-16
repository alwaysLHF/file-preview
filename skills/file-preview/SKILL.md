---
name: file-preview
description: >-
  Preview common local file formats in an interactive Antigravity side pane or
  full-page view, including Excel (.xlsx/.xls/.ods/.csv/.tsv), Word (.docx),
  PowerPoint (.pptx), PDF (.pdf), Markdown, JSON/JSONL, source code/text,
  images/SVG, audio/video, and ZIP archives. Use when the user asks to preview
  or view a local file, or when the built-in viewer shows "Preview is not
  available for this file type". 在侧边栏或全屏交互面板中预览本地常见格式文件。
---

# File Preview (通用文件预览)

This plugin ships an interactive MCP App (`preview_file`) that opens in both the Antigravity side pane (`aux_pane`) and left sidebar (`global`).

## When to use

- The user asks to preview, view, or inspect a local `.xlsx`, `.xls`, `.csv`, `.docx`, `.pptx`, `.pdf`, `.zip`, image, audio/video, JSON, Markdown, or code file.
- The built-in file viewer reports `Preview is not available for this file type`.
- The user wants to browse local folders or reopen recent files.

## How to invoke

Call the `preview_file` tool from this plugin:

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
