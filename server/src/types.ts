export type SourceId = 'mock' | 'rakuten' | 'yahoo' | 'cardrush' | 'hareruya2';

export type ListingStatus = 'none' | 'candidate' | 'listed' | 'out_of_stock_alert';

export interface ScrapedProduct {
  id: string;
  source: SourceId;
  shopName: string;
  title: string;
  cardCode?: string;
  condition?: string;
  domesticPriceJpy: number;
  inStock: boolean;
  stockText: string;
  productUrl: string;
  imageUrl?: string;
  scrapedAt: string;
  /** Optional English / eBay search query hint */
  ebayQuery?: string;
  /** User-overridden eBay selling price in USD */
  manualEbayPriceUsd?: number | null;
  /** User workflow status for dropshipping management */
  listingStatus?: ListingStatus;
  memo?: string;
}

export interface ProfitSettings {
  usdJpyRate: number;
  ebayFeeRatePercent: number;
  shippingJpy: number;
  otherCostJpy: number;
  minProfitJpy: number;
}

export interface EbayMarketPriceRule {
  keyword: string;
  ebayQuery: string;
  priceUsd: number;
  note?: string;
}

export interface ProfitBreakdown {
  ebayPriceUsd: number | null;
  ebayPriceSource: 'manual' | 'mock_market' | 'unmatched';
  ebayPriceJpy: number | null;
  ebayFeeJpy: number | null;
  shippingJpy: number;
  otherCostJpy: number;
  grossSpreadJpy: number | null;
  netProfitJpy: number | null;
  roiPercent: number | null;
  isPickup: boolean;
  ebaySoldSearchUrl: string;
}

export interface EvaluatedProduct extends ScrapedProduct {
  profit: ProfitBreakdown;
}

export interface ScrapeSourceReport {
  source: SourceId;
  shopName: string;
  ok: boolean;
  count: number;
  durationMs: number;
  error?: string;
}

export interface ApiKeysConfig {
  rakutenAppId: string;
  yahooAppId: string;
}

export interface ApiKeysStatus {
  rakutenConfigured: boolean;
  yahooConfigured: boolean;
  rakutenSource: 'env' | 'ui' | 'none';
  yahooSource: 'env' | 'ui' | 'none';
}

export interface DatabaseState {
  settings: ProfitSettings;
  products: ScrapedProduct[];
  ebayMarketRules: EbayMarketPriceRule[];
  apiKeys?: Partial<ApiKeysConfig>;
  lastScrapedAt: string | null;
}
