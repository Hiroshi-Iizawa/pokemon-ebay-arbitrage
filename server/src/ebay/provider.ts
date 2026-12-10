import { EbayMarketPriceRule, ScrapedProduct } from '../types.js';

export interface ResolvedEbayPrice {
  priceUsd: number | null;
  source: 'manual' | 'ebay_api' | 'mock_market' | 'unmatched';
  ebayQuery?: string;
}

/**
 * Resolve eBay market price for a domestic product.
 * Priority:
 *  1. Manual override saved on the product (manualEbayPriceUsd)
 *  2. Live eBay Browse API median price (ebayApiMarket.medianPriceUsd)
 *  3. Local mock/market rules matching cardCode or title keyword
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

  if (
    product.ebayApiMarket &&
    typeof product.ebayApiMarket.medianPriceUsd === 'number' &&
    product.ebayApiMarket.medianPriceUsd > 0
  ) {
    return {
      priceUsd: product.ebayApiMarket.medianPriceUsd,
      source: 'ebay_api',
      ebayQuery: product.ebayQuery || product.ebayApiMarket.query,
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
