import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ApiKeysConfig,
  ApiKeysStatus,
  DatabaseState,
  EbayApiMarketSnapshot,
  EbayMarketPriceRule,
  ListingStatus,
  ProfitSettings,
  ScrapedProduct,
} from './types.js';
import { mockScraper } from './scrapers/mockScraper.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

export const DEFAULT_SETTINGS: ProfitSettings = {
  usdJpyRate: 155,
  ebayFeeRatePercent: 15,
  shippingJpy: 2000,
  otherCostJpy: 300,
  minProfitJpy: 3000,
};

export const DEFAULT_WATCH_KEYWORDS: string[] = [
  'ピカチュウex SAR',
  'ブラッキーex SAR',
  'リザードンex SAR',
  'リーリエのピッピex SAR',
  'ナンジャモ SAR',
  'ゲンガーVMAX SA',
];

export const DEFAULT_EBAY_MARKET_RULES: EbayMarketPriceRule[] = [
  {
    keyword: '132/106',
    ebayQuery: 'Pikachu ex SAR 132/106 sv8 Japanese Pokemon',
    priceUsd: 330,
    note: 'ピカチュウex SAR (SV8) 相場モック',
  },
  {
    keyword: '349/190',
    ebayQuery: 'Charizard ex SAR 349/190 sv4a Shiny Treasure Japanese',
    priceUsd: 215,
    note: 'リザードンex SAR (SV4a) 相場モック',
  },
  {
    keyword: '217/187',
    ebayQuery: 'Umbreon ex SAR 217/187 sv8a Terastal Festival Japanese',
    priceUsd: 395,
    note: 'ブラッキーex SAR (SV8a) 相場モック',
  },
  {
    keyword: '126/100',
    ebayQuery: "Lillie's Clefairy ex SAR 126/100 sv9 Battle Partners Japanese",
    priceUsd: 295,
    note: 'リーリエのピッピex SAR (SV9) 相場モック',
  },
  {
    keyword: '347/190',
    ebayQuery: 'Mew ex SAR 347/190 sv4a Shiny Treasure Japanese',
    priceUsd: 245,
    note: 'ミュウex SAR (SV4a) 相場モック',
  },
  {
    keyword: '096/071',
    ebayQuery: 'Iono SAR 096/071 sv2D Clay Burst Japanese',
    priceUsd: 495,
    note: 'ナンジャモ SAR (SV2D) 相場モック',
  },
  {
    keyword: '020/019',
    ebayQuery: 'Gengar VMAX SA 020/019 Japanese Pokemon',
    priceUsd: 620,
    note: 'ゲンガーVMAX SA (SGG) 相場モック',
  },
  {
    keyword: '110/098',
    ebayQuery: 'Lugia V SA 110/098 s12 Paradigm Trigger Japanese',
    priceUsd: 420,
    note: 'ルギアV SA (S12) 相場モック',
  },
  {
    keyword: '111/100',
    ebayQuery: 'Giratina V SA 111/100 s11 Lost Abyss Japanese',
    priceUsd: 475,
    note: 'ギラティナV SA (S11) 相場モック',
  },
  {
    keyword: '090/066',
    ebayQuery: 'Greninja ex SAR 090/066 sv5a Crimson Haze Japanese',
    priceUsd: 165,
    note: 'ゲッコウガex SAR (SV5a) 相場モック (スプレッド薄め)',
  },
  {
    keyword: '348/190',
    ebayQuery: 'Gardevoir ex SAR 348/190 sv4a Shiny Treasure Japanese',
    priceUsd: 110,
    note: 'サーナイトex SAR (SV4a) 相場モック (スプレッド薄め)',
  },
  {
    keyword: '173/165',
    ebayQuery: 'Pikachu AR 173/165 sv2a 151 Japanese',
    priceUsd: 35,
    note: 'ピカチュウ AR (151) 相場モック',
  },
];

let state: DatabaseState | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function saveState(next: DatabaseState): void {
  ensureDataDir();
  fs.writeFileSync(DB_FILE, JSON.stringify(next, null, 2), 'utf-8');
  state = next;
}

export async function loadStore(): Promise<DatabaseState> {
  if (state) return state;

  ensureDataDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      state = {
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
        products: Array.isArray(parsed.products) ? parsed.products : [],
        ebayMarketRules: Array.isArray(parsed.ebayMarketRules)
          ? parsed.ebayMarketRules
          : DEFAULT_EBAY_MARKET_RULES,
        watchKeywords: Array.isArray(parsed.watchKeywords)
          ? parsed.watchKeywords
          : [...DEFAULT_WATCH_KEYWORDS],
        apiKeys: parsed.apiKeys ?? {},
        lastScrapedAt: parsed.lastScrapedAt ?? null,
      };
      return state;
    } catch {
      // Fallback to fresh demo seed if file is corrupted
    }
  }

  const demoProducts = await mockScraper.scrape('');
  const initial: DatabaseState = {
    settings: { ...DEFAULT_SETTINGS },
    products: demoProducts,
    ebayMarketRules: [...DEFAULT_EBAY_MARKET_RULES],
    watchKeywords: [...DEFAULT_WATCH_KEYWORDS],
    apiKeys: {},
    lastScrapedAt: new Date().toISOString(),
  };
  saveState(initial);
  return initial;
}

export async function updateSettings(partial: Partial<ProfitSettings>): Promise<ProfitSettings> {
  const db = await loadStore();
  const updated: ProfitSettings = {
    usdJpyRate: Number(partial.usdJpyRate ?? db.settings.usdJpyRate),
    ebayFeeRatePercent: Number(partial.ebayFeeRatePercent ?? db.settings.ebayFeeRatePercent),
    shippingJpy: Number(partial.shippingJpy ?? db.settings.shippingJpy),
    otherCostJpy: Number(partial.otherCostJpy ?? db.settings.otherCostJpy),
    minProfitJpy: Number(partial.minProfitJpy ?? db.settings.minProfitJpy),
  };
  saveState({ ...db, settings: updated });
  return updated;
}

export async function upsertProducts(incoming: ScrapedProduct[]): Promise<ScrapedProduct[]> {
  const db = await loadStore();
  const byId = new Map<string, ScrapedProduct>();
  for (const existing of db.products) {
    byId.set(existing.id, existing);
  }

  for (const item of incoming) {
    const prev = byId.get(item.id);
    if (prev) {
      // Preserve user's manual eBay price, listing status, and memo while updating price & stock!
      const wasListed = prev.listingStatus === 'listed';
      const becameOutOfStock = wasListed && !item.inStock;
      byId.set(item.id, {
        ...prev,
        ...item,
        manualEbayPriceUsd: prev.manualEbayPriceUsd,
        ebayApiMarket: prev.ebayApiMarket,
        ebayQuery: prev.ebayQuery || item.ebayQuery,
        listingStatus: becameOutOfStock ? 'out_of_stock_alert' : prev.listingStatus,
        memo: prev.memo,
      });
    } else {
      byId.set(item.id, item);
    }
  }

  const merged = Array.from(byId.values());
  saveState({
    ...db,
    products: merged,
    lastScrapedAt: new Date().toISOString(),
  });
  return merged;
}

export async function updateProductEbayPrice(
  id: string,
  ebayPriceUsd: number | null,
  ebayQuery?: string
): Promise<ScrapedProduct | null> {
  const db = await loadStore();
  const idx = db.products.findIndex((p) => p.id === id);
  if (idx === -1) return null;

  const updated: ScrapedProduct = {
    ...db.products[idx],
    manualEbayPriceUsd: ebayPriceUsd,
    ...(ebayQuery !== undefined ? { ebayQuery } : {}),
  };

  const nextProducts = [...db.products];
  nextProducts[idx] = updated;
  saveState({ ...db, products: nextProducts });
  return updated;
}

export async function updateProductStatus(
  id: string,
  listingStatus: ListingStatus,
  memo?: string
): Promise<ScrapedProduct | null> {
  const db = await loadStore();
  const idx = db.products.findIndex((p) => p.id === id);
  if (idx === -1) return null;

  const updated: ScrapedProduct = {
    ...db.products[idx],
    listingStatus,
    ...(memo !== undefined ? { memo } : {}),
  };

  const nextProducts = [...db.products];
  nextProducts[idx] = updated;
  saveState({ ...db, products: nextProducts });
  return updated;
}

export async function addManualProduct(input: {
  shopName: string;
  title: string;
  cardCode?: string;
  domesticPriceJpy: number;
  inStock: boolean;
  productUrl: string;
  manualEbayPriceUsd?: number | null;
  ebayQuery?: string;
}): Promise<ScrapedProduct> {
  const db = await loadStore();
  const item: ScrapedProduct = {
    id: `manual-${Date.now()}`,
    source: 'mock',
    shopName: input.shopName.trim() || '手動登録',
    title: input.title.trim(),
    cardCode: input.cardCode?.trim() || undefined,
    domesticPriceJpy: input.domesticPriceJpy,
    inStock: input.inStock,
    stockText: input.inStock ? '在庫あり' : '在庫切れ',
    productUrl: input.productUrl.trim() || '#',
    scrapedAt: new Date().toISOString(),
    manualEbayPriceUsd: input.manualEbayPriceUsd ?? null,
    ebayQuery: input.ebayQuery?.trim() || undefined,
    listingStatus: 'none',
  };
  const nextProducts = [item, ...db.products];
  saveState({ ...db, products: nextProducts });
  return item;
}

export async function deleteProduct(id: string): Promise<boolean> {
  const db = await loadStore();
  const nextProducts = db.products.filter((p) => p.id !== id);
  if (nextProducts.length === db.products.length) return false;
  saveState({ ...db, products: nextProducts });
  return true;
}

export async function resetDemoData(): Promise<DatabaseState> {
  const prev = await loadStore();
  const demoProducts = await mockScraper.scrape('');
  const next: DatabaseState = {
    settings: { ...DEFAULT_SETTINGS },
    products: demoProducts,
    ebayMarketRules: [...DEFAULT_EBAY_MARKET_RULES],
    watchKeywords: prev.watchKeywords?.length ? prev.watchKeywords : [...DEFAULT_WATCH_KEYWORDS],
    apiKeys: prev.apiKeys ?? {},
    lastScrapedAt: new Date().toISOString(),
  };
  saveState(next);
  return next;
}

export async function updateWatchKeywords(keywords: string[]): Promise<string[]> {
  const db = await loadStore();
  const cleaned = Array.from(
    new Set(keywords.map((k) => k.trim()).filter((k) => k.length > 0))
  ).slice(0, 30);
  saveState({ ...db, watchKeywords: cleaned });
  return cleaned;
}

export async function updateProductEbayApiMarket(
  id: string,
  snapshot: EbayApiMarketSnapshot
): Promise<ScrapedProduct | null> {
  const db = await loadStore();
  const idx = db.products.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const nextProducts = [...db.products];
  nextProducts[idx] = {
    ...db.products[idx],
    ebayApiMarket: snapshot,
  };
  saveState({ ...db, products: nextProducts });
  return nextProducts[idx];
}

export async function getResolvedApiKeys(): Promise<ApiKeysConfig> {
  const db = await loadStore();
  return {
    rakutenAppId: (db.apiKeys?.rakutenAppId || process.env.RAKUTEN_APP_ID || '').trim(),
    yahooAppId: (db.apiKeys?.yahooAppId || process.env.YAHOO_APP_ID || '').trim(),
    ebayClientId: (db.apiKeys?.ebayClientId || process.env.EBAY_CLIENT_ID || '').trim(),
    ebayClientSecret: (db.apiKeys?.ebayClientSecret || process.env.EBAY_CLIENT_SECRET || '').trim(),
  };
}

export async function getApiKeysStatus(): Promise<ApiKeysStatus> {
  const db = await loadStore();
  const uiRakuten = (db.apiKeys?.rakutenAppId || '').trim();
  const envRakuten = (process.env.RAKUTEN_APP_ID || '').trim();
  const uiYahoo = (db.apiKeys?.yahooAppId || '').trim();
  const envYahoo = (process.env.YAHOO_APP_ID || '').trim();
  const uiEbay = Boolean(
    (db.apiKeys?.ebayClientId || '').trim() && (db.apiKeys?.ebayClientSecret || '').trim()
  );
  const envEbay = Boolean(
    (process.env.EBAY_CLIENT_ID || '').trim() && (process.env.EBAY_CLIENT_SECRET || '').trim()
  );

  return {
    rakutenConfigured: Boolean(uiRakuten || envRakuten),
    yahooConfigured: Boolean(uiYahoo || envYahoo),
    ebayConfigured: uiEbay || envEbay,
    rakutenSource: uiRakuten ? 'ui' : envRakuten ? 'env' : 'none',
    yahooSource: uiYahoo ? 'ui' : envYahoo ? 'env' : 'none',
    ebaySource: uiEbay ? 'ui' : envEbay ? 'env' : 'none',
  };
}

export async function saveApiKeys(partial: Partial<ApiKeysConfig>): Promise<ApiKeysStatus> {
  const db = await loadStore();
  const nextApiKeys: Partial<ApiKeysConfig> = {
    ...(db.apiKeys ?? {}),
  };
  if (partial.rakutenAppId !== undefined) {
    nextApiKeys.rakutenAppId = partial.rakutenAppId.trim();
  }
  if (partial.yahooAppId !== undefined) {
    nextApiKeys.yahooAppId = partial.yahooAppId.trim();
  }
  if (partial.ebayClientId !== undefined) {
    nextApiKeys.ebayClientId = partial.ebayClientId.trim();
  }
  if (partial.ebayClientSecret !== undefined) {
    nextApiKeys.ebayClientSecret = partial.ebayClientSecret.trim();
  }
  saveState({ ...db, apiKeys: nextApiKeys });
  return getApiKeysStatus();
}
