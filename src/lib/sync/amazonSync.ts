import prisma from "@/lib/prisma";
import { AmazonAdsConnector } from "@/lib/connector/amazon";
import { decrypt, encrypt } from "@/lib/crypto";
import { invalidateAmazonMetricsCache } from "@/lib/amazonMetrics";
import { detectAmazonBrand, loadAmazonBrandContext, pMap, upsertAmazonKeywords } from "@/lib/amazonShared";

const connector = new AmazonAdsConnector();

export async function runAmazonSync(connectionId: string) {
  const conn = await prisma.adConnection.findUnique({
    where: { id: connectionId }
  });

  if (!conn || !conn.accessTokenEnc) {
    throw new Error(`Connection ${connectionId} not found or missing token`);
  }

  if (!conn.isEnabled) {
    console.log(`Amazon account ${conn.platformAccountId} is disabled. Skipping.`);
    return;
  }

  // Handle manual ingestion / report mode gracefully without overwriting lastSyncedAt with a fake API sync date
  if (conn.accessTokenEnc.startsWith("manual_") || !conn.accessTokenEnc.includes(":")) {
    console.log(`[Amazon Sync] Account ${conn.platformAccountId} is in manual CSV/webhook report ingestion mode (skipping API fetch).`);
    let existingMeta: Record<string, any> = {};
    if (conn.metadata) {
      try {
        existingMeta = JSON.parse(conn.metadata);
      } catch {}
    }
    if (existingMeta.ingestionMode !== "manual") {
      await prisma.adConnection.update({
        where: { id: conn.id },
        data: {
          status: "CONNECTED",
          metadata: JSON.stringify({ ...existingMeta, ingestionMode: "manual" })
        }
      });
    }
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
      throw new Error(`Amazon token refresh failed: ${e.message}`);
    }
  }

  let metadata: any = undefined;
  if (conn.metadata) {
    try {
      metadata = JSON.parse(conn.metadata);
    } catch {}
  }

  // 2. Fetch recent 30 days
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - 30);

  const [rawCampaigns, rawAdSets, metrics, kwRows, brandCtx] = await Promise.all([
    connector.fetchCampaigns(accessToken, conn.platformAccountId, metadata),
    connector.fetchAdSets(accessToken, conn.platformAccountId, metadata),
    connector.fetchDailyMetrics(accessToken, conn.platformAccountId, { start: startDate, end: endDate }, metadata),
    connector.fetchKeywordAndSearchTermMetrics(accessToken, conn.platformAccountId, { start: startDate, end: endDate }, metadata),
    loadAmazonBrandContext()
  ]);

  const { brands, productToBrandMap } = brandCtx;

  // 4. Map & Upsert Campaigns
  await pMap(rawCampaigns, async (c) => {
    const { brandPageId, matchedProducts } = detectAmazonBrand(c.name, brands, productToBrandMap);

    await prisma.campaign.upsert({
      where: { platformCampaignId: `amz_${c.id}` },
      update: {
        name: c.name,
        objective: c.objective,
        brandPageId,
        products: matchedProducts
      },
      create: {
        platformCampaignId: `amz_${c.id}`,
        name: c.name,
        objective: c.objective,
        format: c.objective || "Sponsored Products",
        adConnectionId: conn.id,
        brandPageId,
        products: matchedProducts
      }
    });
  });

  // 5. Upsert Ad Sets
  const campMap = await prisma.campaign.findMany({ where: { adConnectionId: conn.id } });
  const campIdMap = new Map(campMap.map(c => [c.platformCampaignId.replace("amz_", ""), c.id]));

  await pMap(rawAdSets, async (a) => {
    const parentCampId = campIdMap.get(a.campaignId);
    if (!parentCampId) return;
    
    await prisma.adSet.upsert({
      where: { platformAdSetId: `amz_adset_${a.id}` },
      update: { name: a.name },
      create: {
        platformAdSetId: `amz_adset_${a.id}`,
        name: a.name,
        campaignId: parentCampId
      }
    });
  });

  // Default ad set for campaigns where ad sets aren't explicitly structured
  await pMap(campMap, async (c) => {
    const defKey = `amz_default_${c.platformCampaignId}`;
    await prisma.adSet.upsert({
      where: { platformAdSetId: defKey },
      update: { name: `${c.name} (Ad Group)` },
      create: {
        platformAdSetId: defKey,
        name: `${c.name} (Ad Group)`,
        campaignId: c.id
      }
    });
  });

  // 6. Upsert Metrics
  const asMap = await prisma.adSet.findMany({ 
    where: { campaign: { adConnectionId: conn.id } } 
  });
  const asIdMap = new Map(asMap.map(a => [a.platformAdSetId, a.id]));

  await pMap(metrics, async (m) => {
    const parentAdSetId = asIdMap.get(m.adSetId) || asIdMap.get(`amz_default_amz_${m.adSetId.replace("amz_camp_", "")}`);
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
  });

  // 7. Upsert Amazon Keywords & Search Terms
  try {
    const kwSummary = await upsertAmazonKeywords(conn.id, kwRows, brands, productToBrandMap, "30d");
    console.log(`[Amazon Sync] Synced ${kwSummary.totalUpserted} Amazon keyword/search-term records.`);
  } catch (kwErr: any) {
    console.warn(`[Amazon Sync] Keyword sync warning:`, kwErr.message);
  }

  invalidateAmazonMetricsCache();

  await prisma.adConnection.update({
    where: { id: conn.id },
    data: { lastSyncedAt: new Date(), status: "CONNECTED" }
  });
  
  console.log(`[Amazon Sync] Completed sync for ${conn.label}`);
}
