# PokeEbay Arbitrage

国内ポケモンカード販売サイトの在庫・価格をスクレイピングし、eBay無在庫販売向けのスプレッド（純利益 ¥3,000以上）をピックアップする **Node.js + React** ローカルWebアプリケーションです。

## 主な機能

- **国内在庫データ取得（公式API優先＋スクレイピング対応）**
  - **楽天市場 公式API** (`server/src/scrapers/rakutenApi.ts`) — 規約順守・安全・高速
  - **Yahoo!ショッピング 公式API v3** (`server/src/scrapers/yahooApi.ts`) — 規約順守・安全・高速
  - カードラッシュ (`server/src/scrapers/cardrushScraper.ts`)
  - 晴れる屋2 (`server/src/scrapers/hareruya2Scraper.ts`)
  - デモ用モックデータ (`server/src/scrapers/mockScraper.ts`)
- **純利益ベースのスプレッド計算**
  - `見込み純利益 = eBay価格(USD × 為替) − eBay手数料 − 国際送料 − 梱包/その他経費 − 国内仕入れ値`
  - 為替レート・手数料率・国際送料・最低純利益ライン（デフォルト ¥3,000）をUIからリアルタイム調整可能
- **eBay相場管理**
  - 各商品のeBay価格(USD)を一覧上でインライン編集＆即時再計算
  - ワンクリックでeBay Sold Listings検索ページを確認可能
  - 将来的にeBay公式 Browse API を接続しやすいプロバイダー構成 (`server/src/ebay/provider.ts`)
- **在庫・出品管理 & CSV出力**
  - 「純利益 ¥3,000以上のみ」「在庫ありのみ」トグル、ROI/利益順ソート
  - 無在庫管理ステータス（未設定 / 出品候補 / 出品中 / 在庫切れ注意）
  - 手動商品登録モーダル、Excel対応（UTF-8 BOM）CSVエクスポート

## セットアップ & 起動

Node.js 20+ を推奨します。

```bash
# 依存パッケージを一括インストール
npm run install:all

# (任意) 楽天API / Yahoo!ショッピングAPIキーを .env で設定する場合
cp server/.env.example server/.env
# ※アプリ起動後、画面右上の「APIキー設定」ボタンからも登録できます

# ローカルサーバー起動 (API: http://localhost:3001 / Web: http://localhost:5173)
npm run dev
```

ブラウザで `http://localhost:5173` を開いて利用してください。

## 構成

- `server/` — Node.js + Express + TypeScript + Cheerio (API & スクレイパー)
- `client/` — React + TypeScript + Vite (管理ダッシュボードUI)

## 注意事項

- 実サイトへのスクレイピングを行う際は、各サイトの利用規約およびrobots.txtを遵守し、過度なリクエストを行わないようご注意ください。
- アクセス制限やボット対策ページが返された場合は回避せず、エラーとして画面に表示します。
