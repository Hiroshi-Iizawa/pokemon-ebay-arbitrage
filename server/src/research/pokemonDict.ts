import { ResearchLinks, ScrapedProduct } from '../types.js';

/**
 * Japanese -> English Pokemon card name & trainer dictionary
 * Ordered with longer / more specific phrases first.
 */
const JP_TO_EN_TERMS: Array<[string, string]> = [
  ['リーリエのピッピ', "Lillie's Clefairy"],
  ['ナンジャモのハラバリー', "Iono's Bellibolt"],
  ['Nのゾロアーク', "N's Zoroark"],
  ['ホップのザシアン', "Hop's Zacian"],
  ['メガリザードン', 'Mega Charizard'],
  ['ピカチュウ', 'Pikachu'],
  ['リザードン', 'Charizard'],
  ['ブラッキー', 'Umbreon'],
  ['ニンフィア', 'Sylveon'],
  ['エーフィ', 'Espeon'],
  ['グレイシア', 'Glaceon'],
  ['リーフィア', 'Leafeon'],
  ['シャワーズ', 'Vaporeon'],
  ['サンダース', 'Jolteon'],
  ['ブースター', 'Flareon'],
  ['イーブイ', 'Eevee'],
  ['ミュウツー', 'Mewtwo'],
  ['ミュウ', 'Mew'],
  ['ゲンガー', 'Gengar'],
  ['レックウザ', 'Rayquaza'],
  ['ルギア', 'Lugia'],
  ['ギラティナ', 'Giratina'],
  ['ゲッコウガ', 'Greninja'],
  ['サーナイト', 'Gardevoir'],
  ['カイリュー', 'Dragonite'],
  ['ルカリオ', 'Lucario'],
  ['ガブリアス', 'Garchomp'],
  ['アルセウス', 'Arceus'],
  ['ディアルガ', 'Dialga'],
  ['パルキア', 'Palkia'],
  ['ミミッキュ', 'Mimikyu'],
  ['コイキング', 'Magikarp'],
  ['ギャラドス', 'Gyarados'],
  ['カビゴン', 'Snorlax'],
  ['フシギバナ', 'Venusaur'],
  ['カメックス', 'Blastoise'],
  ['ラティアス', 'Latias'],
  ['ラティオス', 'Latios'],
  ['ゼクロム', 'Zekrom'],
  ['レシラム', 'Reshiram'],
  ['リーリエ', 'Lillie'],
  ['ナンジャモ', 'Iono'],
  ['マリィ', 'Marnie'],
  ['アセロラ', 'Acerola'],
  ['ミモザ', 'Miriam'],
  ['セレナ', 'Serena'],
  ['カイ', 'Irida'],
  ['エリカ', 'Erika'],
  ['シロナ', 'Cynthia'],
  ['メイ', 'Rosa'],
  ['カトレア', 'Caitlin'],
  ['ボタン', 'Penny'],
  ['キハダ', 'Dendra'],
  ['タロ', 'Lacey'],
  ['ゼイユ', 'Carmine'],
  ['スグリ', 'Kieran'],
  ['ピッピ', 'Clefairy'],
];

const RARITY_REGEX = /\b(SAR|MUR|BWR|CSR|CHR|UR|HR|SR|SA|AR|ACE|PROMO|RR|RRR)\b/i;
const CARD_NUMBER_REGEX = /\b\d{2,3}\/\d{2,3}\b/;
const SET_CODE_REGEX = /\b(SV\d+[a-z]?|S\d+[a-z]?|SM\d+[a-z]?|XY\d+[a-z]?|SGG|M\d+[a-z]?)\b/i;

export function extractRarity(title: string): string | undefined {
  const m = title.match(RARITY_REGEX);
  return m ? m[1].toUpperCase() : undefined;
}

export function extractCardNumber(title: string): string | undefined {
  const m = title.match(CARD_NUMBER_REGEX);
  return m ? m[0] : undefined;
}

export function extractSetCode(title: string): string | undefined {
  const m = title.match(SET_CODE_REGEX);
  return m ? m[1].toUpperCase() : undefined;
}

/**
 * Generates an accurate English eBay search query from a Japanese Pokemon card title.
 */
export function buildSmartEbayQuery(product: ScrapedProduct): string {
  if (product.ebayQuery && product.ebayQuery.trim()) {
    return product.ebayQuery.trim();
  }

  const parts: string[] = [];
  const title = product.title;

  for (const [jp, en] of JP_TO_EN_TERMS) {
    if (title.includes(jp)) {
      parts.push(en);
      break;
    }
  }

  // Keep suffix like ex / VMAX / VSTAR / GX / V if present
  const suffixMatch = title.match(/(VMAX|VSTAR|ex|GX|V)(?![A-Za-z])/);
  if (suffixMatch && parts.length > 0 && !parts[0].includes(suffixMatch[1])) {
    parts.push(suffixMatch[1]);
  }

  const rarity = product.rarity || extractRarity(title);
  if (rarity) parts.push(rarity);

  const cardNumber = extractCardNumber(product.cardCode || title);
  if (cardNumber) parts.push(cardNumber);

  const setCode = extractSetCode(product.cardCode || title);
  if (setCode) parts.push(setCode.toLowerCase());

  if (parts.length > 0) {
    parts.push('Japanese Pokemon');
    return parts.join(' ');
  }

  // Fallback: clean brackets and pass raw title
  const cleaned = title.replace(/[〔〕【】{}〈〉\[\]()]/g, ' ').replace(/\s+/g, ' ').trim();
  return `Pokemon card Japanese ${cleaned}`.trim();
}

export function buildResearchLinks(product: ScrapedProduct, ebayQuery: string): ResearchLinks {
  const soldParams = new URLSearchParams({
    _nkw: ebayQuery,
    LH_Sold: '1',
    LH_Complete: '1',
    _sop: '13',
  });

  const activeParams = new URLSearchParams({
    _nkw: ebayQuery,
    LH_BIN: '1',
    _sop: '15', // Price + Shipping: lowest first
  });

  const jpCleanKeyword = product.title
    .replace(/〔[^〕]*〕/g, '')
    .replace(/[【】{}〈〉\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const cardNumber = extractCardNumber(product.cardCode || product.title);
  const domesticQuery = cardNumber ? `ポケモンカード ${cardNumber}` : jpCleanKeyword;

  return {
    ebaySoldUrl: `https://www.ebay.com/sch/i.html?${soldParams.toString()}`,
    ebayActiveUrl: `https://www.ebay.com/sch/i.html?${activeParams.toString()}`,
    priceChartingUrl: `https://www.pricecharting.com/search-products?q=${encodeURIComponent(ebayQuery)}&type=prices`,
    mercariUrl: `https://jp.mercari.com/search?keyword=${encodeURIComponent(domesticQuery)}&status=on_sale`,
    surugayaUrl: `https://www.suruga-ya.jp/search?category=&search_word=${encodeURIComponent(domesticQuery)}`,
  };
}
