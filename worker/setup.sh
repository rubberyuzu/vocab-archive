#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "=== ゆずち単語 Cloudflare Workers + D1 自動セットアップ ==="

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "エラー: Node.js が見つかりません。https://nodejs.org/ から LTS 版をインストールしてから再実行してください。"
  exit 1
fi

echo ""
echo "[1/6] 必要なパッケージをインストールしています..."
npm install

echo ""
echo "[2/6] Cloudflare へのログインを確認しています..."
if ! npx wrangler whoami >/dev/null 2>&1; then
  echo "ブラウザが開いたら Cloudflare にログインして許可してください。"
  npx wrangler login
fi

echo ""
echo "[3/6] D1 データベース (vocab-archive-db) を準備しています..."
DB_ID=""
CREATE_OUT="$(npx wrangler d1 create vocab-archive-db 2>&1 || true)"
DB_ID="$(printf '%s' "$CREATE_OUT" | node -e "
const fs = require('fs');
const text = fs.readFileSync(0, 'utf8');
const m = text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
if (m) console.log(m[0]);
")"

if [ -z "$DB_ID" ]; then
  LIST_JSON="$(npx wrangler d1 list --json 2>/dev/null || echo '[]')"
  DB_ID="$(printf '%s' "$LIST_JSON" | node -e "
const fs = require('fs');
try {
  const arr = JSON.parse(fs.readFileSync(0, 'utf8'));
  const found = Array.isArray(arr) ? arr.find(d => d.name === 'vocab-archive-db') : null;
  if (found && found.uuid) console.log(found.uuid);
} catch {}
")"
fi

if [ -z "$DB_ID" ]; then
  echo "エラー: D1 database_id を自動取得できませんでした。出力:"
  echo "$CREATE_OUT"
  exit 1
fi

echo "D1 database_id: $DB_ID"

echo ""
echo "[4/6] wrangler.toml を自動更新しています..."
DB_ID="$DB_ID" node -e "
const fs = require('fs');
const toml = fs.readFileSync('wrangler.toml', 'utf8');
const updated = toml.replace(/database_id\s*=\s*\"[^\"]*\"/, 'database_id = \"' + process.env.DB_ID + '\"');
fs.writeFileSync('wrangler.toml', updated, 'utf8');
"

echo ""
echo "[5/6] データベースのテーブルを作成しています..."
npx wrangler d1 execute vocab-archive-db --remote --file=./schema.sql

echo ""
echo "[6/6] OpenAI API キーを登録してデプロイします..."
echo "下のプロンプトが出たら、新しく作成した OpenAI API キー (sk-...) を貼り付けて Enter を押してください。"
echo "（※セキュリティのため入力中は画面に文字が表示されませんが正常です）"
npx wrangler secret put OPENAI_API_KEY

echo ""
echo "Cloudflare Workers へデプロイしています..."
DEPLOY_OUT="$(npx wrangler deploy 2>&1)"
echo "$DEPLOY_OUT"

WORKER_URL="$(printf '%s' "$DEPLOY_OUT" | node -e "
const fs = require('fs');
const text = fs.readFileSync(0, 'utf8');
const m = text.match(/https:\/\/[a-zA-Z0-9._-]+\.workers\.dev/);
if (m) console.log(m[0]);
")"

echo ""
echo "======================================================"
echo "Cloudflare 側のセットアップが完了しました！"
if [ -n "$WORKER_URL" ]; then
  echo "GitHub の VITE_API_URL に設定する URL:"
  echo "  $WORKER_URL"
fi
echo "======================================================"
