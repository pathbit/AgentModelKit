// Planted cases for check-language.mjs, the language gate.
//
// The cases live in selftest-cases.json, which test_language.py reads too, so
// passing here and there means both programs agree on them. Runs beside the
// program, or as tests/check-language.test.mjs with the program in scripts/.
//
//     node --test check-language.test.mjs

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const TOOL = [HERE, join(HERE, '..', 'scripts')].find(folder => existsSync(join(folder, 'check-language.mjs')));
const gate = await import(pathToFileURL(join(TOOL, 'check-language.mjs')).href);

const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
const CASES = readJson([join(HERE, 'selftest-cases.json'), join(TOOL, 'selftest-cases.json')].find(path => existsSync(path)));
const WORDS = readJson(join(TOOL, 'language-words.json'));
const HAS_GIT = spawnSync('git', ['--version']).status === 0;

function checkGroup(group, reason) {
  const wrong = [
    ...CASES[group].fail.filter(value => !reason(value)).map(value => `should fail: ${value}`),
    ...CASES[group].pass.filter(value => reason(value)).map(value => `should pass: ${value} (${reason(value)})`),
  ];
  assert.deepEqual(wrong, []);
}

describe('verdicts', () => {
  const rules = new gate.Rules(WORDS);

  test('names', () => checkGroup('names', value => rules.nameReason(value)));
  test('text lines', () => checkGroup('lines', value => rules.textReason(value)));
  test('literals', () => checkGroup('literals', value => rules.identifierReason(value) || rules.pathReason(value)));
});

test('HTML comments keep their line numbers and stop at the closing marker', () => {
  const rules = new gate.Rules(WORDS);
  const word = CASES.lines.fail.find(line => /^[A-Za-z]+$/.test(line));
  const scan = (lines, path = 'page.html') => {
    const text = lines.join('\n');
    return gate.checkContent(rules, path, gate.fileKind(path, text), text)
      .map(([line, rule]) => [line, rule]).sort(([a], [b]) => a - b);
  };
  assert.deepEqual(scan([
    `Read more <!-- ${word}`, word, `${word} --> More text here`,
    `${word} --> More text here`, `Read more <!-- English --> <!-- ${word} --> End here`,
  ]), [[1, 'text'], [2, 'text'], [3, 'text'], [5, 'text']]);
  assert.deepEqual(scan(['<!--', `${word} --!> More text here`]), [[2, 'text']]);
  assert.deepEqual(scan([`Read more <!-- ${word}`]), [[1, 'text']]);
  assert.deepEqual(scan([`${word} --> More text here`]), []);
  assert.deepEqual(scan(['const a = "<!--";', `const b = "${word} --> More text here";`], 'view.js'), []);
  assert.deepEqual(scan(['const a = `<!--', `${word} --> More text here\`;`], 'view.js'), [[2, 'text']]);
});

test('each file format', async t => {
  const rules = new gate.Rules(WORDS, CASES.config);
  for (const { path, lines, expect } of CASES.files) {
    await t.test(path, () => {
      const text = `${lines.join('\n')}\n`;
      const found = gate.checkContent(rules, path, gate.fileKind(path, text), text);
      const actual = found.map(([line, rule, , value]) => `${line} ${rule}${rule === 'text' ? '' : ` ${value}`}`);
      assert.deepEqual(actual.sort(), [...expect].sort());
    });
  }
});

describe('whole repository', { skip: !HAS_GIT && 'git is not installed' }, () => {
  const { config, files, utf16, tracked, expect } = CASES.repository;
  let folder, root, configPath, environment;

  function create(name, contents, wide = {}, added = []) {
    const target = join(folder, name);
    const entries = [
      ...Object.entries(contents).map(([path, text]) => [path, Buffer.from(text, 'utf8')]),
      ...Object.entries(wide).map(([path, text]) => [path, Buffer.from(`\ufeff${text}`, 'utf16le')]),
    ];
    for (const [path, data] of entries) {
      mkdirSync(dirname(join(target, path)), { recursive: true });
      writeFileSync(join(target, path), data);
    }
    for (const args of [['init', '--quiet'], ...(added.length ? [['add', '--', ...added]] : [])]) {
      assert.equal(spawnSync('git', ['-C', target, ...args], { env: environment }).status, 0);
    }
    return target;
  }

  function runGate(args = [], where = root) {
    const command = [join(TOOL, 'check-language.mjs'), where, '--config', configPath, ...args];
    return spawnSync(process.execPath, command, { env: environment, encoding: 'utf8' });
  }

  const lines = (...args) => runGate(args).stdout.split('\n').filter(Boolean);

  before(() => {
    folder = realpathSync(mkdtempSync(join(tmpdir(), 'check-language-')));
    // Git for Windows cannot open os.devNull as a config file, so an empty one stands in.
    const gitConfig = join(folder, 'gitconfig');
    writeFileSync(gitConfig, '');
    environment = {
      ...process.env, GIT_CONFIG_GLOBAL: gitConfig, GIT_CONFIG_NOSYSTEM: '1',
      XDG_CONFIG_HOME: folder, GIT_CEILING_DIRECTORIES: dirname(folder),
    };
    configPath = join(folder, 'config.json');
    writeFileSync(configPath, JSON.stringify(config));
    root = create('repository', files, utf16, tracked);
  });

  after(() => rmSync(folder, { recursive: true, force: true }));

  test('findings and exit status', () => {
    const result = runGate();
    assert.deepEqual(result.stdout.split('\n').filter(Boolean), expect);
    assert.equal(result.status, 1);
    assert.equal(result.stderr, 'check-language: 11 findings in 11 files (path 2, name 1, text 2, parity 6)\n');
  });

  test('rule groups and filters', () => {
    assert.deepEqual(lines('--rules', 'paths'), expect.filter(line => line.includes('[path]')));
    assert.deepEqual(lines('--rules=parity'), expect.filter(line => line.includes('[parity]')));
    assert.deepEqual(lines('--only', 'notes/**'), expect.filter(line => line.includes('notes/')));
    assert.deepEqual(lines('--exclude', 'docs/**', '--summary'),
      ['path 2', 'name 1', 'text 1', 'parity 0', 'total 4 in 4 files']);
    assert.deepEqual(lines('--max', '1'), expect.slice(0, 1));
  });

  test('clean repository', () => {
    const target = create('clean', {
      'README.md': '# Data\n', 'README.pt-BR.md': '# Dados\n', 'README.es.md': '# Datos\n', 'src/portal.py': "base = 'data'\n",
    });
    const result = runGate([], target);
    assert.deepEqual([result.status, result.stdout, result.stderr], [0, '', 'check-language: clean\n']);
  });

  test('cannot run', () => {
    assert.equal(runGate(['--rules', 'spelling']).status, 2);
    assert.equal(runGate(['--nonsense']).status, 2);
    assert.equal(runGate([], folder).status, 2);
  });
});
