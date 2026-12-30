# Chrome Web Store Submission Guide — CodePacker (`v2.6.0`)

Ready-to-paste copy and checklist for the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).

---

## 1. Store Listing

- **Title (Name):** `CodePacker — Pack Code for AI Chats`
- **Summary (124 / 132 chars — matches `manifest.json`):**
  ```
  Pack local projects into plain-text parts for AI web chats and safely apply returned code edits back to your project folder.
  ```
- **Category:** `Developer Tools`
- **Primary Language:** `English` *(optional localizations: `Ukrainian`, `Russian`)*

### Detailed Description (English)

```
CodePacker turns any local project folder into clean, AI-ready plain-text bundles right inside Chrome's Side Panel — and safely applies AI-returned code edits back to disk with full Myers diff preview and persistent multi-step Undo.

100% local. Zero backend servers. No tracking or telemetry.

KEY FEATURES
• Plain-text bundling (500 KB / 750 KB / 1 MB) — generates clean .txt parts with a PROJECT INDEX (no ZIP archives).
• Incremental Delta mode (Δ) — after the first full pack, rebuilds only files modified since the last run.
• Smart exclusion rules & Focus Sets — toggle presets for build directories, lockfiles, logs, tests, docs, and .gitignore, save named Focus Sets per project for 1-click switching, add custom glob patterns, and inspect folder sizes in full screen.
• Security & secret redaction — automatically excludes .env, private keys, credentials, .git, and binaries; scans source text and redacts detected API keys, JWTs, private key blocks, and DB URI passwords as [REDACTED] before bundling.
• One-click Attach & Drag-and-Drop — works on Gemini, Google AI Studio, ChatGPT, Claude, and DeepSeek.
• Structured prompt modes & built-in Guide (?) — Feature, Bug, and Review modes with automatic AGENTS.md / CLAUDE.md / .aipackprompt inclusion, plus in-app quick-start tips, use cases, and best practices.
• Safe apply back to disk — parses <<<FULL_FILE:>>>, fenced or plain SEARCH/REPLACE, DELETE, RENAME, and safe Markdown fallback (unchecked by default).
• Myers Line Diff & persistent Undo — inspect inline or full-screen diffs, catch on-disk conflicts before overwriting, auto-generate fix prompts for failed hunks, and undo up to 5 applied batches even after reloading the panel.
• Themes & Localization — Auto / Light / Dark themes, native Chrome _locales, and EN / UK / RU interface + prompts (auto-detected from browser locale).
• Built-in diagnostics — view, copy, download, or write logs to a chosen local folder.

PRIVACY
All processing happens locally in your browser using the File System Access API and IndexedDB. Your code is only sent to an AI chat when you explicitly click Attach, drag-and-drop a generated part, or paste a prompt yourself.
```

### Short Localized Store Descriptions (matches `_locales/*/messages.json`)
- **English (`en`):** `Pack local projects into plain-text parts for AI web chats and safely apply returned code edits back to your project folder.`
- **Ukrainian (`uk`):** `Пакуйте локальні проєкти в текстові частини для чатів ШІ та безпечно застосовуйте правки з Myers Diff і відкатом.`
- **Russian (`ru`):** `Упаковывайте локальные проекты в текстовые части для чатов ИИ и безопасно применяйте правки с Myers Diff и откатом.`

---

## 2. Graphic Assets (`store-assets/`)

All screenshots and promo tiles are 24-bit RGB PNG with **no alpha channel** (verified against CWS rules).

| Asset | File | Dimensions |
|---|---|---|
| Store Icon | `icons/icon128.png` | `128×128` PNG |
| Screenshot 1 | `store-assets/screenshot-1-workflow-1280x800.png` | `1280×800` PNG (24-bit, no alpha) |
| Screenshot 2 | `store-assets/screenshot-2-files-1280x800.png` | `1280×800` PNG (24-bit, no alpha) |
| Screenshot 3 | `store-assets/screenshot-3-diff-1280x800.png` | `1280×800` PNG (24-bit, no alpha) |
| Screenshot 4 | `store-assets/screenshot-4-themes-settings-1280x800.png` | `1280×800` PNG (24-bit, no alpha) |
| Small Promo Tile | `store-assets/promo-small-440x280.png` | `440×280` PNG (24-bit, no alpha) |
| Marquee Promo Tile | `store-assets/promo-marquee-1400x560.png` | `1400×560` PNG (24-bit, no alpha) |

---

## 3. Privacy Practices Tab

### Single Purpose
```
Pack local project folders into plain-text chunks for AI web chats and safely apply AI-returned code edits back to the user's selected project folder.
```

### Permission Justifications

| Permission | Copy-paste justification |
|---|---|
| `sidePanel` | Opens the extension's main workspace in Chrome's Side Panel right next to the user's active AI web chat tab. |
| `downloads` | Saves generated plain-text .txt project parts and optional .log diagnostic files only when the user clicks download, and reveals downloaded files in the OS file manager. |
| `scripting` | Injects content-drop.js on demand into an already-open supported AI chat tab when the user clicks Attach, in case the tab was open before the extension was installed or reloaded. |
| `clipboardRead` | Reads the AI reply from the clipboard strictly when the user clicks the Paste button inside the "2. To project" tab so code edits can be parsed and previewed. Never reads the clipboard in the background. |
| `host_permissions` (`gemini.google.com`, `aistudio.google.com`, `chatgpt.com`, `chat.openai.com`, `claude.ai`, `chat.deepseek.com`) | Allows attaching user-generated .txt bundle parts into the chat composer when the user clicks Attach or drags and drops a part from the side panel. Does not read chat history, credentials, or any other websites. |

### Remote Code
- Select: **No, I am not using remote code.** (100% of JS/CSS/HTML is bundled inside the ZIP.)

### Data Usage Disclosures
- Data collection/transmission to developer servers: **None** (100% local processing).
- Check all 3 certification checkboxes (data not sold, not used for unrelated purposes, not used for creditworthiness/lending).

### Privacy Policy URL
```
https://viacheslavchernyshov.github.io/ai-project-packer/privacy.html
```
*(Fallback raw GitHub URL: `https://github.com/ViacheslavChernyshov/ai-project-packer/blob/main/PRIVACY.md`)*

---

## 4. Reviewer Test Notes

```
CodePacker runs 100% locally with no login, backend, or paid tier required.

1. Click the toolbar icon to open the Side Panel (click "?" at any time for the built-in guide).
2. Click "+" to pick any small local folder containing text/source files (e.g. .js, .md, .json).
3. Click "Pack" to build plain-text .txt parts (secret files like .env and binaries are automatically skipped; inline tokens are redacted as [REDACTED]).
4. Open a supported AI chat tab (e.g. gemini.google.com) and click "All" (Attach) to inject the .txt part, or switch to the "2. To project" tab and click "Paste" / press Ctrl+V with a <<<FULL_FILE: path>>>...<<<END_FILE>>> block to preview Myers Diff and apply or undo changes.
```

### 30-Second Reviewer Screencast Script (if Google requests a video)
```
0:00–0:07  Open Chrome Side Panel on gemini.google.com, click "+" and pick a demo folder (shows local File System Access).
0:07–0:15  Click "Pack" → plain-text part created with [REDACTED] secret masking; click "All" (Attach) → demonstrates scripting + host_permissions.
0:15–0:24  Switch to "2. To project", copy a sample <<<FULL_FILE:>>> reply, click "Paste" → demonstrates clipboardRead strictly on user click.
0:24–0:30  Open Myers Diff modal, click "Apply", then "Undo" → demonstrates safe local editing and persistent rollback.
```

---

## 5. Launch Checklist

1. Public GitHub repository: `https://github.com/ViacheslavChernyshov/ai-project-packer`.
2. GitHub Pages enabled (**Settings → Pages → Branch: `main`, Folder: `/docs`**) → `https://viacheslavchernyshov.github.io/ai-project-packer/privacy.html`.
3. Create/sign in to the Chrome Web Store Developer account (requires Google 2FA and a one-time `$5` registration fee).
4. Upload `dist/codepacker-v2.6.0.zip` (exactly 16 runtime files, including `_locales/{en,uk,ru}/messages.json`, built by `node build-release.js`).
5. Fill in Store Listing, upload `store-assets/*.png`, complete Privacy Practices from Section 3, and click **Submit for Review**.
