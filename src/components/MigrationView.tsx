import React, {useRef, useState} from 'react';
import {Check, Copy, Download, Upload} from 'lucide-react';
import {exportArchive, importArchive} from '../api';

interface MigrationViewProps {
  onImported: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const RENDER_EXPORT_SNIPPET = `DATABASE_URL="postgres://..." python3 scripts/export_from_render.py`;

const CLOUDFLARE_COMMANDS = `cd worker
npm install
npx wrangler d1 create vocab-archive-db
# wrangler.toml の database_id を作成されたIDに書き換えてから実行:
npx wrangler d1 execute vocab-archive-db --remote --file=./schema.sql
npx wrangler secret put OPENAI_API_KEY
npm run deploy`;

export const MigrationView: React.FC<MigrationViewProps> = ({onImported, onNotify}) => {
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('error', 'クリップボードへのコピーに失敗しました');
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const data = await exportArchive();
      const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vocab-archive-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify('success', `${data.entries.length}件のエントリをエクスポートしました`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'エクスポートに失敗しました');
    } finally {
      setExporting(false);
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText);
      const entries = Array.isArray(parsed)
        ? parsed[0]?.export_json?.entries ?? parsed
        : parsed?.export_json?.entries ?? parsed?.entries;
      if (!Array.isArray(entries)) {
        throw new Error('JSON形式が正しくありません（entries 配列が必要です）。');
      }
      const res = await importArchive(entries);
      onNotify(
        'success',
        `インポート完了（新規: ${res.inserted}件 / 用例統合: ${res.merged}件）`,
      );
      onImported();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'インポートに失敗しました');
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1C1917]">
          データ移行・Cloudflare + github.io デプロイ
        </h1>
        <p className="mt-1 text-sm text-[#78716C]">
          旧 Render 環境からのデータ移行（JSONインポート/エクスポート）と、Cloudflare Workers + D1・GitHub Pages への公開手順です。
        </p>
      </div>

      {/* Backup Export / Import */}
      <section className="rounded-xl border border-[#E7E3DC] bg-white p-6">
        <h2 className="mb-1 text-base font-semibold text-[#1C1917]">JSON バックアップ・移行</h2>
        <p className="mb-4 text-sm text-[#57534E]">
          現在のアーカイブを JSON として保存、または旧 Render PostgreSQL から書き出した JSON を取り込みます（同名表現は重複せず用例として統合されます）。
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] px-4 py-2.5 text-sm font-semibold text-[#1C1917] transition-colors hover:border-[#C94A78] hover:text-[#C94A78]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{exporting ? '書き出し中…' : 'JSON エクスポート'}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileImport}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#C94A78] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#B13B66] disabled:opacity-50"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{importing ? '取り込み中…' : 'JSON インポート'}</span>
          </button>
        </div>
      </section>

      {/* Environment Variables Guide */}
      <section className="rounded-xl border border-[#E7E3DC] bg-white p-6">
        <h2 className="mb-3 text-base font-semibold text-[#1C1917]">
          環境変数（Environment Variables）の確認先と設定一覧
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E7E3DC] text-xs font-semibold text-[#57534E]">
                <th className="py-2.5 pr-4">変数名</th>
                <th className="py-2.5 pr-4">設定場所</th>
                <th className="py-2.5">値・取得方法</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EFEA] text-[13px]">
              <tr>
                <td className="font-data py-3 pr-4 font-medium text-[#1C1917]">OPENAI_API_KEY</td>
                <td className="py-3 pr-4 text-[#57534E]">Cloudflare Workers (Secret)</td>
                <td className="py-3 text-[#44403C]">
                  OpenAI APIキー（<code className="font-data">sk-...</code>）。Render の Environment 画面で読めない場合は{' '}
                  <span className="font-medium">platform.openai.com/api-keys</span> で再発行できます。
                </td>
              </tr>
              <tr>
                <td className="font-data py-3 pr-4 font-medium text-[#1C1917]">DATABASE_URL</td>
                <td className="py-3 pr-4 text-[#57534E]">データ書き出し時のみローカルで使用</td>
                <td className="py-3 text-[#44403C]">
                  旧 Render ダッシュボード → PostgreSQL サービス → Connect の{' '}
                  <span className="font-medium">External Database URL</span> を使用します。
                </td>
              </tr>
              <tr>
                <td className="font-data py-3 pr-4 font-medium text-[#1C1917]">ALLOWED_ORIGIN</td>
                <td className="py-3 pr-4 text-[#57534E]">worker/wrangler.toml</td>
                <td className="py-3 text-[#44403C]">
                  <code className="font-data">https://rubberyuzu.github.io</code>（設定済み）
                </td>
              </tr>
              <tr>
                <td className="font-data py-3 pr-4 font-medium text-[#1C1917]">VITE_API_URL</td>
                <td className="py-3 pr-4 text-[#57534E]">GitHub リポジトリ Settings → Variables</td>
                <td className="py-3 text-[#44403C]">
                  Cloudflare Workers の公開URL（例:{' '}
                  <code className="font-data">https://vocab-archive-api.xxx.workers.dev</code>）
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Step-by-step Commands */}
      <section className="rounded-xl border border-[#E7E3DC] bg-white p-6 space-y-5">
        <h2 className="text-base font-semibold text-[#1C1917]">移管・デプロイ手順</h2>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#292524]">
              1. 旧 Render PostgreSQL からデータを書き出す（既存データがある場合）
            </h3>
            <button
              type="button"
              onClick={() => handleCopy('render', RENDER_EXPORT_SNIPPET)}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#C94A78] hover:underline"
            >
              {copiedId === 'render' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedId === 'render' ? 'コピー済み' : 'コピー'}</span>
            </button>
          </div>
          <pre className="font-data overflow-x-auto rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] p-3 text-xs text-[#1C1917]">
            {RENDER_EXPORT_SNIPPET}
          </pre>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#292524]">
              2. Cloudflare Workers + D1 をデプロイする（待ち時間ゼロ・無料枠〜$5/月）
            </h3>
            <button
              type="button"
              onClick={() => handleCopy('cf', CLOUDFLARE_COMMANDS)}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#C94A78] hover:underline"
            >
              {copiedId === 'cf' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedId === 'cf' ? 'コピー済み' : 'コピー'}</span>
            </button>
          </div>
          <pre className="font-data overflow-x-auto rounded-lg border border-[#E7E3DC] bg-[#FAF9F7] p-3 text-xs leading-relaxed text-[#1C1917]">
            {CLOUDFLARE_COMMANDS}
          </pre>
        </div>

        <div>
          <h3 className="mb-1 text-sm font-semibold text-[#292524]">
            3. GitHub Pages（github.io）を有効化する
          </h3>
          <p className="text-xs leading-relaxed text-[#57534E]">
            GitHub リポジトリの <span className="font-medium text-[#1C1917]">Settings → Secrets and variables → Actions → Variables</span> に{' '}
            <code className="font-data">VITE_API_URL</code> を登録し、<span className="font-medium text-[#1C1917]">Settings → Pages</span> の Source を{' '}
            <span className="font-medium text-[#1C1917]">GitHub Actions</span> にすると、同梱の{' '}
            <code className="font-data">.github/workflows/deploy.yml</code> により <code className="font-data">https://rubberyuzu.github.io/vocab-archive/</code> へ自動デプロイされます。
          </p>
        </div>
      </section>
    </div>
  );
};
