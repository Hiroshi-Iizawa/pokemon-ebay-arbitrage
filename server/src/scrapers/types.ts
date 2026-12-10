import { ScrapedProduct, SourceId } from '../types.js';

export interface DomesticScraper {
  source: SourceId;
  shopName: string;
  scrape(keyword: string): Promise<ScrapedProduct[]>;
}

export function normalizePrice(text: string): number {
  const digits = text.replace(/[^\d]/g, '');
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function extractCardCode(title: string): string | undefined {
  // Matches patterns like "132/106", "SV8 132/106", "349/190", "096/071"
  const match = title.match(/\b([A-Za-z0-9]{2,6}\s+)?\d{2,3}\/\d{2,3}\b/);
  return match ? match[0].trim() : undefined;
}
