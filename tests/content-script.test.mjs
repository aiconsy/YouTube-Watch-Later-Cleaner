import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function loadContentScript(items = []) {
  const listeners = [];
  const messages = [];
  const document = {
    body: { dispatchEvent() {} },
    querySelectorAll(selector) { return selector === 'ytd-playlist-video-renderer' ? items : []; },
    querySelector() { return null; },
  };
  const context = {
    document,
    window: { scrollBy() { throw new Error('unexpected scroll'); } },
    MutationObserver: class { observe() {} },
    KeyboardEvent: class {},
    chrome: {
      runtime: {
        onMessage: { addListener(fn) { listeners.push(fn); } },
        sendMessage(message) { messages.push(message); },
      },
      storage: { local: { async set() {} } },
    },
    console: { log() {}, warn() {}, error() {} },
    setTimeout,
    clearTimeout,
    Date,
    Promise,
  };
  vm.runInNewContext(readFileSync(new URL('../extension/contentScript.js', import.meta.url), 'utf8'), context);
  return { listeners, messages };
}

function request(listener, message) {
  return new Promise((resolve) => {
    const keepOpen = listener(message, {}, resolve);
    if (keepOpen === false) resolve(undefined);
  });
}

test('content script answers reachability and playlist count from a DOM fixture', async () => {
  const { listeners } = loadContentScript([{}, {}, {}]);
  assert.equal((await request(listeners[0], { action: 'ping' })).pong, true);
  assert.equal((await request(listeners[0], { action: 'getStats' })).totalVideos, 3);
});

test('age-based removal is not offered or accepted', async () => {
  const { listeners } = loadContentScript([{}, {}]);
  let replied = false;
  listeners[0]({ action: 'removeOlderThan', days: 90 }, {}, (reply) => { replied = Boolean(reply?.success); });
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(replied, false);
  const popup = readFileSync(new URL('../extension/popup.html', import.meta.url), 'utf8');
  assert.doesNotMatch(popup, /remove-old|age-filter/);
});

test('every element the popup script needs exists in the popup page', () => {
  const popup = readFileSync(new URL('../extension/popup.html', import.meta.url), 'utf8');
  const script = readFileSync(new URL('../extension/popup.js', import.meta.url), 'utf8');
  for (const [, id] of script.matchAll(/getElementById\('([^']+)'\)/g)) {
    assert.ok(popup.includes(`id="${id}"`), `missing #${id}`);
  }
});
