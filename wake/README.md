# FriendTube 起動ページ

家のスマホで常時動かす小さいページ。PCが起きてるかを表示して、寝てたら Wake-on-LAN で起こす。起きたら自動で FriendTube に移動する。

- Node.js だけで動く（追加のパッケージなし）
- 友達は Tailscale 経由でこのページを開く

## 設定（config.json）

`config.example.json` をコピーして `config.json` にして書き換える。

| 項目 | 中身 |
|---|---|
| `PC_MAC` | PCのLANアダプターのMACアドレス |
| `PC_CHECK_URL` | 家のネットワークでのFriendTubeの確認用URL（最後に `/healthz`） |
| `OPEN_URL` | 友達が開くFriendTubeのURL（Tailscaleの名前やIP） |
| `MC_HOST` / `MC_PORT` | なくてもいい。Minecraft鯖の状態も出したいとき |
| `PORT` | このページのポート（初期値 8080） |
| `BOOT_SECONDS` | PCが起きるまでのだいたいの秒数（表示用） |

## 動かす（Termux）

```
pkg install nodejs
sh start.sh
```

`start.sh` はスマホがスリープしても止まらないようにして、落ちても自動で再起動する。
