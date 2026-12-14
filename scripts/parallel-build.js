#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { buildLocales } from './lib/locale-build.mjs';

// CI uses independent checkouts. Locally VitePress shares .vitepress/.temp,
// so each language must finish and release its heap before the next starts.
const start = performance.now();
for (const locale of buildLocales) {
  const result = spawnSync(process.execPath, [
    `--max-old-space-size=${process.env.MAX_OLD_SPACE_SIZE || 4096}`,
    'scripts/build-locale.js', locale, '--site',
  ], { stdio: 'inherit', env: { ...process.env, BLOG_META_PREPARED: '1' } });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${locale} build failed: ${result.signal || result.status}`);
}
console.log(`Built all locales in ${((performance.now() - start) / 1000).toFixed(1)} s`);
