import { EbayApiMarketSnapshot } from '../types.js';
import { getResolvedApiKeys } from '../store.js';

const EBAY_TOKEN_URL = 'https://api.ebay.com/identity/v1/oauth2/token';
const EBAY_SEARCH_URL = 'https://api.ebay.com/buy/browse/v1/item_summary/search';

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
  clientId: string;
}

let tokenCache: CachedToken | null = null;

async function getEbayAccessToken(): Promise<string> {
  const keys = await getResolvedApiKeys();
  const clientId = keys.ebayClientId.trim();
  const clientSecret = keys.ebayClientSecret.trim();

  if (!clientId || !clientSecret) {
    throw new Error(
      'eBay公式APIの認証情報 (EBAY_CLIENT_ID / EBAY_CLIENT_SECRET) が未設定です。「APIキー設定」または server/.env に設定してください。'
    );
  }

  if (
    tokenCache &&
    tokenCache.clientId === clientId &&
    Date.now() < tokenCache.expiresAtMs - 60_000
  ) {
    return tokenCache.accessToken;
  }

  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    scope: 'https://api.ebay.com/oauth/api_scope',
  });

  const res = await fetch(EBAY_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(
      `eBay OAuth認証エラー: ${data.error_description || data.error || `HTTP ${res.status}`}`
    );
  }

  tokenCache = {
    accessToken: data.access_token,
    expiresAtMs: Date.now() + (data.expires_in ?? 7200) * 1000,
    clientId,
  };

  return tokenCache.accessToken;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

interface EbayBrowseItemSummary {
  title?: string;
  price?: {
    value?: string;
    currency?: string;
  };
}

interface EbayBrowseResponse {
  total?: number;
  itemSummaries?: EbayBrowseItemSummary[];
  errors?: Array<{ message?: string }>;
}

/**
 * Fetches live Buy-It-Now USD market prices from the official eBay Browse API.
 * Filters out graded slabs (PSA/BGS/CGC/ARS) unless explicitly requested in the query
 * so raw card domestic prices are compared fairly against raw eBay listings.
 */
export async function fetchEbayMarketSnapshot(query: string): Promise<EbayApiMarketSnapshot> {
  const token = await getEbayAccessToken();
  const cleanQuery = query.trim();
  const wantsGraded = /\b(PSA|BGS|CGC|ARS)\b/i.test(cleanQuery);

  const params = new URLSearchParams({
    q: cleanQuery,
    limit: '30',
    filter: 'buyingOptions:{FIXED_PRICE},priceCurrency:USD',
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(`${EBAY_SEARCH_URL}?${params.toString()}`, {
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US',
        Accept: 'application/json',
      },
    });

    const data = (await res.json().catch(() => ({}))) as EbayBrowseResponse;

    if (!res.ok) {
      const msg = data.errors?.[0]?.message || `HTTP ${res.status}`;
      throw new Error(`eBay Browse APIエラー: ${msg}`);
    }

    const items = Array.isArray(data.itemSummaries) ? data.itemSummaries : [];
    const prices: number[] = [];

    for (const item of items) {
      if (item.price?.currency !== 'USD' || !item.price.value) continue;
      if (!wantsGraded && item.title && /\b(PSA|BGS|CGC|ARS)\s*\d/i.test(item.title)) {
        continue;
      }
      const val = Number.parseFloat(item.price.value);
      if (Number.isFinite(val) && val > 0) {
        prices.push(val);
      }
    }

    if (prices.length === 0) {
      throw new Error(`eBayで該当するUSD出品が見つかりませんでした (検索語: ${cleanQuery})`);
    }

    const round2 = (n: number) => Math.round(n * 100) / 100;

    return {
      query: cleanQuery,
      medianPriceUsd: round2(median(prices)),
      minPriceUsd: round2(Math.min(...prices)),
      maxPriceUsd: round2(Math.max(...prices)),
      listingCount: data.total ?? prices.length,
      fetchedAt: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timeout);
  }
}
