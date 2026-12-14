#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { outputMiB, report } from './lib/build-metrics.mjs';
import { LOCALES, SITE_URL } from './lib/publishing.mjs';

const root = 'docs/.vitepress/dist';
const read = file => readFileSync(join(root, file), 'utf8');
const sitemap = read('sitemap.xml');
const allUrls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
assert.equal(new Set(allUrls).size, allUrls.length, 'Sitemap contains duplicate URLs');
const files = new Set(readdirSync(root, { recursive: true }));
const hashes = JSON.parse(read('hashmap.json'));
const urls = new Set(allUrls);
assert.equal(Object.keys(hashes).length, urls.size, 'Page hash count differs from sitemap');
const links = new Map();
for (const url of urls) {
  assert.ok(url.startsWith(SITE_URL), `Unexpected sitemap URL: ${url}`);
  const path = decodeURIComponent(url.slice(SITE_URL.length));
  const file = !path || path.endsWith('/') ? path + 'index.html' : path;
  const key = file.replaceAll('/', '_').replace(/\.html$/, '.md');
  const chunk = `assets/${key}.${hashes[key.toLowerCase()]}`;
  assert.ok(files.has(chunk + '.js') && files.has(chunk + '.lean.js'), `Missing page module for ${file}`);
  const html = read(file);
  assert.ok(!html.includes('@localSearchIndex'), `Search index preloaded in ${file}`);
  for (const [, target] of html.matchAll(/(?:href|src)="\/blog\/([^"?#]*)/g)) {
    if (!links.has(target)) links.set(target, file);
  }
  if (/(?:^|\/)posts\/2026\/(?:0[1-5]\/)?index\.html$/.test(file)) {
    assert.ok(html.includes('class="post-item"'), `Empty archive: ${file}`);
    const section = path.slice(path.indexOf('posts/'));
    for (const { prefix } of LOCALES) {
      const other = (prefix ? prefix + '/' : '') + section;
      assert.ok(urls.has(SITE_URL + other), `Missing archive translation: ${other}`);
    }
  }
}
for (const [target, source] of links) {
  const path = decodeURIComponent(target);
  const file = !path || path.endsWith('/') ? path + 'index.html' : path;
  assert.ok(files.has(file), `Missing internal target ${file} in ${source}`);
}
for (const locale of LOCALES) {
  const prefix = locale.prefix ? locale.prefix + '/' : '';
  for (const path of ['index.html', 'posts/index.html', 'about.html', 'guides.html', 'posts/2026/09/mobile-accessibility-rn-flutter.html']) {
    const file = prefix + path;
    const html = read(file);
    const canonical = SITE_URL + file.replace(/index\.html$/, '');
    assert.ok(html.includes(`rel="canonical" href="${canonical}"`), `Wrong canonical: ${file}`);
    assert.ok(html.includes(`property="og:url" content="${canonical}"`), `Wrong share URL: ${file}`);
    assert.ok(!html.includes('<script>window.__VP_HASH_MAP__='), `Repeated inline metadata: ${file}`);
  }
  const home = read(prefix + 'index.html');
  assert.ok(home.includes('/blog/registerSW.js'), `Missing worker registration for ${locale.lang}`);
  const indexPrefix = 'assets/chunks/@localSearchIndex' + (locale.prefix || 'root') + '.';
  assert.ok([...files].some(file => file.startsWith(indexPrefix)), `Missing search index for ${locale.lang}`);
  assert.ok(home.includes(`href="/blog/${prefix}rss.xml"`), `Missing RSS navigation for ${locale.lang}`);
  const feed = read(prefix + 'rss.xml');
  assert.ok(feed.includes(`<link>${SITE_URL}${prefix}</link>`), `Wrong RSS channel: ${locale.lang}`);
  assert.ok(allUrls.includes(SITE_URL + prefix), `Missing locale in sitemap: ${locale.lang}`);
}
const worker = read('sw.js');
const shell = JSON.parse(worker.match(/^const SHELL = (.*);$/m)[1]);
assert.ok(!shell.some(url => url.includes('@localSearchIndex')), 'Search index must load on demand');
let precacheBytes = 0;
for (const url of shell) {
  let file = url.slice('/blog/'.length);
  if (!file || file.endsWith('/')) file += 'index.html';
  precacheBytes += statSync(join(root, file)).size;
}
assert.ok(precacheBytes < 12 * 1024 * 1024, 'Review offline entry budget: exceeds 12 MiB');
// VitePress emits its 404 shell without SSR body content; the localized layout
// slot is checked in the browser after the fallback route hydrates.
assert.ok(/<script type="module" src="\/blog\/assets\/app\./.test(read('404.html')), '404 shell has no app entry');
const size = outputMiB(root);
report(`Verified ${LOCALES.length} locales, ${urls.size} pages, ${links.size} internal targets, localized RSS, SEO, assets and 404.`);
report(`Offline entry: ${shell.length} URLs / ${(precacheBytes / 1024 / 1024).toFixed(2)} MiB. Total output: ${size.toFixed(2)} MiB.`, size > 750);
