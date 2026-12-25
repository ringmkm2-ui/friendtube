// FriendTube — 友達だけが見られる動画サイト
// 動画は Cloudflare R2（S3互換）に保存。ログインは Google、許可したメールの人だけ入れる。
'use strict';
const express = require('express');
const crypto = require('crypto');
const path = require('path');
const {
  S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand,
  DeleteObjectCommand, ListObjectsV2Command, CreateMultipartUploadCommand, UploadPartCommand,
  CompleteMultipartUploadCommand, AbortMultipartUploadCommand, ListPartsCommand
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

/* ---------- 設定 ---------- */
const env = process.env;
const PORT = Number(env.PORT || 3000);
const PUBLIC_URL = (env.PUBLIC_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const SECURE = PUBLIC_URL.startsWith('https://');
const SITE_NAME = env.SITE_NAME || 'FriendTube';
const ADMINS = (env.ADMIN_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
let SESSION_SECRET = env.SESSION_SECRET || '';
const LIMIT_BYTES = Math.floor(Number(env.STORAGE_LIMIT_GB || 9.5) * 1024 ** 3);
const MAX_UPLOAD = Math.floor(Number(env.MAX_UPLOAD_MB || 4096) * 1024 ** 2);
const MIB = 1024 ** 2;
// 分割アップロードの1かたまりの大きさ（R2は最後以外すべて同じ大きさ・5MiB以上・10000個まで）
const partSizeFor = size => Math.max(16 * MIB, Math.ceil(size / 9000 / MIB) * MIB);
const URL_TTL = 6 * 3600; // 再生用URLの有効期限（秒）
const BUCKET = env.R2_BUCKET;
const DEV_LOGIN = env.DEV_LOGIN === '1' && !SECURE; // テスト専用。httpsの本番では絶対に有効にならない
// プレビューモード：R2が未設定ならサーバー内に保存（再起動で消える）。合言葉でログインできる
const LOCAL = !BUCKET;
const DATA_ROOT = path.resolve(env.DATA_DIR || path.join(__dirname, 'data'));
const PREVIEW_PASSWORD = env.PREVIEW_PASSWORD || '';
const GOOGLE = !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
// 家サーバー用：Tailscale Serve 経由のアクセスだけ受け付け、Tailscaleのアカウントで誰かを判断する（パスワード不要）
const TAILSCALE = env.AUTH === 'tailscale';
const HOST = env.HOST || (TAILSCALE ? '127.0.0.1' : '0.0.0.0');
if (LOCAL && !ADMINS.length && !TAILSCALE) ADMINS.push('preview@friendtube.local');
// 家サーバーでは署名用の秘密鍵を自動で作って保存しておく
if (LOCAL && !SESSION_SECRET) {
  const f = path.join(DATA_ROOT, '.secret');
  try { SESSION_SECRET = require('fs').readFileSync(f, 'utf8').trim(); }
  catch (e) {
    SESSION_SECRET = crypto.randomBytes(48).toString('base64url');
    require('fs').mkdirSync(DATA_ROOT, { recursive: true });
    require('fs').writeFileSync(f, SESSION_SECRET, { mode: 0o600 });
  }
}

const missing = ['SESSION_SECRET', 'ADMIN_EMAILS'].filter(k => !(k === 'SESSION_SECRET' ? SESSION_SECRET : env[k]) && !(k === 'ADMIN_EMAILS' && LOCAL));
if (!LOCAL) {
  ['R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'].forEach(k => { if (!env[k]) missing.push(k); });
  if (!env.S3_ENDPOINT && !env.R2_ACCOUNT_ID) missing.push('R2_ACCOUNT_ID');
}
if (!GOOGLE && !DEV_LOGIN && !PREVIEW_PASSWORD && !TAILSCALE) missing.push('GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET');
if (missing.length) { console.error('環境変数が足りない: ' + missing.join(', ')); process.exit(1); }
if (SESSION_SECRET.length < 32) { console.error('SESSION_SECRET は32文字以上にしてね'); process.exit(1); }
if (PREVIEW_PASSWORD && PREVIEW_PASSWORD.length < 8) { console.error('PREVIEW_PASSWORD は8文字以上にしてね'); process.exit(1); }

/* ---------- ストレージ ---------- */
const K = {
  video: id => `videos/${id}/video`,
  thumb: id => `videos/${id}/thumb.jpg`,
  meta: id => `meta/videos/${id}.json`,
  members: 'meta/members.json',
  user: key => `meta/users/${key}.json`,
  comments: id => `meta/comments/${id}.json`,
  captions: id => `meta/captions/${id}.json`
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
    signPut: (key, type) => getSignedUrl(s3, new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: type }), { expiresIn: 3600 }),
    async startMultipart(key, type) {
      const r = await s3.send(new CreateMultipartUploadCommand({ Bucket: BUCKET, Key: key, ContentType: type }));
      return r.UploadId;
    },
    signPart: (key, uploadId, n) => getSignedUrl(s3, new UploadPartCommand({ Bucket: BUCKET, Key: key, UploadId: uploadId, PartNumber: n }), { expiresIn: 3 * 3600 }),
    async completeMultipart(key, uploadId, count, size) {
      const parts = []; let marker;
      do {
        const r = await s3.send(new ListPartsCommand({ Bucket: BUCKET, Key: key, UploadId: uploadId, PartNumberMarker: marker }));
        (r.Parts || []).forEach(p => parts.push(p));
        marker = r.IsTruncated ? r.NextPartNumberMarker : undefined;
      } while (marker);
      parts.sort((a, b) => a.PartNumber - b.PartNumber);
      const total = parts.reduce((a, p) => a + (p.Size || 0), 0);
      if (parts.length !== count || parts.some((p, i) => p.PartNumber !== i + 1) || total !== size) return false;
      await s3.send(new CompleteMultipartUploadCommand({
        Bucket: BUCKET, Key: key, UploadId: uploadId,
        MultipartUpload: { Parts: parts.map(p => ({ PartNumber: p.PartNumber, ETag: p.ETag })) }
      }));
      return true;
    },
    abortMultipart: (key, uploadId) => s3.send(new AbortMultipartUploadCommand({ Bucket: BUCKET, Key: key, UploadId: uploadId })).catch(() => {}),
    diskFree: async () => Infinity
  };
} else {
  const ROOT = DATA_ROOT;
  const localUploads = new Map(); // uploadId -> { key, done:Set<partNo> }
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
    async startMultipart(key, type, size) {
      const id = crypto.randomBytes(9).toString('base64url');
      await fsp.mkdir(path.dirname(file(key)), { recursive: true });
      const fh = await fsp.open(file(key) + '.tmp', 'w'); await fh.truncate(size); await fh.close();
      localUploads.set(id, { key, done: new Set() });
      return id;
    },
    // t に「何番目・どこから・何バイト」を入れて署名する
    signPart: async (key, uploadId, n, start, len) => link('PUT', key, `part:${uploadId}:${n}:${start}:${len}`, 3 * 3600),
    async completeMultipart(key, uploadId, count, size) {
      const u = localUploads.get(uploadId);
      if (!u || u.key !== key || u.done.size !== count) return false;
      const st = await fsp.stat(file(key) + '.tmp').catch(() => null);
      if (!st || st.size !== size) return false;
      await fsp.rename(file(key) + '.tmp', file(key));
      localUploads.delete(uploadId);
      return true;
    },
    async abortMultipart(key, uploadId) { localUploads.delete(uploadId); await fsp.rm(file(key) + '.tmp', { force: true }); },
    async diskFree() {
      try { await fsp.mkdir(ROOT, { recursive: true }); const s = await fsp.statfs(ROOT); return s.bavail * s.bsize; }
      catch (e) { return Infinity; }
    },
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
        if (c.type.startsWith('part:')) {
          const [, uploadId, n, start, len] = c.type.split(':');
          const u = localUploads.get(uploadId);
          if (!u || u.key !== c.key) return res.status(404).end();
          const want = Number(len);
          const out = fs.createWriteStream(c.path + '.tmp', { flags: 'r+', start: Number(start) });
          let got = 0, bad = false;
          req.on('data', ch => { got += ch.length; if (got > want && !bad) { bad = true; req.unpipe(out); out.destroy(); res.status(413).end(); req.resume(); } });
          req.on('aborted', () => { bad = true; out.destroy(); });
          req.pipe(out);
          out.on('finish', () => {
            if (bad) return;
            if (got !== want) return res.status(400).end();
            u.done.add(Number(n)); res.status(200).end();
          });
          out.on('error', () => { if (!res.headersSent) res.status(500).end(); });
          return;
        }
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
const DISK_MARGIN = 512 * MIB;
// 実際に使える容量：設定した上限と、サーバーの空きディスクの小さいほう
async function capacity(used) {
  const free = await store.diskFree();
  return Math.min(LIMIT_BYTES, used + Math.max(0, free - DISK_MARGIN));
}

/* ---------- 状態（メモリ上のキャッシュ。正本はR2） ---------- */
const videos = new Map();      // id -> meta
const users = new Map();       // チャンネルキー -> ユーザー（登録・履歴・再生リスト・通知）
const commentCache = new Map(); // 動画id -> コメント配列（必要になったら読む）
let members = new Set();       // 許可メール
const pending = new Map();     // id -> { email, size, type, uploadId, partSize, parts, expires }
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
  for (const o of await store.list('meta/users/')) {
    if (!o.key.endsWith('.json')) continue;
    const u = await getJSON(o.key);
    if (u?.email) { u.key = keyOf(u.email); users.set(u.key, u); }
  }
  await refreshUsage(true);
  console.log(`読み込み完了: 動画${videos.size}本 / チャンネル${users.size}個 / メンバー${members.size}人`);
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
setInterval(() => {
  const now = Date.now();
  for (const [id, p] of pending) if (p.expires < now) { pending.delete(id); store.abortMultipart(K.video(id), p.uploadId); }
}, 60e3).unref();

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
// Tailscale-User-Name は日本語だと RFC 2047 でエンコードされてくることがある
function mimeDecode(v) {
  return String(v || '').replace(/=\?([\w-]+)\?([qQbB])\?([^?]*)\?=/g, (all, cs, enc, txt) => {
    try {
      const buf = /b/i.test(enc) ? Buffer.from(txt, 'base64')
        : Buffer.from(txt.replace(/_/g, ' ').replace(/=([0-9a-f]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))), 'latin1');
      return new TextDecoder(cs).decode(buf);
    } catch (e) { return all; }
  }).trim().slice(0, 60);
}
function sessionUser(req) {
  if (TAILSCALE) {
    const login = String(req.get('tailscale-user-login') || '').trim().toLowerCase();
    if (!login) return null; // Serve を通っていない（＝Tailscale外からの直接アクセス）
    const pic = String(req.get('tailscale-user-profile-pic') || '');
    return { email: login, name: mimeDecode(req.get('tailscale-user-name')) || login.split('@')[0], picture: /^https:\/\//.test(pic) ? pic : '' };
  }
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
const smallJson = express.json({ limit: '50kb' });
app.use((req, res, next) => req.path.endsWith('/captions') ? next() : smallJson(req, res, next)); // 字幕だけは大きめを許す

const page = (title, body) => `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="stylesheet" href="/app.css"></head><body class="center"><div class="box">${body}</div><script>navigator.serviceWorker?.register('/sw.js').catch(()=>{})</script></body></html>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const logo = `<svg class="lg" viewBox="0 0 32 22" aria-hidden="true"><rect width="32" height="22" rx="6" fill="#ff2d2d"/><path d="M13 6.5v9l7.5-4.5z" fill="#fff"/></svg>`;

app.get('/healthz', (req, res) => res.send('ok'));

app.get('/login', (req, res) => {
  if (sessionUser(req)) return res.redirect('/');
  if (TAILSCALE) return res.status(403).send(page(SITE_NAME, `<div class="brand">${logo}${esc(SITE_NAME)}</div>
    <p>このサイトは <b>Tailscale</b> につないだ状態でだけ開けるよ。</p>
    <p class="sub">Tailscaleアプリをオンにして、Ringから届いたリンクで開き直してね。</p>`));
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

/* ---------- 画面（1ページのアプリ。/api 以外は全部 index.html） ---------- */
app.get('/app.css', (req, res) => res.sendFile(path.join(__dirname, 'public', 'app.css')));
app.get('/liquid-glass.js', (req, res) => res.sendFile(path.join(__dirname, 'public', 'liquid-glass.js'))); // ガラスの部品（中身は見た目だけ）
app.get('/sw.js', (req, res) => { res.set('Cache-Control', 'no-cache'); res.sendFile(path.join(__dirname, 'public', 'sw.js')); }); // サーバーが寝てる時の待ち画面
app.get('/app.js', (req, res) => {
  if (!sessionUser(req)) return res.status(401).end();
  res.sendFile(path.join(__dirname, 'public', 'app.js'));
});
app.get(/^\/(?:$|watch\/|shorts|channel\/|feed\/|playlist\/|results|studio|upload|members|you)/, (req, res) => {
  if (!sessionUser(req)) return res.redirect('/login');
  res.set('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

/* ---------- API ---------- */
const api = express.Router();
api.use((req, res, next) => {
  // 他サイトからの書き込みリクエストを弾く
  if (req.method !== 'GET') {
    const origin = req.get('origin');
    // Tailscale Serve 経由では外向きのURLが分からないので、JSON必須（他サイトからは送れない）で守る
    if (origin && (!TAILSCALE || env.PUBLIC_URL) && origin !== PUBLIC_URL) return res.status(403).json({ error: '不正なリクエスト' });
    if (!req.is('application/json') && req.method !== 'DELETE') return res.status(415).json({ error: 'JSONで送ってね' });
  }
  const u = sessionUser(req);
  if (!u) return res.status(401).json({ error: 'ログインしてね' });
  req.user = u; req.admin = isAdmin(u.email); req.me = userDoc(u);
  next();
});
const wrap = fn => (req, res) => fn(req, res).catch(e => { console.error(e); res.status(500).json({ error: 'サーバーでエラーが起きた' }); });
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
const canEdit = (req, v) => req.admin || v.by.email === req.user.email;
const VIS = ['public', 'unlisted', 'private'];
const vis = v => v.visibility || 'public';
const canSee = (req, v) => vis(v) !== 'private' || canEdit(req, v);
const listed = v => vis(v) === 'public';
const rid = (n = 10) => crypto.randomBytes(n).toString('base64url').slice(0, n);
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 日本時間の日付
const bool = v => v === true || v === 1 || v === '1';

/* ---------- ユーザー / チャンネル ---------- */
function keyOf(email) { return hmac(email).slice(0, 10); }
const dirty = new Set();
const touch = d => dirty.add(d.key);
function userDoc(u) {
  const key = keyOf(u.email);
  let d = users.get(key);
  if (!d) {
    d = { key, email: u.email, name: u.name, picture: u.picture || '', channelName: '', desc: '', color: '', createdAt: new Date().toISOString(),
      subs: [], history: [], historyPaused: false, playlists: [], wl: [], notifs: [] };
    users.set(key, d); touch(d);
  } else if (d.name !== u.name || (u.picture && d.picture !== u.picture)) { d.name = u.name; if (u.picture) d.picture = u.picture; touch(d); }
  return d;
}
async function flushUsers() {
  for (const k of [...dirty]) {
    dirty.delete(k);
    const d = users.get(k);
    if (d) await putJSON(K.user(k), d).catch(e => { console.error('保存失敗', e.message); dirty.add(k); });
  }
}
setInterval(flushUsers, 3000).unref();
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { flushUsers().finally(() => process.exit(0)); });

const subCount = key => { let n = 0; for (const u of users.values()) if (u.subs.includes(key)) n++; return n; };
function chan(key) {
  const d = users.get(key);
  if (!d) return { key, name: '退会したユーザー', picture: '', color: '' };
  return { key, name: d.channelName || d.name, picture: d.picture, color: d.color || '' };
}
const chanOfVideo = v => chan(keyOf(v.by.email));
function notify(toKey, n) {
  const d = users.get(toKey);
  if (!d) return;
  d.notifs.unshift({ id: rid(8), at: new Date().toISOString(), read: false, ...n });
  d.notifs = d.notifs.slice(0, 100); touch(d);
}
function notifySubscribers(me, v) {
  for (const u of users.values()) if (u.subs.includes(me.key) && u.key !== me.key) notify(u.key, { type: 'video', actor: me.key, vid: v.id });
}

/* ---------- 動画を画面用に整える ---------- */
const likesOf = v => Object.values(v.votes || {}).filter(x => x === 1).length;
const dislikesOf = v => Object.values(v.votes || {}).filter(x => x === -1).length;
function resumeOf(me, v) {
  const h = me.history.find(x => x.id === v.id);
  if (!h || !v.duration) return null;
  return { t: h.t, frac: Math.min(1, h.t / v.duration) };
}
async function pub(v, req, withVideo) {
  const r = resumeOf(req.me, v);
  const o = {
    id: v.id, title: v.title, desc: v.desc, createdAt: v.createdAt, duration: v.duration || 0,
    size: v.size, views: v.views || 0, likes: likesOf(v), comments: v.commentCount || 0,
    visibility: vis(v), short: !!v.short,
    by: chanOfVideo(v),
    mine: v.by.email === req.user.email,
    progress: r ? r.frac : 0,
    thumb: v.hasThumb ? await signGet(K.thumb(v.id), 'image/jpeg') : null
  };
  if (withVideo) o.src = await signGet(K.video(v.id), v.type);
  return o;
}
const pubAll = (list, req) => Promise.all(list.map(v => pub(v, req)));

// 急上昇：この7日の再生数（新しい日ほど重く）
function trendScore(v) {
  let s = 0; const now = Date.now();
  for (const [d, n] of Object.entries(v.days || {})) {
    const age = (now - new Date(d + 'T00:00:00+09:00')) / 864e5;
    if (age < 7) s += n * (1 - age / 8);
  }
  return s + (now - new Date(v.createdAt) < 2 * 864e5 ? 1 : 0);
}
function search(list, q) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
  if (!words.length) return list.map(v => ({ v, score: 0 }));
  return list.map(v => {
    const title = v.title.toLowerCase(), all = [title, (v.desc || '').toLowerCase(), chanOfVideo(v).name.toLowerCase()].join('\n');
    if (!words.every(w => all.includes(w))) return null;
    return { v, score: words.reduce((a, w) => a + (title.includes(w) ? 3 : 1), 0) };
  }).filter(Boolean);
}
function sortVideos(list, sort) {
  if (sort === 'popular') return list.sort((a, b) => (b.views || 0) - (a.views || 0));
  if (sort === 'trending') return list.sort((a, b) => trendScore(b) - trendScore(a));
  if (sort === 'old') return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* ---------- 自分 ---------- */
api.get('/me', wrap(async (req, res) => {
  const used = await refreshUsage();
  const limit = await capacity(used);
  const me = req.me;
  res.json({
    user: req.user, admin: req.admin, site: SITE_NAME, preview: LOCAL && !!PREVIEW_PASSWORD, auth: TAILSCALE ? 'tailscale' : 'login',
    usage: { used, limit }, maxUpload: MAX_UPLOAD,
    channel: { ...chan(me.key), desc: me.desc, subscribers: subCount(me.key) },
    subs: me.subs.map(chan), unread: me.notifs.filter(n => !n.read).length, historyPaused: me.historyPaused
  });
}));

/* ---------- 動画の一覧・検索 ---------- */
api.get('/videos', wrap(async (req, res) => {
  let list = [...videos.values()].filter(listed);
  if (req.query.type === 'short') list = list.filter(v => v.short);
  if (req.query.type === 'long') list = list.filter(v => !v.short);
  if (req.query.feed === 'subs') list = list.filter(v => req.me.subs.includes(keyOf(v.by.email)));
  if (req.query.exclude) list = list.filter(v => v.id !== req.query.exclude);
  list = sortVideos(list, req.query.sort);
  res.json({ videos: await pubAll(list.slice(0, 300), req) });
}));

api.get('/search', wrap(async (req, res) => {
  const q = text(req.query.q, 100);
  let hits = search([...videos.values()].filter(listed), q);
  if (req.query.type === 'short') hits = hits.filter(h => h.v.short);
  const sort = req.query.sort || 'relevance';
  if (sort === 'relevance') hits.sort((a, b) => b.score - a.score || (b.v.views || 0) - (a.v.views || 0));
  else { const s2 = sortVideos(hits.map(h => h.v), sort); hits = s2.map(v => ({ v })); }
  const ql = q.toLowerCase();
  const channels = ql ? [...users.values()].filter(u => (u.channelName || u.name).toLowerCase().includes(ql))
    .map(u => ({ ...chan(u.key), subscribers: subCount(u.key), videos: [...videos.values()].filter(v => listed(v) && keyOf(v.by.email) === u.key).length })).slice(0, 5) : [];
  res.json({ q, channels, videos: await pubAll(hits.slice(0, 100).map(h => h.v), req) });
}));

/* ---------- 1本の動画 ---------- */
api.get('/videos/:id', wrap(async (req, res) => {
  const v = videos.get(req.params.id);
  if (!v || !canSee(req, v)) return res.status(404).json({ error: '動画が見つからない（消されたか、非公開かも）' });
  if (req.query.view === '1') {
    v.views = (v.views || 0) + 1;
    const d = today(); v.days = v.days || {}; v.days[d] = (v.days[d] || 0) + 1;
    for (const k of Object.keys(v.days)) if (new Date(k) < new Date(Date.now() - 31 * 864e5)) delete v.days[k];
    putJSON(K.meta(v.id), v).catch(() => {});
  }
  const me = req.me, ck = keyOf(v.by.email), r = resumeOf(me, v);
  // 次の動画：同じチャンネル → 人気 → 新しい順
  const others = [...videos.values()].filter(x => listed(x) && x.id !== v.id && !x.short);
  const related = [...others.filter(x => keyOf(x.by.email) === ck), ...sortVideos(others.filter(x => keyOf(x.by.email) !== ck), 'popular')].slice(0, 20);
  res.json({
    video: {
      ...(await pub(v, req, true)), canEdit: canEdit(req, v),
      myVote: (v.votes || {})[req.user.email] || 0,
      channel: { ...chan(ck), subscribers: subCount(ck), subscribed: me.subs.includes(ck), self: ck === me.key },
      inWL: me.wl.includes(v.id), resume: r && r.frac < 0.95 ? r.t : 0,
      captions: !!v.hasCaptions
    },
    related: await pubAll(related, req)
  });
}));

api.post('/videos/:id/vote', wrap(async (req, res) => {
  const v = videos.get(req.params.id);
  if (!v || !canSee(req, v)) return res.status(404).json({ error: '動画が見つからない' });
  const x = Number(req.body.v);
  v.votes = v.votes || {};
  if (x === 1 || x === -1) v.votes[req.user.email] = x; else delete v.votes[req.user.email];
  await putJSON(K.meta(v.id), v);
  res.json({ likes: likesOf(v), myVote: v.votes[req.user.email] || 0 });
}));

// 再生位置：履歴と「続きから再生」に使う
api.post('/videos/:id/progress', wrap(async (req, res) => {
  const v = videos.get(req.params.id), me = req.me;
  if (!v || !canSee(req, v)) return res.status(404).json({ error: '動画が見つからない' });
  if (me.historyPaused) return res.json({ ok: true, paused: true });
  const t = Math.max(0, Math.min(Number(req.body.t) || 0, v.duration || 1e9));
  me.history = [{ id: v.id, at: new Date().toISOString(), t }, ...me.history.filter(h => h.id !== v.id)].slice(0, 300);
  touch(me);
  res.json({ ok: true });
}));

api.patch('/videos/:id', wrap(async (req, res) => {
  const v = videos.get(req.params.id);
  if (!v) return res.status(404).json({ error: '動画が見つからない' });
  if (!canEdit(req, v)) return res.status(403).json({ error: '自分の動画だけ編集できるよ' });
  const was = vis(v);
  if ('title' in req.body) v.title = text(req.body.title, 100) || '無題';
  if ('desc' in req.body) v.desc = text(req.body.desc, 5000);
  if (VIS.includes(req.body.visibility)) v.visibility = req.body.visibility;
  const announce = was !== 'public' && vis(v) === 'public' && !v.announced;
  if (announce) v.announced = true;
  await putJSON(K.meta(v.id), v);
  if (announce) notifySubscribers(users.get(keyOf(v.by.email)) || req.me, v);
  res.json({ video: await pub(v, req) });
}));

api.delete('/videos/:id', wrap(async (req, res) => {
  const v = videos.get(req.params.id);
  if (!v) return res.status(404).json({ error: '動画が見つからない' });
  if (!canEdit(req, v)) return res.status(403).json({ error: '自分の動画だけ消せるよ' });
  await del(K.meta(v.id)); await del(K.video(v.id)); await del(K.thumb(v.id)); await del(K.comments(v.id)); await del(K.captions(v.id));
  videos.delete(v.id); commentCache.delete(v.id); usage.at = 0;
  res.json({ ok: true });
}));

// 自分で選んだサムネ
api.post('/videos/:id/thumb', wrap(async (req, res) => {
  const v = videos.get(req.params.id);
  if (!v || !canEdit(req, v)) return res.status(403).json({ error: '自分の動画だけ変えられるよ' });
  if (req.body.done) {
    const th = await head(K.thumb(v.id));
    if (!th || th.size > 2 * MIB) { await del(K.thumb(v.id)); return res.status(400).json({ error: '画像が大きすぎる（2MBまで）' }); }
    v.hasThumb = true; await putJSON(K.meta(v.id), v);
    return res.json({ video: await pub(v, req) });
  }
  res.json({ url: await signPut(K.thumb(v.id), 'image/jpeg') });
}));

// 字幕（.srt でも .vtt でもOK。中で WebVTT に直す）
function toVtt(src) {
  let t = String(src).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!t.startsWith('WEBVTT')) t = 'WEBVTT\n\n' + t.replace(/(\d\d:\d\d:\d\d),(\d\d\d)/g, '$1.$2').replace(/^\d+\n(?=\d\d:\d\d)/gm, '');
  return t + '\n';
}
api.put('/videos/:id/captions', express.json({ limit: '600kb' }), wrap(async (req, res) => {
  const v = videos.get(req.params.id);
  if (!v || !canEdit(req, v)) return res.status(403).json({ error: '自分の動画だけ変えられるよ' });
  const vtt = toVtt(text(req.body.text, 500000));
  if (!/-->/.test(vtt)) return res.status(400).json({ error: '字幕ファイルの形が読めなかった（.srt か .vtt を選んでね）' });
  await putJSON(K.captions(v.id), { vtt }); v.hasCaptions = true; await putJSON(K.meta(v.id), v);
  res.json({ ok: true });
}));
api.delete('/videos/:id/captions', wrap(async (req, res) => {
  const v = videos.get(req.params.id);
  if (!v || !canEdit(req, v)) return res.status(403).json({ error: '自分の動画だけ変えられるよ' });
  await del(K.captions(v.id)); v.hasCaptions = false; await putJSON(K.meta(v.id), v);
  res.json({ ok: true });
}));
api.get('/videos/:id/captions.vtt', wrap(async (req, res) => {
  const v = videos.get(req.params.id);
  if (!v || !canSee(req, v) || !v.hasCaptions) return res.status(404).end();
  const c = await getJSON(K.captions(v.id));
  res.type('text/vtt').send(c?.vtt || 'WEBVTT\n');
}));

/* ---------- コメント ---------- */
async function commentsOf(id) {
  if (!commentCache.has(id)) commentCache.set(id, (await getJSON(K.comments(id)))?.list || []);
  return commentCache.get(id);
}
const saveComments = (id, list) => putJSON(K.comments(id), { list });
function pubComment(c, req, v) {
  const owner = v.by.email === req.user.email;
  return {
    id: c.id, parent: c.parent || null, text: c.text, at: c.at, by: chan(c.key),
    likes: Object.keys(c.likes || {}).length, liked: !!(c.likes || {})[req.user.email],
    pinned: !!c.pinned, hearted: !!c.hearted, byCreator: c.key === keyOf(v.by.email),
    mine: c.key === req.me.key, canDelete: c.key === req.me.key || owner || req.admin, canModerate: owner
  };
}
api.get('/videos/:id/comments', wrap(async (req, res) => {
  const v = videos.get(req.params.id);
  if (!v || !canSee(req, v)) return res.status(404).json({ error: '動画が見つからない' });
  const all = await commentsOf(v.id);
  const top = all.filter(c => !c.parent);
  const score = c => Object.keys(c.likes || {}).length * 2 + all.filter(r => r.parent === c.id).length + (c.hearted ? 3 : 0);
  if (req.query.sort === 'new') top.sort((a, b) => b.at.localeCompare(a.at)); else top.sort((a, b) => score(b) - score(a) || b.at.localeCompare(a.at));
  top.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
  res.json({
    count: all.length,
    comments: top.map(c => ({ ...pubComment(c, req, v), replies: all.filter(r => r.parent === c.id).sort((a, b) => a.at.localeCompare(b.at)).map(r => pubComment(r, req, v)) }))
  });
}));
api.post('/videos/:id/comments', wrap(async (req, res) => {
  const v = videos.get(req.params.id);
  if (!v || !canSee(req, v)) return res.status(404).json({ error: '動画が見つからない' });
  const body = text(req.body.text, 2000);
  if (!body) return res.status(400).json({ error: 'コメントが空っぽ' });
  const all = await commentsOf(v.id);
  let parent = null;
  if (req.body.parent) {
    const p = all.find(c => c.id === req.body.parent);
    if (!p) return res.status(404).json({ error: '返信先のコメントが見つからない' });
    parent = p.parent || p.id; // 返信への返信も同じスレッドにまとめる
    const target = p.key;
    if (target !== req.me.key) notify(target, { type: 'reply', actor: req.me.key, vid: v.id, text: body.slice(0, 80) });
  }
  const c = { id: rid(10), key: req.me.key, text: body, at: new Date().toISOString(), parent, likes: {} };
  all.push(c); await saveComments(v.id, all);
  v.commentCount = all.length; putJSON(K.meta(v.id), v).catch(() => {});
  const ownerKey = keyOf(v.by.email);
  if (ownerKey !== req.me.key && !(parent && all.find(x => x.id === parent)?.key === ownerKey)) notify(ownerKey, { type: 'comment', actor: req.me.key, vid: v.id, text: body.slice(0, 80) });
  res.json({ comment: { ...pubComment(c, req, v), replies: [] } });
}));
api.post('/videos/:id/comments/:cid', wrap(async (req, res) => {
  const v = videos.get(req.params.id);
  if (!v || !canSee(req, v)) return res.status(404).json({ error: '動画が見つからない' });
  const all = await commentsOf(v.id), c = all.find(x => x.id === req.params.cid);
  if (!c) return res.status(404).json({ error: 'コメントが見つからない' });
  const owner = v.by.email === req.user.email, on = bool(req.body.on);
  if (req.body.action === 'like') { c.likes = c.likes || {}; if (on) c.likes[req.user.email] = 1; else delete c.likes[req.user.email]; }
  else if (req.body.action === 'pin') { if (!owner || c.parent) return res.status(403).json({ error: '投稿者だけが固定できる' }); all.forEach(x => { x.pinned = false; }); c.pinned = on; }
  else if (req.body.action === 'heart') { if (!owner) return res.status(403).json({ error: '投稿者だけ' }); c.hearted = on; if (on && c.key !== req.me.key) notify(c.key, { type: 'heart', actor: req.me.key, vid: v.id, text: c.text.slice(0, 80) }); }
  else return res.status(400).json({ error: '不正な操作' });
  await saveComments(v.id, all);
  res.json({ comment: pubComment(c, req, v) });
}));
api.delete('/videos/:id/comments/:cid', wrap(async (req, res) => {
  const v = videos.get(req.params.id);
  if (!v) return res.status(404).json({ error: '動画が見つからない' });
  const all = await commentsOf(v.id), c = all.find(x => x.id === req.params.cid);
  if (!c) return res.status(404).json({ error: 'コメントが見つからない' });
  if (!(c.key === req.me.key || v.by.email === req.user.email || req.admin)) return res.status(403).json({ error: '消せるのは自分のコメントだけ' });
  const left = all.filter(x => x.id !== c.id && x.parent !== c.id);
  commentCache.set(v.id, left); await saveComments(v.id, left);
  v.commentCount = left.length; putJSON(K.meta(v.id), v).catch(() => {});
  res.json({ ok: true, count: left.length });
}));

/* ---------- チャンネル・登録 ---------- */
api.get('/channels/:key', wrap(async (req, res) => {
  const d = users.get(req.params.key);
  if (!d) return res.status(404).json({ error: 'チャンネルが見つからない' });
  const self = d.key === req.me.key;
  const mineAll = [...videos.values()].filter(v => keyOf(v.by.email) === d.key && (self ? true : listed(v)));
  const sorted = sortVideos(mineAll, req.query.sort === 'popular' ? 'popular' : req.query.sort === 'old' ? 'old' : 'new');
  const lists = d.playlists.filter(p => self || p.vis === 'public');
  res.json({
    channel: { ...chan(d.key), desc: d.desc, subscribers: subCount(d.key), subscribed: req.me.subs.includes(d.key), self, since: d.createdAt,
      totalViews: mineAll.reduce((a, v) => a + (v.views || 0), 0), videoCount: mineAll.filter(listed).length },
    videos: await pubAll(sorted.filter(v => !v.short), req),
    shorts: await pubAll(sorted.filter(v => v.short), req),
    playlists: await Promise.all(lists.map(p => pubPlaylist(p, d, req)))
  });
}));
api.patch('/channel', wrap(async (req, res) => {
  const me = req.me;
  if ('name' in req.body) me.channelName = text(req.body.name, 40);
  if ('desc' in req.body) me.desc = text(req.body.desc, 1000);
  if ('color' in req.body) me.color = /^#[0-9a-f]{6}$/i.test(req.body.color) ? req.body.color : '';
  touch(me);
  res.json({ channel: { ...chan(me.key), desc: me.desc } });
}));
api.post('/channels/:key/subscribe', wrap(async (req, res) => {
  const k = req.params.key, me = req.me;
  if (!users.has(k)) return res.status(404).json({ error: 'チャンネルが見つからない' });
  if (k === me.key) return res.status(400).json({ error: '自分のチャンネルは登録できない' });
  const on = bool(req.body.on);
  me.subs = me.subs.filter(x => x !== k);
  if (on) { me.subs.unshift(k); notify(k, { type: 'sub', actor: me.key }); }
  touch(me);
  res.json({ subscribed: on, subscribers: subCount(k), subs: me.subs.map(chan) });
}));

/* ---------- 履歴 ---------- */
api.get('/history', wrap(async (req, res) => {
  const items = req.me.history.map(h => ({ h, v: videos.get(h.id) })).filter(x => x.v && canSee(req, x.v));
  res.json({ paused: req.me.historyPaused, items: await Promise.all(items.slice(0, 200).map(async x => ({ at: x.h.at, video: await pub(x.v, req) }))) });
}));
api.delete('/history', wrap(async (req, res) => { req.me.history = []; touch(req.me); res.json({ ok: true }); }));
api.delete('/history/:id', wrap(async (req, res) => { req.me.history = req.me.history.filter(h => h.id !== req.params.id); touch(req.me); res.json({ ok: true }); }));
api.post('/history/pause', wrap(async (req, res) => { req.me.historyPaused = bool(req.body.on); touch(req.me); res.json({ paused: req.me.historyPaused }); }));

/* ---------- 後で見る・再生リスト ---------- */
function findPlaylist(pid) {
  for (const u of users.values()) { const p = u.playlists.find(x => x.id === pid); if (p) return { p, owner: u }; }
  return null;
}
async function pubPlaylist(p, owner, req) {
  const vs = p.items.map(id => videos.get(id)).filter(v => v && canSee(req, v) && (vis(v) !== 'private' || owner.key === req.me.key));
  return { id: p.id, name: p.name, vis: p.vis, count: vs.length, updatedAt: p.updatedAt, owner: chan(owner.key), mine: owner.key === req.me.key,
    thumb: vs[0]?.hasThumb ? await signGet(K.thumb(vs[0].id), 'image/jpeg') : null, first: vs[0]?.id || null };
}
api.post('/wl/:id', wrap(async (req, res) => {
  const me = req.me, id = req.params.id;
  if (!videos.has(id)) return res.status(404).json({ error: '動画が見つからない' });
  me.wl = me.wl.filter(x => x !== id); if (bool(req.body.on)) me.wl.unshift(id);
  touch(me); res.json({ inWL: me.wl.includes(id) });
}));
api.get('/playlists', wrap(async (req, res) => {
  const me = req.me, vid = req.query.video;
  res.json({
    wl: { count: me.wl.filter(id => videos.has(id)).length, has: vid ? me.wl.includes(vid) : false },
    liked: [...videos.values()].filter(v => (v.votes || {})[req.user.email] === 1 && canSee(req, v)).length,
    playlists: await Promise.all(me.playlists.map(async p => ({ ...(await pubPlaylist(p, me, req)), has: vid ? p.items.includes(vid) : false })))
  });
}));
api.post('/playlists', wrap(async (req, res) => {
  const me = req.me, name = text(req.body.name, 80);
  if (!name) return res.status(400).json({ error: '名前を入れてね' });
  if (me.playlists.length >= 200) return res.status(400).json({ error: '再生リストが多すぎる' });
  const p = { id: rid(12), name, vis: req.body.vis === 'public' ? 'public' : 'private', items: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  if (req.body.video && videos.has(req.body.video)) p.items.push(req.body.video);
  me.playlists.unshift(p); touch(me);
  res.json({ playlist: await pubPlaylist(p, me, req) });
}));
api.patch('/playlists/:pid', wrap(async (req, res) => {
  const p = req.me.playlists.find(x => x.id === req.params.pid);
  if (!p) return res.status(404).json({ error: '再生リストが見つからない' });
  if ('name' in req.body) p.name = text(req.body.name, 80) || p.name;
  if ('vis' in req.body) p.vis = req.body.vis === 'public' ? 'public' : 'private';
  if (Array.isArray(req.body.order)) { const set = new Set(p.items); p.items = req.body.order.filter(id => set.has(id)).concat(p.items.filter(id => !req.body.order.includes(id))); }
  p.updatedAt = new Date().toISOString(); touch(req.me);
  res.json({ playlist: await pubPlaylist(p, req.me, req) });
}));
api.delete('/playlists/:pid', wrap(async (req, res) => {
  req.me.playlists = req.me.playlists.filter(x => x.id !== req.params.pid); touch(req.me); res.json({ ok: true });
}));
api.post('/playlists/:pid/items', wrap(async (req, res) => {
  const p = req.me.playlists.find(x => x.id === req.params.pid), id = String(req.body.video || '');
  if (!p) return res.status(404).json({ error: '再生リストが見つからない' });
  if (!videos.has(id)) return res.status(404).json({ error: '動画が見つからない' });
  p.items = p.items.filter(x => x !== id); if (bool(req.body.on)) p.items.push(id);
  p.updatedAt = new Date().toISOString(); touch(req.me);
  res.json({ has: p.items.includes(id) });
}));
api.get('/playlists/:pid', wrap(async (req, res) => {
  const me = req.me, pid = req.params.pid;
  let p, owner = me;
  if (pid === 'WL') p = { id: 'WL', name: '後で見る', vis: 'private', items: me.wl };
  else if (pid === 'LL') p = { id: 'LL', name: '高く評価した動画', vis: 'private',
    items: [...videos.values()].filter(v => (v.votes || {})[req.user.email] === 1).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(v => v.id) };
  else {
    const f = findPlaylist(pid);
    if (!f || (f.p.vis !== 'public' && f.owner.key !== me.key)) return res.status(404).json({ error: '再生リストが見つからない' });
    p = f.p; owner = f.owner;
  }
  const vs = p.items.map(id => videos.get(id)).filter(v => v && canSee(req, v));
  res.json({ playlist: { id: p.id, name: p.name, vis: p.vis, owner: chan(owner.key), mine: owner.key === me.key, special: pid === 'WL' || pid === 'LL', count: vs.length,
    views: vs.reduce((a, v) => a + (v.views || 0), 0), updatedAt: p.updatedAt }, videos: await pubAll(vs, req) });
}));

/* ---------- 登録チャンネル・通知 ---------- */
api.get('/subscriptions', wrap(async (req, res) => {
  const me = req.me;
  const list = sortVideos([...videos.values()].filter(v => listed(v) && me.subs.includes(keyOf(v.by.email))), 'new');
  res.json({ channels: me.subs.map(k => ({ ...chan(k), subscribers: subCount(k) })), videos: await pubAll(list.slice(0, 200), req) });
}));
api.get('/notifications', wrap(async (req, res) => {
  const out = [];
  for (const n of req.me.notifs) {
    const v = n.vid ? videos.get(n.vid) : null;
    if (n.vid && (!v || !canSee(req, v))) continue;
    out.push({ id: n.id, type: n.type, at: n.at, read: n.read, text: n.text || '', actor: n.actor ? chan(n.actor) : null,
      video: v ? { id: v.id, title: v.title, thumb: v.hasThumb ? await signGet(K.thumb(v.id), 'image/jpeg') : null } : null });
  }
  res.json({ notifications: out });
}));
api.post('/notifications/read', wrap(async (req, res) => { req.me.notifs.forEach(n => { n.read = true; }); touch(req.me); res.json({ ok: true }); }));

/* ---------- スタジオ（自分の動画の数字） ---------- */
api.get('/studio', wrap(async (req, res) => {
  const mine = sortVideos([...videos.values()].filter(v => keyOf(v.by.email) === req.me.key), 'new');
  const rows = await Promise.all(mine.map(async v => ({ ...(await pub(v, req)), dislikes: dislikesOf(v), captions: !!v.hasCaptions,
    week: Object.entries(v.days || {}).filter(([d]) => new Date(d) > new Date(Date.now() - 7 * 864e5)).reduce((a, [, n]) => a + n, 0) })));
  res.json({
    channel: { ...chan(req.me.key), desc: req.me.desc, subscribers: subCount(req.me.key) },
    totals: { videos: rows.length, views: rows.reduce((a, r) => a + r.views, 0), likes: rows.reduce((a, r) => a + r.likes, 0), comments: rows.reduce((a, r) => a + r.comments, 0), week: rows.reduce((a, r) => a + r.week, 0) },
    videos: rows
  });
}));

const gb = b => b >= 1024 ** 3 ? (b / 1024 ** 3).toFixed(1) + 'GB' : Math.round(b / MIB) + 'MB';

api.post('/uploads', wrap(async (req, res) => {
  const size = Number(req.body.size), type = String(req.body.type || '');
  if (!/^video\/[\w.+-]+$/.test(type)) return res.status(400).json({ error: '動画ファイルを選んでね' });
  if (!(size > 0) || !Number.isSafeInteger(size)) return res.status(400).json({ error: 'ファイルが空っぽ' });
  if (size > MAX_UPLOAD) return res.status(413).json({ error: `1本あたり${gb(MAX_UPLOAD)}までだよ` });
  const used = await refreshUsage(true), cap = await capacity(used);
  if (used + reserved() + size > cap) return res.status(507).json({ error: `保存容量が足りない（残り${gb(Math.max(0, cap - used - reserved()))}）。古い動画を消してから試してね` });
  const id = crypto.randomBytes(8).toString('base64url').slice(0, 11);
  const partSize = partSizeFor(size), parts = Math.ceil(size / partSize);
  const uploadId = await store.startMultipart(K.video(id), type, size);
  pending.set(id, { email: req.user.email, size, type, uploadId, partSize, parts, expires: Date.now() + 6 * 3600e3 });
  res.json({ id, partSize, parts, thumbUrl: await signPut(K.thumb(id), 'image/jpeg') });
}));

// 分割した各かたまりの送り先URLをまとめて渡す
api.post('/uploads/:id/parts', wrap(async (req, res) => {
  const id = req.params.id, p = pending.get(id);
  if (!p || p.email !== req.user.email) return res.status(404).json({ error: 'アップロードの期限が切れた。もう一回やってね' });
  const nums = [...new Set((Array.isArray(req.body.numbers) ? req.body.numbers : []).map(Number))]
    .filter(n => Number.isInteger(n) && n >= 1 && n <= p.parts).slice(0, 50);
  p.expires = Math.max(p.expires, Date.now() + 6 * 3600e3);
  const urls = {};
  for (const n of nums) {
    const start = (n - 1) * p.partSize, len = Math.min(p.partSize, p.size - start);
    urls[n] = await store.signPart(K.video(id), p.uploadId, n, start, len);
  }
  res.json({ urls });
}));

api.post('/uploads/:id/abort', wrap(async (req, res) => {
  const id = req.params.id, p = pending.get(id);
  if (p && p.email === req.user.email) { pending.delete(id); await store.abortMultipart(K.video(id), p.uploadId); await del(K.thumb(id)); }
  res.json({ ok: true });
}));

api.post('/uploads/:id/complete', wrap(async (req, res) => {
  const id = req.params.id, p = pending.get(id);
  if (!p || p.email !== req.user.email) return res.status(404).json({ error: 'アップロードの期限が切れた。もう一回やってね' });
  const fail = async msg => { pending.delete(id); await store.abortMultipart(K.video(id), p.uploadId); await del(K.video(id)); await del(K.thumb(id)); res.status(400).json({ error: msg }); };
  const okParts = await store.completeMultipart(K.video(id), p.uploadId, p.parts, p.size).catch(e => { console.error(e); return false; });
  if (!okParts) return fail('動画の一部が届いてないみたい。もう一回やってね');
  const h = await head(K.video(id));
  if (!h || h.size !== p.size) return fail('ファイルサイズがおかしい');
  const th = await head(K.thumb(id));
  if (th && th.size > 2 * MIB) await del(K.thumb(id));
  const duration = Math.max(0, Math.round(Number(req.body.duration) || 0));
  const w = Math.max(0, Number(req.body.width) || 0), hgt = Math.max(0, Number(req.body.height) || 0);
  const v = {
    id, title: text(req.body.title, 100) || '無題', desc: text(req.body.desc, 5000),
    by: { email: req.user.email, name: req.user.name, picture: req.user.picture },
    createdAt: new Date().toISOString(), size: h.size, type: p.type, duration, width: w, height: hgt,
    short: duration > 0 && duration <= 60 && hgt > w,
    visibility: VIS.includes(req.body.visibility) ? req.body.visibility : 'public',
    hasThumb: !!th && th.size <= 2 * MIB, views: 0, days: {}, votes: {}, commentCount: 0, store: LOCAL ? 'local' : 'r2'
  };
  v.announced = v.visibility === 'public';
  await putJSON(K.meta(id), v);
  videos.set(id, v); pending.delete(id); usage.at = 0;
  if (v.visibility === 'public') notifySubscribers(req.me, v);
  res.json({ video: await pub(v, req) });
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

loadState().then(() => app.listen(PORT, HOST, () => console.log(`${SITE_NAME} 起動: ${TAILSCALE ? `http://${HOST}:${PORT}（Tailscale Serve から公開）` : PUBLIC_URL}`)))
  .catch(e => { console.error('R2に接続できない:', e.message); process.exit(1); });
