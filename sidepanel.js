'use strict';

(function () {
  const core = window.PackerCore;
  const i18n = window.PackerI18n;
  const store = window.PackerStorage;
  if (!core || !i18n || !store) return;

  const MAX_UNDO_STEPS = 5;
  const TASK_PREFIX = 'aipack_task_';
  const LAST_PROJECT_KEY = 'aipack_last_project_v1';
  const RULE_FILES = ['AGENTS.md', 'CLAUDE.md', '.aipackprompt'];
  const params = new URLSearchParams(window.location.search);
  const isFullMode = params.get('full') === '1';
  const LOG_CTX = isFullMode ? 'full' : 'panel';

  const el = (id) => document.getElementById(id);

  const versionBadge = el('versionBadge');
  const btnOpenFull = el('btnOpenFull');
  const btnOpenHelp = el('btnOpenHelp');
  const btnOpenSettings = el('btnOpenSettings');
  const btnDiscardChanges = el('btnDiscardChanges');
  const btnSaveFull = el('btnSaveFull');
  const btnSaveAndClose = el('btnSaveAndClose');
  const btnCloseFull = el('btnCloseFull');
  const projectSelect = el('projectSelect');
  const btnAddProject = el('btnAddProject');
  const btnRescan = el('btnRescan');
  const btnRemoveProject = el('btnRemoveProject');
  const permBanner = el('permBanner');
  const btnGrantPerm = el('btnGrantPerm');

  const mainTabs = el('mainTabs');
  const tabBtnChat = el('tabBtnChat');
  const tabBtnApply = el('tabBtnApply');

  const statusBar = el('statusBar');
  const statusText = el('statusText');
  const btnDismissStatus = el('btnDismissStatus');

  const emptyView = el('emptyView');
  const btnEmptyAddProject = el('btnEmptyAddProject');

  const tabChat = el('tabChat');
  const tabApply = el('tabApply');
  const tabSettings = el('tabSettings');
  const btnCloseSettings = el('btnCloseSettings');
  const tabHelp = el('tabHelp');
  const btnCloseHelp = el('btnCloseHelp');

  const filtersPanel = el('filtersPanel');
  const presetBuildDirs = el('presetBuildDirs');
  const presetLockfiles = el('presetLockfiles');
  const presetLogs = el('presetLogs');
  const presetTests = el('presetTests');
  const presetDocs = el('presetDocs');
  const presetGitignore = el('presetGitignore');
  const customRuleInput = el('customRuleInput');
  const btnAddCustomRule = el('btnAddCustomRule');
  const customRulesList = el('customRulesList');
  const heavyKbInput = el('heavyKbInput');
  const btnExcludeHeavy = el('btnExcludeHeavy');
  const btnResetProject = el('btnResetProject');

  const packStats = el('packStats');
  const btnToggleSideTree = el('btnToggleSideTree');
  const size500 = el('size500');
  const size750 = el('size750');
  const size1024 = el('size1024');
  const chkCompress = el('chkCompress');
  const btnGenerateParts = el('btnGenerateParts');
  const btnGenerateDelta = el('btnGenerateDelta');
  const quickFocusBar = el('quickFocusBar');
  const partsArea = el('partsArea');
  const partsSummary = el('partsSummary');
  const partsStaleBadge = el('partsStaleBadge');
  const btnAttachAll = el('btnAttachAll');
  const btnDownloadAll = el('btnDownloadAll');
  const btnShowFolder = el('btnShowFolder');
  const partsList = el('partsList');

  const treePanel = el('treePanel');
  const treeStats = el('treeStats');
  const filterAll = el('filterAll');
  const filterIncluded = el('filterIncluded');
  const filterExcluded = el('filterExcluded');
  const filterHeavy = el('filterHeavy');
  const focusSetSelect = el('focusSetSelect');
  const btnToggleFocusSave = el('btnToggleFocusSave');
  const btnDeleteFocusSet = el('btnDeleteFocusSet');
  const focusSaveRow = el('focusSaveRow');
  const focusNameInput = el('focusNameInput');
  const btnConfirmFocusSave = el('btnConfirmFocusSave');
  const btnCancelFocusSave = el('btnCancelFocusSave');
  const fileFilterInput = el('fileFilterInput');
  const btnSelectVisible = el('btnSelectVisible');
  const btnClearFiles = el('btnClearFiles');
  const btnResetOverrides = el('btnResetOverrides');
  const btnToggleExpand = el('btnToggleExpand');
  const fileTree = el('fileTree');

  const modeFeature = el('modeFeature');
  const modeBugfix = el('modeBugfix');
  const modeReview = el('modeReview');
  const rulesFileBadge = el('rulesFileBadge');
  const btnClearTask = el('btnClearTask');
  const taskInput = el('taskInput');
  const btnCopyPlanPrompt = el('btnCopyPlanPrompt');
  const codePromptBtns = el('codePromptBtns');
  const btnCopyFullPrompt = el('btnCopyFullPrompt');
  const btnCopySrPrompt = el('btnCopySrPrompt');
  const promptPreviewDetails = el('promptPreviewDetails');
  const promptPreviewText = el('promptPreviewText');

  const btnPasteParse = el('btnPasteParse');
  const btnParseReply = el('btnParseReply');
  const btnClearReply = el('btnClearReply');
  const replyInput = el('replyInput');
  const opsSummaryBar = el('opsSummaryBar');
  const chkAllOps = el('chkAllOps');
  const btnCopyFixPrompt = el('btnCopyFixPrompt');
  const btnApplyOps = el('btnApplyOps');
  const btnUndo = el('btnUndo');
  const opsList = el('opsList');

  const themeAuto = el('themeAuto');
  const themeLight = el('themeLight');
  const themeDark = el('themeDark');
  const langEn = el('langEn');
  const langUk = el('langUk');
  const langRu = el('langRu');

  const gSize500 = el('gSize500');
  const gSize750 = el('gSize750');
  const gSize1024 = el('gSize1024');
  const gChkCompress = el('gChkCompress');
  const gChkRedactSecrets = el('gChkRedactSecrets');
  const gPresetBuildDirs = el('gPresetBuildDirs');
  const gPresetLockfiles = el('gPresetLockfiles');
  const gPresetLogs = el('gPresetLogs');
  const gPresetTests = el('gPresetTests');
  const gPresetDocs = el('gPresetDocs');
  const gPresetGitignore = el('gPresetGitignore');
  const gCustomRuleInput = el('gCustomRuleInput');
  const gBtnAddRule = el('gBtnAddRule');
  const gCustomRulesList = el('gCustomRulesList');
  const btnSaveGlobalSettings = el('btnSaveGlobalSettings');
  const btnResetGlobalSettings = el('btnResetGlobalSettings');

  const logsCountBadge = el('logsCountBadge');
  const logDirLabel = el('logDirLabel');
  const btnChooseLogDir = el('btnChooseLogDir');
  const btnDownloadLogs = el('btnDownloadLogs');
  const btnOpenLogsFolder = el('btnOpenLogsFolder');
  const btnCopyLogs = el('btnCopyLogs');
  const btnClearLogs = el('btnClearLogs');
  const logsView = el('logsView');

  const settingsCurrentProjLabel = el('settingsCurrentProjLabel');
  const btnSettingsResetProject = el('btnSettingsResetProject');
  const btnSettingsFactoryReset = el('btnSettingsFactoryReset');

  const previewModal = el('previewModal');
  const previewTitle = el('previewTitle');
  const previewMeta = el('previewMeta');
  const btnPreviewClose = el('btnPreviewClose');
  const previewBody = el('previewBody');

  versionBadge.textContent = `v${store.getExtensionVersion()}`;
  if (isFullMode) document.body.classList.add('full-mode');

  const state = {
    uiPrefs: store.getUiPrefs(),
    projects: [],
    activeId: '',
    activeProject: null,
    savedSnapshot: null,
    dirty: false,
    hasPermission: false,
    allFiles: [],
    fileMap: new Map(),
    expandedDirs: new Set(),
    allDirsList: [],
    dirsInitialized: false,
    viewFilter: 'all',
    promptMode: 'feature', // 'feature' | 'bugfix' | 'review'
    projectRulesName: '',
    projectRulesText: '',
    parts: [],
    partsStale: false,
    deltaPaths: [],
    lastDownloadId: null,
    lastLogDownloadId: null,
    parsedOps: [],
    undoStack: [],
    activeTab: 'chat',
    settingsOpen: false,
    helpOpen: false,
    sideTreeOpen: false,
    activeFocusSetId: '',
    globalDraft: null
  };

  function tr(key, vars) {
    return i18n.t(state.uiPrefs.lang, key, vars);
  }

  function applyTheme(theme) {
    const root = document.documentElement;
    if (theme === 'light' || theme === 'dark') root.setAttribute('data-theme', theme);
    else root.removeAttribute('data-theme');
    themeAuto.classList.toggle('active', theme === 'auto');
    themeLight.classList.toggle('active', theme === 'light');
    themeDark.classList.toggle('active', theme === 'dark');
  }

  function applyPromptModeUI() {
    const m = state.promptMode;
    modeFeature.classList.toggle('active', m === 'feature');
    modeBugfix.classList.toggle('active', m === 'bugfix');
    modeReview.classList.toggle('active', m === 'review');
    if (m === 'bugfix') {
      taskInput.placeholder = tr('taskPlaceholderBugfix');
      btnCopyPlanPrompt.textContent = tr('promptPlanBugfix');
    } else if (m === 'review') {
      taskInput.placeholder = tr('taskPlaceholderReview');
      btnCopyPlanPrompt.textContent = tr('promptPlanReview');
    } else {
      taskInput.placeholder = tr('taskPlaceholderFeature');
      btnCopyPlanPrompt.textContent = tr('promptPlanFeature');
    }
    codePromptBtns.classList.toggle('hidden', m === 'review');
    rulesFileBadge.classList.toggle('hidden', !state.projectRulesName);
    if (state.projectRulesName) {
      rulesFileBadge.textContent = state.projectRulesName;
      rulesFileBadge.title = state.projectRulesName;
    }
  }

  function applyLanguage(lang) {
    state.uiPrefs.lang = i18n.normalizeLang(lang);
    i18n.applyDomTranslations(document, state.uiPrefs.lang);
    langEn.classList.toggle('active', state.uiPrefs.lang === 'en');
    langUk.classList.toggle('active', state.uiPrefs.lang === 'uk');
    langRu.classList.toggle('active', state.uiPrefs.lang === 'ru');
    langRu.classList.toggle('hidden', i18n.isUkrainianBrowserLocale());
    applyPromptModeUI();
    renderProjectSelect();
    renderFocusSets();
    renderFileTree();
    updateStats();
    updateExpandButtonLabel();
    updateApplyControls();
    renderParts();
    renderOps();
    if (state.settingsOpen) renderLogsView();
    syncLayoutVisibility();
  }

  function logEvent(level, event, detail = '') {
    try { store.log(level, event, detail, LOG_CTX); } catch (_) {}
  }

  window.addEventListener('error', (e) => {
    const msg = (e && (e.message || (e.error && e.error.message))) || 'Error';
    logEvent('ERROR', 'window.error', msg);
  });
  window.addEventListener('unhandledrejection', (e) => {
    const reason = e && e.reason;
    logEvent('ERROR', 'window.unhandledrejection', reason ? (reason.message || String(reason)) : 'rejection');
  });

  let scanSeq = 0;
  let statusTimer = null;

  window.addEventListener('beforeunload', (e) => {
    if (isFullMode && state.dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  function setStatus(message, kind = '') {
    if (statusTimer) {
      clearTimeout(statusTimer);
      statusTimer = null;
    }
    statusText.textContent = message;
    statusBar.className = kind ? `status ${kind}` : 'status';
    if (kind === 'ok') {
      statusTimer = setTimeout(() => {
        statusBar.classList.add('hidden');
        statusTimer = null;
      }, 3500);
    }
  }

  btnDismissStatus.addEventListener('click', () => {
    if (statusTimer) { clearTimeout(statusTimer); statusTimer = null; }
    statusBar.classList.add('hidden');
  });

  function syncLayoutVisibility() {
    const hasProj = Boolean(state.activeProject);
    const inSettings = state.settingsOpen;
    const inHelp = state.helpOpen;
    const inOverlay = inSettings || inHelp;

    emptyView.classList.toggle('hidden', inOverlay || hasProj);
    tabSettings.classList.toggle('hidden', !inSettings);
    tabHelp.classList.toggle('hidden', !inHelp);
    btnOpenSettings.classList.toggle('active', inSettings);
    btnOpenHelp.classList.toggle('active', inHelp);

    if (isFullMode) {
      mainTabs.classList.add('hidden');
      tabApply.classList.add('hidden');
      tabChat.classList.toggle('hidden', inOverlay || !hasProj);
      filtersPanel.classList.toggle('hidden', inOverlay || !hasProj);
      treePanel.classList.toggle('hidden', inOverlay || !hasProj);
      btnDiscardChanges.classList.toggle('hidden', !state.dirty || !hasProj);
      btnSaveFull.textContent = state.dirty ? `${tr('save')} *` : tr('save');
      btnSaveFull.disabled = !hasProj;
      btnSaveAndClose.textContent = state.dirty ? `${tr('saveAndClose')} *` : tr('saveAndClose');
      btnSaveAndClose.disabled = !hasProj;
    } else {
      mainTabs.classList.toggle('hidden', inOverlay || !hasProj);
      tabChat.classList.toggle('hidden', inOverlay || !hasProj || state.activeTab !== 'chat');
      tabApply.classList.toggle('hidden', inOverlay || !hasProj || state.activeTab !== 'apply');
      tabBtnChat.classList.toggle('active', !inOverlay && state.activeTab === 'chat');
      tabBtnApply.classList.toggle('active', !inOverlay && state.activeTab === 'apply');
      treePanel.classList.toggle('hidden', !state.sideTreeOpen);
      btnToggleSideTree.textContent = state.sideTreeOpen ? tr('filesToggleHide') : tr('filesToggleShow');
    }

    partsStaleBadge.classList.toggle('hidden', !state.partsStale || state.parts.length === 0);
    btnRescan.disabled = !hasProj;
    btnRemoveProject.disabled = !hasProj;
    btnOpenFull.disabled = !hasProj;
    btnResetProject.disabled = !hasProj;
    btnSettingsResetProject.disabled = !hasProj;
    btnExcludeHeavy.disabled = !hasProj || !state.hasPermission;
    const checkedOps = state.parsedOps.filter((o) => o.ok && o.checked).length;
    btnApplyOps.disabled = !hasProj || !state.hasPermission || checkedOps === 0;
    btnUndo.disabled = !hasProj || !state.hasPermission || state.undoStack.length === 0;
    settingsCurrentProjLabel.textContent = hasProj
      ? tr('projectLabel', { name: state.activeProject.name })
      : tr('noProjectLabel');
  }

  function markPartsStale() {
    if (state.parts.length > 0) {
      state.partsStale = true;
      partsStaleBadge.classList.remove('hidden');
    }
  }

  async function ensureHandlePermission(mode = 'readwrite', allowRequest = false) {
    if (!state.activeProject || !state.activeProject.handle) {
      state.hasPermission = false;
      permBanner.classList.add('hidden');
      return false;
    }
    const handle = state.activeProject.handle;
    try {
      let perm = typeof handle.queryPermission === 'function'
        ? await handle.queryPermission({ mode })
        : 'granted';
      if (perm !== 'granted' && allowRequest && typeof handle.requestPermission === 'function') {
        perm = await handle.requestPermission({ mode });
        logEvent(perm === 'granted' ? 'INFO' : 'WARN', 'perm.request', `${mode}:${perm} (${state.activeProject.name})`);
      }
      state.hasPermission = perm === 'granted';
      permBanner.classList.toggle('hidden', state.hasPermission);
      return state.hasPermission;
    } catch (err) {
      state.hasPermission = false;
      permBanner.classList.remove('hidden');
      logEvent('ERROR', 'perm.check', err && err.message ? err.message : String(err));
      return false;
    }
  }

  async function autoSaveActiveProject() {
    if (!state.activeProject) return;
    await store.putProject(state.activeProject);
    const idx = state.projects.findIndex((p) => p.id === state.activeProject.id);
    if (idx !== -1) state.projects[idx] = store.cloneProjectData(state.activeProject);
    state.savedSnapshot = store.cloneProjectData(state.activeProject);
    state.dirty = false;
    store.notifySync('project-updated', state.activeProject.id);
  }

  async function persistChange() {
    if (!state.activeProject) return;
    markPartsStale();
    if (isFullMode) {
      state.dirty = true;
      syncLayoutVisibility();
    } else {
      await autoSaveActiveProject();
    }
  }

  async function saveExclusionsNow() {
    if (!state.activeProject) return false;
    await autoSaveActiveProject();
    syncLayoutVisibility();
    logEvent('INFO', 'project.save', state.activeProject.name);
    return true;
  }

  async function discardUnsavedChanges() {
    if (!state.savedSnapshot) return;
    state.activeProject = store.cloneProjectData(state.savedSnapshot);
    const idx = state.projects.findIndex((p) => p.id === state.activeProject.id);
    if (idx !== -1) state.projects[idx] = store.cloneProjectData(state.activeProject);
    state.dirty = false;
    syncLayoutVisibility();
    renderFilterControls();
    await scanActiveProject();
    setStatus(tr('statusDiscarded'), 'ok');
  }

  async function syncActiveProjectFromDb(force = false) {
    if (!state.activeId || !state.activeProject || state.dirty) return false;
    let projects;
    try { projects = await store.getAllProjects(); } catch (_) { return false; }
    state.projects = projects;
    const updated = projects.find((p) => p.id === state.activeId);
    if (!updated) return false;

    const currentTs = state.activeProject.updatedAt || 0;
    const nextTs = updated.updatedAt || 0;
    if (!force && nextTs <= currentTs) {
      renderProjectSelect();
      return false;
    }

    const liveHandle = state.activeProject.handle || updated.handle;
    state.activeProject.filterConfig = core.cloneFilterConfig(updated.filterConfig);
    state.activeProject.chunkSizeKb = updated.chunkSizeKb || 500;
    state.activeProject.compressText = Boolean(updated.compressText);
    state.activeProject.manualExcluded = Array.isArray(updated.manualExcluded) ? updated.manualExcluded.slice() : [];
    state.activeProject.manualIncluded = Array.isArray(updated.manualIncluded) ? updated.manualIncluded.slice() : [];
    state.activeProject.focusSets = core.normalizeFocusSets(updated.focusSets);
    state.activeProject.lastPackSnapshot = updated.lastPackSnapshot ? Object.assign({}, updated.lastPackSnapshot) : null;
    state.activeProject.updatedAt = nextTs;
    state.activeProject.handle = liveHandle;
    state.savedSnapshot = store.cloneProjectData(state.activeProject);

    markPartsStale();
    renderProjectSelect();
    renderFilterControls();
    await scanActiveProject();
    logEvent('INFO', 'sync.apply', `${state.activeProject.name} (updatedAt=${nextTs})`);
    return true;
  }

  function switchTab(name) {
    state.settingsOpen = false;
    state.helpOpen = false;
    state.activeTab = name;
    syncLayoutVisibility();
  }

  async function renderLogsView() {
    const logs = store.getLogs();
    logsCountBadge.textContent = String(logs.length);
    logsView.textContent = logs.length > 0 ? store.formatLogsText(logs) : tr('logsEmpty');
    logsView.scrollTop = logsView.scrollHeight;
    btnOpenLogsFolder.disabled = state.lastLogDownloadId === null;
    try {
      const dir = await store.getLogDirHandle();
      logDirLabel.textContent = dir && dir.name ? `📁 ${dir.name}/` : 'Downloads/ai-pack/logs/';
    } catch (_) {
      logDirLabel.textContent = 'Downloads/ai-pack/logs/';
    }
  }

  function openSettings() {
    state.globalDraft = core.cloneGlobalSettings(store.getGlobalSettings());
    renderGlobalSettingsControls();
    renderLogsView();
    state.helpOpen = false;
    state.settingsOpen = true;
    syncLayoutVisibility();
  }

  function openHelp() {
    state.settingsOpen = false;
    state.helpOpen = true;
    syncLayoutVisibility();
  }

  tabBtnChat.addEventListener('click', () => switchTab('chat'));
  tabBtnApply.addEventListener('click', () => switchTab('apply'));
  btnOpenHelp.addEventListener('click', () => {
    if (state.helpOpen) { state.helpOpen = false; syncLayoutVisibility(); }
    else openHelp();
  });
  btnCloseHelp.addEventListener('click', () => { state.helpOpen = false; syncLayoutVisibility(); });
  btnOpenSettings.addEventListener('click', () => {
    if (state.settingsOpen) { state.settingsOpen = false; syncLayoutVisibility(); }
    else openSettings();
  });
  btnCloseSettings.addEventListener('click', () => { state.settingsOpen = false; syncLayoutVisibility(); });
  btnToggleSideTree.addEventListener('click', () => { state.sideTreeOpen = !state.sideTreeOpen; syncLayoutVisibility(); });

  btnOpenFull.addEventListener('click', async () => {
    const baseFull = chrome.runtime.getURL('sidepanel.html?full=1');
    const targetUrl = state.activeProject
      ? `${baseFull}&project=${encodeURIComponent(state.activeProject.id)}`
      : baseFull;
    try {
      const tabs = await chrome.tabs.query({ url: `${baseFull}*` });
      if (tabs && tabs.length > 0) {
        const t = tabs[0];
        await chrome.tabs.update(t.id, { active: true, url: targetUrl });
        if (t.windowId !== undefined) await chrome.windows.update(t.windowId, { focused: true });
        return;
      }
    } catch (_) {}
    chrome.tabs.create({ url: targetUrl });
  });

  btnSaveFull.addEventListener('click', async () => {
    await saveExclusionsNow();
    setStatus(tr('statusSaved'), 'ok');
  });

  btnSaveAndClose.addEventListener('click', async () => {
    await saveExclusionsNow();
    await new Promise((resolve) => setTimeout(resolve, 80));
    window.close();
  });

  btnCloseFull.addEventListener('click', () => {
    if (state.dirty && !window.confirm(tr('confirmCloseDirty'))) return;
    window.close();
  });

  btnDiscardChanges.addEventListener('click', discardUnsavedChanges);

  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }

  async function readClipboardText() {
    if (navigator.clipboard && navigator.clipboard.readText) {
      try {
        return await navigator.clipboard.readText();
      } catch (_) {
        // Fall through to execCommand('paste') authorized by clipboardRead permission.
      }
    }
    const ta = document.createElement('textarea');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    try {
      ta.focus();
      const ok = document.execCommand('paste');
      const text = ta.value;
      if (ok || text) return text;
    } finally {
      document.body.removeChild(ta);
    }
    throw new Error('CLIPBOARD_DENIED');
  }

  async function downloadTextFile(filename, content) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    try {
      return await new Promise((resolve, reject) => {
        chrome.downloads.download({ url, filename, conflictAction: 'overwrite', saveAs: false }, (id) => {
          if (chrome.runtime.lastError || !id) {
            reject(new Error((chrome.runtime.lastError && chrome.runtime.lastError.message) || 'Download failed'));
          } else resolve(id);
        });
      });
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
  }

  async function downloadPart(part) {
    const safeProject = core.sanitizeProjectName(state.activeProject ? state.activeProject.name : 'project');
    state.lastDownloadId = await downloadTextFile(`ai-pack/${safeProject}/${part.filename}`, part.content);
    btnShowFolder.disabled = false;
  }

  function collectAllDirs(files) {
    const set = new Set();
    for (const f of files) {
      const parts = f.path.split('/');
      let cur = '';
      for (let i = 0; i < parts.length - 1; i++) {
        cur = cur ? `${cur}/${parts[i]}` : parts[i];
        set.add(cur);
      }
    }
    return Array.from(set);
  }

  async function loadProjectRules(handle) {
    state.projectRulesName = '';
    state.projectRulesText = '';
    for (const name of RULE_FILES) {
      try {
        const fh = await handle.getFileHandle(name);
        const file = await fh.getFile();
        const text = await file.text();
        if (text && text.trim()) {
          state.projectRulesName = name;
          state.projectRulesText = text.slice(0, 6000);
          break;
        }
      } catch (_) {}
    }
    applyPromptModeUI();
  }

  async function scanActiveProject({ allowRequest = false } = {}) {
    if (!state.activeProject || !state.activeProject.handle) return { ok: false, reason: 'no-project' };
    const allowed = await ensureHandlePermission('read', allowRequest);
    if (!allowed) {
      renderFileTree();
      updateStats();
      syncLayoutVisibility();
      return { ok: false, reason: 'permission' };
    }

    const mySeq = ++scanSeq;
    try {
      const scanned = await store.scanDirectoryHandle(state.activeProject);
      if (mySeq !== scanSeq) return { ok: false, reason: 'stale' };

      state.allFiles = scanned;
      state.fileMap = new Map(scanned.map((f) => [f.path, f]));
      state.allDirsList = collectAllDirs(scanned);

      if (!state.dirsInitialized) {
        state.dirsInitialized = true;
        for (const f of scanned) {
          const idx = f.path.indexOf('/');
          if (idx !== -1) state.expandedDirs.add(f.path.slice(0, idx));
        }
      } else {
        const validDirs = new Set(state.allDirsList);
        for (const d of Array.from(state.expandedDirs)) {
          if (!validDirs.has(d)) state.expandedDirs.delete(d);
        }
      }

      await loadProjectRules(state.activeProject.handle);
      renderFileTree();
      updateStats();
      syncLayoutVisibility();
      logEvent('INFO', 'scan.done', `${state.activeProject.name}: ${scanned.length}`);
      return { ok: true, count: scanned.length };
    } catch (err) {
      if (err && err.name === 'NotAllowedError') {
        state.hasPermission = false;
        permBanner.classList.remove('hidden');
        renderFileTree();
        updateStats();
        syncLayoutVisibility();
        logEvent('ERROR', 'scan.error', `NotAllowedError: ${err.message}`);
        return { ok: false, reason: 'permission' };
      }
      logEvent('ERROR', 'scan.error', err && err.message ? err.message : String(err));
      setStatus(err.message, 'err');
      return { ok: false, reason: 'error', error: err };
    }
  }

  async function readFileAtPath(rootHandle, relPath) {
    if (core.isHardSecret(relPath)) throw new Error(`Protected path: ${relPath}`);
    const parts = relPath.split('/');
    let dir = rootHandle;
    for (let i = 0; i < parts.length - 1; i++) {
      try { dir = await dir.getDirectoryHandle(parts[i]); }
      catch (_) { return { exists: false, content: '' }; }
    }
    try {
      const fh = await dir.getFileHandle(parts[parts.length - 1]);
      const file = await fh.getFile();
      return { exists: true, content: await file.text() };
    } catch (_) {
      return { exists: false, content: '' };
    }
  }

  async function writeFileAtPath(rootHandle, relPath, content) {
    if (core.isHardSecret(relPath)) throw new Error(`Protected path: ${relPath}`);
    const parts = relPath.split('/');
    let dir = rootHandle;
    for (let i = 0; i < parts.length - 1; i++) {
      dir = await dir.getDirectoryHandle(parts[i], { create: true });
    }
    const fh = await dir.getFileHandle(parts[parts.length - 1], { create: true });
    const writable = await fh.createWritable();
    await writable.write(content);
    await writable.close();
  }

  async function deleteFileAtPath(rootHandle, relPath) {
    if (core.isHardSecret(relPath)) throw new Error(`Protected path: ${relPath}`);
    const parts = relPath.split('/');
    let dir = rootHandle;
    for (let i = 0; i < parts.length - 1; i++) {
      try { dir = await dir.getDirectoryHandle(parts[i]); }
      catch (_) { return; }
    }
    try { await dir.removeEntry(parts[parts.length - 1]); } catch (_) {}
  }

  // --- Preview / Full Diff modal ---
  async function openPreview(fileInfo) {
    if (fileInfo.hardBlocked) {
      setStatus(fileInfo.path, 'warn');
      return;
    }
    try {
      const file = await fileInfo.handle.getFile();
      const text = await file.text();
      const lines = text.replace(/\r\n/g, '\n').split('\n');
      previewTitle.textContent = fileInfo.path;
      previewMeta.textContent = `${lines.length} lines · ${core.formatSize(file.size)}`;
      previewBody.innerHTML = '';
      const frag = document.createDocumentFragment();
      const maxLines = Math.min(lines.length, 3000);
      for (let i = 0; i < maxLines; i++) {
        const r = document.createElement('div');
        r.className = 'preview-line';
        const ln = document.createElement('span');
        ln.className = 'ln';
        ln.textContent = String(i + 1);
        const tx = document.createElement('span');
        tx.textContent = lines[i];
        r.appendChild(ln);
        r.appendChild(tx);
        frag.appendChild(r);
      }
      previewBody.appendChild(frag);
      previewModal.classList.remove('hidden');
    } catch (err) {
      if (err && err.name === 'NotAllowedError') {
        state.hasPermission = false;
        permBanner.classList.remove('hidden');
        syncLayoutVisibility();
      }
      logEvent('ERROR', 'preview.error', `${fileInfo.path}: ${err.message}`);
      setStatus(err.message, 'err');
    }
  }

  function openDiffModal(op) {
    const stats = core.countDiffStats(op.diffRows);
    previewTitle.textContent = op.action === 'rename' ? `${op.path} → ${op.toPath}` : op.path;
    previewMeta.textContent = `+${stats.added} / -${stats.deleted}`;
    previewBody.innerHTML = '';
    const frag = document.createDocumentFragment();
    for (const row of op.diffRows) {
      const d = document.createElement('div');
      d.className = `diff-modal-row ${row.type}`;
      const oLn = document.createElement('span');
      oLn.className = 'ln';
      oLn.textContent = row.oldLine != null ? String(row.oldLine) : '';
      const nLn = document.createElement('span');
      nLn.className = 'ln';
      nLn.textContent = row.newLine != null ? String(row.newLine) : '';
      const sign = document.createElement('span');
      sign.className = 'diff-sign';
      sign.textContent = row.type === 'add' ? '+' : (row.type === 'del' ? '-' : '');
      const tx = document.createElement('span');
      tx.textContent = row.line;
      d.appendChild(oLn);
      d.appendChild(nLn);
      d.appendChild(sign);
      d.appendChild(tx);
      frag.appendChild(d);
    }
    previewBody.appendChild(frag);
    previewModal.classList.remove('hidden');
  }

  btnPreviewClose.addEventListener('click', () => previewModal.classList.add('hidden'));
  previewModal.addEventListener('click', (e) => { if (e.target === previewModal) previewModal.classList.add('hidden'); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!previewModal.classList.contains('hidden')) previewModal.classList.add('hidden');
    else if (!focusSaveRow.classList.contains('hidden')) focusSaveRow.classList.add('hidden');
    else if (state.helpOpen) { state.helpOpen = false; syncLayoutVisibility(); }
    else if (state.settingsOpen) { state.settingsOpen = false; syncLayoutVisibility(); }
  });

  // --- Rules helpers ---
  function addRuleToConfig(filterConfig, rawInput) {
    const parsed = core.parseExclusionRule(rawInput);
    if (!parsed) return false;
    const key = parsed.kind === 'dir' ? 'customDirs' : (parsed.kind === 'ext' ? 'customExts' : 'customFiles');
    if (!Array.isArray(filterConfig[key])) filterConfig[key] = [];
    if (!filterConfig[key].includes(parsed.value)) {
      filterConfig[key].push(parsed.value);
      return true;
    }
    return false;
  }

  function renderUnifiedRules(container, filterConfig, onChanged) {
    container.innerHTML = '';
    const cfg = core.cloneFilterConfig(filterConfig);
    const items = [
      ...cfg.customDirs.map((v) => ({ kind: 'customDirs', value: v, label: `📁 ${v}/` })),
      ...cfg.customExts.map((v) => ({ kind: 'customExts', value: v, label: `*${v}` })),
      ...cfg.customFiles.map((v) => ({ kind: 'customFiles', value: v, label: v }))
    ];
    for (const item of items) {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = item.label;
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.textContent = '×';
      rm.title = `× ${item.label}`;
      rm.addEventListener('click', () => {
        filterConfig[item.kind] = filterConfig[item.kind].filter((x) => x !== item.value);
        onChanged();
      });
      chip.appendChild(rm);
      container.appendChild(chip);
    }
  }

  // --- Render UI ---
  function renderProjectSelect() {
    projectSelect.innerHTML = '';
    if (state.projects.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = tr('noProjectsOption');
      projectSelect.appendChild(opt);
    } else {
      for (const p of state.projects) {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.name;
        projectSelect.appendChild(opt);
      }
      projectSelect.value = state.activeId;
    }
    syncLayoutVisibility();
  }

  function renderGlobalSettingsControls() {
    if (!state.globalDraft) state.globalDraft = core.cloneGlobalSettings(store.getGlobalSettings());
    const g = state.globalDraft;
    const cfg = g.filterConfig;

    gSize500.classList.toggle('active', g.chunkSizeKb === 500);
    gSize750.classList.toggle('active', g.chunkSizeKb === 750);
    gSize1024.classList.toggle('active', g.chunkSizeKb === 1024);
    gChkCompress.checked = Boolean(g.compressText);
    gChkRedactSecrets.checked = g.redactSecrets !== false;

    gPresetBuildDirs.checked = cfg.presets.buildDirs;
    gPresetLockfiles.checked = cfg.presets.lockfiles;
    gPresetLogs.checked = cfg.presets.logs;
    gPresetTests.checked = cfg.presets.tests;
    gPresetDocs.checked = cfg.presets.docs;
    gPresetGitignore.checked = cfg.respectGitignore;

    renderUnifiedRules(gCustomRulesList, cfg, () => renderGlobalSettingsControls());
  }

  function renderFilterControls() {
    const cfg = state.activeProject ? core.cloneFilterConfig(state.activeProject.filterConfig) : core.cloneFilterConfig(null);
    presetBuildDirs.checked = cfg.presets.buildDirs;
    presetLockfiles.checked = cfg.presets.lockfiles;
    presetLogs.checked = cfg.presets.logs;
    presetTests.checked = cfg.presets.tests;
    presetDocs.checked = cfg.presets.docs;
    presetGitignore.checked = cfg.respectGitignore;

    if (state.activeProject) {
      renderUnifiedRules(customRulesList, state.activeProject.filterConfig, async () => {
        await persistChange();
        renderFilterControls();
        await scanActiveProject();
      });
    } else customRulesList.innerHTML = '';

    const kb = state.activeProject ? (state.activeProject.chunkSizeKb || 500) : 500;
    size500.classList.toggle('active', kb === 500);
    size750.classList.toggle('active', kb === 750);
    size1024.classList.toggle('active', kb === 1024);
    chkCompress.checked = Boolean(state.activeProject && state.activeProject.compressText);
    renderFocusSets();
  }

  function renderFocusSets() {
    const sets = state.activeProject ? core.normalizeFocusSets(state.activeProject.focusSets) : [];
    if (state.activeProject) state.activeProject.focusSets = sets;
    if (state.activeFocusSetId && !sets.some((s) => s.id === state.activeFocusSetId)) {
      state.activeFocusSetId = '';
    }

    focusSetSelect.innerHTML = '';
    const defOpt = document.createElement('option');
    defOpt.value = '';
    defOpt.textContent = tr('focusSetDefault');
    focusSetSelect.appendChild(defOpt);
    for (const fsItem of sets) {
      const opt = document.createElement('option');
      opt.value = fsItem.id;
      opt.textContent = `${fsItem.name} (${fsItem.paths.length})`;
      if (fsItem.id === state.activeFocusSetId) opt.selected = true;
      focusSetSelect.appendChild(opt);
    }
    focusSetSelect.disabled = !state.activeProject;
    btnToggleFocusSave.disabled = !state.activeProject || !state.hasPermission;
    btnDeleteFocusSet.disabled = !state.activeProject || !state.activeFocusSetId;

    quickFocusBar.innerHTML = '';
    if (!state.activeProject || sets.length === 0) {
      quickFocusBar.classList.add('hidden');
      return;
    }
    quickFocusBar.classList.remove('hidden');

    const allPill = document.createElement('button');
    allPill.type = 'button';
    allPill.className = state.activeFocusSetId ? 'focus-pill' : 'focus-pill active';
    allPill.textContent = tr('focusSetAllBtn');
    allPill.title = tr('focusSetAllTitle');
    allPill.addEventListener('click', async () => {
      state.activeFocusSetId = '';
      state.activeProject.manualExcluded = [];
      state.activeProject.manualIncluded = [];
      await persistChange();
      renderFocusSets();
      renderFileTree();
      updateStats();
      setStatus(tr('statusOverridesReset'), 'ok');
    });
    quickFocusBar.appendChild(allPill);

    for (const fsItem of sets) {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = fsItem.id === state.activeFocusSetId ? 'focus-pill active' : 'focus-pill';
      pill.textContent = `${fsItem.name} (${fsItem.paths.length})`;
      pill.title = tr('focusSetSelectTitle');
      pill.addEventListener('click', () => applyFocusSetById(fsItem.id));
      quickFocusBar.appendChild(pill);
    }
  }

  async function applyFocusSetById(setId) {
    if (!state.activeProject) return;
    if (!setId) {
      state.activeFocusSetId = '';
      renderFocusSets();
      return;
    }
    const sets = core.normalizeFocusSets(state.activeProject.focusSets);
    const target = sets.find((s) => s.id === setId);
    if (!target) return;
    const res = store.applyFocusSetSelection(state.activeProject, state.allFiles, state.fileMap, target.paths);
    state.activeFocusSetId = target.id;
    await persistChange();
    renderFocusSets();
    renderFileTree();
    updateStats();
    setStatus(tr('statusFocusApplied', { name: target.name, n: res.matchedCount }), res.missingCount > 0 ? 'warn' : 'ok');
  }

  function updateStats() {
    if (!state.activeProject) {
      packStats.textContent = '0/0 · 0 B';
      treeStats.textContent = '0/0 · 0 B';
      filterAll.textContent = tr('filterAll');
      filterIncluded.textContent = tr('filterIncluded');
      filterExcluded.textContent = tr('filterExcluded');
      btnGenerateParts.disabled = true;
      btnGenerateDelta.classList.add('hidden');
      state.deltaPaths = [];
      return;
    }
    const sel = store.getSelectedSet(state.activeProject, state.allFiles);
    const total = state.allFiles.length;
    const excCount = total - sel.size;
    let bytes = 0;
    for (const p of sel) {
      const f = state.fileMap.get(p);
      if (f) bytes += f.size;
    }
    const locale = state.uiPrefs.lang === 'en' ? 'en-US' : (state.uiPrefs.lang === 'uk' ? 'uk-UA' : 'ru-RU');
    const toks = core.estimateTokens(bytes).toLocaleString(locale);
    const txt = tr('statsFormat', { sel: sel.size, total, size: core.formatSize(bytes), toks });
    packStats.textContent = txt;
    treeStats.textContent = txt;
    filterAll.textContent = `${tr('filterAll')} (${total})`;
    filterIncluded.textContent = `${tr('filterIncluded')} (${sel.size})`;
    filterExcluded.textContent = `${tr('filterExcluded')} (${excCount})`;
    btnGenerateParts.disabled = !state.hasPermission || sel.size === 0;

    state.deltaPaths = core.computeDeltaPaths(state.allFiles, sel, state.activeProject.lastPackSnapshot);
    const showDelta = state.hasPermission && state.deltaPaths.length > 0 && state.deltaPaths.length < sel.size;
    btnGenerateDelta.classList.toggle('hidden', !showDelta);
    if (showDelta) btnGenerateDelta.textContent = tr('deltaBtn', { n: state.deltaPaths.length });
  }

  function getVisibleFiles() {
    if (!state.activeProject) return [];
    const selected = store.getSelectedSet(state.activeProject, state.allFiles);
    const q = fileFilterInput.value.trim().toLowerCase();
    let list = state.allFiles.filter((f) => {
      if (q && !f.path.toLowerCase().includes(q)) return false;
      if (state.viewFilter === 'included') return selected.has(f.path);
      if (state.viewFilter === 'excluded') return !selected.has(f.path);
      return true;
    });
    if (state.viewFilter === 'heavy') list = list.slice().sort((a, b) => b.size - a.size);
    return list;
  }

  function setViewFilter(mode) {
    state.viewFilter = mode;
    filterAll.classList.toggle('active', mode === 'all');
    filterIncluded.classList.toggle('active', mode === 'included');
    filterExcluded.classList.toggle('active', mode === 'excluded');
    filterHeavy.classList.toggle('active', mode === 'heavy');
    renderFileTree();
  }

  function updateExpandButtonLabel() {
    const hasExpanded = state.expandedDirs.size > 0;
    btnToggleExpand.disabled = state.allDirsList.length === 0;
    btnToggleExpand.textContent = hasExpanded ? '▸' : '▾';
    btnToggleExpand.title = hasExpanded ? tr('collapseAllTitle') : tr('expandAllTitle');
  }

  function buildTree(files) {
    const root = { dirs: new Map(), files: [], selectablePaths: [], allCount: 0, totalBytes: 0 };
    for (const f of files) {
      const parts = f.path.split('/');
      let node = root;
      node.allCount++;
      node.totalBytes += f.size;
      if (!f.hardBlocked) node.selectablePaths.push(f.path);
      for (let i = 0; i < parts.length - 1; i++) {
        const seg = parts[i];
        const dirPath = node.path ? `${node.path}/${seg}` : seg;
        let child = node.dirs.get(seg);
        if (!child) {
          child = { name: seg, path: dirPath, dirs: new Map(), files: [], selectablePaths: [], allCount: 0, totalBytes: 0 };
          node.dirs.set(seg, child);
        }
        node = child;
        node.allCount++;
        node.totalBytes += f.size;
        if (!f.hardBlocked) node.selectablePaths.push(f.path);
      }
      node.files.push({ file: f, name: parts[parts.length - 1] });
    }
    return root;
  }

  function renderFileRow(f, labelText, indentPx, selected) {
    const isSel = selected.has(f.path);
    const row = document.createElement('div');
    row.className = 'tree-row';
    if (f.hardBlocked) row.classList.add('hard-blocked');
    else if (!isSel) row.classList.add('excluded');
    row.style.paddingLeft = `${indentPx}px`;
    row.title = f.hardBlocked ? `${f.path} (${f.reason})` : f.path;

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.disabled = f.hardBlocked;
    cb.checked = isSel;
    const toggleFile = async (checked) => {
      store.setFileSelectedOverride(state.activeProject, state.fileMap, f.path, checked);
      await persistChange();
      renderFileTree();
      updateStats();
    };
    cb.addEventListener('change', () => toggleFile(cb.checked));

    const name = document.createElement('span');
    name.className = 'tree-name';
    name.textContent = labelText;
    name.addEventListener('click', () => { if (!f.hardBlocked) toggleFile(!cb.checked); });

    row.appendChild(cb);
    row.appendChild(name);

    const badgeText = f.hardBlocked
      ? i18n.localizeReason(f.reason || 'Bin', state.uiPrefs.lang)
      : (!isSel ? (f.defaultExcluded ? i18n.localizeReason(f.reason, state.uiPrefs.lang) : tr('reasonManual')) : '');
    if (badgeText) {
      const b = document.createElement('span');
      b.className = f.hardBlocked ? 'reason-badge hard' : 'reason-badge soft';
      b.textContent = badgeText;
      row.appendChild(b);
    }

    const size = document.createElement('span');
    size.className = 'tree-size';
    size.textContent = core.formatSize(f.size);
    row.appendChild(size);

    if (!f.hardBlocked) {
      const pv = document.createElement('button');
      pv.type = 'button';
      pv.className = 'mini-icon';
      pv.textContent = '👁';
      pv.title = tr('previewFileTitle');
      pv.addEventListener('click', () => openPreview(f));
      row.appendChild(pv);
    }
    return row;
  }

  function renderFileTree() {
    fileTree.innerHTML = '';
    updateExpandButtonLabel();
    if (!state.activeProject) {
      fileTree.innerHTML = `<div class="muted small" style="padding: 8px;">${tr('noProjectSelected')}</div>`;
      return;
    }
    if (!state.hasPermission) {
      fileTree.innerHTML = `<div class="muted small" style="padding: 8px;">${tr('grantAccessTreeHint')}</div>`;
      return;
    }
    const visible = getVisibleFiles();
    if (visible.length === 0) {
      fileTree.innerHTML = `<div class="muted small" style="padding: 8px;">${tr('noFiles')}</div>`;
      return;
    }

    const selected = store.getSelectedSet(state.activeProject, state.allFiles);
    const frag = document.createDocumentFragment();

    if (state.viewFilter === 'heavy') {
      for (const f of visible.slice(0, 300)) frag.appendChild(renderFileRow(f, f.path, 5, selected));
      fileTree.appendChild(frag);
      return;
    }

    const forceExpand = Boolean(fileFilterInput.value.trim());

    function draw(node, depth) {
      const dirs = Array.from(node.dirs.values()).sort((a, b) => a.name.localeCompare(b.name));
      for (const dir of dirs) {
        const selCount = dir.selectablePaths.filter((p) => selected.has(p)).length;
        const totSel = dir.selectablePaths.length;
        const expanded = forceExpand || state.expandedDirs.has(dir.path);

        const row = document.createElement('div');
        row.className = 'tree-row';
        row.style.paddingLeft = `${depth * 11 + 2}px`;

        const toggle = document.createElement('span');
        toggle.className = 'tree-toggle';
        toggle.textContent = expanded ? '▾' : '▸';
        toggle.title = expanded ? tr('collapseAllTitle') : tr('expandAllTitle');
        toggle.addEventListener('click', () => {
          if (state.expandedDirs.has(dir.path)) state.expandedDirs.delete(dir.path);
          else state.expandedDirs.add(dir.path);
          renderFileTree();
        });

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.disabled = totSel === 0;
        cb.checked = totSel > 0 && selCount === totSel;
        cb.indeterminate = selCount > 0 && selCount < totSel;
        cb.title = `${dir.path}/`;
        cb.addEventListener('change', async () => {
          for (const p of dir.selectablePaths) store.setFileSelectedOverride(state.activeProject, state.fileMap, p, cb.checked);
          await persistChange();
          renderFileTree();
          updateStats();
        });

        const name = document.createElement('span');
        name.className = 'tree-name tree-dir';
        name.textContent = dir.name;
        name.title = `${dir.path}/ (${selCount}/${dir.allCount} · ${core.formatSize(dir.totalBytes)})`;
        name.addEventListener('click', () => {
          if (state.expandedDirs.has(dir.path)) state.expandedDirs.delete(dir.path);
          else state.expandedDirs.add(dir.path);
          renderFileTree();
        });

        const count = document.createElement('span');
        count.className = 'tree-size';
        const baseCount = selCount > 0 ? `${selCount}/${dir.allCount}` : `${dir.allCount}`;
        count.textContent = isFullMode ? `${baseCount} · ${core.formatSize(dir.totalBytes)}` : baseCount;

        const exclDirBtn = document.createElement('button');
        exclDirBtn.type = 'button';
        exclDirBtn.className = 'mini-icon';
        exclDirBtn.textContent = '🚫';
        exclDirBtn.title = tr('excludeDirTitle', { dir: dir.path });
        exclDirBtn.addEventListener('click', async () => {
          if (!state.activeProject.filterConfig.customDirs.includes(dir.path)) {
            state.activeProject.filterConfig.customDirs.push(dir.path);
            await persistChange();
            renderFilterControls();
            await scanActiveProject();
          }
        });

        row.appendChild(toggle);
        row.appendChild(cb);
        row.appendChild(name);
        row.appendChild(count);
        row.appendChild(exclDirBtn);
        frag.appendChild(row);
        if (expanded) draw(dir, depth + 1);
      }
      const files = node.files.slice().sort((a, b) => a.name.localeCompare(b.name));
      for (const item of files) frag.appendChild(renderFileRow(item.file, item.name, depth * 11 + 15, selected));
    }

    draw(buildTree(visible), 0);
    fileTree.appendChild(frag);
  }

  function renderParts() {
    if (state.parts.length === 0) {
      partsArea.classList.add('hidden');
      partsStaleBadge.classList.add('hidden');
      return;
    }
    partsArea.classList.remove('hidden');
    partsStaleBadge.classList.toggle('hidden', !state.partsStale);
    const totalBytes = state.parts.reduce((s, p) => s + p.bytes, 0);
    partsSummary.textContent = `${state.parts.length} × · ${core.formatSize(totalBytes)}`;

    partsList.innerHTML = '';
    for (const part of state.parts) {
      const card = document.createElement('div');
      card.className = 'part-card';
      card.draggable = !isFullMode;
      card.title = part.filename;

      if (!isFullMode) {
        card.addEventListener('dragstart', (e) => {
          card.classList.add('dragging');
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'copy';
            e.dataTransfer.setData('text/x-ai-packer-id', part.dragId);
            e.dataTransfer.setData('text/plain', `__AI_PACKER_DRAG__:${part.dragId}`);
          }
        });
        card.addEventListener('dragend', () => card.classList.remove('dragging'));
      }

      const grip = document.createElement('span');
      grip.className = 'drag-handle';
      grip.textContent = '⠿';

      const name = document.createElement('span');
      name.className = 'part-name';
      name.textContent = part.filename;
      name.title = `${part.filename} (${part.fileCount})`;

      const meta = document.createElement('span');
      meta.className = 'part-meta';
      meta.textContent = core.formatSize(part.bytes);

      const attachBtn = document.createElement('button');
      attachBtn.type = 'button';
      attachBtn.className = 'mini-icon';
      attachBtn.textContent = '📎';
      attachBtn.title = tr('attachAllTitle');
      attachBtn.addEventListener('click', () => attachPartsToActiveTab([part]));

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'mini-icon';
      copyBtn.textContent = '📋';
      copyBtn.title = tr('copyPartTitle');
      copyBtn.addEventListener('click', async () => {
        await copyText(part.content);
        setStatus(tr('statusCopied', { name: part.filename }), 'ok');
      });

      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'mini-icon';
      dlBtn.textContent = '⬇';
      dlBtn.title = tr('downloadAllTitle');
      dlBtn.addEventListener('click', async () => {
        try {
          await downloadPart(part);
          setStatus(tr('statusSavedFile', { name: part.filename }), 'ok');
        } catch (err) {
          logEvent('ERROR', 'download.part', err.message);
          setStatus(err.message, 'err');
        }
      });

      card.appendChild(grip);
      card.appendChild(name);
      card.appendChild(meta);
      card.appendChild(attachBtn);
      card.appendChild(copyBtn);
      card.appendChild(dlBtn);
      partsList.appendChild(card);
    }
  }

  function updateApplyControls() {
    const validOps = state.parsedOps.filter((o) => o.ok);
    const checkedCnt = validOps.filter((o) => o.checked).length;
    const problemCnt = state.parsedOps.filter((o) => !o.ok || o.risky).length;
    opsSummaryBar.classList.toggle('hidden', state.parsedOps.length === 0 && state.undoStack.length === 0);
    btnCopyFixPrompt.classList.toggle('hidden', problemCnt === 0);
    btnApplyOps.disabled = !state.activeProject || !state.hasPermission || checkedCnt === 0;
    btnApplyOps.textContent = tr('applyBtn', { n: checkedCnt });
    btnUndo.disabled = !state.activeProject || !state.hasPermission || state.undoStack.length === 0;
    btnUndo.textContent = tr('undoBtn', { n: state.undoStack.length });
    chkAllOps.disabled = validOps.length === 0;
    chkAllOps.checked = validOps.length > 0 && checkedCnt === validOps.length;
    chkAllOps.indeterminate = checkedCnt > 0 && checkedCnt < validOps.length;
    tabBtnApply.textContent = state.parsedOps.length > 0 ? `${tr('tabApply')} (${checkedCnt})` : tr('tabApply');
  }

  function renderOps() {
    opsList.innerHTML = '';
    updateApplyControls();

    for (const op of state.parsedOps) {
      const card = document.createElement('div');
      card.className = 'op-card';

      const head = document.createElement('div');
      head.className = 'op-head';

      if (op.ok) {
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = op.checked;
        cb.addEventListener('change', () => { op.checked = cb.checked; updateApplyControls(); });
        head.appendChild(cb);
      }

      const pathSpan = document.createElement('span');
      pathSpan.className = 'op-path';
      pathSpan.textContent = op.action === 'rename' ? `${op.path} → ${op.toPath}` : op.path;
      pathSpan.title = pathSpan.textContent;
      head.appendChild(pathSpan);

      const badge = document.createElement('span');
      if (!op.ok) { badge.className = 'badge err'; badge.textContent = tr('badgeErr'); }
      else if (op.fromMarkdownFallback) { badge.className = 'badge warn'; badge.textContent = tr('badgeMd'); }
      else if (op.risky) { badge.className = 'badge warn'; badge.textContent = tr('badgeTrunc'); }
      else if (op.action === 'delete') { badge.className = 'badge err'; badge.textContent = tr('badgeDel'); }
      else if (op.action === 'rename') { badge.className = 'badge warn'; badge.textContent = tr('badgeRename'); }
      else if (op.isNew) { badge.className = 'badge new'; badge.textContent = tr('badgeNew'); }
      else if (op.action === 'edit') { badge.className = 'badge ok'; badge.textContent = tr('badgePatch'); }
      else { badge.className = 'badge ok'; badge.textContent = tr('badgeFull'); }
      head.appendChild(badge);

      if (op.ok && op.diffRows && op.diffRows.length > 0) {
        const diffBtn = document.createElement('button');
        diffBtn.type = 'button';
        diffBtn.className = 'btn-sm';
        diffBtn.textContent = op.showDiff ? tr('diffHideBtn') : tr('diffBtn');
        diffBtn.title = op.showDiff ? tr('diffHideTitle') : tr('diffShowTitle');
        diffBtn.addEventListener('click', () => { op.showDiff = !op.showDiff; renderOps(); });
        head.appendChild(diffBtn);

        const fullDiffBtn = document.createElement('button');
        fullDiffBtn.type = 'button';
        fullDiffBtn.className = 'mini-icon';
        fullDiffBtn.textContent = tr('diffModalBtn');
        fullDiffBtn.title = tr('diffModalTitle');
        fullDiffBtn.addEventListener('click', () => openDiffModal(op));
        head.appendChild(fullDiffBtn);
      }

      card.appendChild(head);

      if (!op.ok) {
        const e = document.createElement('div');
        e.className = 'op-err';
        e.textContent = op.error;
        card.appendChild(e);
      } else {
        if (op.summary) {
          const m = document.createElement('div');
          m.className = 'op-meta';
          m.textContent = op.summary;
          card.appendChild(m);
        }
        if (op.fromMarkdownFallback) {
          const w = document.createElement('div');
          w.className = 'op-warn';
          w.textContent = tr('mdWarn');
          card.appendChild(w);
        } else if (op.risky && op.riskReasons.length > 0) {
          const w = document.createElement('div');
          w.className = 'op-warn';
          w.textContent = tr('uncheckedPrefix', { reasons: op.riskReasons.join('; ') });
          card.appendChild(w);
        }
        if (op.showDiff && op.diffRows.length > 0) {
          const d = document.createElement('div');
          d.className = 'mini-diff';
          for (const r of op.diffRows) {
            const ln = document.createElement('div');
            ln.className = `diff-ln ${r.type}`;
            ln.textContent = (r.type === 'add' ? '+ ' : r.type === 'del' ? '- ' : '  ') + r.line;
            d.appendChild(ln);
          }
          card.appendChild(d);
        }
      }
      opsList.appendChild(card);
    }
  }

  // --- Project selection & permission ---
  async function selectProject(id) {
    if (id) state.projects = await store.getAllProjects();
    state.activeId = id;
    const found = state.projects.find((p) => p.id === id) || null;
    state.activeProject = found ? store.cloneProjectData(found) : null;
    state.savedSnapshot = found ? store.cloneProjectData(found) : null;
    state.dirty = false;
    state.allFiles = [];
    state.fileMap = new Map();
    state.allDirsList = [];
    state.expandedDirs.clear();
    state.dirsInitialized = false;
    state.activeFocusSetId = '';
    focusSaveRow.classList.add('hidden');
    state.projectRulesName = '';
    state.projectRulesText = '';
    state.parts = [];
    state.partsStale = false;
    state.deltaPaths = [];
    state.parsedOps = [];
    state.undoStack = id ? await store.getUndoStack(id) : [];
    if (statusBar.classList.contains('ok')) statusBar.classList.add('hidden');
    applyPromptModeUI();
    renderParts();
    renderOps();

    try {
      if (state.activeProject) localStorage.setItem(LAST_PROJECT_KEY, state.activeProject.id);
      else localStorage.removeItem(LAST_PROJECT_KEY);
    } catch (_) {}

    if (!state.activeProject) {
      state.hasPermission = false;
      permBanner.classList.add('hidden');
      renderProjectSelect();
      renderFilterControls();
      renderFileTree();
      updateStats();
      return;
    }

    logEvent('INFO', 'project.select', state.activeProject.name);
    try { taskInput.value = localStorage.getItem(TASK_PREFIX + state.activeProject.id) || ''; }
    catch (_) { taskInput.value = ''; }

    await ensureHandlePermission('read', false);
    renderProjectSelect();
    renderFilterControls();
    if (state.hasPermission) await scanActiveProject();
    else { renderFileTree(); updateStats(); }
  }

  async function handleAddProject() {
    try {
      const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
      for (const p of state.projects) {
        try {
          if (p.handle && await p.handle.isSameEntry(handle)) {
            state.settingsOpen = false;
            state.helpOpen = false;
            await selectProject(p.id);
            setStatus(tr('statusAlreadyExists', { name: p.name }), 'ok');
            return;
          }
        } catch (_) {}
      }
      const proj = store.createProjectRecord(handle);
      await store.putProject(proj);
      state.projects.push(proj);
      state.settingsOpen = false;
      state.helpOpen = false;
      logEvent('INFO', 'project.add', proj.name);
      store.notifySync('project-added', proj.id);
      await selectProject(proj.id);
      setStatus(tr('statusAdded', { name: proj.name, n: state.allFiles.length }), 'ok');
    } catch (err) {
      if (err && err.name !== 'AbortError') {
        logEvent('ERROR', 'project.add', err.message);
        setStatus(err.message, 'err');
      }
    }
  }

  btnAddProject.addEventListener('click', handleAddProject);
  btnEmptyAddProject.addEventListener('click', handleAddProject);

  projectSelect.addEventListener('change', () => {
    if (isFullMode && state.dirty && !window.confirm(tr('confirmSwitchDirty'))) {
      projectSelect.value = state.activeId;
      return;
    }
    selectProject(projectSelect.value);
  });

  btnGrantPerm.addEventListener('click', async () => {
    if (!state.activeProject) return;
    try {
      const ok = await ensureHandlePermission('readwrite', true);
      syncLayoutVisibility();
      if (ok) {
        const res = await scanActiveProject();
        if (res.ok) setStatus(tr('statusPermOpened', { n: res.count }), 'ok');
      } else setStatus(tr('statusPermDenied'), 'warn');
    } catch (err) {
      logEvent('ERROR', 'perm.request', err.message);
      setStatus(err.message, 'err');
    }
  });

  btnRescan.addEventListener('click', async () => {
    if (!state.activeProject) return;
    btnRescan.disabled = true;
    try {
      if (!isFullMode || !state.dirty) {
        const projects = await store.getAllProjects();
        state.projects = projects;
        const latest = projects.find((p) => p.id === state.activeId);
        if (latest) {
          const liveHandle = state.activeProject.handle || latest.handle;
          state.activeProject.filterConfig = core.cloneFilterConfig(latest.filterConfig);
          state.activeProject.chunkSizeKb = latest.chunkSizeKb || 500;
          state.activeProject.compressText = Boolean(latest.compressText);
          state.activeProject.manualExcluded = Array.isArray(latest.manualExcluded) ? latest.manualExcluded.slice() : [];
          state.activeProject.manualIncluded = Array.isArray(latest.manualIncluded) ? latest.manualIncluded.slice() : [];
          state.activeProject.lastPackSnapshot = latest.lastPackSnapshot ? Object.assign({}, latest.lastPackSnapshot) : null;
          state.activeProject.updatedAt = latest.updatedAt || 0;
          state.activeProject.handle = liveHandle;
          state.savedSnapshot = store.cloneProjectData(state.activeProject);
          renderFilterControls();
        }
      }
      const res = await scanActiveProject({ allowRequest: true });
      if (res.ok) {
        markPartsStale();
        setStatus(tr('statusRefreshed', { n: res.count }), 'ok');
      } else if (res.reason === 'permission') {
        setStatus(tr('statusNoPerm'), 'warn');
      }
    } catch (err) {
      logEvent('ERROR', 'refresh.error', err.message);
      setStatus(err.message, 'err');
    } finally {
      syncLayoutVisibility();
    }
  });

  btnRemoveProject.addEventListener('click', async () => {
    if (!state.activeProject) return;
    const name = state.activeProject.name;
    if (!window.confirm(tr('confirmRemove', { name }))) return;
    const id = state.activeProject.id;
    await store.deleteProject(id);
    state.projects = state.projects.filter((p) => p.id !== id);
    logEvent('INFO', 'project.remove', name);
    store.notifySync('project-removed', id);
    await selectProject(state.projects[0] ? state.projects[0].id : '');
    setStatus(tr('statusRemoved', { name }), 'ok');
  });

  async function handleResetProject() {
    if (!state.activeProject) return;
    if (!window.confirm(tr('confirmResetProject', { name: state.activeProject.name }))) return;

    let deletedIgnore = false;
    if (state.hasPermission && state.activeProject.handle) {
      let hasIgnoreFile = false;
      try { await state.activeProject.handle.getFileHandle('.aipackignore'); hasIgnoreFile = true; } catch (_) {}
      if (hasIgnoreFile && window.confirm(tr('confirmDeleteIgnore'))) {
        try {
          await deleteFileAtPath(state.activeProject.handle, '.aipackignore');
          deletedIgnore = true;
        } catch (err) {
          logEvent('ERROR', 'reset.aipackignore', err.message);
          setStatus(err.message, 'warn');
        }
      }
    }

    await store.resetProjectSettings(state.activeProject);
    state.undoStack = [];
    const idx = state.projects.findIndex((p) => p.id === state.activeProject.id);
    if (idx !== -1) state.projects[idx] = store.cloneProjectData(state.activeProject);
    state.savedSnapshot = store.cloneProjectData(state.activeProject);
    state.dirty = false;
    markPartsStale();
    renderOps();
    syncLayoutVisibility();
    renderFilterControls();
    await scanActiveProject();
    logEvent('INFO', 'reset.project', state.activeProject.name);
    setStatus(tr('statusResetProject', { name: state.activeProject.name, extra: deletedIgnore ? ' (.aipackignore)' : '' }), 'ok');
  }

  async function handleFactoryReset() {
    if (!window.confirm(tr('confirmFactoryReset'))) return;
    await store.factoryResetAll();
    state.projects = [];
    state.globalDraft = core.cloneGlobalSettings(core.DEFAULT_GLOBAL_SETTINGS);
    state.settingsOpen = false;
    state.helpOpen = false;
    renderGlobalSettingsControls();
    renderLogsView();
    await selectProject('');
    logEvent('WARN', 'reset.factory', 'Factory reset');
    setStatus(tr('statusFactoryReset'), 'ok');
  }

  btnResetProject.addEventListener('click', handleResetProject);
  btnSettingsResetProject.addEventListener('click', handleResetProject);
  btnSettingsFactoryReset.addEventListener('click', handleFactoryReset);

  // --- Theme & language ---
  function setTheme(theme) {
    state.uiPrefs = store.saveUiPrefs({ theme });
    applyTheme(state.uiPrefs.theme);
  }
  themeAuto.addEventListener('click', () => setTheme('auto'));
  themeLight.addEventListener('click', () => setTheme('light'));
  themeDark.addEventListener('click', () => setTheme('dark'));

  function setLang(lang) {
    state.uiPrefs = store.saveUiPrefs({ lang });
    applyLanguage(state.uiPrefs.lang);
  }
  langEn.addEventListener('click', () => setLang('en'));
  langUk.addEventListener('click', () => setLang('uk'));
  langRu.addEventListener('click', () => setLang('ru'));

  // --- Prompt mode pills ---
  function setPromptMode(mode) {
    state.promptMode = mode;
    applyPromptModeUI();
  }
  modeFeature.addEventListener('click', () => setPromptMode('feature'));
  modeBugfix.addEventListener('click', () => setPromptMode('bugfix'));
  modeReview.addEventListener('click', () => setPromptMode('review'));

  // --- Global extension settings ---
  function bindGlobalSize(btn, kb) {
    btn.addEventListener('click', () => {
      if (!state.globalDraft) state.globalDraft = core.cloneGlobalSettings(store.getGlobalSettings());
      state.globalDraft.chunkSizeKb = kb;
      renderGlobalSettingsControls();
    });
  }
  bindGlobalSize(gSize500, 500);
  bindGlobalSize(gSize750, 750);
  bindGlobalSize(gSize1024, 1024);
  gChkCompress.addEventListener('change', () => {
    if (!state.globalDraft) state.globalDraft = core.cloneGlobalSettings(store.getGlobalSettings());
    state.globalDraft.compressText = gChkCompress.checked;
  });
  gChkRedactSecrets.addEventListener('change', () => {
    if (!state.globalDraft) state.globalDraft = core.cloneGlobalSettings(store.getGlobalSettings());
    state.globalDraft.redactSecrets = gChkRedactSecrets.checked;
  });

  function bindGlobalPreset(checkbox, key, isRootField = false) {
    checkbox.addEventListener('change', () => {
      if (!state.globalDraft) state.globalDraft = core.cloneGlobalSettings(store.getGlobalSettings());
      if (isRootField) state.globalDraft.filterConfig[key] = checkbox.checked;
      else state.globalDraft.filterConfig.presets[key] = checkbox.checked;
    });
  }
  bindGlobalPreset(gPresetBuildDirs, 'buildDirs');
  bindGlobalPreset(gPresetLockfiles, 'lockfiles');
  bindGlobalPreset(gPresetLogs, 'logs');
  bindGlobalPreset(gPresetTests, 'tests');
  bindGlobalPreset(gPresetDocs, 'docs');
  bindGlobalPreset(gPresetGitignore, 'respectGitignore', true);

  function addGlobalRule() {
    if (!state.globalDraft) state.globalDraft = core.cloneGlobalSettings(store.getGlobalSettings());
    if (addRuleToConfig(state.globalDraft.filterConfig, gCustomRuleInput.value)) {
      gCustomRuleInput.value = '';
      renderGlobalSettingsControls();
    } else if (gCustomRuleInput.value.trim()) gCustomRuleInput.value = '';
  }
  gBtnAddRule.addEventListener('click', addGlobalRule);
  gCustomRuleInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addGlobalRule(); } });

  btnSaveGlobalSettings.addEventListener('click', () => {
    if (!state.globalDraft) state.globalDraft = core.cloneGlobalSettings(store.getGlobalSettings());
    state.globalDraft = store.saveGlobalSettings(state.globalDraft);
    renderGlobalSettingsControls();
    logEvent('INFO', 'settings.save', `chunk=${state.globalDraft.chunkSizeKb}KB redact=${state.globalDraft.redactSecrets}`);
    setStatus(tr('statusGlobalSaved'), 'ok');
  });

  btnResetGlobalSettings.addEventListener('click', () => {
    if (!window.confirm(tr('confirmResetGlobal'))) return;
    state.globalDraft = store.resetGlobalSettings();
    renderGlobalSettingsControls();
    logEvent('INFO', 'reset.global', 'defaults');
    setStatus(tr('statusGlobalReset'), 'ok');
  });

  // --- Logs controls ---
  btnChooseLogDir.addEventListener('click', async () => {
    try {
      const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
      await store.setLogDirHandle(handle);
      logEvent('INFO', 'logs.dir', handle.name);
      await renderLogsView();
      setStatus(`📁 ${handle.name}/`, 'ok');
    } catch (err) {
      if (err && err.name !== 'AbortError') {
        logEvent('ERROR', 'logs.dir', err.message);
        setStatus(err.message, 'err');
      }
    }
  });

  btnDownloadLogs.addEventListener('click', async () => {
    try {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const text = store.formatLogsText() || `${tr('logsEmpty')}\n`;
      const relPath = `ai-pack/logs/aipack-${stamp}.log`;
      state.lastLogDownloadId = await downloadTextFile(relPath, text);
      btnOpenLogsFolder.disabled = false;
      setStatus(tr('statusLogSaved', { path: relPath }), 'ok');
    } catch (err) {
      logEvent('ERROR', 'logs.download', err.message);
      setStatus(err.message, 'err');
    }
  });

  btnOpenLogsFolder.addEventListener('click', () => { if (state.lastLogDownloadId !== null) chrome.downloads.show(state.lastLogDownloadId); });
  btnCopyLogs.addEventListener('click', async () => { await copyText(store.formatLogsText() || ''); setStatus(tr('statusLogsCopied'), 'ok'); });
  btnClearLogs.addEventListener('click', () => { store.clearLogs(); renderLogsView(); setStatus(tr('statusLogsCleared'), 'ok'); });

  // --- Project filter events ---
  function bindPreset(checkbox, key, isRootField = false) {
    checkbox.addEventListener('change', async () => {
      if (!state.activeProject) return;
      if (isRootField) state.activeProject.filterConfig[key] = checkbox.checked;
      else state.activeProject.filterConfig.presets[key] = checkbox.checked;
      await persistChange();
      await scanActiveProject();
    });
  }
  bindPreset(presetBuildDirs, 'buildDirs');
  bindPreset(presetLockfiles, 'lockfiles');
  bindPreset(presetLogs, 'logs');
  bindPreset(presetTests, 'tests');
  bindPreset(presetDocs, 'docs');
  bindPreset(presetGitignore, 'respectGitignore', true);

  async function addProjectRule() {
    if (!state.activeProject) return;
    if (addRuleToConfig(state.activeProject.filterConfig, customRuleInput.value)) {
      customRuleInput.value = '';
      await persistChange();
      renderFilterControls();
      await scanActiveProject();
    } else if (customRuleInput.value.trim()) customRuleInput.value = '';
  }
  btnAddCustomRule.addEventListener('click', addProjectRule);
  customRuleInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addProjectRule(); } });

  btnExcludeHeavy.addEventListener('click', async () => {
    if (!state.activeProject || !state.hasPermission) return;
    const kb = Math.max(10, Number(heavyKbInput.value) || 100);
    const limitBytes = kb * 1024;
    let count = 0;
    for (const f of state.allFiles) {
      if (!f.hardBlocked && f.size > limitBytes) {
        store.setFileSelectedOverride(state.activeProject, state.fileMap, f.path, false);
        count++;
      }
    }
    await persistChange();
    renderFileTree();
    updateStats();
    setStatus(tr('statusHeavyRemoved', { kb, n: count }), 'ok');
  });

  filterAll.addEventListener('click', () => setViewFilter('all'));
  filterIncluded.addEventListener('click', () => setViewFilter('included'));
  filterExcluded.addEventListener('click', () => setViewFilter('excluded'));
  filterHeavy.addEventListener('click', () => setViewFilter('heavy'));
  fileFilterInput.addEventListener('input', renderFileTree);

  btnSelectVisible.addEventListener('click', async () => {
    if (!state.activeProject) return;
    for (const f of getVisibleFiles()) if (!f.hardBlocked) store.setFileSelectedOverride(state.activeProject, state.fileMap, f.path, true);
    await persistChange();
    renderFileTree();
    updateStats();
  });

  btnClearFiles.addEventListener('click', async () => {
    if (!state.activeProject) return;
    for (const f of getVisibleFiles()) if (!f.hardBlocked) store.setFileSelectedOverride(state.activeProject, state.fileMap, f.path, false);
    await persistChange();
    renderFileTree();
    updateStats();
  });

  btnResetOverrides.addEventListener('click', async () => {
    if (!state.activeProject) return;
    state.activeFocusSetId = '';
    state.activeProject.manualExcluded = [];
    state.activeProject.manualIncluded = [];
    await persistChange();
    renderFocusSets();
    renderFileTree();
    updateStats();
    setStatus(tr('statusOverridesReset'), 'ok');
  });

  focusSetSelect.addEventListener('change', () => applyFocusSetById(focusSetSelect.value));
  btnToggleFocusSave.addEventListener('click', () => {
    const show = focusSaveRow.classList.contains('hidden');
    focusSaveRow.classList.toggle('hidden', !show);
    if (show) {
      focusNameInput.value = '';
      focusNameInput.focus();
    }
  });
  btnCancelFocusSave.addEventListener('click', () => focusSaveRow.classList.add('hidden'));

  async function saveCurrentFocusSet() {
    if (!state.activeProject) return;
    const name = focusNameInput.value.trim().slice(0, 40);
    if (!name) { focusNameInput.focus(); return; }
    const selected = Array.from(store.getSelectedSet(state.activeProject, state.allFiles)).sort();
    if (selected.length === 0) {
      setStatus(tr('statusFocusEmpty'), 'warn');
      return;
    }
    const sets = core.normalizeFocusSets(state.activeProject.focusSets);
    const key = name.toLowerCase();
    const existing = sets.find((s) => s.name.toLowerCase() === key);
    let savedId;
    if (existing) {
      existing.name = name;
      existing.paths = selected;
      savedId = existing.id;
    } else {
      savedId = `fs-${Date.now().toString(36)}`;
      sets.push({ id: savedId, name, paths: selected });
    }
    state.activeProject.focusSets = core.normalizeFocusSets(sets);
    state.activeFocusSetId = savedId;
    focusSaveRow.classList.add('hidden');
    focusNameInput.value = '';
    await persistChange();
    renderFocusSets();
    setStatus(tr('statusFocusSaved', { name, n: selected.length }), 'ok');
  }

  btnConfirmFocusSave.addEventListener('click', saveCurrentFocusSet);
  focusNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); saveCurrentFocusSet(); }
  });

  btnDeleteFocusSet.addEventListener('click', async () => {
    if (!state.activeProject || !state.activeFocusSetId) return;
    const sets = core.normalizeFocusSets(state.activeProject.focusSets);
    const victim = sets.find((s) => s.id === state.activeFocusSetId);
    if (!victim) return;
    state.activeProject.focusSets = sets.filter((s) => s.id !== victim.id);
    state.activeFocusSetId = '';
    await persistChange();
    renderFocusSets();
    setStatus(tr('statusFocusDeleted', { name: victim.name }), 'ok');
  });

  btnToggleExpand.addEventListener('click', () => {
    if (state.expandedDirs.size > 0) state.expandedDirs.clear();
    else for (const d of state.allDirsList) state.expandedDirs.add(d);
    renderFileTree();
  });

  // --- Size & generate (full & delta) ---
  function bindSizeBtn(btn, kb) {
    btn.addEventListener('click', async () => {
      if (!state.activeProject) return;
      state.activeProject.chunkSizeKb = kb;
      await persistChange();
      renderFilterControls();
    });
  }
  bindSizeBtn(size500, 500);
  bindSizeBtn(size750, 750);
  bindSizeBtn(size1024, 1024);

  chkCompress.addEventListener('change', async () => {
    if (!state.activeProject) return;
    state.activeProject.compressText = chkCompress.checked;
    await persistChange();
  });

  async function readSelectedEntries(selectedPaths) {
    const entries = [];
    let skippedBin = 0;
    let missingCount = 0;
    for (const path of selectedPaths) {
      const info = state.fileMap.get(path);
      if (!info || info.hardBlocked || core.isHardBinaryFile(path)) { skippedBin++; continue; }
      let file;
      try { file = await info.handle.getFile(); }
      catch (err) {
        if (err && err.name === 'NotFoundError') { missingCount++; continue; }
        throw err;
      }
      if (!core.isKnownTextFile(path) && await store.isBinaryHandle(file)) { skippedBin++; continue; }
      entries.push({ path, content: await file.text() });
    }
    return { entries, skippedBin, missingCount };
  }

  async function runPack(isDelta) {
    if (!state.activeProject) return;
    const okPerm = await ensureHandlePermission('read', true);
    if (!okPerm) {
      syncLayoutVisibility();
      setStatus(tr('statusNoPerm'), 'warn');
      return;
    }

    const selected = store.getSelectedSet(state.activeProject, state.allFiles);
    const targetPaths = isDelta ? state.deltaPaths.slice().sort() : Array.from(selected).sort();
    if (isDelta && targetPaths.length === 0) {
      setStatus(tr('statusNoDelta'), 'ok');
      return;
    }
    if (targetPaths.length === 0) return;

    try {
      setStatus(tr('statusPacking'), '');
      let readRes;
      try {
        readRes = await readSelectedEntries(targetPaths);
      } catch (err) {
        if (err && err.name === 'NotAllowedError') {
          logEvent('WARN', 'pack.retry', err.message);
          const regranted = await ensureHandlePermission('readwrite', true);
          if (!regranted) {
            syncLayoutVisibility();
            logEvent('ERROR', 'pack.error', 'NotAllowedError');
            setStatus(tr('statusNoPerm'), 'err');
            return;
          }
          const rescanned = await scanActiveProject();
          if (!rescanned.ok) return;
          const freshSelected = store.getSelectedSet(state.activeProject, state.allFiles);
          const freshPaths = isDelta
            ? core.computeDeltaPaths(state.allFiles, freshSelected, state.activeProject.lastPackSnapshot).sort()
            : Array.from(freshSelected).sort();
          readRes = await readSelectedEntries(freshPaths);
        } else throw err;
      }

      const globalCfg = store.getGlobalSettings();
      const maxPartBytes = (state.activeProject.chunkSizeKb || 500) * 1024;
      const packed = core.packProjectToParts(state.activeProject.name, readRes.entries, {
        maxPartBytes,
        compress: Boolean(state.activeProject.compressText),
        redactSecrets: globalCfg.redactSecrets !== false,
        isDelta
      });

      const stamp = Date.now().toString(36);
      state.parts = packed.parts.map((p, idx) => Object.assign({}, p, {
        dragId: `${stamp}-${idx}-${Math.random().toString(36).slice(2, 7)}`
      }));
      state.partsStale = false;

      if (!isDelta) {
        const snapshot = {};
        for (const p of selected) {
          const info = state.fileMap.get(p);
          if (info) snapshot[p] = { size: info.size, lastModified: info.lastModified || 0 };
        }
        state.activeProject.lastPackSnapshot = snapshot;
        await autoSaveActiveProject();
      }

      renderParts();
      if (readRes.missingCount > 0) await scanActiveProject();
      else updateStats();

      const notes = [];
      if (packed.redactedCount > 0) {
        notes.push(tr('statusRedactedNote', { n: packed.redactedCount }));
        logEvent('WARN', 'pack.redact', packed.redactedFiles.map((x) => `${x.path}:${x.count}`).join(', '));
      }
      const totalSkip = readRes.skippedBin + (packed.skippedBinary ? packed.skippedBinary.length : 0);
      if (totalSkip > 0) notes.push(tr('statusSkippedBinNote', { n: totalSkip }));
      if (readRes.missingCount > 0) notes.push(tr('statusMissingNote', { n: readRes.missingCount }));
      const notesStr = notes.length > 0 ? ` (${notes.join(', ')})` : '';
      logEvent('INFO', isDelta ? 'pack.delta' : 'pack.done', `${packed.parts.length}x, ${packed.totalFiles}f, ${core.formatSize(packed.totalBytes)}`);
      setStatus(
        tr(isDelta ? 'statusDeltaPacked' : 'statusPacked', {
          parts: packed.parts.length,
          size: core.formatSize(packed.totalBytes),
          files: packed.totalFiles,
          notes: notesStr
        }),
        readRes.missingCount > 0 || packed.redactedCount > 0 ? 'warn' : 'ok'
      );
    } catch (err) {
      if (err && err.name === 'NotAllowedError') {
        state.hasPermission = false;
        permBanner.classList.remove('hidden');
        syncLayoutVisibility();
      }
      logEvent('ERROR', 'pack.error', err.message);
      setStatus(err.message, 'err');
    }
  }

  btnGenerateParts.addEventListener('click', () => runPack(false));
  btnGenerateDelta.addEventListener('click', () => runPack(true));

  function sendToTab(tabId, files) {
    return new Promise((resolve, reject) => {
      chrome.tabs.sendMessage(tabId, { type: 'ATTACH_FILES', files }, (res) => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve(res);
      });
    });
  }

  const SUPPORTED_CHAT_HOSTS = new Set([
    'gemini.google.com',
    'aistudio.google.com',
    'chatgpt.com',
    'chat.openai.com',
    'claude.ai',
    'chat.deepseek.com'
  ]);

  function isSupportedChatUrl(url) {
    try {
      const u = new URL(url);
      return u.protocol === 'https:' && SUPPORTED_CHAT_HOSTS.has(u.hostname.toLowerCase());
    } catch (_) {
      return false;
    }
  }

  async function attachPartsToActiveTab(partsArray) {
    if (!Array.isArray(partsArray) || partsArray.length === 0) return;
    const files = partsArray.map((p) => ({ filename: p.filename, content: p.content }));
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs && tabs[0];
      if (!tab || !tab.id) { setStatus(tr('statusUnsupportedTab'), 'warn'); return; }
      if (tab.url && !isSupportedChatUrl(tab.url)) {
        logEvent('WARN', 'attach', `unsupported-tab: ${tab.url}`);
        setStatus(tr('statusUnsupportedTab'), 'warn');
        return;
      }
      let res;
      try { res = await sendToTab(tab.id, files); }
      catch (_) {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content-drop.js'] });
        res = await sendToTab(tab.id, files);
      }
      if (res && res.ok) {
        logEvent('INFO', 'attach', `count=${res.count}, method=${res.method}`);
        setStatus(`+${res.count} (${res.method})`, 'ok');
      } else {
        logEvent('WARN', 'attach', (res && res.error) || 'error');
        setStatus((res && res.error) || 'Attach error', 'warn');
      }
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      logEvent('WARN', 'attach', msg);
      if (/Cannot access|Missing host permission|No tab with id|chrome:\/\//i.test(msg)) {
        setStatus(tr('statusUnsupportedTab'), 'warn');
      } else {
        setStatus(msg, 'warn');
      }
    }
  }

  btnAttachAll.addEventListener('click', () => attachPartsToActiveTab(state.parts));
  btnDownloadAll.addEventListener('click', async () => {
    if (state.parts.length === 0) return;
    try {
      for (const part of state.parts) await downloadPart(part);
      setStatus(tr('statusSavedFile', { name: `${state.parts.length} ×` }), 'ok');
    } catch (err) {
      logEvent('ERROR', 'download.all', err.message);
      setStatus(err.message, 'err');
    }
  });
  btnShowFolder.addEventListener('click', () => { if (state.lastDownloadId !== null) chrome.downloads.show(state.lastDownloadId); });

  // --- Prompts ---
  taskInput.addEventListener('input', () => {
    if (!state.activeProject) return;
    try { localStorage.setItem(TASK_PREFIX + state.activeProject.id, taskInput.value); } catch (_) {}
  });
  btnClearTask.addEventListener('click', () => {
    taskInput.value = '';
    if (state.activeProject) {
      try { localStorage.setItem(TASK_PREFIX + state.activeProject.id, ''); } catch (_) {}
    }
  });

  async function copyAndPreviewPrompt(prompt) {
    await copyText(prompt);
    promptPreviewText.textContent = prompt;
    promptPreviewDetails.classList.remove('hidden');
    setStatus(tr('statusPromptCopied'), 'ok');
  }

  btnCopyPlanPrompt.addEventListener('click', () =>
    copyAndPreviewPrompt(core.buildPlanPrompt(taskInput.value, {
      lang: state.uiPrefs.lang,
      mode: state.promptMode,
      projectRules: state.projectRulesText
    }))
  );
  btnCopyFullPrompt.addEventListener('click', () =>
    copyAndPreviewPrompt(core.buildFullFilesPrompt(taskInput.value, {
      lang: state.uiPrefs.lang,
      projectRules: state.projectRulesText
    }))
  );
  btnCopySrPrompt.addEventListener('click', () =>
    copyAndPreviewPrompt(core.buildSearchReplacePrompt(taskInput.value, {
      lang: state.uiPrefs.lang,
      projectRules: state.projectRulesText
    }))
  );

  // --- Tab 2: Parse & Apply ---
  btnClearReply.addEventListener('click', () => {
    replyInput.value = '';
    state.parsedOps = [];
    renderOps();
  });
  replyInput.addEventListener('paste', () => {
    setTimeout(() => { if (replyInput.value.trim()) parseReplyText(); }, 0);
  });
  chkAllOps.addEventListener('change', () => {
    for (const op of state.parsedOps) if (op.ok) op.checked = chkAllOps.checked;
    renderOps();
  });

  btnCopyFixPrompt.addEventListener('click', async () => {
    const failed = state.parsedOps.filter((o) => !o.ok || o.risky);
    if (failed.length === 0) return;
    const prompt = core.buildFixErrorsPrompt(failed, state.uiPrefs.lang);
    await copyText(prompt);
    promptPreviewText.textContent = prompt;
    promptPreviewDetails.classList.remove('hidden');
    setStatus(tr('statusFixPromptCopied', { n: failed.length }), 'ok');
  });

  async function parseReplyText() {
    if (!state.activeProject || !state.hasPermission) {
      setStatus(tr('statusNoPerm'), 'warn');
      return;
    }
    const parsed = core.parseAiResponse(replyInput.value);
    const items = [];

    for (const op of parsed.operations) {
      const cur = await readFileAtPath(state.activeProject.handle, op.path);

      if (op.action === 'delete') {
        if (!cur.exists) items.push({ action: 'delete', path: op.path, ok: false, error: 'File not found' });
        else {
          items.push({
            action: 'delete', path: op.path, ok: true, checked: true,
            origExists: true, origContent: cur.content, newContent: null,
            summary: `${cur.content.split('\n').length} lines`, diffRows: []
          });
        }
        continue;
      }

      if (op.action === 'rename') {
        const dst = await readFileAtPath(state.activeProject.handle, op.toPath);
        if (!cur.exists) { items.push({ action: 'rename', path: op.path, toPath: op.toPath, ok: false, error: 'Source not found' }); continue; }
        if (dst.exists) { items.push({ action: 'rename', path: op.path, toPath: op.toPath, ok: false, error: 'Target already exists' }); continue; }
        let newContent = cur.content;
        if (typeof op.content === 'string') newContent = op.content;
        else if (Array.isArray(op.hunks) && op.hunks.length > 0) {
          const patched = core.applyEditHunks(cur.content, op.hunks, true);
          if (!patched.ok) { items.push({ action: 'rename', path: op.path, toPath: op.toPath, ok: false, error: patched.error }); continue; }
          newContent = patched.newContent;
        }
        const risk = typeof op.content === 'string' ? core.detectTruncationRisk(cur.content, newContent) : { risky: false, reasons: [] };
        const diffRows = core.computeLineDiff(cur.content, newContent, { contextLines: 2 });
        const dStats = core.countDiffStats(diffRows);
        const sum = core.computeLineSummary(cur.content, newContent);
        items.push({
          action: 'rename', path: op.path, toPath: op.toPath, ok: true,
          checked: !risk.risky, risky: risk.risky, riskReasons: risk.reasons,
          origExists: true, origContent: cur.content, newContent,
          summary: `${sum.oldLines} → ${sum.newLines} (+${dStats.added}/-${dStats.deleted})`,
          diffRows, showDiff: false
        });
        continue;
      }

      if (op.action === 'full') {
        const isMd = Boolean(op.fromMarkdownFallback);
        const risk = cur.exists ? core.detectTruncationRisk(cur.content, op.content) : { risky: false, reasons: [] };
        const diffRows = cur.exists ? core.computeLineDiff(cur.content, op.content, { contextLines: 2 }) : [];
        const dStats = core.countDiffStats(diffRows);
        const sum = core.computeLineSummary(cur.exists ? cur.content : '', op.content);
        items.push({
          action: 'full', path: op.path, isNew: !cur.exists, ok: true,
          checked: !risk.risky && !isMd,
          fromMarkdownFallback: isMd,
          risky: risk.risky, riskReasons: risk.reasons,
          origExists: cur.exists, origContent: cur.exists ? cur.content : null, newContent: op.content,
          summary: cur.exists ? `${sum.oldLines} → ${sum.newLines} (+${dStats.added}/-${dStats.deleted})` : `${tr('badgeNew')} (${sum.newLines})`,
          diffRows, showDiff: false
        });
        continue;
      }

      if (op.action === 'edit') {
        const patched = core.applyEditHunks(cur.content, op.hunks, cur.exists);
        if (!patched.ok) items.push({ action: 'edit', path: op.path, ok: false, error: patched.error });
        else {
          const diffRows = cur.exists ? core.computeLineDiff(cur.content, patched.newContent, { contextLines: 2 }) : [];
          const dStats = core.countDiffStats(diffRows);
          const sum = core.computeLineSummary(cur.exists ? cur.content : '', patched.newContent);
          items.push({
            action: 'edit', path: op.path, isNew: patched.isNew, ok: true,
            checked: true, risky: false, riskReasons: [],
            origExists: cur.exists, origContent: cur.exists ? cur.content : null, newContent: patched.newContent,
            summary: cur.exists ? `${sum.oldLines} → ${sum.newLines} (+${dStats.added}/-${dStats.deleted})` : `${tr('badgeNew')} (${sum.newLines})`,
            diffRows, showDiff: false
          });
        }
      }
    }

    state.parsedOps = items;
    renderOps();

    if (items.length === 0) {
      const w = parsed.warnings.length > 0 ? ` (${parsed.warnings.join(' ')})` : '';
      setStatus(`${tr('statusNoChanges')}${w}`, 'warn');
    } else {
      const riskyCnt = items.filter((x) => x.risky || x.fromMarkdownFallback).length;
      const errCnt = items.filter((x) => !x.ok).length;
      const note = parsed.warnings.length > 0 ? ` ${parsed.warnings.join(' ')}` : '';
      setStatus(`${tr('statusParsed', { total: items.length, err: errCnt, risk: riskyCnt })}${note}`, errCnt > 0 || riskyCnt > 0 ? 'warn' : 'ok');
    }
  }

  btnParseReply.addEventListener('click', parseReplyText);
  btnPasteParse.addEventListener('click', async () => {
    try {
      replyInput.value = await readClipboardText();
      await parseReplyText();
    } catch (err) {
      logEvent('WARN', 'clipboard.read', err && err.message ? err.message : 'denied');
      replyInput.focus();
      setStatus(tr('statusClipboardDenied'), 'warn');
    }
  });

  btnApplyOps.addEventListener('click', async () => {
    if (!state.activeProject || !state.hasPermission) return;
    const toApply = state.parsedOps.filter((o) => o.ok && o.checked);
    if (toApply.length === 0) return;

    // Conflict guard: detect files modified on disk since parseReplyText().
    const conflicts = [];
    for (const op of toApply) {
      const now = await readFileAtPath(state.activeProject.handle, op.path);
      const changed = now.exists !== Boolean(op.origExists) || (now.exists && now.content !== op.origContent);
      if (changed) conflicts.push(op.path);
    }
    if (conflicts.length > 0 && !window.confirm(tr('confirmOverwriteConflict', { files: conflicts.join('\n') }))) {
      setStatus(tr('statusConflictAbort'), 'warn');
      return;
    }

    const backup = [];
    const applied = [];
    try {
      for (const op of toApply) {
        if (op.action === 'delete') {
          await deleteFileAtPath(state.activeProject.handle, op.path);
          backup.push({ action: 'delete', path: op.path, prevContent: op.origContent });
          applied.push(op.path);
        } else if (op.action === 'rename') {
          await writeFileAtPath(state.activeProject.handle, op.toPath, op.newContent);
          await deleteFileAtPath(state.activeProject.handle, op.path);
          backup.push({ action: 'rename', path: op.path, toPath: op.toPath, prevContent: op.origContent });
          applied.push(`${op.path} → ${op.toPath}`);
        } else {
          await writeFileAtPath(state.activeProject.handle, op.path, op.newContent);
          backup.push({ action: op.action, path: op.path, prevContent: op.origExists ? op.origContent : null });
          applied.push(op.path);
        }
      }
      state.undoStack.push(backup);
      if (state.undoStack.length > MAX_UNDO_STEPS) state.undoStack.shift();
      await store.saveUndoStack(state.activeProject.id, state.undoStack);
      state.parsedOps = [];
      markPartsStale();
      renderOps();
      await scanActiveProject();
      logEvent('INFO', 'apply.done', applied.join(', '));
      setStatus(tr('statusApplied', { n: applied.length, list: applied.join(', ') }), 'ok');
    } catch (err) {
      if (backup.length > 0) {
        state.undoStack.push(backup);
        await store.saveUndoStack(state.activeProject.id, state.undoStack).catch(() => {});
      }
      renderOps();
      logEvent('ERROR', 'apply.error', err.message);
      setStatus(err.message, 'err');
    }
  });

  btnUndo.addEventListener('click', async () => {
    if (!state.activeProject || !state.hasPermission || state.undoStack.length === 0) return;
    const snap = state.undoStack.pop();
    try {
      for (let i = snap.length - 1; i >= 0; i--) {
        const item = snap[i];
        if (item.action === 'rename') {
          await writeFileAtPath(state.activeProject.handle, item.path, item.prevContent);
          await deleteFileAtPath(state.activeProject.handle, item.toPath);
        } else if (item.prevContent === null) {
          await deleteFileAtPath(state.activeProject.handle, item.path);
        } else {
          await writeFileAtPath(state.activeProject.handle, item.path, item.prevContent);
        }
      }
      await store.saveUndoStack(state.activeProject.id, state.undoStack);
      markPartsStale();
      renderOps();
      await scanActiveProject();
      logEvent('INFO', 'undo.done', `${snap.length}`);
      setStatus(tr('statusUndone', { n: snap.length }), 'ok');
    } catch (err) {
      logEvent('ERROR', 'undo.error', err.message);
      setStatus(err.message, 'err');
    }
  });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || msg.type !== 'GET_PACKED_PART') return false;
    const found = state.parts.find((p) => p.dragId === msg.dragId);
    if (!found) sendResponse({ ok: false, error: 'Part not found' });
    else sendResponse({ ok: true, filename: found.filename, content: found.content });
    return false;
  });

  store.onSync(async (msg) => {
    if (msg.type === 'factory-reset') {
      state.projects = [];
      state.globalDraft = core.cloneGlobalSettings(core.DEFAULT_GLOBAL_SETTINGS);
      state.settingsOpen = false;
      state.helpOpen = false;
      state.uiPrefs = store.getUiPrefs();
      applyTheme(state.uiPrefs.theme);
      applyLanguage(state.uiPrefs.lang);
      renderGlobalSettingsControls();
      renderLogsView();
      await selectProject('');
      setStatus(tr('statusFactoryReset'), 'ok');
      return;
    }
    if (msg.type === 'ui-prefs-updated') {
      state.uiPrefs = store.getUiPrefs();
      applyTheme(state.uiPrefs.theme);
      applyLanguage(state.uiPrefs.lang);
      return;
    }
    if (msg.type === 'global-updated') {
      state.globalDraft = core.cloneGlobalSettings(store.getGlobalSettings());
      if (state.settingsOpen) renderGlobalSettingsControls();
      return;
    }
    if (msg.type === 'logs-updated') {
      if (state.settingsOpen) renderLogsView();
      return;
    }
    if (msg.type === 'project-updated' && msg.projectId === state.activeId) {
      await syncActiveProjectFromDb(true);
      return;
    }

    state.projects = await store.getAllProjects();
    if (state.activeId && state.projects.some((p) => p.id === state.activeId)) renderProjectSelect();
    else if (state.projects.length > 0) await selectProject(state.projects[0].id);
    else await selectProject('');
  });

  window.addEventListener('focus', () => { syncActiveProjectFromDb(false); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncActiveProjectFromDb(false);
  });

  async function init() {
    applyTheme(state.uiPrefs.theme);
    applyLanguage(state.uiPrefs.lang);
    state.projects = await store.getAllProjects();
    const wantedId = params.get('project') || '';
    let lastId = '';
    try { lastId = localStorage.getItem(LAST_PROJECT_KEY) || ''; } catch (_) {}
    const startId = state.projects.some((p) => p.id === wantedId)
      ? wantedId
      : (state.projects.some((p) => p.id === lastId)
        ? lastId
        : (state.projects[0] ? state.projects[0].id : ''));
    logEvent('INFO', 'init', `v${store.getExtensionVersion()} projects=${state.projects.length}`);
    await selectProject(startId);
  }

  init().catch((err) => {
    logEvent('ERROR', 'init.error', err.message);
    setStatus(err.message, 'err');
  });
})();
