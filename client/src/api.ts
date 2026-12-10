import {
  ApiKeysStatus,
  EvaluatedProduct,
  ListingStatus,
  ProfitSettings,
  ScrapeSourceReport,
  ScrapeTarget,
} from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export function fetchProducts() {
  return request<{
    settings: ProfitSettings;
    apiKeysStatus: ApiKeysStatus;
    watchKeywords: string[];
    lastScrapedAt: string | null;
    products: EvaluatedProduct[];
  }>('/api/products');
}

export function saveApiKeys(payload: {
  rakutenAppId?: string;
  yahooAppId?: string;
  ebayClientId?: string;
  ebayClientSecret?: string;
}) {
  return request<ApiKeysStatus>('/api/api-keys', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function saveWatchKeywords(watchKeywords: string[]) {
  return request<{ watchKeywords: string[] }>('/api/watch-keywords', {
    method: 'PUT',
    body: JSON.stringify({ watchKeywords }),
  });
}

export function runBatchResearch(source: ScrapeTarget, keywords?: string[]) {
  return request<{
    keywordCount: number;
    totalCollected: number;
    pickupCount: number;
    reports: Array<ScrapeSourceReport & { keyword: string }>;
    lastScrapedAt: string | null;
    products: EvaluatedProduct[];
  }>('/api/research/batch', {
    method: 'POST',
    body: JSON.stringify({ source, keywords }),
  });
}

export function fetchEbayPriceForProduct(id: string, ebayQuery?: string) {
  return request<{
    products: EvaluatedProduct[];
  }>(`/api/products/${encodeURIComponent(id)}/fetch-ebay`, {
    method: 'POST',
    body: JSON.stringify({ ebayQuery }),
  });
}

export function fetchEbayPricesBatch(limit = 15) {
  return request<{
    attempted: number;
    successCount: number;
    errors: Array<{ id: string; title: string; error: string }>;
    products: EvaluatedProduct[];
  }>('/api/products/fetch-ebay-batch', {
    method: 'POST',
    body: JSON.stringify({ limit }),
  });
}

export function saveSettings(settings: ProfitSettings) {
  return request<{
    settings: ProfitSettings;
    products: EvaluatedProduct[];
  }>('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
}

export function runScrape(source: ScrapeTarget, keyword: string) {
  return request<{
    reports: ScrapeSourceReport[];
    lastScrapedAt: string | null;
    products: EvaluatedProduct[];
  }>('/api/scrape', {
    method: 'POST',
    body: JSON.stringify({ source, keyword }),
  });
}

export function updateEbayPrice(id: string, ebayPriceUsd: number | null, ebayQuery?: string) {
  return request<{ products: EvaluatedProduct[] }>(
    `/api/products/${encodeURIComponent(id)}/ebay-price`,
    {
      method: 'PATCH',
      body: JSON.stringify({ ebayPriceUsd, ebayQuery }),
    }
  );
}

export function updateListingStatus(id: string, listingStatus: ListingStatus) {
  return request<{ products: EvaluatedProduct[] }>(
    `/api/products/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ listingStatus }),
    }
  );
}

export function createManualProduct(payload: {
  shopName: string;
  title: string;
  cardCode?: string;
  domesticPriceJpy: number;
  inStock: boolean;
  productUrl: string;
  manualEbayPriceUsd?: number | null;
  ebayQuery?: string;
}) {
  return request<{ products: EvaluatedProduct[] }>('/api/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function removeProduct(id: string) {
  return request<{ products: EvaluatedProduct[] }>(
    `/api/products/${encodeURIComponent(id)}`,
    { method: 'DELETE' }
  );
}

export function resetDemo() {
  return request<{
    settings: ProfitSettings;
    lastScrapedAt: string | null;
    products: EvaluatedProduct[];
  }>('/api/products/reset-demo', { method: 'POST' });
}
