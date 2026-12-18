import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeText, editDist, fuzzyScore } from '../../js/search.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

test('search.js: normalizeText normalizes Arabic/Persian letters and half-spaces', () => {
  assert.equal(normalizeText('برنامه‌نویسی ي ك'), 'برنامه نویسی ی ک');
  assert.equal(normalizeText('  BBC   Persian  '), 'bbc persian');
});

test('search.js: editDist and fuzzyScore handle bounded typos', () => {
  assert.equal(editDist('github', 'githb'), 1);
  assert.ok(fuzzyScore('githb', 'github') >= 70);
  assert.equal(fuzzyScore('xx', 'github'), 0);
});

test('crawl_posts.js: esc() decodes &rlm;, &lrm;, &zwnj;, &ndash;, and hex entities', () => {
  const src = fs.readFileSync(path.join(rootDir, 'crawl_posts.js'), 'utf8');
  const m = src.match(/function esc\(s\)\{[\s\S]*?\n\}/);
  assert.ok(m, 'esc() function should exist in crawl_posts.js');
  const esc = new Function('return ' + m[0])();
  assert.equal(esc('سلام&rlm; دنیا&lrm;!'), 'سلام دنیا!');
  assert.equal(esc('می&zwnj;شود &ndash; تست &#x27;ok&#x27;'), 'می\u200cشود – تست \'ok\'');
});
