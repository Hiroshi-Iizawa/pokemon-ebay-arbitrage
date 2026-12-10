import * as cheerio from 'cheerio';
import { createHash } from 'node:crypto';
import { DomesticScraper, extractCardCode, normalizePrice } from './types.js';
import { ScrapedProduct } from '../types.js';

const BASE_URL = 'https://www.hareruya2.com';

function stableId(prefix: string, key: string): string {
  return `${prefix}-${createHash('sha1').update(key).digest('hex').slice(0, 12)}`;
}

export const hareruya2Scraper: DomesticScraper = {
  source: 'hareruya2',
  shopName: '晴れる屋2',
  async scrape(keyword: string): Promise<ScrapedProduct[]> {
    const q = keyword.trim() || 'SAR';
    const url = `${BASE_URL}/search?q=${encodeURIComponent(q)}&type=product`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      });

      if (response.status === 403 || response.status === 429 || response.status === 503) {
        throw new Error(
          `アクセス制限 (HTTP ${response.status}) が返されました。時間を空けるか、利用規約・アクセス頻度をご確認ください。`
        );
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }

      const html = await response.text();
      if (/cf-turnstile|captcha|verify you are human/i.test(html)) {
        throw new Error('ボット対策ページが表示されたため取得を中止しました。');
      }

      const $ = cheerio.load(html);
      const now = new Date().toISOString();
      const results: ScrapedProduct[] = [];

      // Shopify-style product grid selectors used by Hareruya2
      $('.grid__item, .card-wrapper, .product-card, li.grid__item').each((_, el) => {
        const $el = $(el);
        const $link = $el.find('a[href*="/products/"]').first();
        const href = $link.attr('href');
        const title =
          $el.find('.card__heading, .product-card__title, .full-unstyled-link').first().text().trim() ||
          $link.text().trim();

        const priceText =
          $el.find('.price-item--regular, .price-item, .money, .price').first().text().trim();
        const domesticPriceJpy = normalizePrice(priceText);

        if (!title || !href || domesticPriceJpy <= 0) {
          return;
        }

        const badgeText = $el.find('.badge, .sold-out, .card__badge').text().trim();
        const isSoldOut =
          /売り切れ|在庫切れ|sold\s*out/i.test(badgeText) ||
          /売り切れ|在庫切れ|sold\s*out/i.test($el.text());
        const inStock = !isSoldOut;
        const stockText = inStock ? '在庫あり' : '売り切れ';

        const cleanHref = href.split('?')[0];
        const productUrl = cleanHref.startsWith('http')
          ? cleanHref
          : `${BASE_URL}${cleanHref.startsWith('/') ? '' : '/'}${cleanHref}`;

        const imgSrc = $el.find('img').first().attr('src') || $el.find('img').first().attr('data-src');
        const imageUrl = imgSrc
          ? imgSrc.startsWith('//')
            ? `https:${imgSrc}`
            : imgSrc.startsWith('http')
              ? imgSrc
              : `${BASE_URL}${imgSrc.startsWith('/') ? '' : '/'}${imgSrc}`
          : undefined;

        results.push({
          id: stableId('hareruya2', productUrl),
          source: 'hareruya2',
          shopName: '晴れる屋2',
          title,
          cardCode: extractCardCode(title),
          domesticPriceJpy,
          inStock,
          stockText,
          productUrl,
          imageUrl,
          scrapedAt: now,
        });
      });

      const unique = new Map<string, ScrapedProduct>();
      for (const item of results) {
        if (!unique.has(item.id)) unique.set(item.id, item);
      }

      return Array.from(unique.values()).slice(0, 40);
    } finally {
      clearTimeout(timeout);
    }
  },
};
