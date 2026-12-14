import { LOCALES } from './publishing.mjs';

export const buildLocales = LOCALES.map(({ prefix }) => prefix || 'zh');

// No selection means the ordinary multilingual VitePress dev server.
export function localeBuild(locale) {
  if (locale !== undefined && !buildLocales.includes(locale)) {
    throw new Error(`Expected a locale: ${buildLocales.join(', ')}. Got ${locale}`);
  }
  const selected = LOCALES.filter(({ prefix }) => !locale || (prefix || 'zh') === locale);
  const excluded = LOCALES.filter(item => !selected.includes(item));
  return {
    outDir: locale ? `.vitepress/dist-${locale}` : '.vitepress/dist',
    srcExclude: excluded.flatMap(({ prefix }) => prefix
      ? [`${prefix}/**/*.md`]
      : ['*.md', 'posts/**/*.md', 'archive/**/*.md']),
    articleDirs: selected.flatMap(({ prefix }) => ['posts', 'archive'].map(dir =>
      prefix ? `${prefix}/${dir}` : dir)),
    // VitePress normalizes absolute links before testing them. The merged
    // output check also validates links produced by Vue, including the menu.
    ignoreDeadLinks: locale ? [(url) => {
      if (!url.startsWith('/')) return false;
      const segment = url.replace(/^\/(?:blog\/)?/, '').split('/')[0];
      const target = LOCALES.find(item => item.prefix === segment)?.prefix || 'zh';
      return target !== locale;
    }] : false,
  };
}
