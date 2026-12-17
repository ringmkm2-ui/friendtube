#!/data/data/com.termux/files/usr/bin/sh
# Termux で起動ページを動かし続ける。落ちても5秒後に自動で再起動する
cd "$(dirname "$0")"
termux-wake-lock 2>/dev/null
while true; do
  node server.js
  echo "止まったので5秒後に再起動する"
  sleep 5
done
