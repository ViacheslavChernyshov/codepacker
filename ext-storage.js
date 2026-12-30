(function (root) {
  'use strict';

  const core = root.PackerCore;
  const i18n = root.PackerI18n;
  const DB_NAME = 'ai_pack_ext_v1';
  const DB_VERSION = 3;
  const DB_STORE = 'projects';
  const META_STORE = 'meta';
  const UNDO_STORE = 'undo';
  const MAX_PERSISTENT_UNDO = 5;
  const GLOBAL_SETTINGS_KEY = 'aipack_global_settings_v1';
  const UI_PREFS_KEY = 'aipack_ui_prefs_v1';
  const LOGS_KEY = 'aipack_logs_v1';
  const MAX_LOGS = 400;
  const SYNC_CHANNEL = 'ai_pack_sync';
  const SYNC_STORAGE_KEY = 'aipack_sync_ping_v1';
  const LOGS_SYNC_KEY = 'aipack_logs_ping_v1';
  const HEAVY_BUILD_DIR_RE = /^(node_modules|target|build|dist|out|\.venv|venv|__pycache__|\.gradle|\.next|\.nuxt|\.ai-pack)$/i;

  let dbInstance = null;
  let syncChannel = null;
  let logWriteQueue = Promise.resolve();

  function getSyncChannel() {
    if (!syncChannel && typeof BroadcastChannel !== 'undefined') {
      try { syncChannel = new BroadcastChannel(SYNC_CHANNEL); } catch (_) {}
    }
    return syncChannel;
  }

  function getExtensionVersion() {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') {
        return chrome.runtime.getManifest().version || 'dev';
      }
    } catch (_) {}
    return 'dev';
  }

  function openDb() {
    if (dbInstance) return Promise.resolve(dbInstance);
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(UNDO_STORE)) {
          db.createObjectStore(UNDO_STORE, { keyPath: 'projectId' });
        }
      };
      req.onsuccess = () => {
        dbInstance = req.result;
        resolve(dbInstance);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function getAllProjects() {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function putProject(record) {
    record.updatedAt = Date.now();
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function deleteProject(id) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([DB_STORE, UNDO_STORE], 'readwrite');
      tx.objectStore(DB_STORE).delete(id);
      tx.objectStore(UNDO_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getUndoStack(projectId) {
    if (!projectId) return [];
    const db = await openDb();
    return new Promise((resolve) => {
      const tx = db.transaction(UNDO_STORE, 'readonly');
      const req = tx.objectStore(UNDO_STORE).get(projectId);
      req.onsuccess = () => resolve(req.result && Array.isArray(req.result.stack) ? req.result.stack : []);
      req.onerror = () => resolve([]);
    });
  }

  async function saveUndoStack(projectId, stack) {
    if (!projectId) return;
    const trimmed = Array.isArray(stack) ? stack.slice(-MAX_PERSISTENT_UNDO) : [];
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(UNDO_STORE, 'readwrite');
      tx.objectStore(UNDO_STORE).put({ projectId, stack: trimmed });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function deleteUndoStack(projectId) {
    if (!projectId) return;
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(UNDO_STORE, 'readwrite');
      tx.objectStore(UNDO_STORE).delete(projectId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getMeta(key) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readonly');
      const req = tx.objectStore(META_STORE).get(key);
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => reject(req.error);
    });
  }

  async function setMeta(key, value) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readwrite');
      if (value === null || value === undefined) tx.objectStore(META_STORE).delete(key);
      else tx.objectStore(META_STORE).put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getLogDirHandle() {
    try { return await getMeta('logDirHandle'); } catch (_) { return null; }
  }

  async function setLogDirHandle(handle) {
    await setMeta('logDirHandle', handle || null);
    notifySync('logs-updated', '');
  }

  async function clearLogDirHandle() {
    await setMeta('logDirHandle', null);
    notifySync('logs-updated', '');
  }

  function getUiPrefs() {
    const defLang = i18n ? i18n.detectDefaultLang() : 'en';
    try {
      const raw = localStorage.getItem(UI_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const theme = parsed.theme === 'light' || parsed.theme === 'dark' ? parsed.theme : 'auto';
        const rawLang = parsed.lang === 'en' || parsed.lang === 'uk' || parsed.lang === 'ru' ? parsed.lang : defLang;
        const lang = i18n ? i18n.normalizeLang(rawLang) : rawLang;
        return { theme, lang };
      }
    } catch (_) {}
    return { theme: 'auto', lang: defLang };
  }

  function saveUiPrefs(partial) {
    const cur = getUiPrefs();
    const candidateLang = partial && (partial.lang === 'en' || partial.lang === 'uk' || partial.lang === 'ru') ? partial.lang : cur.lang;
    const next = {
      theme: partial && (partial.theme === 'light' || partial.theme === 'dark' || partial.theme === 'auto') ? partial.theme : cur.theme,
      lang: i18n ? i18n.normalizeLang(candidateLang) : candidateLang
    };
    try { localStorage.setItem(UI_PREFS_KEY, JSON.stringify(next)); } catch (_) {}
    notifySync('ui-prefs-updated', '');
    return next;
  }

  function getGlobalSettings() {
    try {
      const raw = localStorage.getItem(GLOBAL_SETTINGS_KEY);
      if (raw) return core.cloneGlobalSettings(JSON.parse(raw));
    } catch (_) {}
    return core.cloneGlobalSettings(core.DEFAULT_GLOBAL_SETTINGS);
  }

  function saveGlobalSettings(settings) {
    const normalized = core.cloneGlobalSettings(settings);
    try {
      localStorage.setItem(GLOBAL_SETTINGS_KEY, JSON.stringify(normalized));
    } catch (_) {}
    notifySync('global-updated', '');
    return normalized;
  }

  function resetGlobalSettings() {
    return saveGlobalSettings(core.DEFAULT_GLOBAL_SETTINGS);
  }

  function createProjectRecord(handle) {
    return core.applyDefaultSettingsToProject({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: handle.name,
      handle,
      focusSets: [],
      lastPackSnapshot: null,
      updatedAt: Date.now()
    }, getGlobalSettings());
  }

  function cloneProjectData(proj) {
    if (!proj) return null;
    return {
      id: proj.id,
      name: proj.name,
      handle: proj.handle,
      filterConfig: core.cloneFilterConfig(proj.filterConfig),
      chunkSizeKb: proj.chunkSizeKb || 500,
      compressText: Boolean(proj.compressText),
      manualExcluded: Array.isArray(proj.manualExcluded) ? proj.manualExcluded.slice() : [],
      manualIncluded: Array.isArray(proj.manualIncluded) ? proj.manualIncluded.slice() : [],
      focusSets: core.normalizeFocusSets(proj.focusSets),
      lastPackSnapshot: proj.lastPackSnapshot && typeof proj.lastPackSnapshot === 'object'
        ? Object.assign({}, proj.lastPackSnapshot)
        : null,
      updatedAt: proj.updatedAt || 0
    };
  }

  async function resetProjectSettings(proj) {
    if (!proj) return;
    core.applyDefaultSettingsToProject(proj, getGlobalSettings());
    proj.focusSets = [];
    proj.lastPackSnapshot = null;
    await putProject(proj);
    await deleteUndoStack(proj.id);
    notifySync('project-updated', proj.id);
  }

  async function factoryResetAll() {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction([DB_STORE, META_STORE, UNDO_STORE], 'readwrite');
      tx.objectStore(DB_STORE).clear();
      tx.objectStore(META_STORE).clear();
      tx.objectStore(UNDO_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    try {
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('aipack_')) toRemove.push(key);
      }
      for (const k of toRemove) localStorage.removeItem(k);
    } catch (_) {}
    notifySync('factory-reset', '');
  }

  function formatLogLine(entry) {
    const ctxPart = entry.ctx ? `[${entry.ctx}] ` : '';
    const detailPart = entry.detail ? ` — ${entry.detail}` : '';
    return `${entry.ts} [${entry.level}] ${ctxPart}${entry.event}${detailPart}`;
  }

  function getLogs() {
    try {
      const raw = localStorage.getItem(LOGS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function formatLogsText(logs) {
    const list = Array.isArray(logs) ? logs : getLogs();
    return list.map(formatLogLine).join('\n');
  }

  function clearLogs() {
    try { localStorage.removeItem(LOGS_KEY); } catch (_) {}
    notifySync('logs-updated', '');
  }

  function appendLogToDir(entry) {
    logWriteQueue = logWriteQueue.then(async () => {
      const dirHandle = await getLogDirHandle();
      if (!dirHandle || typeof dirHandle.queryPermission !== 'function') return;
      const perm = await dirHandle.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted') return;
      const dateStr = entry.ts.slice(0, 10);
      const fileName = `aipack-${dateStr}.log`;
      const fh = await dirHandle.getFileHandle(fileName, { create: true });
      const file = await fh.getFile();
      const writable = await fh.createWritable({ keepExistingData: true });
      await writable.seek(file.size);
      await writable.write(`${formatLogLine(entry)}\n`);
      await writable.close();
    }).catch(() => {});
  }

  function log(level, event, detail = '', ctx = '') {
    const entry = {
      ts: new Date().toISOString(),
      level: String(level || 'INFO').toUpperCase(),
      ctx: String(ctx || ''),
      event: String(event || ''),
      detail: detail === undefined || detail === null ? '' : String(detail)
    };
    try {
      const list = getLogs();
      list.push(entry);
      if (list.length > MAX_LOGS) list.splice(0, list.length - MAX_LOGS);
      localStorage.setItem(LOGS_KEY, JSON.stringify(list));
    } catch (_) {}
    appendLogToDir(entry);
    notifySync('logs-updated', '');
    return entry;
  }

  async function isBinaryHandle(file) {
    try {
      const buf = await file.slice(0, 4096).arrayBuffer();
      return core.isBinaryBytes(new Uint8Array(buf));
    } catch (_) {
      return false;
    }
  }

  async function scanDirectoryHandle(proj) {
    const cfg = core.cloneFilterConfig(proj.filterConfig);
    proj.filterConfig = cfg;

    // Root .aipackignore always applies regardless of respectGitignore toggle.
    let packIgnoreMatchers = [];
    try {
      const piHandle = await proj.handle.getFileHandle('.aipackignore');
      const piFile = await piHandle.getFile();
      packIgnoreMatchers = core.parseGitignore(await piFile.text(), '');
    } catch (_) {}

    const collected = [];
    async function walk(dirHandle, relDir, inheritedMatchers) {
      let matchers = inheritedMatchers;
      if (cfg.respectGitignore) {
        try {
          const giHandle = await dirHandle.getFileHandle('.gitignore');
          const giFile = await giHandle.getFile();
          const local = core.parseGitignore(await giFile.text(), relDir);
          if (local.length > 0) matchers = inheritedMatchers.concat(local);
        } catch (_) {}
      }

      for await (const [name, handle] of dirHandle.entries()) {
        const relPath = relDir ? `${relDir}/${name}` : name;
        const isDir = handle.kind === 'directory';
        if (core.isHardSecret(relPath)) continue;

        let excl = core.getExclusionReason(relPath, isDir, cfg, matchers);
        if (!excl && packIgnoreMatchers.length > 0) {
          const piCfg = { presets: {}, respectGitignore: true, customDirs: [], customExts: [], customFiles: [] };
          const piHit = core.getExclusionReason(relPath, isDir, piCfg, packIgnoreMatchers);
          if (piHit) excl = { reason: '.aipackignore', hard: piHit.hard };
        }

        if (isDir) {
          if (excl && cfg.presets.buildDirs && HEAVY_BUILD_DIR_RE.test(name)) {
            continue;
          }
          await walk(handle, relPath, matchers);
        } else {
          let file;
          try {
            file = await handle.getFile();
          } catch (err) {
            if (err && err.name === 'NotAllowedError') throw err;
            continue;
          }
          let hardBlocked = Boolean(excl && excl.hard);
          let reason = excl ? excl.reason : '';

          if (!hardBlocked && !core.isKnownTextFile(relPath) && await isBinaryHandle(file)) {
            hardBlocked = true;
            reason = 'Бинарник';
          }

          collected.push({
            path: relPath,
            size: file.size,
            lastModified: file.lastModified || 0,
            handle,
            defaultExcluded: Boolean(excl) || hardBlocked,
            hardBlocked,
            reason
          });
        }
      }
    }

    await walk(proj.handle, '', []);
    collected.sort((a, b) => a.path.localeCompare(b.path));
    return collected;
  }

  function getSelectedSet(proj, allFiles) {
    const manualExc = new Set(proj.manualExcluded || []);
    const manualInc = new Set(proj.manualIncluded || []);
    const selected = new Set();
    for (const f of allFiles) {
      if (f.hardBlocked) continue;
      const isSelected = manualInc.has(f.path) || (!f.defaultExcluded && !manualExc.has(f.path));
      if (isSelected) selected.add(f.path);
    }
    return selected;
  }

  function setFileSelectedOverride(proj, fileMap, relPath, wantSelected) {
    const info = fileMap.get(relPath);
    if (!info || info.hardBlocked) return;
    const exc = new Set(proj.manualExcluded || []);
    const inc = new Set(proj.manualIncluded || []);
    if (wantSelected) {
      exc.delete(relPath);
      if (info.defaultExcluded) inc.add(relPath);
      else inc.delete(relPath);
    } else {
      inc.delete(relPath);
      if (!info.defaultExcluded) exc.add(relPath);
      else exc.delete(relPath);
    }
    proj.manualExcluded = Array.from(exc);
    proj.manualIncluded = Array.from(inc);
  }

  function notifySync(type, projectId) {
    const payload = {
      type,
      projectId,
      ts: Date.now(),
      nonce: `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`
    };
    const ch = getSyncChannel();
    if (ch) {
      try { ch.postMessage(payload); } catch (_) {}
    }
    try {
      // Keep logs-updated on its own key so frequent log writes never clobber project-updated pings.
      const key = type === 'logs-updated' ? LOGS_SYNC_KEY : SYNC_STORAGE_KEY;
      localStorage.setItem(key, JSON.stringify(payload));
    } catch (_) {}
    if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
      try {
        chrome.runtime.sendMessage({ type: 'AIPACK_SYNC', payload }, () => {
          void chrome.runtime.lastError;
        });
      } catch (_) {}
    }
  }

  function onSync(handler) {
    const seenNonces = [];
    const dispatch = (msg) => {
      if (!msg || !msg.type) return;
      if (msg.nonce) {
        if (seenNonces.includes(msg.nonce)) return;
        seenNonces.push(msg.nonce);
        if (seenNonces.length > 30) seenNonces.shift();
      }
      handler(msg);
    };
    const ch = getSyncChannel();
    if (ch) {
      ch.addEventListener('message', (e) => {
        if (e && e.data) dispatch(e.data);
      });
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e && (e.key === SYNC_STORAGE_KEY || e.key === LOGS_SYNC_KEY) && e.newValue) {
          try { dispatch(JSON.parse(e.newValue)); } catch (_) {}
        }
      });
    }
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage && typeof chrome.runtime.onMessage.addListener === 'function') {
      try {
        chrome.runtime.onMessage.addListener((msg) => {
          if (msg && msg.type === 'AIPACK_SYNC' && msg.payload) {
            dispatch(msg.payload);
          }
          return false;
        });
      } catch (_) {}
    }
  }

  function applyFocusSetSelection(proj, allFiles, fileMap, paths) {
    const wanted = new Set();
    for (const p of paths || []) {
      const norm = core.normalizeRelPath(p);
      if (norm) wanted.add(norm);
    }
    let matchedCount = 0;
    for (const f of allFiles) {
      if (f.hardBlocked) continue;
      const hit = wanted.has(f.path);
      if (hit) matchedCount++;
      setFileSelectedOverride(proj, fileMap, f.path, hit);
    }
    let missingCount = 0;
    for (const p of wanted) {
      const f = fileMap.get(p);
      if (!f || f.hardBlocked) missingCount++;
    }
    return { matchedCount, missingCount };
  }

  root.PackerStorage = {
    getExtensionVersion,
    openDb,
    getAllProjects,
    putProject,
    deleteProject,
    getUndoStack,
    saveUndoStack,
    deleteUndoStack,
    getLogDirHandle,
    setLogDirHandle,
    clearLogDirHandle,
    getUiPrefs,
    saveUiPrefs,
    getGlobalSettings,
    saveGlobalSettings,
    resetGlobalSettings,
    createProjectRecord,
    cloneProjectData,
    resetProjectSettings,
    factoryResetAll,
    log,
    getLogs,
    clearLogs,
    formatLogsText,
    isBinaryHandle,
    scanDirectoryHandle,
    getSelectedSet,
    setFileSelectedOverride,
    applyFocusSetSelection,
    notifySync,
    onSync
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
