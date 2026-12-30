'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const EXT_DIR = __dirname;
const MANIFEST = JSON.parse(fs.readFileSync(path.join(EXT_DIR, 'manifest.json'), 'utf8'));
const EXPECTED_VERSION = MANIFEST.version;
const LOGS_DIR = path.join(EXT_DIR, 'logs');
const LOG_FILE = path.join(LOGS_DIR, 'e2e-last-run.log');
const SCREENSHOT_DIR = process.env.E2E_SCREENSHOT_DIR || path.join(LOGS_DIR, 'screenshots');

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png'
};

fs.mkdirSync(LOGS_DIR, { recursive: true });
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const logLines = [];
function log(msg) {
  logLines.push(`${new Date().toISOString()} ${msg}`);
  console.log(msg);
}
function flushLog() {
  fs.writeFileSync(LOG_FILE, logLines.join('\n') + '\n', 'utf8');
}

function buildHarnessScript() {
  const verJson = JSON.stringify(EXPECTED_VERSION);
  return `<script>
(function () {
  'use strict';

  const VFS_KEY = '__e2e_vfs_v1';
  const VFS_META_KEY = '__e2e_vfs_meta_v1';
  const PERM_KEY = '__e2e_perm_v1';

  const e2eNavLang = new URLSearchParams(location.search).get('e2eNavLang');
  if (e2eNavLang) {
    Object.defineProperty(navigator, 'language', { configurable: true, get: () => e2eNavLang });
    Object.defineProperty(navigator, 'languages', { configurable: true, get: () => [e2eNavLang] });
  }

  const DEFAULT_VFS = {
    'IDE': {
      'AGENTS.md': 'Use strict mode and zero dependencies.\\n',
      'app.js': Array.from({ length: 30 }, (_, i) => 'const line' + i + ' = ' + i + ';').join('\\n') + '\\n',
      'config.js': 'export const apiKey = "AIzaSyA12345678901234567890123456789012";\\n',
      'README.md': '# IDE Project\\nDemo readme.\\n',
      '.aipackignore': '# ignore\\n',
      'extension/background.js': 'chrome.sidePanel.setPanelBehavior({});\\n',
      'extension/sidepanel.js': 'console.log("panel");\\n',
      'src/nested/util.js': 'export const add = (a, b) => a + b;\\n',
      'src/big.txt': 'X'.repeat(120 * 1024) + '\\n',
      'notes.log': 'debug line\\n'
    },
    'SecondApp': {
      'index.py': 'print("hello")\\n'
    },
    'PackLogs': {}
  };

  function readVfs() {
    try {
      const raw = localStorage.getItem(VFS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    localStorage.setItem(VFS_KEY, JSON.stringify(DEFAULT_VFS));
    return JSON.parse(JSON.stringify(DEFAULT_VFS));
  }
  function writeVfs(vfs) { localStorage.setItem(VFS_KEY, JSON.stringify(vfs)); }
  function readMeta() {
    try { const raw = localStorage.getItem(VFS_META_KEY); if (raw) return JSON.parse(raw); } catch (_) {}
    return {};
  }
  function bumpMeta(rootName, relPath) {
    const m = readMeta();
    const k = rootName + ':' + relPath;
    m[k] = (m[k] || 1000) + 1000;
    localStorage.setItem(VFS_META_KEY, JSON.stringify(m));
  }
  function readPermState() {
    try { const raw = localStorage.getItem(PERM_KEY); if (raw) return JSON.parse(raw); } catch (_) {}
    return { mode: 'granted', requestResult: 'granted', failGetFileOnce: false, requestCalls: 0 };
  }
  function writePermState(st) { localStorage.setItem(PERM_KEY, JSON.stringify(st)); }
  function makeNotAllowed(msg) { return new DOMException(msg || 'The request is not allowed', 'NotAllowedError'); }
  function makeNotFound(msg) { return new DOMException(msg || 'File not found', 'NotFoundError'); }

  function makeFileHandle(rootName, relPath) {
    return {
      __e2eHandle: true,
      kind: 'file',
      name: relPath.split('/').pop(),
      __root: rootName,
      __path: relPath,
      async isSameEntry(other) {
        return Boolean(other && other.kind === 'file' && other.__root === rootName && other.__path === relPath);
      },
      async getFile() {
        const perm = readPermState();
        if (perm.mode !== 'granted') throw makeNotAllowed("Failed to execute 'getFile' on 'FileSystemFileHandle'");
        if (perm.failGetFileOnce && !window.__e2eGetFileFailed) {
          window.__e2eGetFileFailed = true;
          throw makeNotAllowed("Failed to execute 'getFile' on 'FileSystemFileHandle'");
        }
        const vfs = readVfs();
        const root = vfs[rootName] || {};
        if (!Object.prototype.hasOwnProperty.call(root, relPath)) throw makeNotFound(relPath);
        const m = readMeta();
        return new File([root[relPath]], relPath.split('/').pop(), {
          type: 'text/plain',
          lastModified: m[rootName + ':' + relPath] || 1000
        });
      },
      async createWritable(opts) {
        if (readPermState().mode !== 'granted') throw makeNotAllowed('Writable denied');
        let buf = '';
        let pos = 0;
        if (opts && opts.keepExistingData) {
          const vfs = readVfs();
          buf = (vfs[rootName] && vfs[rootName][relPath]) || '';
        }
        return {
          async seek(n) { pos = n; },
          async write(data) {
            const str = String(data || '');
            buf = buf.slice(0, pos) + str + buf.slice(pos + str.length);
            pos += str.length;
          },
          async close() {
            const vfs = readVfs();
            if (!vfs[rootName]) vfs[rootName] = {};
            vfs[rootName][relPath] = buf;
            writeVfs(vfs);
            bumpMeta(rootName, relPath);
          }
        };
      }
    };
  }

  function makeDirHandle(rootName, relDir = '') {
    return {
      __e2eHandle: true,
      kind: 'directory',
      name: relDir ? relDir.split('/').pop() : rootName,
      __root: rootName,
      __dir: relDir,
      async isSameEntry(other) {
        return Boolean(other && other.kind === 'directory' && other.__root === rootName && (other.__dir || '') === relDir);
      },
      async queryPermission() { return readPermState().mode; },
      async requestPermission() {
        const st = readPermState();
        st.requestCalls = (st.requestCalls || 0) + 1;
        st.mode = st.requestResult || 'granted';
        st.failGetFileOnce = false;
        writePermState(st);
        return st.mode;
      },
      async *entries() {
        if (readPermState().mode !== 'granted') throw makeNotAllowed('Directory entries denied');
        const vfs = readVfs();
        const root = vfs[rootName] || {};
        const prefix = relDir ? relDir + '/' : '';
        const seenDirs = new Set();
        for (const fullPath of Object.keys(root).sort()) {
          if (!fullPath.startsWith(prefix)) continue;
          const rest = fullPath.slice(prefix.length);
          const slash = rest.indexOf('/');
          if (slash === -1) yield [rest, makeFileHandle(rootName, fullPath)];
          else {
            const dirName = rest.slice(0, slash);
            if (!seenDirs.has(dirName)) {
              seenDirs.add(dirName);
              yield [dirName, makeDirHandle(rootName, prefix + dirName)];
            }
          }
        }
      },
      async getDirectoryHandle(name, opts) {
        const subDir = relDir ? relDir + '/' + name : name;
        const vfs = readVfs();
        const root = vfs[rootName] || {};
        const exists = Object.keys(root).some((k) => k.startsWith(subDir + '/'));
        if (!exists && !(opts && opts.create)) throw makeNotFound(subDir);
        return makeDirHandle(rootName, subDir);
      },
      async getFileHandle(name, opts) {
        const fullPath = relDir ? relDir + '/' + name : name;
        const vfs = readVfs();
        if (!vfs[rootName]) vfs[rootName] = {};
        if (!Object.prototype.hasOwnProperty.call(vfs[rootName], fullPath)) {
          if (opts && opts.create) {
            vfs[rootName][fullPath] = '';
            writeVfs(vfs);
            bumpMeta(rootName, fullPath);
          } else throw makeNotFound(fullPath);
        }
        return makeFileHandle(rootName, fullPath);
      },
      async removeEntry(name) {
        const fullPath = relDir ? relDir + '/' + name : name;
        const vfs = readVfs();
        if (vfs[rootName]) {
          delete vfs[rootName][fullPath];
          writeVfs(vfs);
        }
      }
    };
  }

  const origPut = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (val, key) {
    if (val && typeof val === 'object') {
      const copy = Object.assign({}, val);
      if (copy.handle && copy.handle.__e2eHandle) {
        copy.handle = { __e2eSerializedDir: true, root: copy.handle.__root, dir: copy.handle.__dir || '' };
      }
      if (copy.value && copy.value.__e2eHandle) {
        copy.value = { __e2eSerializedDir: true, root: copy.value.__root, dir: copy.value.__dir || '' };
      }
      return key !== undefined ? origPut.call(this, copy, key) : origPut.call(this, copy);
    }
    return key !== undefined ? origPut.call(this, val, key) : origPut.call(this, val);
  };

  function hydrate(val) {
    if (!val || typeof val !== 'object') return val;
    if (val.handle && val.handle.__e2eSerializedDir) val.handle = makeDirHandle(val.handle.root, val.handle.dir);
    if (val.value && val.value.__e2eSerializedDir) val.value = makeDirHandle(val.value.root, val.value.dir);
    return val;
  }

  const origGetAll = IDBObjectStore.prototype.getAll;
  IDBObjectStore.prototype.getAll = function (...args) {
    const req = origGetAll.apply(this, args);
    const origGetter = Object.getOwnPropertyDescriptor(IDBRequest.prototype, 'result').get;
    Object.defineProperty(req, 'result', {
      configurable: true,
      get() {
        const res = origGetter.call(this);
        return Array.isArray(res) ? res.map(hydrate) : res;
      }
    });
    return req;
  };

  const origGet = IDBObjectStore.prototype.get;
  IDBObjectStore.prototype.get = function (...args) {
    const req = origGet.apply(this, args);
    const origGetter = Object.getOwnPropertyDescriptor(IDBRequest.prototype, 'result').get;
    Object.defineProperty(req, 'result', {
      configurable: true,
      get() { return hydrate(origGetter.call(this)); }
    });
    return req;
  };

  window.__E2E__ = {
    nextPickerRoot: 'IDE',
    confirmQueue: [],
    downloads: [],
    shownDownloads: [],
    copied: [],
    closed: false,
    createdTabs: [],
    attachedCalls: 0,
    addDiskFile(rootName, relPath, content) {
      const vfs = readVfs();
      if (!vfs[rootName]) vfs[rootName] = {};
      vfs[rootName][relPath] = content;
      writeVfs(vfs);
      bumpMeta(rootName, relPath);
    },
    readDiskFile(rootName, relPath) {
      const vfs = readVfs();
      return vfs[rootName] ? vfs[rootName][relPath] : undefined;
    },
    setPerm(partial) {
      const st = Object.assign(readPermState(), partial);
      window.__e2eGetFileFailed = false;
      writePermState(st);
    }
  };

  window.showDirectoryPicker = async () => makeDirHandle(window.__E2E__.nextPickerRoot, '');
  window.confirm = (msg) => {
    window.__E2E__.lastConfirm = msg;
    if (window.__E2E__.confirmQueue.length > 0) return window.__E2E__.confirmQueue.shift();
    return true;
  };
  window.close = () => { window.__E2E__.closed = true; };

  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      async writeText(text) { window.__E2E__.copied.push(text); },
      async readText() { return window.__E2E__.copied[window.__E2E__.copied.length - 1] || ''; }
    }
  });

  window.chrome = {
    runtime: {
      lastError: null,
      getManifest: () => ({ version: ${verJson} }),
      getURL: (p) => location.origin + '/' + p,
      sendMessage: (_msg, cb) => { if (cb) cb(); },
      onMessage: { addListener() {} }
    },
    tabs: {
      query: async (q) => (q && q.active ? [{ id: 1, url: 'https://gemini.google.com/app' }] : []),
      update: async () => {},
      create: (opts) => { window.__E2E__.createdTabs.push(opts.url); },
      sendMessage: (_tabId, msg, cb) => {
        window.__E2E__.attachedCalls++;
        cb({ ok: true, count: (msg.files || []).length, method: 'input' });
      }
    },
    windows: { update: async () => {} },
    scripting: { executeScript: async () => {} },
    downloads: {
      download: (opts, cb) => {
        const id = window.__E2E__.downloads.length + 1;
        window.__E2E__.downloads.push({ id, filename: opts.filename });
        cb(id);
      },
      show: (id) => { window.__E2E__.shownDownloads.push(id); }
    }
  };
})();
</script>`;
}

function startServer() {
  const harness = buildHarnessScript();
  const server = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    const rel = urlPath === '/' ? 'sidepanel.html' : urlPath.replace(/^\/+/, '');
    const filePath = path.join(EXT_DIR, rel);
    if (!filePath.startsWith(EXT_DIR) || !fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    if (rel === 'sidepanel.html') {
      const html = fs.readFileSync(filePath, 'utf8');
      res.end(html.replace('<script src="packer-core.js"></script>', harness + '\n  <script src="packer-core.js"></script>'));
    } else {
      res.end(fs.readFileSync(filePath));
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

function findChrome() {
  for (const p of CHROME_CANDIDATES) if (fs.existsSync(p)) return p;
  throw new Error('Chrome/Edge executable not found');
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        for (const fn of (this.listeners.get(msg.method) || [])) fn(msg.params, msg.sessionId);
      }
    });
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }
  send(method, params = {}, sessionId = undefined) {
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }
  close() { try { this.ws.close(); } catch (_) {} }
}

async function waitForPort(proc) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Chrome DevTools port timeout')), 15000);
    let buf = '';
    const onData = (chunk) => {
      buf += chunk.toString();
      const m = buf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (m) { clearTimeout(timer); resolve(Number(m[1])); }
    };
    proc.stderr.on('data', onData);
    proc.stdout.on('data', onData);
    proc.once('exit', (code) => { clearTimeout(timer); reject(new Error(`Chrome exited ${code}: ${buf}`)); });
  });
}

async function evalJs(cdp, sessionId, expr) {
  const res = await cdp.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, sessionId);
  if (res.exceptionDetails) {
    throw new Error(`Eval error: ${res.exceptionDetails.text} ${JSON.stringify(res.exceptionDetails.exception || {})}`);
  }
  return res.result ? res.result.value : undefined;
}

async function waitFor(cdp, sessionId, expr, timeoutMs = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await evalJs(cdp, sessionId, expr)) return true;
    await new Promise((r) => setTimeout(r, 60));
  }
  throw new Error(`Timed out waiting for: ${expr}`);
}

async function screenshot(cdp, sessionId, name) {
  const res = await cdp.send('Page.captureScreenshot', { format: 'png' }, sessionId);
  const out = path.join(SCREENSHOT_DIR, name);
  fs.writeFileSync(out, Buffer.from(res.data, 'base64'));
  log(`SCREENSHOT: ${out}`);
}

async function runAudit(cdp, sessionId, label) {
  const audit = await evalJs(cdp, sessionId, `(() => {
    const iw = window.innerWidth;
    const sw = document.documentElement.scrollWidth;
    const overflow = sw > iw + 1;
    const missingTitles = [];
    const clipped = [];
    const overlaps = [];

    const isVis = (el) => {
      if (!el) return false;
      const st = getComputedStyle(el);
      if (el.classList.contains('hidden') || st.display === 'none' || st.visibility === 'hidden') return false;
      if (el.offsetParent === null) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };

    const rectsOverlap = (a, b) => (
      a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1
    );

    for (const btn of document.querySelectorAll('button')) {
      if (!isVis(btn)) continue;
      if (!(btn.getAttribute('title') || '').trim()) {
        missingTitles.push(btn.id || btn.textContent.trim().slice(0, 24));
      }
      const r = btn.getBoundingClientRect();
      if (r.left < -1 || r.right > iw + 1) {
        clipped.push((btn.id || btn.textContent.trim().slice(0, 20)) + '@' + Math.round(r.left) + '..' + Math.round(r.right));
      }
    }

    for (const sel of document.querySelectorAll('select')) {
      if (!isVis(sel)) continue;
      const r = sel.getBoundingClientRect();
      if (r.left < -1 || r.right > iw + 1) clipped.push((sel.id || 'select') + '@' + Math.round(r.left) + '..' + Math.round(r.right));
    }

    const brandBtns = [...document.querySelectorAll('.brand-row button')].filter(isVis);
    for (let i = 0; i < brandBtns.length; i++) {
      for (let j = i + 1; j < brandBtns.length; j++) {
        if (rectsOverlap(brandBtns[i].getBoundingClientRect(), brandBtns[j].getBoundingClientRect())) {
          overlaps.push('brand:' + (brandBtns[i].id || i) + '<>' + (brandBtns[j].id || j));
        }
      }
    }

    for (const row of document.querySelectorAll('.row-nowrap')) {
      if (!isVis(row)) continue;
      const kids = [...row.children].filter(isVis);
      for (let i = 0; i < kids.length; i++) {
        const ra = kids[i].getBoundingClientRect();
        if (ra.right > iw + 1) clipped.push('row:' + (kids[i].id || kids[i].tagName) + '@' + Math.round(ra.right));
        for (let j = i + 1; j < kids.length; j++) {
          if (rectsOverlap(ra, kids[j].getBoundingClientRect())) {
            overlaps.push('row:' + (kids[i].id || i) + '<>' + (kids[j].id || j));
          }
        }
      }
    }

    return { innerWidth: iw, scrollWidth: sw, overflow, missingTitles, clipped, overlaps };
  })()`);
  log(`AUDIT [${label}]: w=${audit.innerWidth} sw=${audit.scrollWidth} overflow=${audit.overflow} missingTitles=[${audit.missingTitles.join(', ')}] clipped=[${audit.clipped.join(', ')}] overlaps=[${audit.overlaps.join(', ')}]`);
  assert.strictEqual(audit.overflow, false, `Horizontal overflow on ${label}`);
  assert.deepStrictEqual(audit.missingTitles, [], `Buttons missing title on ${label}: ${audit.missingTitles.join(', ')}`);
  assert.deepStrictEqual(audit.clipped, [], `Clipped controls on ${label}: ${audit.clipped.join(', ')}`);
  assert.deepStrictEqual(audit.overlaps, [], `Overlapping controls on ${label}: ${audit.overlaps.join(', ')}`);
}

async function main() {
  const { server, baseUrl } = await startServer();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aipack-e2e-'));
  const proc = spawn(findChrome(), [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=0', `--user-data-dir=${userDataDir}`, 'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  let cdp;
  const pageErrors = [];
  const consoleErrors = [];

  try {
    const port = await waitForPort(proc);
    const versionInfo = await fetchJson(`http://127.0.0.1:${port}/json/version`);
    cdp = new CdpClient(versionInfo.webSocketDebuggerUrl);
    await cdp.ready;

    cdp.on('Runtime.exceptionThrown', (params) => {
      const desc = params.exceptionDetails && (params.exceptionDetails.exception?.description || params.exceptionDetails.text);
      pageErrors.push(String(desc));
      log(`PAGE_EXCEPTION: ${desc}`);
    });
    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const text = (params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        consoleErrors.push(text);
        log(`CONSOLE_ERROR: ${text}`);
      }
    });

    async function openPage(url, width, height) {
      const { targetId } = await cdp.send('Target.createTarget', { url });
      const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
      await cdp.send('Page.enable', {}, sessionId);
      await cdp.send('Runtime.enable', {}, sessionId);
      await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
      await waitFor(cdp, sessionId, `document.readyState === 'complete' && Boolean(document.getElementById('versionBadge'))`, 10000);
      return { targetId, sessionId };
    }

    // 1. Empty state + dynamic version check (pin en-US browser locale so RU switcher tests run deterministically even on uk-UA hosts)
    const panel = await openPage(`${baseUrl}/sidepanel.html?e2eNavLang=en-US`, 380, 850);
    await waitFor(cdp, panel.sessionId, `document.getElementById('versionBadge').textContent === 'v${EXPECTED_VERSION}' && !document.getElementById('emptyView').classList.contains('hidden')`);
    // Force RU via real settings UI so RU assertions are deterministic regardless of OS locale
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnOpenSettings').click(); document.getElementById('langRu').click(); document.getElementById('themeDark').click(); document.getElementById('btnCloseSettings').click(); true`);
    await new Promise((r) => setTimeout(r, 100));
    await runAudit(cdp, panel.sessionId, 'panel-empty');
    await screenshot(cdp, panel.sessionId, 'e2e-empty.png');
    log(`PASS 1: Empty state & dynamic version v${EXPECTED_VERSION}`);

    // 2. Add IDE, duplicate check, add SecondApp, switch back, test remove cancel/ok
    await evalJs(cdp, panel.sessionId, `window.__E2E__.nextPickerRoot = 'IDE'; document.getElementById('btnEmptyAddProject').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('projectSelect').options.length === 1 && !document.getElementById('packStats').textContent.startsWith('0/0')`);
    assert(await evalJs(cdp, panel.sessionId, `document.getElementById('rulesFileBadge').textContent === 'AGENTS.md'`), 'AGENTS.md badge should appear');

    await evalJs(cdp, panel.sessionId, `window.__E2E__.nextPickerRoot = 'IDE'; document.getElementById('btnAddProject').click(); true`);
    await new Promise((r) => setTimeout(r, 150));
    assert.strictEqual(await evalJs(cdp, panel.sessionId, `document.getElementById('projectSelect').options.length`), 1);

    await evalJs(cdp, panel.sessionId, `window.__E2E__.nextPickerRoot = 'SecondApp'; document.getElementById('btnAddProject').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('projectSelect').options.length === 2`);
    // Cancel remove keeps SecondApp
    await evalJs(cdp, panel.sessionId, `window.__E2E__.confirmQueue = [false]; document.getElementById('btnRemoveProject').click(); true`);
    await new Promise((r) => setTimeout(r, 100));
    assert.strictEqual(await evalJs(cdp, panel.sessionId, `document.getElementById('projectSelect').options.length`), 2);
    // Switch back to IDE
    await evalJs(cdp, panel.sessionId, `{ const sel = document.getElementById('projectSelect'); sel.value = sel.options[0].value; sel.dispatchEvent(new Event('change')); } true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('packStats').textContent.includes('9/10')`);
    log('PASS 2: Add/duplicate/switch/cancel-remove + AGENTS.md detected');

    // 3. Tree controls: toggle, filters, search, select/clear visible, collapse/expand, preview + Esc
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnToggleSideTree').click(); true`);
    await waitFor(cdp, panel.sessionId, `!document.getElementById('treePanel').classList.contains('hidden')`);
    await evalJs(cdp, panel.sessionId, `document.getElementById('filterHeavy').click(); document.getElementById('filterExcluded').click(); document.getElementById('filterIncluded').click(); document.getElementById('filterAll').click(); true`);
    const beforeRows = await evalJs(cdp, panel.sessionId, `document.querySelectorAll('#fileTree .tree-row').length`);
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnToggleExpand').click(); true`);
    assert(await evalJs(cdp, panel.sessionId, `document.querySelectorAll('#fileTree .tree-row').length`) < beforeRows);
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnToggleExpand').click(); true`);
    assert(await evalJs(cdp, panel.sessionId, `document.querySelectorAll('#fileTree .tree-row').length`) > beforeRows);
    // Preview modal
    await evalJs(cdp, panel.sessionId, `[...document.querySelectorAll('#fileTree .tree-row')].find(r => r.textContent.includes('config.js')).querySelector('button').click(); true`);
    await waitFor(cdp, panel.sessionId, `!document.getElementById('previewModal').classList.contains('hidden')`);
    await evalJs(cdp, panel.sessionId, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('previewModal').classList.contains('hidden')`);
    await runAudit(cdp, panel.sessionId, 'panel-tree');
    log('PASS 3: Tree filters, collapse/expand, preview modal + Esc');

    // 4. Refresh, sizes, compress, pack with SECRET REDACTION, attach/copy/download/showFolder
    await evalJs(cdp, panel.sessionId, `window.__E2E__.addDiskFile('IDE', 'fresh.js', 'const fresh = 1;\\n'); document.getElementById('btnRescan').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('packStats').textContent.includes('10/11')`);
    await evalJs(cdp, panel.sessionId, `document.getElementById('size750').click(); document.getElementById('size1024').click(); document.getElementById('size500').click(); document.getElementById('chkCompress').click(); document.getElementById('btnGenerateParts').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('partsList').children.length === 1 && document.getElementById('statusText').textContent.includes('секрет')`);
    // Verify unsupported tab shows friendly warning without incrementing attachedCalls
    await evalJs(cdp, panel.sessionId, `{
      window.__origQuery = chrome.tabs.query;
      chrome.tabs.query = async () => [{ id: 9, url: 'https://example.com/' }];
      window.__preAttach = window.__E2E__.attachedCalls;
      document.getElementById('btnAttachAll').click();
    } true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('statusBar').classList.contains('warn') && document.getElementById('statusText').textContent.includes('Gemini')`);
    assert.strictEqual(await evalJs(cdp, panel.sessionId, `window.__E2E__.attachedCalls === window.__preAttach`), true, 'Attach must not call sendMessage on unsupported host');
    await evalJs(cdp, panel.sessionId, `chrome.tabs.query = window.__origQuery; delete window.__origQuery; delete window.__preAttach; true`);

    await evalJs(cdp, panel.sessionId, `document.getElementById('btnAttachAll').click(); document.getElementById('btnDownloadAll').click(); true`);
    await waitFor(cdp, panel.sessionId, `window.__E2E__.attachedCalls >= 1 && window.__E2E__.downloads.length >= 1 && !document.getElementById('btnShowFolder').disabled`);
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnShowFolder').click(); true`);
    await evalJs(cdp, panel.sessionId, `document.querySelector('#partsList button[title*="Скопировать"]').click(); true`);
    await new Promise((r) => setTimeout(r, 100));
    const copiedPack = await evalJs(cdp, panel.sessionId, `window.__E2E__.copied[window.__E2E__.copied.length - 1]`);
    assert(copiedPack.includes('[REDACTED]') && !copiedPack.includes('AIzaSyA12345678901234567890123456789012'), 'Secret must be redacted in packed output');
    await screenshot(cdp, panel.sessionId, 'e2e-sidepanel.png');
    log('PASS 4: Refresh, pack, secret redaction, attach/download/copy/showFolder');

    // 5. Delta packing button appears ONLY after modifying 1 file
    assert.strictEqual(await evalJs(cdp, panel.sessionId, `document.getElementById('btnGenerateDelta').classList.contains('hidden')`), true);
    await evalJs(cdp, panel.sessionId, `window.__E2E__.addDiskFile('IDE', 'fresh.js', 'const fresh = 2;\\n'); document.getElementById('btnRescan').click(); true`);
    await waitFor(cdp, panel.sessionId, `!document.getElementById('btnGenerateDelta').classList.contains('hidden') && document.getElementById('btnGenerateDelta').textContent.includes('1')`);
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnGenerateDelta').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.querySelector('#partsList .part-name').textContent.includes('_delta.txt')`);
    log('PASS 5: Delta packing (Δ Изм. (1))');

    // 6. NotAllowedError retry & denied banner
    await evalJs(cdp, panel.sessionId, `window.__E2E__.setPerm({ mode: 'granted', requestResult: 'granted', failGetFileOnce: true }); document.getElementById('btnGenerateParts').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.querySelector('#partsList .part-name').textContent.includes('_part1.txt')`);
    await evalJs(cdp, panel.sessionId, `window.__E2E__.setPerm({ mode: 'prompt', requestResult: 'denied' }); document.getElementById('btnGenerateParts').click(); true`);
    await waitFor(cdp, panel.sessionId, `!document.getElementById('permBanner').classList.contains('hidden')`);
    await evalJs(cdp, panel.sessionId, `window.__E2E__.setPerm({ mode: 'granted', requestResult: 'granted' }); document.getElementById('btnGrantPerm').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('permBanner').classList.contains('hidden')`);
    log('PASS 6: NotAllowedError auto-retry & denied banner');

    // 7. Full-Screen: folder size display, draft/discard, Save instant sync, Save & Close
    const activeId = await evalJs(cdp, panel.sessionId, `document.getElementById('projectSelect').value`);
    const full = await openPage(`${baseUrl}/sidepanel.html?full=1&project=${encodeURIComponent(activeId)}`, 1280, 800);
    await waitFor(cdp, full.sessionId, `document.querySelectorAll('#fileTree .tree-row').length > 0`);
    const hasFolderSize = await evalJs(cdp, full.sessionId, `[...document.querySelectorAll('#fileTree .tree-size')].some(s => s.textContent.includes('·'))`);
    assert.strictEqual(hasFolderSize, true, 'Full-screen should display total folder sizes');
    await runAudit(cdp, full.sessionId, 'fullscreen');
    await screenshot(cdp, full.sessionId, 'e2e-fullscreen.png');

    await evalJs(cdp, full.sessionId, `{ const inp = document.getElementById('customRuleInput'); inp.value = '*.md'; document.getElementById('btnAddCustomRule').click(); } true`);
    await waitFor(cdp, full.sessionId, `!document.getElementById('btnDiscardChanges').classList.contains('hidden')`);
    await evalJs(cdp, full.sessionId, `document.getElementById('btnDiscardChanges').click(); true`);
    await waitFor(cdp, full.sessionId, `document.getElementById('customRulesList').children.length === 0`);
    await evalJs(cdp, full.sessionId, `{ const inp = document.getElementById('customRuleInput'); inp.value = '*.md'; document.getElementById('btnAddCustomRule').click(); } true`);
    await waitFor(cdp, full.sessionId, `document.getElementById('btnSaveFull').textContent.includes('*')`);
    await evalJs(cdp, full.sessionId, `document.getElementById('btnSaveFull').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('packStats').textContent.includes('8/11')`);
    await evalJs(cdp, full.sessionId, `document.getElementById('btnCloseFull').click(); true`);
    await cdp.send('Target.closeTarget', { targetId: full.targetId });
    log('PASS 7: Full-screen folder sizes, discard, save instant sync');

    // 8. Prompt modes (Feature / Bug / Review) + AGENTS.md included
    await evalJs(cdp, panel.sessionId, `{ const t = document.getElementById('taskInput'); t.value = 'Null ref'; t.dispatchEvent(new Event('input')); } document.getElementById('modeBugfix').click(); document.getElementById('btnCopyPlanPrompt').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('promptPreviewText').textContent.includes('Use strict mode') && document.getElementById('promptPreviewText').textContent.includes('первопричину')`);
    await evalJs(cdp, panel.sessionId, `document.getElementById('modeReview').click(); true`);
    assert.strictEqual(await evalJs(cdp, panel.sessionId, `document.getElementById('codePromptBtns').classList.contains('hidden')`), true);
    await evalJs(cdp, panel.sessionId, `document.getElementById('modeFeature').click(); document.getElementById('btnCopyFullPrompt').click(); document.getElementById('btnCopySrPrompt').click(); document.getElementById('btnClearTask').click(); true`);
    log('PASS 8: Prompt modes & AGENTS.md auto-inclusion');

    // 9. Tab 2: Myers diff + modal diff, conflict warning, persistent Undo after reload, fix-errors prompt, Markdown fallback
    await evalJs(cdp, panel.sessionId, `document.getElementById('tabBtnApply').click(); true`);
    const origApp = await evalJs(cdp, panel.sessionId, `window.__E2E__.readDiskFile('IDE', 'app.js')`);
    const newApp = origApp.replace('const line2 = 2;', 'const line2 = 222;').replace('const line27 = 27;', 'const line27 = 277;');
    const reply = '<<<FULL_FILE: app.js>>>\n' + newApp + '<<<END_FILE>>>\nFILE: app.js\n';
    const goodReply = '<<<FULL_FILE: src/created.js>>>\nexport const ok = true;\n<<<END_FILE>>>\n<<<FULL_FILE: app.js>>>\n' + newApp + '\n<<<END_FILE>>>';
    await evalJs(cdp, panel.sessionId, `{ const r = document.getElementById('replyInput'); r.value = ${JSON.stringify(goodReply)}; r.dispatchEvent(new Event('paste')); } true`);
    await waitFor(cdp, panel.sessionId, `document.querySelectorAll('#opsList .op-card').length === 2`);
    // Inline Myers diff shows gap + +2/-2
    const appSummary = await evalJs(cdp, panel.sessionId, `document.querySelectorAll('#opsList .op-card')[1].textContent`);
    assert(appSummary.includes('+2/-2'), `Expected Myers +2/-2, got ${appSummary}`);
    // Open Diff modal (⤢)
    await evalJs(cdp, panel.sessionId, `document.querySelector('#opsList button[title*="Myers"]').click(); true`);
    await waitFor(cdp, panel.sessionId, `!document.getElementById('previewModal').classList.contains('hidden') && document.querySelectorAll('#previewBody .diff-modal-row.gap').length >= 1`);
    await screenshot(cdp, panel.sessionId, 'e2e-diff-modal.png');
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnPreviewClose').click(); true`);
    await runAudit(cdp, panel.sessionId, 'panel-apply');

    // Conflict warning on Apply (cancel leaves disk untouched)
    await evalJs(cdp, panel.sessionId, `window.__E2E__.addDiskFile('IDE', 'app.js', 'CONFLICT EDIT'); window.__E2E__.confirmQueue = [false]; document.getElementById('btnApplyOps').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('statusBar').classList.contains('warn') && window.__E2E__.readDiskFile('IDE', 'app.js') === 'CONFLICT EDIT'`);
    // Restore & Apply cleanly
    await evalJs(cdp, panel.sessionId, `window.__E2E__.addDiskFile('IDE', 'app.js', ${JSON.stringify(origApp)}); document.getElementById('btnApplyOps').click(); true`);
    await waitFor(cdp, panel.sessionId, `window.__E2E__.readDiskFile('IDE', 'src/created.js') === 'export const ok = true;'`);

    // RELOAD page and confirm PERSISTENT UNDO survives!
    await evalJs(cdp, panel.sessionId, `window.__preReload = true; true`);
    await cdp.send('Page.reload', {}, panel.sessionId);
    await waitFor(cdp, panel.sessionId, `!window.__preReload && document.getElementById('versionBadge')?.textContent === 'v${EXPECTED_VERSION}' && document.getElementById('btnUndo')?.textContent.includes('(1)') && !document.getElementById('btnUndo').disabled`);
    await evalJs(cdp, panel.sessionId, `document.getElementById('tabBtnApply').click(); document.getElementById('btnUndo').click(); true`);
    await waitFor(cdp, panel.sessionId, `window.__E2E__.readDiskFile('IDE', 'src/created.js') === undefined`, 6000);

    // Broken SEARCH/REPLACE shows Fix errors prompt button
    const badReply = 'FILE: app.js\n<<<<<<< SEARCH\nDOES_NOT_EXIST_XYZ\n=======\nNEW\n>>>>>>> REPLACE';
    await evalJs(cdp, panel.sessionId, `{ const r = document.getElementById('replyInput'); r.value = ${JSON.stringify(badReply)}; } document.getElementById('btnParseReply').click(); true`);
    await waitFor(cdp, panel.sessionId, `!document.getElementById('btnCopyFixPrompt').classList.contains('hidden')`);
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnCopyFixPrompt').click(); true`);
    assert(await evalJs(cdp, panel.sessionId, `window.__E2E__.copied[window.__E2E__.copied.length - 1].includes('app.js')`));

    // Markdown fallback unchecked by default
    const mdReply = '**src/md_demo.js**\n```js\nexport const z = 1;\n```\n';
    await evalJs(cdp, panel.sessionId, `{ const r = document.getElementById('replyInput'); r.value = ${JSON.stringify(mdReply)}; } document.getElementById('btnParseReply').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.querySelectorAll('#opsList .op-card').length === 1 && document.getElementById('btnApplyOps').disabled === true`);

    // Paste button success + denied fallback
    const pasteReply = '<<<FULL_FILE: src/pasted.js>>>\nexport const p = 1;\n<<<END_FILE>>>';
    await evalJs(cdp, panel.sessionId, `window.__E2E__.copied.push(${JSON.stringify(pasteReply)}); document.getElementById('btnPasteParse').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.querySelectorAll('#opsList .op-card').length === 1 && document.getElementById('opsList').textContent.includes('src/pasted.js')`);
    await evalJs(cdp, panel.sessionId, `{
      window.__origReadText = navigator.clipboard.readText;
      navigator.clipboard.readText = () => Promise.reject(new DOMException("Failed to execute 'readText' on 'Clipboard': Read permission denied.", 'NotAllowedError'));
      document.getElementById('btnPasteParse').click();
    } true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('statusBar').classList.contains('warn') && document.getElementById('statusText').textContent.includes('Ctrl+V') && document.activeElement === document.getElementById('replyInput')`);
    await evalJs(cdp, panel.sessionId, `navigator.clipboard.readText = window.__origReadText; delete window.__origReadText; true`);

    await evalJs(cdp, panel.sessionId, `document.getElementById('btnClearReply').click(); true`);
    log('PASS 9: Myers diff modal, conflict guard, persistent Undo, Fix prompt, MD fallback');

    // 10. Settings: Light theme + EN locale screenshots + audit + logs + resets + Help guide
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnOpenHelp').click(); true`);
    await waitFor(cdp, panel.sessionId, `!document.getElementById('tabHelp').classList.contains('hidden')`);
    await runAudit(cdp, panel.sessionId, 'panel-help-ru');
    await evalJs(cdp, panel.sessionId, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('tabHelp').classList.contains('hidden')`);

    await evalJs(cdp, panel.sessionId, `document.getElementById('btnOpenSettings').click(); true`);
    await waitFor(cdp, panel.sessionId, `!document.getElementById('tabSettings').classList.contains('hidden')`);
    const langOrder = await evalJs(cdp, panel.sessionId, `[...document.querySelectorAll('#langEn,#langUk,#langRu')].map(b => b.id)`);
    assert.deepStrictEqual(langOrder, ['langEn', 'langUk', 'langRu'], 'Language buttons must be ordered EN -> UK -> RU');
    await evalJs(cdp, panel.sessionId, `document.getElementById('themeLight').click(); document.getElementById('langEn').click(); true`);
    await new Promise((r) => setTimeout(r, 120));
    await runAudit(cdp, panel.sessionId, 'panel-settings-light-en');
    await screenshot(cdp, panel.sessionId, 'e2e-light-en-settings.png');
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnCloseSettings').click(); true`);
    await runAudit(cdp, panel.sessionId, 'panel-chat-light-en');
    await screenshot(cdp, panel.sessionId, 'e2e-light-en-chat.png');

    // Restore dark + RU and test global save/reset, logs folder/download/copy/clear, project reset, factory reset
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnOpenSettings').click(); document.getElementById('themeDark').click(); document.getElementById('langRu').click(); document.getElementById('gChkRedactSecrets').click(); document.getElementById('btnSaveGlobalSettings').click(); document.getElementById('btnResetGlobalSettings').click(); true`);
    await evalJs(cdp, panel.sessionId, `window.__E2E__.nextPickerRoot = 'PackLogs'; document.getElementById('btnChooseLogDir').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('logDirLabel').textContent.includes('PackLogs')`);
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnDownloadLogs').click(); document.getElementById('btnCopyLogs').click(); document.getElementById('btnClearLogs').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('logsCountBadge').textContent === '0'`);
    await evalJs(cdp, panel.sessionId, `window.__E2E__.confirmQueue = [true, true]; document.getElementById('btnSettingsResetProject').click(); true`);
    await waitFor(cdp, panel.sessionId, `window.__E2E__.readDiskFile('IDE', '.aipackignore') === undefined`);
    await evalJs(cdp, panel.sessionId, `window.__E2E__.confirmQueue = [true]; document.getElementById('btnSettingsFactoryReset').click(); true`);
    await waitFor(cdp, panel.sessionId, `!document.getElementById('emptyView').classList.contains('hidden')`);
    log('PASS 10: Help guide, themes, EN/UK/RU order, global settings, logs, project/factory reset');

    // 11. 3-Language Visual & Layout QA at narrow 360px side panel + 1280px full-screen
    // Re-add IDE project, pack, modify 1 file so Δ button is visible
    await evalJs(cdp, panel.sessionId, `window.__E2E__.nextPickerRoot = 'IDE'; document.getElementById('btnEmptyAddProject').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('projectSelect').options.length === 1 && !document.getElementById('packStats').textContent.startsWith('0/0')`);
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnGenerateParts').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('partsList').children.length === 1`);
    await evalJs(cdp, panel.sessionId, `window.__E2E__.addDiskFile('IDE', 'fresh.js', 'const v2 = 2;\\n'); document.getElementById('btnRescan').click(); true`);
    await waitFor(cdp, panel.sessionId, `!document.getElementById('btnGenerateDelta').classList.contains('hidden')`);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 760, deviceScaleFactor: 1, mobile: false }, panel.sessionId);

    // EN (360px)
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnOpenSettings').click(); document.getElementById('langEn').click(); document.getElementById('themeDark').click(); document.getElementById('btnCloseSettings').click(); document.getElementById('tabBtnChat').click(); document.getElementById('btnDismissStatus').click(); true`);
    await new Promise((r) => setTimeout(r, 120));
    await runAudit(cdp, panel.sessionId, 'qa-en-chat-360');
    await screenshot(cdp, panel.sessionId, 'qa-en-chat.png');
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnOpenHelp').click(); true`);
    await waitFor(cdp, panel.sessionId, `!document.getElementById('tabHelp').classList.contains('hidden')`);
    await runAudit(cdp, panel.sessionId, 'qa-en-help-360');
    await screenshot(cdp, panel.sessionId, 'qa-en-help.png');
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnCloseHelp').click(); true`);

    // Focus Sets: save inline "Core Only", verify quick chip, clear all, restore via quick chip, audit at 360px, delete
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnToggleSideTree').click(); true`);
    await waitFor(cdp, panel.sessionId, `!document.getElementById('treePanel').classList.contains('hidden')`);
    const statsBeforeFs = await evalJs(cdp, panel.sessionId, `document.getElementById('packStats').textContent`);
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnToggleFocusSave').click(); document.getElementById('focusNameInput').value = 'Core Only'; document.getElementById('btnConfirmFocusSave').click(); true`);
    await waitFor(cdp, panel.sessionId, `!document.getElementById('quickFocusBar').classList.contains('hidden') && document.getElementById('quickFocusBar').textContent.includes('Core Only')`);
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnClearFiles').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('packStats').textContent.startsWith('0/')`);
    await evalJs(cdp, panel.sessionId, `[...document.querySelectorAll('#quickFocusBar .focus-pill')].find(b => b.textContent.includes('Core Only')).click(); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('packStats').textContent === ${JSON.stringify(statsBeforeFs)}`);
    await runAudit(cdp, panel.sessionId, 'qa-en-focus-360');
    await screenshot(cdp, panel.sessionId, 'qa-en-chat.png');
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnDeleteFocusSet').click(); true`);
    await waitFor(cdp, panel.sessionId, `document.getElementById('quickFocusBar').classList.contains('hidden')`);
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnToggleSideTree').click(); true`);

    // RU (360px) - non-UK locale shows RU button last
    await evalJs(cdp, panel.sessionId, `document.getElementById('btnOpenSettings').click(); document.getElementById('langRu').click(); document.getElementById('themeDark').click(); document.getElementById('btnCloseSettings').click(); document.getElementById('tabBtnChat').click(); true`);
    await new Promise((r) => setTimeout(r, 120));
    await runAudit(cdp, panel.sessionId, 'qa-ru-chat-360');
    await screenshot(cdp, panel.sessionId, 'qa-ru-chat.png');

    // Full-screen EN (1280px)
    const qaFull = await openPage(`${baseUrl}/sidepanel.html?full=1&e2eNavLang=en-US`, 1280, 720);
    await waitFor(cdp, qaFull.sessionId, `document.getElementById('projectSelect').options.length === 1 && document.querySelectorAll('#fileTree .tree-row').length > 2`);
    await evalJs(cdp, qaFull.sessionId, `document.getElementById('btnOpenSettings').click(); document.getElementById('langEn').click(); document.getElementById('themeDark').click(); document.getElementById('btnCloseSettings').click(); true`);
    await new Promise((r) => setTimeout(r, 150));
    await runAudit(cdp, qaFull.sessionId, 'qa-en-fullscreen');
    await screenshot(cdp, qaFull.sessionId, 'qa-en-fullscreen.png');
    await cdp.send('Target.closeTarget', { targetId: qaFull.targetId });

    // UK with simulated browser locale uk-UA -> auto-selects UK and HIDES RU button!
    await evalJs(cdp, panel.sessionId, `localStorage.removeItem('aipack_ui_prefs_v1'); true`);
    const ukPanel = await openPage(`${baseUrl}/sidepanel.html?e2eNavLang=uk-UA`, 360, 760);
    await waitFor(cdp, ukPanel.sessionId, `document.getElementById('projectSelect').options.length === 1 && document.documentElement.lang === 'uk' && !document.getElementById('btnGenerateParts').disabled`);
    await evalJs(cdp, ukPanel.sessionId, `document.getElementById('btnGenerateParts').click(); true`);
    await waitFor(cdp, ukPanel.sessionId, `document.getElementById('partsList').children.length === 1`);
    await evalJs(cdp, ukPanel.sessionId, `document.getElementById('btnDismissStatus').click(); true`);
    await runAudit(cdp, ukPanel.sessionId, 'qa-uk-chat-360');
    await screenshot(cdp, ukPanel.sessionId, 'qa-uk-chat.png');

    await evalJs(cdp, ukPanel.sessionId, `document.getElementById('btnOpenSettings').click(); true`);
    await waitFor(cdp, ukPanel.sessionId, `!document.getElementById('tabSettings').classList.contains('hidden')`);
    const ruHiddenForUk = await evalJs(cdp, ukPanel.sessionId, `document.getElementById('langRu').classList.contains('hidden')`);
    assert.strictEqual(ruHiddenForUk, true, 'RU language button must be HIDDEN when browser locale is Ukrainian (uk-UA)');
    await runAudit(cdp, ukPanel.sessionId, 'qa-uk-settings-360');
    await screenshot(cdp, ukPanel.sessionId, 'qa-uk-settings-no-ru.png');

    await evalJs(cdp, ukPanel.sessionId, `document.getElementById('btnOpenHelp').click(); true`);
    await waitFor(cdp, ukPanel.sessionId, `!document.getElementById('tabHelp').classList.contains('hidden')`);
    await runAudit(cdp, ukPanel.sessionId, 'qa-uk-help-360');
    await screenshot(cdp, ukPanel.sessionId, 'qa-uk-help.png');
    await cdp.send('Target.closeTarget', { targetId: ukPanel.targetId });

    log('PASS 11: 3-language visual & layout QA (EN/UK/RU at 360px + uk-UA hides RU)');

    assert.strictEqual(pageErrors.length, 0, `Page exceptions: ${pageErrors.join(' | ')}`);
    assert.strictEqual(consoleErrors.length, 0, `Console errors: ${consoleErrors.join(' | ')}`);
    log('ALL E2E CHECKS PASSED (0 page errors, 0 console errors)');
  } finally {
    if (cdp) cdp.close();
    if (proc && proc.pid) {
      try {
        if (process.platform === 'win32') execFileSync('taskkill', ['/F', '/T', '/PID', String(proc.pid)], { stdio: 'ignore' });
        else proc.kill('SIGKILL');
      } catch (_) {}
    }
    server.close();
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (_) {}
    flushLog();
  }
}

main().catch((err) => {
  log(`E2E FAILED: ${err.stack || err.message}`);
  flushLog();
  process.exit(1);
});
