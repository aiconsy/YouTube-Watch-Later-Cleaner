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

test('age-based removal refuses to mutate a playlist without reliable dates', async () => {
  const { listeners, messages } = loadContentScript([{}, {}]);
  const result = await request(listeners[0], { action: 'removeOlderThan', days: 90 });
  assert.equal(result.success, false);
  assert.match(result.error, /no videos were removed/i);
  assert.equal(messages.at(-1).type, 'error');
});
