import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'dist/youtube-watch-later-cleaner.zip');
const temp = resolve(root, 'dist/.verify');
mkdirSync(resolve(root, 'dist'), { recursive: true });
try {
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    `Compress-Archive -Path '${resolve(root, 'extension/*').replaceAll("'", "''")}' -DestinationPath '${output.replaceAll("'", "''")}' -Force`], { stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`Compress-Archive exited ${result.status}`);
  const check = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    `Expand-Archive -Path '${output.replaceAll("'", "''")}' -DestinationPath '${temp.replaceAll("'", "''")}' -Force; if (-not (Test-Path '${resolve(temp, 'manifest.json').replaceAll("'", "''")}')) { exit 1 }`], { stdio: 'inherit' });
  if (check.status !== 0) throw new Error('ZIP verification failed');
  console.log(`Packaged and verified ${output}`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
