'use strict';

const assert = require('assert');
const core = require('./packer-core.js');

// 1. Path normalization, sanitization, hard secrets
assert.strictEqual(core.normalizeRelPath('src\\main\\App.java'), 'src/main/App.java');
assert.strictEqual(core.normalizeRelPath('./src/a.py'), 'src/a.py');
assert.strictEqual(core.normalizeRelPath('../etc/passwd'), null);
assert.strictEqual(core.normalizeRelPath('C:\\Windows\\cmd.exe'), null);
assert.strictEqual(core.normalizeRelPath('.git/config'), null);

assert.strictEqual(core.sanitizeProjectName('My Project: v1/2'), 'My_Project_v1_2');
assert.strictEqual(core.sanitizeProjectName('   '), 'project');

assert.strictEqual(core.isHardSecret('.env'), true);
assert.strictEqual(core.isHardSecret('.env.local'), true);
assert.strictEqual(core.isHardSecret('.env.example'), false);
assert.strictEqual(core.isHardSecret('certs/server.key'), true);
assert.strictEqual(core.isHardSecret('credentials.json'), true);
assert.strictEqual(core.isHardSecret('.git/HEAD'), true);
assert.strictEqual(core.isHardSecret('src/SecretService.java'), false);

// 2. Binary & known text detection
assert.strictEqual(core.isKnownTextFile('src/app.py'), true);
assert.strictEqual(core.isKnownTextFile('Dockerfile'), true);
assert.strictEqual(core.isKnownTextFile('binfile'), false);
assert.strictEqual(core.isBinaryBytes(Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x00, 0x01])), true);
assert.strictEqual(core.isBinaryBytes(Buffer.from('Привет мир\n', 'utf8')), false);

// 3. Presets, logs toggle, custom dirs/exts, nested .gitignore, hard secret override
const defaultCfg = core.cloneFilterConfig(core.DEFAULT_FILTER_CONFIG);
assert.strictEqual(core.shouldExcludePath('node_modules/x/index.js', false, defaultCfg), true);
assert.strictEqual(core.shouldExcludePath('assets/pic.jpg', false, defaultCfg), true);
assert.strictEqual(core.shouldExcludePath('video/clip.mp4', false, defaultCfg), true);
assert.strictEqual(core.shouldExcludePath('dist/app.zip', false, defaultCfg), true);
assert.strictEqual(core.shouldExcludePath('package-lock.json', false, defaultCfg), true);
assert.strictEqual(core.shouldExcludePath('app.log', false, defaultCfg), true);
assert.strictEqual(core.shouldExcludePath('logs/err.txt', false, defaultCfg), true);
assert.strictEqual(core.shouldExcludePath('src/app.js', false, defaultCfg), false);
assert.strictEqual(core.shouldExcludePath('tests/a.test.js', false, defaultCfg), false);
assert.strictEqual(core.shouldExcludePath('docs/guide.md', false, defaultCfg), false);

// Toggle logs ON (logs: false means do NOT exclude logs)
const withLogs = core.cloneFilterConfig(defaultCfg);
withLogs.presets.logs = false;
assert.strictEqual(core.shouldExcludePath('app.log', false, withLogs), false);
assert.strictEqual(core.shouldExcludePath('logs/err.txt', false, withLogs), false);

// Enable tests & docs exclusion (README.md stays included)
const noTestsDocs = core.cloneFilterConfig(defaultCfg);
noTestsDocs.presets.tests = true;
noTestsDocs.presets.docs = true;
assert.strictEqual(core.shouldExcludePath('tests/a.py', false, noTestsDocs), true);
assert.strictEqual(core.shouldExcludePath('src/foo.spec.ts', false, noTestsDocs), true);
assert.strictEqual(core.shouldExcludePath('docs/arch.md', false, noTestsDocs), true);
assert.strictEqual(core.shouldExcludePath('notes.md', false, noTestsDocs), true);
assert.strictEqual(core.shouldExcludePath('README.md', false, noTestsDocs), false);

// Custom dirs & exts
const customCfg = core.cloneFilterConfig(defaultCfg);
customCfg.customDirs = ['fixtures', 'src/generated'];
customCfg.customExts = ['sql', '.csv'];
assert.strictEqual(core.shouldExcludePath('fixtures/a.json', false, customCfg), true);
assert.strictEqual(core.shouldExcludePath('src/generated/x.java', false, customCfg), true);
assert.strictEqual(core.shouldExcludePath('db/init.sql', false, customCfg), true);
assert.strictEqual(core.shouldExcludePath('data/table.csv', false, customCfg), true);

// Nested .gitignore + '!' negation cannot override .env
const gi = core.parseGitignore('*.tmp\n!keep.tmp\n!.env\n', 'sub');
assert.strictEqual(core.shouldExcludePath('sub/a.tmp', false, defaultCfg, gi), true);
assert.strictEqual(core.shouldExcludePath('sub/keep.tmp', false, defaultCfg, gi), false);
assert.strictEqual(core.shouldExcludePath('.env', false, defaultCfg, gi), true);

// 4. Compression preserves Python leading indentation!
const pyRaw = 'def f():   \r\n    return 1  \r\n\r\n\r\n\r\n    # indented\r\n';
const pyCmp = core.compressSourceText(pyRaw);
assert.strictEqual(pyCmp, 'def f():\n    return 1\n\n    # indented\n');

// 5. Multi-part packing + PROJECT INDEX + oversized file chunking
const files = [
  { path: 'src/a.js', content: 'A'.repeat(400) + '\n' },
  { path: 'src/b.js', content: 'B'.repeat(400) + '\n' },
  { path: 'src/c.js', content: 'C'.repeat(400) + '\n' },
  { path: 'src/d.js', content: 'D'.repeat(400) + '\n' }
];
const packed = core.packProjectToParts('My App', files, { maxPartBytes: 1200, compress: false });
assert(packed.parts.length >= 2, `Expected >=2 parts, got ${packed.parts.length}`);
assert.strictEqual(packed.parts[0].filename, 'My_App_part1.txt');
assert.strictEqual(packed.parts[1].filename, 'My_App_part2.txt');
assert(packed.parts[0].content.includes('PROJECT INDEX'));
assert(packed.parts[0].content.includes('[part1] src/a.js'));
assert(packed.parts[0].content.includes('[part2]'));

// Single huge file split cleanly along line boundaries without losing data
const bigLines = Array.from({ length: 120 }, (_, i) => `line_${i}_${'x'.repeat(20)}`).join('\n');
const bigPacked = core.packProjectToParts('Big', [{ path: 'big.txt', content: bigLines }], { maxPartBytes: 1500 });
assert(bigPacked.parts.length >= 2);
assert(bigPacked.parts[0].content.includes('chunk 1/'));
assert(bigPacked.parts.some((p) => p.content.includes('line_0_')));
assert(bigPacked.parts.some((p) => p.content.includes('line_119_')));

// 6. Prompt builders
assert(core.buildPlanPrompt('Add auth').includes('DO NOT write code yet'));
assert(core.buildPlanPrompt('Add auth', { lang: 'ru' }).includes('КОД ПОКА НЕ ПИШИ'));
assert(core.buildFullFilesPrompt('Use JWT').includes('<<<FULL_FILE:'));
assert(core.buildFullFilesPrompt('Use JWT').includes('Use JWT'));
assert(core.buildSearchReplacePrompt('Fix typo').includes('<<<<<<< SEARCH'));

// 7. parseAiResponse: FULL_FILE (with outer fence stripped + inner fence kept), DELETE, RENAME+edit, secrets, conflict
const fullReply = [
  '<<<FULL_FILE: src/app.js>>>',
  '```js',
  'const x = 1;',
  '```',
  '<<<END_FILE>>>',
  '',
  '<<<FULL_FILE: README.md>>>',
  '# Title',
  '```bash',
  'echo hi',
  '```',
  '<<<END_FILE>>>',
  '',
  '<<<DELETE_FILE: src/old.js>>>',
  '<<<DELETE_FILE: .env>>>',
  '<<<FULL_FILE: ../evil.js>>>',
  'NO',
  '<<<END_FILE>>>',
  '',
  '<<<RENAME_FILE: src/a.js -> src/b.js>>>',
  '<<<FULL_FILE: src/b.js>>>',
  'export const b = 2;',
  '<<<END_FILE>>>',
  '',
  '<<<FULL_FILE: src/clash.js>>>',
  'x',
  '<<<END_FILE>>>',
  '<<<DELETE_FILE: src/clash.js>>>',
  '',
  'FILE: src/patch.js',
  '<<<<<<< SEARCH',
  'const p = 1;',
  '=======',
  'const p = 2; // $$ $&',
  '>>>>>>> REPLACE',
  'DELETE: это просто пояснение в тексте'
].join('\n');

const parsed = core.parseAiResponse(fullReply);
assert.strictEqual(parsed.operations.length, 5);
assert.strictEqual(parsed.operations[0].action, 'full');
assert.strictEqual(parsed.operations[0].path, 'src/app.js');
assert.strictEqual(parsed.operations[0].content, 'const x = 1;');
assert.strictEqual(parsed.operations[1].path, 'README.md');
assert(parsed.operations[1].content.includes('```bash'));
assert.strictEqual(parsed.operations[2].action, 'delete');
assert.strictEqual(parsed.operations[2].path, 'src/old.js');
assert.strictEqual(parsed.operations[3].action, 'rename');
assert.strictEqual(parsed.operations[3].path, 'src/a.js');
assert.strictEqual(parsed.operations[3].toPath, 'src/b.js');
assert.strictEqual(parsed.operations[3].content, 'export const b = 2;');
assert.strictEqual(parsed.operations[4].action, 'edit');
assert.strictEqual(parsed.operations[4].path, 'src/patch.js');
assert(parsed.warnings.some((w) => w.includes('.env')));
assert(parsed.warnings.some((w) => w.includes('../evil.js')));
assert(parsed.warnings.some((w) => w.includes('src/clash.js') && w.includes('Конфликт')));

// 8. Truncation risk detection
const bigOld = Array.from({ length: 60 }, (_, i) => `const line${i} = ${i};`).join('\n');
assert.strictEqual(core.detectTruncationRisk(bigOld, 'const line0 = 0;\n// ... остальной код без изменений\n').risky, true);
assert.strictEqual(core.detectTruncationRisk(bigOld, '# ... rest of file\n').risky, true);
assert.strictEqual(core.detectTruncationRisk(bigOld, Array.from({ length: 10 }, (_, i) => `const line${i} = ${i};`).join('\n')).risky, true);
assert.strictEqual(core.detectTruncationRisk(bigOld, bigOld + '\nconst extra = 1;').risky, false);
assert.strictEqual(core.detectTruncationRisk('', '// ... rest').risky, false);

// 9. applyEditHunks (CRLF, $$ /$& safety, unique enforcement)
const crlf = core.applyEditHunks('a\r\nconst p = 1;\r\nb\r\n', [
  { search: 'const p = 1;', replace: 'const p = 2; // $$ $& $1' }
], true);
assert.strictEqual(crlf.ok, true);
assert.strictEqual(crlf.newContent, 'a\r\nconst p = 2; // $$ $& $1\r\nb\r\n');
assert.strictEqual(core.applyEditHunks('x\nx\n', [{ search: 'x', replace: 'y' }], true).ok, false);

// 10. Summary & simple diff
assert.deepStrictEqual(core.computeLineSummary('a\nb', 'a\nb\nc'), { oldLines: 2, newLines: 3 });
const sDiff = core.computeSimpleDiff('1\n2\n3\n4\n5', '1\n2\nX\n4\n5');
assert(sDiff.some((r) => r.type === 'del' && r.line === '3'));
assert(sDiff.some((r) => r.type === 'add' && r.line === 'X'));

// 11. content-drop pure helpers
const drop = require('./content-drop.js');
assert.strictEqual(drop.acceptsTextFile(null), true);
assert.strictEqual(drop.acceptsTextFile(''), true);
assert.strictEqual(drop.acceptsTextFile('*/*'), true);
assert.strictEqual(drop.acceptsTextFile('image/*,text/plain'), true);
assert.strictEqual(drop.acceptsTextFile('.pdf,.txt'), true);
assert.strictEqual(drop.acceptsTextFile('image/*'), false);
assert.strictEqual(drop.acceptsTextFile('video/mp4'), false);
assert.strictEqual(drop.extractDragId('abc-123', ''), 'abc-123');
assert.strictEqual(drop.extractDragId('', '__AI_PACKER_DRAG__:xyz-789'), 'xyz-789');
assert.strictEqual(drop.extractDragId('', 'ordinary text'), null);

// 12. Strict text-only / no-ZIP guarantees, customFiles, getExclusionReason, manifest version
assert.strictEqual(core.isHardBinaryFile('backup.zip'), true);
assert.strictEqual(core.isHardBinaryFile('lib/app.jar'), true);
assert.strictEqual(core.isHardBinaryFile('img/logo.png'), true);
assert.strictEqual(core.isHardBinaryFile('src/main.java'), false);
assert.strictEqual(core.isKnownTextFile('backup.zip'), false);

const customFileCfg = core.cloneFilterConfig(core.DEFAULT_FILTER_CONFIG);
customFileCfg.customFiles = ['src/dump.json', '*.min.js'];
assert.strictEqual(core.shouldExcludePath('src/dump.json', false, customFileCfg), true);
assert.strictEqual(core.shouldExcludePath('assets/bundle.min.js', false, customFileCfg), true);
assert.strictEqual(core.shouldExcludePath('src/app.js', false, customFileCfg), false);

const zipReason = core.getExclusionReason('archive.zip', false, customFileCfg);
assert(zipReason && zipReason.hard === true);
const fileReason = core.getExclusionReason('src/dump.json', false, customFileCfg);
assert(fileReason && fileReason.hard === false && fileReason.reason === 'Свой файл');
const noArchivePreset = core.cloneFilterConfig(core.DEFAULT_FILTER_CONFIG);
noArchivePreset.presets.archives = false;
noArchivePreset.presets.media = false;
assert.strictEqual(core.shouldExcludePath('archive.zip', false, noArchivePreset), true);
assert.strictEqual(core.shouldExcludePath('photo.png', false, noArchivePreset), true);

const strictPack = core.packProjectToParts('Strict', [
  { path: 'src/ok.js', content: 'const ok = 1;\n' },
  { path: 'data.zip', content: 'PK\x03\x04binary' },
  { path: 'nullbin', content: 'abc\0def' }
], { maxPartBytes: 10000 });
assert.strictEqual(strictPack.totalFiles, 1);
assert.deepStrictEqual(strictPack.skippedBinary, ['data.zip', 'nullbin']);
assert(strictPack.parts[0].filename.endsWith('.txt'));

const ignoreText = core.serializeAipackignore({
  presets: core.DEFAULT_FILTER_CONFIG.presets,
  respectGitignore: true,
  customDirs: ['fixtures', 'tmp/cache'],
  customExts: ['.sql', 'csv'],
  customFiles: ['*.min.js']
}, ['src/heavy.json']);
const ignoreMatchers = core.parseGitignore(ignoreText, '');
assert.strictEqual(core.shouldExcludePath('fixtures/a.txt', false, { presets: {}, respectGitignore: true }, ignoreMatchers), true);
assert.strictEqual(core.shouldExcludePath('tmp/cache/x.txt', false, { presets: {}, respectGitignore: true }, ignoreMatchers), true);
assert.strictEqual(core.shouldExcludePath('db/init.sql', false, { presets: {}, respectGitignore: true }, ignoreMatchers), true);
assert.strictEqual(core.shouldExcludePath('data.csv', false, { presets: {}, respectGitignore: true }, ignoreMatchers), true);
assert.strictEqual(core.shouldExcludePath('app.min.js', false, { presets: {}, respectGitignore: true }, ignoreMatchers), true);
assert.strictEqual(core.shouldExcludePath('src/heavy.json', false, { presets: {}, respectGitignore: true }, ignoreMatchers), true);
assert.strictEqual(core.shouldExcludePath('src/ok.js', false, { presets: {}, respectGitignore: true }, ignoreMatchers), false);

// 13. Global defaults, cloneGlobalSettings validation, and deep-copy project isolation
assert.strictEqual(core.DEFAULT_GLOBAL_SETTINGS.chunkSizeKb, 500);
assert.strictEqual(core.DEFAULT_GLOBAL_SETTINGS.compressText, false);

const clonedGlobal = core.cloneGlobalSettings({
  chunkSizeKb: 999,
  compressText: true,
  filterConfig: { presets: { tests: true }, customDirs: ['fixtures'], customExts: ['.sql'], customFiles: ['*.min.js'] }
});
assert.strictEqual(clonedGlobal.chunkSizeKb, 500);
assert.strictEqual(clonedGlobal.compressText, true);
assert.strictEqual(clonedGlobal.filterConfig.presets.tests, true);
assert.strictEqual(clonedGlobal.filterConfig.presets.buildDirs, true);

const validGlobal = core.cloneGlobalSettings({
  chunkSizeKb: 750,
  compressText: true,
  filterConfig: { presets: { docs: true }, customDirs: ['cache'], customExts: ['.tmp'], customFiles: ['dump.json'] }
});
assert.strictEqual(validGlobal.chunkSizeKb, 750);

const projRec = {
  id: 'p1',
  name: 'demo',
  handle: { kind: 'directory' },
  manualExcluded: ['a.js'],
  manualIncluded: ['b.log']
};
core.applyDefaultSettingsToProject(projRec, validGlobal);
assert.strictEqual(projRec.id, 'p1');
assert.strictEqual(projRec.name, 'demo');
assert.strictEqual(projRec.handle.kind, 'directory');
assert.strictEqual(projRec.chunkSizeKb, 750);
assert.strictEqual(projRec.compressText, true);
assert.deepStrictEqual(projRec.manualExcluded, []);
assert.deepStrictEqual(projRec.manualIncluded, []);
projRec.filterConfig.customDirs.push('extra');
projRec.filterConfig.customFiles.push('x.js');
projRec.filterConfig.presets.docs = false;
assert.deepStrictEqual(validGlobal.filterConfig.customDirs, ['cache']);
assert.deepStrictEqual(validGlobal.filterConfig.customFiles, ['dump.json']);
assert.strictEqual(validGlobal.filterConfig.presets.docs, true);

// 14. parseExclusionRule unified smart input
assert.deepStrictEqual(core.parseExclusionRule('fixtures/'), { kind: 'dir', value: 'fixtures' });
assert.deepStrictEqual(core.parseExclusionRule('src/generated/'), { kind: 'dir', value: 'src/generated' });
assert.deepStrictEqual(core.parseExclusionRule('vendor'), { kind: 'dir', value: 'vendor' });
assert.deepStrictEqual(core.parseExclusionRule('.sql'), { kind: 'ext', value: '.sql' });
assert.deepStrictEqual(core.parseExclusionRule('*.SQL'), { kind: 'ext', value: '.sql' });
assert.deepStrictEqual(core.parseExclusionRule('*.min.js'), { kind: 'file', value: '*.min.js' });
assert.deepStrictEqual(core.parseExclusionRule('src/dump.json'), { kind: 'file', value: 'src/dump.json' });
assert.deepStrictEqual(core.parseExclusionRule('./docs\\api/'), { kind: 'dir', value: 'docs/api' });
assert.strictEqual(core.parseExclusionRule(''), null);
assert.strictEqual(core.parseExclusionRule('   '), null);
assert.strictEqual(core.parseExclusionRule('/'), null);

// 15. content-drop rejects directory/folder/archive inputs so Gemini does not wrap .txt in .zip
function mkInput(props = {}, attrs = {}, parent = null) {
  return Object.assign({
    disabled: false,
    multiple: false,
    webkitdirectory: false,
    directory: false,
    name: '',
    id: '',
    className: '',
    parentElement: parent,
    getAttribute: (k) => (Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null),
    hasAttribute: (k) => Object.prototype.hasOwnProperty.call(attrs, k)
  }, props);
}

const regularInput1 = mkInput({ id: 'file-a' }, { accept: '*/*' });
const regularInput2 = mkInput({ id: 'file-b' }, { accept: '*/*' });
const txtMultiInput = mkInput({ id: 'txt-multi', multiple: true }, { accept: '.txt,text/plain' });
const webkitDirProp = mkInput({ id: 'dir-prop', webkitdirectory: true }, {});
const webkitDirAttr = mkInput({ id: 'dir-attr' }, { webkitdirectory: '' });
const dirAttr = mkInput({ id: 'dir-attr-2' }, { directory: '' });
const ruLabelDir = mkInput({ id: 'ru-dir' }, { 'aria-label': 'Загрузить папку с кодом' });
const folderNameInput = mkInput({ id: 'local-folder-upload-input' }, {});
const folderParent = { tagName: 'UPLOAD-FOLDER-BUTTON', id: '', className: '', parentElement: null, getAttribute: () => null };
const nestedInFolder = mkInput({ id: 'nested-file' }, {}, folderParent);

assert.strictEqual(drop.isDirectoryOrArchiveInput(webkitDirProp), true);
assert.strictEqual(drop.isDirectoryOrArchiveInput(webkitDirAttr), true);
assert.strictEqual(drop.isDirectoryOrArchiveInput(dirAttr), true);
assert.strictEqual(drop.isDirectoryOrArchiveInput(ruLabelDir), true);
assert.strictEqual(drop.isDirectoryOrArchiveInput(folderNameInput), true);
assert.strictEqual(drop.isDirectoryOrArchiveInput(nestedInFolder), true);
assert.strictEqual(drop.isDirectoryOrArchiveInput(regularInput1), false);
assert.strictEqual(drop.isDirectoryOrArchiveInput(txtMultiInput), false);

assert.strictEqual(drop.selectBestFileInput([regularInput1, webkitDirAttr, folderNameInput], 1), regularInput1);
assert.strictEqual(drop.selectBestFileInput([webkitDirProp, webkitDirAttr, nestedInFolder], 1), null);
assert.strictEqual(drop.selectBestFileInput([regularInput1, regularInput2], 1), regularInput1);
assert.strictEqual(drop.selectBestFileInput([regularInput1, txtMultiInput], 2), txtMultiInput);
assert.strictEqual(drop.selectBestFileInput([regularInput1, txtMultiInput], 1), txtMultiInput);

// 16. v2.4.0: secret scanner, delta packing, Myers diff, prompt modes/i18n/rules, fix-errors prompt, Markdown fallback, i18n parity, PNG icons
const secretSample = [
  'const g = "AIza' + 'SyA12345678901234567890123456789012";',
  'const o = "sk-proj-' + 'ABCDEFGHIJKLMNOPQRSTUV123456";',
  'const gh = "ghp_' + 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8";',
  'const aws = "AKIA' + 'IOSFODNN7EXAMPLE";',
  'const sl = "xoxb-' + '1234567890-abcdefghij";',
  'const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U";',
  'const dbProd = "postgres://admin:S3cr3tP4ss@prod.db.internal:5432/app";',
  'const dbLocal = "postgres://user:password@localhost:5432/dev";',
  'const fakeToken = "fake-token-for-unit-test";',
  '-----BEGIN RSA PRIVATE KEY-----\nMIIE...\n-----END RSA PRIVATE KEY-----'
].join('\n');
const secRes = core.scanAndRedactSecrets(secretSample, { redact: true });
assert.strictEqual(secRes.count, 8, `Expected 8 real secrets redacted, got ${secRes.count}`);
assert(secRes.text.includes('[REDACTED]'));
assert(secRes.text.includes('[REDACTED_PRIVATE_KEY]'));
assert(secRes.text.includes('fake-token-for-unit-test'), 'Must not false-positive on test strings');
assert(secRes.text.includes('postgres://user:password@localhost:5432/dev'), 'Must skip localhost placeholder DB URIs');
assert(!secRes.text.includes('S3cr3tP4ss'), 'Prod DB password must be redacted');

const deltaPack = core.packProjectToParts('My App', [
  { path: 'config.js', content: `export const k = "AKIAIOSFODNN7EXAMPLE";\n` }
], { maxPartBytes: 10000, redactSecrets: true, isDelta: true });
assert.strictEqual(deltaPack.redactedCount, 1);
assert.strictEqual(deltaPack.parts[0].filename, 'My_App_delta.txt');
assert(deltaPack.parts[0].content.includes('PROJECT DELTA'));
assert(deltaPack.parts[0].content.includes('[REDACTED]'));
assert(!deltaPack.parts[0].content.includes('AKIAIOSFODNN7EXAMPLE'));

// Delta path computation
const snap = { 'a.js': { size: 10, lastModified: 100 }, 'b.js': { size: 20, lastModified: 200 } };
const dPaths = core.computeDeltaPaths([
  { path: 'a.js', size: 10, lastModified: 100 },
  { path: 'b.js', size: 25, lastModified: 200 },
  { path: 'c.js', size: 5, lastModified: 300 }
], new Set(['a.js', 'b.js', 'c.js']), snap);
assert.deepStrictEqual(dPaths, ['b.js', 'c.js']);

// Myers diff must NOT mark unchanged middle lines as deleted+added
const bigOldMid = Array.from({ length: 40 }, (_, i) => `line_${i}`).join('\n');
const bigNewMid = bigOldMid.replace('line_1', 'line_1_MOD').replace('line_38', 'line_38_MOD');
const myers = core.computeLineDiff(bigOldMid, bigNewMid, { contextLines: 1 });
const dStats = core.countDiffStats(myers);
assert.deepStrictEqual(dStats, { added: 2, deleted: 2 });
assert(myers.some((r) => r.type === 'gap'));
assert(myers.some((r) => r.type === 'add' && r.oldLine === null && r.newLine === 2));

// Prompt modes, EN lang, projectRules, fix-errors prompt
assert(core.buildPlanPrompt('Crash', { mode: 'bugfix', lang: 'en', projectRules: 'Use TypeScript' }).includes('Use TypeScript'));
assert(core.buildPlanPrompt('Crash', { mode: 'bugfix', lang: 'en' }).includes('root cause'));
assert(core.buildPlanPrompt('Audit', { mode: 'review', lang: 'ru' }).includes('ревью'));
assert(core.buildFullFilesPrompt('Ok', { lang: 'en' }).includes('Plan approved.'));
assert(core.buildSearchReplacePrompt('Ok', { lang: 'en' }).includes('SEARCH/REPLACE'));
const fixP = core.buildFixErrorsPrompt([{ path: 'src/a.js', error: 'SEARCH not found' }], 'en');
assert(fixP.includes('src/a.js') && fixP.includes('SEARCH not found') && fixP.includes('<<<FULL_FILE:'));

// Safe Markdown fallback parser
const mdReply = 'Here is the updated file:\n**src/demo.js**\n```js\nexport const x = 42;\n```\n';
const mdParsed = core.parseAiResponse(mdReply);
assert.strictEqual(mdParsed.operations.length, 1);
assert.strictEqual(mdParsed.operations[0].path, 'src/demo.js');
assert.strictEqual(mdParsed.operations[0].fromMarkdownFallback, true);
assert(mdParsed.warnings.length >= 1);

// Strict tags take precedence over Markdown fallback
const mixedParsed = core.parseAiResponse('**ignored.js**\n```js\n1\n```\n<<<FULL_FILE: real.js>>>\n2\n<<<END_FILE>>>');
assert.strictEqual(mixedParsed.operations.length, 1);
assert.strictEqual(mixedParsed.operations[0].path, 'real.js');
assert.strictEqual(Boolean(mixedParsed.operations[0].fromMarkdownFallback), false);

// i18n EN/UK/RU key parity & Ukrainian locale rule
const i18n = require('./i18n.js');
const enKeys = Object.keys(i18n.STRINGS.en).sort();
const ukKeys = Object.keys(i18n.STRINGS.uk).sort();
const ruKeys = Object.keys(i18n.STRINGS.ru).sort();
assert.deepStrictEqual(enKeys, ukKeys, 'i18n EN and UK keys must match 1:1');
assert.deepStrictEqual(enKeys, ruKeys, 'i18n EN and RU keys must match 1:1');
assert.strictEqual(i18n.t('en', 'deltaBtn', { n: 3 }), 'Δ Chg (3)');
assert.strictEqual(i18n.t('uk', 'deltaBtn', { n: 3 }), 'Δ Зм. (3)');
assert.strictEqual(i18n.t('ru', 'deltaBtn', { n: 3 }, { language: 'en-US' }), 'Δ Изм. (3)');

assert.strictEqual(i18n.isUkrainianBrowserLocale({ language: 'uk-UA' }), true);
assert.strictEqual(i18n.isUkrainianBrowserLocale({ language: 'uk' }), true);
assert.strictEqual(i18n.isUkrainianBrowserLocale({ language: 'en-US' }), false);
assert.deepStrictEqual(i18n.getAllowedLanguages({ language: 'uk-UA' }), ['en', 'uk']);
assert.deepStrictEqual(i18n.getAllowedLanguages({ language: 'en-US' }), ['en', 'uk', 'ru']);
assert.strictEqual(i18n.detectDefaultLang({ language: 'uk-UA' }), 'uk');
assert.strictEqual(i18n.detectDefaultLang({ language: 'en-GB' }), 'en');
assert.strictEqual(i18n.detectDefaultLang({ language: 'ru-RU' }), 'ru');
assert.strictEqual(i18n.detectDefaultLang({ language: 'de-DE' }), 'en');
assert.strictEqual(i18n.normalizeLang('ru', { language: 'uk-UA' }), 'uk');
assert.strictEqual(i18n.normalizeLang('ru', { language: 'en-US' }), 'ru');

assert.strictEqual(i18n.localizeReason('Логи', 'en', { language: 'en-US' }), 'Logs');
assert.strictEqual(i18n.localizeReason('Сборка', 'uk', { language: 'uk-UA' }), 'Збірка');
assert.strictEqual(i18n.localizeReason('Бинарник', 'en', { language: 'en-US' }), 'Binary');
assert.strictEqual(i18n.localizeReason('Секрет', 'ru', { language: 'en-US' }), 'Секрет');

// Fenced SEARCH/REPLACE parser + prompt checks (v2.6.0)
assert(core.buildSearchReplacePrompt('ok', { lang: 'en' }).includes('```text'));
assert(core.buildSearchReplacePrompt('ok', { lang: 'uk' }).includes('```text'));
assert(core.buildSearchReplacePrompt('ok', { lang: 'ru' }).includes('```text'));

const fencedSr = [
  'Updated files:',
  '```text',
  'FILE: src/a.js',
  '<<<<<<< SEARCH',
  'const x = 1;',
  '=======',
  'const x = 2;',
  '>>>>>>> REPLACE',
  '',
  'FILE: src/b.js',
  '<<<<<<< SEARCH',
  'const y = 3;',
  '=======',
  'const y = 4;',
  '>>>>>>> REPLACE',
  '',
  'DELETE: src/old.js',
  'RENAME: src/c.js -> src/d.js',
  '```'
].join('\n');
const fencedRes = core.parseAiResponse(fencedSr);
assert.strictEqual(fencedRes.operations.length, 4, `Expected 4 ops from fenced patch, got ${fencedRes.operations.length}`);
assert.strictEqual(fencedRes.operations[0].action, 'edit');
assert.strictEqual(fencedRes.operations[2].action, 'delete');
assert.strictEqual(fencedRes.operations[3].action, 'rename');

// Bare FILE: outside fence + fenced hunk
const bareFileFencedHunk = 'FILE: src/a.js\n```text\n<<<<<<< SEARCH\na\n=======\nb\n>>>>>>> REPLACE\n```';
assert.strictEqual(core.parseAiResponse(bareFileFencedHunk).operations.length, 1);

// 4-backtick fence protecting triple backticks inside SEARCH/REPLACE body
const fourTickPatch = [
  '````text',
  'FILE: README.md',
  '<<<<<<< SEARCH',
  '```js',
  'old()',
  '```',
  '=======',
  '```js',
  'new()',
  '```',
  '>>>>>>> REPLACE',
  '````'
].join('\n');
const fourTickRes = core.parseAiResponse(fourTickPatch);
assert.strictEqual(fourTickRes.operations.length, 1);
assert(fourTickRes.operations[0].hunks[0].replace.includes('new()'));

// Prose JS code block with DELETE: MUST be ignored (no false positive!)
const proseJsFence = 'Example:\n```js\nDELETE: fake.js\n```\n';
assert.strictEqual(core.parseAiResponse(proseJsFence).operations.length, 0);

// normalizeFocusSets
const normFs = core.normalizeFocusSets([
  { id: '1', name: '  Backend  ', paths: ['src\\a.js', 'src/a.js', '.env', '../bad.js'] },
  { id: '2', name: 'backend', paths: ['src/b.js'] },
  { name: '   ', paths: ['x.js'] },
  ...Array.from({ length: 25 }, (_, i) => ({ name: `Set ${i}`, paths: [`f${i}.js`] }))
]);
assert.strictEqual(normFs.length, 20, 'normalizeFocusSets must cap at 20');
assert.strictEqual(normFs[0].name, 'Backend');
assert.deepStrictEqual(normFs[0].paths, ['src/a.js']);

// Ukrainian prompt builders
assert(core.buildPlanPrompt('Баг', { mode: 'bugfix', lang: 'uk', projectRules: 'Use TS' }).includes('першопричину'));
assert(core.buildPlanPrompt('Ревю', { mode: 'review', lang: 'uk' }).includes('рев’ю'));
assert(core.buildFullFilesPrompt('Ок', { lang: 'uk' }).includes('План підтверджую.'));
assert(core.buildSearchReplacePrompt('Ок', { lang: 'uk' }).includes('SEARCH/REPLACE'));
assert(core.buildFixErrorsPrompt([{ path: 'src/a.js', error: 'err' }], 'uk').includes('перегенеруй'));

// PNG icons exist and have valid PNG signature
const fs = require('fs');
const pMod = require('path');
for (const sz of [16, 32, 48, 128]) {
  const iconBuf = fs.readFileSync(pMod.join(__dirname, 'icons', `icon${sz}.png`));
  assert.deepStrictEqual(Array.from(iconBuf.slice(0, 4)), [137, 80, 78, 71]);
}

const manifest = JSON.parse(fs.readFileSync(pMod.join(__dirname, 'manifest.json'), 'utf8'));
assert.strictEqual(manifest.name, '__MSG_extName__');
assert.strictEqual(manifest.description, '__MSG_extDesc__');
assert.strictEqual(manifest.action.default_title, '__MSG_actionTitle__');
assert.strictEqual(manifest.default_locale, 'en');
assert.strictEqual(manifest.version, '2.6.0');
assert.strictEqual(manifest.manifest_version, 3);
assert.strictEqual(manifest.minimum_chrome_version, '116');
assert(Array.isArray(manifest.permissions) && manifest.permissions.includes('clipboardRead'), 'manifest must declare clipboardRead');

// Chrome _locales validation (EN, UK, RU)
for (const loc of ['en', 'uk', 'ru']) {
  const messages = JSON.parse(fs.readFileSync(pMod.join(__dirname, '_locales', loc, 'messages.json'), 'utf8'));
  assert(messages.extName && messages.extName.message.length > 0 && messages.extName.message.length <= 75, `${loc} extName length`);
  assert(messages.extDesc && messages.extDesc.message.length > 0 && messages.extDesc.message.length <= 132, `${loc} extDesc length`);
  assert(messages.actionTitle && messages.actionTitle.message.length > 0, `${loc} actionTitle`);
}

console.log('All extension packer-core tests passed.');
