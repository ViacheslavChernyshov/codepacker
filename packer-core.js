(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.PackerCore = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const BINARY_PROBE_BYTES = 4096;

  const HARD_SECRET_DIRS = new Set(['.git']);
  const ALLOWED_ENV_EXAMPLES = new Set(['.env.example', '.env.sample', '.env.template']);
  const HARD_SECRET_FILES = new Set([
    'id_rsa', 'id_ed25519', 'credentials.json', '.npmrc', '.pypirc', '.netrc'
  ]);
  const HARD_SECRET_EXTS = new Set(['.key', '.pem', '.p12', '.pfx', '.jks', '.keystore']);

  // Strictly non-text files that must NEVER enter plain-text partN.txt bundles.
  const HARD_BINARY_EXTS = new Set([
    '.zip', '.tar', '.gz', '.tgz', '.7z', '.rar', '.bz2', '.xz',
    '.jar', '.war', '.ear', '.class',
    '.exe', '.dll', '.so', '.dylib', '.pyc', '.pyo', '.wasm',
    '.o', '.obj', '.a', '.lib', '.bin', '.dat',
    '.sqlite', '.db',
    '.pdf',
    '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.bmp', '.ico',
    '.mp4', '.mov', '.mkv', '.avi', '.webm',
    '.mp3', '.wav', '.ogg', '.flac',
    '.woff', '.woff2', '.ttf', '.eot',
    '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx'
  ]);

  const PRESET_BUILD_DIRS = new Set([
    'node_modules', 'target', 'build', 'dist', 'out', '.gradle', '.idea', '.vscode',
    '.venv', 'venv', '__pycache__', '.pytest_cache', '.mypy_cache', '.next', '.nuxt',
    'coverage', '.ai-pack'
  ]);

  const PRESET_LOCKFILES = new Set([
    'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'poetry.lock',
    'uv.lock', 'composer.lock', 'cargo.lock', 'gemfile.lock'
  ]);

  const PRESET_LOG_DIRS = new Set(['logs']);
  const PRESET_TEST_DIRS = new Set(['test', 'tests', '__tests__']);
  const PRESET_DOC_DIRS = new Set(['docs']);

  const KNOWN_TEXT_EXTENSIONS = new Set([
    '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx',
    '.py', '.pyi', '.java', '.kt', '.kts', '.go', '.rs',
    '.c', '.h', '.cpp', '.hpp', '.cc', '.cs',
    '.rb', '.php', '.swift', '.scala', '.groovy',
    '.sql', '.sh', '.bash', '.zsh', '.ps1', '.bat', '.cmd',
    '.json', '.jsonc', '.yaml', '.yml', '.toml', '.xml',
    '.html', '.htm', '.css', '.scss', '.sass', '.less',
    '.md', '.mdx', '.txt', '.rst', '.csv', '.log',
    '.ini', '.cfg', '.conf', '.properties', '.gradle',
    '.vue', '.svelte', '.astro', '.graphql', '.proto', '.tf', '.hcl', '.dockerfile'
  ]);

  const KNOWN_TEXT_FILENAMES = new Set([
    'makefile', 'dockerfile', 'jenkinsfile', 'procfile', 'gemfile', 'rakefile',
    'cmakelists.txt', '.gitignore', '.bridgeignore', '.bridgeprompt', '.bridge.json',
    '.editorconfig', 'license', 'readme'
  ]);

  const PLACEHOLDER_PATHS = new Set([
    'path/to/file.ext', 'path/to/new.ext', 'old/path.ext', 'new/path.ext',
    'path/to/file1.ext', 'path/to/file2.ext'
  ]);

  const DEFAULT_FILTER_CONFIG = Object.freeze({
    presets: Object.freeze({
      buildDirs: true,
      media: true,
      archives: true,
      lockfiles: true,
      logs: true,
      tests: false,
      docs: false
    }),
    respectGitignore: true,
    customDirs: Object.freeze([]),
    customExts: Object.freeze([]),
    customFiles: Object.freeze([])
  });

  function cloneFilterConfig(cfg) {
    const src = cfg && typeof cfg === 'object' ? cfg : {};
    const p = src.presets && typeof src.presets === 'object' ? src.presets : {};
    return {
      presets: {
        buildDirs: p.buildDirs !== undefined ? Boolean(p.buildDirs) : true,
        media: p.media !== undefined ? Boolean(p.media) : true,
        archives: p.archives !== undefined ? Boolean(p.archives) : true,
        lockfiles: p.lockfiles !== undefined ? Boolean(p.lockfiles) : true,
        logs: p.logs !== undefined ? Boolean(p.logs) : true,
        tests: Boolean(p.tests),
        docs: Boolean(p.docs)
      },
      respectGitignore: src.respectGitignore !== undefined ? Boolean(src.respectGitignore) : true,
      customDirs: Array.isArray(src.customDirs) ? src.customDirs.filter((x) => typeof x === 'string' && x.trim()) : [],
      customExts: Array.isArray(src.customExts) ? src.customExts.filter((x) => typeof x === 'string' && x.trim()) : [],
      customFiles: Array.isArray(src.customFiles) ? src.customFiles.filter((x) => typeof x === 'string' && x.trim()) : []
    };
  }

  const DEFAULT_GLOBAL_SETTINGS = Object.freeze({
    chunkSizeKb: 500,
    compressText: false,
    redactSecrets: true,
    filterConfig: DEFAULT_FILTER_CONFIG
  });

  const VALID_CHUNK_SIZES = new Set([500, 750, 1024]);

  function cloneGlobalSettings(settings) {
    const src = settings && typeof settings === 'object' ? settings : {};
    const kb = Number(src.chunkSizeKb);
    return {
      chunkSizeKb: VALID_CHUNK_SIZES.has(kb) ? kb : 500,
      compressText: Boolean(src.compressText),
      redactSecrets: src.redactSecrets !== undefined ? Boolean(src.redactSecrets) : true,
      filterConfig: cloneFilterConfig(src.filterConfig)
    };
  }

  function normalizeFocusSets(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    const seenNames = new Set();
    for (let i = 0; i < raw.length && out.length < 20; i++) {
      const item = raw[i];
      if (!item || typeof item !== 'object') continue;
      const name = typeof item.name === 'string' ? item.name.trim().slice(0, 40) : '';
      if (!name) continue;
      const nameKey = name.toLowerCase();
      if (seenNames.has(nameKey)) continue;
      seenNames.add(nameKey);
      const rawPaths = Array.isArray(item.paths) ? item.paths : [];
      const pathSet = new Set();
      for (const p of rawPaths) {
        const norm = normalizeRelPath(p);
        if (norm && !isHardSecret(norm)) pathSet.add(norm);
      }
      const id = typeof item.id === 'string' && item.id.trim()
        ? item.id.trim()
        : `fs-${i}-${nameKey.replace(/[^a-z0-9а-яёіїєґ]+/gi, '-')}`;
      out.push({ id, name, paths: Array.from(pathSet).sort() });
    }
    return out;
  }

  function applyDefaultSettingsToProject(projectRecord, globalSettings) {
    const defaults = cloneGlobalSettings(globalSettings);
    projectRecord.filterConfig = cloneFilterConfig(defaults.filterConfig);
    projectRecord.chunkSizeKb = defaults.chunkSizeKb;
    projectRecord.compressText = defaults.compressText;
    projectRecord.manualExcluded = [];
    projectRecord.manualIncluded = [];
    projectRecord.focusSets = [];
    return projectRecord;
  }

  function normalizeRelPath(rawPath) {
    if (typeof rawPath !== 'string') return null;
    let p = rawPath.trim();
    p = p.replace(/^['"`]+|['"`]+$/g, '').trim();
    if (!p || p.includes('\0')) return null;
    p = p.replace(/\\/g, '/');
    while (p.startsWith('./')) p = p.slice(2);
    if (!p || p.startsWith('/')) return null;
    if (/^[a-zA-Z]:\//.test(p) || /^[a-zA-Z]:$/.test(p)) return null;
    const parts = p.split('/').filter((seg) => seg.length > 0 && seg !== '.');
    if (parts.length === 0) return null;
    if (parts.some((seg) => seg === '..')) return null;
    if (parts[0] === '.git') return null;
    return parts.join('/');
  }

  function sanitizeProjectName(name) {
    if (typeof name !== 'string') return 'project';
    const cleaned = name
      .replace(/[<>:"/\\|?*\x00-\x1f\s]+/g, '_')
      .replace(/^[._]+|[._]+$/g, '');
    return cleaned || 'project';
  }

  function getExtLower(relPath) {
    const base = relPath.split('/').pop().toLowerCase();
    const dot = base.lastIndexOf('.');
    return dot > 0 ? base.slice(dot) : '';
  }

  function isHardSecret(relPath) {
    const norm = normalizeRelPath(relPath);
    if (!norm) return true;
    const parts = norm.split('/');
    for (const seg of parts) {
      if (HARD_SECRET_DIRS.has(seg.toLowerCase())) return true;
    }
    const base = parts[parts.length - 1].toLowerCase();
    if (base === '.env') return true;
    if (base.startsWith('.env.') && !ALLOWED_ENV_EXAMPLES.has(base)) return true;
    if (HARD_SECRET_FILES.has(base)) return true;
    if (base.startsWith('service-account') && base.endsWith('.json')) return true;
    const ext = getExtLower(base);
    if (ext && HARD_SECRET_EXTS.has(ext)) return true;
    return false;
  }

  function isHardBinaryFile(relPath) {
    if (typeof relPath !== 'string' || !relPath) return false;
    const ext = getExtLower(relPath);
    return Boolean(ext && HARD_BINARY_EXTS.has(ext));
  }

  function isKnownTextFile(relPath) {
    if (typeof relPath !== 'string' || !relPath) return false;
    if (isHardBinaryFile(relPath)) return false;
    const base = relPath.split('/').pop().toLowerCase();
    if (KNOWN_TEXT_FILENAMES.has(base)) return true;
    const dot = base.lastIndexOf('.');
    if (dot !== -1 && KNOWN_TEXT_EXTENSIONS.has(base.slice(dot))) return true;
    return false;
  }

  function isBinaryBytes(bytes) {
    if (!bytes) return false;
    const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const len = Math.min(view.length, BINARY_PROBE_BYTES);
    if (len === 0) return false;
    let ctrlCount = 0;
    for (let i = 0; i < len; i++) {
      const b = view[i];
      if (b === 0) return true;
      if (b < 0x09 || (b >= 0x0e && b <= 0x1f)) ctrlCount++;
    }
    return ctrlCount / len > 0.3;
  }

  function globToRegExp(pattern) {
    let out = '';
    for (let i = 0; i < pattern.length; i++) {
      const ch = pattern[i];
      if (ch === '*') {
        if (pattern[i + 1] === '*') {
          if (pattern[i + 2] === '/') {
            out += '(?:.*/)?';
            i += 2;
          } else {
            out += '.*';
            i += 1;
          }
        } else {
          out += '[^/]*';
        }
      } else if (ch === '?') {
        out += '[^/]';
      } else {
        out += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
      }
    }
    return out;
  }

  function parseGitignore(text, baseDir = '') {
    if (typeof text !== 'string' || !text.trim()) return [];
    const normBase = baseDir ? (normalizeRelPath(baseDir) || '') : '';
    const matchers = [];
    for (const rawLine of text.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      let negated = false;
      let pat = trimmed;
      if (pat.startsWith('!')) {
        negated = true;
        pat = pat.slice(1).trim();
        if (!pat) continue;
      } else if (pat.startsWith('\\#') || pat.startsWith('\\!')) {
        pat = pat.slice(1);
      }
      pat = pat.replace(/\\/g, '/');
      const dirOnly = pat.endsWith('/');
      if (dirOnly) pat = pat.slice(0, -1);
      const anchored = pat.startsWith('/');
      if (anchored) pat = pat.slice(1);
      if (!pat) continue;
      const hasSlash = pat.includes('/');
      const body = globToRegExp(pat);
      const reStr = (anchored || hasSlash)
        ? `^${body}(?:/.*)?$`
        : `(?:^|/)${body}(?:/.*)?$`;
      matchers.push({ regex: new RegExp(reStr), dirOnly, negated, baseDir: normBase });
    }
    return matchers;
  }

  function matcherMatches(m, normPath, isDir) {
    let rel = normPath;
    if (m.baseDir) {
      const prefix = m.baseDir + '/';
      if (!normPath.startsWith(prefix)) return false;
      rel = normPath.slice(prefix.length);
      if (!rel) return false;
    }
    if (m.dirOnly && !isDir) {
      const parts = rel.split('/');
      for (let i = 0; i < parts.length - 1; i++) {
        const dirPath = parts.slice(0, i + 1).join('/');
        if (m.regex.test(dirPath)) return true;
      }
      return false;
    }
    return m.regex.test(rel);
  }

  function normalizeCustomExt(ext) {
    const clean = String(ext || '').trim().toLowerCase().replace(/^\*+/, '');
    if (!clean) return '';
    return clean.startsWith('.') ? clean : `.${clean}`;
  }

  function parseExclusionRule(raw) {
    if (typeof raw !== 'string') return null;
    let s = raw.trim().replace(/\\/g, '/');
    while (s.startsWith('./')) s = s.slice(2);
    if (!s || /^\/+$/.test(s)) return null;

    if (s.endsWith('/')) {
      const dir = s.replace(/^\/+|\/+$/g, '');
      return dir ? { kind: 'dir', value: dir } : null;
    }

    const extMatch = s.match(/^\*?\.([a-z0-9_-]+)$/i);
    if (extMatch) {
      return { kind: 'ext', value: `.${extMatch[1].toLowerCase()}` };
    }

    if (/[.*?/]/.test(s)) {
      const cleaned = s.replace(/^\/+/, '');
      return cleaned ? { kind: 'file', value: cleaned } : null;
    }

    return { kind: 'dir', value: s };
  }

  function matchesCustomFilePattern(normLower, baseLower, rawPattern) {
    const pat = String(rawPattern || '').trim().replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
    if (!pat) return false;
    if (!pat.includes('*') && !pat.includes('?')) {
      return pat.includes('/') ? normLower === pat : baseLower === pat;
    }
    const target = pat.includes('/') ? normLower : baseLower;
    const re = new RegExp(`^${globToRegExp(pat)}$`);
    return re.test(target);
  }

  function getExclusionReason(relPath, isDir, filterConfig, gitignoreMatchers = []) {
    const norm = normalizeRelPath(relPath);
    if (!norm) return { reason: 'Путь', hard: true };
    if (isHardSecret(norm)) return { reason: 'Секрет', hard: true };
    if (!isDir && isHardBinaryFile(norm)) return { reason: 'Бинарник/ZIP', hard: true };

    const cfg = cloneFilterConfig(filterConfig);
    const p = cfg.presets;
    const parts = norm.split('/');
    const lowerParts = parts.map((s) => s.toLowerCase());
    const dirLimit = isDir ? lowerParts.length : lowerParts.length - 1;
    const baseLower = lowerParts[lowerParts.length - 1];
    const extLower = isDir ? '' : getExtLower(baseLower);

    if (p.buildDirs) {
      for (let i = 0; i < dirLimit; i++) {
        if (PRESET_BUILD_DIRS.has(lowerParts[i])) return { reason: 'Сборка', hard: false };
      }
    }
    if (!isDir && p.lockfiles && PRESET_LOCKFILES.has(baseLower)) {
      return { reason: 'Lock-файл', hard: false };
    }

    if (p.logs) {
      for (let i = 0; i < dirLimit; i++) {
        if (PRESET_LOG_DIRS.has(lowerParts[i])) return { reason: 'Логи', hard: false };
      }
      if (!isDir && extLower === '.log') return { reason: 'Логи', hard: false };
    }

    if (p.tests) {
      for (let i = 0; i < dirLimit; i++) {
        if (PRESET_TEST_DIRS.has(lowerParts[i])) return { reason: 'Тесты', hard: false };
      }
      if (!isDir && /\.(test|spec)\.[^.]+$/i.test(baseLower)) return { reason: 'Тесты', hard: false };
    }

    if (p.docs) {
      for (let i = 0; i < dirLimit; i++) {
        if (PRESET_DOC_DIRS.has(lowerParts[i])) return { reason: 'Доки', hard: false };
      }
      if (!isDir && extLower === '.md' && baseLower !== 'readme.md') return { reason: 'Доки', hard: false };
    }

    const normLower = norm.toLowerCase();
    for (const rawDir of cfg.customDirs) {
      const clean = rawDir.trim().replace(/\\/g, '/').replace(/^\.\/|\/+$/g, '').toLowerCase();
      if (!clean) continue;
      if (clean.includes('/')) {
        if (normLower === clean || normLower.startsWith(clean + '/')) {
          return { reason: 'Своя папка', hard: false };
        }
      } else {
        for (let i = 0; i < dirLimit; i++) {
          if (lowerParts[i] === clean) return { reason: 'Своя папка', hard: false };
        }
      }
    }

    if (!isDir && extLower) {
      for (const rawExt of cfg.customExts) {
        if (normalizeCustomExt(rawExt) === extLower) {
          return { reason: 'Своё расш.', hard: false };
        }
      }
    }

    if (!isDir) {
      for (const rawFile of cfg.customFiles) {
        if (matchesCustomFilePattern(normLower, baseLower, rawFile)) {
          return { reason: 'Свой файл', hard: false };
        }
      }
    }

    if (cfg.respectGitignore && Array.isArray(gitignoreMatchers) && gitignoreMatchers.length > 0) {
      let ignored = false;
      for (const m of gitignoreMatchers) {
        if (matcherMatches(m, norm, isDir)) ignored = !m.negated;
      }
      if (ignored) return { reason: '.gitignore', hard: false };
    }

    return null;
  }

  function shouldExcludePath(relPath, isDir, filterConfig, gitignoreMatchers = []) {
    return Boolean(getExclusionReason(relPath, isDir, filterConfig, gitignoreMatchers));
  }

  function serializeAipackignore(filterConfig, manualExcluded = []) {
    const cfg = cloneFilterConfig(filterConfig);
    const lines = [
      '# AI Project Packer — правила исключения проекта',
      '# Загружается автоматически при сканировании папки.',
      ''
    ];
    for (const dir of cfg.customDirs) {
      const clean = String(dir || '').trim().replace(/\\/g, '/').replace(/^\.\/|\/+$/g, '');
      if (clean) lines.push(`${clean}/`);
    }
    for (const ext of cfg.customExts) {
      const clean = normalizeCustomExt(ext);
      if (clean) lines.push(`*${clean}`);
    }
    for (const pat of cfg.customFiles) {
      const clean = String(pat || '').trim().replace(/\\/g, '/').replace(/^\.\//, '');
      if (clean) lines.push(clean);
    }
    for (const file of manualExcluded || []) {
      const norm = normalizeRelPath(file);
      if (norm && !cfg.customFiles.includes(norm)) lines.push(norm);
    }
    return lines.join('\n') + '\n';
  }

  function compressSourceText(text) {
    if (typeof text !== 'string') return '';
    return text
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .split('\n')
      .map((line) => line.replace(/[ \t]+$/g, ''))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n');
  }

  function utf8ByteLength(str) {
    if (typeof str !== 'string' || str.length === 0) return 0;
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str).length;
    }
    let bytes = 0;
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      if (code < 0x80) bytes += 1;
      else if (code < 0x800) bytes += 2;
      else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
        bytes += 4;
        i++;
      } else bytes += 3;
    }
    return bytes;
  }

  function formatSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) {
      const kb = bytes / 1024;
      return kb < 100 ? `${kb.toFixed(1)} KB` : `${Math.round(kb)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function estimateTokens(bytes) {
    return Math.max(0, Math.round(bytes / 4));
  }

  function splitTextIntoLineChunks(text, maxChunkBytes) {
    const safeMax = Math.max(256, maxChunkBytes);
    const lines = text.split('\n');
    const chunks = [];
    let current = [];
    let currentBytes = 0;

    for (const line of lines) {
      const lineBytes = utf8ByteLength(line) + 1;
      if (current.length > 0 && currentBytes + lineBytes > safeMax) {
        chunks.push(current.join('\n'));
        current = [];
        currentBytes = 0;
      }
      if (lineBytes > safeMax) {
        let slice = '';
        let sliceBytes = 0;
        for (const ch of line) {
          const cb = utf8ByteLength(ch);
          if (slice && sliceBytes + cb > safeMax) {
            chunks.push(slice);
            slice = '';
            sliceBytes = 0;
          }
          slice += ch;
          sliceBytes += cb;
        }
        if (slice) chunks.push(slice);
      } else {
        current.push(line);
        currentBytes += lineBytes;
      }
    }
    if (current.length > 0) chunks.push(current.join('\n'));
    return chunks.length > 0 ? chunks : [''];
  }

  function formatFileBlock(pathLabel, content) {
    const body = content.endsWith('\n') ? content : `${content}\n`;
    return `=== FILE: ${pathLabel} ===\n${body}=== END FILE ===\n\n`;
  }

  const SECRET_RULES = [
    { name: 'private-key', re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, repl: '[REDACTED_PRIVATE_KEY]' },
    { name: 'google-api', re: /\bAIza[0-9A-Za-z_-]{35}\b/g, repl: '[REDACTED]' },
    { name: 'openai-anthropic', re: /\bsk-(?:proj-|ant-api\d*-)?[A-Za-z0-9_-]{20,}\b/g, repl: '[REDACTED]' },
    { name: 'github-pat', re: /\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,})\b/g, repl: '[REDACTED]' },
    { name: 'aws-key', re: /\bAKIA[0-9A-Z]{16}\b/g, repl: '[REDACTED]' },
    { name: 'slack-token', re: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g, repl: '[REDACTED]' },
    { name: 'jwt', re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, repl: '[REDACTED]' }
  ];
  const DB_URI_RE = /(\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp):\/\/[^:\s/]+:)([^@\s/]+)(@([^\s/:"']+))/gi;
  const IGNORED_DB_HOSTS = /^(?:localhost|127\.0\.0\.1|0\.0\.0\.0|example\.com|db|postgres|mysql|redis)$/i;
  const PLACEHOLDER_PASSWORDS = /^(?:password|pass|pwd|secret|changeme|your[_-]?pass(?:word)?|user|root|\.\.\.|\[REDACTED\])$/i;

  function scanAndRedactSecrets(text, options = {}) {
    if (typeof text !== 'string' || !text) return { text: text || '', count: 0, findings: [] };
    const redact = options.redact !== false;
    let out = text;
    let count = 0;
    const findings = [];

    for (const rule of SECRET_RULES) {
      let ruleHits = 0;
      out = out.replace(rule.re, (match) => {
        ruleHits++;
        return redact ? rule.repl : match;
      });
      if (ruleHits > 0) {
        count += ruleHits;
        findings.push({ type: rule.name, count: ruleHits });
      }
    }

    let uriHits = 0;
    out = out.replace(DB_URI_RE, (full, prefix, pass, atHost, host) => {
      if (IGNORED_DB_HOSTS.test(host) || PLACEHOLDER_PASSWORDS.test(pass) || /^\$\{|^process\.env/.test(pass)) {
        return full;
      }
      uriHits++;
      return redact ? `${prefix}[REDACTED]${atHost}` : full;
    });
    if (uriHits > 0) {
      count += uriHits;
      findings.push({ type: 'db-uri-password', count: uriHits });
    }

    return { text: out, count, findings };
  }

  function computeDeltaPaths(allFiles, selectedSet, lastPackSnapshot) {
    if (!lastPackSnapshot || typeof lastPackSnapshot !== 'object') return [];
    const changed = [];
    for (const f of allFiles || []) {
      if (!selectedSet.has(f.path)) continue;
      const prev = lastPackSnapshot[f.path];
      if (!prev || prev.size !== f.size || prev.lastModified !== (f.lastModified || 0)) {
        changed.push(f.path);
      }
    }
    return changed;
  }

  function packProjectToParts(projectName, fileEntries, options = {}) {
    const safeName = sanitizeProjectName(projectName);
    const maxPartBytes = Math.max(1024, Number(options.maxPartBytes) || 500 * 1024);
    const compress = Boolean(options.compress);
    const redactSecrets = Boolean(options.redactSecrets);
    const isDelta = Boolean(options.isDelta);
    const skippedBinary = [];
    const redactedFiles = [];
    let redactedCount = 0;

    // Guarantee pure plain-text bundles: never allow secrets, ZIP/binary extensions, or null bytes.
    const prepared = [];
    for (const f of fileEntries || []) {
      if (!f || typeof f.path !== 'string' || typeof f.content !== 'string') continue;
      if (isHardSecret(f.path) || isHardBinaryFile(f.path) || f.content.includes('\0')) {
        skippedBinary.push(f.path);
        continue;
      }
      let content = compress ? compressSourceText(f.content) : f.content.replace(/\r\n/g, '\n');
      if (redactSecrets) {
        const scanned = scanAndRedactSecrets(content, { redact: true });
        if (scanned.count > 0) {
          content = scanned.text;
          redactedCount += scanned.count;
          redactedFiles.push({ path: f.path, count: scanned.count });
        }
      }
      prepared.push({ path: f.path, content, rawBytes: utf8ByteLength(content) });
    }
    prepared.sort((a, b) => a.path.localeCompare(b.path));

    if (prepared.length === 0) {
      return { parts: [], totalBytes: 0, totalFiles: 0, skippedBinary, redactedCount, redactedFiles };
    }

    const indexEstimate = Math.min(
      Math.floor(maxPartBytes * 0.35),
      prepared.reduce((sum, f) => sum + utf8ByteLength(`[part99] ${f.path} (999 KB)\n`), 200)
    );
    const headerReserve = 280;

    const blocks = [];
    const firstPartBudget = Math.max(512, maxPartBytes - headerReserve - indexEstimate);
    const otherPartBudget = Math.max(512, maxPartBytes - headerReserve);

    for (const f of prepared) {
      const fullBlock = formatFileBlock(f.path, f.content);
      const fullBytes = utf8ByteLength(fullBlock);
      if (fullBytes <= otherPartBudget) {
        blocks.push({ path: f.path, label: f.path, block: fullBlock, bytes: fullBytes, sizeBytes: f.rawBytes });
      } else {
        const chunkPayloadBudget = Math.max(256, otherPartBudget - utf8ByteLength(`=== FILE: ${f.path} (chunk 99/99) ===\n=== END FILE ===\n\n`) - 64);
        const chunks = splitTextIntoLineChunks(f.content, chunkPayloadBudget);
        chunks.forEach((ch, idx) => {
          const label = `${f.path} (chunk ${idx + 1}/${chunks.length})`;
          const chunkBlock = formatFileBlock(label, ch);
          blocks.push({ path: f.path, label, block: chunkBlock, bytes: utf8ByteLength(chunkBlock), sizeBytes: f.rawBytes });
        });
      }
    }

    const buckets = [];
    let current = { blocks: [], bytes: 0, files: new Set() };
    for (const blk of blocks) {
      const limit = buckets.length === 0 ? firstPartBudget : otherPartBudget;
      if (current.blocks.length > 0 && current.bytes + blk.bytes > limit) {
        buckets.push(current);
        current = { blocks: [], bytes: 0, files: new Set() };
      }
      current.blocks.push(blk);
      current.bytes += blk.bytes;
      current.files.add(blk.path);
    }
    if (current.blocks.length > 0) buckets.push(current);

    const totalParts = buckets.length;
    const indexMap = new Map();
    buckets.forEach((b, bIdx) => {
      for (const blk of b.blocks) {
        if (!indexMap.has(blk.path)) indexMap.set(blk.path, []);
        const list = indexMap.get(blk.path);
        const tag = `part${bIdx + 1}`;
        if (!list.includes(tag)) list.push(tag);
      }
    });

    const indexLines = [];
    for (const f of prepared) {
      const tags = (indexMap.get(f.path) || []).join(', ');
      indexLines.push(`[${tags}] ${f.path} (${formatSize(f.rawBytes)})`);
    }
    const indexLabel = isDelta ? 'DELTA INDEX' : 'PROJECT INDEX';
    const indexSection = `=== ${indexLabel} (${prepared.length} files, ${totalParts} parts) ===\n${indexLines.join('\n')}\n=== END INDEX ===\n\n`;

    const parts = buckets.map((b, idx) => {
      const partNum = idx + 1;
      const head = isDelta
        ? `=== PROJECT DELTA: ${safeName} | PART ${partNum} OF ${totalParts} (CHANGED FILES ONLY) ===\n\n`
        : `=== PROJECT: ${safeName} | PART ${partNum} OF ${totalParts} ===\n\n`;
      const body = b.blocks.map((blk) => blk.block).join('');
      const content = partNum === 1 ? head + indexSection + body : head + body;
      const bytes = utf8ByteLength(content);
      const filename = isDelta
        ? (totalParts === 1 ? `${safeName}_delta.txt` : `${safeName}_delta_part${partNum}.txt`)
        : `${safeName}_part${partNum}.txt`;
      return {
        index: partNum,
        total: totalParts,
        filename,
        content,
        bytes,
        fileCount: b.files.size,
        files: Array.from(b.files)
      };
    });

    const totalBytes = parts.reduce((sum, p) => sum + p.bytes, 0);
    return { parts, totalBytes, totalFiles: prepared.length, skippedBinary, redactedCount, redactedFiles };
  }

  function normPromptLang(lang) {
    return lang === 'uk' ? 'uk' : (lang === 'ru' ? 'ru' : 'en');
  }

  function formatProjectRulesBlock(projectRules, lang) {
    const clean = typeof projectRules === 'string' ? projectRules.trim() : '';
    if (!clean) return '';
    const trimmed = clean.length > 6000 ? `${clean.slice(0, 6000)}\n...` : clean;
    const l = normPromptLang(lang);
    if (l === 'uk') return `Правила та угоди проєкту:\n${trimmed}\n\n`;
    if (l === 'ru') return `Правила и соглашения проекта:\n${trimmed}\n\n`;
    return `Project rules / conventions:\n${trimmed}\n\n`;
  }

  function buildPlanPrompt(task, options = {}) {
    const lang = normPromptLang(options.lang);
    const mode = options.mode === 'bugfix' || options.mode === 'review' ? options.mode : 'feature';
    const rulesBlock = formatProjectRulesBlock(options.projectRules, lang);

    if (lang === 'en') {
      const cleanTask = (task || '').trim() || (mode === 'review'
        ? '(review the project architecture, bugs, security, and maintainability)'
        : '(task not specified — summarize the architecture and suggest improvements)');
      if (mode === 'review') {
        return [
          'I attached the project files (part1, part2, ...). part1 contains the PROJECT INDEX.',
          '',
          rulesBlock + 'Review request / question:',
          cleanTask,
          '',
          'Instructions (DO NOT rewrite files yet):',
          '1. Review the relevant code carefully.',
          '2. Highlight concrete bugs, security risks, edge cases, and improvements with exact file names.',
          '3. Answer directly and concisely; wait for confirmation before proposing full code edits.'
        ].join('\n');
      }
      if (mode === 'bugfix') {
        return [
          'I attached the project files (part1, part2, ...). part1 contains the PROJECT INDEX.',
          '',
          rulesBlock + 'Bug description / error log:',
          cleanTask,
          '',
          'Instructions (DO NOT write code yet):',
          '1. Identify the root cause in the relevant files (cite exact paths and functions).',
          '2. If anything is missing (repro steps, logs, config), ask a numbered list of specific questions.',
          '3. Otherwise, propose a minimal fix plan: which files change and how.',
          '4. Stop and wait for my confirmation before writing code.'
        ].join('\n');
      }
      return [
        'I attached the project files (part1, part2, ...). part1 contains the PROJECT INDEX.',
        '',
        rulesBlock + 'Task:',
        cleanTask,
        '',
        'Instructions (important — DO NOT write code yet):',
        '1. Carefully read the relevant project files.',
        '2. If anything is unclear or missing, ask a numbered list of concrete questions.',
        '3. Otherwise, provide a concrete change plan: which files will be modified, created, renamed, or deleted and what changes in each.',
        '4. Stop after the plan or questions and wait for my confirmation.'
      ].join('\n');
    }

    if (lang === 'uk') {
      const cleanTask = (task || '').trim() || (mode === 'review'
        ? '(проведи код-рев’ю: баги, безпека, спрощення архітектури)'
        : '(задача не вказана — стисло опиши архітектуру проєкту й запропонуй покращення)');
      if (mode === 'review') {
        return [
          'Я прикріпив файли проєкту (part1, part2, ...). У файлі part1 є загальний індекс PROJECT INDEX.',
          '',
          rulesBlock + 'Запит на рев’ю / запитання:',
          cleanTask,
          '',
          'Інструкція (файли поки НЕ переписуй):',
          '1. Уважно вивчи релевантний код.',
          '2. Вкажи конкретні баги, ризики безпеки, крайні випадки та покращення з точними шляхами файлів.',
          '3. Відповідай стисло й по суті; чекай підтвердження перед правками коду.'
        ].join('\n');
      }
      if (mode === 'bugfix') {
        return [
          'Я прикріпив файли проєкту (part1, part2, ...). У файлі part1 є загальний індекс PROJECT INDEX.',
          '',
          rulesBlock + 'Опис помилки / лог / стектрейс:',
          cleanTask,
          '',
          'Інструкція (КОД ПОКИ НЕ ПИШИ):',
          '1. Знайди першопричину помилки у файлах проєкту (вкажи точні шляхи та функції).',
          '2. Якщо бракує даних — постав нумерований список конкретних запитань.',
          '3. Інакше склади мінімальний план виправлення: які файли та як зміняться.',
          '4. Зупинись і дочекайся мого підтвердження.'
        ].join('\n');
      }
      return [
        'Я прикріпив файли проєкту (part1, part2, ...). У файлі part1 є загальний індекс PROJECT INDEX.',
        '',
        rulesBlock + 'Задача:',
        cleanTask,
        '',
        'Інструкція (важливо — КОД ПОКИ НЕ ПИШИ):',
        '1. Уважно вивчи релевантні файли проєкту.',
        '2. Якщо тобі чогось бракує або є неоднозначності — постав нумерований список конкретних запитань.',
        '3. Якщо все зрозуміло — склади конкретний план змін: які файли буде змінено, створено, перейменовано чи видалено та що саме зміниться.',
        '4. Після плану або запитань зупинись і дочекайся мого підтвердження.'
      ].join('\n');
    }

    const cleanTask = (task || '').trim() || (mode === 'review'
      ? '(проведи код-ревью: баги, безопасность, упрощение архитектуры)'
      : '(задача не указана — опиши кратко архитектуру проекта и предложи улучшения)');
    if (mode === 'review') {
      return [
        'Я прикрепил файлы проекта (part1, part2, ...). В файле part1 есть общий индекс PROJECT INDEX.',
        '',
        rulesBlock + 'Запрос на ревью / вопрос:',
        cleanTask,
        '',
        'Инструкция (файлы пока НЕ переписывай):',
        '1. Внимательно изучи релевантный код.',
        '2. Укажи конкретные баги, риски безопасности, пограничные случаи и улучшения с точными путями файлов.',
        '3. Ответь кратко и по делу; жди подтверждения, если потребуются правки кода.'
      ].join('\n');
    }
    if (mode === 'bugfix') {
      return [
        'Я прикрепил файлы проекта (part1, part2, ...). В файле part1 есть общий индекс PROJECT INDEX.',
        '',
        rulesBlock + 'Описание ошибки / лог / стектрейс:',
        cleanTask,
        '',
        'Инструкция (КОД ПОКА НЕ ПИШИ):',
        '1. Найди первопричину ошибки в файлах проекта (укажи точные пути и функции).',
        '2. Если не хватает данных — задай нумерованный список конкретных вопросов.',
        '3. Иначе составь минимальный план исправления: какие файлы и как поменяются.',
        '4. Остановись и дождись моего подтверждения.'
      ].join('\n');
    }
    return [
      'Я прикрепил файлы проекта (part1, part2, ...). В файле part1 есть общий индекс PROJECT INDEX.',
      '',
      rulesBlock + 'Задача:',
      cleanTask,
      '',
      'Инструкция (важно — КОД ПОКА НЕ ПИШИ):',
      '1. Внимательно изучи релевантные файлы проекта.',
      '2. Если тебе чего-то не хватает или есть неоднозначности — задай нумерованный список конкретных вопросов, чтобы получить полную картину.',
      '3. Если всё понятно — составь конкретный план изменений: какие файлы будут изменены, созданы, переименованы или удалены, и что именно поменяется в каждом файле.',
      '4. После плана или вопросов остановись и дождись моего подтверждения.'
    ].join('\n');
  }

  function buildFullFilesPrompt(extraNote = '', options = {}) {
    const lang = normPromptLang(options.lang);
    const rulesBlock = formatProjectRulesBlock(options.projectRules, lang);
    if (lang === 'en') {
      const parts = ['Plan approved. Implement the changes.'];
      if (rulesBlock) parts.push('', rulesBlock.trimEnd());
      if (extraNote && extraNote.trim()) {
        parts.push('', 'Clarifications / answers:', extraNote.trim());
      }
      parts.push(
        '',
        'Reply format — STRICTLY follow this template (return ONLY changed or new files, in FULL):',
        '',
        '<<<FULL_FILE: path/to/file.ext>>>',
        'FULL file contents from first to last line',
        '<<<END_FILE>>>',
        '',
        'To delete a file:',
        '<<<DELETE_FILE: path/to/file.ext>>>',
        '',
        'To rename a file (optionally with <<<FULL_FILE: new/path.ext>>>):',
        '<<<RENAME_FILE: old/path.ext -> new/path.ext>>>',
        '',
        'Critical rules:',
        '- NEVER truncate code with comments like "// ... rest of file" or "# ... unchanged".',
        '- Do not touch unrelated files.',
        '- Use exact relative paths from PROJECT INDEX.'
      );
      return parts.join('\n');
    }

    if (lang === 'uk') {
      const parts = ['План підтверджую. Реалізуй зміни.'];
      if (rulesBlock) parts.push('', rulesBlock.trimEnd());
      if (extraNote && extraNote.trim()) {
        parts.push('', 'Уточнення / відповіді на запитання:', extraNote.trim());
      }
      parts.push(
        '',
        'Формат відповіді — СУВОРО за шаблоном (поверни ЛИШЕ змінені або нові файли, але ПОВНІСТЮ):',
        '',
        '<<<FULL_FILE: path/to/file.ext>>>',
        'ПОВНИЙ вміст файлу від першого до останнього рядка',
        '<<<END_FILE>>>',
        '',
        'Для видалення файлу:',
        '<<<DELETE_FILE: path/to/file.ext>>>',
        '',
        'Для перейменування файлу (можна разом із <<<FULL_FILE: new/path.ext>>>):',
        '<<<RENAME_FILE: old/path.ext -> new/path.ext>>>',
        '',
        'Критичні правила:',
        '- НІКОЛИ не скорочуй код коментарями на кшталт "// ... решта коду", "# ... unchanged", "/* ... */".',
        '- Не чіпай файли, які не стосуються задачі.',
        '- Використовуй точні відносні шляхи з PROJECT INDEX.'
      );
      return parts.join('\n');
    }

    const parts = ['План подтверждаю. Реализуй изменения.'];
    if (rulesBlock) parts.push('', rulesBlock.trimEnd());
    if (extraNote && extraNote.trim()) {
      parts.push('', 'Уточнения / ответы на вопросы:', extraNote.trim());
    }
    parts.push(
      '',
      'Формат ответа — СТРОГО по шаблону (верни ТОЛЬКО изменённые или новые файлы, но ЦЕЛИКОМ):',
      '',
      '<<<FULL_FILE: path/to/file.ext>>>',
      'ПОЛНОЕ содержимое файла от первой до последней строки',
      '<<<END_FILE>>>',
      '',
      'Для удаления файла:',
      '<<<DELETE_FILE: path/to/file.ext>>>',
      '',
      'Для переименования файла (можно вместе с <<<FULL_FILE: new/path.ext>>>):',
      '<<<RENAME_FILE: old/path.ext -> new/path.ext>>>',
      '',
      'Критические правила:',
      '- НИКОГДА не сокращай код комментариями вроде "// ... остальной код", "# ... unchanged", "/* ... */".',
      '- Не меняй файлы, которые не относятся к задаче.',
      '- Используй точные относительные пути из PROJECT INDEX.'
    );
    return parts.join('\n');
  }

  function buildSearchReplacePrompt(extraNote = '', options = {}) {
    const lang = normPromptLang(options.lang);
    const rulesBlock = formatProjectRulesBlock(options.projectRules, lang);
    if (lang === 'en') {
      const parts = ['Plan approved. Implement the changes in compact SEARCH/REPLACE format.'];
      if (rulesBlock) parts.push('', rulesBlock.trimEnd());
      if (extraNote && extraNote.trim()) {
        parts.push('', 'Clarifications / answers:', extraNote.trim());
      }
      parts.push(
        '',
        'Reply format (wrap ALL edits inside a single ```text ... ``` block so Markdown renders them cleanly):',
        '```text',
        'FILE: path/to/file.ext',
        '<<<<<<< SEARCH',
        'exact lines from file (3-5 lines of context)',
        '=======',
        'new lines',
        '>>>>>>> REPLACE',
        '```',
        '',
        'Leave SEARCH empty for a new file.',
        'Delete: DELETE: path/to/file.ext',
        'Rename: RENAME: old/path.ext -> new/path.ext'
      );
      return parts.join('\n');
    }

    if (lang === 'uk') {
      const parts = ['План підтверджую. Реалізуй зміни в компактному форматі SEARCH/REPLACE.'];
      if (rulesBlock) parts.push('', rulesBlock.trimEnd());
      if (extraNote && extraNote.trim()) {
        parts.push('', 'Уточнення / відповіді на запитання:', extraNote.trim());
      }
      parts.push(
        '',
        'Формат відповіді (обгорни ВСІ правки в один блок ```text ... ```, без зайвого тексту):',
        '```text',
        'FILE: path/to/file.ext',
        '<<<<<<< SEARCH',
        'точні рядки з файлу (3-5 рядків контексту)',
        '=======',
        'нові рядки',
        '>>>>>>> REPLACE',
        '```',
        '',
        'Для нового файлу залиш SEARCH порожнім.',
        'Для видалення: DELETE: path/to/file.ext',
        'Для перейменування: RENAME: old/path.ext -> new/path.ext'
      );
      return parts.join('\n');
    }

    const parts = ['План подтверждаю. Реализуй изменения в компактном формате SEARCH/REPLACE.'];
    if (rulesBlock) parts.push('', rulesBlock.trimEnd());
    if (extraNote && extraNote.trim()) {
      parts.push('', 'Уточнения / ответы на вопросы:', extraNote.trim());
    }
    parts.push(
      '',
      'Формат ответа (оберни ВСЕ правки в один блок ```text ... ```, без лишнего текста):',
      '```text',
      'FILE: path/to/file.ext',
      '<<<<<<< SEARCH',
      'точные строки из файла (3-5 строк контекста)',
      '=======',
      'новые строки',
      '>>>>>>> REPLACE',
      '```',
      '',
      'Для нового файла оставь SEARCH пустым.',
      'Для удаления: DELETE: path/to/file.ext',
      'Для переименования: RENAME: old/path.ext -> new/path.ext'
    );
    return parts.join('\n');
  }

  function buildFixErrorsPrompt(failedItems, lang = 'en') {
    const l = normPromptLang(lang);
    const items = Array.isArray(failedItems) ? failedItems : [];
    const lines = l === 'uk'
      ? ['Частину правок із попередньої відповіді не вдалося коректно застосувати:', '']
      : (l === 'ru'
        ? ['Часть правок из предыдущего ответа не удалось корректно применить:', '']
        : ['Some edits from your previous reply could not be applied cleanly:', '']);
    const fallbackReason = l === 'uk' ? 'Ризик обрізки коду' : (l === 'ru' ? 'Риск обрезки кода' : 'Risk of truncation');
    for (const item of items) {
      const reason = item.error || (Array.isArray(item.riskReasons) && item.riskReasons.join('; ')) || fallbackReason;
      lines.push(`- ${item.path}: ${reason}`);
    }
    if (l === 'uk') {
      lines.push(
        '',
        'Будь ласка, перегенеруй ЛИШЕ перелічені вище файли ПОВНІСТЮ суворо за шаблоном (без скорочень):',
        '<<<FULL_FILE: path/to/file.ext>>>',
        'ПОВНИЙ вміст файлу',
        '<<<END_FILE>>>'
      );
    } else if (l === 'ru') {
      lines.push(
        '',
        'Пожалуйста, перегенерируй ТОЛЬКО перечисленные выше файлы ЦЕЛИКОМ строго по шаблону (без сокращений):',
        '<<<FULL_FILE: path/to/file.ext>>>',
        'ПОЛНОЕ содержимое файла',
        '<<<END_FILE>>>'
      );
    } else {
      lines.push(
        '',
        'Please regenerate ONLY the files listed above in FULL using this exact template (no truncation):',
        '<<<FULL_FILE: path/to/file.ext>>>',
        'FULL file contents',
        '<<<END_FILE>>>'
      );
    }
    return lines.join('\n');
  }

  function stripOuterCodeFence(rawContent) {
    const normalized = rawContent.replace(/\r\n/g, '\n');
    const lines = normalized.split('\n');
    let start = 0;
    let end = lines.length;
    while (start < end && lines[start].trim() === '') start++;
    while (end > start && lines[end - 1].trim() === '') end--;
    if (end - start >= 2 && /^```[\w+-]*\s*$/.test(lines[start].trim()) && /^```\s*$/.test(lines[end - 1].trim())) {
      return lines.slice(start + 1, end - 1).join('\n');
    }
    if (lines.length >= 2 && lines[0] === '' && lines[lines.length - 1] === '') {
      return lines.slice(1, -1).join('\n');
    }
    if (lines.length >= 1 && lines[0] === '') {
      return lines.slice(1).join('\n');
    }
    return normalized;
  }

  function parseDirectivePath(line, keyword) {
    const cleaned = line
      .trim()
      .replace(/^#{1,6}\s+/, '')
      .replace(new RegExp(`^\\*{1,2}\\s*${keyword}\\s*:\\s*\\*{1,2}`, 'i'), `${keyword}:`)
      .replace(new RegExp(`^\`(${keyword}:)\``, 'i'), '$1')
      .replace(/^`+/, '')
      .replace(/`+$/, '')
      .trim();
    const m = cleaned.match(new RegExp(`^${keyword}:\\s*(.+)$`, 'i'));
    if (!m) return null;
    const rawOriginal = m[1].trim();
    const wasQuoted = /^(['"`]).*\1$/.test(rawOriginal);
    let rawPath = rawOriginal.replace(/^\*{1,2}|\*{1,2}$/g, '').trim();
    rawPath = rawPath.replace(/^`+|`+$/g, '').trim();
    rawPath = rawPath.replace(/^['"]|['"]$/g, '').trim();
    return rawPath ? { rawPath, wasQuoted } : null;
  }

  function parseRenamePair(rawValue) {
    const m = rawValue.match(/^(.+?)\s*(?:->|=>)\s*(.+)$/);
    if (!m) return null;
    const fromPart = m[1].trim();
    const toPart = m[2].trim();
    const fromQuoted = /^(['"`*]).*\1$/.test(fromPart);
    const toQuoted = /^(['"`*]).*\1$/.test(toPart);
    const fromRaw = fromPart.replace(/^['"`*]+|['"`*]+$/g, '').trim();
    const toRaw = toPart.replace(/^['"`*]+|['"`*]+$/g, '').trim();
    if (!fromRaw || !toRaw) return null;
    if ((!fromQuoted && /\s/.test(fromRaw)) || (!toQuoted && /\s/.test(toRaw))) return null;
    return { fromRaw, toRaw };
  }

  function parseAiResponse(text) {
    const operations = [];
    const warnings = [];
    if (typeof text !== 'string' || !text.trim()) {
      return { operations, warnings };
    }

    const normalized = text.replace(/\r\n/g, '\n');
    const lines = normalized.split('\n');
    const opByPath = new Map();
    const renameDestToSrc = new Map();
    const conflicted = new Set();

    let currentFileRaw = null;
    let currentFileNorm = null;
    let currentInvalid = false;
    let inFence = false;
    let fenceLen = 0;
    let inPatchFence = false;

    function isPatchFence(startIdx, fLen, fLang, hasCurrentFile) {
      if (hasCurrentFile) return true;
      const closeRe = new RegExp(`^` + '`'.repeat(fLen) + '`*\\s*$');
      let firstNonEmpty = '';
      let hasFileDir = false;
      let hasSearchOpen = false;
      for (let k = startIdx + 1; k < lines.length; k++) {
        const t = lines[k].trim();
        if (closeRe.test(t)) break;
        if (!t) continue;
        if (!firstNonEmpty) firstNonEmpty = t;
        if (/^<{5,20}\s*SEARCH\s*$/.test(t)) hasSearchOpen = true;
        const fd = parseDirectivePath(lines[k], 'FILE');
        if (fd !== null && (fd.wasQuoted || !/\s/.test(fd.rawPath))) hasFileDir = true;
      }
      if (hasFileDir && hasSearchOpen) return true;
      const plainLang = fLang === '' || /^(?:text|txt|diff|patch)$/i.test(fLang);
      if (plainLang && firstNonEmpty) {
        if (parseDirectivePath(firstNonEmpty, 'FILE') !== null) return true;
        if (parseDirectivePath(firstNonEmpty, 'DELETE') !== null) return true;
        if (parseDirectivePath(firstNonEmpty, 'RENAME') !== null) return true;
      }
      return false;
    }

    function markConflict(normPath, a, b) {
      if (!conflicted.has(normPath)) {
        conflicted.add(normPath);
        warnings.push(`Конфликт операций для ${normPath} (${a} и ${b}) — операции пропущены.`);
      }
      const existing = opByPath.get(normPath);
      if (existing && existing.toPath) renameDestToSrc.delete(existing.toPath);
      opByPath.delete(normPath);
    }

    function registerRename(rawPair) {
      const pair = parseRenamePair(rawPair);
      if (!pair) {
        if (rawPair.includes('->') || rawPair.includes('=>')) {
          warnings.push(`Неверный формат RENAME: ${rawPair}`);
        }
        return;
      }
      const fromNorm = normalizeRelPath(pair.fromRaw);
      const toNorm = normalizeRelPath(pair.toRaw);
      if (PLACEHOLDER_PATHS.has(fromNorm) || PLACEHOLDER_PATHS.has(toNorm)) return;
      if (!fromNorm || !toNorm) {
        warnings.push(`Недопустимый путь в RENAME отклонён: ${rawPair}`);
        return;
      }
      if (isHardSecret(fromNorm) || isHardSecret(toNorm)) {
        warnings.push(`Защищённый путь в RENAME отклонён: ${rawPair}`);
        return;
      }
      if (fromNorm === toNorm || conflicted.has(fromNorm) || conflicted.has(toNorm)) return;

      const existingFrom = opByPath.get(fromNorm);
      const existingTo = opByPath.get(toNorm);
      if ((existingFrom && existingFrom.action === 'delete') || (existingTo && existingTo.action === 'delete')) {
        markConflict(fromNorm, 'delete', 'rename');
        return;
      }
      if (existingFrom && existingFrom.action === 'edit') {
        const hunks = existingFrom.hunks.slice();
        existingFrom.action = 'rename';
        existingFrom.toPath = toNorm;
        existingFrom.hunks = hunks;
        renameDestToSrc.set(toNorm, fromNorm);
        return;
      }
      if (existingTo && existingTo.action === 'full') {
        const content = existingTo.content;
        existingTo.removedByMerge = true;
        opByPath.delete(toNorm);
        const op = { action: 'rename', path: fromNorm, toPath: toNorm, content, hunks: [] };
        opByPath.set(fromNorm, op);
        renameDestToSrc.set(toNorm, fromNorm);
        operations.push(op);
        return;
      }
      if (!existingFrom) {
        const op = { action: 'rename', path: fromNorm, toPath: toNorm, hunks: [] };
        if (existingTo && existingTo.action === 'edit') {
          op.hunks = existingTo.hunks.slice();
          existingTo.removedByMerge = true;
          opByPath.delete(toNorm);
        }
        opByPath.set(fromNorm, op);
        renameDestToSrc.set(toNorm, fromNorm);
        operations.push(op);
      }
    }

    function registerDelete(rawPath, wasQuoted) {
      if (!wasQuoted && /\s/.test(rawPath)) return;
      const norm = normalizeRelPath(rawPath);
      if (norm && PLACEHOLDER_PATHS.has(norm)) return;
      if (!norm) {
        warnings.push(`Недопустимый путь для удаления отклонён: ${rawPath}`);
        return;
      }
      if (isHardSecret(norm)) {
        warnings.push(`Защищённый путь для удаления отклонён: ${rawPath}`);
        return;
      }
      if (conflicted.has(norm)) return;
      const existing = opByPath.get(norm);
      if (existing && existing.action !== 'delete') {
        markConflict(norm, existing.action, 'delete');
        return;
      }
      if (renameDestToSrc.has(norm)) {
        markConflict(renameDestToSrc.get(norm), 'rename', 'delete');
        return;
      }
      if (!existing) {
        const op = { action: 'delete', path: norm };
        opByPath.set(norm, op);
        operations.push(op);
      }
    }

    let i = 0;
    while (i < lines.length) {
      const trimmed = lines[i].trim();

      const fullOpen = trimmed.match(/^<<<\s*FULL_FILE\s*:\s*(.+?)\s*>>>$/i);
      if (fullOpen) {
        const rawPath = fullOpen[1].trim().replace(/^['"`]+|['"`]+$/g, '');
        i++;
        const bodyLines = [];
        while (i < lines.length && !/^<<<\s*END_FILE\s*>>>$/i.test(lines[i].trim())) {
          bodyLines.push(lines[i]);
          i++;
        }
        if (i >= lines.length) {
          warnings.push(`Не найден маркер <<<END_FILE>>> для ${rawPath}.`);
          break;
        }
        i++;

        const norm = normalizeRelPath(rawPath);
        if (norm && PLACEHOLDER_PATHS.has(norm)) continue;
        if (!norm) {
          warnings.push(`Недопустимый путь отклонён: ${rawPath}`);
          continue;
        }
        if (isHardSecret(norm)) {
          warnings.push(`Защищённый путь отклонён: ${rawPath}`);
          continue;
        }
        if (conflicted.has(norm)) continue;

        const content = stripOuterCodeFence(bodyLines.join('\n'));
        if (renameDestToSrc.has(norm)) {
          const srcOp = opByPath.get(renameDestToSrc.get(norm));
          if (srcOp) srcOp.content = content;
          continue;
        }
        const existing = opByPath.get(norm);
        if (existing) {
          if (existing.action === 'delete' || existing.action === 'edit') {
            markConflict(norm, existing.action, 'full');
            continue;
          }
          existing.content = content;
        } else {
          const op = { action: 'full', path: norm, content };
          opByPath.set(norm, op);
          operations.push(op);
        }
        currentFileRaw = null;
        currentFileNorm = null;
        currentInvalid = false;
        continue;
      }

      const delTag = trimmed.match(/^<<<\s*DELETE_FILE\s*:\s*(.+?)\s*>>>$/i);
      if (delTag) {
        registerDelete(delTag[1].trim(), true);
        currentFileRaw = null;
        currentFileNorm = null;
        currentInvalid = false;
        i++;
        continue;
      }

      const renTag = trimmed.match(/^<<<\s*RENAME_FILE\s*:\s*(.+?)\s*>>>$/i);
      if (renTag) {
        registerRename(renTag[1].trim());
        currentFileRaw = null;
        currentFileNorm = null;
        currentInvalid = false;
        i++;
        continue;
      }

      const fenceMatch = trimmed.match(/^(`{3,})\s*([\w+-]*)\s*$/);
      if (fenceMatch) {
        if (!inFence) {
          const fl = fenceMatch[1].length;
          const lang = fenceMatch[2] || '';
          inFence = true;
          fenceLen = fl;
          inPatchFence = isPatchFence(i, fl, lang, Boolean(currentFileRaw));
          i++;
          continue;
        }
        if (fenceMatch[1].length >= fenceLen && fenceMatch[2] === '') {
          inFence = false;
          inPatchFence = false;
          fenceLen = 0;
          i++;
          continue;
        }
      }
      if (inFence && !inPatchFence) {
        i++;
        continue;
      }

      const renDir = parseDirectivePath(lines[i], 'RENAME');
      if (renDir !== null) {
        registerRename(renDir.rawPath);
        currentFileRaw = null;
        currentFileNorm = null;
        currentInvalid = false;
        i++;
        continue;
      }

      const delDir = parseDirectivePath(lines[i], 'DELETE');
      if (delDir !== null) {
        registerDelete(delDir.rawPath, delDir.wasQuoted);
        currentFileRaw = null;
        currentFileNorm = null;
        currentInvalid = false;
        i++;
        continue;
      }

      const fileDir = parseDirectivePath(lines[i], 'FILE');
      if (fileDir !== null && (fileDir.wasQuoted || !/\s/.test(fileDir.rawPath))) {
        const norm = normalizeRelPath(fileDir.rawPath);
        if (norm && PLACEHOLDER_PATHS.has(norm)) {
          currentFileRaw = null;
          currentFileNorm = null;
          currentInvalid = false;
          i++;
          continue;
        }
        currentFileRaw = fileDir.rawPath;
        currentFileNorm = norm;
        if (!currentFileNorm) {
          currentInvalid = true;
          warnings.push(`Недопустимый путь отклонён: ${fileDir.rawPath}`);
        } else if (isHardSecret(currentFileNorm)) {
          currentInvalid = true;
          warnings.push(`Защищённый путь отклонён: ${fileDir.rawPath}`);
        } else {
          currentInvalid = false;
        }
        i++;
        continue;
      }

      const openMatch = trimmed.match(/^(<{5,20})\s*SEARCH\s*$/);
      if (openMatch) {
        const mLen = openMatch[1].length;
        const divRe = new RegExp(`^={${mLen}}\\s*$`);
        const closeRe = new RegExp(`^>{${mLen}}\\s*REPLACE\\s*$`);
        if (!currentFileRaw) {
          warnings.push(`Найден блок SEARCH без заголовка FILE: (строка ${i + 1}).`);
          i++;
          continue;
        }
        i++;
        const sLines = [];
        while (i < lines.length && !divRe.test(lines[i].trim())) {
          sLines.push(lines[i]);
          i++;
        }
        if (i >= lines.length) {
          warnings.push(`Не найден разделитель ${'='.repeat(mLen)} для ${currentFileRaw}.`);
          break;
        }
        i++;
        const rLines = [];
        while (i < lines.length && !closeRe.test(lines[i].trim())) {
          rLines.push(lines[i]);
          i++;
        }
        if (i >= lines.length) {
          warnings.push(`Не найден маркер ${'>'.repeat(mLen)} REPLACE для ${currentFileRaw}.`);
          break;
        }
        i++;
        if (currentInvalid || conflicted.has(currentFileNorm)) continue;

        const hunk = { search: sLines.join('\n'), replace: rLines.join('\n') };
        if (renameDestToSrc.has(currentFileNorm)) {
          const srcOp = opByPath.get(renameDestToSrc.get(currentFileNorm));
          if (srcOp) {
            srcOp.hunks = srcOp.hunks || [];
            srcOp.hunks.push(hunk);
            continue;
          }
        }
        const existing = opByPath.get(currentFileNorm);
        if (existing) {
          if (existing.action === 'delete' || existing.action === 'full') {
            markConflict(currentFileNorm, existing.action, 'edit');
            continue;
          }
          existing.hunks.push(hunk);
        } else {
          const op = { action: 'edit', path: currentFileNorm, hunks: [hunk] };
          opByPath.set(currentFileNorm, op);
          operations.push(op);
        }
        continue;
      }

      i++;
    }

    const strictOps = operations.filter((op) => !op.removedByMerge && !conflicted.has(op.path));
    if (strictOps.length > 0) {
      return { operations: strictOps, warnings };
    }

    // Safe Markdown fallback: runs ONLY when strict tags produced 0 ops.
    const fbOps = [];
    const fbSeen = new Set();
    let idx = 0;
    while (idx < lines.length) {
      const openFence = lines[idx].trim().match(/^```[\w+-]*\s*$/);
      if (!openFence) { idx++; continue; }
      const fenceStart = idx;
      idx++;
      const blockLines = [];
      while (idx < lines.length && !/^```\s*$/.test(lines[idx].trim())) {
        blockLines.push(lines[idx]);
        idx++;
      }
      if (idx >= lines.length) break;
      idx++;
      if (blockLines.length === 0) continue;

      let candidate = '';
      const firstLine = blockLines[0].trim();
      const commentMatch =
        firstLine.match(/^\/\/\s*(?:FILE:\s*)?([^\s]+\.[a-z0-9_]+)\s*$/i) ||
        firstLine.match(/^#\s*(?:FILE:\s*)?([^\s]+\.[a-z0-9_]+)\s*$/i) ||
        firstLine.match(/^\/\*\s*(?:FILE:\s*)?([^\s]+\.[a-z0-9_]+)\s*\*\/$/i) ||
        firstLine.match(/^<!--\s*(?:FILE:\s*)?([^\s]+\.[a-z0-9_]+)\s*-->$/i);
      if (commentMatch) {
        candidate = commentMatch[1];
      } else {
        for (let back = fenceStart - 1; back >= Math.max(0, fenceStart - 3); back--) {
          const prev = lines[back].trim();
          if (!prev) continue;
          const headerMatch =
            prev.match(/^(?:#{1,6}\s+)?(?:\*{1,2}|`)([^\s*`]+\.[a-z0-9_]+)(?:\*{1,2}|`):?$/i) ||
            prev.match(/^#{1,6}\s+([^\s]+\.[a-z0-9_]+):?$/i);
          if (headerMatch) candidate = headerMatch[1];
          break;
        }
      }

      if (!candidate) continue;
      const norm = normalizeRelPath(candidate);
      if (!norm || (!norm.includes('.') && !norm.includes('/'))) continue;
      if (PLACEHOLDER_PATHS.has(norm) || isHardSecret(norm) || fbSeen.has(norm)) continue;
      fbSeen.add(norm);
      fbOps.push({
        action: 'full',
        path: norm,
        content: blockLines.join('\n'),
        fromMarkdownFallback: true
      });
    }

    if (fbOps.length > 0) {
      warnings.push(`Строгие маркеры не найдены — извлечено из Markdown (${fbOps.length}).`);
      return { operations: fbOps, warnings };
    }

    return { operations: [], warnings };
  }

  const TRUNCATION_LINE_PATTERNS = [
    /^\s*\/\/\s*\.\.\.\s*(rest|existing|unchanged|same|остальн|без\s+изменен|пропуск|далее)/i,
    /^\s*#\s*\.\.\.\s*(rest|existing|unchanged|same|остальн|без\s+изменен|пропуск|далее)/i,
    /^\s*\/\*\s*\.\.\.\s*.*\*\/\s*$/i,
    /^\s*<!--\s*\.\.\.\s*.*-->\s*$/i
  ];

  function detectTruncationRisk(oldContent, newContent) {
    if (typeof oldContent !== 'string' || oldContent.length === 0) {
      return { risky: false, reasons: [] };
    }
    const reasons = [];
    const oldLines = oldContent.replace(/\r\n/g, '\n').split('\n');
    const newLines = String(newContent || '').replace(/\r\n/g, '\n').split('\n');
    const oldLineSet = new Set(oldLines.map((l) => l.trim()));

    for (const line of newLines) {
      const trimmed = line.trim();
      if (oldLineSet.has(trimmed)) continue;
      if (TRUNCATION_LINE_PATTERNS.some((re) => re.test(trimmed))) {
        reasons.push(`Похоже на сокращённый код: «${trimmed.slice(0, 60)}»`);
        break;
      }
    }

    if (oldLines.length >= 40 && newLines.length < oldLines.length * 0.5) {
      reasons.push(`Файл сильно уменьшился (${oldLines.length} → ${newLines.length} строк)`);
    }

    return { risky: reasons.length > 0, reasons };
  }

  function findAllExact(haystack, needle) {
    const pos = [];
    let idx = 0;
    while (true) {
      const found = haystack.indexOf(needle, idx);
      if (found === -1) break;
      pos.push(found);
      idx = found + 1;
    }
    return pos;
  }

  function findTrimEndMatches(content, search) {
    const cLines = content.split('\n');
    const sLines = search.split('\n');
    const tSearch = sLines.map((l) => l.replace(/[ \t]+$/g, ''));
    const hits = [];
    for (let i = 0; i <= cLines.length - sLines.length; i++) {
      let ok = true;
      for (let j = 0; j < sLines.length; j++) {
        if (cLines[i + j].replace(/[ \t]+$/g, '') !== tSearch[j]) { ok = false; break; }
      }
      if (ok) hits.push({ startLine: i, lineCount: sLines.length });
    }
    return hits;
  }

  function canUseIndentInsensitive(searchNorm) {
    const nonEmpty = searchNorm.split('\n').map((l) => l.trim()).filter(Boolean);
    return nonEmpty.length >= 2 || (nonEmpty.length === 1 && nonEmpty[0].length >= 12);
  }

  function findIndentMatches(content, search) {
    const cLines = content.split('\n');
    const sLines = search.split('\n');
    const tSearch = sLines.map((l) => l.trim());
    const hits = [];
    for (let i = 0; i <= cLines.length - sLines.length; i++) {
      let ok = true;
      for (let j = 0; j < sLines.length; j++) {
        if (cLines[i + j].trim() !== tSearch[j]) { ok = false; break; }
      }
      if (ok) hits.push({ startLine: i, lineCount: sLines.length });
    }
    return hits;
  }

  function reindentLines(replaceLines, searchLines, matchedLines) {
    const firstIdx = searchLines.findIndex((l) => l.trim().length > 0);
    if (firstIdx === -1) return replaceLines;
    const sInd = searchLines[firstIdx].match(/^[ \t]*/)[0];
    const tInd = matchedLines[firstIdx].match(/^[ \t]*/)[0];
    if (sInd === tInd || sInd.includes('\t') !== tInd.includes('\t')) return replaceLines;
    const delta = tInd.length - sInd.length;
    const pad = tInd.includes('\t') ? '\t' : ' ';
    return replaceLines.map((line) => {
      if (!line.trim()) return line;
      if (delta > 0) return pad.repeat(delta) + line;
      return line.slice(Math.min(-delta, line.match(/^[ \t]*/)[0].length));
    });
  }

  function applyEditHunks(originalContent, hunks, fileExists) {
    if (!Array.isArray(hunks) || hunks.length === 0) {
      return { ok: false, error: 'Нет блоков SEARCH/REPLACE.' };
    }
    if (!fileExists) {
      if (hunks.length !== 1 || hunks[0].search.trim() !== '') {
        return { ok: false, error: 'Файл не существует (нужен пустой SEARCH для создания).' };
      }
      return { ok: true, newContent: hunks[0].replace, isNew: true };
    }

    const usesCrlf = originalContent.includes('\r\n');
    let current = originalContent.replace(/\r\n/g, '\n');

    for (let idx = 0; idx < hunks.length; idx++) {
      const hunk = hunks[idx];
      if (hunk.search.trim() === '') {
        return { ok: false, error: `Блок #${idx + 1}: пустой SEARCH запрещён для существующего файла.` };
      }
      const sNorm = hunk.search.replace(/\r\n/g, '\n');
      const rNorm = hunk.replace.replace(/\r\n/g, '\n');

      const exact = findAllExact(current, sNorm);
      if (exact.length === 1) {
        current = current.slice(0, exact[0]) + rNorm + current.slice(exact[0] + sNorm.length);
        continue;
      }
      if (exact.length > 1) {
        return { ok: false, error: `Блок #${idx + 1}: SEARCH найден ${exact.length} раза (нужен больший контекст).` };
      }

      const endHits = findTrimEndMatches(current, sNorm);
      if (endHits.length === 1) {
        const cLines = current.split('\n');
        current = [
          ...cLines.slice(0, endHits[0].startLine),
          ...rNorm.split('\n'),
          ...cLines.slice(endHits[0].startLine + endHits[0].lineCount)
        ].join('\n');
        continue;
      }

      if (canUseIndentInsensitive(sNorm)) {
        const indHits = findIndentMatches(current, sNorm);
        if (indHits.length === 1) {
          const cLines = current.split('\n');
          const matched = cLines.slice(indHits[0].startLine, indHits[0].startLine + indHits[0].lineCount);
          const adjusted = reindentLines(rNorm.split('\n'), sNorm.split('\n'), matched);
          current = [
            ...cLines.slice(0, indHits[0].startLine),
            ...adjusted,
            ...cLines.slice(indHits[0].startLine + indHits[0].lineCount)
          ].join('\n');
          continue;
        }
      }

      return { ok: false, error: `Блок #${idx + 1}: фрагмент SEARCH не найден в файле.` };
    }

    const finalContent = usesCrlf ? current.replace(/\n/g, '\r\n') : current;
    return { ok: true, newContent: finalContent, isNew: false };
  }

  function computeLineSummary(oldText, newText) {
    const o = oldText === '' ? 0 : oldText.replace(/\r\n/g, '\n').split('\n').length;
    const n = newText === '' ? 0 : newText.replace(/\r\n/g, '\n').split('\n').length;
    return { oldLines: o, newLines: n };
  }

  const MAX_MYERS_D = 1500;

  function myersDiff(a, b, maxD) {
    const n = a.length;
    const m = b.length;
    const max = n + m;
    const limit = Math.min(max, maxD);
    const offset = limit;
    const v = new Int32Array(2 * limit + 1);
    const trace = [];

    for (let d = 0; d <= limit; d++) {
      trace.push(v.slice());
      for (let k = -d; k <= d; k += 2) {
        let x;
        if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) {
          x = v[offset + k + 1];
        } else {
          x = v[offset + k - 1] + 1;
        }
        let y = x - k;
        while (x < n && y < m && a[x] === b[y]) {
          x++;
          y++;
        }
        v[offset + k] = x;
        if (x >= n && y >= m) {
          const ops = [];
          let cx = n;
          let cy = m;
          for (let td = d; td > 0; td--) {
            const prevV = trace[td];
            const ck = cx - cy;
            let prevK;
            if (ck === -td || (ck !== td && prevV[offset + ck - 1] < prevV[offset + ck + 1])) {
              prevK = ck + 1;
            } else {
              prevK = ck - 1;
            }
            const prevX = prevV[offset + prevK];
            const prevY = prevX - prevK;
            while (cx > prevX && cy > prevY) {
              cx--;
              cy--;
              ops.push({ type: 'ctx', ai: cx, bi: cy });
            }
            if (cx === prevX) {
              cy--;
              ops.push({ type: 'add', bi: cy });
            } else {
              cx--;
              ops.push({ type: 'del', ai: cx });
            }
          }
          while (cx > 0 && cy > 0) {
            cx--;
            cy--;
            ops.push({ type: 'ctx', ai: cx, bi: cy });
          }
          ops.reverse();
          return ops;
        }
      }
    }
    return null;
  }

  function collapseDiff(rows, contextLines = 2) {
    if (!Number.isFinite(contextLines)) return rows;
    const keep = new Uint8Array(rows.length);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].type !== 'ctx') {
        const from = Math.max(0, i - contextLines);
        const to = Math.min(rows.length - 1, i + contextLines);
        for (let k = from; k <= to; k++) keep[k] = 1;
      }
    }
    const out = [];
    let inGap = false;
    for (let i = 0; i < rows.length; i++) {
      if (keep[i]) {
        out.push(rows[i]);
        inGap = false;
      } else if (!inGap) {
        out.push({ type: 'gap', line: '...', oldLine: null, newLine: null });
        inGap = true;
      }
    }
    return out;
  }

  function computeLineDiff(oldText, newText, options = {}) {
    const contextLines = options.contextLines !== undefined ? options.contextLines : 2;
    const a = oldText === '' ? [] : oldText.replace(/\r\n/g, '\n').split('\n');
    const b = newText === '' ? [] : newText.replace(/\r\n/g, '\n').split('\n');
    if (a.length === b.length && a.every((v, idx) => v === b[idx])) return [];

    let prefix = 0;
    while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) prefix++;
    let suffix = 0;
    while (
      suffix < a.length - prefix &&
      suffix < b.length - prefix &&
      a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
    ) suffix++;

    const midA = a.slice(prefix, a.length - suffix);
    const midB = b.slice(prefix, b.length - suffix);
    const ops = myersDiff(midA, midB, MAX_MYERS_D);
    if (ops === null) {
      return [
        { type: 'gap', line: `${a.length} → ${b.length} lines`, oldLine: null, newLine: null },
        { type: 'del', line: `- ${a.length} lines`, oldLine: null, newLine: null },
        { type: 'add', line: `+ ${b.length} lines`, oldLine: null, newLine: null }
      ];
    }

    const allRows = [];
    for (let i = 0; i < prefix; i++) {
      allRows.push({ type: 'ctx', line: a[i], oldLine: i + 1, newLine: i + 1 });
    }
    for (const op of ops) {
      if (op.type === 'ctx') {
        allRows.push({ type: 'ctx', line: midA[op.ai], oldLine: prefix + op.ai + 1, newLine: prefix + op.bi + 1 });
      } else if (op.type === 'del') {
        allRows.push({ type: 'del', line: midA[op.ai], oldLine: prefix + op.ai + 1, newLine: null });
      } else {
        allRows.push({ type: 'add', line: midB[op.bi], oldLine: null, newLine: prefix + op.bi + 1 });
      }
    }
    for (let i = 0; i < suffix; i++) {
      const oldIdx = a.length - suffix + i;
      const newIdx = b.length - suffix + i;
      allRows.push({ type: 'ctx', line: a[oldIdx], oldLine: oldIdx + 1, newLine: newIdx + 1 });
    }
    return collapseDiff(allRows, contextLines);
  }

  function countDiffStats(diffRows) {
    let added = 0;
    let deleted = 0;
    for (const r of diffRows || []) {
      if (r.type === 'add') added++;
      else if (r.type === 'del') deleted++;
    }
    return { added, deleted };
  }

  function computeSimpleDiff(oldText, newText, contextLines = 2) {
    return computeLineDiff(oldText, newText, { contextLines });
  }

  return {
    DEFAULT_FILTER_CONFIG,
    cloneFilterConfig,
    DEFAULT_GLOBAL_SETTINGS,
    cloneGlobalSettings,
    normalizeFocusSets,
    applyDefaultSettingsToProject,
    normalizeRelPath,
    sanitizeProjectName,
    isHardSecret,
    isHardBinaryFile,
    isKnownTextFile,
    isBinaryBytes,
    scanAndRedactSecrets,
    computeDeltaPaths,
    parseGitignore,
    normalizeCustomExt,
    parseExclusionRule,
    getExclusionReason,
    shouldExcludePath,
    serializeAipackignore,
    compressSourceText,
    utf8ByteLength,
    formatSize,
    estimateTokens,
    packProjectToParts,
    buildPlanPrompt,
    buildFullFilesPrompt,
    buildSearchReplacePrompt,
    buildFixErrorsPrompt,
    parseAiResponse,
    detectTruncationRisk,
    applyEditHunks,
    computeLineSummary,
    computeLineDiff,
    countDiffStats,
    computeSimpleDiff
  };
});
