import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Filter,
  Globe,
  KeyRound,
  Layers,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  createManualProduct,
  fetchEbayPriceForProduct,
  fetchEbayPricesBatch,
  fetchProducts,
  removeProduct,
  resetDemo,
  runBatchResearch,
  runScrape,
  saveApiKeys,
  saveSettings,
  saveWatchKeywords,
  updateEbayPrice,
  updateListingStatus,
} from './api';
import {
  ApiKeysStatus,
  EvaluatedProduct,
  ListingStatus,
  ProfitSettings,
  ScrapeSourceReport,
  ScrapeTarget,
} from './types';

const DEFAULT_SETTINGS: ProfitSettings = {
  usdJpyRate: 155,
  ebayFeeRatePercent: 15,
  shippingJpy: 2000,
  otherCostJpy: 300,
  minProfitJpy: 3000,
};

const QUICK_KEYWORDS = ['SAR', 'ピカチュウ', 'リザードン', 'ブラッキー', 'リーリエ', 'ナンジャモ'];

function formatJpy(value: number | null): string {
  if (value === null || Number.isNaN(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}¥${value.toLocaleString('ja-JP')}`;
}

function formatPriceJpy(value: number | null): string {
  if (value === null || Number.isNaN(value)) return '—';
  return `¥${value.toLocaleString('ja-JP')}`;
}

export default function App() {
  const [products, setProducts] = useState<EvaluatedProduct[]>([]);
  const [settings, setSettings] = useState<ProfitSettings>(DEFAULT_SETTINGS);
  const [settingsDraft, setSettingsDraft] = useState<ProfitSettings>(DEFAULT_SETTINGS);
  const [lastScrapedAt, setLastScrapedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [scraping, setScraping] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Scrape controls
  const [scrapeSource, setScrapeSource] = useState<ScrapeTarget>('all_api');
  const [scrapeKeyword, setScrapeKeyword] = useState('SAR');
  const [scrapeReports, setScrapeReports] = useState<ScrapeSourceReport[]>([]);

  // Official API keys status & modal
  const [apiKeysStatus, setApiKeysStatus] = useState<ApiKeysStatus>({
    rakutenConfigured: false,
    yahooConfigured: false,
    ebayConfigured: false,
    rakutenSource: 'none',
    yahooSource: 'none',
    ebaySource: 'none',
  });
  const [showApiModal, setShowApiModal] = useState(false);
  const [apiKeyForm, setApiKeyForm] = useState({
    rakutenAppId: '',
    yahooAppId: '',
    ebayClientId: '',
    ebayClientSecret: '',
  });
  const [savingApiKeys, setSavingApiKeys] = useState(false);

  // Watch keywords & batch research
  const [watchKeywords, setWatchKeywords] = useState<string[]>([]);
  const [newWatchKeyword, setNewWatchKeyword] = useState('');
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchSummary, setBatchSummary] = useState<string | null>(null);

  // eBay API fetching state
  const [fetchingEbayId, setFetchingEbayId] = useState<string | null>(null);
  const [fetchingEbayBatch, setFetchingEbayBatch] = useState(false);

  // Filters
  const [pickupOnly, setPickupOnly] = useState(true);
  const [inStockOnly, setInStockOnly] = useState(true);
  const [filterText, setFilterText] = useState('');
  const [sortBy, setSortBy] = useState<'profit' | 'roi' | 'domestic_asc' | 'ebay_desc'>('profit');

  // Inline eBay price editing draft map (productId -> string)
  const [ebayDrafts, setEbayDrafts] = useState<Record<string, string>>({});

  // Manual add modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [manualForm, setManualForm] = useState({
    shopName: 'カードラッシュ',
    title: '',
    cardCode: '',
    domesticPriceJpy: '',
    manualEbayPriceUsd: '',
    productUrl: '',
    ebayQuery: '',
    inStock: true,
  });

  useEffect(() => {
    (async () => {
      try {
        const data = await fetchProducts();
        setProducts(data.products);
        setSettings(data.settings);
        setSettingsDraft(data.settings);
        setApiKeysStatus(data.apiKeysStatus);
        setWatchKeywords(data.watchKeywords ?? []);
        setLastScrapedAt(data.lastScrapedAt);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'データ取得に失敗しました');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const kpi = useMemo(() => {
    const inStockCount = products.filter((p) => p.inStock).length;
    const pickups = products.filter((p) => p.profit.isPickup);
    const maxProfit = pickups.reduce(
      (max, p) => Math.max(max, p.profit.netProfitJpy ?? 0),
      0
    );
    const managedCount = products.filter(
      (p) => p.listingStatus === 'listed' || p.listingStatus === 'candidate'
    ).length;
    return {
      total: products.length,
      inStockCount,
      pickupCount: pickups.length,
      maxProfit,
      managedCount,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return products
      .filter((p) => {
        if (pickupOnly && !p.profit.isPickup) return false;
        if (inStockOnly && !p.inStock) return false;
        if (q) {
          const hay = `${p.title} ${p.cardCode ?? ''} ${p.shopName} ${p.ebayQuery ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'roi':
            return (b.profit.roiPercent ?? -9999) - (a.profit.roiPercent ?? -9999);
          case 'domestic_asc':
            return a.domesticPriceJpy - b.domesticPriceJpy;
          case 'ebay_desc':
            return (b.profit.ebayPriceUsd ?? 0) - (a.profit.ebayPriceUsd ?? 0);
          case 'profit':
          default:
            return (b.profit.netProfitJpy ?? -999999) - (a.profit.netProfitJpy ?? -999999);
        }
      });
  }, [products, pickupOnly, inStockOnly, filterText, sortBy]);

  async function handleScrape(e: FormEvent) {
    e.preventDefault();
    setScraping(true);
    setErrorMsg(null);
    try {
      const res = await runScrape(scrapeSource, scrapeKeyword);
      setProducts(res.products);
      setLastScrapedAt(res.lastScrapedAt);
      setScrapeReports(res.reports);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'スクレイピングに失敗しました');
    } finally {
      setScraping(false);
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setErrorMsg(null);
    try {
      const res = await saveSettings(settingsDraft);
      setSettings(res.settings);
      setSettingsDraft(res.settings);
      setProducts(res.products);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '設定保存に失敗しました');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleCommitEbayPrice(product: EvaluatedProduct) {
    const raw = ebayDrafts[product.id];
    if (raw === undefined) return;
    const trimmed = raw.trim();
    const parsed = trimmed === '' ? null : Number(trimmed);
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) return;
    try {
      const res = await updateEbayPrice(product.id, parsed);
      setProducts(res.products);
      setEbayDrafts((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'eBay価格の更新に失敗しました');
    }
  }

  async function handleStatusChange(id: string, status: ListingStatus) {
    try {
      const res = await updateListingStatus(id, status);
      setProducts(res.products);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ステータス更新に失敗しました');
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await removeProduct(id);
      setProducts(res.products);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '削除に失敗しました');
    }
  }

  async function handleResetDemo() {
    setErrorMsg(null);
    try {
      const res = await resetDemo();
      setProducts(res.products);
      setSettings(res.settings);
      setSettingsDraft(res.settings);
      setLastScrapedAt(res.lastScrapedAt);
      setScrapeReports([]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '初期化に失敗しました');
    }
  }

  async function handleSaveApiKeys(e: FormEvent) {
    e.preventDefault();
    setSavingApiKeys(true);
    setErrorMsg(null);
    try {
      const payload: {
        rakutenAppId?: string;
        yahooAppId?: string;
        ebayClientId?: string;
        ebayClientSecret?: string;
      } = {};
      if (apiKeyForm.rakutenAppId.trim()) payload.rakutenAppId = apiKeyForm.rakutenAppId.trim();
      if (apiKeyForm.yahooAppId.trim()) payload.yahooAppId = apiKeyForm.yahooAppId.trim();
      if (apiKeyForm.ebayClientId.trim()) payload.ebayClientId = apiKeyForm.ebayClientId.trim();
      if (apiKeyForm.ebayClientSecret.trim()) {
        payload.ebayClientSecret = apiKeyForm.ebayClientSecret.trim();
      }
      const status = await saveApiKeys(payload);
      setApiKeysStatus(status);
      setApiKeyForm({
        rakutenAppId: '',
        yahooAppId: '',
        ebayClientId: '',
        ebayClientSecret: '',
      });
      setShowApiModal(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'APIキー保存に失敗しました');
    } finally {
      setSavingApiKeys(false);
    }
  }

  async function handleAddWatchKeyword(e: FormEvent) {
    e.preventDefault();
    const kw = newWatchKeyword.trim();
    if (!kw || watchKeywords.includes(kw)) return;
    try {
      const res = await saveWatchKeywords([...watchKeywords, kw]);
      setWatchKeywords(res.watchKeywords);
      setNewWatchKeyword('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'キーワード追加に失敗しました');
    }
  }

  async function handleRemoveWatchKeyword(kw: string) {
    try {
      const res = await saveWatchKeywords(watchKeywords.filter((k) => k !== kw));
      setWatchKeywords(res.watchKeywords);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'キーワード削除に失敗しました');
    }
  }

  async function handleRunBatchResearch() {
    if (watchKeywords.length === 0) return;
    setBatchRunning(true);
    setBatchSummary(null);
    setErrorMsg(null);
    try {
      const res = await runBatchResearch(scrapeSource, watchKeywords);
      setProducts(res.products);
      setLastScrapedAt(res.lastScrapedAt);
      const errCount = res.reports.filter((r) => !r.ok).length;
      setBatchSummary(
        `一括リサーチ完了: ${res.keywordCount}キーワード巡回 / ${res.totalCollected}件取得 / ピックアップ ${res.pickupCount}件${
          errCount > 0 ? ` (エラー ${errCount}件)` : ''
        }`
      );
      setScrapeReports(res.reports.slice(0, 8));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '一括リサーチに失敗しました');
    } finally {
      setBatchRunning(false);
    }
  }

  async function handleFetchEbaySingle(product: EvaluatedProduct) {
    setFetchingEbayId(product.id);
    setErrorMsg(null);
    try {
      const res = await fetchEbayPriceForProduct(product.id, product.profit.ebayQueryUsed);
      setProducts(res.products);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'eBay相場の取得に失敗しました');
    } finally {
      setFetchingEbayId(null);
    }
  }

  async function handleFetchEbayBatch() {
    setFetchingEbayBatch(true);
    setErrorMsg(null);
    setBatchSummary(null);
    try {
      const res = await fetchEbayPricesBatch(15);
      setProducts(res.products);
      if (res.errors.length > 0 && res.successCount === 0) {
        setErrorMsg(res.errors[0].error);
      } else {
        setBatchSummary(
          `eBay公式API相場更新: ${res.successCount}/${res.attempted}件取得完了${
            res.errors.length > 0 ? ` (一部エラー ${res.errors.length}件)` : ''
          }`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'eBay一括取得に失敗しました');
    } finally {
      setFetchingEbayBatch(false);
    }
  }

  async function handleAddManual(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await createManualProduct({
        shopName: manualForm.shopName,
        title: manualForm.title,
        cardCode: manualForm.cardCode || undefined,
        domesticPriceJpy: Number(manualForm.domesticPriceJpy),
        inStock: manualForm.inStock,
        productUrl: manualForm.productUrl || '#',
        manualEbayPriceUsd: manualForm.manualEbayPriceUsd
          ? Number(manualForm.manualEbayPriceUsd)
          : null,
        ebayQuery: manualForm.ebayQuery || undefined,
      });
      setProducts(res.products);
      setShowAddModal(false);
      setManualForm({
        shopName: 'カードラッシュ',
        title: '',
        cardCode: '',
        domesticPriceJpy: '',
        manualEbayPriceUsd: '',
        productUrl: '',
        ebayQuery: '',
        inStock: true,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '手動登録に失敗しました');
    }
  }

  return (
    <div className="app-shell">
      <header className="header">
        <div className="brand">
          <div className="brand-icon">
            <Sparkles size={22} />
          </div>
          <div>
            <h1>PokeEbay Arbitrage</h1>
            <p>
              国内ポケカ在庫スクレイピング × eBay無在庫スプレッド抽出（純利益 ¥
              {settings.minProfitJpy.toLocaleString('ja-JP')}以上）
              {lastScrapedAt && (
                <> ・ 最終取得: {new Date(lastScrapedAt).toLocaleString('ja-JP')}</>
              )}
            </p>
          </div>
        </div>
        <div className="header-actions">
          <button className="btn" onClick={() => setShowApiModal(true)}>
            <KeyRound size={15} color={apiKeysStatus.rakutenConfigured || apiKeysStatus.yahooConfigured ? '#34d399' : '#fbbf24'} />
            APIキー設定
          </button>
          <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
            <Plus size={16} />
            手動登録
          </button>
          <a
            className="btn"
            href={`/api/export/csv?pickupOnly=${pickupOnly ? 'true' : 'false'}`}
            download
          >
            <Download size={16} />
            CSV出力
          </a>
          <button className="btn" onClick={handleResetDemo} title="デモデータにリセット">
            <RotateCcw size={15} />
            デモ初期化
          </button>
        </div>
      </header>

      {errorMsg && (
        <div className="panel" style={{ borderColor: 'rgba(244,63,94,0.5)', color: '#fda4af' }}>
          <AlertTriangle size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {errorMsg}
        </div>
      )}

      {/* KPI Cards */}
      <section className="kpi-grid">
        <div className="kpi-card highlight">
          <div className="kpi-label">
            <TrendingUp size={15} color="#34d399" />
            ピックアップ対象（純利益 ¥{settings.minProfitJpy.toLocaleString()}以上）
          </div>
          <div className="kpi-value" style={{ color: '#34d399' }}>
            {kpi.pickupCount} 件
          </div>
          <div className="kpi-sub">在庫あり & 手数料・送料控除後</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <Package size={15} color="#60a5fa" />
            収集済み国内在庫
          </div>
          <div className="kpi-value">
            {kpi.inStockCount} <span style={{ fontSize: '0.95rem', color: '#94a3b8' }}>/ {kpi.total} 件</span>
          </div>
          <div className="kpi-sub">在庫あり商品数 / 総収集件数</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <Sparkles size={15} color="#fbbf24" />
            最大見込み純利益
          </div>
          <div className="kpi-value">{formatPriceJpy(kpi.maxProfit)}</div>
          <div className="kpi-sub">1点あたりの最高利益ポテンシャル</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <CheckCircle2 size={15} color="#a78bfa" />
            出品候補・出品中
          </div>
          <div className="kpi-value">{kpi.managedCount} 件</div>
          <div className="kpi-sub">無在庫管理ステータス登録済み</div>
        </div>
      </section>

      {/* Scraper / Official API Control Panel */}
      <section className="panel">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <h2 className="panel-title" style={{ margin: 0 }}>
            <Search size={16} />
            国内在庫データ取得（公式API / スクレイピング）
          </h2>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className={`badge ${apiKeysStatus.rakutenConfigured ? 'badge-pickup' : 'badge-mock'}`}>
              楽天API: {apiKeysStatus.rakutenConfigured ? '設定済み' : '未設定'}
            </span>
            <span className={`badge ${apiKeysStatus.yahooConfigured ? 'badge-pickup' : 'badge-mock'}`}>
              Yahoo! API: {apiKeysStatus.yahooConfigured ? '設定済み' : '未設定'}
            </span>
            <span className={`badge ${apiKeysStatus.ebayConfigured ? 'badge-pickup' : 'badge-mock'}`}>
              eBay API: {apiKeysStatus.ebayConfigured ? '設定済み' : '未設定'}
            </span>
          </div>
        </div>
        <form className="scrape-form" onSubmit={handleScrape}>
          <select
            className="select"
            value={scrapeSource}
            onChange={(e) => setScrapeSource(e.target.value as ScrapeTarget)}
          >
            <option value="all_api">★ 楽天 + Yahoo!ショッピング（公式API・安全）</option>
            <option value="rakuten">楽天市場（公式API）</option>
            <option value="yahoo">Yahoo!ショッピング（公式API）</option>
            <option value="mock">デモデータ（動作確認用サンプル）</option>
            <option value="cardrush">カードラッシュ（HTMLスクレイピング）</option>
            <option value="hareruya2">晴れる屋2（HTMLスクレイピング）</option>
            <option value="all_live">カードラッシュ + 晴れる屋2（HTML両方）</option>
          </select>

          <input
            className="input scrape-input"
            type="text"
            placeholder="検索キーワード（例: ピカチュウ, SAR, 132/106）"
            value={scrapeKeyword}
            onChange={(e) => setScrapeKeyword(e.target.value)}
          />

          <button className="btn btn-emerald" type="submit" disabled={scraping}>
            <RefreshCw size={15} className={scraping ? 'spin' : ''} />
            {scraping ? '取得中...' : '在庫データを取得'}
          </button>
        </form>

        <div className="chips">
          {QUICK_KEYWORDS.map((kw) => (
            <button
              key={kw}
              type="button"
              className="chip"
              onClick={() => setScrapeKeyword(kw)}
            >
              {kw}
            </button>
          ))}
        </div>

        {/* Watch Keywords Batch Research */}
        <div
          style={{
            marginTop: 14,
            paddingTop: 14,
            borderTop: '1px solid var(--border)',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              marginBottom: 8,
            }}
          >
            <div style={{ fontSize: '0.84rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Layers size={15} color="#60a5fa" />
              ウォッチキーワード一括リサーチ（{watchKeywords.length}件登録中）
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleRunBatchResearch}
                disabled={batchRunning || watchKeywords.length === 0}
              >
                <RefreshCw size={14} className={batchRunning ? 'spin' : ''} />
                {batchRunning ? '一括巡回中...' : 'ウォッチ一括リサーチ実行'}
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleFetchEbayBatch}
                disabled={fetchingEbayBatch}
                title="在庫あり商品のeBay相場を公式Browse APIで一括取得"
              >
                <Globe size={14} className={fetchingEbayBatch ? 'spin' : ''} />
                {fetchingEbayBatch ? 'eBay相場取得中...' : 'eBay相場を一括取得 (API)'}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            {watchKeywords.map((kw) => (
              <span
                key={kw}
                className="chip"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'default' }}
              >
                {kw}
                <button
                  type="button"
                  onClick={() => handleRemoveWatchKeyword(kw)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    padding: 0,
                    display: 'inline-flex',
                  }}
                  title="削除"
                >
                  <X size={12} />
                </button>
              </span>
            ))}
            <form onSubmit={handleAddWatchKeyword} style={{ display: 'inline-flex', gap: 4 }}>
              <input
                className="input"
                style={{ padding: '4px 8px', fontSize: '0.78rem', width: 170 }}
                placeholder="+ ウォッチ語を追加..."
                value={newWatchKeyword}
                onChange={(e) => setNewWatchKeyword(e.target.value)}
              />
              <button className="btn" style={{ padding: '4px 10px', fontSize: '0.78rem' }} type="submit">
                追加
              </button>
            </form>
          </div>

          {batchSummary && (
            <div className="report-list">
              <div className="report-pill ok">
                <CheckCircle2 size={14} />
                {batchSummary}
              </div>
            </div>
          )}
        </div>

        {scrapeReports.length > 0 && (
          <div className="report-list">
            {scrapeReports.map((r) => (
              <div key={r.source} className={`report-pill ${r.ok ? 'ok' : 'err'}`}>
                {r.ok ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                <strong>{r.shopName}:</strong>
                {r.ok ? (
                  <span>
                    {r.count}件取得 ({r.durationMs}ms)
                  </span>
                ) : (
                  <span>{r.error}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Profit Settings Panel */}
      <section className="panel">
        <h2 className="panel-title">
          <Settings2 size={16} />
          純利益・為替シミュレーション設定（eBay価格 − 手数料 − 国際送料 − 諸経費 − 国内仕入れ値）
        </h2>
        <form className="settings-grid" onSubmit={handleSaveSettings}>
          <div className="field">
            <label>USD/JPY 為替レート (円)</label>
            <input
              className="input"
              type="number"
              step="0.5"
              value={settingsDraft.usdJpyRate}
              onChange={(e) =>
                setSettingsDraft({ ...settingsDraft, usdJpyRate: Number(e.target.value) })
              }
            />
          </div>
          <div className="field">
            <label>eBay手数料率 (%)</label>
            <input
              className="input"
              type="number"
              step="0.5"
              value={settingsDraft.ebayFeeRatePercent}
              onChange={(e) =>
                setSettingsDraft({
                  ...settingsDraft,
                  ebayFeeRatePercent: Number(e.target.value),
                })
              }
            />
          </div>
          <div className="field">
            <label>国際送料 (円)</label>
            <input
              className="input"
              type="number"
              step="100"
              value={settingsDraft.shippingJpy}
              onChange={(e) =>
                setSettingsDraft({ ...settingsDraft, shippingJpy: Number(e.target.value) })
              }
            />
          </div>
          <div className="field">
            <label>梱包・その他経費 (円)</label>
            <input
              className="input"
              type="number"
              step="50"
              value={settingsDraft.otherCostJpy}
              onChange={(e) =>
                setSettingsDraft({ ...settingsDraft, otherCostJpy: Number(e.target.value) })
              }
            />
          </div>
          <div className="field">
            <label>ピックアップ最低純利益 (円)</label>
            <input
              className="input"
              type="number"
              step="500"
              value={settingsDraft.minProfitJpy}
              onChange={(e) =>
                setSettingsDraft({ ...settingsDraft, minProfitJpy: Number(e.target.value) })
              }
            />
          </div>
          <div>
            <button
              className="btn btn-primary"
              type="submit"
              disabled={savingSettings}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              {savingSettings ? '保存中...' : '設定を反映'}
            </button>
          </div>
        </form>
      </section>

      {/* Filter Toolbar */}
      <div className="toolbar">
        <div className="toolbar-group">
          <button
            className={`toggle-pill ${pickupOnly ? 'active' : ''}`}
            onClick={() => setPickupOnly((v) => !v)}
          >
            <Filter size={14} />
            純利益 ¥{settings.minProfitJpy.toLocaleString()}以上のみ ({kpi.pickupCount})
          </button>
          <button
            className={`toggle-pill ${inStockOnly ? 'active' : ''}`}
            onClick={() => setInStockOnly((v) => !v)}
          >
            在庫ありのみ ({kpi.inStockCount})
          </button>
        </div>

        <div className="toolbar-group">
          <input
            className="input"
            type="text"
            placeholder="一覧内を絞り込み..."
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
          />
          <select
            className="select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          >
            <option value="profit">見込み純利益が高い順</option>
            <option value="roi">利益率 (ROI) が高い順</option>
            <option value="domestic_asc">国内仕入れ値が安い順</option>
            <option value="ebay_desc">eBay相場 (USD) が高い順</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="table-wrap">
        {loading ? (
          <div className="empty-state">読み込み中...</div>
        ) : filteredProducts.length === 0 ? (
          <div className="empty-state">
            条件に一致する商品がありません。フィルターを解除するか、上部のスクレイピングを実行してください。
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>判定 / 管理</th>
                <th>国内商品・在庫</th>
                <th>国内仕入れ値</th>
                <th>eBay販売相場 (USD / 手動編集可)</th>
                <th>コスト内訳</th>
                <th>見込み純利益 / ROI</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((p) => {
                const draftVal =
                  ebayDrafts[p.id] !== undefined
                    ? ebayDrafts[p.id]
                    : p.profit.ebayPriceUsd !== null
                      ? String(p.profit.ebayPriceUsd)
                      : '';
                const profitClass =
                  p.profit.netProfitJpy === null
                    ? 'profit-low'
                    : p.profit.netProfitJpy >= settings.minProfitJpy
                      ? 'profit-positive'
                      : p.profit.netProfitJpy < 0
                        ? 'profit-negative'
                        : 'profit-low';

                return (
                  <tr key={p.id} className={p.profit.isPickup ? 'pickup-row' : undefined}>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {p.profit.isPickup ? (
                          <span className="badge badge-pickup">★ PICKUP</span>
                        ) : (
                          <span className="badge badge-mock">対象外</span>
                        )}
                        <select
                          className="select"
                          style={{ padding: '4px 6px', fontSize: '0.75rem' }}
                          value={p.listingStatus ?? 'none'}
                          onChange={(e) =>
                            handleStatusChange(p.id, e.target.value as ListingStatus)
                          }
                        >
                          <option value="none">未設定</option>
                          <option value="candidate">出品候補</option>
                          <option value="listed">出品中</option>
                          <option value="out_of_stock_alert">在庫切れ注意</option>
                        </select>
                      </div>
                    </td>

                    <td>
                      <div className="product-title">{p.title}</div>
                      <div className="product-meta">
                        <span>{p.shopName}</span>
                        {p.cardCode && <span>・ {p.cardCode}</span>}
                        <span className={`badge ${p.inStock ? 'badge-stock' : 'badge-oos'}`}>
                          {p.inStock ? p.stockText : '在庫切れ'}
                        </span>
                        {p.productUrl && p.productUrl !== '#' && (
                          <a href={p.productUrl} target="_blank" rel="noreferrer">
                            仕入れページ <ExternalLink size={11} style={{ verticalAlign: 'middle' }} />
                          </a>
                        )}
                      </div>
                    </td>

                    <td className="price-jpy">{formatPriceJpy(p.domesticPriceJpy)}</td>

                    <td>
                      <div className="ebay-edit-box">
                        <span style={{ color: '#94a3b8' }}>$</span>
                        <input
                          className="input ebay-input"
                          type="number"
                          step="1"
                          placeholder="未設定"
                          value={draftVal}
                          onChange={(e) =>
                            setEbayDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          onBlur={() => handleCommitEbayPrice(p)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                        />
                        {p.profit.ebayPriceSource === 'manual' && (
                          <span className="badge badge-manual">手動</span>
                        )}
                        {p.profit.ebayPriceSource === 'ebay_api' && (
                          <span className="badge badge-pickup">eBay API</span>
                        )}
                        {p.profit.ebayPriceSource === 'mock_market' && (
                          <span className="badge badge-mock">モック</span>
                        )}
                        <button
                          type="button"
                          className="btn btn-icon"
                          onClick={() => handleFetchEbaySingle(p)}
                          disabled={fetchingEbayId === p.id}
                          title={`eBay公式APIで相場を取得 (${p.profit.ebayQueryUsed})`}
                        >
                          <Globe size={13} className={fetchingEbayId === p.id ? 'spin' : ''} color="#60a5fa" />
                        </button>
                      </div>
                      {p.ebayApiMarket && (
                        <div className="cost-sub" style={{ marginTop: 2, color: '#6ee7b7' }}>
                          API範囲: ${p.ebayApiMarket.minPriceUsd}〜${p.ebayApiMarket.maxPriceUsd} ({p.ebayApiMarket.listingCount}件)
                        </div>
                      )}
                      <div className="cost-sub" style={{ marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        <a href={p.profit.researchLinks.ebaySoldUrl} target="_blank" rel="noreferrer">
                          eBay Sold <ExternalLink size={10} style={{ verticalAlign: 'middle' }} />
                        </a>
                        <a href={p.profit.researchLinks.ebayActiveUrl} target="_blank" rel="noreferrer">
                          出品中
                        </a>
                        <a href={p.profit.researchLinks.priceChartingUrl} target="_blank" rel="noreferrer">
                          PriceCharting
                        </a>
                        <a href={p.profit.researchLinks.mercariUrl} target="_blank" rel="noreferrer">
                          メルカリ
                        </a>
                        <a href={p.profit.researchLinks.surugayaUrl} target="_blank" rel="noreferrer">
                          駿河屋
                        </a>
                      </div>
                    </td>

                    <td>
                      <div className="cost-sub">
                        売上換算: {formatPriceJpy(p.profit.ebayPriceJpy)}
                      </div>
                      <div className="cost-sub">
                        手数料({settings.ebayFeeRatePercent}%): {formatPriceJpy(p.profit.ebayFeeJpy)}
                      </div>
                      <div className="cost-sub">
                        送料+諸経費: {formatPriceJpy(p.profit.shippingJpy + p.profit.otherCostJpy)}
                      </div>
                    </td>

                    <td>
                      <div className={profitClass}>{formatJpy(p.profit.netProfitJpy)}</div>
                      <div className="cost-sub">
                        ROI: {p.profit.roiPercent !== null ? `${p.profit.roiPercent}%` : '—'}
                      </div>
                    </td>

                    <td>
                      <button
                        className="btn btn-icon"
                        onClick={() => handleDelete(p.id)}
                        title="削除"
                      >
                        <Trash2 size={15} color="#94a3b8" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* API Key Settings Modal */}
      {showApiModal && (
        <div className="modal-backdrop" onClick={() => setShowApiModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>公式APIキー設定（楽天 / Yahoo!ショッピング）</h2>
            <p style={{ fontSize: '0.82rem', color: '#94a3b8', marginTop: 0 }}>
              キーはローカルの <code>server/data/db.json</code>（Git除外済み）に保存されます。
              <code>server/.env</code> での設定にも対応しています。
            </p>
            <form onSubmit={handleSaveApiKeys}>
              <div className="modal-grid">
                <div className="field full">
                  <label>
                    楽天市場 アプリケーションID (RAKUTEN_APP_ID){' '}
                    <span className={`badge ${apiKeysStatus.rakutenConfigured ? 'badge-pickup' : 'badge-mock'}`}>
                      {apiKeysStatus.rakutenConfigured ? `設定済み (${apiKeysStatus.rakutenSource})` : '未設定'}
                    </span>
                  </label>
                  <input
                    className="input"
                    type="password"
                    placeholder="例: 1012345678901234567（変更する場合のみ入力）"
                    value={apiKeyForm.rakutenAppId}
                    onChange={(e) =>
                      setApiKeyForm({ ...apiKeyForm, rakutenAppId: e.target.value })
                    }
                  />
                  <div className="cost-sub" style={{ marginTop: 4 }}>
                    <a href="https://webservice.rakuten.co.jp/" target="_blank" rel="noreferrer">
                      Rakuten Developers で無料発行 <ExternalLink size={11} style={{ verticalAlign: 'middle' }} />
                    </a>
                  </div>
                </div>

                <div className="field full">
                  <label>
                    Yahoo!ショッピング Client ID (YAHOO_APP_ID){' '}
                    <span className={`badge ${apiKeysStatus.yahooConfigured ? 'badge-pickup' : 'badge-mock'}`}>
                      {apiKeysStatus.yahooConfigured ? `設定済み (${apiKeysStatus.yahooSource})` : '未設定'}
                    </span>
                  </label>
                  <input
                    className="input"
                    type="password"
                    placeholder="例: dj00aiZpPV...（変更する場合のみ入力）"
                    value={apiKeyForm.yahooAppId}
                    onChange={(e) =>
                      setApiKeyForm({ ...apiKeyForm, yahooAppId: e.target.value })
                    }
                  />
                  <div className="cost-sub" style={{ marginTop: 4 }}>
                    <a href="https://e.developer.yahoo.co.jp/" target="_blank" rel="noreferrer">
                      Yahoo!デベロッパーネットワークで無料発行 <ExternalLink size={11} style={{ verticalAlign: 'middle' }} />
                    </a>
                  </div>
                </div>

                <div className="field full">
                  <label>
                    eBay 公式 Browse API (EBAY_CLIENT_ID / SECRET){' '}
                    <span className={`badge ${apiKeysStatus.ebayConfigured ? 'badge-pickup' : 'badge-mock'}`}>
                      {apiKeysStatus.ebayConfigured ? `設定済み (${apiKeysStatus.ebaySource})` : '未設定'}
                    </span>
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <input
                      className="input"
                      type="password"
                      placeholder="Client ID (App ID)"
                      value={apiKeyForm.ebayClientId}
                      onChange={(e) =>
                        setApiKeyForm({ ...apiKeyForm, ebayClientId: e.target.value })
                      }
                    />
                    <input
                      className="input"
                      type="password"
                      placeholder="Client Secret (Cert ID)"
                      value={apiKeyForm.ebayClientSecret}
                      onChange={(e) =>
                        setApiKeyForm({ ...apiKeyForm, ebayClientSecret: e.target.value })
                      }
                    />
                  </div>
                  <div className="cost-sub" style={{ marginTop: 4 }}>
                    <a href="https://developer.ebay.com/" target="_blank" rel="noreferrer">
                      eBay Developers Program で無料発行 <ExternalLink size={11} style={{ verticalAlign: 'middle' }} />
                    </a>
                  </div>
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn" onClick={() => setShowApiModal(false)}>
                  閉じる
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingApiKeys}>
                  {savingApiKeys ? '保存中...' : '保存する'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Add Modal */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>国内仕入れ商品を手動登録</h2>
            <form onSubmit={handleAddManual}>
              <div className="modal-grid">
                <div className="field full">
                  <label>商品名 *</label>
                  <input
                    className="input"
                    required
                    placeholder="例: ピカチュウex SAR 132/106"
                    value={manualForm.title}
                    onChange={(e) => setManualForm({ ...manualForm, title: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>ショップ名</label>
                  <input
                    className="input"
                    value={manualForm.shopName}
                    onChange={(e) => setManualForm({ ...manualForm, shopName: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>型番 (任意)</label>
                  <input
                    className="input"
                    placeholder="SV8 132/106"
                    value={manualForm.cardCode}
                    onChange={(e) => setManualForm({ ...manualForm, cardCode: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>国内仕入れ価格 (円) *</label>
                  <input
                    className="input"
                    type="number"
                    required
                    placeholder="32000"
                    value={manualForm.domesticPriceJpy}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, domesticPriceJpy: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label>eBay想定売価 (USD)</label>
                  <input
                    className="input"
                    type="number"
                    placeholder="310"
                    value={manualForm.manualEbayPriceUsd}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, manualEbayPriceUsd: e.target.value })
                    }
                  />
                </div>
                <div className="field full">
                  <label>仕入れページURL</label>
                  <input
                    className="input"
                    type="url"
                    placeholder="https://..."
                    value={manualForm.productUrl}
                    onChange={(e) => setManualForm({ ...manualForm, productUrl: e.target.value })}
                  />
                </div>
                <div className="field full">
                  <label>eBay検索キーワード (任意)</label>
                  <input
                    className="input"
                    placeholder="Pikachu ex SAR 132/106 Japanese"
                    value={manualForm.ebayQuery}
                    onChange={(e) => setManualForm({ ...manualForm, ebayQuery: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn" onClick={() => setShowAddModal(false)}>
                  キャンセル
                </button>
                <button type="submit" className="btn btn-primary">
                  登録する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
