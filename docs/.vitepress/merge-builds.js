#!/usr/bin/env node
// The full-page locale boundary is intentional: each build has its own app.
// Preserve all sets of assets while sharing the sitemap and page hash lookup.
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeBuilds } from '../../scripts/lib/publishing.mjs';

const directory = dirname(fileURLToPath(import.meta.url));
const result = mergeBuilds(directory);
console.log(`Merged five locale outputs: ${result.sitemapUrls} sitemap URLs, ${result.hashEntries} page hashes.`);
