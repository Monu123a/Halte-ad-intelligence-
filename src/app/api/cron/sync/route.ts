import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { runMetaSync } from "@/lib/sync/metaSync";
import { runGoogleSync } from "@/lib/sync/googleSync";
import { runAmazonSync } from "@/lib/sync/amazonSync";
import { runWebsiteAnalyticsSync } from "@/lib/sync/websiteAnalyticsSync";
import { runGeoSync } from "@/lib/sync/geoSync";
import { runAbandonedCartSync } from "@/lib/sync/abandonedCartSync";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  // Verify authorization if CRON_SECRET is set in Vercel
  const authHeader = req.headers.get("authorization");
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // 1. Sync Halte website telemetry and abandoned carts first so they never get starved by ad network latency
    let webSync: any = null;
    try {
      webSync = await runWebsiteAnalyticsSync();
    } catch (e: any) {
      console.warn("[Cron Sync] WebSync warning:", e.message);
    }

    let cartSyncResult: any = null;
    try {
      cartSyncResult = await runAbandonedCartSync();
    } catch (e: any) {
      console.warn("[Cron Sync] CartSync warning:", e.message);
    }

    // 2. Sync active advertising platform connections
    const connections = await prisma.adConnection.findMany({
      where: { isEnabled: true }
    });

    const results: any[] = [];
    for (const conn of connections) {
      try {
        if (conn.platform === "META") {
          await runMetaSync(conn.id);
          results.push({ id: conn.id, platform: "META", label: conn.label, status: "success" });
        } else if (conn.platform === "GOOGLE") {
          await runGoogleSync(conn.id);
          results.push({ id: conn.id, platform: "GOOGLE", label: conn.label, status: "success" });
        } else if (conn.platform === "AMAZON") {
          await runAmazonSync(conn.id);
          results.push({ id: conn.id, platform: "AMAZON", label: conn.label, status: "success" });
        }
      } catch (err: any) {
        console.error(`[Cron Sync Error] ${conn.platform} ${conn.id}:`, err);
        results.push({ id: conn.id, platform: conn.platform, label: conn.label, status: "error", error: err.message });
      }
    }

    // Sync Geographical Intelligence Performance across all accounts
    let geoSyncResult: any = null;
    try {
      geoSyncResult = await runGeoSync();
    } catch (e: any) {
      console.warn("[Cron Sync] GeoSync warning:", e.message);
    }

    return NextResponse.json({
      success: true,
      syncedAt: new Date().toISOString(),
      totalConnections: connections.length,
      websiteTelemetrySync: webSync,
      abandonedCartSync: cartSyncResult,
      geoSync: geoSyncResult,
      results
    });
  } catch (error: any) {
    console.error("[Cron Handler Error]:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
