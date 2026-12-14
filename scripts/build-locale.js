#!/usr/bin/env node
import { join } from 'node:path';
import { getHeapStatistics } from 'node:v8';
import { build, serve } from 'vitepress';
import { buildLocales, localeBuild } from './lib/locale-build.mjs';
import { outputMiB, report } from './lib/build-metrics.mjs';

const args = process.argv.slice(2);
const preview = args[0] === '--preview';
const [locale, option, ...extra] = preview ? args.slice(1) : args;
if (!buildLocales.includes(locale) || extra.length || (option && (preview || option !== '--site'))) {
  throw new Error(`Usage: node scripts/build-locale.js [--preview] <${buildLocales.join('|')}> [--site]`);
}
process.env.BUILD_LOCALE = locale;
if (preview) {
  await serve({ root: 'docs' });
} else {
  if (option === '--site') process.env.BUILD_SITE = '1';
  const start = performance.now();
  let peakHeap = 0;
  const sample = () => { peakHeap = Math.max(peakHeap, process.memoryUsage().heapUsed); };
  const timer = setInterval(sample, 100).unref();
  try {
    if (process.env.BLOG_META_PREPARED !== '1') await import('./precompute-meta.js');
    await build('docs');
  } finally {
    clearInterval(timer);
    sample();
    const seconds = (performance.now() - start) / 1000;
    const rss = process.resourceUsage().maxRSS / 1024;
    report(`${locale} · ${seconds.toFixed(1)} s · sampled heap ${Math.ceil(peakHeap / 2**20)} MiB · peak RSS ${Math.ceil(rss)} MiB`,
      seconds > 90 || peakHeap > getHeapStatistics().heap_size_limit * 0.8);
  }
  const size = outputMiB(join('docs', localeBuild(locale).outDir));
  report(`${locale} · output ${size.toFixed(2)} MiB`, size > 150);
}
