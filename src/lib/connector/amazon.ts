import zlib from "zlib";
import { AdPlatformConnector, DateRange, AdAccount, RawCampaign, RawAdSet, RawMetric } from "./types";

export interface RawAmazonKeywordRow {
  campaignId: string;
  campaignName: string;
  adGroupName: string;
  keywordText: string;
  matchType: string;
  targetingType: "KEYWORD" | "SEARCH_TERM";
  status: string;
  spend: number;
  impressions: number;
  clicks: number;
  orders: number;
  sales: number;
  bidAmount?: number | null;
  biddingStrategy?: string | null;
}

export class AmazonAdsConnector implements AdPlatformConnector {
  platformId = "amazon_ads";
  private clientId = (process.env.AMAZON_CLIENT_ID || "").replace(/['"]/g, "").trim();
  private clientSecret = (process.env.AMAZON_CLIENT_SECRET || "").replace(/['"]/g, "").trim();
  private redirectUri: string;

  constructor(customRedirectUri?: string) {
    const envUri = (process.env.AMAZON_REDIRECT_URI || "").trim();
    if (customRedirectUri && !customRedirectUri.includes("localhost")) {
      this.redirectUri = customRedirectUri;
    } else if (envUri && !envUri.includes("localhost")) {
      this.redirectUri = envUri;
    } else {
      this.redirectUri = customRedirectUri || envUri || "https://halte-ad-intelligence.vercel.app/api/auth/amazon/callback";
    }
  }

  getAuthUrl(state: string) {
    return `https://apac.account.amazon.com/ap/oa?client_id=${this.clientId}&scope=advertising::campaign_management&response_type=code&redirect_uri=${encodeURIComponent(this.redirectUri)}&state=${state}`;
  }

  async connect(oauthCode: string) {
    const params = new URLSearchParams({
      grant_type: "authorization_code",
      code: oauthCode,
      client_id: this.clientId,
      client_secret: this.clientSecret,
      redirect_uri: this.redirectUri
    });

    const res = await fetch("https://api.amazon.com/auth/o2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: params.toString()
    });

    if (!res.ok) {
      const txt = await res.text();
      console.error("Amazon Token Error:", txt);
      throw new Error("Failed to get Amazon access token");
    }

    const data = await res.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: new Date(Date.now() + (data.expires_in * 1000))
    };
  }

  async refreshToken(oldToken: string) {
    const params = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: oldToken,
      client_id: this.clientId,
      client_secret: this.clientSecret
    });

    const res = await fetch("https://api.amazon.com/auth/o2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: params.toString()
    });

    const data = await res.json();
    return {
      accessToken: data.access_token,
      expiresAt: new Date(Date.now() + (data.expires_in * 1000))
    };
  }

  async fetchAdAccounts(accessToken: string): Promise<AdAccount[]> {
    // Amazon calls these "Profiles"
    const endpoints = [
      "https://advertising-api-fe.amazon.com/v2/profiles",
      "https://advertising-api-eu.amazon.com/v2/profiles",
      "https://advertising-api.amazon.com/v2/profiles"
    ];

    let allProfiles: any[] = [];
    for (const url of endpoints) {
      try {
        const res = await fetch(url, {
          headers: {
            "Authorization": `Bearer ${accessToken}`,
            "Amazon-Advertising-API-ClientId": this.clientId
          }
        });
        if (res.ok) {
          const profiles = await res.json();
          if (Array.isArray(profiles)) {
            allProfiles.push(...profiles);
          }
        }
      } catch (err) {
        console.warn("Failed fetching profiles from " + url, err);
      }
    }

    // Deduplicate profiles by profileId
    const seen = new Set();
    const unique = allProfiles.filter(p => {
      if (seen.has(p.profileId)) return false;
      seen.add(p.profileId);
      return true;
    });

    return unique.map((p: any) => ({
      id: p.profileId.toString(),
      name: p.accountInfo?.name || `Amazon Profile ${p.profileId}`,
      metadata: { countryCode: p.countryCode, timezone: p.timezone }
    }));
  }

  private getBaseUrl(countryCode?: string): string {
    if (countryCode && ["UK", "GB", "DE", "FR", "IT", "ES", "NL", "AE", "SA", "SE", "PL", "EG", "TR"].includes(countryCode.toUpperCase())) {
      return "https://advertising-api-eu.amazon.com";
    }
    if (countryCode && ["US", "CA", "MX", "BR"].includes(countryCode.toUpperCase())) {
      return "https://advertising-api.amazon.com";
    }
    // Default to APAC / Far East (India IN, JP, AU, SG)
    return "https://advertising-api-fe.amazon.com";
  }

  async fetchCampaigns(accessToken: string, adAccountId: string, metadata?: any): Promise<RawCampaign[]> {
    const baseUrl = this.getBaseUrl(metadata?.countryCode);
    const headers = {
      "Authorization": `Bearer ${accessToken}`,
      "Amazon-Advertising-API-ClientId": this.clientId,
      "Amazon-Advertising-API-Scope": adAccountId,
      "Content-Type": "application/json"
    };

    const campaigns: RawCampaign[] = [];

    // 1. Sponsored Products (SP)
    try {
      const res = await fetch(`${baseUrl}/v2/sp/campaigns`, { headers });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          for (const c of data) {
            campaigns.push({
              id: c.campaignId.toString(),
              name: c.name,
              objective: "Sponsored Products",
              rawResponse: c
            });
          }
        }
      }
    } catch (e: any) {
      console.warn("Could not fetch Amazon SP campaigns:", e.message);
    }

    // 2. Sponsored Brands (SB / HSA)
    try {
      const res = await fetch(`${baseUrl}/v2/hsa/campaigns`, { headers });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          for (const c of data) {
            campaigns.push({
              id: c.campaignId.toString(),
              name: c.name,
              objective: "Sponsored Brands",
              rawResponse: c
            });
          }
        }
      }
    } catch (e: any) {
      console.warn("Could not fetch Amazon SB campaigns:", e.message);
    }

    // 3. Sponsored Display (SD)
    try {
      const res = await fetch(`${baseUrl}/sd/campaigns`, { headers });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          for (const c of data) {
            campaigns.push({
              id: c.campaignId.toString(),
              name: c.name,
              objective: "Sponsored Display",
              rawResponse: c
            });
          }
        }
      }
    } catch (e: any) {
      console.warn("Could not fetch Amazon SD campaigns:", e.message);
    }

    return campaigns;
  }

  async fetchAdSets(accessToken: string, adAccountId: string, metadata?: any): Promise<RawAdSet[]> {
    const baseUrl = this.getBaseUrl(metadata?.countryCode);
    const headers = {
      "Authorization": `Bearer ${accessToken}`,
      "Amazon-Advertising-API-ClientId": this.clientId,
      "Amazon-Advertising-API-Scope": adAccountId,
      "Content-Type": "application/json"
    };

    const adSets: RawAdSet[] = [];

    // 1. Sponsored Products Ad Groups
    try {
      const res = await fetch(`${baseUrl}/v2/sp/adGroups`, { headers });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          for (const a of data) {
            adSets.push({
              id: a.adGroupId.toString(),
              campaignId: a.campaignId.toString(),
              name: a.name,
              rawResponse: a
            });
          }
        }
      }
    } catch (e: any) {
      console.warn("Could not fetch Amazon SP ad groups:", e.message);
    }

    // 2. Sponsored Display Ad Groups
    try {
      const res = await fetch(`${baseUrl}/sd/adGroups`, { headers });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          for (const a of data) {
            adSets.push({
              id: a.adGroupId.toString(),
              campaignId: a.campaignId.toString(),
              name: a.name,
              rawResponse: a
            });
          }
        }
      }
    } catch (e: any) {
      console.warn("Could not fetch Amazon SD ad groups:", e.message);
    }

    return adSets;
  }

  private async requestAndPollReport(
    baseUrl: string,
    headers: Record<string, string>,
    endpoint: string,
    body: Record<string, any>
  ): Promise<any[]> {
    try {
      const reportRes = await fetch(`${baseUrl}${endpoint}`, {
        method: "POST",
        headers,
        body: JSON.stringify(body)
      });
      if (!reportRes.ok) return [];

      let reportInfo: any = await reportRes.json();
      const reportId = reportInfo.reportId;

      for (let attempt = 0; attempt < 10 && reportId && reportInfo.status !== "SUCCESS"; attempt++) {
        if (reportInfo.status === "FAILURE") return [];
        await new Promise((r) => setTimeout(r, 2000));
        const pollRes = await fetch(`${baseUrl}/v2/reports/${reportId}`, { headers });
        if (!pollRes.ok) break;
        reportInfo = await pollRes.json();
      }

      if (reportInfo.status !== "SUCCESS" || !reportInfo.location) {
        return [];
      }

      const dlRes = await fetch(reportInfo.location);
      if (!dlRes.ok) return [];

      const buf = Buffer.from(await dlRes.arrayBuffer());
      const text =
        buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b
          ? zlib.gunzipSync(buf).toString("utf8")
          : buf.toString("utf8");
      const parsed = JSON.parse(text);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e: any) {
      console.warn(`Could not fetch Amazon report (${endpoint}):`, e.message);
      return [];
    }
  }

  private getRecentReportDates(dateRange: DateRange, maxDays = 14): Date[] {
    const end = new Date(dateRange.end);
    const start = new Date(dateRange.start);
    const dates: Date[] = [];
    const cursor = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
    const minUtc = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));

    while (cursor >= minUtc && dates.length < maxDays) {
      dates.push(new Date(cursor));
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
    return dates;
  }

  async fetchDailyMetrics(accessToken: string, adAccountId: string, dateRange: DateRange, metadata?: any): Promise<RawMetric[]> {
    const baseUrl = this.getBaseUrl(metadata?.countryCode);
    const headers = {
      "Authorization": `Bearer ${accessToken}`,
      "Amazon-Advertising-API-ClientId": this.clientId,
      "Amazon-Advertising-API-Scope": adAccountId,
      "Content-Type": "application/json"
    };

    const metrics: RawMetric[] = [];
    const days = this.getRecentReportDates(dateRange, 14);

    for (const day of days) {
      const dateStr = day.toISOString().split("T")[0].replace(/-/g, "");
      const [spRows, sbRows, sdRows] = await Promise.all([
        this.requestAndPollReport(baseUrl, headers, "/v2/sp/campaigns/report", {
          recordType: "campaigns",
          reportDate: dateStr,
          metrics: "campaignId,campaignName,cost,impressions,clicks,attributedConversions14d,attributedSales14d"
        }),
        this.requestAndPollReport(baseUrl, headers, "/v2/hsa/campaigns/report", {
          recordType: "campaigns",
          reportDate: dateStr,
          metrics: "campaignId,campaignName,cost,impressions,clicks,attributedConversions14d,attributedSales14d"
        }),
        this.requestAndPollReport(baseUrl, headers, "/sd/campaigns/report", {
          recordType: "campaigns",
          reportDate: dateStr,
          metrics: "campaignId,campaignName,cost,impressions,clicks,attributedConversions14d,attributedSales14d"
        })
      ]);

      for (const r of [...spRows, ...sbRows, ...sdRows]) {
        const spend = Number(r.cost || 0);
        const sales = Number(r.attributedSales14d || 0);
        const orders = Number(r.attributedConversions14d || 0);
        const acos = sales > 0 ? Math.round((spend / sales) * 1000) / 10 : null;
        const roas = spend > 0 ? Math.round((sales / spend) * 100) / 100 : null;

        metrics.push({
          adSetId: `amz_camp_${r.campaignId}`,
          date: new Date(day),
          spend,
          impressions: Number(r.impressions || 0),
          clicks: Number(r.clicks || 0),
          conversions: orders,
          rawResponse: {
            ...r,
            orders,
            sales,
            acos,
            roas,
            conversions: orders,
            source: "amazon_api"
          }
        });
      }
    }

    return metrics;
  }

  async fetchKeywordMetrics(accessToken: string, adAccountId: string, metadata?: any) {
    const baseUrl = this.getBaseUrl(metadata?.countryCode);
    const headers = {
      "Authorization": `Bearer ${accessToken}`,
      "Amazon-Advertising-API-ClientId": this.clientId,
      "Amazon-Advertising-API-Scope": adAccountId,
      "Content-Type": "application/json"
    };
    try {
      const res = await fetch(`${baseUrl}/v2/sp/keywords`, { headers });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch (e: any) {
      console.warn("Could not fetch Amazon SP keywords:", e.message);
      return [];
    }
  }

  async fetchKeywordAndSearchTermMetrics(
    accessToken: string,
    adAccountId: string,
    dateRange: DateRange,
    metadata?: any
  ): Promise<RawAmazonKeywordRow[]> {
    const baseUrl = this.getBaseUrl(metadata?.countryCode);
    const headers = {
      "Authorization": `Bearer ${accessToken}`,
      "Amazon-Advertising-API-ClientId": this.clientId,
      "Amazon-Advertising-API-Scope": adAccountId,
      "Content-Type": "application/json"
    };

    const [spKeywordsMeta, spCampaigns, spAdGroups] = await Promise.all([
      this.fetchKeywordMetrics(accessToken, adAccountId, metadata),
      this.fetchCampaigns(accessToken, adAccountId, metadata),
      this.fetchAdSets(accessToken, adAccountId, metadata)
    ]);

    const campNameMap = new Map<string, string>(spCampaigns.map((c) => [c.id, c.name]));
    const campBidStrategyMap = new Map<string, string>(
      spCampaigns.map((c) => [c.id, String(c.rawResponse?.bidding?.strategy || c.rawResponse?.targetingType || "")]).filter(([, v]) => Boolean(v)) as Array<[string, string]>
    );
    const adGroupNameMap = new Map<string, string>(spAdGroups.map((a) => [a.id, a.name]));
    const adGroupBidMap = new Map<string, number>(
      spAdGroups
        .filter((a) => a.rawResponse?.defaultBid != null)
        .map((a) => [a.id, Number(a.rawResponse.defaultBid)])
    );
    const kwStatusMap = new Map<string, string>();
    const kwBidMap = new Map<string, number>();
    for (const k of spKeywordsMeta) {
      if (k.keywordId) {
        const kid = String(k.keywordId);
        kwStatusMap.set(kid, String(k.state || "ENABLED").toUpperCase());
        if (k.bid != null && !isNaN(Number(k.bid))) {
          kwBidMap.set(kid, Number(k.bid));
        }
      }
    }

    const rows: RawAmazonKeywordRow[] = [];
    const days = this.getRecentReportDates(dateRange, 14);

    for (const day of days) {
      const dateStr = day.toISOString().split("T")[0].replace(/-/g, "");
      const [kwReport, stReport] = await Promise.all([
        this.requestAndPollReport(baseUrl, headers, "/v2/sp/keywords/report", {
          recordType: "keywords",
          reportDate: dateStr,
          metrics: "campaignId,campaignName,adGroupId,adGroupName,keywordId,keywordText,matchType,cost,impressions,clicks,attributedConversions14d,attributedSales14d"
        }),
        this.requestAndPollReport(baseUrl, headers, "/v2/sp/keywords/report", {
          recordType: "keywords",
          segment: "query",
          reportDate: dateStr,
          metrics: "campaignId,campaignName,adGroupId,adGroupName,keywordId,keywordText,matchType,query,cost,impressions,clicks,attributedConversions14d,attributedSales14d"
        })
      ]);

      for (const r of kwReport) {
        if (!r.keywordText) continue;
        const cid = String(r.campaignId || "");
        const agid = String(r.adGroupId || "");
        const kid = String(r.keywordId || "");
        rows.push({
          campaignId: cid ? `amz_${cid}` : `amz_kw_${String(r.campaignName || "unknown")}`,
          campaignName: String(r.campaignName || campNameMap.get(cid) || "Amazon Campaign"),
          adGroupName: String(r.adGroupName || adGroupNameMap.get(agid) || ""),
          keywordText: String(r.keywordText).trim(),
          matchType: String(r.matchType || "MANUAL").toUpperCase(),
          targetingType: "KEYWORD",
          status: kwStatusMap.get(kid) || "ENABLED",
          spend: Number(r.cost || 0),
          impressions: Number(r.impressions || 0),
          clicks: Number(r.clicks || 0),
          orders: Number(r.attributedConversions14d || 0),
          sales: Number(r.attributedSales14d || 0),
          bidAmount: kwBidMap.get(kid) ?? adGroupBidMap.get(agid) ?? null,
          biddingStrategy: campBidStrategyMap.get(cid) || null
        });
      }

      for (const r of stReport) {
        const queryText = String(r.query || "").trim();
        if (!queryText) continue;
        const cid = String(r.campaignId || "");
        const agid = String(r.adGroupId || "");
        const kid = String(r.keywordId || "");
        rows.push({
          campaignId: cid ? `amz_${cid}` : `amz_st_${String(r.campaignName || "unknown")}`,
          campaignName: String(r.campaignName || campNameMap.get(cid) || "Amazon Campaign"),
          adGroupName: String(r.adGroupName || adGroupNameMap.get(agid) || ""),
          keywordText: queryText,
          matchType: "SEARCH_TERM",
          targetingType: "SEARCH_TERM",
          status: kwStatusMap.get(kid) || "ENABLED",
          spend: Number(r.cost || 0),
          impressions: Number(r.impressions || 0),
          clicks: Number(r.clicks || 0),
          orders: Number(r.attributedConversions14d || 0),
          sales: Number(r.attributedSales14d || 0),
          bidAmount: kwBidMap.get(kid) ?? adGroupBidMap.get(agid) ?? null,
          biddingStrategy: campBidStrategyMap.get(cid) || null
        });
      }
    }

    return rows;
  }

  async disconnect(connectionId: string) {}
}
