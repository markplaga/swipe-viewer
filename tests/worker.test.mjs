import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import vm from 'node:vm';

const workerURL = new URL('../sw.js', import.meta.url);
const source = await readFile(workerURL, 'utf8');
const {release} = JSON.parse(await readFile(new URL('../version.json', import.meta.url), 'utf8'));
const base = new URL('https://example.test/swipe-viewer/');
const appCache = 'pwa::markplaga/swipe-viewer::' + release;
const siblingCache = 'handswipe-viewer-v2-other';
const appWindow = {id: 'current', type: 'window', url: base.href};
const siblingWindow = {id: 'sibling', type: 'window', url: 'https://example.test/other/'};

function fixture({windows = [appWindow], broken} = {}) {
  const cached = new Map([[siblingCache, new Map()], ['handswipe-viewer-v2', new Map()]]);
  const listeners = new Map();
  let activationRequests = 0;
  vm.runInNewContext(source, {
    URL, Uint8Array, Response, crypto,
    self: {
      registration: {scope: base.href},
      addEventListener(type, handler) { listeners.set(type, handler); },
      clients: {matchAll: async () => windows},
      skipWaiting: async () => { activationRequests++; },
    },
    caches: {
      async open(name) {
        if (!cached.has(name)) cached.set(name, new Map());
        const entries = cached.get(name);
        return {
          async put(url, response) { entries.set(url, response); },
          async match(url) { return entries.get(url)?.clone(); },
        };
      },
    },
    async fetch(url) {
      const path = url.slice(base.href.length);
      if (path === broken) return new Response('incorrect release content');
      return new Response(await readFile(new URL('../' + path, import.meta.url)));
    },
  }, {filename: 'sw.js'});

  function dispatch(type, details = {}) {
    let task;
    listeners.get(type)?.({
      ...details,
      waitUntil(promise) { task = promise; },
      respondWith(promise) { task = promise; },
    });
    return task;
  }

  async function message(type, requestedRelease, from = appWindow) {
    let response;
    await dispatch('message', {
      data: {type, release: requestedRelease},
      source: from,
      ports: [{postMessage(value) { response = value; }}],
    });
    return response;
  }

  return {cached, dispatch, message, activationRequests: () => activationRequests};
}

test('installation validates every file, waits, and retains legacy and sibling caches', async () => {
  const app = fixture();
  await app.dispatch('install');
  await app.dispatch('activate');
  assert.equal(app.activationRequests(), 0);
  assert.ok(app.cached.get(appCache).has(base.href + 'index.html'));
  assert.ok(app.cached.has('handswipe-viewer-v2'));
  assert.ok(app.cached.has(siblingCache));

  const wrong = fixture({broken: 'icons/icon.svg'});
  await assert.rejects(wrong.dispatch('install'), /Release file mismatch/);
  assert.equal(wrong.cached.has(appCache), false);
});

test('only one app window can request activation of the verified release', async () => {
  const app = fixture({windows: [appWindow, siblingWindow]});
  assert.equal((await app.message('GET_RELEASE')).release, release);
  assert.equal(await app.message('SKIP_WAITING', release, siblingWindow), undefined);
  assert.equal(await app.message('SKIP_WAITING', 'wrong-release'), undefined);
  assert.equal((await app.message('SKIP_WAITING', release)).status, 'activating');
  assert.equal(app.activationRequests(), 1);

  const secondWindow = {...appWindow, id: 'second', url: base.href + 'index.html'};
  const shared = fixture({windows: [appWindow, secondWindow]});
  assert.equal((await shared.message('SKIP_WAITING', release)).status, 'other-windows');
  assert.equal(shared.activationRequests(), 0);
});

test('only app shell requests are intercepted', async () => {
  const app = fixture();
  await app.dispatch('install');
  const request = (url, mode = 'navigate', method = 'GET') => ({
    request: {url, mode, method, headers: new Headers()},
  });
  const response = await app.dispatch('fetch', request(base.href + '?view=files'));
  assert.match(await response.text(), new RegExp(release.replaceAll('.', '\\.')));
  for (const url of ['version.json', 'nested/page', '../other/', 'saved.zip']) {
    assert.equal(app.dispatch('fetch', request(new URL(url, base).href)), undefined);
  }
  assert.equal(app.dispatch('fetch', request(base.href, 'navigate', 'POST')), undefined);
});
