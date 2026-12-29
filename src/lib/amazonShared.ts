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
  bidAmount?: number | null;
  biddingStrategy?: string | null;
  suggestedBidLow?: number | null;
  suggestedBidHigh?: number | null;
  topImpressionPct?: number | null;
  impressionShare?: number | null;
  placement?: string | null;
  dateWindow?: string;
}

export interface AmazonTimingMetricInput {
  granularity: "HOUR_OF_DAY" | "DAY_OF_WEEK" | "DAY_HOUR" | "AD_SCHEDULE";
  campaignId: string;
  campaignName: string;
  brand?: string | null;
  dayOfWeek: number;
  dayName: string | null;
  hourOfDay: number;
  endHour?: number | null;
  bidModifier?: number | null;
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
      if (cur.bidAmount == null && r.bidAmount != null) cur.bidAmount = r.bidAmount;
      if (!cur.biddingStrategy && r.biddingStrategy) cur.biddingStrategy = r.biddingStrategy;
      if (cur.suggestedBidLow == null && r.suggestedBidLow != null) cur.suggestedBidLow = r.suggestedBidLow;
      if (cur.suggestedBidHigh == null && r.suggestedBidHigh != null) cur.suggestedBidHigh = r.suggestedBidHigh;
      if (cur.topImpressionPct == null && r.topImpressionPct != null) cur.topImpressionPct = r.topImpressionPct;
      if (cur.impressionShare == null && r.impressionShare != null) cur.impressionShare = r.impressionShare;
      if (!cur.placement && r.placement) cur.placement = r.placement;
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
          bidAmount: kw.bidAmount ?? undefined,
          biddingStrategy: kw.biddingStrategy ?? undefined,
          suggestedBidLow: kw.suggestedBidLow ?? undefined,
          suggestedBidHigh: kw.suggestedBidHigh ?? undefined,
          topImpressionPct: kw.topImpressionPct ?? undefined,
          impressionShare: kw.impressionShare ?? undefined,
          placement: kw.placement ?? undefined,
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
          bidAmount: kw.bidAmount ?? null,
          biddingStrategy: kw.biddingStrategy ?? null,
          suggestedBidLow: kw.suggestedBidLow ?? null,
          suggestedBidHigh: kw.suggestedBidHigh ?? null,
          topImpressionPct: kw.topImpressionPct ?? null,
          impressionShare: kw.impressionShare ?? null,
          placement: kw.placement ?? null,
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

/**
 * Aggregates and upserts Amazon Day-of-Week / Hourly / Placement Timing metrics into AdTimingMetric.
 */
export async function upsertAmazonTimingMetrics(
  adConnectionId: string,
  rows: AmazonTimingMetricInput[],
  dateWindow: string = "30d"
): Promise<number> {
  if (rows.length === 0) return 0;

  const aggMap = new Map<string, AmazonTimingMetricInput>();
  for (const r of rows) {
    const win = r.dateWindow || dateWindow;
    const key = `${r.granularity}|${r.campaignId}|${r.dayOfWeek}|${r.hourOfDay}|${win}`;
    const cur = aggMap.get(key);
    if (!cur) {
      aggMap.set(key, { ...r, dateWindow: win });
    } else {
      cur.spend += r.spend;
      cur.impressions += r.impressions;
      cur.clicks += r.clicks;
      cur.orders += r.orders;
      cur.sales += r.sales;
    }
  }

  const aggregated = Array.from(aggMap.values());
  await pMap(
    aggregated,
    async (tm) => {
      const ctr = tm.impressions > 0 ? Math.round((tm.clicks / tm.impressions) * 10000) / 100 : 0;
      const cpc = tm.clicks > 0 ? Math.round((tm.spend / tm.clicks) * 100) / 100 : 0;
      const acos = tm.sales > 0 ? Math.round((tm.spend / tm.sales) * 1000) / 10 : null;
      const roas = tm.spend > 0 ? Math.round((tm.sales / tm.spend) * 100) / 100 : null;
      const win = tm.dateWindow || dateWindow;

      await prisma.adTimingMetric.upsert({
        where: {
          adConnectionId_platform_granularity_campaignId_dayOfWeek_hourOfDay_dateWindow: {
            adConnectionId,
            platform: "AMAZON",
            granularity: tm.granularity,
            campaignId: tm.campaignId,
            dayOfWeek: tm.dayOfWeek,
            hourOfDay: tm.hourOfDay,
            dateWindow: win,
          },
        },
        update: {
          campaignName: tm.campaignName,
          brand: tm.brand || "All Brands",
          dayName: tm.dayName,
          endHour: tm.endHour ?? null,
          bidModifier: tm.bidModifier ?? null,
          spend: Math.round(tm.spend * 100) / 100,
          impressions: Math.round(tm.impressions),
          clicks: Math.round(tm.clicks),
          conversions: Math.round(tm.orders),
          sales: Math.round(tm.sales * 100) / 100,
          ctr,
          cpc,
          acos,
          roas,
        },
        create: {
          adConnectionId,
          platform: "AMAZON",
          granularity: tm.granularity,
          campaignId: tm.campaignId,
          campaignName: tm.campaignName,
          brand: tm.brand || "All Brands",
          dayOfWeek: tm.dayOfWeek,
          dayName: tm.dayName,
          hourOfDay: tm.hourOfDay,
          endHour: tm.endHour ?? null,
          bidModifier: tm.bidModifier ?? null,
          spend: Math.round(tm.spend * 100) / 100,
          impressions: Math.round(tm.impressions),
          clicks: Math.round(tm.clicks),
          conversions: Math.round(tm.orders),
          sales: Math.round(tm.sales * 100) / 100,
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

  return aggregated.length;
}
