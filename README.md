# Kosmeto（コスメ管理）
Ŝranketoと同じ構成です（Vercel＋Supabase、AIはサーバー側のAPIキー）。

1. Supabase: 新規プロジェクト → SQL Editorで `supabase.sql` を実行 → Authentication > Email で Confirm email をオフ → Project URL と anon key をメモ
2. GitHubに `kosmeto` リポジトリを作ってpush
3. Vercelで Import（Framework: Other）。Environment Variables: `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `ANTHROPIC_API_KEY`
4. スマホのSafariで開き「ホーム画面に追加」

## ファイル
index.html, app.js, style.css … アプリ本体 / api/config.js … 接続先を画面に渡す / api/ai.js … メイク提案 / supabase.sql … テーブル作成
