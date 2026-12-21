import prisma from "@/lib/prisma";

export const DEFAULT_AMAZON_CATEGORY_BRAND_MAP: Record<string, string> = {
  brushcutter: "BKR",
  chainsaw: "BKR",
  lawnmower: "BKR",
  fogger: "BKR",
  trimmer: "BKR",
  trimmerline: "BKR",
  cutter: "BKR",
  tiller: "BKR",
  hedgetrimmer: "BKR",
  earthauger: "BKR",
  auger: "BKR",
  snowchain: "BKR",
  bkr: "BKR",
  gardena: "Gardena",
  hose: "Gardena",
  hosereel: "Gardena",
  hosecart: "Gardena",
  hosestand: "Gardena",
  sprayer: "Gardena",
  sprinkler: "Gardena",
  watering: "Gardena",
  secateur: "Gardena",
  velcro: "Velcro",
  mountingtape: "Velcro",
  cord: "Velcro",
  onewrap: "Velcro",
  gorilla: "Gorilla",
  superglue: "Gorilla",
};

export async function pMap<T, R>(
  items: T[],
  fn: (item: T) => Promise<R>,
  concurrency = 12
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += concurrency) {
    const chunk = items.slice(i, i + concurrency);
    const chunkRes = await Promise.all(chunk.map(fn));
    results.push(...chunkRes);
  }
  return results;
}

export async function loadAmazonBrandContext() {
  const [brands, history] = await Promise.all([
    prisma.brand.findMany(),
    prisma.salesHistory.findMany({
      select: { brand: true, subCategory: true },
    }),
  ]);

  const productToBrandMap = new Map<string, string>(
    Object.entries(DEFAULT_AMAZON_CATEGORY_BRAND_MAP)
  );
  for (const h of history) {
    if (h.subCategory && h.brand) {
      productToBrandMap.set(h.subCategory.toLowerCase(), h.brand);
    }
  }

  return { brands, productToBrandMap };
}

export function detectAmazonBrand(
  text: string,
  brands: Array<{ id: string; name: string; pageId: string }>,
  productToBrandMap: Map<string, string>
): { detectedBrand: string | null; brandPageId: string | undefined; matchedProducts: string[] } {
  const searchString = (text || "").toLowerCase();
  const compact = searchString.replace(/[^a-z0-9]/g, "");
  let detectedBrand: string | null = null;
  const matchedProducts = new Set<string>();

  for (const [product, brandName] of Array.from(productToBrandMap.entries())) {
    if (searchString.includes(product) || compact.includes(product)) {
      detectedBrand = brandName;
      matchedProducts.add(product);
    }
  }

  for (const b of brands) {
    if (searchString.includes(b.name.toLowerCase())) {
      detectedBrand = b.name;
    }
  }

  const brandObj = detectedBrand ? brands.find((b) => b.name === detectedBrand) : null;
  return {
    detectedBrand,
    brandPageId: brandObj?.pageId,
    matchedProducts: Array.from(matchedProducts),
  };
}

export interface AmazonKeywordMetricInput {
  campaignId: string;
  campaignName: string;
  adGroupName: string;
  keywordText: string;
  matchType: string;
  targetingType: "KEYWORD" | "SEARCH_TERM";
  status: string;
  brand?: string | null;
  spend: number;
  impressions: number;
  clicks: number;
  orders: number;
  sales: number;
  dateWindow?: string;
}

/**
 * Aggregates duplicate keyword rows across dates/batches and upserts them into KeywordMetric.
 */
export async function upsertAmazonKeywords(
  adConnectionId: string,
  rows: AmazonKeywordMetricInput[],
  brands: Array<{ id: string; name: string; pageId: string }>,
  productToBrandMap: Map<string, string>,
  dateWindow: string = "30d"
): Promise<{ totalUpserted: number; keywordsCount: number; searchTermsCount: number }> {
  if (rows.length === 0) {
    return { totalUpserted: 0, keywordsCount: 0, searchTermsCount: 0 };
  }

  const aggMap = new Map<string, AmazonKeywordMetricInput>();

  for (const r of rows) {
    const cleanText = r.keywordText.trim();
    if (!cleanText) continue;

    const adGroupName = (r.adGroupName || "").trim();
    const matchType = (r.matchType || (r.targetingType === "SEARCH_TERM" ? "SEARCH_TERM" : "MANUAL")).trim().toUpperCase();
    const key = [
      r.campaignId,
      adGroupName.toLowerCase(),
      cleanText.toLowerCase(),
      matchType,
      r.targetingType,
      r.dateWindow || dateWindow,
    ].join("|");

    const cur = aggMap.get(key);
    if (!cur) {
      aggMap.set(key, {
        ...r,
        adGroupName,
        keywordText: cleanText,
        matchType,
        dateWindow: r.dateWindow || dateWindow,
      });
    } else {
      cur.spend += r.spend;
      cur.impressions += r.impressions;
      cur.clicks += r.clicks;
      cur.orders += r.orders;
      cur.sales += r.sales;
      if (r.status && cur.status === "ENABLED") {
        cur.status = r.status;
      }
    }
  }

  const aggregated = Array.from(aggMap.values());

  await pMap(
    aggregated,
    async (kw) => {
      const ctr = kw.impressions > 0 ? Math.round((kw.clicks / kw.impressions) * 10000) / 100 : 0;
      const cpc = kw.clicks > 0 ? Math.round((kw.spend / kw.clicks) * 100) / 100 : 0;
      const acos = kw.sales > 0 ? Math.round((kw.spend / kw.sales) * 1000) / 10 : null;
      const roas = kw.spend > 0 ? Math.round((kw.sales / kw.spend) * 100) / 100 : null;
      const roundedSpend = Math.round(kw.spend * 100) / 100;
      const roundedSales = Math.round(kw.sales * 100) / 100;

      const resolvedBrand =
        kw.brand ||
        detectAmazonBrand(`${kw.campaignName} ${kw.adGroupName} ${kw.keywordText}`, brands, productToBrandMap)
          .detectedBrand ||
        "Halte / General";

      const win = kw.dateWindow || dateWindow;

      await prisma.keywordMetric.upsert({
        where: {
          adConnectionId_platform_campaignId_adGroupName_keywordText_matchType_targetingType_dateWindow: {
            adConnectionId,
            platform: "AMAZON",
            campaignId: kw.campaignId,
            adGroupName: kw.adGroupName,
            keywordText: kw.keywordText,
            matchType: kw.matchType,
            targetingType: kw.targetingType,
            dateWindow: win,
          },
        },
        update: {
          campaignName: kw.campaignName,
          status: kw.status || "ENABLED",
          brand: resolvedBrand,
          spend: roundedSpend,
          impressions: Math.round(kw.impressions),
          clicks: Math.round(kw.clicks),
          conversions: Math.round(kw.orders),
          sales: roundedSales,
          orders: Math.round(kw.orders),
          ctr,
          cpc,
          acos,
          roas,
        },
        create: {
          adConnectionId,
          platform: "AMAZON",
          campaignId: kw.campaignId,
          campaignName: kw.campaignName,
          adGroupName: kw.adGroupName,
          keywordText: kw.keywordText,
          matchType: kw.matchType,
          targetingType: kw.targetingType,
          status: kw.status || "ENABLED",
          brand: resolvedBrand,
          spend: roundedSpend,
          impressions: Math.round(kw.impressions),
          clicks: Math.round(kw.clicks),
          conversions: Math.round(kw.orders),
          sales: roundedSales,
          orders: Math.round(kw.orders),
          ctr,
          cpc,
          acos,
          roas,
          dateWindow: win,
        },
      });
    },
    15
  );

  return {
    totalUpserted: aggregated.length,
    keywordsCount: aggregated.filter((a) => a.targetingType === "KEYWORD").length,
    searchTermsCount: aggregated.filter((a) => a.targetingType === "SEARCH_TERM").length,
  };
}
