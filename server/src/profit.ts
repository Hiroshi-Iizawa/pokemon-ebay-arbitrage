import { ProfitBreakdown, ProfitSettings, ScrapedProduct } from './types.js';
import { resolveEbayPrice } from './ebay/provider.js';
import { EbayMarketPriceRule } from './types.js';

export function buildEbaySoldSearchUrl(query: string): string {
  const params = new URLSearchParams({
    _nkw: query,
    LH_Sold: '1',
    LH_Complete: '1',
    _sop: '13', // End Date: recent first
  });
  return `https://www.ebay.com/sch/i.html?${params.toString()}`;
}

export function buildDefaultEbayQuery(product: ScrapedProduct): string {
  if (product.ebayQuery && product.ebayQuery.trim()) {
    return product.ebayQuery.trim();
  }
  const code = product.cardCode ? ` ${product.cardCode}` : '';
  return `Pokemon card Japanese${code} ${product.title}`.trim();
}

export function calculateProfit(
  product: ScrapedProduct,
  settings: ProfitSettings,
  marketRules: EbayMarketPriceRule[]
): ProfitBreakdown {
  const resolved = resolveEbayPrice(product, marketRules);
  const query = resolved.ebayQuery || buildDefaultEbayQuery(product);
  const ebaySoldSearchUrl = buildEbaySoldSearchUrl(query);

  if (resolved.priceUsd === null || Number.isNaN(resolved.priceUsd) || resolved.priceUsd <= 0) {
    return {
      ebayPriceUsd: null,
      ebayPriceSource: 'unmatched',
      ebayPriceJpy: null,
      ebayFeeJpy: null,
      shippingJpy: settings.shippingJpy,
      otherCostJpy: settings.otherCostJpy,
      grossSpreadJpy: null,
      netProfitJpy: null,
      roiPercent: null,
      isPickup: false,
      ebaySoldSearchUrl,
    };
  }

  const ebayPriceJpy = Math.round(resolved.priceUsd * settings.usdJpyRate);
  const ebayFeeJpy = Math.round(ebayPriceJpy * (settings.ebayFeeRatePercent / 100));
  const grossSpreadJpy = ebayPriceJpy - product.domesticPriceJpy;
  const netProfitJpy =
    ebayPriceJpy -
    ebayFeeJpy -
    settings.shippingJpy -
    settings.otherCostJpy -
    product.domesticPriceJpy;

  const roiPercent =
    product.domesticPriceJpy > 0
      ? Math.round((netProfitJpy / product.domesticPriceJpy) * 1000) / 10
      : null;

  const isPickup = product.inStock && netProfitJpy >= settings.minProfitJpy;

  return {
    ebayPriceUsd: resolved.priceUsd,
    ebayPriceSource: resolved.source,
    ebayPriceJpy,
    ebayFeeJpy,
    shippingJpy: settings.shippingJpy,
    otherCostJpy: settings.otherCostJpy,
    grossSpreadJpy,
    netProfitJpy,
    roiPercent,
    isPickup,
    ebaySoldSearchUrl,
  };
}
