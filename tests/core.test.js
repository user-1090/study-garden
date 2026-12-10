import test from 'node:test';
import assert from 'node:assert/strict';
import { state, valid, allowable, elapsed, achievements } from '../core.js';
const event = (kind, xp, extra = {}) => ({
  id: crypto.randomUUID(),
  kind,
  xp,
  sec: 900,
  name: '专注学习',
  subject: 'Java',
  key: 't0',
  group: '基础学习',
  at: Date.now(),
  note: '',
  ...extra,
});
test('叠加学习时长与成果积分，修改定价保留历史', () => {
  const a = event('earn', 5),
    b = event('earn', 10, { sec: 0 }),
    c = event('config', 0, {
      key: 'task/t0',
      value: {
        key: 't0',
        name: '专注15分钟',
        xp: 20,
        sec: 900,
        group: '基础学习',
      },
    });
  const s = state([a, b, c]);
  assert.equal(s.xp, 15);
  assert.equal(s.tasks[0].xp, 20);
  assert.equal(
    s.earned.reduce((n, x) => n + x.sec, 0),
    900,
  );
});
test('兑换保留等级，拒绝超支与导致负余额的撤销', () => {
  const a = event('earn', 100),
    b = event('spend', 80);
  const s = state([a, b]);
  assert.equal(s.balance, 20);
  assert.equal(s.level, 2);
  assert.equal(allowable([a, b], event('spend', 21)), false);
  assert.equal(allowable([a, b], event('undo', 0, { target: a.id })), false);
  const undone = state([a, b, event('undo', 0, { target: b.id })]);
  assert.equal(undone.balance, 100);
  assert.equal(achievements(undone.active)[6].n, 0);
});
test('时间戳暂停、继续、刷新及倒计时上限', () => {
  const t = { saved: 1000, start: 2000, limit: 10000 };
  assert.equal(elapsed(JSON.parse(JSON.stringify(t)), 5000), 4000);
  assert.equal(elapsed({ ...t, saved: 4000, start: null }, 90000), 4000);
  assert.equal(elapsed({ ...t, saved: 4000, start: 90000 }, 91000), 5000);
  assert.equal(elapsed(t, 90000), 10000);
});
test('备份验证与成就解锁日期', () => {
  const a = event('earn', 5);
  assert.ok(valid(a));
  assert.ok(!valid({ ...a, xp: -1 }));
  assert.ok(!valid({ ...a, id: 'bad' }));
  assert.equal(achievements([a])[0].n, 1);
  assert.ok(achievements([a])[0].date);
  assert.equal(state([event('earn', 2800)]).level, 8);
});
