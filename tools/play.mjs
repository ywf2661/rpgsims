// 진짜 브라우저로 게임을 해 보고 화면을 찍는다. 먼저 npm run dev -- --port 5199 를 켜 둔다
// node --experimental-websocket tools/play.mjs <폭> <높이> <대본.mjs> [대본에 넘길 값]
// 환경 변수: CHROME(크롬 실행 파일), URL(게임 주소). 그림은 .shots/에 남는다. 대본의 예는 tools/play-fight.mjs
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [w, h, script] = [+process.argv[2], +process.argv[3], process.argv[4]];
const here = resolve('.shots');
mkdirSync(here, { recursive: true });
const win = process.platform === 'win32';
const CHROME = process.env.CHROME ?? (win ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : 'google-chrome');
const URL_ = process.env.URL ?? 'http://localhost:5199/';
const profile = `${tmpdir()}/rpgsims-chrome-${process.pid}`; // 돌릴 때마다 새 것이라 저장도 비어 있다
const port = 9300 + Math.floor(Math.random() * 500);
const c = spawn(CHROME, ['--headless=new', ...(win ? ['--use-angle=d3d11'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox']), '--ignore-gpu-blocklist', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let t;
for (let i = 0; i < 40 && !t; i++) { await wait(250); t = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === 'page')).catch(() => null); }
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); const errors = [];
ws.onmessage = (e) => {
  const d = JSON.parse(e.data);
  if (d.id) { pend.get(d.id)(d); pend.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
  if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) errors.push(d.params.args.map((a) => a.value ?? a.description).join(' '));
  if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(d.params.entry.text + ' ' + (d.params.entry.url ?? ''));
};
const send = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const touch = w < 700;
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] }); // 켜져 있으면 게임이 멈춘 채 시작한다
await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable');
await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: touch ? 2 : 1, mobile: touch });
if (touch) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
const until = async (x, ms = 60000) => { for (let i = 0; i < ms / 200; i++) { if (await ev(x).catch(() => false)) return true; await wait(200); } throw Error('시간 초과: ' + x); };
const tap = async (x, y) => {
  if (touch) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  else for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
};
const key = async (k) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: { Escape: 27, Tab: 9, Enter: 13 }[k] ?? 0 }); };
const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${here}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
// 글자로 단추를 찾아 누른다
const press = async (text, n = 0) => { const b = await ev(`(()=>{const b=[...document.querySelectorAll('button,[role=tab],input,summary')].filter(b=>b.offsetParent!==null&&((b.textContent||'').trim().includes(${JSON.stringify(text)})||(b.getAttribute('aria-label')||'').includes(${JSON.stringify(text)})))[${n}];if(!b)return null;b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); if (!b) throw Error('단추 없음: ' + text); await tap(...b); await wait(150); };
try { await (await import(pathToFileURL(resolve(script)))).default({ go: async (u) => { await send('Page.navigate', { url: URL_ + u }); await wait(500); }, shot, ev, until, tap, key, type: (text) => send('Input.insertText', { text }), press, wait, errors, send, w, h, arg: process.argv.slice(5) }); } catch (e) { console.log('실패', e.message); await shot('fail').catch(() => {}); }
console.log('오류', errors.length, errors.slice(0, 5));
await send('Browser.close').catch(() => {}); c.kill(); await wait(500); try { rmSync(profile, { recursive: true, force: true }); } catch { /* 크롬이 아직 쥐고 있으면 둔다 */ } process.exit();
