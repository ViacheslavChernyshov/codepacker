<p align="center">
  <img src="icons/icon128.png" width="96" height="96" alt="CodePacker icon">
</p>

<h1 align="center">CodePacker</h1>

<p align="center">
  Chrome Manifest V3 Side Panel extension that packs local project folders into clean plain-text parts (<code>500 KB</code> / <code>750 KB</code> / <code>1 MB</code>) for AI web chats and safely applies AI-returned code edits back to disk.
</p>

<p align="center">
  <img src="store-assets/screenshot-1-workflow-1280x800.png" width="760" alt="CodePacker workflow preview">
</p>

## Key Features

- **Plain-text packing only** — generates clean `.txt` parts with a full `PROJECT INDEX` (no ZIP archives). Strictly excludes secrets (`.env`, `*.key`, `.git`, credentials) and binary/archive files (`.zip`, images, videos, compiled artifacts).
- **Secret content redaction** — detects high-precision API keys, private key blocks, JWTs, and DB URI passwords, replacing them with `[REDACTED]` before bundling (toggleable in Settings).
- **Incremental delta packing (`Δ`)** — after the first full pack, rebuilds only files modified since the previous pack (`=== PROJECT DELTA ===`).
- **One-click attach & drag-and-drop** — attaches `.txt` parts directly into the composer on **Gemini**, **Google AI Studio**, **ChatGPT**, **Claude**, and **DeepSeek**.
- **Full-screen file configurator & Focus Sets** — toggle exclusion presets (build dirs, lockfiles, logs, tests, docs, `.gitignore`), add custom glob rules, save named **Focus Sets** per project (e.g. *Backend*, *UI*) for 1-click switching, inspect folder sizes, and sync instantly back to the Side Panel.
- **Structured prompt modes & built-in `?` Guide** — `Feature`, `Bug`, and `Review` modes with automatic `AGENTS.md` / `CLAUDE.md` / `.aipackprompt` inclusion, Markdown-safe fenced `SEARCH/REPLACE`, plus an in-app quick-start guide, use cases, and best practices.
- **3-language localization (`EN` / `UK` / `RU`)** — native Chrome `_locales` plus dynamic UI/prompt switching (English default; Ukrainian browsers default to `UK` and hide `RU`).
- **Safe apply back to disk** — supports `<<<FULL_FILE:>>>`, `SEARCH/REPLACE`, `DELETE`, `RENAME`, and safe Markdown fallback (unchecked by default).
- **Myers Diff & persistent Undo** — inline and full-screen diff viewer, conflict detection before overwriting, auto-generated fix prompts for failed hunks, and up to 5 persistent Undo snapshots stored in `IndexedDB`.
- **Themes & logs** — Auto / Light / Dark themes (Royal Indigo + Solar Amber brand palette) and built-in log viewer/exporter.

<p align="center">
  <img src="store-assets/screenshot-3-diff-1280x800.png" width="760" alt="Myers Diff and persistent Undo preview">
</p>

## Privacy & Security

CodePacker runs **100% locally** inside Chrome:
- Zero developer servers, zero analytics, zero telemetry, zero remote code.
- Only accesses folders you explicitly pick via the File System Access API.
- Never reads chat history, account credentials, or unrelated websites.
- See the full [Privacy Policy](PRIVACY.md) or [online version](https://viacheslavchernyshov.github.io/ai-project-packer/privacy.html).

## Install

### From Chrome Web Store
*(Add your published Chrome Web Store link here once live.)*

### Locally (Unpacked)
1. Clone or download this repository.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select this folder.
4. Click the **CodePacker** icon in Chrome's toolbar to open the Side Panel.

## Development & Release

Requires Node.js (zero npm dependencies).

- Unit tests: `node packer-core.test.js`
- Headless Chrome CDP E2E & multi-language layout tests: `node ui.e2e.test.js`
- Build clean release ZIP (16 runtime files including `_locales/`): `node build-release.js` → `dist/codepacker-v<version>.zip`

## Publishing Docs

- [Privacy Policy](PRIVACY.md) (`docs/privacy.html` for GitHub Pages)
- [Chrome Web Store Submission Guide](CHROME_WEB_STORE.md)
- [License (MIT)](LICENSE)
