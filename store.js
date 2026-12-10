import { PROJECT_URL as url, PUBLIC_KEY as key } from './config.js';
import { valid, allowable, state, overlaps } from './core.js';
const read = (k) => JSON.parse(localStorage.getItem(k) || 'null');
let session = read('garden/session');
export const owner = () => session?.user.id || 'guest';
const prefix = () => 'garden/' + owner() + '/';
export const local = (k) => read(prefix() + k);
export const save = (k, v) =>
  localStorage.setItem(prefix() + k, JSON.stringify(v));
export function entries() {
  return Object.keys(localStorage)
    .filter((k) => k.startsWith(prefix() + 'op/'))
    .map(read)
    .sort(
      (a, b) =>
        (a.seq ?? Infinity) - (b.seq ?? Infinity) ||
        a.order - b.order ||
        a.o.id.localeCompare(b.o.id),
    );
}
export const ops = () =>
  entries()
    .filter((x) => !x.error)
    .map((x) => x.o);
export function append(data) {
  const o = { id: crypto.randomUUID(), at: Date.now(), ...data };
  if (!valid(o)) throw Error('请检查输入内容');
  if (!local('op/' + o.id) && overlaps(state(ops()).active, o))
    throw Error('这段时间已有专注记录，可以继续记录学习成果。');
  if (!allowable(ops(), o)) throw Error('可用积分不足，可以先撤销相关兑换。');
  if (!local('op/' + o.id))
    save('op/' + o.id, {
      o,
      order: Math.max(Date.now(), (entries().at(-1)?.order || 0) + 1),
    });
  return o;
}
export let status = session ? '等待同步' : '本机保存';
async function request(path, body, token) {
  if (!url || !key) throw Error('请先在 config.js 配置 Supabase 项目');
  const r = await fetch(url.replace(/\/$/, '') + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      apikey: key,
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      'Content-Type': 'application/json',
    },
    body: body && JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Error(j.msg || j.message || j.error_description || '请求失败');
  return j;
}
function install(s) {
  session = s;
  localStorage.setItem('garden/session', JSON.stringify(s));
}
async function token() {
  if (session.expires_at * 1000 < Date.now() + 60000) {
    const s = await request('/auth/v1/token?grant_type=refresh_token', {
      refresh_token: session.refresh_token,
    });
    install(s);
  }
  return session.access_token;
}
export async function auth(mode, email, password) {
  const redirect = encodeURIComponent(location.origin + location.pathname);
  if (mode === '退出') {
    if (session && navigator.onLine)
      await request('/auth/v1/logout?scope=local', {}, await token());
    install(null);
    location.reload();
    return;
  }
  if (mode === '重置密码') {
    await request('/auth/v1/recover?redirect_to=' + redirect, { email });
    return '请查看重置邮件';
  }
  if (mode === '更新密码') {
    const r = await fetch(url + '/auth/v1/user', {
      method: 'PUT',
      headers: {
        apikey: key,
        Authorization: 'Bearer ' + (await token()),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password }),
    });
    if (!r.ok) throw Error('更新失败，请重新打开重置邮件');
    return '密码已更新';
  }
  const s = await request(
    mode === '注册'
      ? '/auth/v1/signup?redirect_to=' + redirect
      : '/auth/v1/token?grant_type=password',
    { email, password },
  );
  if (s.access_token) {
    install(s);
    location.reload();
  }
  return '请查看验证邮件';
}
export async function callback() {
  const p = new URLSearchParams(location.hash.slice(1));
  if (!p.has('access_token')) return;
  const access_token = p.get('access_token'),
    user = await request('/auth/v1/user', null, access_token);
  install({
    user,
    access_token,
    refresh_token: p.get('refresh_token'),
    expires_at: Date.now() / 1000 + Number(p.get('expires_in')),
  });
  history.replaceState(null, '', location.pathname + '#设置');
  return p.get('type');
}
let busy = false;
export async function sync() {
  if (busy || !session) return;
  busy = true;
  const syncingOwner = owner();
  status = navigator.onLine ? '同步中' : '离线';
  dispatchEvent(new Event('syncstate'));
  try {
    const t = await token();
    if (owner() !== syncingOwner) return;
    for (const x of entries().filter((x) => !x.seq && !x.error)) {
      const result = await request(
        '/rest/v1/rpc/garden_apply',
        { event: x.o },
        t,
      );
      if (owner() !== syncingOwner) return;
      if (result !== 'ok') save('op/' + x.o.id, { ...x, error: result });
    }
    let cursor = local('cursor') || 0;
    while (true) {
      const rows = await request(
        '/rest/v1/garden_events?select=seq,body&order=seq&limit=250&seq=gt.' +
          cursor,
        null,
        t,
      );
      if (owner() !== syncingOwner) return;
      for (const r of rows) {
        if (!valid(r.body)) throw Error('云端记录格式异常');
        save('op/' + r.body.id, { o: r.body, seq: r.seq, order: r.seq });
        cursor = r.seq;
      }
      save('cursor', cursor);
      if (rows.length < 250) break;
    }
    status = entries().some((x) => x.error)
      ? '有未生效记录，请查看统计'
      : '已同步';
  } catch (e) {
    status = navigator.onLine
      ? '同步失败 · ' + e.message
      : '离线，已保存在本机';
  } finally {
    busy = false;
    dispatchEvent(new Event('syncstate'));
  }
}
addEventListener('storage', (e) => {
  if (
    e.key === 'garden/session' &&
    JSON.parse(e.newValue)?.user?.id !== session?.user?.id
  )
    location.reload();
});
export async function restoreAccount(imported, previewCursor) {
  await sync();
  if ((local('cursor') || 0) !== previewCursor)
    throw Error('其他设备已更新，请重新选择备份');
  if (
    busy ||
    status.includes('失败') ||
    !navigator.onLine ||
    entries().some((x) => !x.seq && !x.error)
  )
    throw Error('请等待同步完成后再恢复');
  const before = state(ops()),
    after = state(imported),
    changes = [];
  const push = (o) =>
    changes.push({ ...o, id: crypto.randomUUID(), at: o.at ?? Date.now() });
  for (const kind of ['spend', 'earn'])
    for (const o of before.active.filter((x) => x.kind === kind))
      push({ kind: 'undo', target: o.id });
  const defaults = state([]).cfg;
  for (const key of new Set([
    ...Object.keys(before.cfg),
    ...Object.keys(after.cfg),
  ])) {
    let value = after.cfg[key] ?? defaults[key] ?? null;
    if (!(key in after.cfg) && key.startsWith('task/'))
      value = state([]).tasks.find((x) => x.key === key.slice(5)) ?? null;
    if (!(key in after.cfg) && key.startsWith('reward/'))
      value = state([]).rewards.find((x) => x.key === key.slice(7)) ?? null;
    if (JSON.stringify(before.cfg[key]) !== JSON.stringify(value))
      push({ kind: 'config', key, value });
  }
  for (const kind of ['earn', 'spend'])
    for (const o of after.active.filter((x) => x.kind === kind)) push(o);
  await request(
    '/rest/v1/rpc/garden_restore',
    { expected_seq: local('cursor') || 0, changes },
    await token(),
  );
  await sync();
}
