import * as XLSX from "xlsx";
import prisma from "@/lib/prisma";
import { invalidateAmazonMetricsCache } from "@/lib/amazonMetrics";
import { invalidateServicesCache } from "@/lib/services";
import {
  AmazonKeywordMetricInput,
  AmazonTimingMetricInput,
  detectAmazonBrand,
  loadAmazonBrandContext,
  pMap,
  upsertAmazonKeywords,
  upsertAmazonTimingMetrics
} from "@/lib/amazonShared";

export interface ParsedAmazonRow {
  date: Date;
  hasExplicitDate: boolean;
  campaignName: string;
  adGroupName: string;
  campaignType: string;
  status: string;
  keywordText: string | null;
  searchTermText: string | null;
  matchType: string | null;
  targetingType: "KEYWORD" | "SEARCH_TERM" | null;
  bidAmount: number | null;
  biddingStrategy: string | null;
  suggestedBidLow: number | null;
  suggestedBidHigh: number | null;
  topImpressionPct: number | null;
  impressionShare: number | null;
  placement: string | null;
  hourOfDay: number | null;
  dayOfWeekName: string | null;
  impressions: number;
  clicks: number;
  spend: number;
  ctr: number;
  cpc: number;
  orders: number;
  sales: number;
  acos: number | null;
  roas: number | null;
  raw: any;
}

export function parseAmazonReportBuffer(buffer: Buffer): ParsedAmazonRow[] {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  const rows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

  const parsed: ParsedAmazonRow[] = [];
  const now = new Date();

  const normalize = (str: string) => str.toLowerCase().replace(/[^a-z0-9]/g, "");

  for (const r of rows) {
    const rowKeys = Object.keys(r);

    // Multi-tiered column lookup: 1) Exact key, 2) Exact normalized, 3) StartsWith / Contains
    const getVal = (...keys: string[]) => {
      // 1. Exact match
      for (const k of keys) {
        if (r[k] !== undefined && r[k] !== "") return r[k];
      }
      // 2. Exact normalized match (ignoring spaces, casing, punctuation)
      for (const k of keys) {
        const normK = normalize(k);
        for (const rk of rowKeys) {
          if (normalize(rk) === normK) {
            if (r[rk] !== undefined && r[rk] !== "") return r[rk];
          }
        }
      }
      // 3. Prefix or contains match (e.g. "Spend (INR)" matches "Spend")
      for (const k of keys) {
        const normK = normalize(k);
        for (const rk of rowKeys) {
          const normRk = normalize(rk);
          if (normRk.startsWith(normK) || normRk.endsWith(normK) || normRk.includes(normK)) {
            if (r[rk] !== undefined && r[rk] !== "") return r[rk];
          }
        }
      }
      return null;
    };

    const campaignName = getVal("Campaign Name", "Campaign name", "Campaign", "campaignName");
    if (!campaignName) continue; // Skip rows without campaign name

    // Parse date (supports Date object, Excel serial number, or date string - strictly for daily breakdown, NOT campaign start date)
    const getDateRaw = () => {
      for (const k of ["Date", "Day", "Report Date", "Start Date"]) {
        if (r[k] !== undefined && r[k] !== "") return r[k];
      }
      for (const rk of rowKeys) {
        const normRk = normalize(rk);
        if (normRk === "date" || normRk === "day" || normRk === "reportdate" || normRk === "startdate") {
          if (r[rk] !== undefined && r[rk] !== "") return r[rk];
        }
      }
      return null;
    };
    const dateRaw = getDateRaw();
    let rowDate = new Date();
    let hasExplicitDate = false;
    if (dateRaw) {
      if (typeof dateRaw === "number" && dateRaw > 20000 && dateRaw < 70000) {
        // Excel serial date format
        rowDate = new Date((dateRaw - 25569) * 86400 * 1000);
        hasExplicitDate = true;
      } else if (typeof dateRaw === "string") {
        const trimmed = dateRaw.trim();
        const parts = trimmed.split(/[\/\-\.]/);
        if (parts.length === 3 && parts[2].length === 4 && parseInt(parts[0], 10) > 12) {
          // DD/MM/YYYY format
          rowDate = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
          hasExplicitDate = !isNaN(rowDate.getTime());
        } else {
          const d = new Date(trimmed);
          if (!isNaN(d.getTime())) {
            rowDate = d;
            hasExplicitDate = true;
          }
        }
      } else if (dateRaw instanceof Date && !isNaN(dateRaw.getTime())) {
        rowDate = dateRaw;
        hasExplicitDate = true;
      }
    }

    const campaignType = getVal("Ad product", "Type", "Campaign Type", "Targeting Type") || "Sponsored Products";
    const status = getVal("Target status", "Campaign delivery status", "Status", "Campaign Status", "State") || "ENABLED";
    const adGroupName = String(getVal("Ad group name", "Ad Group Name", "Ad Group") || "").trim();

    const getExactVal = (...keys: string[]) => {
      for (const k of keys) {
        if (r[k] !== undefined && r[k] !== "") return r[k];
      }
      for (const k of keys) {
        const normK = normalize(k);
        for (const rk of rowKeys) {
          if (normalize(rk) === normK && r[rk] !== undefined && r[rk] !== "") return r[rk];
        }
      }
      return null;
    };

    const searchTermVal = getExactVal("Search term", "Customer Search Term", "Search Term", "Matched Product") || getVal("Customer Search Term", "Search Term");
    const keywordVal = getExactVal("Keyword", "Keyword Text", "Targeting Expression", "Target", "Matched target");
    const rawTargeting = getExactVal("Targeting");
    const targetingIsMode = typeof rawTargeting === "string" && ["manual", "automatic", "auto"].includes(rawTargeting.trim().toLowerCase());

    const searchTermText = searchTermVal ? String(searchTermVal).trim() : null;
    const explicitKeyword = keywordVal
      ? String(keywordVal).trim()
      : rawTargeting && !targetingIsMode
      ? String(rawTargeting).trim()
      : null;

    let keywordText: string | null = explicitKeyword;
    let targetingType: "KEYWORD" | "SEARCH_TERM" | null = null;
    if (searchTermText) {
      targetingType = "SEARCH_TERM";
      if (!keywordText) {
        keywordText = searchTermText;
      }
    } else if (explicitKeyword) {
      targetingType = "KEYWORD";
    }

    const matchTypeRaw = getVal("Targeting match type", "Match Type", "Match type");
    const matchType = matchTypeRaw ? String(matchTypeRaw).trim().toUpperCase() : (targetingType === "SEARCH_TERM" ? "SEARCH_TERM" : keywordText ? "MANUAL" : null);

    const cleanNum = (val: any) => {
      if (typeof val === "number") return val;
      if (!val) return 0;
      const cleaned = String(val).replace(/[^0-9.-]/g, "");
      const n = parseFloat(cleaned);
      return isNaN(n) ? 0 : n;
    };

    const cleanOptNum = (val: any): number | null => {
      if (val === undefined || val === null || val === "") return null;
      if (typeof val === "number") return isNaN(val) ? null : val;
      const cleaned = String(val).replace(/[^0-9.-]/g, "");
      if (!cleaned) return null;
      const n = parseFloat(cleaned);
      return isNaN(n) ? null : n;
    };

    const bidAmount = cleanOptNum(getVal("Target bid", "Bid", "Keyword Bid", "Max Bid", "Ad Group Default Bid", "CPC Bid"));
    const biddingStrategyVal = getVal("Campaign bid strategy", "Campaign Bidding Strategy", "Bidding Strategy", "Bidding strategy");
    const biddingStrategy = biddingStrategyVal ? String(biddingStrategyVal).trim() : null;
    const suggestedBidLow = cleanOptNum(getVal("Suggested Bid (Low)", "Suggested Bid Low", "Suggested Bid"));
    const suggestedBidHigh = cleanOptNum(getVal("Suggested Bid (High)", "Suggested Bid High"));
    const topImpressionPct = cleanOptNum(getVal("Top-of-search IS", "Top-of-search Impression Share", "Top Impression Share"));
    const impressionShare = cleanOptNum(getVal("Impression Share", "Search Impression Share"));
    const placementVal = getVal("Placement name", "Placement", "Placement Type");
    const placement = placementVal ? String(placementVal).trim() : null;

    const rawHourVal = getVal("Hour", "Hour of Day", "Start Time", "Time of Day", "Time");
    let hourOfDay: number | null = null;
    if (rawHourVal !== null) {
      const hourStr = String(rawHourVal).trim();
      const hm = hourStr.match(/^(\d{1,2})(?::\d{2})?(?:\s*(am|pm))?/i);
      if (hm) {
        let h = parseInt(hm[1], 10);
        const mer = hm[2]?.toLowerCase();
        if (mer === "pm" && h < 12) h += 12;
        if (mer === "am" && h === 12) h = 0;
        if (h >= 0 && h <= 23) hourOfDay = h;
      }
    }
    const rawDayVal = getVal("Day of week", "Day of Week", "Weekday");
    const dayOfWeekName = rawDayVal ? String(rawDayVal).trim() : null;

    const impressions = Math.round(cleanNum(getVal("Impressions", "Impression")));
    const clicks = Math.round(cleanNum(getVal("Clicks", "Click")));
    const spend = cleanNum(getVal("Total cost", "Spend", "Cost"));
    const orders = Math.round(cleanNum(getVal("Purchases", "7 Day Total Orders", "14 Day Total Orders", "Total Orders", "Orders", "Units")));
    const sales = cleanNum(getVal("Sales", "7 Day Total Sales", "14 Day Total Sales", "Total Sales"));

    const ctr = impressions > 0 ? (clicks / impressions) * 100 : cleanNum(getVal("CTR", "Click-Through Rate", "Click-Thru Rate"));
    const cpc = clicks > 0 ? spend / clicks : cleanNum(getVal("CPC", "Cost Per Click"));
    const acos = sales > 0 ? (spend / sales) * 100 : cleanNum(getVal("ACOS", "Total Advertising Cost of Sales"));
    const roas = spend > 0 ? sales / spend : cleanNum(getVal("ROAS", "Total Return on Advertising Spend"));

    parsed.push({
      date: rowDate,
      hasExplicitDate,
      campaignName: String(campaignName).trim(),
      adGroupName,
      campaignType: String(campaignType).trim(),
      status: String(status).toUpperCase(),
      keywordText,
      searchTermText,
      matchType,
      targetingType,
      bidAmount,
      biddingStrategy,
      suggestedBidLow,
      suggestedBidHigh,
      topImpressionPct,
      impressionShare,
      placement,
      hourOfDay,
      dayOfWeekName,
      impressions,
      clicks,
      spend,
      ctr: Math.round(ctr * 100) / 100,
      cpc: Math.round(cpc * 100) / 100,
      orders,
      sales: Math.round(sales * 100) / 100,
      acos: acos ? Math.round(acos * 10) / 10 : null,
      roas: roas ? Math.round(roas * 10) / 10 : null,
      raw: r
    });
  }

  return parsed;
}

export async function ingestAmazonReportRows(rows: ParsedAmazonRow[], sourceLabel = "Amazon Store (Report Ingestion)") {
  if (rows.length === 0) {
    throw new Error("No valid campaign rows found in the report");
  }

  const hasKeywordRows = rows.some((r) => Boolean(r.keywordText || r.searchTermText));
  const hasExplicitDates = rows.some((r) => r.hasExplicitDate);
  const isSummaryKeywordOnlyUpload = hasKeywordRows && !hasExplicitDates;

  const existingConn = await prisma.adConnection.findUnique({
    where: { platformAccountId: "amz_in_store" },
    select: { metadata: true, accessTokenEnc: true }
  });
  let prevMeta: Record<string, any> = {};
  if (existingConn?.metadata) {
    try {
      prevMeta = JSON.parse(existingConn.metadata);
    } catch {}
  }

  // 1. Ensure Amazon AdConnection exists
  const conn = await prisma.adConnection.upsert({
    where: { platformAccountId: "amz_in_store" },
    update: {
      status: "CONNECTED",
      isEnabled: true,
      lastSyncedAt: new Date(),
      label: sourceLabel,
      platform: "AMAZON",
      metadata: JSON.stringify({
        ...prevMeta,
        ingestionMode: existingConn?.accessTokenEnc?.includes(":") ? "oauth" : "manual",
        lastReportUploadedAt: new Date().toISOString(),
        lastReportFileName: sourceLabel,
        hasKeywordReport: Boolean(prevMeta.hasKeywordReport || hasKeywordRows)
      })
    },
    create: {
      platformAccountId: "amz_in_store",
      label: sourceLabel,
      platform: "AMAZON",
      status: "CONNECTED",
      isEnabled: true,
      accessTokenEnc: "manual_ingestion_active",
      lastSyncedAt: new Date(),
      metadata: JSON.stringify({
        ingestionMode: "manual",
        lastReportUploadedAt: new Date().toISOString(),
        lastReportFileName: sourceLabel,
        hasKeywordReport: hasKeywordRows
      })
    }
  });

  // 2. Prepare Brand Mapping Lookups & Existing Amazon Campaigns (deduplicate across legacy amz_A0... IDs vs new numeric IDs)
  const [{ brands, productToBrandMap }, existingAmzCamps] = await Promise.all([
    loadAmazonBrandContext(),
    prisma.campaign.findMany({
      where: { adConnectionId: conn.id },
      select: {
        id: true,
        name: true,
        platformCampaignId: true,
        adSets: { select: { id: true, platformAdSetId: true }, take: 1 }
      }
    })
  ]);
  const campByLowerName = new Map(existingAmzCamps.map((c) => [c.name.trim().toLowerCase(), c]));

  // Derive overall date range span from "Date range" column (e.g. "Dec 23, 2026 - Dec 29, 2026") when Date column is absent
  let inferredRangeStart: Date | null = null;
  let inferredRangeEnd: Date | null = null;
  if (!hasExplicitDates) {
    for (const r of rows) {
      const dr = String(r.raw?.["Date range"] || "").trim();
      if (!dr || !dr.includes("-")) continue;
      const parts = dr.split(/\s+-\s+/);
      if (parts.length === 2) {
        const d1 = new Date(parts[0].trim());
        const d2 = new Date(parts[1].trim());
        if (!isNaN(d1.getTime()) && (!inferredRangeStart || d1 < inferredRangeStart)) {
          inferredRangeStart = new Date(Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate()));
        }
        if (!isNaN(d2.getTime()) && (!inferredRangeEnd || d2 > inferredRangeEnd)) {
          inferredRangeEnd = new Date(Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate()));
        }
      }
    }
  }

  // 3. Group rows by campaign
  const campaignNames = Array.from(new Set(rows.map(r => r.campaignName)));
  const allKeywordInputs: AmazonKeywordMetricInput[] = [];
  const allTimingInputs: AmazonTimingMetricInput[] = [];
  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const resolveDayIdx = (name: string): number => {
    const n = name.trim().toLowerCase();
    return dayNames.findIndex((d) => d.toLowerCase().startsWith(n.slice(0, 3)));
  };

  await pMap(campaignNames, async (cName) => {
    const cRows = rows.filter(r => r.campaignName === cName);
    const { detectedBrand, brandPageId, matchedProducts } = detectAmazonBrand(cName, brands, productToBrandMap);

    const existingCamp = campByLowerName.get(cName.trim().toLowerCase());
    const rawCampId = cRows[0].raw?.["Campaign ID"] || cRows[0].raw?.["Campaign Id"] || cRows[0].raw?.["campaignId"];
    const nameHash = Buffer.from(cName).toString("hex").slice(0, 8);
    const cleanId = cName.replace(/[^a-zA-Z0-9_-]/g, "_").toLowerCase().substring(0, 45);
    const platformCampaignId = existingCamp?.platformCampaignId || (rawCampId ? `amz_${rawCampId}` : `amz_${cleanId}_${nameHash}`);

    // Upsert Campaign
    const campaign = await prisma.campaign.upsert({
      where: { platformCampaignId },
      update: {
        name: cName,
        objective: cRows[0].campaignType,
        brandPageId,
        products: matchedProducts
      },
      create: {
        platformCampaignId,
        name: cName,
        objective: cRows[0].campaignType,
        format: cRows[0].campaignType,
        adConnectionId: conn.id,
        brandPageId,
        products: matchedProducts
      }
    });

    // Reuse existing Ad Set if campaign already had one, otherwise upsert Default Ad Set
    const platformAdSetId = existingCamp?.adSets?.[0]?.platformAdSetId || `amz_adset_${cleanId}`;
    const adSet = await prisma.adSet.upsert({
      where: { platformAdSetId },
      update: { name: `${cName} (Ad Group)` },
      create: {
        platformAdSetId,
        name: `${cName} (Ad Group)`,
        campaignId: campaign.id
      }
    });

    // Aggregate Daily Metrics by date and collect Keyword / Search Term rows for batch aggregation
    const byDate = new Map<string, { date: Date; spend: number; impressions: number; clicks: number; orders: number; sales: number }>();
    let sumSpend = 0;
    let sumImpressions = 0;
    let sumClicks = 0;
    let sumOrders = 0;
    let sumSales = 0;
    for (const r of cRows) {
      sumSpend += r.spend;
      sumImpressions += r.impressions;
      sumClicks += r.clicks;
      sumOrders += r.orders;
      sumSales += r.sales;
      if (!isSummaryKeywordOnlyUpload) {
        const metricDate = new Date(Date.UTC(r.date.getFullYear(), r.date.getMonth(), r.date.getDate()));
        const dKey = metricDate.toISOString();
        const cur = byDate.get(dKey) || { date: metricDate, spend: 0, impressions: 0, clicks: 0, orders: 0, sales: 0 };
        cur.spend += r.spend;
        cur.impressions += r.impressions;
        cur.clicks += r.clicks;
        cur.orders += r.orders;
        cur.sales += r.sales;
        byDate.set(dKey, cur);
      }

      if (r.searchTermText) {
        allKeywordInputs.push({
          campaignId: platformCampaignId,
          campaignName: cName,
          adGroupName: r.adGroupName || "",
          keywordText: r.searchTermText,
          matchType: "SEARCH_TERM",
          targetingType: "SEARCH_TERM",
          status: r.status,
          brand: detectedBrand,
          spend: r.spend,
          impressions: r.impressions,
          clicks: r.clicks,
          orders: r.orders,
          sales: r.sales,
          bidAmount: r.bidAmount,
          biddingStrategy: r.biddingStrategy,
          suggestedBidLow: r.suggestedBidLow,
          suggestedBidHigh: r.suggestedBidHigh,
          topImpressionPct: r.topImpressionPct,
          impressionShare: r.impressionShare,
          placement: r.placement,
          dateWindow: "30d"
        });
      }

      if (r.keywordText && (!r.searchTermText || r.keywordText.toLowerCase() !== r.searchTermText.toLowerCase())) {
        allKeywordInputs.push({
          campaignId: platformCampaignId,
          campaignName: cName,
          adGroupName: r.adGroupName || "",
          keywordText: r.keywordText,
          matchType: r.matchType || "MANUAL",
          targetingType: "KEYWORD",
          status: r.status,
          brand: detectedBrand,
          spend: r.spend,
          impressions: r.impressions,
          clicks: r.clicks,
          orders: r.orders,
          sales: r.sales,
          bidAmount: r.bidAmount,
          biddingStrategy: r.biddingStrategy,
          suggestedBidLow: r.suggestedBidLow,
          suggestedBidHigh: r.suggestedBidHigh,
          topImpressionPct: r.topImpressionPct,
          impressionShare: r.impressionShare,
          placement: r.placement,
          dateWindow: "30d"
        });
      }

      if (r.hourOfDay !== null) {
        allTimingInputs.push({
          granularity: "HOUR_OF_DAY",
          campaignId: "ALL",
          campaignName: "All Amazon Campaigns",
          brand: "All Brands",
          dayOfWeek: -1,
          dayName: null,
          hourOfDay: r.hourOfDay,
          endHour: r.hourOfDay + 1,
          spend: r.spend,
          impressions: r.impressions,
          clicks: r.clicks,
          orders: r.orders,
          sales: r.sales,
          dateWindow: "30d"
        });
      }

      if (r.dayOfWeekName || r.hasExplicitDate) {
        const dIdx = r.dayOfWeekName ? resolveDayIdx(r.dayOfWeekName) : r.date.getDay();
        if (dIdx >= 0) {
          allTimingInputs.push({
            granularity: "DAY_OF_WEEK",
            campaignId: "ALL",
            campaignName: "All Amazon Campaigns",
            brand: "All Brands",
            dayOfWeek: dIdx,
            dayName: dayNames[dIdx],
            hourOfDay: -1,
            spend: r.spend,
            impressions: r.impressions,
            clicks: r.clicks,
            orders: r.orders,
            sales: r.sales,
            dateWindow: "30d"
          });
        }
      }
    }

    // Upsert Daily Metrics (or inferred summary range endpoint when Date column was omitted)
    if (!isSummaryKeywordOnlyUpload && byDate.size > 0) {
      const datesArr = Array.from(byDate.values()).map((d) => d.date.getTime());
      const minDt = new Date(Math.min(...datesArr));
      const maxDt = new Date(Math.max(...datesArr));
      // Clear any previous range-summary rows that overlap this exact daily report window to prevent double-counting
      await prisma.$executeRaw`
        DELETE FROM "DailyMetric"
        WHERE "adSetId" = ${adSet.id}
          AND date >= ${minDt} AND date <= ${maxDt}
          AND ("rawResponse"->>'source') = 'amazon_range_summary'
      `;

      for (const agg of Array.from(byDate.values())) {
        const aggAcos = agg.sales > 0 ? Math.round((agg.spend / agg.sales) * 1000) / 10 : null;
        const aggRoas = agg.spend > 0 ? Math.round((agg.sales / agg.spend) * 100) / 100 : null;
        const existingDaily = await prisma.dailyMetric.findUnique({
          where: { adSetId_date: { adSetId: adSet.id, date: agg.date } },
          select: { spend: true, rawResponse: true }
        });

        // Do not downgrade an existing campaign-summary row with a partial keyword-only report on the same date
        const existingSource = (existingDaily?.rawResponse as any)?.source;
        if (
          hasKeywordRows &&
          existingDaily &&
          existingSource === "amazon_report" &&
          Number(existingDaily.spend) > agg.spend
        ) {
          continue;
        }

        await prisma.dailyMetric.upsert({
          where: {
            adSetId_date: {
              adSetId: adSet.id,
              date: agg.date
            }
          },
          update: {
            spend: agg.spend,
            impressions: agg.impressions,
            clicks: agg.clicks,
            rawResponse: {
              orders: agg.orders,
              sales: agg.sales,
              acos: aggAcos,
              roas: aggRoas,
              conversions: agg.orders,
              source: hasKeywordRows ? "amazon_keyword_report" : "amazon_report"
            }
          },
          create: {
            adSetId: adSet.id,
            date: agg.date,
            spend: agg.spend,
            impressions: agg.impressions,
            clicks: agg.clicks,
            rawResponse: {
              orders: agg.orders,
              sales: agg.sales,
              acos: aggAcos,
              roas: aggRoas,
              conversions: agg.orders,
              source: hasKeywordRows ? "amazon_keyword_report" : "amazon_report"
            }
          }
        });
      }
    } else if (isSummaryKeywordOnlyUpload && inferredRangeEnd && (sumSpend > 0 || sumSales > 0 || sumImpressions > 0)) {
      const existingExactDaily = await prisma.dailyMetric.findFirst({
        where: {
          adSetId: adSet.id,
          date: {
            gte: inferredRangeStart || inferredRangeEnd,
            lte: inferredRangeEnd
          }
        },
        select: { id: true, rawResponse: true }
      });
      const existingSrc = (existingExactDaily?.rawResponse as any)?.source;
      if (!existingExactDaily || existingSrc === "amazon_range_summary") {
        const rangeAcos = sumSales > 0 ? Math.round((sumSpend / sumSales) * 1000) / 10 : null;
        const rangeRoas = sumSpend > 0 ? Math.round((sumSales / sumSpend) * 100) / 100 : null;
        await prisma.dailyMetric.upsert({
          where: {
            adSetId_date: {
              adSetId: adSet.id,
              date: inferredRangeEnd
            }
          },
          update: {
            spend: Math.round(sumSpend * 100) / 100,
            impressions: Math.round(sumImpressions),
            clicks: Math.round(sumClicks),
            rawResponse: {
              orders: Math.round(sumOrders),
              sales: Math.round(sumSales * 100) / 100,
              acos: rangeAcos,
              roas: rangeRoas,
              conversions: Math.round(sumOrders),
              source: "amazon_range_summary"
            }
          },
          create: {
            adSetId: adSet.id,
            date: inferredRangeEnd,
            spend: Math.round(sumSpend * 100) / 100,
            impressions: Math.round(sumImpressions),
            clicks: Math.round(sumClicks),
            rawResponse: {
              orders: Math.round(sumOrders),
              sales: Math.round(sumSales * 100) / 100,
              acos: rangeAcos,
              roas: rangeRoas,
              conversions: Math.round(sumOrders),
              source: "amazon_range_summary"
            }
          }
        });
      }
    }
  }, 12);

  // 4. Aggregate & upsert all Amazon Keyword & Search Term rows
  const kwSummary = await upsertAmazonKeywords(conn.id, allKeywordInputs, brands, productToBrandMap, "30d");
  const timingCount = await upsertAmazonTimingMetrics(conn.id, allTimingInputs, "30d");

  invalidateAmazonMetricsCache();
  invalidateServicesCache();

  return {
    connectionId: conn.id,
    campaignsCount: campaignNames.length,
    rowsIngested: rows.length,
    keywordsIngested: kwSummary.keywordsCount,
    searchTermsIngested: kwSummary.searchTermsCount,
    timingRecordsIngested: timingCount
  };
}
