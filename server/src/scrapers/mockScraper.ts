import { DomesticScraper } from './types.js';
import { ScrapedProduct } from '../types.js';

interface MockSeedItem {
  id: string;
  shopName: string;
  title: string;
  cardCode: string;
  condition: string;
  domesticPriceJpy: number;
  inStock: boolean;
  stockText: string;
  productUrl: string;
  ebayQuery: string;
}

const MOCK_CATALOG: MockSeedItem[] = [
  {
    id: 'mock-pikachu-sv8-132',
    shopName: 'カードラッシュ (デモ)',
    title: '〔状態A-〕ピカチュウex【SAR】{132/106} [SV8]',
    cardCode: 'SV8 132/106',
    condition: '状態A-',
    domesticPriceJpy: 34800,
    inStock: true,
    stockText: '在庫 3点',
    productUrl: 'https://www.cardrush-pokemon.jp/product-list?keyword=132%2F106',
    ebayQuery: 'Pikachu ex SAR 132/106 sv8 Japanese Pokemon',
  },
  {
    id: 'mock-charizard-sv4a-349',
    shopName: '晴れる屋2 (デモ)',
    title: 'リザードンex(SAR){悪}〈349/190〉[SV4a]',
    cardCode: 'SV4a 349/190',
    condition: '状態A',
    domesticPriceJpy: 19800,
    inStock: true,
    stockText: '在庫 5点',
    productUrl: 'https://www.hareruya2.com/search?q=349%2F190',
    ebayQuery: 'Charizard ex SAR 349/190 sv4a Shiny Treasure Japanese',
  },
  {
    id: 'mock-umbreon-sv8a-217',
    shopName: 'カードラッシュ (デモ)',
    title: '〔状態A〕ブラッキーex【SAR】{217/187} [SV8a]',
    cardCode: 'SV8a 217/187',
    condition: '状態A',
    domesticPriceJpy: 42800,
    inStock: true,
    stockText: '在庫 2点',
    productUrl: 'https://www.cardrush-pokemon.jp/product-list?keyword=217%2F187',
    ebayQuery: 'Umbreon ex SAR 217/187 sv8a Terastal Festival Japanese',
  },
  {
    id: 'mock-lillie-clefairy-sv9-126',
    shopName: '晴れる屋2 (デモ)',
    title: 'リーリエのピッピex(SAR){超}〈126/100〉[SV9]',
    cardCode: 'SV9 126/100',
    condition: '状態A',
    domesticPriceJpy: 31800,
    inStock: true,
    stockText: '在庫 4点',
    productUrl: 'https://www.hareruya2.com/search?q=126%2F100',
    ebayQuery: "Lillie's Clefairy ex SAR 126/100 sv9 Battle Partners Japanese",
  },
  {
    id: 'mock-mew-sv4a-347',
    shopName: 'カードラッシュ (デモ)',
    title: '〔状態A〕ミュウex【SAR】{347/190} [SV4a]',
    cardCode: 'SV4a 347/190',
    condition: '状態A',
    domesticPriceJpy: 24800,
    inStock: true,
    stockText: '在庫 1点',
    productUrl: 'https://www.cardrush-pokemon.jp/product-list?keyword=347%2F190',
    ebayQuery: 'Mew ex SAR 347/190 sv4a Shiny Treasure Japanese',
  },
  {
    id: 'mock-iono-sv2d-096',
    shopName: '晴れる屋2 (デモ)',
    title: 'ナンジャモ(SAR){サポート}〈096/071〉[SV2D]',
    cardCode: 'SV2D 096/071',
    condition: '状態A',
    domesticPriceJpy: 59800,
    inStock: true,
    stockText: '在庫 2点',
    productUrl: 'https://www.hareruya2.com/search?q=096%2F071',
    ebayQuery: 'Iono SAR 096/071 sv2D Clay Burst Japanese',
  },
  {
    id: 'mock-gengar-sgg-020',
    shopName: 'カードラッシュ (デモ)',
    title: '〔状態A-〕ゲンガーVMAX(SA)【-】{020/019} [SGG]',
    cardCode: 'SGG 020/019',
    condition: '状態A-',
    domesticPriceJpy: 68000,
    inStock: true,
    stockText: '在庫 1点',
    productUrl: 'https://www.cardrush-pokemon.jp/product-list?keyword=020%2F019',
    ebayQuery: 'Gengar VMAX SA 020/019 Japanese Pokemon',
  },
  {
    id: 'mock-lugia-s12-110',
    shopName: '晴れる屋2 (デモ)',
    title: 'ルギアV(SA){無}〈110/098〉[S12]',
    cardCode: 'S12 110/098',
    condition: '状態A',
    domesticPriceJpy: 46800,
    inStock: false,
    stockText: '在庫切れ',
    productUrl: 'https://www.hareruya2.com/search?q=110%2F098',
    ebayQuery: 'Lugia V SA 110/098 s12 Paradigm Trigger Japanese',
  },
  {
    id: 'mock-giratina-s11-111',
    shopName: 'カードラッシュ (デモ)',
    title: '〔状態A〕ギラティナV(SA)【SR】{111/100} [S11]',
    cardCode: 'S11 111/100',
    condition: '状態A',
    domesticPriceJpy: 52800,
    inStock: true,
    stockText: '在庫 2点',
    productUrl: 'https://www.cardrush-pokemon.jp/product-list?keyword=111%2F100',
    ebayQuery: 'Giratina V SA 111/100 s11 Lost Abyss Japanese',
  },
  {
    id: 'mock-greninja-sv5a-090',
    shopName: '晴れる屋2 (デモ)',
    title: 'ゲッコウガex(SAR){闘}〈090/066〉[SV5a]',
    cardCode: 'SV5a 090/066',
    condition: '状態A',
    domesticPriceJpy: 18800,
    inStock: true,
    stockText: '在庫 6点',
    productUrl: 'https://www.hareruya2.com/search?q=090%2F066',
    ebayQuery: 'Greninja ex SAR 090/066 sv5a Crimson Haze Japanese',
  },
  {
    id: 'mock-gardevoir-sv4a-348',
    shopName: 'カードラッシュ (デモ)',
    title: '〔状態A〕サーナイトex【SAR】{348/190} [SV4a]',
    cardCode: 'SV4a 348/190',
    condition: '状態A',
    domesticPriceJpy: 11800,
    inStock: true,
    stockText: '在庫 4点',
    productUrl: 'https://www.cardrush-pokemon.jp/product-list?keyword=348%2F190',
    ebayQuery: 'Gardevoir ex SAR 348/190 sv4a Shiny Treasure Japanese',
  },
  {
    id: 'mock-pikachu-ar-sv2a-173',
    shopName: '晴れる屋2 (デモ)',
    title: 'ピカチュウ(AR){雷}〈173/165〉[SV2a]',
    cardCode: 'SV2a 173/165',
    condition: '状態A',
    domesticPriceJpy: 2480,
    inStock: true,
    stockText: '在庫 12点',
    productUrl: 'https://www.hareruya2.com/search?q=173%2F165',
    ebayQuery: 'Pikachu AR 173/165 sv2a 151 Japanese',
  },
];

export const mockScraper: DomesticScraper = {
  source: 'mock',
  shopName: 'デモデータ (国内専門店サンプル)',
  async scrape(keyword: string): Promise<ScrapedProduct[]> {
    const now = new Date().toISOString();
    const q = keyword.trim().toLowerCase();
    const filtered = q
      ? MOCK_CATALOG.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.cardCode.toLowerCase().includes(q) ||
            item.ebayQuery.toLowerCase().includes(q)
        )
      : MOCK_CATALOG;

    return filtered.map((item) => ({
      id: item.id,
      source: 'mock',
      shopName: item.shopName,
      title: item.title,
      cardCode: item.cardCode,
      condition: item.condition,
      domesticPriceJpy: item.domesticPriceJpy,
      inStock: item.inStock,
      stockText: item.stockText,
      productUrl: item.productUrl,
      ebayQuery: item.ebayQuery,
      scrapedAt: now,
    }));
  },
};
