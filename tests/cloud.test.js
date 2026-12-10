// Exercise the real client against a deterministic in-memory Supabase HTTP double.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const source = (await readFile(new URL('../store.js', import.meta.url), 'utf8'))
  .replace(
    /from ["']\.\/config\.js["']/,
    "from 'data:text/javascript,export const PROJECT_URL=%22https://garden.test%22,PUBLIC_KEY=%22public%22'",
  )
  .replace(
    /from ["']\.\/core\.js["']/,
    "from '" + pathToFileURL(resolve('core.js')).href + "'",
  );
test('账号协议、离线队列、幂等重试和账户隔离（模拟服务）', async () => {
  const events = [],
    calls = [];
  let online = true,
    user = 'A',
    failAfterCommit = false;
  const storage = {};
  Object.defineProperties(storage, {
    getItem: { value: (k) => storage[k] ?? null },
    setItem: { value: (k, v) => (storage[k] = v) },
  });
  Object.assign(globalThis, {
    localStorage: storage,
    location: {
      origin: 'https://example.org',
      pathname: '/garden/',
      reload() {},
    },
    addEventListener() {},
    dispatchEvent() {},
  });
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      get onLine() {
        return online;
      },
    },
    configurable: true,
  });
  globalThis.fetch = async (url, opt) => {
    if (!online) throw Error('offline');
    const body = opt.body && JSON.parse(opt.body);
    calls.push([url, opt.method, body]);
    let data = {};
    if (url.includes('/token?'))
      data = {
        user: { id: user },
        access_token: user,
        refresh_token: 'r',
        expires_at: Date.now() / 1000 + 1000,
      };
    if (url.includes('/rpc/garden_apply')) {
      if (!events.find((x) => x.body.id === body.event.id))
        events.push({ seq: events.length + 1, body: body.event });
      if (failAfterCommit) {
        failAfterCommit = false;
        throw Error('lost response');
      }
      data = 'ok';
    }
    if (url.includes('garden_events?'))
      data = events.filter((x) => x.seq > Number(url.split('gt.')[1]));
    return { ok: true, json: async () => data };
  };
  const api = await import(
    'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
  );
  await api.auth('注册', 'garden@example.org', 'password');
  await api.auth('登录', 'garden@example.org', 'password');
  assert.equal(api.owner(), 'A');
  await api.auth('重置密码', 'garden@example.org');
  await api.auth('更新密码', '', 'changed');
  assert.ok(
    calls.find(([url, m]) => url.includes('/recover?') && m === 'POST'),
  );
  assert.ok(calls.find(([url, m]) => url.endsWith('/user') && m === 'PUT'));
  online = false;
  api.append({
    kind: 'earn',
    xp: 5,
    sec: 900,
    key: 't0',
    name: '专注',
    group: '基础学习',
    subject: 'Java',
    note: '',
  });
  await api.sync();
  assert.match(api.status, /离线/);
  assert.equal(api.ops().length, 1);
  online = true;
  failAfterCommit = true;
  await api.sync();
  assert.match(api.status, /失败/);
  await api.sync();
  assert.equal(events.length, 1);
  assert.equal(api.status, '已同步');
  await api.auth('退出');
  user = 'B';
  await api.auth('登录', 'b@example.org', 'password');
  assert.deepEqual(api.ops(), []);
  assert.ok(!JSON.stringify(storage).includes('password'));
});
