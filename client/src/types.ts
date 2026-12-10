export type SourceId = 'mock' | 'rakuten' | 'yahoo' | 'cardrush' | 'hareruya2';
export type ScrapeTarget = SourceId | 'all_api' | 'all_live' | 'all';
export type ListingStatus = 'none' | 'candidate' | 'listed' | 'out_of_stock_alert';

export interface ApiKeysStatus {
  rakutenConfigured: boolean;
  yahooConfigured: boolean;
  rakutenSource: 'env' | 'ui' | 'none';
  yahooSource: 'env' | 'ui' | 'none';
}

export interface ProfitSettings {
  usdJpyRate: number;
  ebayFeeRatePercent: number;
  shippingJpy: number;
  otherCostJpy: number;
  minProfitJpy: number;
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

export interface EvaluatedProduct {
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
  ebayQuery?: string;
  manualEbayPriceUsd?: number | null;
  listingStatus?: ListingStatus;
  memo?: string;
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
