export const groups = [
  '基础学习',
  '知识掌握与练习',
  '阶段性学习成果',
  '学习习惯',
  '生活与个人成长',
];
const names = [
  '专注学习15分钟',
  '专注学习30分钟',
  '专注学习60分钟',
  '完成一个课件知识小节',
  '完成一次阶段性知识测试',
  '独立完成一道普通计算或证明题',
  '独立完成一道算法编程题',
  '独立完成一道高难度综合题',
  '完成错题订正并通过补测',
  '完成一个章节的系统复习',
  '完成一套模拟试卷',
  '完成一个大作业阶段性目标',
  '休息后按计划重新开始学习',
  '完成当天核心学习计划',
  '阅读10分钟书籍',
  '完成一次跑步',
  '完成一次羽毛球运动',
  '完成一次其他体育运动',
  '完成一次自主兴趣学习',
];
export const tasks = names.map((name, i) => ({
  key: 't' + i,
  name,
  group: groups[i < 3 ? 0 : i < 9 ? 1 : i < 12 ? 2 : i < 14 ? 3 : 4],
  xp: [5, 10, 20, 5, 5, 5, 10, 15, 5, 20, 30, 20, 5, 15, 5, 15, 15, 10, 10][i],
  sec: [900, 1800, 3600][i] || 0,
}));
export const rewards = [
  '15分钟自由刷手机',
  '30分钟自由刷手机',
  '30分钟樱坂物料时间',
  '30分钟自由兴趣活动（钢琴、设计等）',
  '一杯喜欢的饮料',
  '一小时自由娱乐时间',
  '买一份喜欢的甜品',
  '看一部电影或完整综艺',
  '购买一件预算内的小物品',
  '购买一件预算内的推活周边',
  '安排一次半天的自由娱乐活动',
].map((name, i) => ({
  key: 'r' + i,
  name,
  xp: [20, 35, 35, 35, 60, 65, 80, 100, 200, 350, 400][i],
  group: i === 4 || i === 6 ? '美食' : i === 8 || i === 9 ? '心愿小物' : '休闲',
  desc: '',
}));
export const subjects = [
  '数据结构与算法',
  '离散数学',
  '计算机组成原理',
  'Java',
  'AI与大模型',
  '日语',
  '其他',
];
export const titles = [
    '初生萌芽',
    '破土而出',
    '茁壮新叶',
    '向阳生长',
    '青翠枝桠',
    '繁茂之树',
    '静谧森林',
    '生生不息',
  ],
  thresholds = [0, 100, 250, 500, 800, 1200, 1800, 2500];
export const day = (t) => new Date(t).toLocaleDateString('sv-SE');
export function state(ops) {
  const undone = new Set(
      ops.filter((o) => o.kind === 'undo').map((o) => o.target),
    ),
    cfg = { nick: '园丁', goal: 120, fav: 'r4', subjects };
  for (const o of ops) if (o.kind === 'config') cfg[o.key] = o.value;
  const active = ops
    .filter((o) => ['earn', 'spend'].includes(o.kind) && !undone.has(o.id))
    .sort((a, b) => a.at - b.at);
  const earned = active.filter((o) => o.kind === 'earn'),
    xp = earned.reduce((n, o) => n + o.xp, 0),
    balance = active.reduce(
      (n, o) => n + (o.kind === 'earn' ? o.xp : -o.xp),
      0,
    );
  const catalog = (base) =>
    Object.values({
      ...Object.fromEntries(base.map((x) => [x.key, x])),
      ...Object.fromEntries(
        Object.entries(cfg)
          .filter(([k]) => k.startsWith(base === tasks ? 'task/' : 'reward/'))
          .map(([k, v]) => [k.split('/')[1], v]),
      ),
    }).filter(Boolean);
  return {
    active,
    earned,
    xp,
    balance,
    cfg,
    level: thresholds.filter((n) => xp >= n).length,
    tasks: catalog(tasks),
    rewards: catalog(rewards),
  };
}
export const badges = [
  ['第一颗种子', 1, 'count'],
  ['小小积累', 10, 'count'],
  ['日积月累', 50, 'count'],
  ['专注一小时', 3600, 'sec'],
  ['十小时旅程', 36000, 'sec'],
  ['千点星光', 1000, 'xp'],
  ['善待自己', 1, 'spend'],
  ['重新出发', 1, 't12'],
  ['阅读新芽', 10, 't14'],
  ['活力花园', 10, 'sport'],
  ['知识森林', 10, 't9'],
];
export function achievements(active) {
  return badges.map(([name, goal, key]) => {
    let n = 0,
      date;
    for (const o of active) {
      n +=
        o.kind === 'spend'
          ? +(key === 'spend')
          : key === 'count'
            ? 1
            : key === 'sec'
              ? o.sec
              : key === 'xp'
                ? o.xp
                : key === 'sport'
                  ? +['t15', 't16', 't17'].includes(o.key)
                  : +(key === o.key);
      if (!date && n >= goal) date = day(o.at);
    }
    return { name, goal, n, date, key };
  });
}
export function elapsed(timer, now = Date.now()) {
  return Math.min(
    timer.limit || Infinity,
    timer.saved + (timer.start === null ? 0 : Math.max(0, now - timer.start)),
  );
}
export const intervals = (o) => o.spans || [[o.at - o.sec * 1000, o.at]];
export function overlaps(active, o) {
  if (o.kind !== 'earn' || !o.sec) return false;
  return active.some(
    (x) =>
      x.kind === 'earn' &&
      x.sec &&
      intervals(x).some(([a, b]) =>
        intervals(o).some(([c, d]) => a < d && c < b),
      ),
  );
}
export function allowable(ops, o) {
  if (ops.some((x) => x.id === o.id)) return true;
  return state([...ops, o]).balance >= 0;
}
const str = (x) => typeof x === 'string' && x.length <= 1000,
  num = (x) => Number.isSafeInteger(x) && x >= 0 && x <= 1e9;
const uuid = (x) =>
  typeof x === 'string' &&
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(x);
export function valid(o) {
  if (
    !o ||
    !uuid(o.id) ||
    !Number.isSafeInteger(o.at) ||
    o.at < 0 ||
    o.at > 8640000000000000
  )
    return false;
  if (o.kind === 'undo') return uuid(o.target);
  if (o.kind === 'config') {
    const v = o.value;
    if (o.key === 'subjects')
      return (
        Array.isArray(v) && v.length > 0 && v.every((x) => str(x) && x.trim())
      );
    if (o.key === 'goal') return num(v) && v > 0;
    if (['fav', 'nick'].includes(o.key)) return str(v);
    return (
      /^(task|reward)\/[\w-]+$/.test(o.key) &&
      (v === null ||
        (v &&
          v.key === o.key.split('/')[1] &&
          str(v.name) &&
          str(v.group) &&
          num(v.xp) &&
          (o.key.startsWith('task/') ? num(v.sec) : str(v.desc))))
    );
  }
  if (
    o.spans !== undefined &&
    (!Array.isArray(o.spans) ||
      !o.spans.every(
        (p) =>
          Array.isArray(p) &&
          p.length === 2 &&
          p.every(Number.isSafeInteger) &&
          p[0] <= p[1],
      ))
  )
    return false;
  return (
    ['earn', 'spend'].includes(o.kind) &&
    str(o.key) &&
    str(o.name) &&
    str(o.group) &&
    num(o.xp) &&
    num(o.sec) &&
    str(o.subject) &&
    str(o.note)
  );
}
