import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from './server.js';

async function start(t, path = ':memory:') {
  const server = createApp(path);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const stop = async () => {
    if (server.listening) {
      server.close();
      await once(server, 'close');
    }
  };
  t.after(stop);
  const url = 'http://127.0.0.1:' + server.address().port + '/api/items';
  const post = item => fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item)
  });
  return { url, post, stop, read: async () => (await fetch(url)).json() };
}

test('trim name, bind literal text and retain entries after restart', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'stocklite-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'test.sqlite');
  const api = await start(t, path);
  const name = "Sam's pen'); DROP TABLE items; --";
  const response = await api.post({ name: '  ' + name + '  ', quantity: 2 });
  assert.equal(response.status, 201);
  const saved = await response.json();
  assert.equal(saved.name, name);
  assert.equal(saved.quantity, 2);
  await api.stop();
  const restarted = await start(t, path);
  assert.deepEqual(await restarted.read(), [saved]);
  await restarted.stop();
});

for (const name of ['', '  \t', null, 12, undefined]) {
  test('reject name ' + JSON.stringify(name), async t => {
    const api = await start(t);
    const response = await api.post({ name, quantity: 1 });
    assert.equal(response.status, 400);
    assert.ok((await response.json()).errors.name);
    assert.deepEqual(await api.read(), []);
  });
}
for (const quantity of [0, -1, 1.2, '3', null, true, undefined, 2 ** 53]) {
  test('reject quantity ' + JSON.stringify(quantity), async t => {
    const api = await start(t);
    const response = await api.post({ name: 'Pen', quantity });
    assert.equal(response.status, 400);
    assert.ok((await response.json()).errors.quantity);
    assert.deepEqual(await api.read(), []);
  });
}
test('report malformed JSON and incorrect content type', async t => {
  const { url } = await start(t);
  const bad = { method: 'POST', body: '{' };
  assert.equal((await fetch(url, bad)).status, 415);
  assert.equal((await fetch(url, { ...bad, headers: { 'Content-Type': 'application/json' } })).status, 400);
});

test('keep repeated entries and show newest five first', async t => {
  const api = await start(t);
  for (let quantity = 1; quantity <= 6; quantity++) {
    assert.equal((await api.post({ name: 'Cable', quantity })).status, 201);
  }
  assert.deepEqual((await api.read()).map(row => row.quantity), [6,5,4,3,2]);
});

test('serve the form, stylesheet and JavaScript modules', async t => {
  const { url } = await start(t);
  for (const [path, type] of [['/', 'html'], ['/style.css', 'css'], ['/app.js', 'javascript'], ['/validate.js', 'javascript']]) {
    const result = await fetch(new URL(path, url));
    assert.equal(result.status, 200);
    assert.ok(result.headers.get('content-type').includes(type));
    const body = await result.text();
    assert.ok(body.length);
    if (path === '/') assert.match(body, /<form novalidate>/);
  }
});
