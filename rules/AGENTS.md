---
description: Automatically use the File Preview MCP App (`preview_file`) when viewing or delivering local Excel, Word, PowerPoint, PDF, ZIP, media, or structured files.
---

# File Preview Auto-Trigger Rule

- When the user asks to **open, view, or preview** a local file (`.xlsx`, `.xls`, `.ods`, `.csv`, `.tsv`, `.docx`, `.pptx`, `.pdf`, `.zip`, image/SVG, audio/video, JSON, Markdown) or browse a local folder, proactively call `preview_file` (from `file-preview_file-preview`) instead of saying the format cannot be previewed.
- Right after generating or exporting a local **Excel (`.xlsx`), Word (`.docx`), PowerPoint (`.pptx`), or PDF (`.pdf`)** deliverable for the user, proactively open it with `preview_file` (or offer a 1-click preview) so the user can inspect the result interactively in Antigravity.
