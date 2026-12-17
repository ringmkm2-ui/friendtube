'use strict';
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COLORS = ['#e53935', '#8e24aa', '#3949ab', '#00897b', '#f4511e', '#6d4c41', '#039be5', '#7cb342'];
const colorOf = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) | 0; return COLORS[Math.abs(h) % COLORS.length]; };
const logo = `<svg class="lg" viewBox="0 0 32 22" aria-hidden="true"><rect width="32" height="22" rx="6" fill="#ff2d2d"/><path d="M13 6.5v9l7.5-4.5z" fill="#fff"/></svg>`;

let me = null, list = null, query = '', who = '';

async function api(path, opt = {}) {
  const r = await fetch('/api' + path, {
    method: opt.method || 'GET',
    headers: opt.body ? { 'Content-Type': 'application/json' } : {},
    body: opt.body ? JSON.stringify(opt.body) : undefined
  });
  if (r.status === 401) { location.href = '/login'; throw new Error('ログインしてね'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'エラーが起きた');
  return j;
}

/* ---------- 表示用 ---------- */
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
  if (!sec) return '';
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
}
const size = b => { const g = b / 1024 ** 3, m = b / 1024 ** 2; const f = n => String(+n.toFixed(n < 10 ? 1 : 0)); return g >= 1 ? f(g) + ' GB' : f(Math.max(0.1, m)) + ' MB'; };
const dateJa = iso => { const d = new Date(iso); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };
const views = n => n + '回視聴';
function avatar(by, cls = 'av') {
  return `<div class="${cls}" style="background:${colorOf(by.key || by.name)}">${by.picture ? `<img src="${esc(by.picture)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}${by.picture ? '' : esc((by.name || '?').slice(0, 1))}</div>`;
}
function thumb(v) {
  return `<div class="thumb" style="background:${colorOf(v.title)}">${v.thumb ? `<img src="${esc(v.thumb)}" alt="" loading="lazy" onerror="this.remove()">` : `<div class="fb">${esc((v.title || '?').slice(0, 1))}</div>`}${v.duration ? `<span class="tag">${dur(v.duration)}</span>` : ''}</div>`;
}
function usageBar() {
  const { used, limit } = me.usage, pct = Math.min(100, used / limit * 100);
  return `<div class="usage">保存容量 ${size(used)} / ${size(limit)}<div class="bar ${pct > 95 ? 'full' : pct > 80 ? 'warn' : ''}"><i style="width:${pct.toFixed(1)}%"></i></div></div>`;
}
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 3000); }

function header() {
  return (me.preview ? `<div class="pvbar pad">プレビュー版：サーバーが再起動するとアップした動画は消えるよ</div>` : '') + `<header class="pad">
    <a class="logo" href="/" data-link aria-label="ホーム">${logo}<span>${esc(me.site)}</span></a>
    <form class="search" id="sForm" role="search"><input id="sIn" type="search" placeholder="検索" value="${esc(query)}" aria-label="検索"><button aria-label="検索"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg></button></form>
    <div class="hright">
      <a class="btn upl" href="/upload" data-link aria-label="投稿"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg><span>投稿</span></a>
      <button class="me" id="meBtn" aria-label="メニュー">${avatar({ name: me.user.name, picture: me.user.picture, key: me.user.email }, 'av')}</button>
    </div>
  </header>
  <div class="menu" id="menu" hidden>
    <div class="who"><b>${esc(me.user.name)}</b><span>${esc(me.user.email)}</span>${usageBar()}</div>
    ${me.admin && me.auth !== 'tailscale' ? `<a href="/members" data-link>メンバー管理</a>` : ''}
    ${me.auth !== 'tailscale' ? `<button id="logout">ログアウト</button>` : ''}
  </div>`;
}

/* ---------- 画面 ---------- */
async function loadList(force) { if (!list || force) list = (await api('/videos')).videos; return list; }

async function home() {
  const all = await loadList(true);
  const people = [...new Map(all.map(v => [v.by.key, v.by.name])).entries()];
  const q = query.toLowerCase();
  const shown = all.filter(v => (!who || v.by.key === who) && (!q || (v.title + ' ' + v.desc + ' ' + v.by.name).toLowerCase().includes(q)));
  const chips = `<button class="chip ${!who ? 'on' : ''}" data-who="">すべて</button>` +
    people.map(([k, n]) => `<button class="chip ${who === k ? 'on' : ''}" data-who="${esc(k)}">${esc(n)}</button>`).join('');
  const cards = shown.map(v => `<a class="card" href="/watch/${esc(v.id)}" data-link>${thumb(v)}
      <div class="meta">${avatar(v.by)}<div><h3>${esc(v.title)}</h3><p>${esc(v.by.name)} ・ ${views(v.views)} ・ ${ago(v.createdAt)}</p></div></div></a>`).join('');
  return header() + `<main class="pad">${all.length ? `<div class="chips">${chips}</div>` : ''}` +
    (shown.length ? `<div class="grid">${cards}</div>` : all.length
      ? `<div class="empty"><strong>見つからなかった</strong>別のことばで検索してみて</div>`
      : `<div class="empty"><strong>まだ動画がないよ</strong>最初の1本を投稿してみよう<br><a class="btn main" href="/upload" data-link>動画を投稿</a></div>`) + `</main>`;
}

async function watch(id) {
  const [{ video: v }, all] = await Promise.all([api('/videos/' + encodeURIComponent(id) + '?view=1'), loadList()]);
  const next = all.filter(x => x.id !== id);
  return header() + `<main class="watch pad">
    <div>
      <div class="player"><video id="vid" src="${esc(v.src)}" controls playsinline preload="metadata" ${v.thumb ? `poster="${esc(v.thumb)}"` : ''}></video></div>
      <p class="err" id="playErr" hidden>このブラウザでは再生できない形式みたい。別のブラウザ（Safariなど）で開くか、投稿した人に「互換性優先」で撮り直してもらってね。</p>
      <div class="info">
        <h1>${esc(v.title)}</h1>
        <div class="row">${avatar(v.by)}<span class="name">${esc(v.by.name)}</span><span class="sp"></span>
          ${v.canEdit ? `<button class="btn" id="editBtn">編集</button><button class="btn" id="delBtn">削除</button>` : ''}</div>
        <div class="desc"><b>${views(v.views)} ・ ${dateJa(v.createdAt)}</b>${esc(v.desc || '説明はありません')}</div>
      </div>
    </div>
    <aside class="side">${next.map(x => `<a class="mini" href="/watch/${esc(x.id)}" data-link>${thumb(x)}<div><h4>${esc(x.title)}</h4><p>${esc(x.by.name)}<br>${views(x.views)} ・ ${ago(x.createdAt)}</p></div></a>`).join('') || '<p class="hint">ほかの動画はまだないよ</p>'}</aside>
  </main>`;
}
function bindWatch(id) {
  const vid = $('#vid');
  vid.addEventListener('error', () => { $('#playErr').hidden = false; });
  $('#editBtn')?.addEventListener('click', async () => {
    const v = (await api('/videos/' + id)).video;
    const d = $('#dlg');
    d.innerHTML = `<h2>動画を編集</h2><form id="eForm"><label for="eT">タイトル</label><input class="in" id="eT" maxlength="100" value="${esc(v.title)}">
      <label for="eD">説明</label><textarea id="eD" maxlength="5000">${esc(v.desc)}</textarea><p class="err" id="eErr"></p>
      <div class="acts"><button type="button" class="btn" id="eNo">キャンセル</button><button class="btn main">保存</button></div></form>`;
    d.showModal();
    $('#eNo').onclick = () => d.close();
    $('#eForm').onsubmit = async e => {
      e.preventDefault();
      try { await api('/videos/' + id, { method: 'PATCH', body: { title: $('#eT').value, desc: $('#eD').value } }); d.close(); list = null; route(); toast('保存した'); }
      catch (er) { $('#eErr').textContent = er.message; }
    };
  });
  $('#delBtn')?.addEventListener('click', () => {
    const d = $('#dlg');
    d.innerHTML = `<h2>この動画を削除する？</h2><p class="hint">サイトからも保存先からも完全に消えて、元に戻せないよ。</p><p class="err" id="dErr"></p>
      <div class="acts"><button class="btn" id="dNo">キャンセル</button><button class="btn danger" id="dYes">削除する</button></div>`;
    d.showModal();
    $('#dNo').onclick = () => d.close();
    $('#dYes').onclick = async () => {
      $('#dYes').disabled = true;
      try { await api('/videos/' + id, { method: 'DELETE' }); d.close(); list = null; await refreshMe(); go('/'); toast('削除した'); }
      catch (er) { $('#dErr').textContent = er.message; $('#dYes').disabled = false; }
    };
  });
}

/* ---------- 投稿 ---------- */
const EXT = { mp4: 'video/mp4', m4v: 'video/x-m4v', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', avi: 'video/x-msvideo', '3gp': 'video/3gpp' };
let up = null; // { file, type, url, duration, thumbBlob }

function uploadPage() {
  return header() + `<main class="form pad"><h1>動画を投稿</h1>${usageBar()}
    <div id="pick" style="margin-top:16px"><div class="drop" id="drop" tabindex="0" role="button" aria-label="動画ファイルを選ぶ">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 16V4m0 0-4 4m4-4 4 4"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>
      <div style="font-weight:600;margin-top:8px">動画ファイルを選ぶ</div><p>ここにドラッグ＆ドロップでもOK<br><span style="white-space:nowrap">1本 ${size(Math.min(me.maxUpload, Math.max(0, me.usage.limit - me.usage.used)))} まで</span></p></div>
      <input type="file" id="file" accept="video/*" hidden></div>
    <form id="upForm" hidden><div class="up">
      <div><video id="pv" controls playsinline muted></video>
        <div class="thumbpick"><canvas id="tc" width="640" height="360"></canvas><div><button type="button" class="btn" id="tBtn">今の場面をサムネにする</button><p class="hint" id="fInfo"></p></div></div></div>
      <div><label for="uT">タイトル</label><input class="in" id="uT" maxlength="100" required>
        <label for="uD">説明（なくてもOK）</label><textarea id="uD" maxlength="5000"></textarea>
        <p class="err" id="uErr"></p>
        <div class="prog" id="prog" hidden><div class="usage" id="pTxt">アップロード中…</div><div class="bar"><i id="pBar" style="width:0%"></i></div><p class="hint" id="pHint">終わるまでこの画面を開いたままにしてね。通信が切れても自動でやり直すよ</p></div>
        <div class="acts"><button type="button" class="btn" id="uNo">やめる</button><button class="btn main" id="uGo">投稿する</button></div></div>
    </div></form></main>`;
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
}
function cleanup() { if (up?.url) URL.revokeObjectURL(up.url); up = null; }

function choose(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const type = file.type && file.type.startsWith('video/') ? file.type : EXT[ext];
  if (!type) return toast('動画ファイルを選んでね');
  if (file.size > me.maxUpload) return toast(`大きすぎる（1本 ${size(me.maxUpload)} まで）`);
  if (file.size > me.usage.limit - me.usage.used) return toast(`保存容量が足りない（残り ${size(Math.max(0, me.usage.limit - me.usage.used))}）。古い動画を消してね`);
  cleanup();
  up = { file, type, url: URL.createObjectURL(file), duration: 0, thumbBlob: null };
  $('#pick').hidden = true; $('#upForm').hidden = false;
  $('#uT').value = file.name.replace(/\.[^.]+$/, '').slice(0, 100);
  $('#fInfo').textContent = `${file.name}（${size(file.size)}）`;
  const pv = $('#pv');
  pv.src = up.url;
  pv.onloadedmetadata = () => { up.duration = Math.round(pv.duration) || 0; pv.currentTime = Math.min(1, (pv.duration || 0) / 10); };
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
          if (tries) $('#pHint').textContent = '終わるまでこの画面を開いたままにしてね。通信が切れても自動でやり直すよ';
          break;
        } catch (e) {
          loaded[n] = 0; report();
          if (e.status === 403) delete urls[n]; // URLの期限切れ→取り直す
          if (tries >= 7) throw new Error('通信が何度も切れた。電波のいいところでもう一回試してね');
          $('#pHint').textContent = '通信が不安定…自動でやり直してる';
          await sleep(Math.min(30e3, 1500 * 2 ** tries));
        }
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
}

async function send() {
  if (!up) return;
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
      $('#pBar').style.width = (p * 100).toFixed(1) + '%';
      $('#pTxt').textContent = `アップロード中… ${Math.floor(p * 100)}%（${size(done)} / ${size(total)}）` + (sec > 3 && rate > 0 && p < 1 ? ` ・ あと約${fmtTime((total - done) / rate)}` : '');
    });
    $('#pTxt').textContent = '仕上げ中…';
    if (up.thumbBlob) await put(t.thumbUrl, up.thumbBlob, 'image/jpeg').catch(() => {});
    const r = await api(`/uploads/${t.id}/complete`, { method: 'POST', body: { title: $('#uT').value, desc: $('#uD').value, duration: up.duration } });
    removeEventListener('beforeunload', leave);
    cleanup(); list = null; await refreshMe();
    go('/watch/' + r.video.id); toast('投稿した！');
  } catch (e) {
    removeEventListener('beforeunload', leave);
    if (t) api(`/uploads/${t.id}/abort`, { method: 'POST', body: {} }).catch(() => {});
    $('#uErr').textContent = e.message; btn.disabled = false; $('#uNo').disabled = false; $('#prog').hidden = true;
  } finally {
    try { await lock?.release(); } catch (e) {}
  }
}

/* ---------- メンバー管理 ---------- */
async function membersPage() {
  if (me.auth === 'tailscale') return header() + `<main class="form pad"><div class="empty"><strong>メンバーはTailscaleで管理してるよ</strong>このPCを共有した人だけが入れる</div></main>`;
  if (!me.admin) return header() + `<main class="form pad"><div class="empty"><strong>管理者だけ使えるページ</strong></div></main>`;
  return header() + `<main class="form pad"><h1>メンバー管理</h1>
    <p class="hint">ここに追加したGoogleアカウントのメールアドレスの人だけがログインできる。外すとすぐ入れなくなる。</p>
    <form class="addrow" id="mForm"><input class="in" id="mIn" type="email" placeholder="friend@gmail.com" required aria-label="メールアドレス"><button class="btn main">追加</button></form>
    <p class="err" id="mErr"></p><div class="list" id="mList"></div></main>`;
}
function drawMembers(d) {
  $('#mList').innerHTML = d.admins.map(e => `<div><span>${esc(e)}</span><span class="badge" style="flex:none">管理者</span></div>`).join('') +
    d.members.filter(e => !d.admins.includes(e)).map(e => `<div><span>${esc(e)}</span><button class="btn" data-rm="${esc(e)}">外す</button></div>`).join('');
  $$('[data-rm]').forEach(b => b.onclick = async () => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'もう一回押すと外す'; return; }
    try { drawMembers(await api('/members/' + encodeURIComponent(b.dataset.rm), { method: 'DELETE' })); } catch (e) { $('#mErr').textContent = e.message; }
  });
}
async function bindMembers() {
  if (!me.admin || me.auth === 'tailscale') return;
  drawMembers(await api('/members'));
  $('#mForm').onsubmit = async e => {
    e.preventDefault(); $('#mErr').textContent = '';
    try { drawMembers(await api('/members', { method: 'POST', body: { email: $('#mIn').value } })); $('#mIn').value = ''; toast('追加した'); }
    catch (er) { $('#mErr').textContent = er.message; }
  };
}

/* ---------- ルーター ---------- */
function go(path) { history.pushState(null, '', path); route(); }
async function refreshMe() { me = await api('/me'); }

async function route() {
  const p = location.pathname, app = $('#app');
  if (up && p !== '/upload') cleanup();
  try {
    let html, after;
    const m = p.match(/^\/watch\/([\w-]{1,20})$/);
    if (m) { html = await watch(m[1]); after = () => bindWatch(m[1]); }
    else if (p === '/upload') { html = uploadPage(); after = bindUpload; }
    else if (p === '/members') { html = await membersPage(); after = bindMembers; }
    else { html = await home(); after = () => $$('[data-who]').forEach(b => b.onclick = () => { who = b.dataset.who; route(); }); }
    app.innerHTML = html;
    document.title = me.site;
    bindHeader(); await after();
    window.scrollTo(0, 0);
  } catch (e) {
    app.innerHTML = header() + `<main class="pad"><div class="empty"><strong>${esc(e.message)}</strong><a class="btn" href="/" data-link>ホームへ</a></div></main>`;
    bindHeader();
  }
}
function bindHeader() {
  $('#sForm').onsubmit = e => { e.preventDefault(); query = $('#sIn').value.trim(); location.pathname === '/' ? route() : go('/'); };
  $('#meBtn').onclick = e => { e.stopPropagation(); $('#menu').hidden = !$('#menu').hidden; };
  const lo = $('#logout'); if (lo) lo.onclick = async () => { await fetch('/auth/logout', { method: 'POST' }); location.href = '/login'; };
}
document.addEventListener('click', e => {
  const menu = $('#menu'); if (menu && !menu.hidden && !menu.contains(e.target)) menu.hidden = true;
  const a = e.target.closest('a[data-link]');
  if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
    e.preventDefault();
    if (a.getAttribute('href') === '/' ) { query = ''; who = ''; }
    go(a.getAttribute('href'));
  }
});
addEventListener('popstate', route);

refreshMe().then(route).catch(e => { $('#app').innerHTML = `<div class="empty"><strong>${esc(e.message)}</strong></div>`; });
}
