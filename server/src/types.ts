export type SourceId = 'mock' | 'rakuten' | 'yahoo' | 'cardrush' | 'hareruya2';

export type ListingStatus = 'none' | 'candidate' | 'listed' | 'out_of_stock_alert';

export interface EbayApiMarketSnapshot {
  query: string;
  medianPriceUsd: number;
  minPriceUsd: number;
  maxPriceUsd: number;
  listingCount: number;
  fetchedAt: string;
}

export interface ResearchLinks {
  ebaySoldUrl: string;
  ebayActiveUrl: string;
  priceChartingUrl: string;
  mercariUrl: string;
  surugayaUrl: string;
}

export interface ScrapedProduct {
  id: string;
  source: SourceId;
  shopName: string;
  title: string;
  cardCode?: string;
  rarity?: string;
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
  /** Live market snapshot fetched from official eBay Browse API */
  ebayApiMarket?: EbayApiMarketSnapshot | null;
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
  ebayPriceSource: 'manual' | 'ebay_api' | 'mock_market' | 'unmatched';
  ebayPriceJpy: number | null;
  ebayFeeJpy: number | null;
  shippingJpy: number;
  otherCostJpy: number;
  grossSpreadJpy: number | null;
  netProfitJpy: number | null;
  roiPercent: number | null;
  isPickup: boolean;
  ebayQueryUsed: string;
  ebaySoldSearchUrl: string;
  researchLinks: ResearchLinks;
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
  ebayClientId: string;
  ebayClientSecret: string;
}

export interface ApiKeysStatus {
  rakutenConfigured: boolean;
  yahooConfigured: boolean;
  ebayConfigured: boolean;
  rakutenSource: 'env' | 'ui' | 'none';
  yahooSource: 'env' | 'ui' | 'none';
  ebaySource: 'env' | 'ui' | 'none';
}

export interface DatabaseState {
  settings: ProfitSettings;
  products: ScrapedProduct[];
  ebayMarketRules: EbayMarketPriceRule[];
  watchKeywords: string[];
  apiKeys?: Partial<ApiKeysConfig>;
  lastScrapedAt: string | null;
}
