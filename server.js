// FriendTube — 友達だけが見られる動画サイト
// 動画は Cloudflare R2（S3互換）に保存。ログインは Google、許可したメールの人だけ入れる。
'use strict';
const express = require('express');
const crypto = require('crypto');
const path = require('path');
const {
  S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand,
  DeleteObjectCommand, ListObjectsV2Command
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

/* ---------- 設定 ---------- */
const env = process.env;
const PORT = Number(env.PORT || 3000);
const PUBLIC_URL = (env.PUBLIC_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const SECURE = PUBLIC_URL.startsWith('https://');
const SITE_NAME = env.SITE_NAME || 'FriendTube';
const ADMINS = (env.ADMIN_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const SESSION_SECRET = env.SESSION_SECRET || '';
const LIMIT_BYTES = Math.floor(Number(env.STORAGE_LIMIT_GB || 9.5) * 1024 ** 3);
const MAX_UPLOAD = Math.floor(Number(env.MAX_UPLOAD_MB || 1000) * 1024 ** 2);
const URL_TTL = 6 * 3600; // 再生用URLの有効期限（秒）
const BUCKET = env.R2_BUCKET;
const DEV_LOGIN = env.DEV_LOGIN === '1' && !SECURE; // テスト専用。httpsの本番では絶対に有効にならない
// プレビューモード：R2が未設定ならサーバー内に保存（再起動で消える）。合言葉でログインできる
const LOCAL = !BUCKET;
const PREVIEW_PASSWORD = env.PREVIEW_PASSWORD || '';
const GOOGLE = !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
if (LOCAL && !ADMINS.length) ADMINS.push('preview@friendtube.local');

const missing = ['SESSION_SECRET', 'ADMIN_EMAILS'].filter(k => !env[k] && !(k === 'ADMIN_EMAILS' && LOCAL));
if (!LOCAL) {
  ['R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'].forEach(k => { if (!env[k]) missing.push(k); });
  if (!env.S3_ENDPOINT && !env.R2_ACCOUNT_ID) missing.push('R2_ACCOUNT_ID');
}
if (!GOOGLE && !DEV_LOGIN && !PREVIEW_PASSWORD) missing.push('GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET');
if (missing.length) { console.error('環境変数が足りない: ' + missing.join(', ')); process.exit(1); }
if (SESSION_SECRET.length < 32) { console.error('SESSION_SECRET は32文字以上にしてね'); process.exit(1); }
if (PREVIEW_PASSWORD && PREVIEW_PASSWORD.length < 8) { console.error('PREVIEW_PASSWORD は8文字以上にしてね'); process.exit(1); }

/* ---------- ストレージ ---------- */
const K = {
  video: id => `videos/${id}/video`,
  thumb: id => `videos/${id}/thumb.jpg`,
  meta: id => `meta/videos/${id}.json`,
  members: 'meta/members.json'
};
const fs = require('fs');
const fsp = fs.promises;
let store;

if (!LOCAL) {
  const s3 = new S3Client({
    region: 'auto',
    endpoint: env.S3_ENDPOINT || `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    forcePathStyle: true,
    credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY }
  });
  store = {
    async getJSON(key) {
      try {
        const r = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
        return JSON.parse(await r.Body.transformToString());
      } catch (e) {
        if (e.name === 'NoSuchKey' || e.$metadata?.httpStatusCode === 404) return null;
        throw e;
      }
    },
    putJSON: (key, obj) => s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: JSON.stringify(obj), ContentType: 'application/json' })),
    del: key => s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key })).catch(() => {}),
    async head(key) {
      try { const h = await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key })); return { size: h.ContentLength }; }
      catch (e) { return null; }
    },
    async list(prefix) {
      const out = []; let token;
      do {
        const r = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: prefix, ContinuationToken: token }));
        (r.Contents || []).forEach(o => out.push({ key: o.Key, size: o.Size || 0, time: new Date(o.LastModified).getTime() }));
        token = r.IsTruncated ? r.NextContinuationToken : undefined;
      } while (token);
      return out;
    },
    signGet: (key, type) => getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: key, ResponseContentType: type }), { expiresIn: URL_TTL }),
    signPut: (key, type) => getSignedUrl(s3, new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: type }), { expiresIn: 3600 })
  };
} else {
  const ROOT = path.resolve(env.DATA_DIR || path.join(__dirname, 'data'));
  const file = key => {
    const f = path.resolve(ROOT, key);
    if (!f.startsWith(ROOT + path.sep)) throw new Error('bad key');
    return f;
  };
  const sig = (m, key, e, t) => crypto.createHmac('sha256', SESSION_SECRET).update(`${m}\n${key}\n${e}\n${t}`).digest('base64url');
  const link = (m, key, type, ttl) => {
    const e = Math.floor(Date.now() / 1000) + ttl;
    return `/files/${key}?` + new URLSearchParams({ e, t: type, s: sig(m, key, e, type) });
  };
  store = {
    async getJSON(key) {
      try { return JSON.parse(await fsp.readFile(file(key), 'utf8')); }
      catch (e) { if (e.code === 'ENOENT') return null; throw e; }
    },
    async putJSON(key, obj) {
      await fsp.mkdir(path.dirname(file(key)), { recursive: true });
      const tmp = file(key) + '.tmp'; await fsp.writeFile(tmp, JSON.stringify(obj)); await fsp.rename(tmp, file(key));
    },
    del: key => fsp.rm(file(key), { force: true }).catch(() => {}),
    async head(key) { try { return { size: (await fsp.stat(file(key))).size }; } catch (e) { return null; } },
    async list(prefix) {
      const out = [];
      async function walk(dir) {
        let ents; try { ents = await fsp.readdir(dir, { withFileTypes: true }); } catch (e) { return; }
        for (const d of ents) {
          const f = path.join(dir, d.name);
          if (d.isDirectory()) await walk(f);
          else if (!d.name.endsWith('.tmp')) { const st = await fsp.stat(f); out.push({ key: path.relative(ROOT, f).split(path.sep).join('/'), size: st.size, time: st.mtimeMs }); }
        }
      }
      await walk(path.join(ROOT, prefix));
      return out;
    },
    signGet: async (key, type) => link('GET', key, type, URL_TTL),
    signPut: async (key, type) => link('PUT', key, type, 3600),
    // /files/* の読み書きを受け付ける（署名つきURLだけ通す）
    mount(app) {
      const check = (req, m) => {
        const key = req.params[0], { e, t, s } = req.query;
        if (!key || !e || !t || !s || Number(e) < Date.now() / 1000) return null;
        const good = sig(m, key, e, t);
        if (String(s).length !== good.length || !crypto.timingSafeEqual(Buffer.from(String(s)), Buffer.from(good))) return null;
        try { return { key, type: String(t), path: file(key) }; } catch (er) { return null; }
      };
      app.put('/files/*', async (req, res) => {
        const c = check(req, 'PUT');
        if (!c) return res.status(403).end();
        if ((req.get('content-type') || '') !== c.type) return res.status(400).end();
        const max = c.key.endsWith('thumb.jpg') ? 2 * 1024 ** 2 : MAX_UPLOAD;
        await fsp.mkdir(path.dirname(c.path), { recursive: true });
        const tmp = c.path + '.tmp', out = fs.createWriteStream(tmp);
        let n = 0, over = false;
        req.on('data', ch => { n += ch.length; if (n > max && !over) { over = true; req.unpipe(out); out.destroy(); fsp.rm(tmp, { force: true }); res.status(413).end(); req.resume(); } });
        req.pipe(out);
        out.on('finish', async () => { if (over) return; await fsp.rename(tmp, c.path); res.status(200).end(); });
        out.on('error', () => { if (!res.headersSent) res.status(500).end(); });
      });
      app.get('/files/*', (req, res) => {
        const c = check(req, 'GET');
        if (!c) return res.status(403).end();
        res.set('Content-Type', c.type);
        res.set('Cache-Control', 'private, max-age=3600');
        res.sendFile(c.path, err => { if (err && !res.headersSent) res.status(404).end(); });
      });
    }
  };
}
const { getJSON, putJSON, del, head } = store;
const signGet = (k, t) => store.signGet(k, t), signPut = (k, t) => store.signPut(k, t);

/* ---------- 状態（メモリ上のキャッシュ。正本はR2） ---------- */
const videos = new Map();      // id -> meta
let members = new Set();       // 許可メール
const pending = new Map();     // id -> { email, size, type, expires }
let usage = { bytes: 0, at: 0 };

async function loadState() {
  const m = await getJSON(K.members);
  members = new Set((m?.emails || []).map(s => s.toLowerCase()));
  const metas = await store.list('meta/videos/');
  for (const o of metas) {
    if (!o.key.endsWith('.json')) continue;
    const v = await getJSON(o.key);
    if (v?.id) videos.set(v.id, v);
  }
  await refreshUsage(true);
  console.log(`読み込み完了: 動画${videos.size}本 / メンバー${members.size}人`);
}
const saveMembers = () => putJSON(K.members, { emails: [...members].sort() });

async function refreshUsage(force) {
  if (!force && Date.now() - usage.at < 60e3) return usage.bytes;
  const objs = await store.list('videos/');
  let bytes = 0;
  for (const o of objs) {
    const id = o.key.split('/')[1];
    // メタのない古いファイル（途中で止まったアップロード）は1日たったら掃除
    if (!videos.has(id) && !pending.has(id) && Date.now() - o.time > 864e5) { del(o.key); continue; }
    bytes += o.size;
  }
  usage = { bytes, at: Date.now() };
  return bytes;
}
const reserved = () => [...pending.values()].reduce((a, p) => a + p.size, 0);
setInterval(() => { const now = Date.now(); for (const [id, p] of pending) if (p.expires < now) pending.delete(id); }, 60e3).unref();

const isAdmin = email => ADMINS.includes(email);
const isMember = email => isAdmin(email) || members.has(email);

/* ---------- セッション ---------- */
const hmac = s => crypto.createHmac('sha256', SESSION_SECRET).update(s).digest('base64url');
function makeCookie(user) {
  const body = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + 30 * 864e5 })).toString('base64url');
  return `${body}.${hmac(body)}`;
}
function readCookie(req, name) {
  const c = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(name + '='));
  return c ? decodeURIComponent(c.slice(name.length + 1)) : null;
}
function sessionUser(req) {
  const raw = readCookie(req, 'ft_s');
  if (!raw || !raw.includes('.')) return null;
  const [body, sig] = raw.split('.');
  const good = hmac(body);
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try {
    const u = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (u.exp < Date.now() || !isMember(u.email)) return null; // メンバーから外したら即入れなくなる
    return u;
  } catch (e) { return null; }
}
const cookieOpts = maxAgeSec => `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${SECURE ? '; Secure' : ''}`;

/* ---------- アプリ ---------- */
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'same-origin');
  res.set('X-Frame-Options', 'DENY');
  next();
});
app.use(express.json({ limit: '50kb' }));

const page = (title, body) => `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="stylesheet" href="/app.css"></head><body class="center"><div class="box">${body}</div></body></html>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const logo = `<svg class="lg" viewBox="0 0 32 22" aria-hidden="true"><rect width="32" height="22" rx="6" fill="#ff2d2d"/><path d="M13 6.5v9l7.5-4.5z" fill="#fff"/></svg>`;

app.get('/healthz', (req, res) => res.send('ok'));

app.get('/login', (req, res) => {
  if (sessionUser(req)) return res.redirect('/');
  res.send(page(SITE_NAME, `<div class="brand">${logo}${esc(SITE_NAME)}</div><p class="sub">友達専用の動画サイト</p>
    ${GOOGLE ? `<a class="btn main big" href="/auth/google">Googleでログイン</a>` : ''}
    ${PREVIEW_PASSWORD ? `<form action="/auth/preview" method="post" class="pv"><p class="sub" style="margin:0">プレビュー用</p>
      <input name="name" maxlength="30" placeholder="名前" required autocomplete="nickname"><input name="pw" type="password" placeholder="合言葉" required autocomplete="current-password">
      ${req.query.e ? '<p class="err" style="margin:0">' + (req.query.e === 'wait' ? '間違いが多いので10分待ってね' : '合言葉がちがう') + '</p>' : ''}
      <button class="btn ${GOOGLE ? '' : 'main '}big">入る</button></form>` : ''}
    ${DEV_LOGIN ? `<form action="/auth/dev" class="dev"><input name="email" placeholder="テスト用メール"><button class="btn">テストログイン</button></form>` : ''}`));
});

app.get('/auth/google', (req, res) => {
  const state = crypto.randomBytes(16).toString('base64url');
  res.set('Set-Cookie', `ft_state=${state}; ${cookieOpts(600)}`);
  const q = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: PUBLIC_URL + '/auth/callback',
    response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account'
  });
  res.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + q);
});

app.get('/auth/callback', async (req, res) => {
  const state = readCookie(req, 'ft_state');
  if (!state || state !== req.query.state || !req.query.code) return res.status(400).send(page('エラー', '<p>ログインをやり直してね</p><a class="btn" href="/login">戻る</a>'));
  try {
    const tok = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: req.query.code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: PUBLIC_URL + '/auth/callback', grant_type: 'authorization_code'
      })
    }).then(r => r.json());
    if (!tok.access_token) throw new Error('token');
    const info = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: 'Bearer ' + tok.access_token }
    }).then(r => r.json());
    if (!info.email || !info.email_verified) throw new Error('email');
    return finishLogin(res, { email: info.email.toLowerCase(), name: info.name || info.email.split('@')[0], picture: info.picture || '' });
  } catch (e) {
    console.error('login failed', e.message);
    res.status(500).send(page('エラー', '<p>ログインに失敗した。もう一回試してね</p><a class="btn" href="/login">戻る</a>'));
  }
});

function finishLogin(res, user) {
  const cookies = [`ft_state=; ${cookieOpts(0)}`];
  if (!isMember(user.email)) {
    res.set('Set-Cookie', cookies);
    return res.status(403).send(page('入れません', `<div class="brand">${logo}${esc(SITE_NAME)}</div>
      <p><b>${esc(user.email)}</b> はまだメンバーじゃないみたい。</p><p class="sub">管理者にこのメールアドレスを伝えて、追加してもらってね。</p>
      <a class="btn" href="/login">別のアカウントで入る</a>`));
  }
  cookies.push(`ft_s=${makeCookie(user)}; ${cookieOpts(30 * 86400)}`);
  res.set('Set-Cookie', cookies);
  res.redirect('/');
}

if (DEV_LOGIN) {
  console.warn('⚠ DEV_LOGIN 有効（テスト専用）');
  app.get('/auth/dev', (req, res) => {
    const email = String(req.query.email || '').toLowerCase().trim();
    if (!email) return res.redirect('/login');
    finishLogin(res, { email, name: email.split('@')[0], picture: '' });
  });
}

if (PREVIEW_PASSWORD) {
  const fails = new Map(); // ip -> { n, until }
  app.post('/auth/preview', express.urlencoded({ extended: false, limit: '2kb' }), (req, res) => {
    const ip = req.ip, f = fails.get(ip) || { n: 0, until: 0 };
    if (f.until > Date.now()) return res.redirect('/login?e=wait');
    const pw = Buffer.from(String(req.body.pw || '')), good = Buffer.from(PREVIEW_PASSWORD);
    if (pw.length !== good.length || !crypto.timingSafeEqual(pw, good)) {
      f.n++; if (f.n >= 5) { f.until = Date.now() + 600e3; f.n = 0; } fails.set(ip, f);
      return res.redirect('/login?e=1');
    }
    fails.delete(ip);
    const name = String(req.body.name || '').trim().slice(0, 30) || 'ゲスト';
    finishLogin(res, { email: ADMINS[0], name, picture: '' });
  });
}

app.post('/auth/logout', (req, res) => {
  res.set('Set-Cookie', `ft_s=; ${cookieOpts(0)}`);
  res.json({ ok: true });
});

if (store.mount) store.mount(app);

/* ---------- 画面 ---------- */
app.get('/app.css', (req, res) => res.sendFile(path.join(__dirname, 'public', 'app.css')));
app.get(['/', '/watch/:id', '/upload', '/members'], (req, res) => {
  if (!sessionUser(req)) return res.redirect('/login');
  res.set('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});
app.get('/app.js', (req, res) => {
  if (!sessionUser(req)) return res.status(401).end();
  res.sendFile(path.join(__dirname, 'public', 'app.js'));
});

/* ---------- API ---------- */
const api = express.Router();
api.use((req, res, next) => {
  // 他サイトからの書き込みリクエストを弾く
  if (req.method !== 'GET') {
    const origin = req.get('origin');
    if (origin && origin !== PUBLIC_URL) return res.status(403).json({ error: '不正なリクエスト' });
    if (!req.is('application/json') && req.method !== 'DELETE') return res.status(415).json({ error: 'JSONで送ってね' });
  }
  const u = sessionUser(req);
  if (!u) return res.status(401).json({ error: 'ログインしてね' });
  req.user = u; req.admin = isAdmin(u.email);
  next();
});
const wrap = fn => (req, res) => fn(req, res).catch(e => { console.error(e); res.status(500).json({ error: 'サーバーでエラーが起きた' }); });
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
const canEdit = (req, v) => req.admin || v.by.email === req.user.email;

async function pub(v, req, withVideo) {
  const o = {
    id: v.id, title: v.title, desc: v.desc, createdAt: v.createdAt, duration: v.duration || 0,
    size: v.size, views: v.views || 0,
    by: { name: v.by.name, picture: v.by.picture, key: hmac(v.by.email).slice(0, 10) },
    mine: v.by.email === req.user.email,
    thumb: v.hasThumb ? await signGet(K.thumb(v.id), 'image/jpeg') : null
  };
  if (withVideo) o.src = await signGet(K.video(v.id), v.type);
  return o;
}

api.get('/me', wrap(async (req, res) => {
  const used = await refreshUsage();
  res.json({ user: req.user, admin: req.admin, site: SITE_NAME, preview: LOCAL, usage: { used, limit: LIMIT_BYTES }, maxUpload: MAX_UPLOAD });
}));

api.get('/videos', wrap(async (req, res) => {
  const list = [...videos.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ videos: await Promise.all(list.map(v => pub(v, req))) });
}));

api.get('/videos/:id', wrap(async (req, res) => {
  const v = videos.get(req.params.id);
  if (!v) return res.status(404).json({ error: '動画が見つからない' });
  if (req.query.view === '1') { v.views = (v.views || 0) + 1; putJSON(K.meta(v.id), v).catch(() => {}); }
  res.json({ video: { ...(await pub(v, req, true)), canEdit: canEdit(req, v) } });
}));

api.post('/uploads', wrap(async (req, res) => {
  const size = Number(req.body.size), type = String(req.body.type || '');
  if (!/^video\/[\w.+-]+$/.test(type)) return res.status(400).json({ error: '動画ファイルを選んでね' });
  if (!(size > 0)) return res.status(400).json({ error: 'ファイルが空っぽ' });
  if (size > MAX_UPLOAD) return res.status(413).json({ error: `1本あたり${Math.round(MAX_UPLOAD / 1024 ** 2)}MBまでだよ` });
  const used = await refreshUsage(true);
  if (used + reserved() + size > LIMIT_BYTES) return res.status(507).json({ error: '保存容量がいっぱい。古い動画を消してから試してね' });
  const id = crypto.randomBytes(8).toString('base64url').slice(0, 11);
  pending.set(id, { email: req.user.email, size, type, expires: Date.now() + 3600e3 });
  res.json({ id, videoUrl: await signPut(K.video(id), type), thumbUrl: await signPut(K.thumb(id), 'image/jpeg') });
}));

api.post('/uploads/:id/complete', wrap(async (req, res) => {
  const id = req.params.id, p = pending.get(id);
  if (!p || p.email !== req.user.email) return res.status(404).json({ error: 'アップロードの期限が切れた。もう一回やってね' });
  const h = await head(K.video(id));
  const fail = async msg => { pending.delete(id); await del(K.video(id)); await del(K.thumb(id)); res.status(400).json({ error: msg }); };
  if (!h) return fail('動画のアップロードが終わってないみたい');
  if (h.size > MAX_UPLOAD || h.size > p.size + 1024 * 1024) return fail('ファイルサイズがおかしい');
  const th = await head(K.thumb(id));
  if (th && th.size > 2 * 1024 ** 2) await del(K.thumb(id));
  const v = {
    id, title: text(req.body.title, 100) || '無題', desc: text(req.body.desc, 5000),
    by: { email: req.user.email, name: req.user.name, picture: req.user.picture },
    createdAt: new Date().toISOString(), size: h.size, type: p.type,
    duration: Math.max(0, Math.round(Number(req.body.duration) || 0)),
    hasThumb: !!th && th.size <= 2 * 1024 ** 2, views: 0, store: LOCAL ? 'local' : 'r2'
  };
  await putJSON(K.meta(id), v);
  videos.set(id, v); pending.delete(id); usage.at = 0;
  res.json({ video: await pub(v, req) });
}));

api.patch('/videos/:id', wrap(async (req, res) => {
  const v = videos.get(req.params.id);
  if (!v) return res.status(404).json({ error: '動画が見つからない' });
  if (!canEdit(req, v)) return res.status(403).json({ error: '自分の動画だけ編集できるよ' });
  if ('title' in req.body) v.title = text(req.body.title, 100) || '無題';
  if ('desc' in req.body) v.desc = text(req.body.desc, 5000);
  await putJSON(K.meta(v.id), v);
  res.json({ video: await pub(v, req) });
}));

api.delete('/videos/:id', wrap(async (req, res) => {
  const v = videos.get(req.params.id);
  if (!v) return res.status(404).json({ error: '動画が見つからない' });
  if (!canEdit(req, v)) return res.status(403).json({ error: '自分の動画だけ消せるよ' });
  await del(K.meta(v.id)); await del(K.video(v.id)); await del(K.thumb(v.id));
  videos.delete(v.id); usage.at = 0;
  res.json({ ok: true });
}));

const adminOnly = (req, res, next) => req.admin ? next() : res.status(403).json({ error: '管理者だけ使えるよ' });
api.get('/members', adminOnly, (req, res) => res.json({ admins: ADMINS, members: [...members].sort() }));
api.post('/members', adminOnly, wrap(async (req, res) => {
  const email = text(req.body.email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'メールアドレスの形がおかしい' });
  members.add(email); await saveMembers();
  res.json({ admins: ADMINS, members: [...members].sort() });
}));
api.delete('/members/:email', adminOnly, wrap(async (req, res) => {
  members.delete(String(req.params.email).toLowerCase()); await saveMembers();
  res.json({ admins: ADMINS, members: [...members].sort() });
}));

app.use('/api', api);
app.use((req, res) => res.status(404).send(page('見つからない', '<p>ページが見つからない</p><a class="btn" href="/">ホームへ</a>')));

loadState().then(() => app.listen(PORT, () => console.log(`${SITE_NAME} 起動: ${PUBLIC_URL}`)))
  .catch(e => { console.error('R2に接続できない:', e.message); process.exit(1); });
