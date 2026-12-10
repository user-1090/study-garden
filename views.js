import { day, titles, thresholds, groups, achievements } from './core.js';
export const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
const paths = {
  花园总览: 'M3 10l9-7 9 7v10H4V10 M9 20v-7h6v7',
  专注计时: 'M12 7a7 7 0 1 0 .01 0 M12 10v4l3 2 M9 3h6',
  学习任务: 'M5 4h14v16H5z M8 9l1 1 2-3 M13 9h3 M8 15h8',
  奖励商店:
    'M3 8h18v4H3z M5 12v8h14v-8 M12 8v12 M12 8Q3 7 7 3Q10 2 12 8Q14 1 17 3Q21 7 12 8',
  学习统计: 'M4 4v16h17 M8 16v-4 M13 16V7 M18 16v-7',
  成就花园: 'M12 21v-9 M12 15Q3 16 3 7Q12 7 12 15 M12 12Q12 3 21 3Q21 12 12 12',
  设置: 'M4 7h16 M4 17h16 M9 4v6 M16 14v6',
};
export const pages = Object.keys(paths);
export const icon = (n) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  paths[n] +
  '"/></svg>';
export const btn = (label, action, id = '', cls = '') =>
  '<button class="' +
  cls +
  '" data-act="' +
  action +
  '" data-id="' +
  esc(id) +
  '">' +
  label +
  '</button>';
const go = (label, page) =>
  '<button data-page="' + page + '">' + label + '</button>';
export const meter = (v, max) =>
  '<progress value="' +
  Math.min(v, max) +
  '" max="' +
  (max || 1) +
  '"></progress>';
export const sum = (a, k) => a.reduce((n, x) => n + x[k], 0);
export const mins = (n) => Math.floor(n / 60);
export function home(s) {
  const now = new Date(),
    today = s.earned.filter((o) => day(o.at) === day(now)),
    sec = sum(today, 'sec'),
    recent = achievements(s.active)
      .filter((x) => x.date)
      .sort((a, b) => b.date.localeCompare(a.date)),
    fav = s.rewards.find((x) => x.key === s.cfg.fav);
  return (
    '<div class="date">' +
    now.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    }) +
    '</div><h1>' +
    ['早上好', '下午好', '晚上好'][
      now.getHours() < 12 ? 0 : now.getHours() < 18 ? 1 : 2
    ] +
    '，' +
    esc(s.cfg.nick) +
    '</h1><div class="panorama"><div class="sign"><small>我的学习花园</small><strong>' +
    titles[s.level - 1] +
    '</strong><span>Lv. ' +
    String(s.level).padStart(2, '0') +
    '　·　' +
    s.xp +
    ' XP</span></div></div><div class="metrics">' +
    [
      ['可用积分', s.balance, 'XP'],
      ['今日专注', mins(sec), '分钟'],
      ['今日任务', today.length, '项'],
      ['今日获得', sum(today, 'xp'), 'XP'],
    ]
      .map(
        ([k, v, u]) =>
          '<div><small>' +
          k +
          '</small><b>' +
          v +
          ' <em>' +
          u +
          '</em></b></div>',
      )
      .join('') +
    '</div><div class="columns"><section><div class="heading"><h2>快捷记录</h2>' +
    go('全部任务 ›', '学习任务') +
    '</div>' +
    s.tasks
      .filter((_, i) => [0, 1, 3, 6].includes(i))
      .map(taskRow)
      .join('') +
    '</section><section class="tinted"><h2>今日学习目标</h2><p><strong>' +
    mins(sec) +
    '</strong> / ' +
    s.cfg.goal +
    ' 分钟</p>' +
    meter(sec, s.cfg.goal * 60) +
    go(icon('专注计时') + ' 开始专注', '专注计时') +
    '<hr><h3>等级成长</h3>' +
    level(s) +
    '</section></div><div class="columns"><section><h2>最近学习动态</h2>' +
    history(s.earned.slice(-4), false) +
    '</section><section><h2>心仪奖励</h2>' +
    (fav
      ? esc(fav.name) + meter(s.balance, fav.xp) + gap(s, fav)
      : go('挑选奖励', '奖励商店')) +
    '<hr><h3>最近成就</h3>' +
    esc(recent[0]?.name || '记录首个任务，种下第一颗种子。') +
    '</section></div>'
  );
}
export function level(s) {
  const next = thresholds[s.level];
  return (
    '<p>Lv. ' +
    s.level +
    '　' +
    titles[s.level - 1] +
    '</p>' +
    meter(
      s.xp - thresholds[s.level - 1],
      next ? next - thresholds[s.level - 1] : 1,
    ) +
    '<small>' +
    (next ? '距离下一级还需 ' + (next - s.xp) + ' XP' : '已达最高等级') +
    '</small>'
  );
}
function taskRow(t) {
  return (
    '<div class="row"><i>' +
    icon(t.sec ? '专注计时' : '学习任务') +
    '</i><div class="grow">' +
    esc(t.name) +
    '<small>+' +
    t.xp +
    ' XP</small></div>' +
    btn('＋', 'earn', t.key, 'round') +
    '</div>'
  );
}
export function taskView(s) {
  return (
    '<h1>学习任务</h1><section><div class="heading"><h2>记录选项</h2>' +
    btn('设置学科、备注与日期', 'options') +
    '</div><small id="opts"></small></section>' +
    [...new Set(s.tasks.map((t) => t.group))]
      .map(
        (g) =>
          '<section><h2>' +
          esc(g) +
          '</h2>' +
          s.tasks
            .filter((t) => t.group === g)
            .map(taskRow)
            .join('') +
          '</section>',
      )
      .join('')
  );
}
const gap = (s, r) =>
  s.balance >= r.xp ? '可以兑换' : '还差 ' + (r.xp - s.balance) + ' XP';
export function shop(s, filter) {
  const cats = [...new Set(s.rewards.map((r) => r.group))];
  return (
    '<h1>奖励商店</h1><p>可用积分　<b>' +
    s.balance +
    ' XP</b></p><div class="filters">' +
    ['全部', ...cats]
      .map((x) => btn(esc(x), 'category', x, x === filter ? 'selected' : ''))
      .join('') +
    '</div><div class="grid">' +
    s.rewards
      .filter((r) => filter === '全部' || r.group === filter)
      .map(
        (r) =>
          '<section><small>' +
          esc(r.group) +
          '</small><h3>' +
          esc(r.name) +
          '</h3><p>' +
          esc(r.desc) +
          '</p><b>' +
          r.xp +
          ' XP</b>' +
          meter(s.balance, r.xp) +
          '<small>' +
          gap(s, r) +
          '</small><footer>' +
          btn(s.cfg.fav === r.key ? '已收藏' : '设为心仪', 'fav', r.key) +
          btn('兑换', 'redeem', r.key, 'primary') +
          '</footer></section>',
      )
      .join('') +
    '</div><section><h2>兑换历史</h2>' +
    history(s.active.filter((x) => x.kind === 'spend')) +
    '</section>'
  );
}
export function history(arr, undo = true) {
  return arr.length
    ? [...arr]
        .reverse()
        .map(
          (o) =>
            '<div class="row"><div class="grow">' +
            esc(o.name) +
            '<small>' +
            day(o.at) +
            '　' +
            esc(o.subject) +
            ' ' +
            esc(o.note) +
            '</small></div><b>' +
            (o.kind === 'earn' ? '+' : '−') +
            o.xp +
            '</b>' +
            (undo ? btn('撤销', 'undo', o.id) : '') +
            '</div>',
        )
        .join('')
    : '<p class="muted">这里会保留你的记录。</p>';
}
export function garden(s) {
  return (
    '<h1>成就花园</h1><div class="panorama"><div class="specimen" role="img" aria-label="等级植物" style="--stage:' +
    (s.level - 1) +
    '"></div><div class="sign"><strong>' +
    ['种子', '嫩芽', '新叶', '花苞', '枝桠', '大树', '森林', '繁花'][
      s.level - 1
    ] +
    '</strong><span>累计 ' +
    s.xp +
    ' XP</span></div></div><section>' +
    level(s) +
    '</section><div class="grid">' +
    achievements(s.active)
      .map(
        (a) =>
          '<section class="' +
          (a.date ? 'unlocked' : '') +
          '">' +
          icon('成就花园') +
          '<h3>' +
          a.name +
          '</h3>' +
          meter(a.n, a.goal) +
          '<small>' +
          (a.date
            ? '解锁于 ' + a.date
            : Math.min(a.n, a.goal) / (a.key === 'sec' ? 60 : 1) +
              ' / ' +
              a.goal / (a.key === 'sec' ? 60 : 1) +
              (a.key === 'sec' ? ' 分钟' : '')) +
          '</small></section>',
      )
      .join('') +
    '</div>'
  );
}
export function stats(s, range, type, query, errors) {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - range + 1);
  const rows = s.active.filter((o) => !range || o.at >= +from),
    earn = rows.filter((o) => o.kind === 'earn');
  function chart(key, val) {
    const values = Object.create(null);
    for (const o of earn) {
      const k = key === 'day' ? day(o.at) : o[key];
      values[k] =
        (Object.hasOwn(values, k) ? values[k] : 0) + (val ? o[val] : 1);
    }
    return (
      Object.entries(values)
        .filter(([, v]) => v)
        .map(
          ([k, v]) =>
            '<div class="bar"><small>' +
            esc(k) +
            '</small>' +
            meter(v, Math.max(...Object.values(values))) +
            '<b>' +
            (val === 'sec' ? mins(v) + '分' : v) +
            '</b></div>',
        )
        .join('') || '<small>尚无记录</small>'
    );
  }
  return (
    '<h1>学习统计</h1><div class="filters">' +
    [
      [1, '今日'],
      [7, '近7天'],
      [30, '近30天'],
      [0, '累计'],
    ]
      .map(([v, k]) => btn(k, 'range', v, range === v ? 'selected' : ''))
      .join('') +
    '</div><p>专注 ' +
    mins(sum(earn, 'sec')) +
    ' 分钟　·　完成 ' +
    earn.length +
    ' 项任务</p><div class="columns">' +
    [
      ['每日学习时长', 'day', 'sec'],
      ['每日获得积分', 'day', 'xp'],
      ['学科时长', 'subject', 'sec'],
      ['任务分类', 'group', null],
    ]
      .map(
        ([n, k, v]) =>
          '<section><h2>' + n + '</h2>' + chart(k, v) + '</section>',
      )
      .join('') +
    '</div><section><h2>积分收支流水</h2><input id="search" placeholder="搜索名称、学科或备注" value="' +
    esc(query) +
    '"><div class="filters">' +
    ['全部', '收入', '兑换']
      .map((x) => btn(x, 'type', x, type === x ? 'selected' : ''))
      .join('') +
    '</div>' +
    history(
      rows.filter(
        (o) =>
          (type === '全部' ||
            o.kind === (type === '收入' ? 'earn' : 'spend')) &&
          [o.name, o.subject, o.note].join(' ').includes(query),
      ),
    ) +
    '</section>' +
    (errors.length
      ? '<section><h2>云端未生效记录</h2>' +
        errors
          .map(
            (x) =>
              '<p>' +
              esc(x.o.name || '撤销') +
              ' · ' +
              esc(
                {
                  overlap: '学科专注时段重叠',
                  duplicate: '其他设备已撤销',
                  insufficient: '余额不足',
                  missing: '原记录未生效',
                }[x.error] || x.error,
              ) +
              '</p>',
          )
          .join('') +
        '</section>'
      : '')
  );
}
