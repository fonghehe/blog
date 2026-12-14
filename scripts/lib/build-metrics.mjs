import { appendFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export function outputMiB(root) {
  let bytes = 0;
  for (const file of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (file.isFile()) bytes += statSync(join(file.parentPath, file.name)).size;
  }
  return bytes / 1024 / 1024;
}

export function report(message, warning = false) {
  console.log((warning ? '::warning::' : '') + message);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- ${warning ? '⚠️ ' : ''}${message}\n`);
  }
}
