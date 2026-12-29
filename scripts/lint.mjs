import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const files = [
  'extension/background.js', 'extension/contentScript.js', 'extension/popup.js',
  'tests/content-script.test.mjs', 'scripts/lint.mjs', 'scripts/package.mjs',
];
let failed = false;
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', resolve(root, file)], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write(`${file}: ${result.stderr || result.stdout}`);
  }
}
try {
  const manifest = JSON.parse(readFileSync(resolve(root, 'extension/manifest.json'), 'utf8'));
  for (const path of [manifest.background.service_worker, ...manifest.content_scripts.flatMap(s => s.js), manifest.action.default_popup]) {
    readFileSync(resolve(root, 'extension', path));
  }
  for (const path of Object.values(manifest.icons)) readFileSync(resolve(root, 'extension', path));
} catch (error) {
  failed = true;
  process.stderr.write(`Manifest/assets: ${error.message}\n`);
}
if (failed) process.exit(1);
console.log(`Lint passed: ${files.length} JavaScript files parse; manifest JSON and referenced assets are valid.`);
