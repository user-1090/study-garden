// Run against a local GitHub Pages style subpath using an installed Chromium browser.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
const root = resolve('.'),
  base = '/study-garden/',
  mime = {
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.png': 'image/png',
    '.html': 'text/html',
    '.webmanifest': 'application/manifest+json',
  };
let release = 1;
const server = http.createServer(async (req, res) => {
  try {
    const p = new URL(req.url, 'http://localhost').pathname;
    if (!p.startsWith(base)) throw Error();
    const file = join(root, p.slice(base.length) || 'index.html');
    res.setHeader('Content-Type', mime[extname(file)] || 'text/plain');
    res.end(
      file.endsWith('sw.js')
        ? (await readFile(file, 'utf8')).replace('-v1', '-v' + release)
        : await readFile(file),
    );
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const profile = await mkdtemp(join(tmpdir(), 'garden-test-')),
  url = 'http://127.0.0.1:' + server.address().port + base;
const edge = spawn(
  process.env.CHROMIUM_PATH ||
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  [
    '--headless',
    '--disable-gpu',
    '--no-first-run',
    '--disable-extensions',
    '--remote-debugging-port=0',
    '--user-data-dir=' + profile,
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true },
);
let seq = 0,
  buffer = '',
  sessionId;
const pending = new Map();
const endpoint = await new Promise((ok, no) => {
  let log = '';
  edge.stderr.on('data', (b) => {
    log += b;
    const m = log.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (m) ok(m[1]);
  });
  edge.once('exit', (code) => no(Error('Chromium exited ' + code + ' ' + log)));
  edge.once('error', no);
});
const socket = new WebSocket(endpoint);
await new Promise((ok, no) => {
  socket.onopen = ok;
  socket.onerror = no;
});
function send(method, params = {}, session = sessionId) {
  return new Promise((ok, no) => {
    const id = ++seq;
    pending.set(id, { ok, no });
    socket.send(
      JSON.stringify({
        id,
        method,
        params,
        ...(session ? { sessionId: session } : {}),
      }),
    );
  });
}
socket.onmessage = (e) => {
  const msg = JSON.parse(e.data);
  const p = pending.get(msg.id);
  if (p) {
    pending.delete(msg.id);
    msg.error ? p.no(Error(msg.error.message)) : p.ok(msg.result);
  }
};
const delay = (ms) => new Promise((ok) => setTimeout(ok, ms));
const run = async (expression) => {
  const r = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (r.exceptionDetails)
    throw Error(r.exceptionDetails.exception?.description || expression);
  return r.result.value;
};
const until = async (expr) => {
  for (let i = 0; i < 100; i++) {
    if (await run(expr)) return;
    await delay(60);
  }
  throw Error(
    'Timed out ' +
      expr +
      ' ' +
      (await run('location.href+document.body.innerText.slice(0,600)')),
  );
};
const click = (sel) =>
  run('document.querySelector(' + JSON.stringify(sel) + ').click()');
const timeout = setTimeout(() => {
  edge.kill();
  server.close();
  process.exit(2);
}, 55000);
try {
  const { targetId } = await send('Target.createTarget', {
    url: 'about:blank',
  });
  sessionId = (await send('Target.attachToTarget', { targetId, flatten: true }))
    .sessionId;
  await send('Page.navigate', { url });
  await until("document.querySelector('[data-act=earn]')");
  await run('navigator.serviceWorker.ready.then(()=>true)');
  await mkdir('test-results', { recursive: true });
  for (const [width, height] of [
    [390, 844],
    [1100, 760],
  ]) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    assert.ok(await run('document.documentElement.scrollWidth<=innerWidth'));
    const shot = await send('Page.captureScreenshot');
    await writeFile(
      'test-results/' + width + '.png',
      Buffer.from(shot.data, 'base64'),
    );
    for (const page of [
      '专注计时',
      '学习任务',
      '奖励商店',
      '学习统计',
      '成就花园',
      '设置',
      '花园总览',
    ]) {
      await click('nav [data-page="' + page + '"]');
      await until(
        "document.querySelector('nav [aria-current]').dataset.page===" +
          JSON.stringify(page),
      );
      assert.ok(
        await run('document.documentElement.scrollWidth<=innerWidth'),
        page + ' overflow',
      );
    }
  }
  await click('[data-act=earn]');
  assert.equal(
    await run("document.querySelector('.metrics b').innerText.trim()"),
    '5 XP',
  );
  await click('[data-page="专注计时"]');
  await until('document.querySelector("#timerForm")');
  await click('#timerForm .primary');
  await click('[data-act=pause]');
  await send('Page.reload');
  await until(
    "document.querySelector('[data-act=pause]')?.textContent==='继续'",
  );
  await click('[data-act=pause]');
  await click('[data-act=finish]');
  await until('document.querySelector("#timerForm")');
  await click('[data-page="学习统计"]');
  await until("document.querySelector('[data-act=undo]')");
  await click('[data-act=undo]');
  await click('#form .primary');
  await until("document.querySelectorAll('[data-act=undo]').length===1");
  await click('[data-page="设置"]');
  await until("document.querySelector('#file')");
  const backup = await run(
    "(async()=>{const s=await import('./store.js');return {version:1,ops:s.ops()}})()",
  );
  assert.ok(backup.ops.length >= 3);
  await run(
    '(()=>{const dt=new DataTransfer();dt.items.add(new File([' +
      JSON.stringify(JSON.stringify(backup)) +
      "],'garden.json'));const f=document.querySelector('#file');f.files=dt.files;f.dispatchEvent(new Event('change'))})()",
  );
  await until("document.querySelector('dialog').open");
  await click('#form .primary');
  await click('[data-page="奖励商店"]');
  await until("document.querySelector('[data-act=redeem]')");
  await click('[data-act=redeem]');
  assert.ok(
    (await run("document.querySelector('#toast').textContent")).includes(
      '15 XP',
    ),
  );
  await run(
    "(async()=>{const s=await import('./store.js');s.append({kind:'earn',key:'practice',xp:30,sec:0,group:'练习',subject:'Java',name:'练习',note:''})})()",
  );
  await click('[data-act=redeem]');
  await until("document.querySelector('dialog').open");
  await click('#form .primary');
  await until("document.querySelector('[data-act=undo]')");
  await click('[data-page="学习统计"]');
  await until("document.querySelector('#search')");
  const manifest = await send('Page.getAppManifest');
  assert.equal(manifest.errors.length, 0);
  release = 2;
  await run(
    'navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)',
  );
  await until("document.querySelector('dialog').open");
  await click('#form .primary');
  await until(
    "navigator.serviceWorker.controller && document.querySelector('#search') && !document.querySelector('dialog').open",
  );
  await send('Network.enable');
  await send('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  });
  await send('Page.reload');
  await until("document.querySelector('[data-act=undo]')");
  console.log('PASS 浏览器交互、刷新恢复、撤销、离线子路径与两种布局');
} finally {
  clearTimeout(timeout);
  edge.kill();
  server.close();
  await delay(500);
  await rm(profile, { recursive: true, force: true, maxRetries: 3 }).catch(
    () => {},
  );
}
