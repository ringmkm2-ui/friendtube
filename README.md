# FriendTube

友達だけが見られる動画サイト。サイトから動画をアップして、サイトで見る。

- 動画の保存先：Cloudflare R2（10GBまで無料）
- ログイン：Googleアカウント。管理者が追加したメールアドレスの人だけ入れる
- 置き場所：Render（無料プラン）

## できること

- 動画の投稿（1本4GBまで。分割して並行で送るので速く、通信が切れても自動でやり直す。サムネは動画から自動で作成、好きな場面に変更も可）
- 一覧・検索・投稿者ごとの絞り込み・再生・視聴回数
- 自分の動画の編集・削除（管理者は全部の動画を編集・削除できる）
- メンバー管理（管理者だけ）。外した人はすぐ入れなくなる
- 保存容量の表示と上限。上限に達すると投稿できなくなるので、勝手に料金が発生しない
- Liquid Glass（`public/liquid-glass.js` 1.2.0）：上のバー・検索欄・再生画面のボタン・ショートのボタンは `attach`、メニュー・通知・確認の小窓は `open` / `close`、スマホの下のタブは `tabs`、シークバーは `slider`、保存先のチェックは `toggle`。動きは全部ライブラリのもので、サイト側では書いていない。Chrome系は後ろが曲がって見え、Safari・Firefoxはぼかしだけ

## 家サーバーモード（Tailscale）

家のPCのディスクに動画を保存して、Tailscale でつながった友達だけが見られる形。容量の上限はディスクの空きだけ。

- ログイン画面なし。Tailscale のアカウントで誰かを自動で判断する（Tailscale Serve が付ける本人情報を使う）
- サーバーは `127.0.0.1` でだけ待ち受けるので、Tailscale Serve を通らないアクセスは届かない
- 署名用の秘密鍵は初回に `DATA_DIR/.secret` へ自動で作られる

```
AUTH=tailscale DATA_DIR=/home/ring/friendtube-data ADMIN_EMAILS=<自分のTailscaleログイン名> STORAGE_LIMIT_GB=500 npm start
tailscale serve --bg 3000
```

`ADMIN_EMAILS` は Tailscale 管理画面のユーザー一覧に出るログイン名（例 `xxx@github`）。管理者は全員の動画を編集・削除できる。友達は Tailscale の「デバイス共有」でこのPCを共有された人だけが入れる。

PCが寝ている時に起こすための起動ページは `wake/` フォルダ（スマホで動かす）。

## プレビューモード

`R2_BUCKET` を設定しないと、動画をサーバー内に保存するプレビューモードで動く。`PREVIEW_PASSWORD`（8文字以上）を入れると、合言葉でログインできる（管理者として入る）。Renderが再起動すると動画は消えるので、お試し用。R2とGoogleの設定を入れると本番モードになる。

## セットアップ

### 1. Cloudflare R2（動画の保存先）

1. Cloudflareのアカウントを作って、ダッシュボードで R2 を有効にする
2. バケットを作る。名前は `friendtube`
3. バケットの「設定」→「CORS ポリシー」に以下を貼る。`https://あなたのサイト.onrender.com` は、手順3で決まるRenderのURLに置き換える

   ```json
   [
     {
       "AllowedOrigins": ["https://あなたのサイト.onrender.com"],
       "AllowedMethods": ["PUT", "GET"],
       "AllowedHeaders": ["content-type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

4. 「R2 API トークンを管理」から、このバケットだけに「オブジェクトの読み取りと書き込み」権限のトークンを作る
5. 表示された「アクセスキーID」「シークレットアクセスキー」と、ダッシュボードの「アカウントID」をメモする

### 2. Google ログイン

1. Google Cloud Console でプロジェクトを作る
2. 「OAuth 同意画面」を作る（ユーザーの種類は「外部」）。スコープは追加しなくていい
3. 公開ステータスを「本番環境」にする。「テスト」のままだと、Google Cloud側に登録した人しかログインできない
4. 「認証情報」→「OAuth クライアント ID」→ 種類「ウェブ アプリケーション」
5. 「承認済みのリダイレクト URI」に `https://あなたのサイト.onrender.com/auth/callback` を入れる
6. 表示された「クライアントID」「クライアントシークレット」をメモする

### 3. Render

1. このフォルダを GitHub のリポジトリにアップする
2. Render で「New」→「Blueprint」→ そのリポジトリを選ぶ（`render.yaml` が読まれる）
3. 環境変数を入れる

| 名前 | 入れるもの |
|---|---|
| `PUBLIC_URL` | `https://あなたのサイト.onrender.com`（最後の / なし） |
| `ADMIN_EMAILS` | 管理者のGmail。複数ならカンマ区切り |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | 手順2のもの |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | 手順1のもの |
| `R2_BUCKET` | `friendtube`（入れると本番モード） |
| `SESSION_SECRET` | 自動で作られる（触らなくていい） |
| `PREVIEW_PASSWORD` | 本番では空にする（入れると合言葉ログインが残る） |
| `STORAGE_LIMIT_GB` | 保存容量の上限。`9.5` なら無料枠の10GBを超えない |
| `MAX_UPLOAD_MB` | 1本あたりの上限（初期値 4096 = 4GB） |

4. デプロイが終わったら、管理者のGoogleアカウントでログイン → 右上のアイコン → 「メンバー管理」で友達のGmailを追加する

## 気をつけること

- **iPhoneで撮った動画**：初期設定の「高効率（HEVC）」だと、Windows の Chrome などで再生できないことがある。友達には「設定 → カメラ → フォーマット → 互換性優先」にしてもらうのが確実
- **Render の無料プラン**：しばらくアクセスがないとサーバーが休むので、久しぶりに開くと最初の表示に少し時間がかかる。動画のデータは R2 にあるので消えない
- **再生用のリンク**：ログインした人に渡す動画のリンクは6時間で切れる。友達がそのリンクを外に貼っても、6時間たてば見られなくなる

## これから（YouTube への切り替え）

YouTube Data API の審査に通ったら、新しい動画の保存先を YouTube（限定公開）に切り替えて、R2 にある分も移す予定。動画ごとに `store: "r2"` を記録してあるので、切り替え後も古い動画はそのまま再生できる。
