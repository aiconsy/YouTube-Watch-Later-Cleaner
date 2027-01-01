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

// Permissions that have been reviewed for this extension. Anything new has to
// be added here on purpose, because extra permissions mean extra review and a
// second permission warning for the user.
const REVIEWED_PERMISSIONS = new Set([
  'activeTab',
  'storage',
]);

// Content scripts that match every site would need a broader host permission
// and a Web Store justification; this extension only runs on YouTube playlists.
const FORBIDDEN_HOST_PERMISSIONS = new Set(['<all_urls>', '*://*/*', 'http://*/*', 'https://*/*']);

const errors = [];

function check(condition, message) {
  if (!condition) errors.push(message);
}

let manifest;
try {
  manifest = JSON.parse(readFileSync(resolve(root, 'extension/manifest.json'), 'utf8'));
  for (const path of [manifest.background.service_worker, ...manifest.content_scripts.flatMap(s => s.js), manifest.action.default_popup]) {
    readFileSync(resolve(root, 'extension', path));
  }
  for (const path of Object.values(manifest.icons)) readFileSync(resolve(root, 'extension', path));
} catch (error) {
  failed = true;
  process.stderr.write(`Manifest/assets: ${error.message}\n`);
}

if (manifest) {
  // Chrome Web Store limits for the listing fields.
  check(manifest.name.length <= 45, `name is ${manifest.name.length} characters, the limit is 45`);
  check(manifest.description.length <= 132, `description is ${manifest.description.length} characters, the limit is 132`);

  // Manifest V3 shape: no MV2 keys, no background scripts array, no page action.
  check(manifest.manifest_version === 3, 'manifest_version must be 3');
  check(!('browser_action' in manifest), 'browser_action is a Manifest V2 key; use action');
  check(!('page_action' in manifest), 'page_action is a Manifest V2 key; use action');
  check(!('background' in manifest && 'scripts' in manifest.background), 'background.scripts is Manifest V2; use a service worker');
  check(typeof manifest.background?.service_worker === 'string', 'background.service_worker is required');

  for (const permission of manifest.permissions ?? []) {
    check(REVIEWED_PERMISSIONS.has(permission), `permission "${permission}" has not been reviewed for this extension`);
  }

  for (const host of manifest.host_permissions ?? []) {
    check(!FORBIDDEN_HOST_PERMISSIONS.has(host), `host permission "${host}" is too broad for this extension`);
  }

  for (const script of manifest.content_scripts ?? []) {
    for (const match of script.matches ?? []) {
      check(match.startsWith('https://'), `content script match "${match}" is not https`);
    }
  }

  // Manifest V3 runs extension pages under a fixed policy: no remote code and
  // no eval. A custom policy may only tighten it.
  const policy = manifest.content_security_policy?.extension_pages ?? '';
  check(!/unsafe-eval/.test(policy), 'content_security_policy must not allow unsafe-eval');
  check(!/(https?:|data:)/.test(policy.replace(/'self'/g, '')), 'content_security_policy must not allow remote script sources');

  check(!('update_url' in manifest), 'update_url must not be set for a self-published extension');
}

if (errors.length) {
  failed = true;
  for (const error of errors) process.stderr.write(`manifest: ${error}\n`);
}

if (failed) process.exit(1);
console.log(`Lint passed: ${files.length} JavaScript files parse; manifest JSON, Web Store limits, MV3 keys, permissions and referenced assets are valid.`);
