import { EbayMarketPriceRule, ScrapedProduct } from '../types.js';

export interface ResolvedEbayPrice {
  priceUsd: number | null;
  source: 'manual' | 'mock_market' | 'unmatched';
  ebayQuery?: string;
}

/**
 * Resolve eBay market price for a domestic product.
 * Priority:
 *  1. Manual override saved on the product (manualEbayPriceUsd)
 *  2. Local mock/market rules matching cardCode or title keyword
 *
 * Note: To connect the official eBay Browse API later, implement
 * `fetchFromEbayBrowseApi()` using OAuth2 client credentials
 * (EBAY_CLIENT_ID / EBAY_CLIENT_SECRET) and cache results here.
 */
export function resolveEbayPrice(
  product: ScrapedProduct,
  marketRules: EbayMarketPriceRule[]
): ResolvedEbayPrice {
  if (
    typeof product.manualEbayPriceUsd === 'number' &&
    Number.isFinite(product.manualEbayPriceUsd) &&
    product.manualEbayPriceUsd > 0
  ) {
    return {
      priceUsd: product.manualEbayPriceUsd,
      source: 'manual',
      ebayQuery: product.ebayQuery,
    };
  }

  const haystack = `${product.title} ${product.cardCode ?? ''}`.toLowerCase();

  for (const rule of marketRules) {
    if (haystack.includes(rule.keyword.toLowerCase())) {
      return {
        priceUsd: rule.priceUsd,
        source: 'mock_market',
        ebayQuery: product.ebayQuery || rule.ebayQuery,
      };
    }
  }

  return {
    priceUsd: null,
    source: 'unmatched',
    ebayQuery: product.ebayQuery,
  };
}
