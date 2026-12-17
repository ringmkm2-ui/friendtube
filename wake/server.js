// FriendTube 起動ページ — スマホ（Termux）で常時動かす。PCの状態表示と Wake-on-LAN の起動ボタン。
// 依存パッケージなし（Node.js だけで動く）。設定は同じフォルダの config.json か環境変数。
'use strict';
const http = require('http');
const https = require('https');
const dgram = require('dgram');
const net = require('net');
const fs = require('fs');
const path = require('path');
const os = require('os');

/* ---------- 設定 ---------- */
let file = {};
try { file = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8')); } catch (e) { /* なくてもOK */ }
const cfg = k => process.env[k] ?? file[k];
const C = {
  port: Number(cfg('PORT') || 8080),
  host: cfg('HOST') || '0.0.0.0',
  mac: String(cfg('PC_MAC') || '').trim(),
  check: String(cfg('PC_CHECK_URL') || '').trim(),   // 例 http://192.168.1.20:3000/healthz
  open: String(cfg('OPEN_URL') || '').trim(),         // 友達が開くFriendTubeのURL（Tailscale側）
  mcHost: String(cfg('MC_HOST') || '').trim(),        // 任意：Minecraft鯖の状態も出す
  mcPort: Number(cfg('MC_PORT') || 25565),
  broadcast: String(cfg('BROADCAST') || '').trim(),   // 任意：例 192.168.1.255
  wolPort: Number(cfg('WOL_PORT') || 9),
  bootSec: Number(cfg('BOOT_SECONDS') || 90),         // 起動にかかるだいたいの秒数（表示用）
  name: cfg('SITE_NAME') || 'FriendTube'
};
const MAC = C.mac.replace(/[^0-9a-f]/gi, '');
const bad = [];
if (!/^[0-9a-f]{12}$/i.test(MAC)) bad.push('PC_MAC（例 AA:BB:CC:DD:EE:FF）');
if (!/^https?:\/\//.test(C.check)) bad.push('PC_CHECK_URL（例 http://192.168.1.20:3000/healthz）');
if (!/^https?:\/\//.test(C.open)) bad.push('OPEN_URL（例 http://msi:3000）');
if (bad.length) { console.error('設定が足りない: ' + bad.join(' / ')); process.exit(1); }

/* ---------- 状態 ---------- */
const state = { pc: 'unknown', mc: C.mcHost ? 'unknown' : null, checkedAt: 0, wakeAt: 0, lastUp: 0 };

function checkHttp(url) {
  return new Promise(ok => {
    const req = (url.startsWith('https:') ? https : http).get(url, { timeout: 2500 }, res => { res.resume(); ok(res.statusCode < 500); });
    req.on('timeout', () => { req.destroy(); ok(false); });
    req.on('error', () => ok(false));
  });
}
function checkTcp(host, port) {
  return new Promise(ok => {
    const s = net.connect({ host, port, timeout: 2500 }, () => { s.destroy(); ok(true); });
    s.on('timeout', () => { s.destroy(); ok(false); });
    s.on('error', () => ok(false));
  });
}
let checking = null;
async function refresh() {
  if (checking) return checking;
  checking = (async () => {
    const [up, mc] = await Promise.all([checkHttp(C.check), C.mcHost ? checkTcp(C.mcHost, C.mcPort) : null]);
    state.pc = up ? 'up' : 'down';
    if (up) { state.lastUp = Date.now(); state.wakeAt = 0; }
    if (C.mcHost) state.mc = mc ? 'up' : 'down';
    state.checkedAt = Date.now();
  })().finally(() => { checking = null; });
  return checking;
}
setInterval(refresh, 15e3).unref();

/* ---------- Wake-on-LAN ---------- */
function broadcasts() {
  const out = new Set(['255.255.255.255']);
  if (C.broadcast) out.add(C.broadcast);
  try { // Android では取れないことがある
    for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) {
      if (a.family !== 'IPv4' || a.internal || !a.netmask) continue;
      const ip = a.address.split('.').map(Number), m = a.netmask.split('.').map(Number);
      out.add(ip.map((b, i) => (b & m[i]) | (~m[i] & 255)).join('.'));
    }
  } catch (e) {}
  return [...out];
}
function magic() {
  const mac = Buffer.from(MAC, 'hex');
  return Buffer.concat([Buffer.alloc(6, 0xff), ...Array(16).fill(mac)]);
}
function sendWake() {
  return new Promise(ok => {
    const s = dgram.createSocket('udp4'), pkt = magic(), targets = broadcasts();
    let left = targets.length * 3, sent = 0;
    s.bind(() => {
      s.setBroadcast(true);
      const done = () => { if (--left === 0) { s.close(); ok(sent); } };
      for (let r = 0; r < 3; r++) setTimeout(() => targets.forEach(t => s.send(pkt, C.wolPort, t, e => { if (!e) sent++; done(); })), r * 300);
    });
  });
}

/* ---------- HTTP ---------- */
const PAGE = fs.readFileSync(path.join(__dirname, 'page.html'), 'utf8')
  .replace(/__NAME__/g, C.name.replace(/[&<>"']/g, ''));
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function view() {
  const waking = state.wakeAt && state.pc !== 'up' ? Math.round((Date.now() - state.wakeAt) / 1000) : null;
  return { pc: state.pc, mc: state.mc, waking, bootSec: C.bootSec, open: C.open, checkedAt: state.checkedAt };
}

http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(PAGE);
    }
    if (req.method === 'GET' && url.pathname === '/api/status') {
      if (Date.now() - state.checkedAt > 3000) await refresh();
      return json(res, 200, view());
    }
    if (req.method === 'POST' && url.pathname === '/api/wake') {
      if (req.headers['x-wake'] !== '1') return json(res, 400, { error: '不正なリクエスト' }); // 他サイトからの勝手な送信よけ
      await refresh();
      if (state.pc === 'up') return json(res, 200, { ...view(), note: 'もう起きてるよ' });
      if (state.wakeAt && Date.now() - state.wakeAt < 20e3) return json(res, 200, view()); // 連打よけ
      const sent = await sendWake();
      state.wakeAt = Date.now();
      console.log(new Date().toLocaleString('ja-JP'), `起動信号を送った（${sent}回）`);
      return json(res, 200, view());
    }
    if (url.pathname === '/healthz') { res.writeHead(200); return res.end('ok'); }
    res.writeHead(404); res.end();
  } catch (e) {
    console.error(e); json(res, 500, { error: 'エラーが起きた' });
  }
}).listen(C.port, C.host, () => {
  console.log(`起動ページ: http://${C.host === '0.0.0.0' ? 'このスマホのIP' : C.host}:${C.port}`);
  console.log(`PC ${C.mac} / 確認先 ${C.check} / 開くURL ${C.open}`);
  refresh();
});
