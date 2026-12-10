import { day, state, valid, elapsed, titles, allowable } from './core.js';
import {
  ops,
  entries,
  append,
  save,
  local,
  owner,
  auth,
  sync,
  status,
  callback,
  restoreAccount,
} from './store.js';
import {
  pages,
  icon,
  esc,
  btn,
  home,
  taskView,
  shop,
  stats,
  garden,
  mins,
  sum,
} from './views.js';
const $ = (id) => document.getElementById(id);
let page = '花园总览',
  category = '全部',
  range = 7,
  type = '全部',
  query = '',
  options = {},
  handler,
  toastTimeout,
  settling = false;
const S = () => state(ops()),
  time = (ms) =>
    Math.floor(ms / 60000)
      .toString()
      .padStart(2, '0') +
    ':' +
    (Math.floor(ms / 1000) % 60).toString().padStart(2, '0');
function toast(msg) {
  $('toast').hidden = false;
  $('toast').textContent = msg;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => ($('toast').hidden = true), 5500);
}
$('toast').onclick = () => ($('toast').hidden = true);
function field(label, key, value = '', kind = 'text', attrs = '') {
  return (
    '<label>' +
    label +
    '<input name="' +
    key +
    '" type="' +
    kind +
    '" value="' +
    esc(value) +
    '" ' +
    attrs +
    '></label>'
  );
}
function select(label, key, arr, v) {
  return (
    '<label>' +
    label +
    '<select name="' +
    key +
    '">' +
    arr
      .map(
        (x) =>
          '<option ' + (x === v ? 'selected' : '') + '>' + esc(x) + '</option>',
      )
      .join('') +
    '</select></label>'
  );
}
function modal(title, fields, fn) {
  $('modalTitle').textContent = title;
  $('fields').innerHTML = fields;
  handler = fn;
  $('dialog').showModal();
}
$('cancel').onclick = () => $('dialog').close();
$('form').onsubmit = async (e) => {
  e.preventDefault();
  const submit = e.submitter;
  submit.disabled = true;
  try {
    await handler(Object.fromEntries(new FormData(e.target)));
    $('dialog').close();
    render();
    sync();
  } catch (e) {
    toast(e.message);
  } finally {
    submit.disabled = false;
  }
};
function config(key, value) {
  append({ kind: 'config', key, value });
}
function timerView(s) {
  const t = local('timer');
  return (
    '<h1>专注计时</h1><section class="timer"><div class="clock" id="clock">25:00</div>' +
    (t
      ? '<p>' +
        esc(t.subject) +
        '　' +
        esc(t.note) +
        '</p>' +
        btn(t.start === null ? '继续' : '暂停', 'pause') +
        btn('结束并结算', 'finish', '', 'primary') +
        btn('放弃本次', 'discard')
      : '<form id="timerForm">' +
        select('计时方式', 'mode', ['倒计时', '正向计时']) +
        '<div class="filters">' +
        [15, 25, 30, 45, 60]
          .map(
            (n) =>
              '<button type="button" data-act="preset" data-id="' +
              n +
              '">' +
              n +
              ' 分</button>',
          )
          .join('') +
        '</div>' +
        field(
          '自定义时长（分钟）',
          'minutes',
          25,
          'number',
          'min="1" max="1440" required',
        ) +
        select('学科', 'subject', s.cfg.subjects) +
        field('学习内容（选填）', 'note', '', 'text', 'maxlength="500"') +
        '<button class="primary">开始专注</button></form>') +
    '</section>'
  );
}
function settings(s) {
  const logged = owner() !== 'guest';
  return (
    '<h1>设置</h1><section><h2>我的花园</h2><div class="row grow">' +
    esc(s.cfg.nick) +
    '　·　每日 ' +
    s.cfg.goal +
    ' 分钟 ' +
    btn('编辑', 'profile') +
    '</div>' +
    btn('管理学科', 'subjects') +
    '</section><section><h2>账号与同步</h2><p>' +
    esc(status) +
    '</p><div class="filters">' +
    (logged ? ['手动同步', '更新密码', '退出'] : ['登录', '注册', '重置密码'])
      .map((x) => btn(x, 'auth', x))
      .join('') +
    '</div></section>' +
    [
      ['task', '任务', s.tasks],
      ['reward', '奖励', s.rewards],
    ]
      .map(
        ([k, n, list]) =>
          '<section><div class="heading"><h2>自定义' +
          n +
          '</h2>' +
          btn('新增', 'edit', k + '/') +
          '</div>' +
          list
            .map(
              (x) =>
                '<div class="row"><div class="grow">' +
                esc(x.name) +
                '<small>' +
                x.xp +
                ' XP</small></div>' +
                btn('编辑', 'edit', k + '/' + x.key) +
                btn('删除', 'delete', k + '/' + x.key) +
                '</div>',
            )
            .join('') +
          '</section>',
      )
      .join('') +
    '<section><h2>数据备份</h2>' +
    btn('导出 JSON', 'export') +
    btn('导入 JSON', 'import') +
    '<input hidden type="file" id="file" accept=".json"></section>'
  );
}
function render() {
  const s = S();
  $('nav').innerHTML = pages
    .map(
      (p) =>
        '<button data-page="' +
        p +
        '" ' +
        (p === page ? 'aria-current="page"' : '') +
        '>' +
        icon(p) +
        '<span>' +
        p +
        '</span></button>',
    )
    .join('');
  $('crumb').textContent = '学习花园　/　' + page;
  $('cloud').textContent = '◌　' + status;
  $('view').innerHTML =
    page === pages[0]
      ? home(s)
      : page === pages[1]
        ? timerView(s)
        : page === pages[2]
          ? taskView(s)
          : page === pages[3]
            ? shop(s, category)
            : page === pages[4]
              ? stats(
                  s,
                  range,
                  type,
                  query,
                  entries().filter((x) => x.error),
                )
              : page === pages[5]
                ? garden(s)
                : settings(s);
  if ($('opts'))
    $('opts').textContent = [
      options.subject || s.cfg.subjects[0],
      options.date || '今天',
      options.note,
    ]
      .filter(Boolean)
      .join('　·　');
  if ($('timerForm')) {
    $('timerForm').onsubmit = (e) => {
      e.preventDefault();
      if (local('timer')) return;
      const v = Object.fromEntries(new FormData(e.target));
      save('timer', {
        id: crypto.randomUUID(),
        saved: 0,
        spans: [],
        start: Date.now(),
        limit: v.mode === '倒计时' ? Number(v.minutes) * 60000 : 0,
        subject: v.subject,
        note: v.note,
      });
      render();
    };
    $('timerForm').oninput = () => {
      $('clock').textContent =
        $('timerForm').mode.value === '倒计时'
          ? time($('timerForm').minutes.value * 60000)
          : '00:00';
    };
  }
  if ($('search'))
    $('search').oninput = (e) => {
      query = e.target.value;
      render();
      $('search').focus();
    };
  if ($('file')) $('file').onchange = importFile;
  tick();
}
const phrases = [
  ['这段专注已经记下。', '又为学习留出了一段完整的时间。'],
  ['一次练习，让知识多了一次被用到的机会。', '这一步理解值得留下记录。'],
  ['这一阶段的成果已经留在花园里。', '你完成了一段有始有终的学习。'],
  ['重新安排自己的节奏，也是一种进步。', '今天的学习习惯又有了一个落点。'],
  ['给生活留出的时间，也算成长。', '你的花园里多了一份学习之外的收获。'],
];
function record(t, extra = {}) {
  const before = S();
  const o = append({
    kind: 'earn',
    key: t.key,
    name: t.name,
    group: t.group,
    xp: t.xp,
    sec: t.sec,
    subject: options.subject || before.cfg.subjects[0],
    note: options.note || '',
    ...extra,
  });
  const s = S(),
    a = s.earned.filter((x) => day(x.at) === day(Date.now())),
    same = s.earned.filter((x) => x.key === t.key).length;
  const bank =
    phrases[
      [
        '基础学习',
        '知识掌握与练习',
        '阶段性学习成果',
        '学习习惯',
        '生活与个人成长',
      ].indexOf(t.group)
    ] || phrases[1];
  const fav = s.rewards.find((r) => r.key === s.cfg.fav);
  const next = [0, 100, 250, 500, 800, 1200, 1800, 2500][s.level];
  const facts = [
    '今日 ' + a.length + ' 项、专注 ' + mins(sum(a, 'sec')) + ' 分钟。',
    '这类任务已完成 ' + same + ' 次。',
    '累计专注 ' + mins(sum(s.earned, 'sec')) + ' 分钟。',
    next
      ? '距离下一级还有 ' + (next - s.xp) + ' XP。'
      : '累计经验已达 ' + s.xp + ' XP。',
    fav
      ? s.balance >= fav.xp
        ? '已攒够「' + fav.name + '」所需积分。'
        : '距离「' + fav.name + '」还差 ' + (fav.xp - s.balance) + ' XP。'
      : '已留下 ' + s.earned.length + ' 次学习记录。',
  ];
  toast(
    '＋' +
      o.xp +
      ' XP　' +
      (s.level > before.level
        ? '升至「' + titles[s.level - 1] + '」！'
        : bank[(same - 1) % bank.length]) +
      ' ' +
      facts[(s.earned.length - 1) % facts.length],
  );
}
function finish() {
  const t = local('timer');
  if (!t || settling) return;
  settling = true;
  try {
    const sec = Math.floor(elapsed(t) / 1000);
    if (!local('op/' + t.id))
      record(
        {
          key: 'timer',
          name: '专注学习',
          group: '基础学习',
          sec,
          xp: Math.floor(sec / 180),
        },
        {
          id: t.id,
          subject: t.subject,
          note: t.note,
          spans: [
            ...(t.spans || []),
            ...(t.start === null
              ? []
              : [[t.start, t.start + elapsed(t) - t.saved]]),
          ],
        },
      );
    save('timer', null);
    render();
    sync();
  } catch (e) {
    save('timer', {
      ...t,
      saved: elapsed(t),
      start: null,
      limit: 0,
      spans: [
        ...(t.spans || []),
        ...(t.start === null
          ? []
          : [[t.start, t.start + elapsed(t) - t.saved]]),
      ],
    });
    toast(e.message);
  } finally {
    settling = false;
  }
}
function tick() {
  const t = local('timer');
  if (!t) return;
  const ms = elapsed(t);
  if (t.limit && ms >= t.limit) {
    finish();
    return;
  }
  if ($('clock')) $('clock').textContent = time(t.limit ? t.limit - ms : ms);
}
async function importFile(e) {
  try {
    const f = e.target.files[0];
    if (!f) return;
    const j = JSON.parse(await f.text());
    if (
      j.version !== 1 ||
      !Array.isArray(j.ops) ||
      !j.ops.every(valid) ||
      new Set(j.ops.map((o) => o.id)).size !== j.ops.length ||
      state(j.ops).balance < 0
    )
      throw Error('备份格式或积分无效');
    const previewCursor = local('cursor') || 0;
    modal(
      '覆盖当前花园数据？',
      '<p>将恢复 ' + j.ops.length + ' 条记录。建议先导出现有备份。</p>',
      async () => {
        if (owner() !== 'guest') {
          await restoreAccount(j.ops, previewCursor);
          return;
        }
        const pre = 'garden/' + owner() + '/';
        const old = Object.keys(localStorage)
          .filter((k) => k.startsWith(pre))
          .map((k) => [k, localStorage.getItem(k)]);
        try {
          old.forEach(([k]) => localStorage.removeItem(k));
          j.ops.forEach((o, i) => save('op/' + o.id, { o, order: i }));
        } catch (err) {
          Object.keys(localStorage)
            .filter((k) => k.startsWith(pre))
            .forEach((k) => localStorage.removeItem(k));
          old.forEach(([k, v]) => localStorage.setItem(k, v));
          throw err;
        }
      },
    );
  } catch (err) {
    toast(err.message);
  }
}
let lastAction = '',
  lastTime = 0;
document.onclick = async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.page) {
    if (b.dataset.page !== pages[2]) options = {};
    location.hash = b.dataset.page;
    return;
  }
  const a = b.dataset.act,
    id = b.dataset.id;
  if (!a) return;
  const s = S();
  try {
    if (a === 'earn') {
      if (lastAction === id && Date.now() - lastTime < 650) return;
      lastAction = id;
      lastTime = Date.now();
      const task = s.tasks.find((x) => x.key === id);
      if (task.sec && local('timer')) throw Error('请先结束正在进行的专注');
      record(
        task,
        options.date
          ? { at: +new Date(options.date + 'T' + (options.end || '12:00')) }
          : {},
      );
    }
    if (a === 'options')
      modal(
        '记录选项',
        select('学科', 'subject', s.cfg.subjects, options.subject) +
          field('备注', 'note', options.note) +
          field(
            '补录日期（留空为今天）',
            'date',
            options.date,
            'date',
            'max="' + day(Date.now()) + '"',
          ) +
          field('补录结束时间', 'end', options.end || '12:00', 'time'),
        (v) => {
          options = v;
        },
      );
    if (a === 'preset') {
      const f = $('timerForm');
      f.minutes.value = id;
      f.oninput();
      return;
    }
    if (a === 'pause') {
      const t = local('timer');
      if (t)
        save('timer', {
          ...t,
          spans: [
            ...(t.spans || []),
            ...(t.start === null
              ? []
              : [[t.start, t.start + elapsed(t) - t.saved]]),
          ],
          saved: elapsed(t),
          start: t.start === null ? Date.now() : null,
        });
    }
    if (a === 'discard')
      modal('放弃本次计时？', '<p>本次专注将不计入记录。</p>', () =>
        save('timer', null),
      );
    if (a === 'finish') finish();
    if (a === 'range') range = Number(id);
    if (a === 'type') type = id;
    if (a === 'category') category = id;
    if (a === 'fav') config('fav', id);
    if (a === 'redeem') {
      const r = s.rewards.find((x) => x.key === id);
      if (s.balance < r.xp)
        throw Error('再积累 ' + (r.xp - s.balance) + ' XP 就能兑换了。');
      modal(
        '兑换「' + r.name + '」？',
        '<p>将使用 ' + r.xp + ' XP。</p>',
        () => {
          append({ ...r, kind: 'spend', sec: 0, note: '', subject: '' });
          toast('✧　兑换已记录，享受这份奖励吧。');
        },
      );
    }
    if (a === 'undo')
      modal(
        '撤销这条记录？',
        '<p>积分、统计和成就进度将随记录重新计算。</p>',
        () => append({ kind: 'undo', target: id }),
      );
    if (a === 'profile')
      modal(
        '编辑花园',
        field('昵称', 'nick', s.cfg.nick, 'text', 'required maxlength="40"') +
          field(
            '每日目标（分钟）',
            'goal',
            s.cfg.goal,
            'number',
            'required min="1" max="1440"',
          ),
        (v) => {
          config('nick', v.nick.trim() || '园丁');
          config('goal', +v.goal);
        },
      );
    if (a === 'subjects')
      modal(
        '管理学科',
        field(
          '学科（用中文逗号分隔）',
          'list',
          s.cfg.subjects.join('，'),
          'text',
          'required',
        ),
        (v) =>
          config('subjects', [
            ...new Set(
              v.list
                .split(/[,，]/)
                .map((x) => x.trim())
                .filter(Boolean),
            ),
          ]),
      );
    if (a === 'delete')
      modal('删除此项目？', '<p>已记录的历史会保留。</p>', () =>
        config(id, null),
      );
    if (a === 'edit') {
      const [kind, k] = id.split('/'),
        task = kind === 'task',
        x = (task ? s.tasks : s.rewards).find((x) => x.key === k) || {};
      modal(
        '编辑' + (task ? '学习任务' : '奖励'),
        field('名称', 'name', x.name, 'text', 'required maxlength="100"') +
          field('分类', 'group', x.group, 'text', 'required') +
          field(
            '积分',
            'xp',
            x.xp ?? 5,
            'number',
            'min="0" max="1000000" required',
          ) +
          (task
            ? field(
                '学科专注时长（分钟）',
                'minutes',
                (x.sec || 0) / 60,
                'number',
                'min="0" max="1440" required',
              )
            : field('描述', 'desc', x.desc)),
        (v) => {
          const key = k || crypto.randomUUID();
          config(kind + '/' + key, {
            key,
            name: v.name,
            group: v.group,
            xp: +v.xp,
            ...(task
              ? { sec: v.group === '生活与个人成长' ? 0 : +v.minutes * 60 }
              : { desc: v.desc }),
          });
        },
      );
    }
    if (a === 'export') {
      const url = URL.createObjectURL(
          new Blob([JSON.stringify({ version: 1, ops: ops() }, null, 2)], {
            type: 'application/json',
          }),
        ),
        link = document.createElement('a');
      link.href = url;
      link.download = 'study-garden-' + day(Date.now()) + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
    if (a === 'import') {
      $('file').click();
      return;
    }
    if (a === 'auth') {
      if (id === '手动同步') {
        await sync();
        render();
        return;
      }
      if (id === '退出') await auth(id);
      else
        modal(
          id,
          (id === '更新密码'
            ? ''
            : field('邮箱', 'email', '', 'email', 'required')) +
            (id === '重置密码'
              ? ''
              : field(
                  '密码',
                  'password',
                  '',
                  'password',
                  'required minlength="6"',
                )),
          async (v) => toast(await auth(id, v.email, v.password)),
        );
    }
    if (!$('dialog').open) {
      render();
      if (['earn', 'fav'].includes(a)) sync();
    }
  } catch (err) {
    toast(err.message);
  }
};
function route() {
  let p;
  try {
    p = decodeURIComponent(location.hash.slice(1));
  } catch {}
  page = pages.includes(p) ? p : pages[0];
  render();
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
addEventListener('online', sync);
addEventListener('offline', () => {
  $('cloud').textContent = '◌　离线';
});
addEventListener('syncstate', () => {
  $('cloud').textContent = '◌　' + status;
  if (
    status !== '同步中' &&
    !$('dialog').open &&
    !['INPUT', 'SELECT'].includes(document.activeElement.tagName)
  )
    render();
});
addEventListener('storage', () => {
  if (!$('dialog').open) render();
});
setInterval(tick, 500);
setInterval(sync, 45000);
try {
  if ((await callback()) === 'recovery') toast('请在账号设置中更新密码。');
} catch (e) {
  toast(e.message);
}
route();
sync();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => {
      const update = () => {
        if (reg.waiting && navigator.serviceWorker.controller)
          modal('花园有新版本', '<p>更新后将恢复当前学习记录。</p>', () =>
            reg.waiting.postMessage('activate'),
          );
      };
      update();
      reg.onupdatefound = () => {
        const w = reg.installing;
        w.onstatechange = () => {
          if (w.state === 'installed') update();
        };
      };
      let controlled = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.oncontrollerchange = () => {
        if (controlled) location.reload();
        controlled = true;
      };
    })
    .catch((e) => toast('离线缓存未就绪：' + e.message));
}
