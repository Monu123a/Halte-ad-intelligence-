import prisma from "@/lib/prisma";
import { decrypt, encrypt } from "@/lib/crypto";
import { GoogleAdsConnector } from "@/lib/connector/google";
import { syncGoogleGeoForConnection } from "@/lib/sync/googleSync";
import { invalidateGeoReportCache } from "@/lib/geoIntelligence";

interface PresetConfig {
  preset: string;
  normalizedDate: Date;
}

const PRESETS: PresetConfig[] = [
  { preset: "maximum", normalizedDate: new Date("2020-01-01T00:00:00.000Z") },
  { preset: "last_90d", normalizedDate: new Date("2026-07-01T00:00:00.000Z") },
  { preset: "last_30d", normalizedDate: new Date("2026-10-01T00:00:00.000Z") }
];

export async function runGeoSync(): Promise<{ success: boolean; totalRegions: number; totalSpend: number; totalLeads: number }> {
  const [metaConnections, googleConnections] = await Promise.all([
    prisma.adConnection.findMany({
      where: { platform: "META", isEnabled: true, status: "CONNECTED" }
    }),
    prisma.adConnection.findMany({
      where: { platform: "GOOGLE", isEnabled: true }
    })
  ]);

  if (metaConnections.length === 0 && googleConnections.length === 0) {
    return { success: false, totalRegions: 0, totalSpend: 0, totalLeads: 0 };
  }

  let grandTotalSpend = 0;
  let grandTotalLeads = 0;
  let regionsCount = 0;

  for (const conn of metaConnections) {
    if (!conn.accessTokenEnc) continue;

    try {
      const token = decrypt(conn.accessTokenEnc);

      for (const { preset, normalizedDate } of PRESETS) {
        const url = `https://graph.facebook.com/v19.0/${conn.platformAccountId}/insights?breakdowns=region&fields=spend,impressions,clicks,actions&date_preset=${preset}&limit=100&access_token=${encodeURIComponent(token)}`;

        const res = await fetch(url);
        const data = await res.json();

        if (data.error) {
          console.warn(`[GeoSync] Failed to fetch geo breakdown for ${conn.label || conn.platformAccountId} (${preset}):`, data.error.message);
          continue;
        }

        const rows = data.data || [];
        for (const r of rows) {
          if (!r.region) continue;

          let cleanRegion = r.region.trim();
          if (cleanRegion.toLowerCase() === "punjab region") cleanRegion = "Punjab";
          if (cleanRegion.toLowerCase() === "nct of delhi") cleanRegion = "Delhi";

          const spend = parseFloat(r.spend || "0");
          const impressions = parseInt(r.impressions || "0", 10);
          const clicks = parseInt(r.clicks || "0", 10);

          const firstReplies = parseInt(
            r.actions?.find((a: any) => a.action_type === "onsite_conversion.messaging_first_reply")?.value || "0",
            10
          );
          const leads = parseInt(
            r.actions?.find((a: any) => a.action_type.includes("lead"))?.value || "0",
            10
          );
          const conversations = parseInt(
            r.actions?.find((a: any) => a.action_type.includes("messaging_conversation_started"))?.value || "0",
            10
          );

          if (preset === "maximum") {
            grandTotalSpend += spend;
            grandTotalLeads += (firstReplies + leads + conversations);
            regionsCount++;
          }

          await prisma.geoMetric.upsert({
            where: {
              adConnectionId_region_date: {
                adConnectionId: conn.id,
                region: cleanRegion,
                date: normalizedDate
              }
            },
            update: {
              spend,
              impressions,
              clicks,
              firstReplies,
              leads,
              conversations,
              rawResponse: r
            },
            create: {
              adConnectionId: conn.id,
              region: cleanRegion,
              date: normalizedDate,
              spend,
              impressions,
              clicks,
              firstReplies,
              leads,
              conversations,
              rawResponse: r
            }
          });
        }
      }
    } catch (err: any) {
      console.error(`[GeoSync] Error processing ${conn.label}:`, err.message);
    }
  }

  // Sync Google Ads Geographical Performance & Location Targeting Criteria
  const googleConnector = new GoogleAdsConnector();
  for (const gConn of googleConnections) {
    if (!gConn.accessTokenEnc) continue;
    try {
      let accessToken = decrypt(gConn.accessTokenEnc);
      if (gConn.refreshTokenEnc && (!gConn.tokenExpiresAt || gConn.tokenExpiresAt <= new Date())) {
        const refreshed = await googleConnector.refreshToken(decrypt(gConn.refreshTokenEnc));
        accessToken = refreshed.accessToken;
        await prisma.adConnection.update({
          where: { id: gConn.id },
          data: { accessTokenEnc: encrypt(accessToken), tokenExpiresAt: refreshed.expiresAt }
        });
      }
      let metadata: any = undefined;
      if (gConn.metadata) {
        try { metadata = JSON.parse(gConn.metadata); } catch {}
      }
      const gGeo = await syncGoogleGeoForConnection(gConn, accessToken, metadata);
      regionsCount += gGeo.totalRegions;
      grandTotalSpend += gGeo.totalSpend;
      grandTotalLeads += gGeo.totalConversions;
    } catch (err: any) {
      console.error(`[GeoSync Google] Error processing ${gConn.label}:`, err.message);
    }
  }

  invalidateGeoReportCache();

  return {
    success: true,
    totalRegions: regionsCount,
    totalSpend: Math.round(grandTotalSpend),
    totalLeads: grandTotalLeads
  };
}
