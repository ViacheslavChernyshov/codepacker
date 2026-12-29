(function () {
  'use strict';

  const CUSTOM_MIME = 'text/x-ai-packer-id';
  const FALLBACK_PREFIX = '__AI_PACKER_DRAG__:';

  function acceptsTextFile(acceptAttr) {
    if (acceptAttr === null || acceptAttr === undefined) return true;
    const raw = String(acceptAttr).trim().toLowerCase();
    if (!raw) return true;
    const tokens = raw.split(',').map((t) => t.trim()).filter(Boolean);
    if (tokens.length === 0) return true;
    return tokens.some((tok) =>
      tok === '*/*' ||
      tok === 'text/*' ||
      tok === 'text/plain' ||
      tok === '.txt'
    );
  }

  function extractDragId(customMimeVal, plainTextVal) {
    if (typeof customMimeVal === 'string' && customMimeVal.trim()) {
      return customMimeVal.trim();
    }
    if (typeof plainTextVal === 'string' && plainTextVal.startsWith(FALLBACK_PREFIX)) {
      const id = plainTextVal.slice(FALLBACK_PREFIX.length).trim();
      return id || null;
    }
    return null;
  }

  const DIR_OR_ARCHIVE_RE = /(?:webkit)?directory|\bfolder\b|code[-_]?folder|code[-_]?import|\brepo(?:sitory)?\b|\barchive\b|\bzip\b|папк/i;
  const PARENT_DIR_RE = /(?:webkit)?directory|\bfolder\b|code[-_]?folder|code[-_]?import|\brepo(?:sitory)?\b|папк/i;
  const EXPLICIT_TEXT_ACCEPT_RE = /(?:^|,)\s*(?:\.txt|text\/plain|text\/\*)\s*(?:,|$)/i;

  function getAttr(el, name) {
    if (!el || typeof el.getAttribute !== 'function') return null;
    return el.getAttribute(name);
  }

  function hasAttr(el, name) {
    if (!el) return false;
    if (typeof el.hasAttribute === 'function') return el.hasAttribute(name);
    const val = getAttr(el, name);
    return val !== null && val !== undefined;
  }

  function isDirectoryOrArchiveInput(input) {
    if (!input) return true;
    if (input.webkitdirectory || input.directory) return true;
    if (hasAttr(input, 'webkitdirectory') || hasAttr(input, 'directory') || hasAttr(input, 'mozdirectory')) {
      return true;
    }

    const selfMeta = [
      input.name,
      input.id,
      input.className,
      getAttr(input, 'aria-label'),
      getAttr(input, 'title'),
      getAttr(input, 'data-test-id'),
      getAttr(input, 'data-testid')
    ].filter(Boolean).join(' ');
    if (selfMeta && DIR_OR_ARCHIVE_RE.test(selfMeta)) return true;

    let node = input;
    for (let depth = 0; depth < 3; depth++) {
      node = node.parentElement || (node.getRootNode && node.getRootNode().host) || null;
      if (!node) break;
      const parentMeta = [
        node.tagName,
        node.id,
        node.className,
        getAttr(node, 'aria-label'),
        getAttr(node, 'data-test-id')
      ].filter(Boolean).join(' ');
      if (parentMeta && PARENT_DIR_RE.test(parentMeta)) return true;
    }

    return false;
  }

  function selectBestFileInput(inputs, fileCount) {
    if (!Array.isArray(inputs) && (!inputs || typeof inputs[Symbol.iterator] !== 'function')) {
      return null;
    }
    const candidates = Array.from(inputs).filter((input) =>
      input &&
      !input.disabled &&
      !isDirectoryOrArchiveInput(input) &&
      acceptsTextFile(getAttr(input, 'accept'))
    );
    if (candidates.length === 0) return null;

    let best = candidates[0];
    let bestScore = -1;
    for (const input of candidates) {
      let score = 0;
      if (fileCount > 1 && input.multiple) score += 3;
      const accept = getAttr(input, 'accept');
      if (accept && EXPLICIT_TEXT_ACCEPT_RE.test(accept)) score += 2;
      if (score > bestScore) {
        bestScore = score;
        best = input;
      }
    }
    return best;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      acceptsTextFile,
      extractDragId,
      isDirectoryOrArchiveInput,
      selectBestFileInput,
      CUSTOM_MIME,
      FALLBACK_PREFIX
    };
  }

  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof chrome === 'undefined' || !chrome.runtime) {
    return;
  }

  function isContextAlive() {
    try {
      return Boolean(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id);
    } catch (_) {
      return false;
    }
  }

  // Re-inject cleanly after extension reload instead of keeping a stale listener alive.
  if (typeof window.__AI_PACKER_DROP_CLEANUP__ === 'function') {
    try { window.__AI_PACKER_DROP_CLEANUP__(); } catch (_) {}
  }

  let isSelfDispatching = false;
  let pillEl = null;
  let pillHideTimer = null;

  function showPill(text) {
    if (!pillEl) {
      pillEl = document.createElement('div');
      pillEl.style.cssText = [
        'position:fixed',
        'right:18px',
        'bottom:18px',
        'z-index:2147483647',
        'padding:10px 14px',
        'border-radius:10px',
        'background:#1a2234',
        'color:#e6ebf5',
        'border:1px solid #4c8dff',
        'box-shadow:0 8px 24px rgba(0,0,0,0.4)',
        'font:500 13px system-ui,-apple-system,Segoe UI,Roboto,sans-serif',
        'pointer-events:none'
      ].join(';');
      document.documentElement.appendChild(pillEl);
    }
    pillEl.textContent = text;
    pillEl.style.display = 'block';
    clearTimeout(pillHideTimer);
    pillHideTimer = setTimeout(hidePill, 2500);
  }

  function hidePill() {
    clearTimeout(pillHideTimer);
    if (pillEl) pillEl.style.display = 'none';
  }

  function querySelectorAllDeep(selector, root = document) {
    const results = [];
    const seen = new Set();

    function visit(node) {
      if (!node || !node.querySelectorAll) return;
      let matched;
      try {
        matched = node.querySelectorAll(selector);
      } catch (_) {
        matched = [];
      }
      for (const el of matched) {
        if (!seen.has(el)) {
          seen.add(el);
          results.push(el);
        }
      }
      const all = node.querySelectorAll('*');
      for (const el of all) {
        if (el.shadowRoot) visit(el.shadowRoot);
      }
    }

    visit(root);
    return results;
  }

  function findBestFileInput(fileCount) {
    return selectBestFileInput(querySelectorAllDeep('input[type="file"]'), fileCount);
  }

  function findEditorTarget() {
    const editables = querySelectorAllDeep('[contenteditable="true"], textarea').filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
    return editables.length > 0 ? editables[editables.length - 1] : null;
  }

  function attachFilesToPage(fileSpecs, dropTarget, triggerMode) {
    if (!Array.isArray(fileSpecs) || fileSpecs.length === 0) {
      return { ok: false, error: 'Нет файлов для прикрепления.' };
    }

    const dt = new DataTransfer();
    for (const spec of fileSpecs) {
      const file = new File([String(spec.content || '')], String(spec.filename || 'project.txt'), {
        type: 'text/plain'
      });
      dt.items.add(file);
    }

    isSelfDispatching = true;
    try {
      // Strategy 1: regular (non-folder/non-zip) <input type="file">
      const fileInput = findBestFileInput(fileSpecs.length);
      if (fileInput) {
        try { fileInput.value = ''; } catch (_) {}
        fileInput.files = dt.files;
        fileInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        fileInput.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
        return { ok: true, method: 'input', count: fileSpecs.length };
      }

      // Strategy 2 (drag drop & button fallback when only folder input exists): synthetic drop
      const editor = findEditorTarget();
      const target = triggerMode === 'drop'
        ? ((dropTarget && dropTarget.closest && (dropTarget.closest('[contenteditable="true"]') || dropTarget.closest('form') || dropTarget.closest('main'))) ||
          dropTarget ||
          editor ||
          document.querySelector('main') ||
          document.body)
        : (editor || document.querySelector('main') || document.body);
      target.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, composed: true, dataTransfer: dt }));
      const overEv = new DragEvent('dragover', { bubbles: true, cancelable: true, composed: true, dataTransfer: dt });
      target.dispatchEvent(overEv);
      const dropEv = new DragEvent('drop', { bubbles: true, cancelable: true, composed: true, dataTransfer: dt });
      target.dispatchEvent(dropEv);
      if (overEv.defaultPrevented || dropEv.defaultPrevented || !editor) {
        return { ok: true, method: 'drop', count: fileSpecs.length };
      }

      // Strategy 3: synthetic paste into editor only if drop was not intercepted
      try { editor.focus(); } catch (_) {}
      editor.dispatchEvent(new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        composed: true,
        clipboardData: dt
      }));
      return { ok: true, method: 'paste', count: fileSpecs.length };
    } catch (err) {
      return { ok: false, error: (err && err.message) || 'Не удалось прикрепить файл.' };
    } finally {
      isSelfDispatching = false;
    }
  }

  function hasPackerDragType(dt) {
    if (!dt || !dt.types) return false;
    return Array.from(dt.types).includes(CUSTOM_MIME);
  }

  const RELOAD_HINT = '⚠ Расширение обновилось — нажмите 📎 в панели или обновите страницу (F5)';

  function onDragOver(e) {
    if (!isContextAlive()) {
      cleanup();
      return;
    }
    if (isSelfDispatching || !hasPackerDragType(e.dataTransfer)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    showPill('📎 Отпустите, чтобы прикрепить файл проекта');
  }

  function onDragLeave(e) {
    if (!isContextAlive()) {
      cleanup();
      return;
    }
    if (e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight) {
      hidePill();
    }
  }

  function onDrop(e) {
    if (isSelfDispatching || !e.dataTransfer) return;
    const dragId = extractDragId(
      e.dataTransfer.getData(CUSTOM_MIME),
      e.dataTransfer.getData('text/plain')
    );
    if (!isContextAlive()) {
      if (dragId) {
        e.preventDefault();
        e.stopImmediatePropagation();
        showPill(RELOAD_HINT);
        setTimeout(() => cleanup(false), 2600);
      } else {
        cleanup();
      }
      return;
    }
    if (!dragId) return;

    e.preventDefault();
    e.stopImmediatePropagation();
    hidePill();

    const dropTarget = e.target;
    try {
      chrome.runtime.sendMessage({ type: 'GET_PACKED_PART', dragId }, (res) => {
        try {
          if (chrome.runtime.lastError || !res || !res.ok) {
            showPill('⚠ Не удалось получить файл из панели — перегенерируйте части');
            return;
          }
          const attached = attachFilesToPage([{ filename: res.filename, content: res.content }], dropTarget, 'drop');
          if (attached.ok) {
            showPill(`✅ Прикреплён файл: ${res.filename}`);
          } else {
            showPill(`⚠ ${attached.error}`);
          }
        } catch (_) {
          showPill(RELOAD_HINT);
          setTimeout(() => cleanup(false), 2600);
        }
      });
    } catch (_) {
      showPill(RELOAD_HINT);
      setTimeout(() => cleanup(false), 2600);
    }
  }

  function cleanup(removePill = true) {
    clearTimeout(pillHideTimer);
    window.removeEventListener('dragover', onDragOver, true);
    window.removeEventListener('dragleave', onDragLeave, true);
    window.removeEventListener('drop', onDrop, true);
    if (removePill && pillEl && pillEl.parentNode) {
      try { pillEl.parentNode.removeChild(pillEl); } catch (_) {}
      pillEl = null;
    }
    if (window.__AI_PACKER_DROP_CLEANUP__ === cleanup) {
      delete window.__AI_PACKER_DROP_CLEANUP__;
    }
  }

  window.__AI_PACKER_DROP_CLEANUP__ = cleanup;

  window.addEventListener('dragover', onDragOver, true);
  window.addEventListener('dragleave', onDragLeave, true);
  window.addEventListener('drop', onDrop, true);

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!isContextAlive()) {
      cleanup();
      return false;
    }
    if (!msg || msg.type !== 'ATTACH_FILES') return false;
    const result = attachFilesToPage(msg.files, null, 'button');
    if (result.ok) {
      showPill(`✅ Прикреплено файлов: ${result.count}`);
    }
    sendResponse(result);
    return false;
  });
})();
