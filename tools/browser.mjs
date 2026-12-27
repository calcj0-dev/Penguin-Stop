// 画面テストと絵の書き出しで使う道具：dist を配る小さなサーバーと、画面なしの Edge（CDP で操作）。
// Windows の Microsoft Edge を使う（別の場所なら EDGE_PATH で指定）。Node 24 以上
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain', '.json': 'application/json' };

/** dist を配る（/en/ は en/index.html） */
export function serveDist(dir, port = 4790) {
  const server = createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = join(dir, p);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r({ url: `http://127.0.0.1:${port}`, close: () => server.close() })));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch(port = 9351) {
  const EDGE = process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  const tmp = mkdtempSync(join(tmpdir(), 'penguin-stop-'));
  const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${join(tmp, 'prof')}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 60 && !targets; i++) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    } catch {
      await sleep(200);
    }
  }
  if (!targets) throw new Error('Edge が起動しませんでした');
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pend = new Map();
  const listeners = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) {
      pend.get(m.id)?.(m);
      pend.delete(m.id);
    } else listeners.forEach((f) => f(m));
  };
  const send = (method, params = {}) =>
    new Promise((r) => {
      const i = ++id;
      pend.set(i, r);
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  await send('Page.enable');
  await send('Runtime.enable');
  const page = {
    send,
    on: (f) => listeners.push(f),
    async size(w, h, mobile = false) {
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
    },
    async goto(url) {
      const loaded = new Promise((r) => {
        const f = (m) => m.method === 'Page.loadEventFired' && r();
        listeners.push(f);
      });
      await send('Page.navigate', { url });
      await loaded;
      await sleep(300);
    },
    async eval(expr) {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'eval error');
      return r.result?.result?.value;
    },
    async shot(full = true) {
      const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full });
      return Buffer.from(r.result.data, 'base64');
    },
    close() {
      ws.close();
      proc.kill();
    },
  };
  return page;
}
