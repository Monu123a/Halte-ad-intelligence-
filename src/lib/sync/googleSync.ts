import prisma from "@/lib/prisma";
import { GoogleAdsConnector } from "@/lib/connector/google";
import { decrypt, encrypt } from "@/lib/crypto";
import { invalidateGoogleMetricsCache } from "@/lib/googleMetrics";
import { invalidateGeoReportCache } from "@/lib/geoIntelligence";

const connector = new GoogleAdsConnector();

function detectBrandName(
  text: string,
  brands: Array<{ name: string; pageId: string }>,
  productToBrandMap: Map<string, string>
): string | null {
  const lower = text.toLowerCase();
  let detectedBrand: string | null = null;
  for (const [product, brandName] of Array.from(productToBrandMap.entries())) {
    if (lower.includes(product)) {
      detectedBrand = brandName;
    }
  }
  for (const b of brands) {
    if (lower.includes(b.name.toLowerCase())) {
      detectedBrand = b.name;
    }
  }
  if (!detectedBrand) {
    if (/hose|sprinkler|combisystem|rollup/i.test(lower)) detectedBrand = "Gardena";
    else if (/brush|chainsaw|tiller|fogger|mower|snow\s?chain|trimmer/i.test(lower)) detectedBrand = "BKR";
    else if (/glue|tape|seal|patch/i.test(lower)) detectedBrand = "Gorilla";
    else if (/velcro|hook|loop|one-wrap/i.test(lower)) detectedBrand = "Velcro";
  }
  return detectedBrand;
}

export async function syncGoogleGeoForConnection(
  conn: { id: string; platformAccountId: string; label?: string | null },
  accessToken: string,
  metadata?: any
): Promise<{ totalRegions: number; totalSpend: number; totalConversions: number }> {
  const geoPresets = [
    { start: new Date("2025-01-01T00:00:00.000Z"), normalizedDate: new Date("2020-01-01T00:00:00.000Z") },
    { start: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), normalizedDate: new Date("2026-07-01T00:00:00.000Z") },
    { start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), normalizedDate: new Date("2026-10-01T00:00:00.000Z") },
  ];
  const now = new Date();
  let grandSpend = 0;
  let grandConv = 0;
  let regionsCount = 0;

  for (const preset of geoPresets) {
    try {
      const geoData = await connector.fetchGeoPerformanceAndTargeting(
        accessToken,
        conn.platformAccountId,
        { start: preset.start, end: now },
        metadata
      );
      for (const r of geoData.regions) {
        const conversionsRounded = Math.round(r.conversions);
        if (preset.normalizedDate.getUTCFullYear() === 2020) {
          grandSpend += r.spend;
          grandConv += conversionsRounded;
          regionsCount++;
        }
        const matchedCriteria = geoData.locationCriteria.filter((c) =>
          c.locationName.toLowerCase().includes(r.state.toLowerCase())
        );
        await prisma.geoMetric.upsert({
          where: {
            adConnectionId_region_date: {
              adConnectionId: conn.id,
              region: r.state,
              date: preset.normalizedDate,
            },
          },
          update: {
            spend: r.spend,
            impressions: r.impressions,
            clicks: r.clicks,
            leads: conversionsRounded,
            conversations: 0,
            firstReplies: 0,
            rawResponse: {
              platform: "GOOGLE",
              conversionsExact: r.conversions,
              topCities: r.topCities,
              campaigns: r.campaigns,
              locationCriteria: matchedCriteria,
            },
          },
          create: {
            adConnectionId: conn.id,
            region: r.state,
            date: preset.normalizedDate,
            spend: r.spend,
            impressions: r.impressions,
            clicks: r.clicks,
            leads: conversionsRounded,
            conversations: 0,
            firstReplies: 0,
            rawResponse: {
              platform: "GOOGLE",
              conversionsExact: r.conversions,
              topCities: r.topCities,
              campaigns: r.campaigns,
              locationCriteria: matchedCriteria,
            },
          },
        });
      }
    } catch (err: any) {
      console.warn(`[Google Geo Sync] Preset ${preset.normalizedDate.toISOString()} warning:`, err.message);
    }
  }

  return { totalRegions: regionsCount, totalSpend: Math.round(grandSpend), totalConversions: grandConv };
}

export async function runGoogleSync(connectionId: string, daysBack: number = 30) {
  const conn = await prisma.adConnection.findUnique({
    where: { id: connectionId }
  });

  if (!conn || !conn.accessTokenEnc) {
    throw new Error(`Connection ${connectionId} not found or missing token`);
  }

  if (!conn.isEnabled) {
    console.log(`Google account ${conn.platformAccountId} is disabled. Skipping.`);
    return;
  }

  let accessToken = decrypt(conn.accessTokenEnc);
  const now = new Date();

  // 1. Auto-refresh token if expired
  if (conn.refreshTokenEnc && conn.tokenExpiresAt && conn.tokenExpiresAt <= now) {
    try {
      const oldRefreshToken = decrypt(conn.refreshTokenEnc);
      const refreshResult = await connector.refreshToken(oldRefreshToken);
      accessToken = refreshResult.accessToken;
      
      await prisma.adConnection.update({
        where: { id: conn.id },
        data: {
          accessTokenEnc: encrypt(accessToken),
          tokenExpiresAt: refreshResult.expiresAt
        }
      });
    } catch (e: any) {
      await prisma.adConnection.update({
        where: { id: conn.id },
        data: { status: "ERROR" }
      });
      throw new Error(`Google token refresh failed: ${e.message}`);
    }
  }

  // Parse login-customer-id metadata if it was an MCC child
  let metadata: any = undefined;
  if (conn.metadata) {
    try {
      metadata = JSON.parse(conn.metadata);
    } catch {}
  }

  // 2. Fetch recent metrics (default 30 days for fast daily sync, or specified window)
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - daysBack);

  const rawCampaigns = await connector.fetchCampaigns(accessToken, conn.platformAccountId, metadata);
  const rawAdSets = await connector.fetchAdSets(accessToken, conn.platformAccountId, metadata);
  const metrics = await connector.fetchDailyMetrics(accessToken, conn.platformAccountId, { start: startDate, end: endDate }, metadata);

  // 3. Prepare Brand Mapping Lookups
  const brands = await prisma.brand.findMany();
  const history = await prisma.salesHistory.findMany({
    select: { brand: true, subCategory: true }
  });
  
  const productToBrandMap = new Map<string, string>();
  history.forEach(h => {
    if (h.subCategory && h.brand) productToBrandMap.set(h.subCategory.toLowerCase(), h.brand);
  });

  // Helper for bounded parallel execution
  const pMap = async <T, R>(items: T[], fn: (item: T) => Promise<R>, concurrency = 12): Promise<R[]> => {
    const results: R[] = [];
    for (let i = 0; i < items.length; i += concurrency) {
      const chunk = items.slice(i, i + concurrency);
      const chunkRes = await Promise.all(chunk.map(fn));
      results.push(...chunkRes);
    }
    return results;
  };

  // 4. Map & Upsert Campaigns
  const existingCampaigns = await prisma.campaign.findMany({
    where: { adConnectionId: conn.id },
    select: { platformCampaignId: true, name: true, objective: true }
  });
  const existingCampMap = new Map(existingCampaigns.map(c => [c.platformCampaignId, c]));

  const campaignsToUpsert = rawCampaigns.filter(c => {
    const existing = existingCampMap.get(c.id);
    return !existing || existing.name !== c.name || existing.objective !== c.objective;
  });

  await pMap(campaignsToUpsert, async (c) => {
    const searchString = c.name.toLowerCase();
    let detectedBrand: string | null = null;
    const matchedProducts = new Set<string>();

    for (const [product, brandName] of Array.from(productToBrandMap.entries())) {
      if (searchString.includes(product)) {
        detectedBrand = brandName;
        matchedProducts.add(product);
      }
    }

    for (const b of brands) {
      if (searchString.includes(b.name.toLowerCase())) {
        detectedBrand = b.name;
      }
    }
    
    const brandObj = detectedBrand ? brands.find(b => b.name === detectedBrand) : null;
    
    await prisma.campaign.upsert({
      where: { platformCampaignId: c.id },
      update: {
        name: c.name,
        objective: c.objective,
        brandPageId: brandObj?.pageId,
        products: Array.from(matchedProducts)
      },
      create: {
        platformCampaignId: c.id,
        name: c.name,
        objective: c.objective,
        format: "Search",
        adConnectionId: conn.id,
        brandPageId: brandObj?.pageId,
        products: Array.from(matchedProducts)
      }
    });
  }, 30);

  // 5. Upsert Ad Sets
  const campMap = await prisma.campaign.findMany({ where: { adConnectionId: conn.id } });
  const campIdMap = new Map(campMap.map(c => [c.platformCampaignId, c.id]));

  const existingAdSets = await prisma.adSet.findMany({
    where: { campaign: { adConnectionId: conn.id } },
    select: { platformAdSetId: true, name: true, id: true }
  });
  const existingAdSetMap = new Map(existingAdSets.map(a => [a.platformAdSetId, a.name]));

  // Only upsert rawAdSets if not existing or renamed
  const adSetsToUpsert = rawAdSets.filter(a => {
    const existingName = existingAdSetMap.get(a.id);
    return !existingName || existingName !== a.name;
  });

  await pMap(adSetsToUpsert, async (a) => {
    const parentCampId = campIdMap.get(a.campaignId);
    if (!parentCampId) return;
    
    await prisma.adSet.upsert({
      where: { platformAdSetId: a.id },
      update: { name: a.name },
      create: {
        platformAdSetId: a.id,
        name: a.name,
        campaignId: parentCampId
      }
    });
  }, 30);

  // Ensure campaigns without traditional ad groups (like Performance Max) have a default ad set for metrics
  const missingPmaxCamps = campMap.filter(c => {
    const pmaxKey = `pmax_${c.platformCampaignId}`;
    return !existingAdSetMap.has(pmaxKey);
  });

  await pMap(missingPmaxCamps, async (c) => {
    const pmaxKey = `pmax_${c.platformCampaignId}`;
    await prisma.adSet.upsert({
      where: { platformAdSetId: pmaxKey },
      update: { name: `${c.name} (Asset Group)` },
      create: {
        platformAdSetId: pmaxKey,
        name: `${c.name} (Asset Group)`,
        campaignId: c.id
      }
    });
  }, 30);

  // 6. Upsert Metrics
  const asMap = await prisma.adSet.findMany({ 
    where: { campaign: { adConnectionId: conn.id } } 
  });
  const asIdMap = new Map(asMap.map(a => [a.platformAdSetId, a.id]));

  await pMap(metrics, async (m) => {
    const parentAdSetId = asIdMap.get(m.adSetId);
    if (!parentAdSetId) return;
    
    await prisma.dailyMetric.upsert({
      where: {
        adSetId_date: {
          adSetId: parentAdSetId,
          date: m.date
        }
      },
      update: {
        spend: m.spend,
        impressions: m.impressions,
        clicks: m.clicks,
        rawResponse: m.rawResponse || {}
      },
      create: {
        adSetId: parentAdSetId,
        date: m.date,
        spend: m.spend,
        impressions: m.impressions,
        clicks: m.clicks,
        rawResponse: m.rawResponse || {}
      }
    });
  }, 30);

  // 7. Sync Keyword & Search Term Metrics
  try {
    const kwRows = await connector.fetchKeywordAndSearchTermMetrics(accessToken, conn.platformAccountId, metadata);
    await pMap(kwRows, async (kw) => {
      const ctr = kw.impressions > 0 ? Math.round((kw.clicks / kw.impressions) * 10000) / 100 : 0;
      const cpc = kw.clicks > 0 ? Math.round((kw.spend / kw.clicks) * 100) / 100 : 0;
      const brand = detectBrandName(`${kw.campaignName} ${kw.keywordText}`, brands, productToBrandMap) || "Halte / General";

      await prisma.keywordMetric.upsert({
        where: {
          adConnectionId_platform_campaignId_adGroupName_keywordText_matchType_targetingType_dateWindow: {
            adConnectionId: conn.id,
            platform: "GOOGLE",
            campaignId: kw.campaignId,
            adGroupName: kw.adGroupName || "",
            keywordText: kw.keywordText,
            matchType: kw.matchType,
            targetingType: kw.targetingType,
            dateWindow: kw.dateWindow
          }
        },
        update: {
          campaignName: kw.campaignName,
          status: kw.status,
          brand,
          spend: kw.spend,
          impressions: kw.impressions,
          clicks: kw.clicks,
          conversions: kw.conversions,
          sales: kw.sales,
          ctr,
          cpc,
          qualityScore: kw.qualityScore,
          bidAmount: kw.bidAmount,
          biddingStrategy: kw.biddingStrategy,
          topImpressionPct: kw.topImpressionPct,
          absTopImpressionPct: kw.absTopImpressionPct,
          impressionShare: kw.impressionShare,
          lostRankIS: kw.lostRankIS,
          creativeQuality: kw.creativeQuality,
          landingPageExp: kw.landingPageExp,
          expectedCtr: kw.expectedCtr
        },
        create: {
          adConnectionId: conn.id,
          platform: "GOOGLE",
          campaignId: kw.campaignId,
          campaignName: kw.campaignName,
          adGroupName: kw.adGroupName || "",
          keywordText: kw.keywordText,
          matchType: kw.matchType,
          targetingType: kw.targetingType,
          status: kw.status,
          brand,
          spend: kw.spend,
          impressions: kw.impressions,
          clicks: kw.clicks,
          conversions: kw.conversions,
          sales: kw.sales,
          ctr,
          cpc,
          qualityScore: kw.qualityScore,
          bidAmount: kw.bidAmount,
          biddingStrategy: kw.biddingStrategy,
          topImpressionPct: kw.topImpressionPct,
          absTopImpressionPct: kw.absTopImpressionPct,
          impressionShare: kw.impressionShare,
          lostRankIS: kw.lostRankIS,
          creativeQuality: kw.creativeQuality,
          landingPageExp: kw.landingPageExp,
          expectedCtr: kw.expectedCtr,
          dateWindow: kw.dateWindow
        }
      });
    }, 20);
    console.log(`[Google Sync] Synced ${kwRows.length} keyword & search term records (with bidding & quality signals).`);
  } catch (kwErr: any) {
    console.warn(`[Google Sync] Keyword sync warning:`, kwErr.message);
  }

  // 7b. Sync Google Timing (Hourly / Day-of-Week) & Ad Schedule Bid Modifiers
  try {
    const timingRows = await connector.fetchTimingAndScheduleMetrics(accessToken, conn.platformAccountId, metadata);
    await pMap(timingRows, async (tm) => {
      const ctr = tm.impressions > 0 ? Math.round((tm.clicks / tm.impressions) * 10000) / 100 : 0;
      const cpc = tm.clicks > 0 ? Math.round((tm.spend / tm.clicks) * 100) / 100 : 0;
      const roas = tm.spend > 0 ? Math.round((tm.sales / tm.spend) * 100) / 100 : null;
      const brand = tm.campaignId === "ALL"
        ? "All Brands"
        : (detectBrandName(tm.campaignName, brands, productToBrandMap) || "Halte / General");

      await prisma.adTimingMetric.upsert({
        where: {
          adConnectionId_platform_granularity_campaignId_dayOfWeek_hourOfDay_dateWindow: {
            adConnectionId: conn.id,
            platform: "GOOGLE",
            granularity: tm.granularity,
            campaignId: tm.campaignId,
            dayOfWeek: tm.dayOfWeek,
            hourOfDay: tm.hourOfDay,
            dateWindow: tm.dateWindow
          }
        },
        update: {
          campaignName: tm.campaignName,
          brand,
          dayName: tm.dayName,
          endHour: tm.endHour,
          bidModifier: tm.bidModifier,
          spend: tm.spend,
          impressions: tm.impressions,
          clicks: tm.clicks,
          conversions: tm.conversions,
          sales: tm.sales,
          ctr,
          cpc,
          roas
        },
        create: {
          adConnectionId: conn.id,
          platform: "GOOGLE",
          granularity: tm.granularity,
          campaignId: tm.campaignId,
          campaignName: tm.campaignName,
          brand,
          dayOfWeek: tm.dayOfWeek,
          dayName: tm.dayName,
          hourOfDay: tm.hourOfDay,
          endHour: tm.endHour,
          bidModifier: tm.bidModifier,
          spend: tm.spend,
          impressions: tm.impressions,
          clicks: tm.clicks,
          conversions: tm.conversions,
          sales: tm.sales,
          ctr,
          cpc,
          roas,
          dateWindow: tm.dateWindow
        }
      });
    }, 20);
    console.log(`[Google Sync] Synced ${timingRows.length} timing & ad schedule records.`);
  } catch (tmErr: any) {
    console.warn(`[Google Sync] Timing sync warning:`, tmErr.message);
  }

  // 8. Sync Google Geographical Performance & Location Targeting
  try {
    const geoRes = await syncGoogleGeoForConnection(conn, accessToken, metadata);
    console.log(`[Google Sync] Synced ${geoRes.totalRegions} geo regions (Spend: ₹${geoRes.totalSpend}).`);
  } catch (geoErr: any) {
    console.warn(`[Google Sync] Geo sync warning:`, geoErr.message);
  }

  await prisma.adConnection.update({
    where: { id: conn.id },
    data: { lastSyncedAt: new Date(), status: "CONNECTED" }
  });

  invalidateGoogleMetricsCache();
  invalidateGeoReportCache();
  
  console.log(`[Google Sync] Completed sync for ${conn.label}`);
}
