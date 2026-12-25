'use strict';
{
/* ================= 基本 ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COLORS = ['#e53935', '#8e24aa', '#3949ab', '#00897b', '#f4511e', '#6d4c41', '#039be5', '#7cb342'];
const colorOf = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) | 0; return COLORS[Math.abs(h) % COLORS.length]; };
const logo = `<svg class="lg" viewBox="0 0 32 22" aria-hidden="true"><rect width="32" height="22" rx="6" fill="#ff2d2d"/><path d="M13 6.5v9l7.5-4.5z" fill="#fff"/></svg>`;
const store = { get(k, d) { try { const v = localStorage.getItem('ft-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('ft-' + k, JSON.stringify(v)); } catch (e) {} } };

const P = {
  gear: 'M10.2 5.3L10.4 2.7L13.6 2.7L13.8 5.3L15.4 6.0L17.4 4.3L19.7 6.6L18.0 8.6L18.7 10.2L21.3 10.4L21.3 13.6L18.7 13.8L18.0 15.4L19.7 17.4L17.4 19.7L15.4 18.0L13.8 18.7L13.6 21.3L10.4 21.3L10.2 18.7L8.6 18.0L6.6 19.7L4.3 17.4L6.0 15.4L5.3 13.8L2.7 13.6L2.7 10.4L5.3 10.2L6.0 8.6L4.3 6.6L6.6 4.3L8.6 6.0zM12 8.9a3.1 3.1 0 1 0 0 6.2 3.1 3.1 0 0 0 0-6.2z',
  home: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z',
  shorts: 'M10 8.5v7l5.5-3.5zM8.5 2.8l9 4.6a4 4 0 0 1 .4 6.9l-1.6 1 1.6.8a4 4 0 0 1-3.5 7.2l-9-4.6a4 4 0 0 1-.4-6.9l1.6-1-1.6-.8a4 4 0 0 1 3.5-7.2z',
  subs: 'M4 6h16M6 3h12M3 9h18v12H3zM10 12v6l5-3z',
  you: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  history: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2',
  list: 'M3 6h12M3 12h12M3 18h7M17 14v7l5-3.5z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  like: 'M7 10v11M7 10l4-7a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2.3l-1.3 7A2 2 0 0 1 17.7 21H7M7 10H4v11h3',
  dislike: 'M17 14V3M17 14l-4 7a2 2 0 0 1-3-2l1-5H5a2 2 0 0 1-2-2.3l1.3-7A2 2 0 0 1 6.3 3H17M17 14h3V3h-3',
  share: 'M14 4l7 7-7 7v-4c-6 0-9 2-11 6 0-7 3-12 11-13z',
  save: 'M3 6h13M3 12h13M3 18h8M19 13v8M15 17h8',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  menu: 'M3 6h18M3 12h18M3 18h18',
  search: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM21 21l-5.2-5.2',
  plus: 'M12 5v14M5 12h14',
  studio: 'M4 4h16v16H4zM9 8.5v7l6-3.5z',
  check: 'M5 12.5l4.5 4.5L19 7',
  pip: 'M3 5h18v14H3zM12 12h7v5h-7z',
  theater: 'M2 7h20v10H2z',
  loop: 'M17 2l4 4-4 4M3 12V10a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 12v2a4 4 0 0 1-4 4H3',
  cc: 'M3 5h18v14H3zM10 10.5a2.5 2.5 0 1 0 0 3M17 10.5a2.5 2.5 0 1 0 0 3',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  play: 'M7 4v16l13-8z',
  pause: 'M7 4h3v16H7zM14 4h3v16h-3z',
  vol: 'M4 9h4l5-4v14l-5-4H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11',
  mute: 'M4 9h4l5-4v14l-5-4H4zM16 9.5l5 5M21 9.5l-5 5',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  unfull: 'M9 4v5H4M15 4v5h5M20 15h-5v5M4 15h5v5',
  shuffle: 'M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5',
  close: 'M6 6l12 12M18 6 6 18',
  dots: 'M12 6h.01M12 12h.01M12 18h.01',
  comment: 'M4 5h16v11H10l-5 4v-4H4z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  pin: 'M9 3h6l-1 6 4 3v2H6v-2l4-3zM12 14v7',
  sort: 'M3 6h18M6 12h12M10 18h4',
  speed: 'M12 21a9 9 0 1 1 9-9M12 12l5-4',
  upload: 'M12 16V4m0 0-4 4m4-4 4 4M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
  back: 'M15 5l-7 7 7 7',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18'
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const icf = n => `<svg class="ic" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;

let me = null, cleanupFns = [];
const onLeave = fn => cleanupFns.push(fn);

/* ================= Liquid Glass（liquid-glass.js の attach で普通のHTMLをガラスにする） ================= */
const LG = window.LiquidGlass && LiquidGlass.attach ? LiquidGlass : null;
const darkQ = matchMedia('(prefers-color-scheme: dark)');
const glassTheme = () => darkQ.matches ? 'dark' : 'light';
const glassLive = new Set();
function glass(el, o = {}) {
  if (!LG || !el) return null;
  try {
    const h = LG.attach(el, { theme: glassTheme(), ...o });
    glassLive.add(h);
    const d = h.detach; h.detach = () => { glassLive.delete(h); d(); };
    return h;
  } catch (e) { console.warn('glass', e); return null; }
}
const glassPage = (el, o) => { const h = glass(el, o); if (h) onLeave(() => h.detach()); return h; }; // ページを移ったら外す
/* 小窓・メニューの出し入れは liquid-glass.js 1.2.0 の open / close に任せる（動きは自分で書かない） */
const gOpts = o => ({ glass: { theme: glassTheme(), blur: .9, ...o } });
function showPanel(el, from) { if (!LG) { el.hidden = false; return; } LG.open(el, { from, ...gOpts() }); }
function hidePanel(el) { if (!el || el.hidden) return Promise.resolve(); if (!LG) { el.hidden = true; return Promise.resolve(); } return LG.close(el); }
/* 動画の色を後ろにぼんやり光らせる（YouTubeのアンビエントモード） */
function ambient(vid, c) {
  if (!c || matchMedia('(max-width:700px)').matches) return;
  const x = c.getContext('2d'); let ok = true;
  const draw = () => { if (!ok || !vid.videoWidth) return; try { x.drawImage(vid, 0, 0, c.width, c.height); } catch (e) { ok = false; c.hidden = true; } };
  const iv = setInterval(() => { if (!vid.paused) draw(); }, 220);
  ['loadeddata', 'seeked', 'play'].forEach(n => vid.addEventListener(n, draw));
  onLeave(() => clearInterval(iv));
}
function toggleFull(box = $('#player')) {
  const vid = box?.querySelector('video'); if (!box) return;
  if (document.fullscreenElement) return document.exitFullscreen().catch(() => {});
  // 動画の向きに画面を合わせる（横動画なら横向き）。全画面をやめるとブラウザが元に戻す
  const turn = () => { if (!vid?.videoWidth || !matchMedia('(pointer:coarse)').matches) return; try { screen.orientation.lock(vid.videoWidth >= vid.videoHeight ? 'landscape' : 'portrait').catch(() => {}); } catch (e) {} };
  if (box.requestFullscreen) box.requestFullscreen().then(turn).catch(() => {});
  else if (vid?.webkitEnterFullscreen) vid.webkitEnterFullscreen(); // iPhoneは画面全体のプレーヤーになる
}
/* ガラスの再生ボタン（再生画面と投稿画面のプレビューで共通） */
const playerHTML = (cc = false, gear = false) => LG ? `<div class="ptap"></div><div class="pflash"></div>
  <div class="pui">
    <button type="button" class="gb big" data-p="big" aria-label="再生">${icf('play')}</button>
    <div class="pbot">
      <div class="seek"><input type="range" class="seekr" min="0" max="1000" step="1" value="0" aria-label="再生位置"></div>
      <div class="prow">
        <button type="button" class="gb" data-p="play" aria-label="再生">${icf('play')}</button>
        <div class="gcap"><button type="button" class="gbi" data-p="mute" aria-label="ミュート">${ic('vol')}</button><span class="gtime">0:00 / 0:00</span></div>
        <span class="sp"></span>
        <div class="gcap"><button type="button" class="gbi" data-p="speed" aria-label="${gear ? '設定' : '再生速度'}">${ic(gear ? 'gear' : 'speed')}</button>${cc ? `<button type="button" class="gbi ${store.get('cc', false) ? 'on' : ''}" data-p="cc" aria-label="字幕">${ic('cc')}</button>` : ''}<button type="button" class="gbi" data-p="full" aria-label="全画面">${ic('full')}</button></div>
      </div>
    </div>
  </div>` : '';
function playerUI(box, vid, o = {}) {
  const q = s => box.querySelector(s), tap = q('.ptap'), big = q('[data-p=big]'), pl = q('[data-p=play]'), mute = q('[data-p=mute]'), tm = q('.gtime'), rng = q('.seekr'), full = q('[data-p=full]'), cc = q('[data-p=cc]'), fl = q('.pflash');
  const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  glassPage(big, { theme: 'dark' }); glassPage(pl, { theme: 'dark' }); $$('.gcap', box).forEach(e => glassPage(e, { theme: 'dark' }));
  let hideT = 0, seeking = false;
  let sl = null; try { sl = LG.slider(rng, { color: '#ffffff' }); onLeave(() => sl.detach()); } catch (e) { console.warn('slider', e); }
  const upd = () => { const p = vid.paused; pl.innerHTML = big.innerHTML = p ? icf('play') : icf('pause'); pl.setAttribute('aria-label', p ? '再生' : '一時停止'); big.setAttribute('aria-label', p ? '再生' : '一時停止'); box.classList.toggle('paused', p); if (!p) show(); };
  const tupd = () => {
    const d = vid.duration || 0, t = vid.currentTime || 0; tm.textContent = `${dur(t)} / ${dur(d)}`;
    if (!seeking) { rng.value = d ? Math.round(Math.min(1, t / d) * 1000) : 0; sl?.update(); }
  };
  const vupd = () => { mute.innerHTML = ic(vid.muted || vid.volume === 0 ? 'mute' : 'vol'); };
  const show = () => { box.classList.add('ui'); clearTimeout(hideT); hideT = setTimeout(() => { if ($('.pop')) return show(); if (!vid.paused && !seeking) box.classList.remove('ui'); }, 2800); };
  const flash = s => { fl.textContent = s; fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on'); };
  const toggle = () => { vid.paused ? vid.play().catch(() => {}) : vid.pause(); };
  ['play', 'pause'].forEach(n => vid.addEventListener(n, upd));
  ['timeupdate', 'durationchange', 'progress', 'loadedmetadata', 'seeked'].forEach(n => vid.addEventListener(n, tupd));
  vid.addEventListener('volumechange', vupd);
  big.onclick = pl.onclick = e => { e.stopPropagation(); toggle(); show(); };
  mute.onclick = () => { vid.muted = !vid.muted; show(); };
  q('[data-p=speed]').onclick = e => { e.stopPropagation(); if (o.settings) o.settings(e.currentTarget); else popMenu(e.currentTarget, SPEEDS.map(s => ({ text: s === 1 ? '標準' : s + 'x', on: vid.playbackRate === s, fn: () => { vid.playbackRate = s; } }))); show(); };
  if (cc) cc.onclick = () => { const on = !store.get('cc', false); o.setCC?.(on); cc.classList.toggle('on', on); show(); };
  full.onclick = () => toggleFull(box);
  const fsc = () => { const on = document.fullscreenElement === box; full.innerHTML = ic(on ? 'unfull' : 'full'); full.setAttribute('aria-label', on ? '全画面を終了' : '全画面'); box.classList.toggle('fs', on); };
  document.addEventListener('fullscreenchange', fsc); onLeave(() => document.removeEventListener('fullscreenchange', fsc));
  // 動画の上をタップ: マウスは再生/停止、指はボタンの出し入れ。指で2回タップすると左右で10秒もどる/すすむ
  let lastTap = 0, tapT = 0;
  tap.addEventListener('pointerup', e => {
    if (e.pointerType === 'mouse') { if (e.button === 0) { toggle(); show(); } return; }
    const now = Date.now(), r = tap.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
    if (now - lastTap < 320 && (x < .4 || x > .6)) { clearTimeout(tapT); lastTap = now; vid.currentTime += x < .4 ? -10 : 10; flash(x < .4 ? '« 10秒' : '10秒 »'); return; }
    lastTap = now; clearTimeout(tapT);
    tapT = setTimeout(() => { box.classList.contains('ui') && !vid.paused ? box.classList.remove('ui') : show(); }, 260);
  });
  tap.addEventListener('dblclick', e => { if (lastTap && Date.now() - lastTap < 400 && e.sourceCapabilities?.firesTouchEvents) return; toggleFull(box); });
  box.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') show(); });
  box.addEventListener('mouseleave', () => { if (!vid.paused && !seeking) box.classList.remove('ui'); });
  // シークバー（指でもマウスでもなぞれる）
  // シークバーは <input type="range"> を LiquidGlass.slider にしたもの（つまみのレンズもAPIの動き）
  rng.addEventListener('pointerdown', () => { seeking = true; show(); });
  rng.addEventListener('input', () => { if (vid.duration) vid.currentTime = rng.value / 1000 * vid.duration; tm.textContent = `${dur(vid.currentTime || 0)} / ${dur(vid.duration || 0)}`; show(); });
  const end = () => { if (!seeking) return; seeking = false; show(); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end); onLeave(() => { removeEventListener('pointerup', end); removeEventListener('pointercancel', end); });
  vid.addEventListener('error', () => box.classList.add('broken'));
  onLeave(() => { clearTimeout(hideT); clearTimeout(tapT); });
  upd(); tupd(); vupd(); show();
}
darkQ.addEventListener?.('change', () => glassLive.forEach(h => h.update({ theme: glassTheme() })));
if (LG) document.documentElement.classList.add('glassy');

async function api(path, opt = {}) {
  const r = await fetch('/api' + path, {
    method: opt.method || 'GET',
    headers: opt.body ? { 'Content-Type': 'application/json' } : {},
    body: opt.body ? JSON.stringify(opt.body) : undefined,
    keepalive: !!opt.keepalive
  });
  if (r.status === 401) { location.href = '/login'; throw new Error('ログインしてね'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'エラーが起きた');
  return j;
}

/* ================= 表示用の小物 ================= */
function ago(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return 'たった今';
  if (s < 3600) return Math.floor(s / 60) + '分前';
  if (s < 86400) return Math.floor(s / 3600) + '時間前';
  if (s < 86400 * 7) return Math.floor(s / 86400) + '日前';
  if (s < 86400 * 30) return Math.floor(s / 86400 / 7) + '週間前';
  if (s < 86400 * 365) return Math.floor(s / 86400 / 30) + 'か月前';
  return Math.floor(s / 86400 / 365) + '年前';
}
function dur(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
}
const num = n => n >= 1e8 ? +(n / 1e8).toFixed(1) + '億' : n >= 1e4 ? +(n / 1e4).toFixed(1) + '万' : String(n);
const size = b => { const g = b / 1024 ** 3, m = b / 1024 ** 2; const f = n => String(+n.toFixed(n < 10 ? 1 : 0)); return g >= 1 ? f(g) + ' GB' : f(Math.max(0.1, m)) + ' MB'; };
const dateJa = iso => { const d = new Date(iso); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };
const views = n => num(n) + '回視聴';
const VISL = { public: ['公開', 'globe'], unlisted: ['限定公開', 'link'], private: ['非公開', 'lock'] };
function avatar(c, cls = 'av') {
  return `<span class="${cls}" style="background:${colorOf(c.key || c.name)}">${c.picture ? `<img src="${esc(c.picture)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : esc((c.name || '?').slice(0, 1))}</span>`;
}
function thumb(v, extra = '') {
  return `<span class="thumb ${v.short ? 'is-short' : ''} ${extra}" style="background:${colorOf(v.title)}">${v.thumb ? `<img src="${esc(v.thumb)}" alt="" loading="lazy" onerror="this.remove()">` : `<span class="fb">${esc((v.title || '?').slice(0, 1))}</span>`}${v.duration ? `<span class="tag">${v.short ? 'ショート' : dur(v.duration)}</span>` : ''}${v.progress > 0.02 ? `<span class="pbar"><i style="width:${Math.min(100, v.progress * 100).toFixed(1)}%"></i></span>` : ''}</span>`;
}
const visBadge = v => v.visibility && v.visibility !== 'public' ? `<span class="vb">${ic(VISL[v.visibility][1])}${VISL[v.visibility][0]}</span>` : '';
function card(v, opt = {}) {
  return `<a class="card" href="/watch/${esc(v.id)}${opt.list ? '?list=' + esc(opt.list) : ''}" data-link>${thumb(v)}
    <span class="meta">${opt.noAvatar ? '' : `<span class="avl" data-href="/channel/${esc(v.by.key)}">${avatar(v.by)}</span>`}<span>
      <h3>${esc(v.title)}</h3><p>${opt.noAvatar ? '' : `<span class="chn" data-href="/channel/${esc(v.by.key)}">${esc(v.by.name)}</span><br>`}${views(v.views)} ・ ${ago(v.createdAt)} ${visBadge(v)}</p></span></span></a>`;
}
function row(v, opt = {}) { // 横長（検索結果・履歴・再生リスト）
  return `<div class="vrow" data-id="${esc(v.id)}"><a class="vrow-main" href="/watch/${esc(v.id)}${opt.list ? '?list=' + esc(opt.list) : ''}" data-link>${opt.index ? `<span class="idx">${opt.index}</span>` : ''}${thumb(v)}
    <span class="vrow-info"><h3>${esc(v.title)}</h3><p>${views(v.views)} ・ ${ago(v.createdAt)} ${visBadge(v)}</p>
    <p class="chn" data-href="/channel/${esc(v.by.key)}">${avatar(v.by, 'av xs')}${esc(v.by.name)}</p>${opt.desc && v.desc ? `<p class="d">${esc(v.desc.slice(0, 120))}</p>` : ''}</span></a>
    ${opt.remove ? `<button class="ibtn rm" data-rm="${esc(v.id)}" aria-label="外す" title="外す">${ic('close')}</button>` : ''}</div>`;
}
function shortCard(v) {
  return `<a class="scard" href="/shorts/${esc(v.id)}" data-link>${thumb(v, 'vert')}<h3>${esc(v.title)}</h3><p>${views(v.views)}</p></a>`;
}
function toast(t, action) {
  $$('.toast').forEach(x => x.remove());
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = t;
  if (action) { const b = document.createElement('button'); b.textContent = action.text; b.onclick = () => { action.fn(); d.remove(); }; d.append(b); }
  document.body.append(d); setTimeout(() => d.remove(), action ? 6000 : 3000);
}
function usageBar() {
  const { used, limit } = me.usage, pct = Math.min(100, used / limit * 100);
  return `<div class="usage">保存容量 ${size(used)} / ${size(limit)}<div class="bar ${pct > 95 ? 'full' : pct > 80 ? 'warn' : ''}"><i style="width:${pct.toFixed(1)}%"></i></div></div>`;
}
// 説明・コメントの「1:23」やURLをリンクにする
const TS = /(^|[^\d:])((?:\d{1,2}:)?\d{1,2}:\d{2})(?![\d:])/g;
const toSec = s => s.split(':').map(Number).reduce((a, b) => a * 60 + b, 0);
function rich(text) {
  return esc(text).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`)
    .replace(TS, (m, pre, ts) => `${pre}<a href="#" class="ts" data-t="${toSec(ts)}">${ts}</a>`);
}
function chaptersOf(desc) {
  const out = [];
  for (const line of String(desc || '').split('\n')) {
    const m = line.match(/^\s*((?:\d{1,2}:)?\d{1,2}:\d{2})\s*[-–:]?\s*(.+)$/);
    if (m) out.push({ t: toSec(m[1]), title: m[2].trim() });
  }
  return out.length >= 2 && out[0].t === 0 ? out.sort((a, b) => a.t - b.t) : [];
}
const realClose = HTMLDialogElement.prototype.close;
function dialog(html) {
  const d = $('#dlg');
  d.onclose = null;
  if (!LG) { if (d.open) realClose.call(d); d.innerHTML = html; d.showModal(); }
  else {
    // 閉じる動きは open/close に任せる。閉じ終わってから本当に閉じる
    if (!d._lg) { d._lg = 1; d.close = function (v) { if (!this.open || this._closing) return; this._closing = true; this.classList.add('closing'); LG.close(this).then(() => { if (this._closing) { this._closing = false; this.classList.remove('closing'); realClose.call(this, v); } }); };
      d.addEventListener('cancel', e => { e.preventDefault(); d.close(); }); }
    const wasOpen = d.open && !d._closing; d._closing = false; d.classList.remove('closing');
    d.innerHTML = html;
    if (!d.open) d.showModal();
    if (!wasOpen) LG.open(d, { kind: 'alert', dim: 0, ...gOpts() });
  }
  d.onclick = e => { if (e.target === d) d.close(); };
  $$('[data-close]', d).forEach(b => b.onclick = () => d.close());
  return d;
}
function confirmBox(title, body, yes, danger = true) {
  return new Promise(ok => {
    const d = dialog(`<h2>${esc(title)}</h2><p class="hint">${esc(body)}</p><div class="acts"><button class="btn" data-close>キャンセル</button><button class="btn ${danger ? 'danger' : 'main'}" id="cYes">${esc(yes)}</button></div>`);
    d.onclose = () => { if (!d.open) ok(false); }; // 前のダイアログの「閉じた」合図が遅れて届いても無視する
    $('#cYes').onclick = () => { d.onclose = null; d.close(); ok(true); };
    if (LG) d.addEventListener('close', () => {}, { once: true });
  });
}

/* ================= 外側（ヘッダー・サイドバー・下メニュー） ================= */
const NAV = [['/', 'home', 'ホーム'], ['/shorts', 'shorts', 'ショート'], ['/feed/subscriptions', 'subs', '登録チャンネル']];
function shell(content, opt = {}) {
  const p = location.pathname, q = new URLSearchParams(location.search).get('q') || '';
  const navItem = ([h, i, t]) => `<a href="${h}" data-link class="${p === h ? 'on' : ''}">${ic(i)}<span>${t}</span></a>`;
  return (me.preview ? `<div class="pvbar pad">プレビュー版：サーバーが作り直されるとアップした動画は消えるよ</div>` : '') + `
  <header class="top">
    <button class="ibtn burger" id="burger" aria-label="メニュー">${ic('menu')}</button>
    <a class="logo" href="/" data-link aria-label="ホーム">${logo}<span>${esc(me.site)}</span></a>
    <form class="search" id="sForm" role="search"><input id="sIn" type="search" placeholder="検索" value="${esc(q)}" aria-label="検索" autocomplete="off"><button aria-label="検索">${ic('search')}</button></form>
    <div class="hright">
      <button class="ibtn sicon" id="sOpen" aria-label="検索">${ic('search')}</button>
      <a class="btn upl" href="/upload" data-link>${ic('plus')}<span>作成</span></a>
      <button class="ibtn bell" id="bell" aria-label="通知">${ic('bell')}${me.unread ? `<b class="badge-n">${me.unread > 9 ? '9+' : me.unread}</b>` : ''}</button>
      <button class="me" id="meBtn" aria-label="アカウント">${avatar(me.channel, 'av sm')}</button>
    </div>
  </header>
  <div class="menu" id="menu" hidden>
    <div class="who">${avatar(me.channel)}<span><b>${esc(me.channel.name)}</b><small>${esc(me.user.email)}</small><a href="/channel/${esc(me.channel.key)}" data-link class="lnk">チャンネルを表示</a></span></div>
    <div class="usagebox">${usageBar()}</div>
    <a href="/studio" data-link>${ic('studio')}スタジオ</a>
    ${me.admin && me.auth !== 'tailscale' ? `<a href="/members" data-link>${ic('you')}メンバー管理</a>` : ''}
    ${me.auth !== 'tailscale' ? `<button id="logout">${ic('back')}ログアウト</button>` : ''}
  </div>
  <div class="npanel" id="npanel" hidden></div>
  <div class="layout ${opt.full ? 'full' : ''}">
    <nav class="sidenav" id="sidenav" aria-label="メインメニュー">
      ${NAV.map(navItem).join('')}
      <hr><a href="/you" data-link class="${p === '/you' ? 'on' : ''} strong">${ic('you')}<span>マイページ</span></a>
      ${[['/feed/history', 'history', '履歴'], ['/playlist/WL', 'clock', '後で見る'], ['/playlist/LL', 'like', '高く評価した動画'], ['/studio', 'studio', 'スタジオ']].map(navItem).join('')}
      ${me.subs.length ? `<hr><h4>登録チャンネル</h4>${me.subs.map(c => `<a href="/channel/${esc(c.key)}" data-link class="${p === '/channel/' + c.key ? 'on' : ''}">${avatar(c, 'av xs')}<span>${esc(c.name)}</span></a>`).join('')}` : ''}
    </nav>
    <div class="scrim" id="scrim" hidden></div>
    <main id="main" class="${opt.cls || ''}">${content}</main>
  </div>`;
}
/* 下のタブ: ページを移っても作り直さない（作り直すと、押した時の水滴の動きが途中で消える） */
let bnav = null, bnavTabs = null;
const navIndex = p => p === '/' ? 0 : /^\/shorts(\/|$)/.test(p) ? 1 : p === '/upload' ? 2 : p === '/feed/subscriptions' ? 3 : p === '/you' ? 4 : -1;
function syncNav() {
  const i = navIndex(location.pathname), av = avatar(me.channel, 'av xs');
  if (!bnav) {
    const item = ([h, n, t]) => `<a href="${h}" data-link>${ic(n)}<span>${t}</span></a>`;
    bnav = document.createElement('nav'); bnav.className = 'bottomnav'; bnav.setAttribute('aria-label', 'メインメニュー');
    bnav.innerHTML = item(NAV[0]) + item(NAV[1]) + `<a href="/upload" data-link class="plusbtn" aria-label="作成">${ic('plus')}</a>` + item(NAV[2]) + `<a href="/you" data-link><span class="navav"></span><span>マイページ</span></a>`;
    $('#app').after(bnav);
    if (LG) { glass(bnav, { press: false }); try { bnavTabs = LG.tabs(bnav, { index: Math.max(0, i) }); } catch (e) { console.warn('tabs', e); } }
  }
  if (bnav._av !== av) { bnav._av = av; $('.navav', bnav).innerHTML = av; }
  // 動画やチャンネルのページでは、来る前のタブを選んだままにする
  if (i >= 0) { if (bnavTabs && bnavTabs.index !== i) bnavTabs.go(i); [...bnav.children].forEach((a, n) => a.classList.toggle('on', n === i)); }
}
function bindShell() {
  glassPage($('header.top')); glassPage($('#sForm'), { style: 'clear' });
  syncNav();
  $('#sForm').onsubmit = e => { e.preventDefault(); const q = $('#sIn').value.trim(); if (q) go('/results?q=' + encodeURIComponent(q)); };
  $('#sOpen').onclick = () => { document.body.classList.add('searching'); $('#sIn').focus(); };
  $('#sIn').onblur = () => setTimeout(() => document.body.classList.remove('searching'), 150);
  $('#meBtn').onclick = e => { e.stopPropagation(); hidePanel($('#npanel')); const m = $('#menu'); m.hidden ? showPanel(m, e.currentTarget) : hidePanel(m); };
  $('#bell').onclick = e => { e.stopPropagation(); hidePanel($('#menu')); toggleNotifs(e.currentTarget); };
  const side = () => { document.body.classList.toggle('navopen'); $('#scrim').hidden = !document.body.classList.contains('navopen'); };
  $('#burger').onclick = side; $('#scrim').onclick = side;
  const lo = $('#logout'); if (lo) lo.onclick = async () => { await fetch('/auth/logout', { method: 'POST' }); location.href = '/login'; };
}
const NTEXT = { video: '新しい動画を投稿しました', comment: 'があなたの動画にコメントしました', reply: 'があなたのコメントに返信しました', heart: 'があなたのコメントにハートを付けました', sub: 'があなたのチャンネルを登録しました' };
async function toggleNotifs(anchor) {
  const p = $('#npanel');
  if (!p.hidden) { hidePanel(p); return; }
  try {
    const { notifications: ns } = await api('/notifications'); // 中身をそろえてから開く（open は開く時の中身に動きを付ける）
    p.innerHTML = `<div class="np-head">通知</div>` + (ns.length ? ns.map(n => `<a class="nitem ${n.read ? '' : 'new'}" href="${n.video ? '/watch/' + esc(n.video.id) : n.actor ? '/channel/' + esc(n.actor.key) : '/'}" data-link>
      ${n.actor ? avatar(n.actor) : ''}<span class="nt"><span>${n.type === 'video' ? `<b>${esc(n.actor?.name)}</b> が${NTEXT.video}：${esc(n.video?.title)}` : `<b>${esc(n.actor?.name)}</b> ${NTEXT[n.type] || ''}${n.text ? `：「${esc(n.text)}」` : ''}`}</span><small>${ago(n.at)}</small></span>
      ${n.video ? thumb({ ...n.video, progress: 0 }, 'nth') : ''}</a>`).join('') : '<div class="empty small"><strong>通知はまだないよ</strong>チャンネルを登録すると新しい動画のお知らせが届く</div>');
    showPanel(p, anchor);
    if (ns.some(n => !n.read)) { await api('/notifications/read', { method: 'POST', body: {} }); me.unread = 0; $('.badge-n')?.remove(); }
  } catch (e) { p.innerHTML = `<div class="empty small">${esc(e.message)}</div>`; showPanel(p, anchor); }
}

/* ================= ホーム ================= */
const HOME_CHIPS = [['', 'すべて'], ['subs', '登録チャンネル'], ['trending', '急上昇'], ['popular', '人気'], ['new', '新しい順']];
async function pageHome(q) {
  const tab = q.get('tab') || '';
  const [main, shorts] = await Promise.all([
    api('/videos?type=long' + (tab === 'subs' ? '&feed=subs' : '') + (['trending', 'popular', 'new'].includes(tab) ? '&sort=' + tab : '')),
    tab ? Promise.resolve({ videos: [] }) : api('/videos?type=short&sort=trending')
  ]);
  const vs = main.videos, sh = shorts.videos.slice(0, 12);
  const chips = `<div class="chips">${HOME_CHIPS.map(([k, t]) => `<a class="chip ${tab === k ? 'on' : ''}" href="/${k ? '?tab=' + k : ''}" data-link>${t}</a>`).join('')}</div>`;
  if (!vs.length && !sh.length) return chips + (tab === 'subs'
    ? `<div class="empty"><strong>登録チャンネルの動画はまだないよ</strong>気になるチャンネルで「登録」を押してみよう</div>`
    : `<div class="empty"><strong>まだ動画がないよ</strong>最初の1本を投稿してみよう<br><a class="btn main" href="/upload" data-link>動画を投稿</a></div>`);
  const first = vs.slice(0, 8), rest = vs.slice(8);
  return chips + `<div class="grid">${first.map(v => card(v)).join('')}</div>` +
    (sh.length ? `<section class="shelf"><h2>${icf('shorts')}ショート</h2><div class="srow">${sh.map(shortCard).join('')}</div></section>` : '') +
    (rest.length ? `<div class="grid">${rest.map(v => card(v)).join('')}</div>` : '');
}

/* ================= 再生画面 ================= */
let W = null; // 再生中の状態
async function pageWatch(id, q) {
  const listId = q.get('list');
  const [d, pl] = await Promise.all([api('/videos/' + encodeURIComponent(id) + '?view=1'), listId ? api('/playlists/' + encodeURIComponent(listId)).catch(() => null) : null]);
  const v = d.video, chs = chaptersOf(v.desc);
  W = { v, related: d.related, pl, listId, chs };
  document.title = v.title + ' - ' + me.site;
  const plIdx = pl ? pl.videos.findIndex(x => x.id === id) : -1;
  const speed = store.get('speed', 1);
  const plPanel = pl ? `<div class="plpanel"><div class="plh"><b>${esc(pl.playlist.name)}</b><small>${esc(pl.playlist.owner.name)} ・ ${plIdx + 1} / ${pl.videos.length}</small></div>
    <div class="pll">${pl.videos.map((x, i) => `<a class="plrow ${x.id === id ? 'on' : ''}" href="/watch/${esc(x.id)}?list=${esc(listId)}" data-link><span class="idx">${x.id === id ? '▶' : i + 1}</span>${thumb(x)}<span><h4>${esc(x.title)}</h4><small>${esc(x.by.name)}</small></span></a>`).join('')}</div></div>` : '';
  return `<div class="watch ${store.get('theater', false) ? 'theater' : ''}" id="watch">
    <div class="wmain">
      <canvas class="ambient" id="amb" width="32" height="18" aria-hidden="true"></canvas>
      <div class="player" id="player">
        <video id="vid" src="${esc(v.src)}" ${LG ? '' : 'controls'} playsinline preload="metadata" ${v.thumb ? `poster="${esc(v.thumb)}"` : ''}>
          ${v.captions ? `<track kind="subtitles" src="/api/videos/${esc(v.id)}/captions.vtt" srclang="ja" label="日本語" ${store.get('cc', false) ? 'default' : ''}>` : ''}
        </video>
        ${playerHTML(!!v.captions, true)}
        <div class="nextup" id="nextup" hidden></div>
      </div>
      <p class="err" id="playErr" hidden>このブラウザでは再生できない形式みたい。別のブラウザ（Safariなど）で開くか、投稿した人に「互換性優先」で撮り直してもらってね。</p>
      <div class="pctl">
        <div class="pctl-l"><span class="chap" id="chap"></span></div>
        <div class="pctl-r">
          <button class="pb" id="spBtn" title="再生速度（< >）">${ic('speed')}<span id="spTxt">${speed === 1 ? '標準' : speed + 'x'}</span></button>
          ${v.captions ? `<button class="pb ${store.get('cc', false) ? 'on' : ''}" id="ccBtn" title="字幕（c）">${ic('cc')}<span>字幕</span></button>` : ''}
          <button class="pb" id="loopBtn" title="ループ再生">${ic('loop')}<span>ループ</span></button>
          <button class="pb ${store.get('autoplay', true) ? 'on' : ''}" id="apBtn" title="自動再生">${ic('play')}<span>自動再生</span></button>
          <button class="pb" id="pipBtn" title="ミニプレーヤー（i）">${ic('pip')}<span>ミニ</span></button>
          <button class="pb wide-only" id="thBtn" title="シアターモード（t）">${ic('theater')}<span>シアター</span></button>
        </div>
      </div>
      <div class="info">
        <h1>${esc(v.title)} ${visBadge(v)}</h1>
        <div class="owner">
          <a href="/channel/${esc(v.channel.key)}" data-link class="ochan">${avatar(v.channel)}<span><b>${esc(v.channel.name)}</b><small id="subN">チャンネル登録者 ${num(v.channel.subscribers)}人</small></span></a>
          ${v.channel.self ? `<a class="btn" href="/studio" data-link>${ic('studio')}スタジオで編集</a>` : `<button class="btn subbtn ${v.channel.subscribed ? '' : 'main'}" id="subBtn" data-key="${esc(v.channel.key)}" data-on="${v.channel.subscribed ? 1 : 0}">${v.channel.subscribed ? ic('bell') + '登録済み' : 'チャンネル登録'}</button>`}
          <span class="sp"></span>
          <div class="actions">
            <div class="seg"><button class="segb ${v.myVote === 1 ? 'on' : ''}" id="likeBtn" aria-label="高く評価">${v.myVote === 1 ? icf('like') : ic('like')}<span id="likeN">${num(v.likes)}</span></button><button class="segb ${v.myVote === -1 ? 'on' : ''}" id="disBtn" aria-label="低く評価">${v.myVote === -1 ? icf('dislike') : ic('dislike')}</button></div>
            <button class="btn" id="shareBtn">${ic('share')}共有</button>
            <button class="btn" id="saveBtn">${ic('save')}保存</button>
            ${v.canEdit ? `<button class="btn" id="editBtn">${ic('edit')}編集</button>` : ''}
          </div>
        </div>
        <div class="desc collapsed" id="desc"><b>${views(v.views)} ・ ${dateJa(v.createdAt)}</b><div class="dtext">${v.desc ? rich(v.desc) : '<span class="muted">説明はありません</span>'}</div>
          ${chs.length ? `<div class="chlist"><h4>チャプター</h4><div class="chrow">${chs.map(c => `<a href="#" class="chc ts" data-t="${c.t}"><b>${esc(c.title)}</b><small>${dur(c.t)}</small></a>`).join('')}</div></div>` : ''}
          <button class="more" id="moreBtn">もっと見る</button></div>
        <section class="comments" id="comments"></section>
      </div>
    </div>
    <aside class="wside">${plPanel}<div class="related">${d.related.map(x => `<a class="mini" href="/watch/${esc(x.id)}" data-link>${thumb(x)}<span><h4>${esc(x.title)}</h4><small>${esc(x.by.name)}<br>${views(x.views)} ・ ${ago(x.createdAt)}</small></span></a>`).join('') || '<p class="hint">ほかの動画はまだないよ</p>'}</div></aside>
  </div>`;
}

function bindWatch(id, q) {
  const { v } = W, vid = $('#vid');
  const speeds = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  const setSpeed = s => { vid.playbackRate = s; store.set('speed', s); $('#spTxt').textContent = s === 1 ? '標準' : s + 'x'; };
  vid.playbackRate = store.get('speed', 1);
  vid.addEventListener('error', () => { $('#playErr').hidden = false; });

  // 開始位置：?t= → 続きから → 最初
  const t0 = Number(q.get('t')) || 0;
  const startAt = () => {
    if (t0) vid.currentTime = t0;
    else if (v.resume > 5) {
      vid.currentTime = v.resume;
      toast(`前回の続き（${dur(v.resume)}）から再生`, { text: '最初から', fn: () => { vid.currentTime = 0; } });
    }
  };
  if (vid.readyState >= 1) startAt(); else vid.addEventListener('loadedmetadata', startAt, { once: true }); // 情報が先に読めていても取りこぼさない
  vid.play().catch(() => {});

  // 再生位置を送る（履歴・続きから再生）
  let lastSent = -1;
  const sendPos = (keep) => { const t = Math.floor(vid.currentTime || 0); if (t === lastSent || !vid.duration) return; lastSent = t; api(`/videos/${v.id}/progress`, { method: 'POST', body: { t }, keepalive: keep }).catch(() => {}); };
  const iv = setInterval(() => { if (!vid.paused) sendPos(); }, 10000);
  vid.addEventListener('pause', () => sendPos());
  const hide = () => sendPos(true);
  addEventListener('pagehide', hide);
  onLeave(() => { clearInterval(iv); sendPos(true); removeEventListener('pagehide', hide); removeEventListener('keydown', keys); if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {}); });

  // チャプター表示
  if (W.chs.length) vid.addEventListener('timeupdate', () => {
    const c = [...W.chs].reverse().find(x => vid.currentTime >= x.t);
    const ce = $('#chap'); if (ce) ce.textContent = c ? '・ ' + c.title : ''; // ページを離れた直後にも呼ばれることがある
  });

  // 説明・コメントの時刻リンク
  $('#main').addEventListener('click', e => {
    const a = e.target.closest('.ts'); if (!a) return;
    e.preventDefault(); vid.currentTime = Number(a.dataset.t); vid.play().catch(() => {}); window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  $('#moreBtn').onclick = () => { const d = $('#desc'); d.classList.toggle('collapsed'); $('#moreBtn').textContent = d.classList.contains('collapsed') ? 'もっと見る' : '一部を表示'; };
  if ($('#desc .dtext').scrollHeight < 70 && !W.chs.length) { $('#desc').classList.remove('collapsed'); $('#moreBtn').hidden = true; }

  // プレーヤーのボタン
  const speedMenu = a => popMenu(a, speeds.map(s => ({ text: s === 1 ? '標準' : s + 'x', on: vid.playbackRate === s, fn: () => setSpeed(s) })));
  $('#spBtn').onclick = e => { e.stopPropagation(); speedMenu(e.currentTarget); };
  $('#loopBtn').onclick = () => { vid.loop = !vid.loop; $('#loopBtn').classList.toggle('on', vid.loop); toast(vid.loop ? 'ループ再生オン' : 'ループ再生オフ'); };
  $('#apBtn').onclick = () => { const on = !store.get('autoplay', true); store.set('autoplay', on); $('#apBtn').classList.toggle('on', on); toast(on ? '自動再生オン' : '自動再生オフ'); };
  $('#pipBtn').onclick = async () => {
    try { if (document.pictureInPictureElement) await document.exitPictureInPicture(); else await vid.requestPictureInPicture(); }
    catch (e) { toast('このブラウザではミニプレーヤーが使えない'); }
  };
  if (!document.pictureInPictureEnabled) $('#pipBtn').hidden = true;
  $('#thBtn').onclick = () => { const on = !store.get('theater', false); store.set('theater', on); $('#watch').classList.toggle('theater', on); };
  const cc = $('#ccBtn');
  const setCC = on => { if (vid.textTracks[0]) vid.textTracks[0].mode = on ? 'showing' : 'hidden'; store.set('cc', on); cc?.classList.toggle('on', on); };
  if (cc) { cc.onclick = () => setCC(!store.get('cc', false)); vid.textTracks[0] && (vid.textTracks[0].mode = store.get('cc', false) ? 'showing' : 'hidden'); }
  ambient(vid, $('#amb'));
  // 歯車の設定。下のボタンと同じものを押すので、表示がずれない
  const settings = a => popMenu(a, [
    { text: 'ループ再生', icon: 'loop', check: true, on: vid.loop, fn: () => $('#loopBtn').click() },
    { text: '自動再生', icon: 'play', check: true, on: store.get('autoplay', true), fn: () => $('#apBtn').click() },
    ...(cc ? [{ text: '字幕', icon: 'cc', check: true, on: store.get('cc', false), fn: () => { cc.click(); $('#player [data-p=cc]')?.classList.toggle('on', store.get('cc', false)); } }] : []),
    { text: '再生速度', icon: 'speed', value: $('#spTxt').textContent, fn: () => speedMenu(a) },
    ...($('#thBtn').offsetParent && !document.fullscreenElement ? [{ text: 'シアターモード', icon: 'theater', check: true, on: store.get('theater', false), fn: () => $('#thBtn').click() }] : []),
    ...($('#pipBtn').hidden ? [] : [{ text: 'ミニプレーヤー', icon: 'pip', fn: () => $('#pipBtn').click() }])
  ]);
  if (LG) playerUI($('#player'), vid, { setCC, settings });

  // 次の動画へ（自動再生）
  vid.addEventListener('ended', () => {
    if (vid.loop || !store.get('autoplay', true) || $('#dlg').open) return; // 小窓を開いてる間は次へ行かない
    const nx = nextVideo(); if (!nx) return;
    let n = 5; const box = $('#nextup'); box.hidden = false;
    const draw = () => { box.innerHTML = `<small>次の動画 ${n}秒</small><b>${esc(nx.title)}</b><span>${esc(nx.by.name)}</span><div><button class="btn" id="nuNo">キャンセル</button><button class="btn main" id="nuGo">今すぐ再生</button></div>`;
      $('#nuNo').onclick = () => { clearInterval(tm); box.hidden = true; }; $('#nuGo').onclick = () => { clearInterval(tm); goNext(nx); }; };
    draw();
    const tm = setInterval(() => { if ($('#dlg').open) return; n--; if (n <= 0) { clearInterval(tm); goNext(nx); } else draw(); }, 1000);
    onLeave(() => clearInterval(tm));
  });

  // キーボード操作（YouTubeと同じキー）
  function keys(e) {
    if (e.target.closest('input,textarea,select,[contenteditable]') || e.metaKey || e.ctrlKey || e.altKey || $('#dlg').open) return;
    const k = e.key;
    const map = {
      k: () => vid.paused ? vid.play() : vid.pause(), ' ': () => vid.paused ? vid.play() : vid.pause(),
      j: () => { vid.currentTime -= 10; }, l: () => { vid.currentTime += 10; },
      ArrowLeft: () => { vid.currentTime -= 5; }, ArrowRight: () => { vid.currentTime += 5; },
      f: () => toggleFull(),
      m: () => { vid.muted = !vid.muted; toast(vid.muted ? 'ミュート' : 'ミュート解除'); },
      t: () => $('#thBtn').click(), i: () => $('#pipBtn').click(), c: () => cc && cc.click(),
      '>': () => setSpeed(speeds[Math.min(speeds.length - 1, speeds.indexOf(vid.playbackRate) + 1)] || 1),
      '<': () => setSpeed(speeds[Math.max(0, speeds.indexOf(vid.playbackRate) - 1)] || 1),
      N: () => { const nx = nextVideo(); nx && goNext(nx); }
    };
    if (/^[0-9]$/.test(k) && vid.duration) { e.preventDefault(); vid.currentTime = vid.duration * Number(k) / 10; return; }
    const fn = map[k] || map[k.toLowerCase?.()];
    if (fn && !(k === ' ' && e.target.closest('button,a'))) { e.preventDefault(); fn(); }
  }
  addEventListener('keydown', keys);

  // 高評価・登録・共有・保存・編集
  const vote = async x => {
    try {
      const r = await api(`/videos/${v.id}/vote`, { method: 'POST', body: { v: v.myVote === x ? 0 : x } });
      v.myVote = r.myVote; v.likes = r.likes;
      $('#likeBtn').classList.toggle('on', r.myVote === 1); $('#disBtn').classList.toggle('on', r.myVote === -1);
      $('#likeBtn').innerHTML = (r.myVote === 1 ? icf('like') : ic('like')) + `<span id="likeN">${num(r.likes)}</span>`;
      $('#disBtn').innerHTML = r.myVote === -1 ? icf('dislike') : ic('dislike');
      if (r.myVote === 1) toast('高く評価した動画に追加しました');
    } catch (e) { toast(e.message); }
  };
  $('#likeBtn').onclick = () => vote(1); $('#disBtn').onclick = () => vote(-1);
  const sb = $('#subBtn'); if (sb) sb.onclick = () => subscribe(sb, n => { $('#subN').textContent = `チャンネル登録者 ${num(n)}人`; });
  $('#shareBtn').onclick = () => shareDialog(v, vid);
  $('#saveBtn').onclick = () => saveDialog(v.id);
  const eb = $('#editBtn'); if (eb) eb.onclick = () => editDialog(v.id, () => route());
  loadComments(v);
}
function nextVideo() {
  if (W.pl) { const i = W.pl.videos.findIndex(x => x.id === W.v.id); return W.pl.videos[i + 1] || null; }
  return W.related.find(x => x.progress < 0.9) || W.related[0] || null;
}
const goNext = nx => go('/watch/' + nx.id + (W.pl ? '?list=' + encodeURIComponent(W.listId) : ''));

let popGone = null; // 前のメニューが閉じ終わる合図。閉じる途中に同じボタンから開くと、ボタンの大きさが戻らなくなるので待つ
function popMenu(anchor, items) {
  $$('.pop').forEach(x => x._close ? x._close() : x.remove());
  if (LG && popGone) { popGone.then(() => { if (anchor.isConnected) popMenu(anchor, items); }); return; }
  const m = document.createElement('div'); m.className = 'pop';
  m.innerHTML = items.map((it, i) => it.check
    ? `<label class="popt">${it.icon ? ic(it.icon) : ''}<span>${esc(it.text)}</span><span class="pval"><input type="checkbox" data-i="${i}" ${it.on ? 'checked' : ''}></span></label>`
    : `<button type="button" data-i="${i}" class="${it.on ? 'on' : ''} ${it.danger ? 'danger' : ''}">${it.icon ? ic(it.icon) : ''}<span>${esc(it.text)}</span>${it.value ? `<span class="pval">${esc(it.value)} ›</span>` : ''}${it.on ? ic('check', 'ck') : ''}</button>`).join('');
  (document.fullscreenElement || document.body).append(m);
  const checks = $$('input[type=checkbox]', m); let sw = null;
  if (LG && checks.length) { try { sw = LG.toggle(checks); } catch (e) { console.warn('toggle', e); } }
  checks.forEach(c => { c.onchange = () => items[c.dataset.i].fn(); });
  // 開いた時の位置と大きさを先に決める
  const r = anchor.getBoundingClientRect(), up = r.bottom + 6 + m.offsetHeight > innerHeight - 8;
  m.style.top = Math.max(8, up ? r.top - 6 - m.offsetHeight : r.bottom + 6) + 'px';
  m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth)) + 'px';
  let off = null;
  const finish = () => { const g = (LG ? LG.close(m) : Promise.resolve()).then(() => { sw?.detach(); m.remove(); if (popGone === g) popGone = null; }); popGone = g; };
  m._close = () => { if (m._gone) return; m._gone = true; if (off) document.removeEventListener('click', off); finish(); };
  m.onclick = e => { const b = e.target.closest('button'); if (b) { m._close(); items[b.dataset.i].fn(); } };
  if (LG) { m.hidden = true; LG.open(m, { from: anchor, ...gOpts(), onClose: () => { if (!m._gone) { m._gone = true; finish(); } } }); }
  else { off = e => { if (!m.contains(e.target)) m._close(); }; setTimeout(() => document.addEventListener('click', off), 0); }
}

async function subscribe(btn, after) {
  const on = btn.dataset.on !== '1';
  if (!on && !(await confirmBox('チャンネル登録を解除する？', 'このチャンネルの新しい動画のお知らせが届かなくなるよ。', '登録解除', false))) return;
  try {
    const r = await api(`/channels/${btn.dataset.key}/subscribe`, { method: 'POST', body: { on } });
    btn.dataset.on = r.subscribed ? '1' : '0';
    btn.classList.toggle('main', !r.subscribed);
    btn.innerHTML = r.subscribed ? ic('bell') + '登録済み' : 'チャンネル登録';
    me.subs = r.subs; after?.(r.subscribers);
    toast(r.subscribed ? '登録しました。新しい動画が出たら通知が届くよ' : '登録を解除しました');
  } catch (e) { toast(e.message); }
}

function shareDialog(v, vid) {
  const base = location.origin + '/watch/' + v.id;
  const t = vid ? Math.floor(vid.currentTime || 0) : 0;
  const d = dialog(`<h2>共有</h2><p class="hint">このリンクは${me.auth === 'tailscale' ? 'Tailscaleでつながった' : 'ログインできる'}友達だけが開ける。</p>
    <div class="copyrow"><input class="in" id="shUrl" readonly value="${esc(base)}"><button class="btn main" id="shCopy">コピー</button></div>
    ${t > 0 ? `<label class="chk"><input type="checkbox" id="shT"> 開始位置 ${dur(t)}</label>` : ''}
    <div class="acts"><button class="btn" data-close>閉じる</button></div>`);
  const upd = () => { $('#shUrl').value = base + ($('#shT')?.checked ? '?t=' + t : ''); };
  $('#shT') && ($('#shT').onchange = upd);
  $('#shCopy').onclick = async () => {
    try { await navigator.clipboard.writeText($('#shUrl').value); toast('リンクをコピーしました'); d.close(); }
    catch (e) { $('#shUrl').select(); toast('選択したので Ctrl+C か長押しでコピーしてね'); }
  };
}

async function saveDialog(vid) {
  const draw = async () => {
    const r = await api('/playlists?video=' + encodeURIComponent(vid));
    const d = dialog(`<h2>保存先</h2><div class="savelist">
      <label class="chk"><input type="checkbox" data-wl ${r.wl.has ? 'checked' : ''}>${ic('clock')}後で見る</label>
      ${r.playlists.map(p => `<label class="chk"><input type="checkbox" data-pl="${esc(p.id)}" ${p.has ? 'checked' : ''}>${ic(p.vis === 'public' ? 'globe' : 'lock')}${esc(p.name)}</label>`).join('')}</div>
      <form class="newpl" id="npForm"><label for="npName">新しい再生リスト</label><div class="copyrow"><input class="in" id="npName" maxlength="80" placeholder="名前"><select id="npVis" class="in sel"><option value="private">非公開</option><option value="public">公開</option></select><button class="btn main">作成</button></div></form>
      <div class="acts"><button class="btn" data-close>完了</button></div>`);
    $('[data-wl]', d).onchange = async e => { try { await api('/wl/' + vid, { method: 'POST', body: { on: e.target.checked } }); toast(e.target.checked ? '「後で見る」に保存しました' : '「後で見る」から外しました'); } catch (er) { toast(er.message); } };
    if (LG) { try { const t = LG.toggle($$('.savelist input[type=checkbox]', d)); d.addEventListener('close', () => t.detach(), { once: true }); } catch (e) { console.warn('toggle', e); } }
    $$('[data-pl]', d).forEach(c => c.onchange = async () => { try { await api(`/playlists/${c.dataset.pl}/items`, { method: 'POST', body: { video: vid, on: c.checked } }); toast(c.checked ? '保存しました' : '外しました'); } catch (er) { toast(er.message); } });
    $('#npForm').onsubmit = async e => { e.preventDefault(); const name = $('#npName').value.trim(); if (!name) return; try { await api('/playlists', { method: 'POST', body: { name, vis: $('#npVis').value, video: vid } }); toast(`「${name}」に保存しました`); draw(); } catch (er) { toast(er.message); } };
  };
  try { await draw(); } catch (e) { toast(e.message); }
}

/* 動画の編集（タイトル・説明・公開設定・サムネ・字幕・削除） */
async function editDialog(id, after) {
  const { video: v } = await api('/videos/' + encodeURIComponent(id));
  const d = dialog(`<h2>動画の詳細</h2><form id="eForm">
    <label for="eT">タイトル</label><input class="in" id="eT" maxlength="100" value="${esc(v.title)}">
    <label for="eD">説明（「0:00 はじめ」のように書くとチャプターになる）</label><textarea id="eD" maxlength="5000">${esc(v.desc)}</textarea>
    <label for="eV">公開設定</label><select class="in sel" id="eV">${Object.entries(VISL).map(([k, [t]]) => `<option value="${k}" ${v.visibility === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <p class="hint">公開：みんなの一覧に出る ・ 限定公開：リンクを知ってる人だけ ・ 非公開：自分だけ</p>
    <label>サムネイル</label><div class="filerow">${v.thumb ? `<img class="ethumb" src="${esc(v.thumb)}" alt="">` : ''}<label class="btn filebtn">${ic('upload')}画像を選ぶ<input type="file" id="eThumb" accept="image/*" hidden></label></div>
    <label>字幕（.srt / .vtt）</label><div class="filerow"><span class="hint" id="ccState">${v.captions ? '字幕あり' : 'まだない'}</span><label class="btn filebtn">${ic('cc')}ファイルを選ぶ<input type="file" id="eCC" accept=".srt,.vtt,text/vtt" hidden></label>${v.captions ? `<button type="button" class="btn" id="ccDel">字幕を外す</button>` : ''}</div>
    <p class="err" id="eErr"></p>
    <div class="acts"><button type="button" class="btn danger" id="eDel">${ic('trash')}削除</button><span class="sp"></span><button type="button" class="btn" data-close>キャンセル</button><button class="btn main">保存</button></div></form>`);
  const err = m => { $('#eErr').textContent = m; };
  $('#eForm').onsubmit = async e => {
    e.preventDefault();
    try { await api('/videos/' + id, { method: 'PATCH', body: { title: $('#eT').value, desc: $('#eD').value, visibility: $('#eV').value } }); d.close(); toast('保存しました'); after?.(); }
    catch (er) { err(er.message); }
  };
  $('#eThumb').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const blob = await toJpeg(f);
      const { url } = await api(`/videos/${id}/thumb`, { method: 'POST', body: {} });
      await put(url, blob, 'image/jpeg');
      await api(`/videos/${id}/thumb`, { method: 'POST', body: { done: true } });
      toast('サムネイルを変えました'); d.close(); after?.();
    } catch (er) { err(er.message); }
  };
  $('#eCC').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 500000) return err('字幕ファイルが大きすぎる（500KBまで）');
    try { await api(`/videos/${id}/captions`, { method: 'PUT', body: { text: await f.text() } }); $('#ccState').textContent = '字幕あり'; toast('字幕を付けました'); }
    catch (er) { err(er.message); }
  };
  const cd = $('#ccDel'); if (cd) cd.onclick = async () => { try { await api(`/videos/${id}/captions`, { method: 'DELETE' }); $('#ccState').textContent = 'まだない'; cd.remove(); toast('字幕を外しました'); } catch (er) { err(er.message); } };
  $('#eDel').onclick = async () => {
    if (!(await confirmBox('この動画を削除する？', 'コメントや字幕も含めて完全に消えて、元に戻せないよ。', '削除する'))) return;
    try { await api('/videos/' + id, { method: 'DELETE' }); await refreshMe(); toast('削除しました'); location.pathname.startsWith('/watch') ? go('/') : after?.(); }
    catch (er) { toast(er.message); }
  };
}
function toJpeg(file) { // 好きな画像を 1280x720 のJPEGにする
  return new Promise((ok, ng) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
      const x = c.getContext('2d'), r = Math.max(1280 / img.width, 720 / img.height), w = img.width * r, h = img.height * r;
      x.drawImage(img, (1280 - w) / 2, (720 - h) / 2, w, h); URL.revokeObjectURL(u);
      c.toBlob(b => b ? ok(b) : ng(new Error('画像を変換できなかった')), 'image/jpeg', 0.85);
    };
    img.onerror = () => ng(new Error('画像が読めなかった'));
    img.src = u;
  });
}

/* ================= コメント ================= */
async function loadComments(v, sort = store.get('csort', 'top')) {
  const box = $('#comments'); if (!box) return;
  let data;
  try { data = await api(`/videos/${v.id}/comments?sort=${sort}`); } catch (e) { box.innerHTML = `<p class="err">${esc(e.message)}</p>`; return; }
  const one = (c, reply) => `<div class="cm ${reply ? 'reply' : ''}" data-cid="${esc(c.id)}">
    <a href="/channel/${esc(c.by.key)}" data-link>${avatar(c.by, reply ? 'av sm' : 'av')}</a>
    <div class="cb">
      ${c.pinned ? `<div class="pinned">${ic('pin')}${esc(W.v.channel.name)} が固定</div>` : ''}
      <div class="ch"><a href="/channel/${esc(c.by.key)}" data-link class="${c.byCreator ? 'creator' : ''}">@${esc(c.by.name)}</a><small>${ago(c.at)}</small></div>
      <div class="ct">${rich(c.text)}</div>
      <div class="ca">
        <button class="ibtn sm ${c.liked ? 'on' : ''}" data-act="like" aria-label="いいね">${c.liked ? icf('like') : ic('like')}</button><small>${c.likes || ''}</small>
        ${c.hearted ? `<span class="hearted" title="投稿者がハート">${avatar(W.v.channel, 'av xxs')}${icf('heart')}</span>` : ''}
        <button class="tbtn" data-act="reply">返信</button>
        ${c.canDelete || c.canModerate ? `<button class="ibtn sm" data-act="more" aria-label="その他">${ic('dots')}</button>` : ''}
      </div>
      <div class="rform"></div>
      ${!reply && c.replies.length ? `<button class="tbtn blue" data-act="toggle">▼ ${c.replies.length}件の返信</button><div class="replies" hidden>${c.replies.map(r => one(r, true)).join('')}</div>` : ''}
    </div></div>`;
  const all = new Map(); data.comments.forEach(c => { all.set(c.id, c); c.replies.forEach(r => all.set(r.id, r)); });
  box.innerHTML = `<div class="chead"><h2>${data.count}件のコメント</h2><button class="tbtn" id="cSort">${ic('sort')}${sort === 'new' ? '新しい順' : '人気順'}</button></div>
    <form class="cform" id="cForm">${avatar(me.channel)}<div><textarea id="cIn" rows="1" maxlength="2000" placeholder="コメントを追加…" aria-label="コメント"></textarea>
      <div class="acts" hidden id="cActs"><button type="button" class="btn" id="cCancel">キャンセル</button><button class="btn main">コメント</button></div></div></form>
    <div class="clist">${data.comments.map(c => one(c)).join('')}</div>`;
  const ta = $('#cIn');
  ta.onfocus = () => { $('#cActs').hidden = false; };
  ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
  $('#cCancel').onclick = () => { ta.value = ''; $('#cActs').hidden = true; ta.style.height = ''; };
  $('#cForm').onsubmit = async e => { e.preventDefault(); if (!ta.value.trim()) return; try { await api(`/videos/${v.id}/comments`, { method: 'POST', body: { text: ta.value } }); loadComments(v, 'new'); } catch (er) { toast(er.message); } };
  $('#cSort').onclick = e => { e.stopPropagation(); popMenu(e.currentTarget, [['top', '人気順'], ['new', '新しい順']].map(([k, t]) => ({ text: t, on: sort === k, fn: () => { store.set('csort', k); loadComments(v, k); } }))); };
  box.onclick = async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const el = b.closest('.cm'), c = all.get(el.dataset.cid), act = b.dataset.act;
    if (act === 'toggle') { const r = el.querySelector('.replies'); r.hidden = !r.hidden; b.textContent = (r.hidden ? '▼ ' : '▲ ') + c.replies.length + '件の返信'; return; }
    if (act === 'like') { try { await api(`/videos/${v.id}/comments/${c.id}`, { method: 'POST', body: { action: 'like', on: !c.liked } }); loadComments(v, sort); } catch (er) { toast(er.message); } return; }
    if (act === 'reply') {
      const f = el.querySelector(':scope > .cb > .rform');
      f.innerHTML = `<form class="cform sm">${avatar(me.channel, 'av sm')}<div><textarea rows="1" maxlength="2000" placeholder="返信を追加…">@${esc(c.by.name)} </textarea><div class="acts"><button type="button" class="btn" data-x>キャンセル</button><button class="btn main">返信</button></div></div></form>`;
      const t = f.querySelector('textarea'); t.focus(); t.setSelectionRange(t.value.length, t.value.length);
      f.querySelector('[data-x]').onclick = () => { f.innerHTML = ''; };
      f.querySelector('form').onsubmit = async ev => { ev.preventDefault(); try { await api(`/videos/${v.id}/comments`, { method: 'POST', body: { text: t.value, parent: c.id } }); await loadComments(v, sort); const top = $(`.cm[data-cid="${c.parent || c.id}"] .replies`); if (top) { top.hidden = false; } } catch (er) { toast(er.message); } };
      return;
    }
    if (act === 'more') {
      const items = [];
      if (c.canModerate && !c.parent) items.push({ text: c.pinned ? '固定を外す' : '固定する', icon: 'pin', fn: () => modC('pin', !c.pinned) });
      if (c.canModerate) items.push({ text: c.hearted ? 'ハートを外す' : 'ハートを付ける', icon: 'heart', fn: () => modC('heart', !c.hearted) });
      if (c.canDelete) items.push({ text: '削除', icon: 'trash', danger: true, fn: async () => { if (await confirmBox('コメントを削除する？', c.parent ? 'このコメントが消えるよ。' : '返信もまとめて消えるよ。', '削除する')) { try { await api(`/videos/${v.id}/comments/${c.id}`, { method: 'DELETE' }); loadComments(v, sort); } catch (er) { toast(er.message); } } } });
      e.stopPropagation(); popMenu(b, items);
    }
    async function modC(action, on) { try { await api(`/videos/${v.id}/comments/${c.id}`, { method: 'POST', body: { action, on } }); loadComments(v, sort); } catch (er) { toast(er.message); } }
  };
}

/* ================= ショート（縦スワイプ） ================= */
async function pageShorts(id) {
  const { videos: list } = await api('/videos?type=short&sort=trending');
  if (id && !list.some(x => x.id === id)) { try { const { video } = await api('/videos/' + encodeURIComponent(id)); list.unshift(video); } catch (e) {} }
  if (id) { const i = list.findIndex(x => x.id === id); if (i > 0) list.unshift(...list.splice(i, 1)); }
  if (!list.length) return `<div class="empty"><strong>ショートはまだないよ</strong>縦長で60秒以下の動画を投稿すると、ここに並ぶ</div>`;
  W = { shorts: list };
  return `<div class="shorts" id="shorts">${list.map(v => `<section class="short" data-id="${esc(v.id)}">
    <div class="sframe"><video playsinline loop preload="none" ${v.thumb ? `poster="${esc(v.thumb)}"` : ''}></video>
      <button class="smute" aria-label="音を出す">🔇 タップで音を出す</button>
      <div class="sinfo"><a href="/channel/${esc(v.by.key)}" data-link class="ochan">${avatar(v.by, 'av sm')}<b>@${esc(v.by.name)}</b></a><p>${esc(v.title)}</p></div>
      <span class="stime" hidden></span><div class="sseek"><input type="range" min="0" max="1" step="any" value="0" aria-label="再生位置"></div></div>
    <div class="sacts">
      <button class="sact" data-a="like"><span class="sic">${ic('like')}</span><small>${num(v.likes)}</small></button>
      <button class="sact" data-a="comments"><span class="sic">${ic('comment')}</span><small>${num(v.comments)}</small></button>
      <button class="sact" data-a="share"><span class="sic">${ic('share')}</span><small>共有</small></button>
      <button class="sact" data-a="save"><span class="sic">${ic('save')}</span><small>保存</small></button>
      <a class="sact" href="/watch/${esc(v.id)}" data-link><span class="sic">${ic('play')}</span><small>通常</small></a>
    </div></section>`).join('')}</div>`;
}
/* ショートのシークバー。表示中の動画だけ動かす。戻り値を呼ぶと外れる */
function shortSeek(sec) {
  const vid = sec.querySelector('video'), rng = $('.sseek input', sec), tm = $('.stime', sec), ac = new AbortController(), s = { signal: ac.signal };
  let sl = null, raf = 0, seeking = false;
  if (LG) { try { sl = LG.slider(rng, { color: '#ffffff' }); } catch (e) { console.warn('slider', e); } }
  const tick = () => { raf = requestAnimationFrame(tick); if (!seeking && vid.duration && !vid.paused) { rng.value = vid.currentTime / vid.duration; sl?.update(); } };
  tick();
  rng.addEventListener('pointerdown', () => { seeking = true; }, s);
  rng.addEventListener('input', () => { if (!vid.duration) return; vid.currentTime = rng.value * vid.duration; tm.hidden = false; tm.textContent = `${dur(vid.currentTime)} / ${dur(vid.duration)}`; }, s);
  const end = () => { seeking = false; tm.hidden = true; };
  rng.addEventListener('change', end, s); addEventListener('pointerup', end, s); addEventListener('pointercancel', end, s);
  return () => { cancelAnimationFrame(raf); ac.abort(); sl?.detach(); tm.hidden = true; };
}
function bindShorts() {
  const root = $('#shorts'); if (!root) return;
  let unmuted = false, viewed = new Set();
  const io = new IntersectionObserver(es => es.forEach(async e => {
    const sec = e.target, vid = sec.querySelector('video'), id = sec.dataset.id;
    if (e.isIntersecting && e.intersectionRatio > 0.6) {
      if (!vid.src) { const d = await api('/videos/' + id + (viewed.has(id) ? '' : '?view=1')).catch(() => null); viewed.add(id); if (d) { vid.src = d.video.src; sec._v = d.video; } }
      vid.muted = !unmuted; vid.play().catch(() => {});
      history.replaceState(null, '', '/shorts/' + id);
      if (!sec._s && root.isConnected) sec._s = shortSeek(sec);
      if (!sec._g) { const onVideo = matchMedia('(max-width:700px)').matches; sec._g = $$('.sic', sec).map(el => glass(el, { press: true, theme: onVideo ? 'dark' : glassTheme() })); }
    } else { vid.pause(); sec._s?.(); sec._s = null; sec._g?.forEach(h => h?.detach()); sec._g = null; }
  }), { threshold: [0, 0.6, 1] });
  $$('.short', root).forEach(s => io.observe(s));
  onLeave(() => { io.disconnect(); $$('.short', root).forEach(s => { s._s?.(); s._s = null; s._g?.forEach(h => h?.detach()); s._g = null; }); $$('.short video', root).forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); }); });
  root.onclick = async e => {
    const sec = e.target.closest('.short'); if (!sec) return;
    const vid = sec.querySelector('video'), id = sec.dataset.id;
    if (e.target.closest('.smute') || e.target === vid) {
      if (!unmuted) { unmuted = true; $$('.smute', root).forEach(b => b.remove()); vid.muted = false; vid.play().catch(() => {}); }
      else vid.paused ? vid.play() : vid.pause();
      return;
    }
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    const v = sec._v || W.shorts.find(x => x.id === id);
    if (a === 'like') { try { const r = await api(`/videos/${id}/vote`, { method: 'POST', body: { v: v.myVote === 1 ? 0 : 1 } }); v.myVote = r.myVote; const b = sec.querySelector('[data-a="like"]'); b.classList.toggle('on', r.myVote === 1); b.querySelector('.sic').innerHTML = r.myVote === 1 ? icf('like') : ic('like'); b.querySelector('small').textContent = num(r.likes); } catch (er) { toast(er.message); } }
    if (a === 'share') shareDialog({ id }, null);
    if (a === 'save') saveDialog(id);
    if (a === 'comments') {
      W.v = { ...v, channel: v.by }; dialog(`<div class="dh"><h2>コメント</h2><button class="ibtn" data-close aria-label="閉じる">${ic('close')}</button></div><section class="comments" id="comments"></section>`);
      $('#dlg').classList.add('tall'); $('#dlg').addEventListener('close', () => $('#dlg').classList.remove('tall'), { once: true });
      loadComments(v);
    }
  };
}

/* ================= チャンネル ================= */
async function pageChannel(key, q) {
  const tab = q.get('tab') || 'videos', sort = q.get('sort') || 'new';
  const d = await api(`/channels/${encodeURIComponent(key)}?sort=${sort}`), c = d.channel;
  W = { channel: c };
  document.title = c.name + ' - ' + me.site;
  const tabs = [['videos', '動画'], ['shorts', 'ショート'], ['playlists', '再生リスト'], ['about', '概要']];
  const base = '/channel/' + encodeURIComponent(key);
  let body;
  if (tab === 'shorts') body = d.shorts.length ? `<div class="sgrid">${d.shorts.map(shortCard).join('')}</div>` : `<div class="empty"><strong>ショートはまだないよ</strong></div>`;
  else if (tab === 'playlists') body = d.playlists.length ? `<div class="grid">${d.playlists.map(plCard).join('')}</div>` : `<div class="empty"><strong>公開している再生リストはないよ</strong></div>`;
  else if (tab === 'about') body = `<div class="about"><h3>説明</h3><p>${c.desc ? rich(c.desc) : '<span class="muted">まだ説明がないよ</span>'}</p><h3>チャンネルの詳細</h3><ul><li>${dateJa(c.since)} にはじめた</li><li>${num(c.subscribers)}人が登録</li><li>動画 ${c.videoCount}本</li><li>${views(c.totalViews)}</li></ul></div>`;
  else body = `<div class="chips">${[['new', '新しい順'], ['popular', '人気の動画'], ['old', '古い順']].map(([k, t]) => `<a class="chip ${sort === k ? 'on' : ''}" href="${base}?sort=${k}" data-link>${t}</a>`).join('')}</div>` +
    (d.videos.length ? `<div class="grid">${d.videos.map(v => card(v, { noAvatar: true })).join('')}</div>` : `<div class="empty"><strong>動画はまだないよ</strong></div>`);
  return `<div class="banner" style="--bc:${esc(c.color || colorOf(c.key))}"></div>
    <div class="chhead">${avatar(c, 'av xl')}<div class="chinfo"><h1>${esc(c.name)}</h1>
      <p>${num(c.subscribers)}人が登録 ・ 動画 ${c.videoCount}本</p>${c.desc ? `<p class="cdesc">${esc(c.desc.split('\n')[0])}</p>` : ''}
      <div class="row">${c.self ? `<button class="btn" id="chEdit">${ic('edit')}チャンネルを編集</button><a class="btn" href="/studio" data-link>${ic('studio')}動画を管理</a>`
        : `<button class="btn ${c.subscribed ? '' : 'main'}" id="subBtn" data-key="${esc(c.key)}" data-on="${c.subscribed ? 1 : 0}">${c.subscribed ? ic('bell') + '登録済み' : 'チャンネル登録'}</button>`}</div></div></div>
    <nav class="tabs">${tabs.map(([k, t]) => `<a href="${base}${k === 'videos' ? '' : '?tab=' + k}" data-link class="${tab === k ? 'on' : ''}">${t}</a>`).join('')}</nav>
    <div class="tabbody">${body}</div>`;
}
function bindChannel() {
  const sb = $('#subBtn'); if (sb) sb.onclick = () => subscribe(sb, () => route());
  const ce = $('#chEdit');
  if (ce) ce.onclick = () => {
    const c = W.channel;
    const d = dialog(`<h2>チャンネルを編集</h2><form id="chForm"><label for="chN">チャンネル名</label><input class="in" id="chN" maxlength="40" value="${esc(c.name)}">
      <label for="chD">説明</label><textarea id="chD" maxlength="1000">${esc(c.desc)}</textarea>
      <label for="chC">バナーの色</label><input type="color" id="chC" value="${esc(c.color || colorOf(c.key))}">
      <div class="acts"><button type="button" class="btn" data-close>キャンセル</button><button class="btn main">保存</button></div></form>`);
    $('#chForm').onsubmit = async e => { e.preventDefault(); try { await api('/channel', { method: 'PATCH', body: { name: $('#chN').value, desc: $('#chD').value, color: $('#chC').value } }); d.close(); await refreshMe(); route(); toast('保存しました'); } catch (er) { toast(er.message); } };
  };
}
function plCard(p) {
  return `<a class="card plcard" href="${p.first ? '/watch/' + esc(p.first) + '?list=' + esc(p.id) : '/playlist/' + esc(p.id)}" data-link><span class="thumb stack" style="background:${colorOf(p.name)}">${p.thumb ? `<img src="${esc(p.thumb)}" alt="" loading="lazy">` : ''}<span class="tag">${ic('list')}${p.count}本</span></span>
    <span class="meta"><span><h3>${esc(p.name)}</h3><p>${esc(p.owner.name)} ・ ${p.vis === 'public' ? '公開' : '非公開'}<br><span class="lnk" data-href="/playlist/${esc(p.id)}">再生リストの全体を見る</span></p></span></span></a>`;
}

/* ================= 登録チャンネル・マイページ・履歴・再生リスト ================= */
async function pageSubs() {
  const d = await api('/subscriptions');
  if (!d.channels.length) return `<div class="empty"><strong>まだどのチャンネルも登録してないよ</strong>好きなチャンネルで「チャンネル登録」を押すと、新しい動画がここに並ぶ</div>`;
  return `<div class="subrow">${d.channels.map(c => `<a href="/channel/${esc(c.key)}" data-link class="subc">${avatar(c, 'av lg')}<span>${esc(c.name)}</span></a>`).join('')}</div>
    <h2 class="sec">最新</h2>${d.videos.length ? `<div class="grid">${d.videos.map(v => card(v)).join('')}</div>` : `<div class="empty small">登録したチャンネルの動画はまだないよ</div>`}`;
}
async function pageYou() {
  const [h, pl] = await Promise.all([api('/history'), api('/playlists')]);
  const lib = [{ id: 'WL', name: '後で見る', count: pl.wl.count, icon: 'clock' }, { id: 'LL', name: '高く評価した動画', count: pl.liked, icon: 'like' }];
  return `<div class="youhead">${avatar(me.channel, 'av xl')}<div><h1>${esc(me.channel.name)}</h1><p class="muted">${esc(me.user.email)} ・ <a href="/channel/${esc(me.channel.key)}" data-link class="lnk">チャンネルを表示</a></p>
    <div class="row"><a class="btn" href="/studio" data-link>${ic('studio')}スタジオ</a>${me.admin && me.auth !== 'tailscale' ? `<a class="btn" href="/members" data-link>${ic('you')}メンバー管理</a>` : ''}${me.auth !== 'tailscale' ? `<button class="btn" id="logout2">ログアウト</button>` : ''}</div></div></div>
    <div class="secrow"><h2>${ic('history')}履歴</h2><a class="btn" href="/feed/history" data-link>すべて表示</a></div>
    ${h.items.length ? `<div class="hrow">${h.items.slice(0, 12).map(x => card(x.video)).join('')}</div>` : `<p class="muted">${h.paused ? '履歴の記録を止めてるよ' : 'まだ何も見てないよ'}</p>`}
    <div class="secrow"><h2>${ic('list')}再生リスト</h2><button class="btn" id="newPl">${ic('plus')}新しく作る</button></div>
    <div class="grid">${lib.map(x => `<a class="card plcard" href="/playlist/${x.id}" data-link><span class="thumb stack lib">${ic(x.icon)}<span class="tag">${x.count}本</span></span><span class="meta"><span><h3>${x.name}</h3><p>非公開</p></span></span></a>`).join('')}${pl.playlists.map(plCard).join('')}</div>
    <div class="usagebox wide">${usageBar()}</div>`;
}
function bindYou() {
  const lo = $('#logout2'); if (lo) lo.onclick = async () => { await fetch('/auth/logout', { method: 'POST' }); location.href = '/login'; };
  $('#newPl').onclick = () => {
    const d = dialog(`<h2>新しい再生リスト</h2><form id="npf"><label for="npn">名前</label><input class="in" id="npn" maxlength="80" required><label for="npv">公開設定</label><select class="in sel" id="npv"><option value="private">非公開（自分だけ）</option><option value="public">公開（チャンネルに出る）</option></select><div class="acts"><button type="button" class="btn" data-close>キャンセル</button><button class="btn main">作成</button></div></form>`);
    $('#npf').onsubmit = async e => { e.preventDefault(); try { const r = await api('/playlists', { method: 'POST', body: { name: $('#npn').value, vis: $('#npv').value } }); d.close(); go('/playlist/' + r.playlist.id); } catch (er) { toast(er.message); } };
  };
}
async function pageHistory() {
  const h = await api('/history');
  W = { paused: h.paused };
  return `<div class="hwrap"><div><h1 class="ptitle">再生履歴</h1>
    ${h.items.length ? `<div class="vlist">${h.items.map(x => `<div class="hday">${dateJa(x.at)}</div>` + row(x.video, { remove: true })).join('')}</div>` : `<div class="empty"><strong>${h.paused ? '履歴の記録を止めてるよ' : '見た動画はここに並ぶ'}</strong></div>`}</div>
    <aside class="hside"><button class="tbtn" id="hClear">${ic('trash')}すべての再生履歴を削除</button><button class="tbtn" id="hPause">${ic(h.paused ? 'play' : 'clock')}${h.paused ? '再生履歴の記録を再開' : '再生履歴の記録を一時停止'}</button></aside></div>`;
}
function bindHistory() {
  // 同じ日付の見出しは最初の1回だけ
  const seen = new Set(); $$('.hday').forEach(d => { if (seen.has(d.textContent)) d.remove(); else seen.add(d.textContent); });
  $('#main').onclick = async e => { const b = e.target.closest('[data-rm]'); if (!b) return; e.preventDefault(); try { await api('/history/' + b.dataset.rm, { method: 'DELETE' }); b.closest('.vrow').remove(); toast('履歴から削除しました'); } catch (er) { toast(er.message); } };
  $('#hClear').onclick = async () => { if (await confirmBox('すべての再生履歴を削除する？', '続きから再生の位置も消えるよ。', '削除する')) { await api('/history', { method: 'DELETE' }); route(); } };
  $('#hPause').onclick = async () => { await api('/history/pause', { method: 'POST', body: { on: !W.paused } }); await refreshMe(); route(); };
}
async function pagePlaylist(pid) {
  const d = await api('/playlists/' + encodeURIComponent(pid)), p = d.playlist;
  W = { pl: d, pid };
  document.title = p.name + ' - ' + me.site;
  const first = d.videos[0];
  return `<div class="plpage"><div class="plhero" style="--bc:${colorOf(p.name)}">${first ? thumb(first) : `<span class="thumb lib">${ic('list')}</span>`}
    <h1>${esc(p.name)}</h1><p>${esc(p.owner.name)}</p><p class="muted">${p.count}本 ・ ${views(p.views)} ・ ${p.special ? '非公開' : p.vis === 'public' ? '公開' : '非公開'}</p>
    <div class="row">${first ? `<a class="btn main" href="/watch/${esc(first.id)}?list=${esc(pid)}" data-link>${icf('play')}すべて再生</a><button class="btn" id="shuf">${ic('shuffle')}シャッフル</button>` : ''}
      ${p.mine && !p.special ? `<button class="ibtn" id="plMore" aria-label="その他">${ic('dots')}</button>` : ''}</div></div>
    <div class="vlist">${d.videos.length ? d.videos.map((v, i) => row(v, { index: i + 1, list: pid, remove: p.mine })).join('') : `<div class="empty"><strong>この再生リストには動画がないよ</strong>動画の「保存」から追加できる</div>`}</div></div>`;
}
function bindPlaylist() {
  const { pl, pid } = W;
  const sh = $('#shuf'); if (sh) sh.onclick = () => { const v = pl.videos[Math.floor(Math.random() * pl.videos.length)]; go('/watch/' + v.id + '?list=' + pid); };
  $('#main').onclick = async e => {
    const b = e.target.closest('[data-rm]'); if (!b) return; e.preventDefault();
    try {
      if (pid === 'WL') await api('/wl/' + b.dataset.rm, { method: 'POST', body: { on: false } });
      else if (pid === 'LL') await api(`/videos/${b.dataset.rm}/vote`, { method: 'POST', body: { v: 0 } });
      else await api(`/playlists/${pid}/items`, { method: 'POST', body: { video: b.dataset.rm, on: false } });
      b.closest('.vrow').remove(); toast('外しました');
    } catch (er) { toast(er.message); }
  };
  const m = $('#plMore');
  if (m) m.onclick = e => { e.stopPropagation(); popMenu(m, [
    { text: '名前を変える', icon: 'edit', fn: () => {
      const d = dialog(`<h2>再生リストを編集</h2><form id="pf"><label for="pn">名前</label><input class="in" id="pn" maxlength="80" value="${esc(pl.playlist.name)}"><label for="pv">公開設定</label><select class="in sel" id="pv"><option value="private" ${pl.playlist.vis !== 'public' ? 'selected' : ''}>非公開</option><option value="public" ${pl.playlist.vis === 'public' ? 'selected' : ''}>公開</option></select><div class="acts"><button type="button" class="btn" data-close>キャンセル</button><button class="btn main">保存</button></div></form>`);
      $('#pf').onsubmit = async ev => { ev.preventDefault(); await api('/playlists/' + pid, { method: 'PATCH', body: { name: $('#pn').value, vis: $('#pv').value } }); d.close(); route(); };
    } },
    { text: '再生リストを削除', icon: 'trash', danger: true, fn: async () => { if (await confirmBox('再生リストを削除する？', '中の動画は消えないよ。', '削除する')) { await api('/playlists/' + pid, { method: 'DELETE' }); go('/you'); } } }
  ]); };
}

/* ================= 検索結果 ================= */
async function pageResults(q) {
  const qs = q.get('q') || '', sort = q.get('sort') || 'relevance', type = q.get('type') || '';
  const d = await api(`/search?q=${encodeURIComponent(qs)}&sort=${sort}${type ? '&type=' + type : ''}`);
  document.title = qs + ' - ' + me.site;
  const link = (k, v) => { const u = new URLSearchParams({ q: qs, sort, type }); u.set(k, v); if (!u.get('type')) u.delete('type'); return '/results?' + u; };
  return `<div class="results"><div class="chips">${[['relevance', '関連度順'], ['new', 'アップロード日'], ['popular', '視聴回数']].map(([k, t]) => `<a class="chip ${sort === k ? 'on' : ''}" href="${link('sort', k)}" data-link>${t}</a>`).join('')}
      <span class="chipsep"></span>${[['', 'すべて'], ['short', 'ショート']].map(([k, t]) => `<a class="chip ${type === k ? 'on' : ''}" href="${link('type', k)}" data-link>${t}</a>`).join('')}</div>
    ${d.channels.map(c => `<a class="chres" href="/channel/${esc(c.key)}" data-link>${avatar(c, 'av xl')}<span><h3>${esc(c.name)}</h3><p>${num(c.subscribers)}人が登録 ・ 動画 ${c.videos}本</p></span></a>`).join('')}
    ${d.videos.length ? `<div class="vlist">${d.videos.map(v => row(v, { desc: true })).join('')}</div>` : `<div class="empty"><strong>「${esc(qs)}」の結果はなかった</strong>別のことばで検索してみて</div>`}</div>`;
}

/* ================= スタジオ ================= */
async function pageStudio() {
  const d = await api('/studio'), t = d.totals;
  return `<div class="studio"><h1 class="ptitle">${ic('studio')}スタジオ</h1>
    <div class="kpis">${[['登録者', d.channel.subscribers], ['総再生回数', t.views], ['この7日の再生', t.week], ['高評価', t.likes], ['コメント', t.comments], ['動画', t.videos]].map(([k, n]) => `<div class="kpi"><small>${k}</small><b>${num(n)}</b></div>`).join('')}</div>
    <div class="usagebox wide">${usageBar()}</div>
    <h2 class="sec">チャンネルのコンテンツ</h2>
    ${d.videos.length ? `<div class="scroll"><table class="stbl"><thead><tr><th>動画</th><th>公開設定</th><th>日付</th><th class="n">視聴回数</th><th class="n">コメント</th><th class="n">高評価</th><th></th></tr></thead><tbody>
      ${d.videos.map(v => `<tr data-id="${esc(v.id)}"><td><a class="stv" href="/watch/${esc(v.id)}" data-link>${thumb(v)}<span><b>${esc(v.title)}</b><small>${esc((v.desc || '').slice(0, 60))}</small><small>${v.short ? 'ショート ・ ' : ''}${v.captions ? '字幕あり ・ ' : ''}${size(v.size)}</small></span></a></td>
        <td><select class="in sel vsel" aria-label="公開設定">${Object.entries(VISL).map(([k, [tx]]) => `<option value="${k}" ${v.visibility === k ? 'selected' : ''}>${tx}</option>`).join('')}</select></td>
        <td class="nw">${dateJa(v.createdAt)}</td><td class="n">${num(v.views)}</td><td class="n">${num(v.comments)}</td>
        <td class="n">${num(v.likes)}<small class="muted"> / 低 ${num(v.dislikes)}</small></td>
        <td><button class="ibtn" data-edit="${esc(v.id)}" aria-label="編集">${ic('edit')}</button></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="empty"><strong>まだ動画を投稿してないよ</strong><a class="btn main" href="/upload" data-link>動画を投稿</a></div>`}</div>`;
}
function bindStudio() {
  $$('.vsel').forEach(s => s.onchange = async () => { try { await api('/videos/' + s.closest('tr').dataset.id, { method: 'PATCH', body: { visibility: s.value } }); toast(`「${VISL[s.value][0]}」にしました`); } catch (e) { toast(e.message); } });
  $$('[data-edit]').forEach(b => b.onclick = () => editDialog(b.dataset.edit, () => route()));
}

/* ================= 投稿 ================= */
const EXT = { mp4: 'video/mp4', m4v: 'video/x-m4v', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', avi: 'video/x-msvideo', '3gp': 'video/3gpp' };
let up = null; // { file, type, url, duration, w, h, thumbBlob }

function pageUpload() {
  return `<div class="form"><h1>動画を投稿</h1>${usageBar()}
    <div id="pick" style="margin-top:16px"><div class="drop" id="drop" tabindex="0" role="button" aria-label="動画ファイルを選ぶ">
      ${ic('upload')}
      <div style="font-weight:600;margin-top:8px">動画ファイルを選ぶ</div><p>ここにドラッグ＆ドロップでもOK<br><span style="white-space:nowrap">1本 ${size(Math.min(me.maxUpload, Math.max(0, me.usage.limit - me.usage.used)))} まで</span> ・ 縦長で60秒以下ならショートになる</p></div>
      <input type="file" id="file" accept="video/*" hidden></div>
    <form id="upForm" hidden><div class="up">
      <div><div class="player pvbox" id="pvbox"><video id="pv" ${LG ? '' : 'controls'} playsinline muted></video>${playerHTML()}</div>
        <div class="thumbpick"><canvas id="tc" width="640" height="360"></canvas><div><button type="button" class="btn" id="tBtn">今の場面をサムネにする</button><p class="hint" id="fInfo"></p></div></div></div>
      <div><label for="uT">タイトル</label><input class="in" id="uT" maxlength="100" required>
        <label for="uD">説明（なくてもOK。「0:00 はじめ」のように書くとチャプターになる）</label><textarea id="uD" maxlength="5000"></textarea>
        <label for="uV">公開設定</label><select class="in sel" id="uV"><option value="public">公開（みんなの一覧に出る）</option><option value="unlisted">限定公開（リンクを知ってる人だけ）</option><option value="private">非公開（自分だけ）</option></select>
        <p class="err" id="uErr"></p>
        <div class="prog" id="prog" hidden><div class="usage" id="pTxt">アップロード中…</div><div class="bar"><i id="pBar" style="width:0%"></i></div><p class="hint" id="pHint">終わるまでこの画面を開いたままにしてね。通信が切れても自動でやり直すよ</p></div>
        <div class="acts"><button type="button" class="btn" id="uNo">やめる</button><button class="btn main" id="uGo">投稿する</button></div></div>
    </div></form></div>`;
}
function bindUpload() {
  const drop = $('#drop'), input = $('#file');
  drop.onclick = () => input.click();
  drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } };
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) choose(e.dataTransfer.files[0]); };
  input.onchange = () => input.files[0] && choose(input.files[0]);
  $('#uNo').onclick = () => { cleanup(); go('/upload'); };
  $('#tBtn').onclick = () => grab();
  $('#upForm').onsubmit = e => { e.preventDefault(); send(); };
  onLeave(() => { if (up && !up.sending) cleanup(); });
}
function cleanup() { if (up?.url) URL.revokeObjectURL(up.url); up = null; }
function choose(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const type = file.type && file.type.startsWith('video/') ? file.type : EXT[ext];
  if (!type) return toast('動画ファイルを選んでね');
  if (file.size > me.maxUpload) return toast(`大きすぎる（1本 ${size(me.maxUpload)} まで）`);
  if (file.size > me.usage.limit - me.usage.used) return toast(`保存容量が足りない（残り ${size(Math.max(0, me.usage.limit - me.usage.used))}）。古い動画を消してね`);
  cleanup();
  up = { file, type, url: URL.createObjectURL(file), duration: 0, w: 0, h: 0, thumbBlob: null };
  $('#pick').hidden = true; $('#upForm').hidden = false;
  $('#uT').value = file.name.replace(/\.[^.]+$/, '').slice(0, 100);
  $('#fInfo').textContent = `${file.name}（${size(file.size)}）`;
  const pv = $('#pv');
  pv.src = up.url;
  if (LG && !pv._ui) { pv._ui = 1; playerUI($('#pvbox'), pv); }
  pv.onloadedmetadata = () => {
    up.duration = Math.round(pv.duration) || 0; up.w = pv.videoWidth; up.h = pv.videoHeight;
    const c = $('#tc'); // 縦の動画はサムネも縦にする
    if (up.h > up.w) { c.width = 360; c.height = 640; c.style.aspectRatio = '9/16'; c.style.width = '68px'; }
    if (up.duration && up.duration <= 60 && up.h > up.w) $('#fInfo').textContent += ' ・ ショートとして投稿されるよ';
    pv.currentTime = Math.min(1, (pv.duration || 0) / 10);
  };
  pv.onseeked = () => { if (!up.thumbBlob) grab(); };
  pv.onerror = () => { $('#fInfo').textContent += ' ・ このブラウザではプレビューできない形式。投稿はできるけど、見られない人がいるかも'; $('#tBtn').disabled = true; };
}
function grab() {
  const pv = $('#pv'), c = $('#tc'), x = c.getContext('2d');
  if (!pv.videoWidth) return;
  const r = Math.min(c.width / pv.videoWidth, c.height / pv.videoHeight), w = pv.videoWidth * r, h = pv.videoHeight * r;
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(pv, (c.width - w) / 2, (c.height - h) / 2, w, h);
  c.toBlob(b => { if (b && up) up.thumbBlob = b; }, 'image/jpeg', 0.82);
}
function put(url, body, type, onProg) {
  return new Promise((ok, ng) => {
    const x = new XMLHttpRequest();
    x.open('PUT', url);
    if (type) x.setRequestHeader('Content-Type', type);
    if (onProg) x.upload.onprogress = e => e.lengthComputable && onProg(e.loaded);
    x.onload = () => x.status >= 200 && x.status < 300 ? ok() : ng(Object.assign(new Error('保存先への送信に失敗した（' + x.status + '）'), { status: x.status }));
    x.onerror = () => ng(new Error('通信が切れた'));
    x.ontimeout = () => ng(new Error('時間切れ'));
    x.timeout = 10 * 60e3;
    x.send(body);
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmtTime = s => s >= 3600 ? `${Math.floor(s / 3600)}時間${Math.round(s % 3600 / 60)}分` : s >= 60 ? `${Math.round(s / 60)}分` : `${Math.max(1, Math.round(s))}秒`;
// 大きい動画を小さく分けて、3本ずつ並行で送る。失敗したかたまりだけ自動でやり直す
async function sendParts(t, file, onProg) {
  const loaded = new Array(t.parts + 1).fill(0), urls = {};
  const report = () => onProg(loaded.reduce((a, b) => a + b, 0));
  let next = 1;
  async function urlFor(n) {
    if (!urls[n]) {
      const nums = []; for (let i = n; i <= Math.min(t.parts, n + 19); i++) if (!urls[i]) nums.push(i);
      Object.assign(urls, (await api(`/uploads/${t.id}/parts`, { method: 'POST', body: { numbers: nums } })).urls);
    }
    return urls[n];
  }
  async function worker() {
    while (next <= t.parts) {
      const n = next++, start = (n - 1) * t.partSize, blob = file.slice(start, Math.min(file.size, start + t.partSize));
      for (let tries = 0; ; tries++) {
        try {
          await put(await urlFor(n), blob, '', b => { loaded[n] = b; report(); });
          loaded[n] = blob.size; report();
          if (tries && $('#pHint')) $('#pHint').textContent = '終わるまでこの画面を開いたままにしてね。通信が切れても自動でやり直すよ';
          break;
        } catch (e) {
          loaded[n] = 0; report();
          if (e.status === 403) delete urls[n]; // URLの期限切れ→取り直す
          if (tries >= 7) throw new Error('通信が何度も切れた。電波のいいところでもう一回試してね');
          if ($('#pHint')) $('#pHint').textContent = '通信が不安定…自動でやり直してる';
          await sleep(Math.min(30e3, 1500 * 2 ** tries));
        }
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
}
async function send() {
  if (!up) return;
  up.sending = true;
  const btn = $('#uGo'); btn.disabled = true; $('#uNo').disabled = true; $('#uErr').textContent = '';
  $('#prog').hidden = false;
  const leave = e => { e.preventDefault(); e.returnValue = ''; };
  addEventListener('beforeunload', leave);
  let lock = null, t = null;
  try { lock = await navigator.wakeLock?.request('screen'); } catch (e) {}
  try {
    t = await api('/uploads', { method: 'POST', body: { size: up.file.size, type: up.type } });
    const total = up.file.size, t0 = Date.now();
    await sendParts(t, up.file, done => {
      const p = done / total, sec = (Date.now() - t0) / 1000, rate = done / Math.max(sec, 0.1);
      if (!$('#pBar')) return;
      $('#pBar').style.width = (p * 100).toFixed(1) + '%';
      $('#pTxt').textContent = `アップロード中… ${Math.floor(p * 100)}%（${size(done)} / ${size(total)}）` + (sec > 3 && rate > 0 && p < 1 ? ` ・ あと約${fmtTime((total - done) / rate)}` : '');
    });
    $('#pTxt').textContent = '仕上げ中…';
    if (up.thumbBlob) await put(t.thumbUrl, up.thumbBlob, 'image/jpeg').catch(() => {});
    const r = await api(`/uploads/${t.id}/complete`, { method: 'POST', body: { title: $('#uT').value, desc: $('#uD').value, duration: up.duration, width: up.w, height: up.h, visibility: $('#uV').value } });
    removeEventListener('beforeunload', leave);
    cleanup(); await refreshMe();
    go((r.video.short ? '/shorts/' : '/watch/') + r.video.id); toast('投稿しました！');
  } catch (e) {
    removeEventListener('beforeunload', leave);
    if (t) api(`/uploads/${t.id}/abort`, { method: 'POST', body: {} }).catch(() => {});
    if (up) up.sending = false;
    $('#uErr').textContent = e.message; btn.disabled = false; $('#uNo').disabled = false; $('#prog').hidden = true;
  } finally {
    try { await lock?.release(); } catch (e) {}
  }
}

/* ================= メンバー管理 ================= */
function pageMembers() {
  if (me.auth === 'tailscale') return `<div class="form"><div class="empty"><strong>メンバーはTailscaleで管理してるよ</strong>このPCを共有した人だけが入れる</div></div>`;
  if (!me.admin) return `<div class="form"><div class="empty"><strong>管理者だけ使えるページ</strong></div></div>`;
  return `<div class="form"><h1>メンバー管理</h1>
    <p class="hint">ここに追加したGoogleアカウントのメールアドレスの人だけがログインできる。外すとすぐ入れなくなる。</p>
    <form class="addrow" id="mForm"><input class="in" id="mIn" type="email" placeholder="friend@gmail.com" required aria-label="メールアドレス"><button class="btn main">追加</button></form>
    <p class="err" id="mErr"></p><div class="list" id="mList"></div></div>`;
}
function drawMembers(d) {
  $('#mList').innerHTML = d.admins.map(e => `<div><span>${esc(e)}</span><span class="badge" style="flex:none">管理者</span></div>`).join('') +
    d.members.filter(e => !d.admins.includes(e)).map(e => `<div><span>${esc(e)}</span><button class="btn" data-rm="${esc(e)}">外す</button></div>`).join('');
  $$('[data-rm]', $('#mList')).forEach(b => b.onclick = async () => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'もう一回押すと外す'; return; }
    try { drawMembers(await api('/members/' + encodeURIComponent(b.dataset.rm), { method: 'DELETE' })); } catch (e) { $('#mErr').textContent = e.message; }
  });
}
async function bindMembers() {
  if (!me.admin || me.auth === 'tailscale') return;
  drawMembers(await api('/members'));
  $('#mForm').onsubmit = async e => {
    e.preventDefault(); $('#mErr').textContent = '';
    try { drawMembers(await api('/members', { method: 'POST', body: { email: $('#mIn').value } })); $('#mIn').value = ''; toast('追加しました'); }
    catch (er) { $('#mErr').textContent = er.message; }
  };
}

/* ================= ルーター ================= */
const busy = () => { if (up?.sending) { toast('アップロード中は別のページに移れない。終わるまで待ってね'); return true; } return false; };
function go(path) { if (busy()) { syncNav(); return; } history.pushState(null, '', path); route(); }
async function refreshMe() { me = await api('/me'); }
let routing = 0;
async function route() {
  const my = ++routing;
  // 開いているメニューは、閉じる動きが終わってから画面を入れ替える
  const closing = Promise.race([Promise.all(['#menu', '#npanel'].map(id => hidePanel($(id)))), new Promise(ok => setTimeout(ok, 600))]);
  cleanupFns.splice(0).forEach(fn => { try { fn(); } catch (e) {} });
  $$('.pop').forEach(x => x._close ? x._close() : x.remove());
  if ($('#dlg').open) $('#dlg').close();
  document.body.classList.remove('navopen', 'searching');
  const p = location.pathname, q = new URLSearchParams(location.search), app = $('#app');
  let m, html, after = () => {}, opt = {};
  document.title = me.site;
  try {
    if ((m = p.match(/^\/watch\/([\w-]{1,20})$/))) { html = await pageWatch(m[1], q); after = () => bindWatch(m[1], q); opt = { full: true }; }
    else if ((m = p.match(/^\/shorts(?:\/([\w-]{1,20}))?$/))) { html = await pageShorts(m[1]); after = bindShorts; opt = { cls: 'noscroll' }; }
    else if ((m = p.match(/^\/channel\/([\w-]{1,20})$/))) { html = await pageChannel(m[1], q); after = bindChannel; opt = { cls: 'flush' }; }
    else if ((m = p.match(/^\/playlist\/([\w-]{1,20})$/))) { html = await pagePlaylist(m[1]); after = bindPlaylist; }
    else if (p === '/feed/subscriptions') html = await pageSubs();
    else if (p === '/feed/history') { html = await pageHistory(); after = bindHistory; }
    else if (p === '/you') { html = await pageYou(); after = bindYou; }
    else if (p === '/results') html = await pageResults(q);
    else if (p === '/studio') { html = await pageStudio(); after = bindStudio; }
    else if (p === '/upload') { html = pageUpload(); after = bindUpload; }
    else if (p === '/members') { html = pageMembers(); after = bindMembers; }
    else html = await pageHome(q);
  } catch (e) {
    html = `<div class="empty"><strong>${esc(e.message)}</strong><a class="btn" href="/" data-link>ホームへ</a></div>`;
  }
  await closing;
  if (my !== routing) return; // 途中で別のページに移った
  app.innerHTML = shell(html, opt);
  document.body.dataset.page = p.split('/')[1] || 'home';
  bindShell();
  try { await after(); } catch (e) { console.error(e); toast(e.message); }
  if (!history.state?.keep) window.scrollTo(0, 0);
}
document.addEventListener('click', e => {
  if (!LG) { const menu = $('#menu'); if (menu && !menu.hidden && !menu.contains(e.target) && !e.target.closest('#meBtn')) hidePanel(menu);
    const np = $('#npanel'); if (np && !np.hidden && !np.contains(e.target) && !e.target.closest('#bell')) hidePanel(np); }
  if (e.target.closest('#menu a, #npanel a')) hidePanel(e.target.closest('#menu, #npanel'));
  const inner = e.target.closest('[data-href]'); // カードの中のチャンネル名など
  if (inner) { e.preventDefault(); e.stopPropagation(); go(inner.dataset.href); return; }
  const a = e.target.closest('a[data-link]');
  if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) { e.preventDefault(); go(a.getAttribute('href')); }
});
addEventListener('popstate', () => { if (busy()) { history.pushState(null, '', '/upload'); return; } route(); });

navigator.serviceWorker?.register('/sw.js').catch(() => {}); // サーバーが寝てる時の待ち画面
refreshMe().then(route).catch(e => { $('#app').innerHTML = `<div class="empty"><strong>${esc(e.message)}</strong></div>`; });
}
