import * as cheerio from 'cheerio';
import { createHash } from 'node:crypto';
import { DomesticScraper, extractCardCode, normalizePrice } from './types.js';
import { ScrapedProduct } from '../types.js';

const BASE_URL = 'https://www.cardrush-pokemon.jp';

function stableId(prefix: string, key: string): string {
  return `${prefix}-${createHash('sha1').update(key).digest('hex').slice(0, 12)}`;
}

export const cardrushScraper: DomesticScraper = {
  source: 'cardrush',
  shopName: 'カードラッシュ',
  async scrape(keyword: string): Promise<ScrapedProduct[]> {
    const q = keyword.trim() || 'SAR';
    const url = `${BASE_URL}/product-list?keyword=${encodeURIComponent(q)}`;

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

      $('li.list_item_cell, .item_data').each((_, el) => {
        const $el = $(el);
        const $link = $el.find('a.item_data_link, a[href*="/product/"]').first();
        const href = $link.attr('href');
        const title =
          $el.find('.goods_name').first().text().trim() ||
          $link.attr('title')?.trim() ||
          $link.text().trim();

        const priceText =
          $el.find('.figure').first().text().trim() ||
          $el.find('.selling_price').first().text().trim();
        const domesticPriceJpy = normalizePrice(priceText);

        if (!title || !href || domesticPriceJpy <= 0) {
          return;
        }

        const stockTextRaw =
          $el.find('.stock').first().text().trim() ||
          $el.find('.stock_num').first().text().trim() ||
          '';
        const isSoldOut =
          /在庫なし|在庫切れ|品切れ|SOLD\s*OUT|0点|0枚/i.test(stockTextRaw) ||
          $el.find('.soldout, .out_of_stock').length > 0;
        const inStock = !isSoldOut;
        const stockText = stockTextRaw || (inStock ? '在庫あり' : '在庫切れ');

        const productUrl = href.startsWith('http') ? href : `${BASE_URL}${href.startsWith('/') ? '' : '/'}${href}`;
        const imgSrc = $el.find('img').first().attr('src') || $el.find('img').first().attr('data-src');
        const imageUrl = imgSrc
          ? imgSrc.startsWith('http')
            ? imgSrc
            : `${BASE_URL}${imgSrc.startsWith('/') ? '' : '/'}${imgSrc}`
          : undefined;

        const conditionMatch = title.match(/〔([^〕]+)〕/);

        results.push({
          id: stableId('cardrush', productUrl),
          source: 'cardrush',
          shopName: 'カードラッシュ',
          title,
          cardCode: extractCardCode(title),
          condition: conditionMatch ? conditionMatch[1] : undefined,
          domesticPriceJpy,
          inStock,
          stockText,
          productUrl,
          imageUrl,
          scrapedAt: now,
        });
      });

      // Deduplicate by id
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
