import { SourceId } from '../types.js';
import { DomesticScraper } from './types.js';
import { mockScraper } from './mockScraper.js';
import { cardrushScraper } from './cardrushScraper.js';
import { hareruya2Scraper } from './hareruya2Scraper.js';

export const SCRAPERS: Record<SourceId, DomesticScraper> = {
  mock: mockScraper,
  cardrush: cardrushScraper,
  hareruya2: hareruya2Scraper,
};
