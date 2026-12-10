import { createHash } from 'node:crypto';
import { DomesticScraper, extractCardCode } from './types.js';
import { ScrapedProduct } from '../types.js';
import { getResolvedApiKeys } from '../store.js';

const YAHOO_API_URL = 'https://shopping.yahooapis.jp/ShoppingWebService/V3/itemSearch';

interface YahooHit {
  code?: string;
  name?: string;
  price?: number;
  url?: string;
  inStock?: boolean;
  image?: {
    medium?: string;
    small?: string;
  };
  seller?: {
    name?: string;
  };
}

interface YahooResponse {
  hits?: YahooHit[];
  Error?: {
    Message?: string;
  };
}

function stableId(key: string): string {
  return `yahoo-${createHash('sha1').update(key).digest('hex').slice(0, 12)}`;
}

function buildPokemonKeyword(keyword: string): string {
  const q = keyword.trim();
  if (!q) return 'ポケモンカード SAR';
  if (/ポケモン|ポケカ|pokemon/i.test(q)) return q;
  return `ポケモンカード ${q}`;
}

export const yahooApiScraper: DomesticScraper = {
  source: 'yahoo',
  shopName: 'Yahoo!ショッピング (公式API)',
  async scrape(keyword: string): Promise<ScrapedProduct[]> {
    const keys = await getResolvedApiKeys();
    const appId = keys.yahooAppId.trim();

    if (!appId) {
      throw new Error(
        'Yahoo!ショッピングAPIのClient ID (YAHOO_APP_ID) が未設定です。画面右上の「APIキー設定」または server/.env に設定してください。'
      );
    }

    const params = new URLSearchParams({
      appid: appId,
      query: buildPokemonKeyword(keyword),
      results: '30',
      sort: '-score',
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const res = await fetch(`${YAHOO_API_URL}?${params.toString()}`, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
        },
      });

      const data = (await res.json().catch(() => ({}))) as YahooResponse;

      if (!res.ok) {
        const detail = data.Error?.Message || `HTTP ${res.status}`;
        throw new Error(`Yahoo!ショッピングAPIエラー: ${detail}`);
      }

      const now = new Date().toISOString();
      const hits = Array.isArray(data.hits) ? data.hits : [];

      return hits
        .filter((hit) => hit.name && hit.price && hit.price > 0)
        .map((hit) => {
          const title = hit.name!.trim();
          const inStock = hit.inStock !== false;
          const productUrl = hit.url || '#';
          const imageUrl = hit.image?.medium || hit.image?.small;

          return {
            id: stableId(hit.code || productUrl),
            source: 'yahoo' as const,
            shopName: hit.seller?.name ? `Yahoo!: ${hit.seller.name}` : 'Yahoo!ショッピング',
            title,
            cardCode: extractCardCode(title),
            domesticPriceJpy: Math.round(hit.price!),
            inStock,
            stockText: inStock ? '在庫あり' : '在庫切れ',
            productUrl,
            imageUrl,
            scrapedAt: now,
          };
        });
    } finally {
      clearTimeout(timeout);
    }
  },
};
