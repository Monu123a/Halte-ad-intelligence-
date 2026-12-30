import prisma from "@/lib/prisma";
import { encrypt } from "@/lib/crypto";
import { MetaAdsConnector } from "@/lib/connector/meta";
import { runMetaSync } from "@/lib/sync/metaSync";
import { invalidateServicesCache } from "@/lib/services";
import { invalidateMetaMetricsCache } from "@/lib/metaBasicMetrics";
import { invalidateGeoReportCache } from "@/lib/geoIntelligence";

export interface MetaReconnectResult {
  connectedCount: number;
  accounts: Array<{ id: string; dbId: string; name: string; neverExpires: boolean }>;
  syncedCount: number;
  syncErrors: string[];
}

/**
 * Validates a Meta User or System User access token against Graph API, saves it encrypted
 * on every accessible Meta ad account, invalidates caches, and optionally triggers syncs.
 */
export async function validateAndSaveMetaToken(
  rawToken: string,
  options?: { syncNow?: boolean; defaultExpiresAt?: Date }
): Promise<MetaReconnectResult> {
  let token = rawToken.trim().replace(/^['"]|['"]$/g, "");
  if (!token) {
    throw new Error("Meta access token cannot be empty.");
  }

  const appId = (process.env.META_APP_ID || "").replace(/['"]/g, "").trim();
  const appSecret = (process.env.META_APP_SECRET || "").replace(/['"]/g, "").trim();

  let expiresAt: Date | null = options?.defaultExpiresAt ?? null;
  let neverExpires = false;

  if (appId && appSecret) {
    try {
      const dbgRes = await fetch(
        `https://graph.facebook.com/v19.0/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(`${appId}|${appSecret}`)}`
      );
      const dbgJson = await dbgRes.json();
      const info = dbgJson?.data;
      if (info && info.is_valid === false) {
        throw new Error(info.error?.message || "The provided Meta access token is invalid or expired.");
      }
      if (info?.expires_at === 0) {
        neverExpires = true;
        expiresAt = new Date("2099-01-01T00:00:00.000Z");
      } else if (typeof info?.expires_at === "number" && info.expires_at > 0) {
        const expDate = new Date(info.expires_at * 1000);
        const daysLeft = (expDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
        if (daysLeft < 7) {
          try {
            const connector = new MetaAdsConnector();
            const exchanged = await connector.refreshToken(token);
            token = exchanged.accessToken;
            expiresAt = exchanged.expiresAt;
          } catch {
            expiresAt = expDate;
          }
        } else {
          expiresAt = expDate;
        }
      }
    } catch (err: any) {
      if (err?.message?.includes("invalid or expired")) throw err;
    }
  }

  if (!expiresAt) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + 60);
    expiresAt = fallback;
  }

  const connector = new MetaAdsConnector();
  const accounts = await connector.fetchAdAccounts(token);
  if (!accounts || accounts.length === 0) {
    throw new Error("Meta token is valid, but no accessible Meta Ad Accounts were returned for this user.");
  }

  const encryptedToken = encrypt(token);
  const savedAccounts: Array<{ id: string; dbId: string; name: string; neverExpires: boolean }> = [];

  for (const acc of accounts) {
    const row = await prisma.adConnection.upsert({
      where: { platformAccountId: acc.id },
      update: {
        accessTokenEnc: encryptedToken,
        tokenExpiresAt: expiresAt,
        status: "CONNECTED",
        isEnabled: true,
        label: acc.name || acc.id,
      },
      create: {
        platform: "META",
        platformAccountId: acc.id,
        accessTokenEnc: encryptedToken,
        tokenExpiresAt: expiresAt,
        status: "CONNECTED",
        isEnabled: true,
        label: acc.name || acc.id,
      },
    });
    savedAccounts.push({
      id: acc.id,
      dbId: row.id,
      name: row.label || acc.id,
      neverExpires,
    });
  }

  let syncedCount = 0;
  const syncErrors: string[] = [];

  if (options?.syncNow) {
    for (const acc of savedAccounts) {
      try {
        await runMetaSync(acc.dbId);
        syncedCount++;
      } catch (err: any) {
        syncErrors.push(`${acc.name}: ${err.message}`);
      }
    }
  }

  invalidateServicesCache();
  invalidateMetaMetricsCache();
  invalidateGeoReportCache();

  return {
    connectedCount: savedAccounts.length,
    accounts: savedAccounts,
    syncedCount,
    syncErrors,
  };
}
