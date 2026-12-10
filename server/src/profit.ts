import { EbayMarketPriceRule, ProfitBreakdown, ProfitSettings, ScrapedProduct } from './types.js';
import { resolveEbayPrice } from './ebay/provider.js';
import { buildResearchLinks, buildSmartEbayQuery } from './research/pokemonDict.js';

export function calculateProfit(
  product: ScrapedProduct,
  settings: ProfitSettings,
  marketRules: EbayMarketPriceRule[]
): ProfitBreakdown {
  const resolved = resolveEbayPrice(product, marketRules);
  const ebayQueryUsed = resolved.ebayQuery || buildSmartEbayQuery(product);
  const researchLinks = buildResearchLinks(product, ebayQueryUsed);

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
      ebayQueryUsed,
      ebaySoldSearchUrl: researchLinks.ebaySoldUrl,
      researchLinks,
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
    ebayQueryUsed,
    ebaySoldSearchUrl: researchLinks.ebaySoldUrl,
    researchLinks,
  };
}
