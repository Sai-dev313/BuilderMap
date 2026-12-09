// Screenshot harness over the Chrome DevTools Protocol (no npm deps; Node 22+ has WebSocket).
// usage: node shot.mjs <url> <out.png> [w=390] [h=844] [dpr=3] [waitMs=4500] [js-to-run-before-shot] [waitAfterJs=1800]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [url, out, w = '390', h = '844', dpr = '3', wait = '4500', js = '', waitJs = '1800'] = process.argv.slice(2);
const port = 9300 + Math.floor(Math.random() * 500);
const prof = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'cdp-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--hide-scrollbars', '--no-first-run', 'about:blank'],
  { stdio: 'ignore' });
setTimeout(() => { console.log('timeout'); try { chrome.kill(); } catch {} process.exit(2); }, 60000);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(150);
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); } catch {}
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map(); const logs = [];
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + JSON.stringify(m.params.exceptionDetails).slice(0, 400));
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) logs.push(m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
});
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const mobile = +w < 900;
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: +dpr, mobile });
if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Page.enable');
await send('Page.navigate', { url });
await sleep(+wait);
if (js) {
  const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true });
  const v = r.result?.result?.value;
  if (typeof v === 'string' && v.startsWith('data:image/png;base64,')) {
    writeFileSync(out, Buffer.from(v.split(',')[1], 'base64')); console.log('saved image from page', out);
    ws.close(); chrome.kill(); process.exit(0);
  }
  if (v !== undefined) console.log('js ->', JSON.stringify(v).slice(0, 600));
  if (r.result?.exceptionDetails) console.log('js exc', JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  await sleep(+waitJs);
}
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
if (logs.length) console.log(logs.join('\n'));
ws.close(); chrome.kill();
console.log('saved', out);
process.exit(0);
