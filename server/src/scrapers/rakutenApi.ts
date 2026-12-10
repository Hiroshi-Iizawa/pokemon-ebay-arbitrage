import { createHash } from 'node:crypto';
import { DomesticScraper, extractCardCode } from './types.js';
import { ScrapedProduct } from '../types.js';
import { getResolvedApiKeys } from '../store.js';

const RAKUTEN_API_URL = 'https://app.rakuten.co.jp/services/api/IchibaItem/Search/20220601';

interface RakutenItem {
  itemCode?: string;
  itemName?: string;
  itemPrice?: number;
  itemUrl?: string;
  shopName?: string;
  availability?: number;
  mediumImageUrls?: string[];
}

interface RakutenResponse {
  Items?: RakutenItem[];
  error?: string;
  error_description?: string;
}

function stableId(key: string): string {
  return `rakuten-${createHash('sha1').update(key).digest('hex').slice(0, 12)}`;
}

function buildPokemonKeyword(keyword: string): string {
  const q = keyword.trim();
  if (!q) return 'ポケモンカード SAR';
  if (/ポケモン|ポケカ|pokemon/i.test(q)) return q;
  return `ポケモンカード ${q}`;
}

export const rakutenApiScraper: DomesticScraper = {
  source: 'rakuten',
  shopName: '楽天市場 (公式API)',
  async scrape(keyword: string): Promise<ScrapedProduct[]> {
    const keys = await getResolvedApiKeys();
    const appId = keys.rakutenAppId.trim();

    if (!appId) {
      throw new Error(
        '楽天APIのアプリケーションID (RAKUTEN_APP_ID) が未設定です。画面右上の「APIキー設定」または server/.env に設定してください。'
      );
    }

    const params = new URLSearchParams({
      applicationId: appId,
      keyword: buildPokemonKeyword(keyword),
      hits: '30',
      availability: '0', // 0 = 在庫あり・なし両方取得して在庫状態を判定
      format: 'json',
      formatVersion: '2',
      sort: 'standard',
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const res = await fetch(`${RAKUTEN_API_URL}?${params.toString()}`, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
        },
      });

      const data = (await res.json().catch(() => ({}))) as RakutenResponse;

      if (!res.ok) {
        const detail = data.error_description || data.error || `HTTP ${res.status}`;
        throw new Error(`楽天APIエラー: ${detail}`);
      }

      const now = new Date().toISOString();
      const items = Array.isArray(data.Items) ? data.Items : [];

      return items
        .filter((item) => item.itemName && item.itemPrice && item.itemPrice > 0)
        .map((item) => {
          const title = item.itemName!.trim();
          const inStock = item.availability === 1;
          const productUrl = item.itemUrl || '#';
          const imageUrl =
            Array.isArray(item.mediumImageUrls) && item.mediumImageUrls.length > 0
              ? item.mediumImageUrls[0]
              : undefined;

          return {
            id: stableId(item.itemCode || productUrl),
            source: 'rakuten' as const,
            shopName: item.shopName ? `楽天: ${item.shopName}` : '楽天市場',
            title,
            cardCode: extractCardCode(title),
            domesticPriceJpy: Math.round(item.itemPrice!),
            inStock,
            stockText: inStock ? '在庫あり' : '売り切れ',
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
