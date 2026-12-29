# Chrome Web Store Submission Guide — AI Project Packer (`v2.4.4`)

Ready-to-paste copy and checklist for the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).

---

## 1. Store Listing

- **Title (Name):** `AI Project Packer`
- **Summary (124 / 132 chars — matches `manifest.json`):**
  ```
  Pack local projects into plain-text parts for AI web chats and safely apply returned code edits back to your project folder.
  ```
- **Category:** `Developer Tools`
- **Primary Language:** `English` *(optional localization: `Russian`)*

### Detailed Description (English)

```
AI Project Packer turns any local project folder into clean, AI-ready plain-text bundles right inside Chrome's Side Panel — and safely applies AI-returned code edits back to disk with full Myers diff preview and persistent multi-step Undo.

100% local. Zero backend servers. No tracking or telemetry.

KEY FEATURES
• Plain-text bundling (500 KB / 750 KB / 1 MB) — generates clean .txt parts with a PROJECT INDEX (no ZIP archives).
• Incremental Delta mode (Δ) — after the first full pack, rebuilds only files modified since the last run.
• Smart exclusion rules — toggle presets for build directories, lockfiles, logs, tests, docs, and .gitignore, plus custom glob patterns and a full-screen file configurator with folder sizes.
• Security & secret redaction — automatically excludes .env, private keys, credentials, .git, and binaries; scans source text and redacts detected API keys, JWTs, private key blocks, and DB URI passwords as [REDACTED] before bundling.
• One-click Attach & Drag-and-Drop — works on Gemini, Google AI Studio, ChatGPT, Claude, and DeepSeek.
• Structured prompt modes — Feature, Bugfix, and Review prompts with automatic AGENTS.md / CLAUDE.md / .aipackprompt inclusion (EN & RU).
• Safe apply back to disk — parses <<<FULL_FILE:>>>, SEARCH/REPLACE, DELETE, RENAME, and safe Markdown fallback (unchecked by default).
• Myers Line Diff & persistent Undo — inspect inline or full-screen diffs, catch on-disk conflicts before overwriting, auto-generate fix prompts for failed hunks, and undo up to 5 applied batches even after reloading the panel.
• Themes & Localization — Auto / Light / Dark themes and full English / Russian UI.
• Built-in diagnostics — view, copy, download, or write logs to a chosen local folder.

PRIVACY
All processing happens locally in your browser using the File System Access API and IndexedDB. Your code is only sent to an AI chat when you explicitly click Attach, drag-and-drop a generated part, or paste a prompt yourself.
```

### Detailed Description (Russian — optional)

```
AI Project Packer превращает любую локальную папку проекта в аккуратные текстовые части прямо в боковой панели Chrome — и безопасно применяет правки от ИИ обратно на диск с просмотром Myers diff и постоянным многошаговым откатом (Undo).

100% локально. Без серверов разработчика, аналитики и телеметрии.

ОСНОВНЫЕ ВОЗМОЖНОСТИ
• Строго текстовые части (500 КБ / 750 КБ / 1 МБ) — чистые .txt файлы с PROJECT INDEX (без ZIP).
• Дельта-сборка (Δ) — после первой сборки пересобирает только изменённые файлы.
• Гибкая фильтрация — пресеты (папки сборки, lock-файлы, логи, тесты, доки, .gitignore), свои правила и полноэкранный конфигуратор с весом папок.
• Защита секретов — автоматически исключает .env, приватные ключи, credentials, .git и бинарники; маскирует найденные ключи, токены, JWT и пароли в DB URI как [REDACTED].
• Прикрепление в 1 клик и Drag-and-Drop — работает в Gemini, Google AI Studio, ChatGPT, Claude и DeepSeek.
• Режимы промптов — Фича, Ошибка и Ревью с автоподхватом AGENTS.md / CLAUDE.md / .aipackprompt (RU / EN).
• Безопасное применение — поддержка <<<FULL_FILE:>>>, SEARCH/REPLACE, DELETE, RENAME и безопасный Markdown fallback (снят с галочки по умолчанию).
• Myers Diff и постоянный Undo — встроенный и модальный diff, защита от перезаписи конфликтующих файлов, автопромпт на исправление ошибок и до 5 шагов отката в IndexedDB.
• Темы и языки — Авто / Светлая / Тёмная темы, RU / EN интерфейс и промпты.
• Встроенные логи — просмотр, копирование, скачивание и запись в локальную папку.
```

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
After enabling GitHub Pages (`Settings → Pages → main /docs`), paste:
```
https://<YOUR_GITHUB_USERNAME>.github.io/<YOUR_REPO_NAME>/privacy.html
```
*(Fallback raw GitHub URL: `https://github.com/<YOUR_GITHUB_USERNAME>/<YOUR_REPO_NAME>/blob/main/PRIVACY.md`)*

---

## 4. Reviewer Test Notes

```
AI Project Packer runs 100% locally with no login, backend, or paid tier required.

1. Click the toolbar icon to open the Side Panel.
2. Click "+" to pick any small local folder containing text/source files (e.g. .js, .md, .json).
3. Click "Pack" to build plain-text .txt parts (secret files like .env and binaries are automatically skipped; inline tokens are redacted as [REDACTED]).
4. Open a supported AI chat tab (e.g. gemini.google.com) and click "All" (Attach) to inject the .txt part, or switch to the "2. To project" tab and click "Paste" / press Ctrl+V with a <<<FULL_FILE: path>>>...<<<END_FILE>>> block to preview Myers Diff and apply or undo changes.
```

---

## 5. Launch Checklist

1. Push this `extension/` folder as a public GitHub repository (e.g. `ai-project-packer`).
2. Update the placeholder `https://github.com/OWNER/REPO` link in `docs/index.html` to your real repo URL, then enable **Settings → Pages → Branch: `main`, Folder: `/docs`**.
3. Create/sign in to the Chrome Web Store Developer account (requires Google 2FA and a one-time `$5` registration fee).
4. Upload `dist/ai-project-packer-v2.4.4.zip` (exactly 13 runtime files, built by `node build-release.js`).
5. Fill in Store Listing, upload `store-assets/*.png`, complete Privacy Practices from Section 3, and click **Submit for Review**.
