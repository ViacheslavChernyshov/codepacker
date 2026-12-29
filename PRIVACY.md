# Privacy Policy — AI Project Packer

**Last updated:** December 29, 2026

AI Project Packer operates **100% locally** inside your Chrome browser. It has **no developer servers**, **no analytics**, **no telemetry**, **no advertisements**, and **does not sell, transfer, or collect user data**.

## Data Stored Locally

All state stays strictly on your device in Chrome's extension storage (`IndexedDB` and `localStorage`):

- Directory handles for folders you explicitly add (via the browser's File System Access picker).
- Project filter presets, exclusion rules, manual file selections, theme, and language preferences.
- Last packing metadata (`size` and `lastModified` timestamps) used to compute incremental delta packs (`Δ`).
- Multi-step undo snapshots created when you apply AI-generated edits.
- Optional diagnostic logs generated during extension use.

None of this data is sent to the developer or any third party.

## Permissions & Local Data Flow

- **File System Access API (`showDirectoryPicker`)**: Accesses only folders you explicitly choose. Secret files (`.env`, private keys, credentials, `.git`) and binary/archive files are automatically excluded from packing. Edits are only written inside your selected project folder after you review the diff and click **Apply**.
- **Secret Content Redaction**: Enabled by default. High-precision patterns (API keys, private key blocks, JWTs, and database URI passwords) are replaced with `[REDACTED]` before bundling.
- **Clipboard (`clipboardRead`)**: Read strictly when you click the **Paste** button in the **2. To project** tab so AI replies can be parsed without extra steps. The clipboard is never monitored in the background.
- **Downloads (`downloads`)**: Saves generated plain-text `.txt` bundle parts and optional `.log` files only when you explicitly click download, and lets you reveal them in your file manager.
- **Side Panel (`sidePanel`)**: Renders the extension UI alongside your browser tab.
- **Supported AI Chat Sites (`scripting` + host permissions)**: Limited strictly to `gemini.google.com`, `aistudio.google.com`, `chatgpt.com`, `chat.openai.com`, `claude.ai`, and `chat.deepseek.com`. The content script (`content-drop.js`) only attaches user-generated `.txt` parts into the chat composer when you click **Attach** or drag-and-drop a part from the side panel. The `scripting` permission injects `content-drop.js` on demand if a supported chat tab was already open before installing or reloading the extension. The extension never reads chat history, account credentials, or unrelated web pages.

## Data Deletion

You can clear all stored projects, rules, undo history, and logs at any time inside the extension under **Settings → Reset entire extension**. Uninstalling the extension also deletes all locally stored data from Chrome.

## Contact

For privacy questions or bug reports, open an issue in this GitHub repository or use the developer contact email shown on the AI Project Packer Chrome Web Store listing.
