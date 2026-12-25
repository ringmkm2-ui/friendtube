/* サーバーが寝ていて 502 などが返った時に、代わりの画面を出して自動で起こす。
   画面を開く時（navigate）だけ見る。動画・API・アップロードには一切さわらない */
const WAIT = `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FriendTube</title>
<style>:root{color-scheme:light dark}body{margin:0;min-height:100svh;display:grid;place-items:center;text-align:center;font:16px/1.6 system-ui,sans-serif;background:light-dark(#f5f5f7,#000);color:light-dark(#1d1d1f,#f5f5f7)}main{padding:24px}svg{width:72px}h1{font-size:22px;margin:20px 0 4px}p{margin:0;color:light-dark(#6e6e73,#98989d)}button{margin-top:20px;border:0;border-radius:99px;padding:10px 22px;font:inherit;font-weight:600;background:light-dark(#1d1d1f,#f5f5f7);color:light-dark(#fff,#000)}</style></head>
<body><main><svg viewBox="0 0 32 22" aria-hidden="true"><rect width="32" height="22" rx="6" fill="#ff2d2d"/><path d="M13 6.5v9l7.5-4.5z" fill="#fff"/></svg>
<h1 id="h">サーバーを起こしてるよ</h1><p id="p">起きたら自動で開く。1分くらいかかることもある</p><button id="b" hidden>もう一回</button></main>
<script>
var t0=Date.now();
async function wake(){
  try{var r=await fetch('/healthz',{cache:'no-store',signal:AbortSignal.timeout(60000)});if(r.ok&&(await r.text())==='ok'){location.reload();return}}catch(e){}
  if(Date.now()-t0>180000){h.textContent='まだ起きないみたい';p.textContent=navigator.onLine?'少し待ってからもう一回押してね':'ネットにつながってないかも';b.hidden=false;return}
  setTimeout(wake,3000)
}
b.onclick=function(){location.reload()};
wake();
</script></body></html>`;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate' || e.request.method !== 'GET') return;
  const wait = () => new Response(WAIT, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  e.respondWith(fetch(e.request).then(r => [502, 503, 504].includes(r.status) ? wait() : r, wait));
});
