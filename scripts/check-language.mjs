#!/usr/bin/env node
// Language gate: fail when Portuguese comes back in names or code, or when a
// document lacks one of its translations.
//
// Twin of check_language.py. Both read language-words.json (shared rules) and
// language-config.json (per repository) and must print the same bytes for the
// same tree, so every change here goes there too. Node 18+, no dependencies.
//
// Usage: check-language.mjs [ROOT] [--config FILE] [--words FILE]
//                           [--rules paths,code,docs,parity] [--only GLOB]
//                           [--exclude GLOB] [--summary] [--max N]
//
// Rules
//   path    a folder or file name holds a Portuguese word
//   name    an identifier, key, id or path written in code or text does
//   text    a comment, string or prose line is Portuguese
//   parity  a document lacks pt-BR or es, or a translation does not match it
//
// Configuration keys (JSON; a key starting with _ is a comment):
//   layout            [{source, translation}] with {lang} {dir} {name} {ext} {rest}
//   vendored, vendored_except, exempt   globs: not read and not named
//   content_exempt, parity_exempt       globs
//   legacy_files, legacy_names          legacy modules, and old names that
//                                       documents may quote in code spans
//   allowed_terms, allowed_names, allowed_strings, allowed_lines
//                                       what is not Portuguese here
//
// Text is judged whole and again piece by piece (a trailing comment, a quoted
// string, an HTML text node, a table cell), so one Portuguese word cannot hide
// behind the code around it. Words in text that look like code (snake_case,
// camelCase, a.b, .selector, --flag, {placeholder}, NAME=, a SQL table) are
// judged as names. A comment that says legacy-name exempts its line and the next.
// Exit status: 0 clean, 1 findings, 2 cannot run.

import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const LANGUAGES = ['pt-BR', 'es'];
export const RULES = ['path', 'name', 'text', 'parity'];
export const GROUPS = ['paths', 'code', 'docs', 'parity'];
// The pragma counts only in a comment and only as a whole word, so a file name
// such as legacy-names.mjs does not switch the check off.
const PRAGMA = /(?<![A-Za-z0-9_])(?<![A-Za-z0-9_]-)legacy-name(?![A-Za-z0-9_])(?!-[A-Za-z0-9_])/g;
const COMMENT_MARK = /#|\/\/|\/\*|<!--|^[ \t]*\*/;
const CONFIG_KEYS = [
  'name', 'layout', 'vendored', 'vendored_except', 'exempt', 'content_exempt',
  'parity_exempt', 'legacy_files', 'legacy_names', 'allowed_terms', 'allowed_names',
  'allowed_strings', 'allowed_lines',
];

// --- words -----------------------------------------------------------------

const LOWER = 'a-z\\u00df-\\u00f6\\u00f8-\\u00ff';
const UPPER = 'A-Z\\u00c0-\\u00d6\\u00d8-\\u00de';
const LATIN = 'A-Za-z\\u00c0-\\u00d6\\u00d8-\\u00f6\\u00f8-\\u00ff';
const RUN = new RegExp(`[${LATIN}]+`, 'g');
// APIs, EXPORTed, TERMINALinfo: an English ending stays with the capitals.
const PART = new RegExp(`[${UPPER}]{2,}(?:s|es|ed|d|ing|er|ers|able|info)(?![${LOWER}])|[${UPPER}]+(?![${LOWER}])`
  + `|[${UPPER}]?[${LOWER}]+|[${UPPER}]+`, 'g');
const MARKS = /[\u0300-\u036f]/g;
// A tilde or cedilla counts inside a word, next to another letter: a character
// class that only lists accented letters is not Portuguese.
const MARKED = '[\\u00c3\\u00c7\\u00d5\\u00e3\\u00e7\\u00f5]';
const ANY_MARKED = new RegExp(MARKED);
// The neighbour must be a plain letter, so a table of accented letters is not a word.
const MARKED_IN_WORD = new RegExp(`${MARKED}[A-Za-z]|[A-Za-z]${MARKED}`);
const ACCENT = /[\u00c0-\u00c2\u00c9\u00ca\u00cd\u00d3\u00d4\u00da\u00e0-\u00e2\u00e9\u00ea\u00ed\u00f3\u00f4\u00fa]/;
const INFINITIVE = ['ar', 'er', 'ir'];

const EMAIL = /(?<![A-Za-z0-9._%+\-])[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g;
// Removed from a line before it is read as prose.
const NOISE = [
  /(?<![A-Za-z])(?:e\.g\.|i\.e\.|a\.k\.a\.|E\.g\.|I\.e\.)/g,
  /(?<![A-Za-z0-9+.\-])[A-Za-z][A-Za-z0-9+.\-]*:\/\/[^ \t\r\n\f\v"'<>)\]`]*/g,
  EMAIL,
  /(?<![A-Za-z0-9_.\-])[A-Za-z0-9_\-]+(?:\.[A-Za-z0-9_\-]+)*\.(?:com|br|org|net|io|dev|co|app)(?![A-Za-z0-9_])[\/A-Za-z0-9_.#?=&%\-]*/g,
  /&(?:[A-Za-z]+|#[0-9]+|#x[0-9A-Fa-f]+);/g,
  /sha(?:1|256|384|512)-[A-Za-z0-9+\/]+={0,2}/g,
  /[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}/g,
  /(?<![A-Za-z0-9_])[0-9A-Fa-f]{16,}(?![A-Za-z0-9_])/g,
];
const BLOB = /[A-Za-z0-9+\/]{32,}={0,2}/g;

// --- names in text ---------------------------------------------------------

const EXTENSION = /\.(?:md|mdc|mjs|cjs|js|ts|py|json|yml|yaml|toml|txt|sh|ps1|png|jpg|jpeg|gif|svg|ico|html|css|env|lock|conf|cfg|ini|log|db|sqlite|pem|key|crt|xml|csv|zip|gz|tgz|pdf|ignore|template|example)$/;
const LAST_SUFFIX = /(?<=[^\/])\.[^.\/]*$/;
const TOKEN = /[^ \t\r\n\f\v"'`()<>\[\]{},;|*=]+/g;
const TRAILING = /(?<![.:!?])[.:!?]+$/;
const IDENTIFIER_LIKE = /^[#.]?[A-Za-z_$\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u00ff][A-Za-z0-9_$.:\-\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u00ff]*$/;
const ATTRIBUTE = /(?<![A-Za-z0-9_\-])(?:id|class|name|for|data-[a-z0-9\-]+)=(?:"([^"<>\n]*)"|'([^'<>\n]*)')/g;
// A string that is only a domain or an e-mail address is not a name.
const ADDRESS = /^(?:[A-Za-z0-9._%+\-]+@)?[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)*\.(?:com|br|org|net|io|dev|co|app)$/;
// Where letters and digits alternate: a hash or a hex number, not joined words.
const ALTERNATION = /(?<=[A-Za-z])(?=[0-9])|(?<=[0-9])(?=[A-Za-z])/g;
const SPACES = /[ \t\r\n\f\v]+/;
// A git hash or another hex number: letters in it spell nothing.
const HEX = /(?<![A-Za-z0-9])(?:0[xX][0-9A-Fa-f]+|[0-9A-Fa-f]{7,})(?![A-Za-z0-9])/g;
// What marks a word in prose as code.
const CODE_LIKE = /[A-Za-z0-9]_[A-Za-z0-9]|[a-z\u00df-\u00ff][A-Z]|[A-Z]{2}[a-z]|[A-Za-z_]\.[A-Za-z_]|^[.#][A-Za-z_]/;
const HEX_COLOR = /^#(?:[0-9A-Fa-f]{3,4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/;
// Names that text refers to: $name, {name}, %(name)s, NAME= and SQL tables.
const REFERENCES = [
  /\$\{?([A-Za-z_][A-Za-z0-9_]*)/g,
  /\{([A-Za-z_][A-Za-z0-9_]*)(?:[.!:][^{} \t]*)?\}/g,
  /%\(([A-Za-z_][A-Za-z0-9_]*)\)/g,
  /(?<![A-Za-z0-9_$.\-])([A-Z_][A-Z0-9_]+)=(?!=)/g,
  /(?<![A-Za-z0-9_])(?:FROM|INTO|UPDATE|JOIN|TABLE|REFERENCES)(?:[ \t]+IF(?:[ \t]+NOT)?[ \t]+EXISTS)?[ \t]+["'`\[]?([A-Za-z_][A-Za-z0-9_]*)/g,
];
// Holes in a message, which must not count as words next to a lone one.
const PLACEHOLDER = /%(?:\([^)\n]{0,100}\))?[-#0+]{0,5}[0-9]{0,5}(?:\.[0-9]{1,5})?[sdifrxXoeEgGc](?![A-Za-z])|\$?\{[A-Za-z0-9_]*(?:[.!:][^{} \t]*)?\}|\$[A-Za-z_][A-Za-z0-9_]*/g;
// Pieces of a line that are judged again on their own.
const SEGMENTS = [
  /(?:^|(?<=[ \t<]))(?:#+|\/\/|--|;)[ \t]+([^\n]+)/g,
  /\/\*([^\n]*?)(?:\*\/|$)/g,
  />([^<>\n]+)</g,
  /"([^"\n]{1,200})"/g,
  /'([^'\n]{1,200})'/g,
];
const CODE_SPAN = /(`+)([^`\n]+)\1/g;

// Scan delimiters once, keeping each comment fragment on its own source line.
function htmlComments(line, continued = false) {
  const parts = [];
  let start = continued ? 0 : -1;
  for (const mark of line.matchAll(/<!--|--!?>/g)) {
    if (mark[0] === '<!--') {
      if (start < 0) start = mark.index + 4;
    } else if (start >= 0) {
      parts.push(line.slice(start, mark.index));
      start = -1;
    }
  }
  if (start >= 0) parts.push(line.slice(start));
  return { parts, open: start >= 0 };
}

// --- lexers ----------------------------------------------------------------

const NAME_START = 'A-Za-z_\\u00aa\\u00b5\\u00ba\\u00c0-\\u00d6\\u00d8-\\u00f6\\u00f8-\\u02af';
const NAME_CHAR = `${NAME_START}0-9`;
const PY_TOKEN = new RegExp(
  '(?<comment>#[^\\n]*)'
  + '|(?<string>(?:[rR][bBfF]?|[bB][rR]?|[fF][rR]?|[uU])?(?:"""|\'\'\'|"|\'))'
  + `|(?<name>[${NAME_START}][${NAME_CHAR}]*)`
  + '|(?<number>[0-9][A-Za-z0-9_.]*)'
  + '|(?<space>[ \\t\\r\\f\\v]+)'
  + '|(?<punct>[\\s\\S])', 'y');
const PY_PLAIN = /[^\\\n{}"']+/y;
const JS_TOKEN = new RegExp(
  '(?<comment>\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$))'
  + '|(?<string>\'(?:\\\\[\\s\\S]|[^\'\\\\\\n])*\'?|"(?:\\\\[\\s\\S]|[^"\\\\\\n])*"?)'
  + '|(?<template>`)'
  + `|(?<name>#?[${NAME_START}$][${NAME_CHAR}$]*)`
  + '|(?<number>\\.?[0-9][A-Za-z0-9_.]*)'
  + '|(?<space>[ \\t\\r\\f\\v\\u00a0]+)'
  + '|(?<punct>\\+\\+|--|=>|\\.\\.\\.|[\\s\\S])', 'y');
const JS_PLAIN = /[^\\`$\n]+/y;
// Bounded, so that a line full of unclosed brackets stays cheap.
const JS_REGEX = /\/(?:\\[^\n]|\[(?:\\[^\n]|[^\]\\\n]){0,2000}\]|[^\\\/\[\n]){1,2000}\/[A-Za-z]*/y;
const BEFORE_REGEX = new Set('return typeof instanceof in of new delete void throw case do else yield await default'.split(' '));
const JSON_TOKEN = new RegExp(
  '(?<comment>\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$))'
  + '|(?<string>"(?:\\\\[\\s\\S]|[^"\\\\\\n])*"?)'
  + '|(?<space>[ \\t\\r\\f\\v]+)'
  + '|(?<punct>[\\s\\S])', 'y');
const ESCAPE = /\\(u[0-9A-Fa-f]{4}|x[0-9A-Fa-f]{2}|[\s\S])/g;
const ESCAPED_LETTER = /^[A-Za-z0-9]/;

// --- line based formats ----------------------------------------------------

const ITEM = '"[^"\\n]*"|\'[^\'\\n]*\'|[^ \\t,\\[\\]"\'#{}]+';
const ITEMS = new RegExp(ITEM, 'g');
const SCALARS = new RegExp(`^[ \\t]*(?:\\[[ \\t]*)?(?:${ITEM})(?:[ \\t]*,[ \\t]*(?:${ITEM}))*[ \\t]*(?:,[ \\t]*)?(?:\\][ \\t]*)?(?:#[^\\n]*)?$`);
const YAML_KEY = /^[ \t]*(?:-[ \t]+)*("[^"\n]*"|'[^'\n]*'|[A-Za-z_$\u00c0-\u00ff][A-Za-z0-9_.$\/\-\u00c0-\u00ff]*)[ \t]*:(?=[ \t]|$)/;
const YAML_ITEM = /^[ \t]*(?:-[ \t]+)+/;
const TOML_KEY = /^[ \t]*("[^"\n]*"|'[^'\n]*'|[A-Za-z0-9_.\-]+)[ \t]*=/;
const TOML_TABLE = /^[ \t]*\[\[?([^\]\n]+)\]\]?[ \t]*(?:#[^\n]*)?$/;
const ASSIGNMENT = /^[ \t]*(?:(?:export|local|readonly|declare|typeset|override|ENV|ARG|set)[ \t]+)?([A-Za-z_][A-Za-z0-9_]*)[ \t]*(?:[:+?]?=)/;
const SHELL_FUNCTION = /^[ \t]*(?:function[ \t]+([A-Za-z_][A-Za-z0-9_:\-]*)|([A-Za-z_][A-Za-z0-9_:\-]*)[ \t]*\(\))/;
const SHELL_NAMES = [
  /(?:^|[;&|({])[ \t]*(?:local|readonly|declare|typeset|export|unset)(?:[ \t]+-[A-Za-z]+)*[ \t]+([A-Za-z_][A-Za-z0-9_]*)/g,
  /(?<![A-Za-z0-9_])for[ \t]+([A-Za-z_][A-Za-z0-9_]*)[ \t]+in(?![A-Za-z0-9_])/g,
];
const SHELL_READ = /(?<![A-Za-z0-9_\-])read(?:[ \t]+-[A-Za-z]+(?:[ \t]+(?:"[^"\n]*"|'[^'\n]*'))?)*((?:[ \t]+[A-Za-z_][A-Za-z0-9_]*)+)/g;
const MAKE_TARGET = /^([^ \t#=:][^#=:\n]*):(?![=:])([^#\n]*)/;
const DOCKER_FROM = /^[ \t]*FROM[ \t]/;
const DOCKER_STAGE = /(?<![ \t])[ \t]+[Aa][Ss][ \t]+([A-Za-z0-9_.\-]+)/;
const DOCKER_VARIABLE = /^[ \t]*(?:ENV|ARG)[ \t]+([A-Za-z_][A-Za-z0-9_]*)/;
const POWERSHELL_ASSIGNMENT = /^[ \t]*\$([A-Za-z_][A-Za-z0-9_]*)[ \t]*=/;

// --- documents -------------------------------------------------------------

const FENCE = /^[ \t\r\f\v]{0,3}(`{3,}|~{3,})[ \t\r\f\v]*([^ \t\r\f\v]*)/;
const HEADING = /^[ ]{0,3}(#{1,6})[ \t\r\f\v]+/;
const CONTROL = /[\x00-\x1f\x7f]/g;

/** The gate cannot run: bad option, bad file or no repository. */
export class Problem extends Error {}

const folded = new Map(); // words repeat all over a repository

function fold(word) {
  let plain = folded.get(word);
  if (plain === undefined) folded.set(word, plain = word.normalize('NFD').replace(MARKS, '').toLowerCase());
  return plain;
}

const hasTilde = text => ANY_MARKED.test(text) && MARKED_IN_WORD.test(text);

export function splitWords(text) {
  const words = [];
  for (const run of text.match(RUN) || []) for (const part of run.match(PART) || []) words.push(fold(part));
  return words;
}

/** First group of every match of a global pattern. matchAll starts at lastIndex, so it is reset. */
const captured = (pattern, text) => {
  pattern.lastIndex = 0;
  return [...text.matchAll(pattern)].map(match => match[1]);
};

const dropHashes = text => text.replace(HEX, run => (/^.[xX]/.test(run) || (run.match(ALTERNATION) || []).length >= 3
  ? ' ' : run));

function looksRandom(blob) {
  const count = pattern => (blob.match(pattern) || []).length;
  return count(/[0-9]/g) >= 3 && count(/[a-z]/g) >= 3 && count(/[A-Z]/g) >= 3;
}

/** Turns string escapes into the text they stand for, keeping line breaks. */
export function unescapeString(body) {
  return body.replace(ESCAPE, (_, code) => {
    if (code.length > 1) {
      const number = parseInt(code.slice(1), 16);
      return number >= 0xd800 && number <= 0xdfff ? ' ' : String.fromCharCode(number);
    }
    if (code === '\n') return '\n';
    return ESCAPED_LETTER.test(code) ? ' ' : code;
  });
}

const escapeRegex = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** `**\/` any folders, `**` anything, `*` and `?` inside one path segment. */
function globRegex(pattern) {
  let out = '';
  for (let index = 0; index < pattern.length;) {
    if (pattern.startsWith('**/', index)) { out += '(?:[^/]*/)*'; index += 3; }
    else if (pattern.startsWith('**', index)) { out += '[^\n]*'; index += 2; }
    else if (pattern[index] === '*') { out += '[^/]*'; index += 1; }
    else if (pattern[index] === '?') { out += '[^/]'; index += 1; }
    else { out += escapeRegex(pattern[index]); index += 1; }
  }
  return new RegExp(`^${out}$`);
}

class Globs {
  constructor(patterns) { this.patterns = patterns.map(globRegex); }
  match(path) { return this.patterns.some(pattern => pattern.test(path)); }
}

/** Shared word data joined with one repository's configuration. */
export class Rules {
  constructor(data, config = {}) {
    const unknown = Object.keys(config).filter(key => !key.startsWith('_') && !CONFIG_KEYS.includes(key));
    if (unknown.length) throw new Problem(`unknown configuration keys: ${unknown.join(', ')}`);
    const defaults = data.defaults;
    this.strong = new Set(data.strong);
    this.namesOnly = new Set(data.names_only);
    this.weak = new Set(data.weak);
    // Endings that English hardly uses, so an unlisted word is still caught.
    this.endings = data.suffixes.endings;
    this.endingMinimum = data.suffixes.minimum_length;
    this.endingExceptions = new Set([...data.suffixes.exceptions, ...data.names_only, ...data.weak]);
    // A word glued to an acronym without a hump: ID or API, then lower case.
    this.afterAcronym = new RegExp(`(?<![A-Z])(?:${data.acronyms.join('|')})([a-z]{4,})`, 'g');
    this.connectors = new Map(Object.entries(data.connectors));
    this.terms = [...data.allowed_terms, ...(config.allowed_terms || [])];
    this.allowedNames = new Set([...(data.allowed_names || []), ...(config.allowed_names || [])]);
    this.allowedStrings = new Set(config.allowed_strings || []);
    this.allowedLines = (config.allowed_lines || []).map(entry => [new Globs([entry.files]), new RegExp(entry.pattern)]);
    this.vendored = new Globs(config.vendored || []);
    this.vendoredExcept = new Globs(config.vendored_except || []);
    this.exempt = new Globs(config.exempt || []);
    this.legacyFiles = new Globs(config.legacy_files || []);
    this.translated = new Globs(defaults.translated);
    this.defaultContentExempt = new Globs(defaults.content_exempt);
    this.contentChecked = new Globs(defaults.content_checked);
    this.contentExempt = new Globs(config.content_exempt || []);
    this.parityExempt = new Globs([...defaults.parity_exempt, ...(config.parity_exempt || [])]);
    this.obsoleteEnglish = new Globs(defaults.obsolete_english);
    this.wrongSuffix = new Globs(defaults.wrong_suffix);
    this.layout = [...(config.layout || []), { source: '**', translation: '{dir}{name}.{lang}{ext}' }];
    this.layoutGlobs = this.layout.map(rule => new Globs([rule.source]));
    this.legacyExact = new Set();
    this.legacyWildcards = [];
    for (const name of config.legacy_names || []) this.addLegacyName(name);
    this.nameCache = new Map();
    this.textCache = new Map();
  }

  addLegacyName(name) {
    if (name.includes('*')) this.legacyWildcards.push(new RegExp(`^${name.split('*').map(escapeRegex).join('[^\n]*')}$`));
    else this.legacyExact.add(name);
  }

  isLegacyName(span) {
    if (this.legacyExact.has(span) || this.legacyExact.has(span.replace(/^\/+/, ''))) return true;
    return this.legacyWildcards.some(pattern => pattern.test(span));
  }

  /** Named, but the content is not judged: catalogs, licences, lock files. */
  notRead(path) {
    if (this.contentExempt.match(path)) return true;
    return this.defaultContentExempt.match(path) && !this.contentChecked.match(path);
  }

  /** Not read and not named: third party, legacy and vendored files. */
  skipped(path) {
    if (this.vendored.match(path) && !this.vendoredExcept.match(path)) return true;
    return this.exempt.match(path) || this.legacyFiles.match(path);
  }

  // -- verdicts

  dropTerms(text) {
    for (const term of this.terms) text = text.split(term).join(' ');
    return text;
  }

  clean(line) {
    for (const pattern of NOISE) line = line.replace(pattern, ' ');
    line = line.replace(BLOB, blob => (looksRandom(blob) ? ' ' : blob));
    return this.dropTerms(dropHashes(line));
  }

  isStrong(word) {
    if (this.strong.has(word)) return true;
    return word.length >= this.endingMinimum && this.endings.some(end => word.endsWith(end))
      && !this.endingExceptions.has(word);
  }

  /** mentioned: the name is only written about, in a comment or a text. */
  nameReason(name, flag = false, mentioned = false) {
    const key = `${flag ? 1 : 0}${mentioned ? 1 : 0}${name}`;
    if (!this.nameCache.has(key)) this.nameCache.set(key, this.judgeName(name, flag, mentioned));
    return this.nameCache.get(key);
  }

  judgeName(name, flag, mentioned) {
    if (this.allowedNames.has(name) || this.allowedStrings.has(name)) return null;
    const text = dropHashes(this.dropTerms(name));
    if (hasTilde(text)) return 'accented letter';
    // A mention needs a word that is Portuguese for sure: COR_GC_STAT and
    // Win32_System_Com are quoted in English text all the time.
    const found = new Set(splitWords(text).filter(word => this.isStrong(word) || (!mentioned && this.namesOnly.has(word))));
    for (const word of captured(this.afterAcronym, text)) if (this.strong.has(word)) found.add(word);
    if (found.size) return [...found].sort().join(' ');
    return mentioned && !flag ? null : this.connectorReason(text, flag);
  }

  connectorReason(name, flag) {
    for (const chunk of name.split('.')) {
      const words = splitWords(chunk);
      const count = words.length;
      if (count < 2 || (chunk.match(ALTERNATION) || []).length >= 3) continue;
      const shouting = chunk === chunk.toUpperCase();
      for (const [index, word] of words.entries()) {
        const rule = this.connectors.get(word);
        if (!rule) continue;
        const fits = rule.where === 'middle' ? index > 0 && index < count - 1
          : rule.where === 'not_last' ? index < count - 1 : index > 0;
        if (!fits && !(index === 0 && shouting && rule.leading_when_upper)) continue;
        const previous = index ? words[index - 1] : '';
        const following = index + 1 < count ? words[index + 1] : '';
        if (previous.length === 1 || following.length === 1) continue;
        if ((rule.skip_if_previous || []).includes(previous) || (rule.skip_if_next || []).includes(following)) continue;
        const leading = index === 0 || (rule.leading_after || []).includes(previous);
        // A command line flag is never a semaphore or a COM library.
        if (leading && !flag && (rule.skip_if_next_when_leading || []).includes(following)) continue;
        // "users do not" is English; "status_do_gateway" and "class_do_x" are not plurals.
        if (rule.skip_if_previous_is_plural && previous.endsWith('s') && !previous.endsWith('ss')
            && !(rule.singular || []).includes(previous)) continue;
        return `joined by ${word}`;
      }
    }
    return null;
  }

  textReason(line) {
    // Lines and quoted pieces repeat, and most cannot hold Portuguese: skip the cleaning for those.
    let reason = this.textCache.get(line);
    if (reason === undefined) {
      reason = this.mayHoldPortuguese(line) ? this.judgeText(line) : null;
      this.textCache.set(line, reason);
    }
    return reason;
  }

  judgeText(line) {
    const text = this.clean(line);
    if (hasTilde(text)) return 'accented letter';
    const words = splitWords(text);
    const strong = new Set(words.filter(word => this.isStrong(word)));
    if (!strong.size) return null;
    const listed = new Set([...strong, ...words.filter(word => this.namesOnly.has(word) || this.weak.has(word))]);
    if (listed.size >= 2) return [...listed].sort().join(' ');
    if (ACCENT.test(text)) return `${[...strong].sort().join(' ')} on an accented line`;
    // A lone word: the holes of a message, such as %s or {}, do not count as words.
    const bare = text.replace(PLACEHOLDER, ' ');
    const left = splitWords(bare);
    if (left.length && strong.has(left[0])
        && (left.length === 1 || (left.length === 2 && INFINITIVE.some(end => left[0].endsWith(end))))) {
      if (this.allowedStrings.has((bare.match(RUN) || []).join(' '))) return null;
      return `${left[0]} alone`;
    }
    return null;
  }

  /** Cheap test: without a sure word, a tilde or an acronym, no piece of a line can fail. */
  mayHoldPortuguese(line) {
    // An allowed term glued to a word changes how it splits, and noise removal (an e-mail address,
    // say) can eat into a term first, so look at the line both ways. search() ignores lastIndex;
    // test() on a global pattern would move it and hide later matches.
    const bare = this.dropTerms(line);
    const strong = text => splitWords(text).some(word => this.isStrong(word));
    return hasTilde(line) || bare.search(this.afterAcronym) >= 0 || strong(line) || (bare !== line && strong(bare));
  }

  /** The first piece of a line that is Portuguese by itself. */
  segmentReason(line, comments = htmlComments(line).parts) {
    const parts = SEGMENTS.flatMap(pattern => captured(pattern, line)).concat(comments);
    if (line.replace(/^[ \t]+/, '').startsWith('|')) parts.push(...line.split('|'));
    for (const part of parts) {
      const reason = this.textReason(part);
      if (reason) return reason;
    }
    return null;
  }

  identifierReason(value) {
    const flag = value.startsWith('-');
    const bare = flag ? value.replace(/^-+/, '') : value;
    if (value.length > 100 || !IDENTIFIER_LIKE.test(bare) || this.allowedStrings.has(value)) return null;
    if (ADDRESS.test(bare)) return null;
    return this.nameReason(bare.replace(/^[#.]+/, ''), flag);
  }

  /** A word of a comment or document written the way code is: [name, reason]. */
  codeReason(token) {
    token = token.replace(TRAILING, '').replace(/^[:!?$]+/, '');
    const flag = token.startsWith('--');
    const bare = flag ? token.replace(/^-+/, '') : token;
    if (!IDENTIFIER_LIKE.test(bare) || HEX_COLOR.test(bare) || this.allowedStrings.has(token)) return [token, null];
    if (flag || CODE_LIKE.test(bare) || bare.includes('-')) {
      return [token, this.nameReason(bare.replace(/^[#.]+/, ''), flag, true)];
    }
    return [token, null];
  }

  pathReason(token) {
    // An address is not part of the path: git@github.com:owner/repo.
    token = token.split('#')[0].replace(TRAILING, '').replace(EMAIL, '');
    token = token.replace(BLOB, blob => (looksRandom(blob) ? '' : blob));
    if (!token.includes('/') && !EXTENSION.test(token)) return null;
    for (const segment of token.split('/')) {
      const reason = this.nameReason(segment.replace(EXTENSION, ''));
      if (reason) return reason;
    }
    return null;
  }
}

// --- lexing ----------------------------------------------------------------
// A token is [kind, value, line, inner tokens of an interpolated string].

function matchAt(pattern, source, pos) {
  pattern.lastIndex = pos;
  return pattern.exec(source);
}

const kindOf = match => Object.keys(match.groups).find(key => match.groups[key] !== undefined);
const newlines = text => text.split('\n').length - 1;

function lexPython(source, pos, line, field) {
  const tokens = [];
  let depth = 0;
  while (pos < source.length) {
    const match = matchAt(PY_TOKEN, source, pos);
    const kind = kindOf(match);
    const value = match[0];
    const end = pos + value.length;
    if (kind === 'string') {
      let token;
      [token, pos, line] = pythonString(source, end, line, value);
      tokens.push(token);
      continue;
    }
    if (kind === 'punct') {
      if (value === '\n') { line += 1; pos += 1; continue; }
      if (field) {
        if (value === '(' || value === '[' || value === '{') depth += 1;
        else if (value === ')' || value === ']' || value === '}') {
          if (depth === 0) return [tokens, pos, line];
          depth -= 1;
        } else if (depth === 0 && (value === ':' || (value === '!' && source[pos + 1] !== '='))) {
          return [tokens, pos, line];
        }
      }
    }
    if (kind === 'comment' || kind === 'name' || kind === 'punct') tokens.push([kind, value, line, null]);
    pos = end;
  }
  return [tokens, pos, line];
}

function pythonField(source, pos, line) {
  let tokens;
  [tokens, pos, line] = lexPython(source, pos, line, true);
  if (source[pos] === '}') return [tokens, pos + 1, line];
  while (pos < source.length) { // conversion and format spec
    const char = source[pos];
    if (char === '{') {
      let found;
      [found, pos, line] = pythonField(source, pos + 1, line);
      tokens.push(...found);
      continue;
    }
    pos += 1;
    if (char === '}') break;
    if (char === '\n') line += 1;
  }
  return [tokens, pos, line];
}

function pythonString(source, pos, line, opener) {
  const quote = opener.replace(/^[rRbBuUfF]+/, '');
  const interpolated = opener.slice(0, opener.length - quote.length).toLowerCase().includes('f');
  const start = line, body = [], inner = [];
  while (pos < source.length) {
    const plain = matchAt(PY_PLAIN, source, pos);
    if (plain) { body.push(plain[0]); pos += plain[0].length; continue; }
    if (source.startsWith(quote, pos)) { pos += quote.length; break; }
    const char = source[pos];
    if (char === '\\') {
      const pair = source.slice(pos, pos + 2);
      body.push(pair);
      line += newlines(pair);
      pos += 2;
      continue;
    }
    if (char === '\n') {
      if (quote.length === 1) break;
      line += 1;
    } else if (interpolated && (char === '{' || char === '}') && source[pos + 1] === char) {
      body.push(char);
      pos += 2;
      continue;
    } else if (interpolated && char === '{') {
      let found, end;
      [found, pos, end] = pythonField(source, pos + 1, line);
      inner.push(...found);
      body.push('\x00' + '\n'.repeat(end - line));
      line = end;
      continue;
    }
    body.push(char);
    pos += 1;
  }
  return [['string', body.join(''), start, inner], pos, line];
}

function regexFollows(previous, before) {
  if (!previous) return true;
  if (previous[0] === 'name') return BEFORE_REGEX.has(previous[1]) && !(before && before[1] === '.');
  if (previous[0] === 'punct') return ![')', ']', '++', '--'].includes(previous[1]);
  return false;
}

function lexJavascript(source, pos, line, field) {
  const tokens = [];
  let depth = 0, previous = null, before = null;
  if (pos === 0 && source.startsWith('#!')) {
    const end = source.indexOf('\n');
    pos = end < 0 ? source.length : end;
    tokens.push(['comment', source.slice(0, pos), 1, null]);
  }
  while (pos < source.length) {
    const match = matchAt(JS_TOKEN, source, pos);
    const kind = kindOf(match);
    const value = match[0];
    const end = pos + value.length;
    let token;
    if (kind === 'punct' && value === '\n') { line += 1; pos = end; continue; }
    if (kind === 'space') { pos = end; continue; }
    if (kind === 'comment') {
      tokens.push(['comment', value, line, null]);
      line += newlines(value);
      pos = end;
      continue;
    }
    if (kind === 'punct' && value === '/' && regexFollows(previous, before)) {
      const regex = matchAt(JS_REGEX, source, pos);
      if (regex) {
        const found = regex[0];
        token = ['regex', found.slice(1, found.lastIndexOf('/')), line, null];
        tokens.push(token);
        [before, previous] = [previous, token];
        pos += found.length;
        continue;
      }
    }
    if (kind === 'template') {
      [token, pos, line] = javascriptTemplate(source, end, line);
      tokens.push(token);
      [before, previous] = [previous, token];
      continue;
    }
    if (kind === 'string') {
      const closed = value.length > 1 && value.endsWith(value[0]);
      token = ['string', closed ? value.slice(1, -1) : value.slice(1), line, []];
      line += newlines(value);
    } else {
      if (kind === 'punct' && field) {
        if (value === '(' || value === '[' || value === '{') depth += 1;
        else if (value === ')' || value === ']' || value === '}') {
          if (depth === 0) return [tokens, pos, line];
          depth -= 1;
        }
      }
      token = [kind, value, line, null];
    }
    if (kind !== 'number') tokens.push(token);
    [before, previous] = [previous, token];
    pos = end;
  }
  return [tokens, pos, line];
}

function javascriptTemplate(source, pos, line) {
  const start = line, body = [], inner = [];
  while (pos < source.length) {
    const plain = matchAt(JS_PLAIN, source, pos);
    if (plain) { body.push(plain[0]); pos += plain[0].length; continue; }
    const char = source[pos];
    if (char === '`') { pos += 1; break; }
    if (char === '\\') {
      const pair = source.slice(pos, pos + 2);
      body.push(pair);
      line += newlines(pair);
      pos += 2;
      continue;
    }
    if (source.startsWith('${', pos)) {
      let found, end;
      [found, pos, end] = lexJavascript(source, pos + 2, line, true);
      inner.push(...found);
      body.push('\x00' + '\n'.repeat(end - line));
      line = end;
      pos += 1;
      continue;
    }
    if (char === '\n') line += 1;
    body.push(char);
    pos += 1;
  }
  return [['string', body.join(''), start, inner], pos, line];
}

function lexJson(source) {
  const tokens = [];
  let pos = 0, line = 1;
  while (pos < source.length) {
    const match = matchAt(JSON_TOKEN, source, pos);
    const kind = kindOf(match);
    const value = match[0];
    pos += value.length;
    if (value === '\n') line += 1;
    else if (kind === 'string') {
      const closed = value.length > 1 && value.endsWith('"');
      tokens.push(['string', closed ? value.slice(1, -1) : value.slice(1), line, []]);
    } else if (kind === 'comment') {
      tokens.push(['comment', value, line, null]);
      line += newlines(value);
    } else if (kind === 'punct') {
      tokens.push(['punct', value, line, null]);
    }
  }
  return tokens;
}

// --- events ----------------------------------------------------------------
// An event is [kind, line, value]:
//   name     an identifier or key
//   prose    one line of a comment, string or document
//   literal  the whole value of a string, which may be an id or a path

const isPunct = (token, value) => token[0] === 'punct' && token[1] === value;

/** Indexes of the tokens under a `pt` or `es` key: translation tables. */
function translationValues(tokens, language) {
  const solid = [];
  tokens.forEach((token, index) => { if (token[0] !== 'comment') solid.push(index); });
  const skip = new Set();
  for (let k = 0; k < solid.length;) {
    const token = tokens[solid[k]];
    const mayBeKey = token[0] === 'string' || (language === 'javascript' && token[0] === 'name');
    if (mayBeKey && ['pt', 'es', 'pt-BR'].includes(token[1]) && k > 0 && k < solid.length - 1
        && (isPunct(tokens[solid[k - 1]], '{') || isPunct(tokens[solid[k - 1]], ','))
        && isPunct(tokens[solid[k + 1]], ':')) {
      let depth = 0, j = k + 2;
      for (; j < solid.length; j += 1) {
        const [kind, value] = tokens[solid[j]];
        if (kind === 'punct') {
          if (value === '(' || value === '[' || value === '{') depth += 1;
          else if (value === ')' || value === ']' || value === '}') {
            if (depth === 0) break;
            depth -= 1;
          } else if ((value === ',' || value === ';') && depth === 0) break;
        }
        skip.add(solid[j]);
      }
      k = j;
      continue;
    }
    k += 1;
  }
  return skip;
}

/** Code between the braces of a translated string is still code. */
function interpolationNames(tokens, events) {
  for (const [kind, value, line, inner] of tokens) {
    if (kind === 'name') events.push(['name', line, value]);
    else if (inner) interpolationNames(inner, events);
  }
}

function tokenEvents(tokens, language, events) {
  const skip = translationValues(tokens, language);
  tokens.forEach(([kind, value, line, inner], index) => {
    if (kind === 'comment') {
      value.split('\n').forEach((part, offset) => events.push(['prose', line + offset, part]));
    } else if (skip.has(index)) {
      interpolationNames(inner || [], events);
    } else if (kind === 'name') {
      events.push(['name', line, value]);
    } else if (kind === 'string' || kind === 'regex') {
      const body = unescapeString(value);
      body.split('\n').forEach((part, offset) => events.push(['prose', line + offset, part]));
      if (kind === 'regex') return;
      let following = index + 1;
      while (following < tokens.length && tokens[following][0] === 'comment') following += 1;
      if (language === 'json' && following < tokens.length && isPunct(tokens[following], ':')) events.push(['name', line, body]);
      else events.push(['literal', line, body]);
      tokenEvents(inner, language, events);
    }
  });
}

function unquote(text) {
  return text.length > 1 && (text[0] === '"' || text[0] === "'") && text.endsWith(text[0]) ? text.slice(1, -1) : text;
}

/** A scalar or a flat list after a key: each item may be an id or a path. */
function valueEvents(number, rest, events) {
  if (!SCALARS.test(rest)) return;
  for (const item of rest.split(' #')[0].match(ITEMS) || []) events.push(['literal', number, unquote(item)]);
}

function lineEvents(kind, number, line, events) {
  events.push(['prose', number, line]);
  if (kind === 'yaml') {
    const key = YAML_KEY.exec(line);
    if (key) {
      events.push(['name', number, unquote(key[1])]);
      valueEvents(number, line.slice(key[0].length), events);
    } else {
      const item = YAML_ITEM.exec(line);
      if (item) valueEvents(number, line.slice(item[0].length), events);
    }
  } else if (kind === 'toml') {
    const table = TOML_TABLE.exec(line);
    const key = TOML_KEY.exec(line);
    if (table) events.push(['name', number, trimBlanks(table[1])]);
    else if (key) {
      events.push(['name', number, unquote(key[1])]);
      valueEvents(number, line.slice(key[0].length), events);
    }
  } else if (kind === 'shell' || kind === 'env' || kind === 'make' || kind === 'docker') {
    const assignment = ASSIGNMENT.exec(line);
    if (assignment) {
      events.push(['name', number, assignment[1]]);
      valueEvents(number, line.slice(assignment[0].length), events);
    }
    for (const pattern of SHELL_NAMES) {
      for (const name of captured(pattern, line)) events.push(['name', number, name]);
    }
    for (const names of captured(SHELL_READ, line)) {
      for (const name of names.split(SPACES)) if (name) events.push(['name', number, name]);
    }
    if (kind === 'shell') {
      const found = SHELL_FUNCTION.exec(line);
      if (found) events.push(['name', number, found[1] || found[2]]);
    } else if (kind === 'make' && !assignment) {
      const target = MAKE_TARGET.exec(line);
      if (target) {
        const names = target[1].split(SPACES);
        if (names[0] === '.PHONY') names.push(...target[2].split(SPACES));
        for (const name of names) if (name) events.push(['name', number, name]);
      }
    } else if (kind === 'docker') {
      const stage = DOCKER_FROM.test(line) && DOCKER_STAGE.exec(line);
      for (const found of [stage, DOCKER_VARIABLE.exec(line)]) {
        if (found) events.push(['name', number, found[1]]);
      }
    }
  } else if (kind === 'powershell') {
    const assignment = POWERSHELL_ASSIGNMENT.exec(line);
    if (assignment) events.push(['name', number, assignment[1]]);
  }
}

export function fileKind(path, text) {
  let name = path.slice(path.lastIndexOf('/') + 1).toLowerCase();
  if (name.endsWith('.template')) name = name.slice(0, -'.template'.length);
  const ends = (...suffixes) => suffixes.some(suffix => name.endsWith(suffix));
  if (ends('.md', '.mdc', '.markdown')) return 'markdown';
  if (ends('.py', '.pyi')) return 'python';
  if (ends('.js', '.mjs', '.cjs', '.ts', '.mts', '.cts', '.jsx', '.tsx')) return 'javascript';
  if (ends('.json', '.jsonc', '.json5')) return 'json';
  if (ends('.yml', '.yaml')) return 'yaml';
  if (ends('.toml')) return 'toml';
  if (name === 'makefile' || name === 'gnumakefile' || ends('.mk')) return 'make';
  if (name === 'dockerfile' || name.startsWith('dockerfile.')) return 'docker';
  if (ends('.sh', '.bash', '.zsh')) return 'shell';
  if (ends('.ps1')) return 'powershell';
  if (name.startsWith('.env') || name.includes('.env.') || ends('.env', '.conf', '.ini', '.cfg')
      || ['.npmrc', '.editorconfig', 'env.example'].includes(name)) return 'env';
  if (text.startsWith('#!')) {
    const first = text.split('\n')[0];
    if (first.includes('python')) return 'python';
    if (first.includes('node')) return 'javascript';
    if (first.includes('sh')) return 'shell';
  }
  return 'text';
}

export function fileEvents(kind, text) {
  const events = [];
  if (kind === 'python') tokenEvents(lexPython(text, 0, 1, false)[0], kind, events);
  else if (kind === 'javascript') tokenEvents(lexJavascript(text, 0, 1, false)[0], kind, events);
  else if (kind === 'json') tokenEvents(lexJson(text), kind, events);
  else {
    const lines = text.split('\n');
    if (kind === 'markdown') {
      let first = 0;
      const closing = lines.indexOf('---', 1);
      if (lines[0] === '---' && closing > 0) {
        first = closing + 1;
        for (let number = 1; number < closing; number += 1) lineEvents('yaml', number + 1, lines[number], events);
      }
      for (let index = first; index < lines.length; index += 1) {
        const line = lines[index];
        if (line.includes('English') && line.includes('Espa\u00f1ol') && line.includes('](')) continue; // the language switcher
        events.push(['prose', index + 1, line]);
      }
    } else {
      lines.forEach((line, index) => lineEvents(kind, index + 1, line, events));
    }
  }
  return events;
}

// --- checks ----------------------------------------------------------------

const trimBlanks = text => text.replace(/^[ \t]+|(?<![ \t])[ \t]+$/g, '');

/** Findings of one file as [line, rule, reason, snippet]. */
export function checkContent(rules, path, kind, text) {
  const exempt = new Set();
  const allowed = rules.allowedLines.filter(([files]) => files.match(path)).map(([, pattern]) => pattern);
  const lines = text.split('\n');
  lines.forEach((line, index) => {
    const mark = COMMENT_MARK.exec(line);
    if (mark) {
      PRAGMA.lastIndex = mark.index + mark[0].length;
      if (PRAGMA.test(line)) { exempt.add(index + 1); exempt.add(index + 2); }
    }
    if (allowed.some(pattern => pattern.test(line))) exempt.add(index + 1);
  });
  const prose = new Map(), hard = new Map(), soft = new Map(), pieces = new Map();
  const note = (table, number, value, reason) => {
    const key = JSON.stringify([number, value]);
    if (reason && !table.has(key)) table.set(key, [number, value, reason]);
  };

  let commentLine = 0;
  for (const [event, number, value] of fileEvents(kind, text)) {
    if (event !== 'prose') {
      commentLine = 0; // A separate literal cannot continue a comment.
      if (exempt.has(number)) continue;
    }
    if (event === 'name') {
      note(hard, number, value, rules.nameReason(value));
    } else if (event === 'literal') {
      if (SPACES.test(value)) continue;
      note(soft, number, value, rules.identifierReason(value) || rules.pathReason(value));
    } else {
      const spans = [];
      const line = value.replace(CODE_SPAN, (whole, _, inside) => {
        const content = trimBlanks(inside);
        if (rules.isLegacyName(content)) return ' ';
        spans.push(content);
        return whole;
      });
      let comments = [];
      if (commentLine === number || line.includes('<!--')) {
        const { parts, open } = htmlComments(line, commentLine === number);
        comments = parts;
        commentLine = open ? number + 1 : 0;
      }
      if (exempt.has(number)) continue;
      let reason = rules.textReason(line);
      if (reason) {
        if (!prose.has(number)) prose.set(number, reason);
      } else {
        const suspect = rules.mayHoldPortuguese(line);
        reason = suspect ? rules.segmentReason(line, comments) : null;
        if (reason && !pieces.has(number)) pieces.set(number, reason);
        for (const span of spans) note(soft, number, span, rules.identifierReason(span));
        const cleaned = rules.clean(line);
        for (const token of cleaned.match(TOKEN) || []) {
          note(soft, number, token, rules.pathReason(token));
          // A command line flag can fail by a connector alone.
          if (!suspect && !token.includes('--')) continue;
          const [name, foundInName] = rules.codeReason(token);
          note(soft, number, name, foundInName);
        }
        for (const pattern of (suspect ? REFERENCES : [])) {
          for (const name of captured(pattern, cleaned)) note(soft, number, name, rules.nameReason(name, false, true));
        }
      }
      for (const match of line.matchAll(ATTRIBUTE)) {
        for (const item of (match[1] || match[2] || '').split(SPACES)) {
          if (item) note(soft, number, item, rules.nameReason(item));
        }
      }
    }
  }

  // A piece of a line matters only when nothing else reported the line.
  const reported = new Set([...hard.values(), ...soft.values()].map(([number]) => number));
  for (const [number, reason] of pieces) if (!reported.has(number) && !prose.has(number)) prose.set(number, reason);

  const found = [...prose].map(([number, reason]) => [number, 'text', reason, lines[number - 1]]);
  for (const [number, value, reason] of hard.values()) found.push([number, 'name', reason, value]);
  for (const [key, [number, value, reason]] of soft) {
    if (!prose.has(number) && !hard.has(key)) found.push([number, 'name', reason, value]);
  }
  return found;
}

function checkPaths(rules, files) {
  const found = [], seen = new Set();
  for (const path of files) {
    if (rules.skipped(path) || rules.translated.match(path)) continue;
    const segments = path.split('/');
    segments.forEach((segment, index) => {
      const last = index === segments.length - 1;
      const prefix = segments.slice(0, index + 1).join('/') + (last ? '' : '/');
      if (seen.has(prefix)) return;
      seen.add(prefix);
      const reason = rules.nameReason(last ? segment.replace(LAST_SUFFIX, '') : segment);
      if (reason) found.push([prefix, 1, 'path', reason, segment]);
    });
  }
  return found;
}

export function translationPath(rules, path, language) {
  for (const [index, rule] of rules.layout.entries()) {
    if (!rules.layoutGlobs[index].match(path)) continue;
    const star = rule.source.indexOf('*');
    let prefix = rule.source.slice(0, star >= 0 ? star : 0);
    prefix = prefix.slice(0, prefix.lastIndexOf('/') + 1);
    const folder = path.slice(0, path.lastIndexOf('/') + 1);
    const base = path.slice(folder.length);
    const dot = base.lastIndexOf('.');
    let target = rule.translation;
    for (const [key, value] of [['{lang}', language], ['{dir}', folder], ['{name}', base.slice(0, dot)],
      ['{ext}', base.slice(dot)], ['{rest}', path.slice(prefix.length)]]) {
      target = target.split(key).join(value);
    }
    return target;
  }
  throw new Problem(`no translation layout for ${path}`);
}

/** Heading levels and code fence languages in document order, with lines. */
export function outline(text) {
  const items = [];
  let fence = null;
  text.split('\n').forEach((line, index) => {
    const marker = FENCE.exec(line);
    if (marker) {
      if (fence === null) { fence = marker[1]; items.push([`code:${marker[2]}`, index + 1]); }
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length) fence = null;
      return;
    }
    if (fence === null) {
      const heading = HEADING.exec(line);
      if (heading) items.push([`h${heading[1].length}`, index + 1]);
    }
  });
  return items;
}

function structureDifference(source, translation) {
  const expected = outline(source), actual = outline(translation);
  for (let index = 0; index < Math.max(expected.length, actual.length); index += 1) {
    const want = index < expected.length ? expected[index][0] : 'end';
    const have = index < actual.length ? actual[index][0] : 'end';
    if (want !== have) {
      const line = index < actual.length ? actual[index][1] : translation.replace(/(?<!\n)\n+$/, '').split('\n').length;
      return [line, `item ${index + 1} is ${have}, the source has ${want}`];
    }
  }
  return null;
}

const isBlank = text => !(text || '').replace(/[ \t\n]+/g, '');

function checkParity(rules, repository, files, selected) {
  const documents = files.filter(path => (path.toLowerCase().endsWith('.md') || path.toLowerCase().endsWith('.mdc'))
    && !rules.skipped(path) && !repository.isLink(path));
  const listed = new Set(files);
  const translated = new Set(documents.filter(path => rules.translated.match(path)));
  const expected = new Set(), found = [];
  for (const path of documents) {
    if (translated.has(path) || rules.obsoleteEnglish.match(path) || rules.wrongSuffix.match(path)) continue;
    for (const language of LANGUAGES) {
      const target = translationPath(rules, path, language);
      expected.add(target);
      if (rules.parityExempt.match(path) || !selected(path)) continue;
      if (!listed.has(target)) {
        found.push([path, 1, 'parity', `no ${language} translation, expected ${target}`, '']);
      } else if (isBlank(repository.text(target)) && !isBlank(repository.text(path))) {
        found.push([target, 1, 'parity', `empty translation of ${path}`, '']);
      } else if (repository.data(path).equals(repository.data(target))) {
        found.push([target, 1, 'parity', `identical to ${path}, so not translated`, '']);
      } else {
        const difference = structureDifference(repository.text(path) || '', repository.text(target) || '');
        if (difference) found.push([target, difference[0], 'parity', `structure differs from ${path}: ${difference[1]}`, '']);
      }
    }
  }
  for (const path of documents) {
    if (rules.parityExempt.match(path) || !selected(path)) continue;
    if (rules.obsoleteEnglish.match(path)) {
      found.push([path, 1, 'parity', 'obsolete English copy, English belongs in the unsuffixed file', '']);
    } else if (rules.wrongSuffix.match(path)) {
      found.push([path, 1, 'parity', 'wrong language suffix, use pt-BR or es', '']);
    } else if (translated.has(path) && !expected.has(path)) {
      found.push([path, 1, 'parity', 'translation without a source', '']);
    }
  }
  return found;
}

// --- repository ------------------------------------------------------------

function git(root, ...args) {
  try {
    return execFileSync('git', ['-C', root, ...args], {
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' }, maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
    }).toString('utf8');
  } catch (error) {
    if (error.stderr === undefined) throw new Problem(`cannot run git: ${error.message}`);
    throw new Problem(`git ${args[0]} failed: ${error.stderr.toString('utf8').trim()}`);
  }
}

/** Code point order, the same as Python's string order. */
export function compareText(a, b) {
  for (let i = 0, j = 0; ;) {
    if (i >= a.length || j >= b.length) return (i < a.length) - (j < b.length);
    const x = a.codePointAt(i), y = b.codePointAt(j);
    if (x !== y) return x - y;
    i += x > 0xffff ? 2 : 1;
    j += y > 0xffff ? 2 : 1;
  }
}

/** Tracked files plus untracked files that are not ignored. */
export class Repository {
  constructor(start) {
    if (!existsSync(start) || !statSync(start).isDirectory()) throw new Problem(`not a folder: ${start}`);
    this.root = git(start, 'rev-parse', '--show-toplevel').replace(/[\r\n]+$/, '');
    this.real = new Map();
    for (const name of git(this.root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0')) {
      if (!name) continue;
      const full = join(this.root, name);
      let entry;
      try { entry = lstatSync(full); } catch { continue; }
      if (entry.isSymbolicLink() || entry.isFile()) this.real.set(name.normalize('NFC'), full);
    }
    this.files = [...this.real.keys()].sort(compareText);
  }

  isLink(path) { return lstatSync(this.real.get(path)).isSymbolicLink(); }

  data(path) {
    try { return readFileSync(this.real.get(path)); }
    catch (error) { throw new Problem(`cannot read ${path}: ${error.code}`); }
  }

  /** Decoded content, or null for a binary file. */
  text(path) {
    const data = this.data(path);
    let text;
    if (data.length >= 2 && ((data[0] === 0xff && data[1] === 0xfe) || (data[0] === 0xfe && data[1] === 0xff))) {
      const body = Buffer.from(data.subarray(2));
      if (data[0] === 0xfe) body.subarray(0, body.length - (body.length % 2)).swap16();
      text = new TextDecoder('utf-16le', { ignoreBOM: true }).decode(body);
    } else if (data.subarray(0, 8000).includes(0)) {
      return null;
    } else {
      text = data.toString('utf8');
      if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    }
    return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').normalize('NFC');
  }
}

/** Strings written in legacy modules may be quoted in code spans. */
function loadLegacyNames(rules, repository) {
  for (const path of repository.files) {
    if (!rules.legacyFiles.match(path) || repository.isLink(path)) continue;
    const text = repository.text(path);
    if (text === null) continue;
    const kind = fileKind(path, text);
    if (!['python', 'javascript', 'json'].includes(kind)) continue;
    for (const [event, , value] of fileEvents(kind, text)) {
      if ((event === 'literal' || event === 'name') && value && !SPACES.test(value) && rules.nameReason(value)) {
        rules.addLegacyName(value);
        for (const segment of value.split('/')) if (segment && rules.nameReason(segment)) rules.addLegacyName(segment);
      }
    }
  }
}

/** All findings as [path, line, rule, reason, snippet], sorted. */
export function check(repository, rules, groups = GROUPS, selected = () => true) {
  loadLegacyNames(rules, repository);
  const found = [];
  if (groups.includes('paths')) {
    for (const finding of checkPaths(rules, repository.files)) if (selected(finding[0])) found.push(finding);
  }
  if (groups.includes('code') || groups.includes('docs')) {
    for (const path of repository.files) {
      if (!selected(path) || rules.skipped(path) || rules.translated.match(path)
          || rules.notRead(path) || repository.isLink(path)) continue;
      const text = repository.text(path);
      if (text === null) continue;
      const kind = fileKind(path, text);
      if (!groups.includes(kind === 'markdown' ? 'docs' : 'code')) continue;
      for (const [number, rule, reason, value] of checkContent(rules, path, kind, text)) {
        found.push([path, number, rule, reason, value]);
      }
    }
  }
  if (groups.includes('parity')) {
    for (const finding of checkParity(rules, repository, repository.files, selected)) found.push(finding);
  }
  return found.map(([path, number, rule, reason, value]) => {
    const flat = value.split('\x00').join('{}').replace(CONTROL, ' ').replace(/^ +|(?<! ) +$/g, '');
    return [path, number, rule, reason, Array.from(flat).slice(0, 120).join('')];
  }).sort((a, b) => compareText(a[0], b[0]) || a[1] - b[1] || RULES.indexOf(a[2]) - RULES.indexOf(b[2])
    || compareText(a[3], b[3]) || compareText(a[4], b[4]));
}

// --- command line ----------------------------------------------------------

export function loadJson(path, what) {
  let content;
  try { content = readFileSync(path, 'utf8'); }
  catch (error) { throw new Problem(`cannot read the ${what} ${path}: ${error.code}`); }
  try { return JSON.parse(content); }
  catch { throw new Problem(`the ${what} ${path} is not valid JSON`); }
}

const USAGE = `usage: check-language [ROOT] [--config FILE] [--words FILE] [--rules paths,code,docs,parity]
                      [--only GLOB] [--exclude GLOB] [--summary] [--max N]
`;

function parse(args) {
  const options = { root: null, config: null, words: null, rules: GROUPS.join(','), only: [], exclude: [], summary: false, max: 0, help: false };
  const valued = ['--config', '--words', '--rules', '--only', '--exclude', '--max'];
  for (let index = 0; index < args.length; index += 1) {
    let argument = args[index], value;
    if (argument === '-h' || argument === '--help') { options.help = true; continue; }
    if (argument === '--summary') { options.summary = true; continue; }
    const equals = argument.indexOf('=');
    if (argument.startsWith('--') && equals > 0) { value = argument.slice(equals + 1); argument = argument.slice(0, equals); }
    if (valued.includes(argument)) {
      if (value === undefined) value = args[++index];
      if (value === undefined) throw new Problem(`${argument} needs a value`);
      const key = argument.slice(2);
      if (key === 'only' || key === 'exclude') options[key].push(value);
      else if (key === 'max') {
        if (!/^-?[0-9]+$/.test(value)) throw new Problem('--max needs a number');
        options.max = Number(value);
      } else options[key] = value;
    } else if (argument.startsWith('-') || options.root !== null || value !== undefined) {
      throw new Problem(`unknown argument: ${args[index]}`);
    } else {
      options.root = argument;
    }
  }
  return options;
}

export function run(args) {
  const options = parse(args);
  if (options.help) { process.stdout.write(USAGE); return 0; }
  const here = dirname(fileURLToPath(import.meta.url));
  const groups = options.rules.split(',').filter(Boolean);
  if (!groups.length || groups.some(group => !GROUPS.includes(group))) throw new Problem(`--rules takes any of ${GROUPS.join(',')}`);
  const data = loadJson(options.words || join(here, 'language-words.json'), 'word list');
  const configPath = options.config || join(here, 'language-config.json');
  const config = options.config || existsSync(configPath) ? loadJson(configPath, 'configuration') : {};
  const rules = new Rules(data, config);
  const repository = new Repository(options.root ?? '.');
  const only = new Globs(options.only), exclude = new Globs(options.exclude);
  const selected = path => (!options.only.length || only.match(path)) && !exclude.match(path);

  const found = check(repository, rules, groups, selected);
  const counts = RULES.map(rule => [rule, found.filter(finding => finding[2] === rule).length]);
  const files = new Set(found.map(finding => finding[0])).size;
  let out = [];
  if (options.summary) {
    out = counts.map(([rule, count]) => `${rule} ${count}`);
    out.push(`total ${found.length} in ${files} files`);
  } else {
    const shown = options.max > 0 ? found.slice(0, options.max) : found;
    out = shown.map(([path, number, rule, reason, value]) => `${path}:${number}: [${rule}] ${reason}${value ? `: ${value}` : ''}`);
  }
  if (out.length) process.stdout.write(`${out.join('\n')}\n`);
  if (!options.summary) {
    if (found.length) {
      const detail = counts.map(([rule, count]) => `${rule} ${count}`).join(', ');
      process.stderr.write(`check-language: ${found.length} findings in ${files} files (${detail})\n`);
    } else {
      process.stderr.write('check-language: clean\n');
    }
  }
  return found.length ? 1 : 0;
}

// A wrong "no" here would exit 0 without checking anything, so drive letter
// case must not matter on Windows.
function isEntryPoint() {
  const fold = path => (process.platform === 'win32' ? path.toLowerCase() : path);
  try { return fold(realpathSync(process.argv[1] || '')) === fold(fileURLToPath(import.meta.url)); }
  catch { return false; }
}

if (isEntryPoint()) {
  process.stdout.on('error', error => { if (error.code !== 'EPIPE') throw error; });
  try {
    process.exitCode = run(process.argv.slice(2));
  } catch (error) {
    if (!(error instanceof Problem)) throw error;
    process.stderr.write(`check-language: ${error.message}\n`);
    process.exitCode = 2;
  }
}
