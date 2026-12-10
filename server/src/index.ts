import express from 'express';
import cors from 'cors';
import { loadLocalEnv } from './env.js';
import {
  addManualProduct,
  deleteProduct,
  getApiKeysStatus,
  loadStore,
  resetDemoData,
  saveApiKeys,
  updateProductEbayPrice,
  updateProductStatus,
  updateSettings,
  upsertProducts,
} from './store.js';
import { calculateProfit } from './profit.js';
import { SCRAPERS } from './scrapers/index.js';
import { EvaluatedProduct, ListingStatus, ScrapeSourceReport, SourceId } from './types.js';

loadLocalEnv();

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json());

function evaluateAll(
  products: Awaited<ReturnType<typeof loadStore>>['products'],
  settings: Awaited<ReturnType<typeof loadStore>>['settings'],
  ebayMarketRules: Awaited<ReturnType<typeof loadStore>>['ebayMarketRules']
): EvaluatedProduct[] {
  return products
    .map((p) => ({
      ...p,
      profit: calculateProfit(p, settings, ebayMarketRules),
    }))
    .sort((a, b) => (b.profit.netProfitJpy ?? -999999) - (a.profit.netProfitJpy ?? -999999));
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.get('/api/settings', async (_req, res) => {
  const db = await loadStore();
  res.json(db.settings);
});

app.put('/api/settings', async (req, res) => {
  try {
    const updated = await updateSettings(req.body ?? {});
    const db = await loadStore();
    res.json({
      settings: updated,
      products: evaluateAll(db.products, updated, db.ebayMarketRules),
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid settings' });
  }
});

app.get('/api/api-keys', async (_req, res) => {
  const status = await getApiKeysStatus();
  res.json(status);
});

app.put('/api/api-keys', async (req, res) => {
  const { rakutenAppId, yahooAppId } = (req.body ?? {}) as {
    rakutenAppId?: string;
    yahooAppId?: string;
  };
  const status = await saveApiKeys({
    ...(rakutenAppId !== undefined ? { rakutenAppId } : {}),
    ...(yahooAppId !== undefined ? { yahooAppId } : {}),
  });
  res.json(status);
});

app.get('/api/products', async (_req, res) => {
  const db = await loadStore();
  const apiKeysStatus = await getApiKeysStatus();
  res.json({
    settings: db.settings,
    apiKeysStatus,
    lastScrapedAt: db.lastScrapedAt,
    products: evaluateAll(db.products, db.settings, db.ebayMarketRules),
  });
});

app.post('/api/scrape', async (req, res) => {
  const { source = 'mock', keyword = '' } = (req.body ?? {}) as {
    source?: SourceId | 'all_api' | 'all_live' | 'all';
    keyword?: string;
  };

  const targetSources: SourceId[] =
    source === 'all'
      ? ['mock', 'rakuten', 'yahoo', 'cardrush', 'hareruya2']
      : source === 'all_api'
        ? ['rakuten', 'yahoo']
        : source === 'all_live'
          ? ['cardrush', 'hareruya2']
          : [source];

  const reports: ScrapeSourceReport[] = [];
  const collected = [];

  for (const src of targetSources) {
    const scraper = SCRAPERS[src];
    if (!scraper) continue;
    const started = Date.now();
    try {
      const items = await scraper.scrape(keyword);
      collected.push(...items);
      reports.push({
        source: src,
        shopName: scraper.shopName,
        ok: true,
        count: items.length,
        durationMs: Date.now() - started,
      });
    } catch (err) {
      reports.push({
        source: src,
        shopName: scraper.shopName,
        ok: false,
        count: 0,
        durationMs: Date.now() - started,
        error: err instanceof Error ? err.message : 'スクレイピング中にエラーが発生しました',
      });
    }
  }

  if (collected.length > 0) {
    await upsertProducts(collected);
  }

  const db = await loadStore();
  res.json({
    reports,
    lastScrapedAt: db.lastScrapedAt,
    products: evaluateAll(db.products, db.settings, db.ebayMarketRules),
  });
});

app.post('/api/products', async (req, res) => {
  try {
    const body = req.body ?? {};
    if (!body.title || !body.domesticPriceJpy) {
      res.status(400).json({ error: '商品名と国内仕入れ価格は必須です' });
      return;
    }
    await addManualProduct({
      shopName: String(body.shopName || '手動登録'),
      title: String(body.title),
      cardCode: body.cardCode ? String(body.cardCode) : undefined,
      domesticPriceJpy: Number(body.domesticPriceJpy),
      inStock: body.inStock !== false,
      productUrl: String(body.productUrl || '#'),
      manualEbayPriceUsd:
        body.manualEbayPriceUsd !== undefined && body.manualEbayPriceUsd !== ''
          ? Number(body.manualEbayPriceUsd)
          : null,
      ebayQuery: body.ebayQuery ? String(body.ebayQuery) : undefined,
    });
    const db = await loadStore();
    res.status(201).json({
      products: evaluateAll(db.products, db.settings, db.ebayMarketRules),
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : '登録に失敗しました' });
  }
});

app.patch('/api/products/:id/ebay-price', async (req, res) => {
  const { id } = req.params;
  const { ebayPriceUsd, ebayQuery } = (req.body ?? {}) as {
    ebayPriceUsd?: number | null;
    ebayQuery?: string;
  };

  const parsedPrice =
    ebayPriceUsd === null || ebayPriceUsd === undefined || Number.isNaN(Number(ebayPriceUsd))
      ? null
      : Number(ebayPriceUsd);

  const updated = await updateProductEbayPrice(id, parsedPrice, ebayQuery);
  if (!updated) {
    res.status(404).json({ error: '商品が見つかりません' });
    return;
  }

  const db = await loadStore();
  res.json({
    products: evaluateAll(db.products, db.settings, db.ebayMarketRules),
  });
});

app.patch('/api/products/:id/status', async (req, res) => {
  const { id } = req.params;
  const { listingStatus, memo } = (req.body ?? {}) as {
    listingStatus: ListingStatus;
    memo?: string;
  };

  const updated = await updateProductStatus(id, listingStatus, memo);
  if (!updated) {
    res.status(404).json({ error: '商品が見つかりません' });
    return;
  }

  const db = await loadStore();
  res.json({
    products: evaluateAll(db.products, db.settings, db.ebayMarketRules),
  });
});

app.delete('/api/products/:id', async (req, res) => {
  const deleted = await deleteProduct(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: '商品が見つかりません' });
    return;
  }
  const db = await loadStore();
  res.json({
    products: evaluateAll(db.products, db.settings, db.ebayMarketRules),
  });
});

app.post('/api/products/reset-demo', async (_req, res) => {
  const db = await resetDemoData();
  res.json({
    settings: db.settings,
    lastScrapedAt: db.lastScrapedAt,
    products: evaluateAll(db.products, db.settings, db.ebayMarketRules),
  });
});

app.get('/api/export/csv', async (req, res) => {
  const pickupOnly = req.query.pickupOnly !== 'false';
  const db = await loadStore();
  const evaluated = evaluateAll(db.products, db.settings, db.ebayMarketRules);
  const rows = pickupOnly ? evaluated.filter((p) => p.profit.isPickup) : evaluated;

  const header = [
    'ショップ',
    '商品名',
    '型番',
    '在庫',
    '国内仕入れ(円)',
    'eBay価格(USD)',
    'eBay価格(円)',
    'eBay手数料(円)',
    '国際送料(円)',
    '見込み純利益(円)',
    '利益率(%)',
    'ステータス',
    '仕入れURL',
    'eBay相場確認URL',
  ];

  const escapeCsv = (val: unknown) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [
    header.map(escapeCsv).join(','),
    ...rows.map((r) =>
      [
        r.shopName,
        r.title,
        r.cardCode ?? '',
        r.inStock ? r.stockText : '在庫切れ',
        r.domesticPriceJpy,
        r.profit.ebayPriceUsd ?? '',
        r.profit.ebayPriceJpy ?? '',
        r.profit.ebayFeeJpy ?? '',
        r.profit.shippingJpy,
        r.profit.netProfitJpy ?? '',
        r.profit.roiPercent ?? '',
        r.listingStatus ?? 'none',
        r.productUrl,
        r.profit.ebaySoldSearchUrl,
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  // UTF-8 BOM for Excel compatibility
  const csv = '\uFEFF' + lines.join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="pokemon-ebay-pickups.csv"');
  res.send(csv);
});

app.listen(PORT, () => {
  console.log(`🚀 PokeEbay Arbitrage API server running at http://localhost:${PORT}`);
});
