import { AdPlatformConnector, DateRange, AdAccount, RawCampaign, RawAdSet, RawMetric } from "./types";

export class GoogleAdsConnector implements AdPlatformConnector {
  platformId = "google_ads";
  private clientId = (process.env.GOOGLE_CLIENT_ID || "").replace(/['"]/g, "").trim();
  private clientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").replace(/['"]/g, "").trim();
  private developerToken = (process.env.GOOGLE_DEVELOPER_TOKEN || "").replace(/['"]/g, "").trim();
  private redirectUri: string;

  constructor(customRedirectUri?: string) {
    const envUri = (process.env.GOOGLE_REDIRECT_URI || "").trim();
    if (customRedirectUri && !customRedirectUri.includes("localhost")) {
      this.redirectUri = customRedirectUri;
    } else if (envUri && !envUri.includes("localhost")) {
      this.redirectUri = envUri;
    } else {
      this.redirectUri = customRedirectUri || envUri || "https://halte-ad-intelligence.vercel.app/api/auth/google/callback";
    }
  }

  getAuthUrl(state: string) {
    const scope = encodeURIComponent("https://www.googleapis.com/auth/adwords");
    return `https://accounts.google.com/o/oauth2/v2/auth?client_id=${this.clientId}&redirect_uri=${encodeURIComponent(this.redirectUri)}&response_type=code&scope=${scope}&access_type=offline&prompt=consent&state=${state}`;
  }

  async connect(oauthCode: string) {
    const params = new URLSearchParams({
      code: oauthCode,
      client_id: this.clientId,
      client_secret: this.clientSecret,
      redirect_uri: this.redirectUri,
      grant_type: 'authorization_code',
    });

    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString()
    });
    
    if (!res.ok) {
      const txt = await res.text();
      console.error("Google API Error on " + res.url, res.status, txt.substring(0,1000));
      throw new Error("Google API Error: " + res.status);
    }
    const data = await res.json();
    if (data.error) throw new Error(data.error_description || data.error);

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token, // Crucial
      expiresAt: new Date(Date.now() + (data.expires_in * 1000))
    };
  }

  async refreshToken(oldRefreshToken: string) {
    const params = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      refresh_token: oldRefreshToken,
      grant_type: 'refresh_token',
    });

    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString()
    });
    
    if (!res.ok) {
      const txt = await res.text();
      console.error("Google API Error on " + res.url, res.status, txt.substring(0,1000));
      throw new Error("Google API Error: " + res.status);
    }
    const data = await res.json();
    if (data.error) throw new Error(data.error_description || data.error);

    return {
      accessToken: data.access_token,
      expiresAt: new Date(Date.now() + (data.expires_in * 1000))
    };
  }

  private async executeSearch(accessToken: string, customerId: string, query: string, loginCustomerId?: string) {
    const headers: Record<string, string> = {
      "Authorization": `Bearer ${accessToken}`,
      "developer-token": this.developerToken,
      "Content-Type": "application/json"
    };
    
    if (loginCustomerId) {
      headers["login-customer-id"] = loginCustomerId;
    }

    // Convert CID to plain number string without dashes
    const cleanCid = customerId.replace(/-/g, '');
    
    const res = await fetch(`https://googleads.googleapis.com/v26/customers/${cleanCid}/googleAds:search`, {
      method: "POST",
      headers,
      body: JSON.stringify({ query })
    });

    if (!res.ok) {
      const txt = await res.text();
      console.error("Google API Error on " + res.url, res.status, txt.substring(0,1000));
      throw new Error("Google API Error: " + res.status);
    }
    const data = await res.json();
    if (data.error) throw new Error(data.error.message || JSON.stringify(data.error));
    
    return data.results || [];
  }

  async fetchAdAccounts(accessToken: string): Promise<AdAccount[]> {
    // 1. First get the accessible customers
    const res = await fetch("https://googleads.googleapis.com/v26/customers:listAccessibleCustomers", {
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "developer-token": this.developerToken
      }
    });
    if (!res.ok) {
      const txt = await res.text();
      console.error("Google API Error on " + res.url, res.status, txt.substring(0,1000));
      throw new Error("Google API Error: " + res.status);
    }
    const data = await res.json();
    if (data.error) throw new Error(data.error.message);
    
    const resourceNames = data.resourceNames || [];
    const accounts: AdAccount[] = [];

    // 2. Query each accessible customer to see if it's an MCC or Client
    for (const resName of resourceNames) {
      const cid = resName.split('/')[1];
      try {
        const query = `SELECT customer.id, customer.descriptive_name, customer.manager FROM customer LIMIT 1`;
        const results = await this.executeSearch(accessToken, cid, query);
        if (results.length > 0) {
          const cust = results[0].customer;
          if (!cust.manager) {
            accounts.push({
              id: cid,
              name: cust.descriptive_name || `Google Ads ${cid}`,
              metadata: { loginCustomerId: cid }
            });
          } else {
            // It's a manager account. We could fetch its children here, but per requirements we just skip MCCs or map them.
            // For simplicity, we just list direct client accounts. If they want sub-accounts, we'd query customer_client.
            const queryClients = `SELECT customer_client.id, customer_client.descriptive_name FROM customer_client WHERE customer_client.manager = false`;
            const clients = await this.executeSearch(accessToken, cid, queryClients, cid);
            for (const c of clients) {
               accounts.push({
                 id: c.customerClient.id,
                 name: c.customerClient.descriptiveName || `Google Ads ${c.customerClient.id}`,
                 metadata: { loginCustomerId: cid } // We pass the MCC id as loginCustomerId
               });
            }
          }
        }
      } catch (e) {
        console.warn(`Failed to fetch customer ${cid}`, e);
      }
    }
    
    // Dedup accounts
    const unique = new Map(accounts.map(a => [a.id, a]));
    return Array.from(unique.values());
  }

  async fetchCampaigns(accessToken: string, adAccountId: string, metadata?: any): Promise<RawCampaign[]> {
    const loginCid = metadata?.loginCustomerId;
    const query = `SELECT campaign.id, campaign.name, campaign.advertising_channel_type FROM campaign`;
    const results = await this.executeSearch(accessToken, adAccountId, query, loginCid);
    
    return results.map((r: any) => ({
      id: r.campaign.id.toString(),
      name: r.campaign.name,
      objective: r.campaign.advertisingChannelType,
      rawResponse: r.campaign
    }));
  }

  async fetchAdSets(accessToken: string, adAccountId: string, metadata?: any): Promise<RawAdSet[]> {
    const loginCid = metadata?.loginCustomerId;
    const query = `SELECT ad_group.id, ad_group.name, ad_group.campaign FROM ad_group`;
    const results = await this.executeSearch(accessToken, adAccountId, query, loginCid);
    
    return results.map((r: any) => {
      // campaign string is like "customers/123/campaigns/456"
      const campIdStr = r.adGroup.campaign.split('/').pop();
      return {
        id: r.adGroup.id.toString(),
        campaignId: campIdStr,
        name: r.adGroup.name,
        rawResponse: r.adGroup
      };
    });
  }

  async fetchDailyMetrics(accessToken: string, adAccountId: string, dateRange: DateRange, metadata?: any): Promise<RawMetric[]> {
    const loginCid = metadata?.loginCustomerId;
    const start = dateRange.start.toISOString().split('T')[0];
    const end = dateRange.end.toISOString().split('T')[0];
    
    const metrics: RawMetric[] = [];

    // 1. Fetch Ad Group level metrics (Search, Shopping, Display, Video)
    try {
      const queryAdGroups = `
        SELECT segments.date, ad_group.id, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions,
               metrics.search_impression_share, metrics.search_rank_lost_impression_share
        FROM ad_group 
        WHERE segments.date >= '${start}' AND segments.date <= '${end}' AND metrics.impressions > 0
      `;
      const agResults = await this.executeSearch(accessToken, adAccountId, queryAdGroups, loginCid);
      for (const r of agResults) {
        metrics.push({
          adSetId: r.adGroup.id.toString(),
          date: new Date(r.segments.date),
          spend: (r.metrics?.costMicros || 0) / 1000000,
          impressions: Number(r.metrics?.impressions || 0),
          clicks: Number(r.metrics?.clicks || 0),
          conversions: Number(r.metrics?.conversions || 0),
          rawResponse: r.metrics
        });
      }
    } catch (e: any) {
      console.warn("Could not fetch ad_group metrics:", e.message);
    }

    // 2. Fetch Campaign level metrics (Performance Max & overall campaigns)
    try {
      const queryCampaigns = `
        SELECT segments.date, campaign.id, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions,
               metrics.search_impression_share, metrics.search_budget_lost_impression_share, metrics.search_rank_lost_impression_share 
        FROM campaign 
        WHERE segments.date >= '${start}' AND segments.date <= '${end}' AND metrics.impressions > 0
      `;
      const campResults = await this.executeSearch(accessToken, adAccountId, queryCampaigns, loginCid);
      for (const r of campResults) {
        metrics.push({
          adSetId: `pmax_${r.campaign.id.toString()}`,
          date: new Date(r.segments.date),
          spend: (r.metrics?.costMicros || 0) / 1000000,
          impressions: Number(r.metrics?.impressions || 0),
          clicks: Number(r.metrics?.clicks || 0),
          conversions: Number(r.metrics?.conversions || 0),
          rawResponse: r.metrics
        });
      }
    } catch (e: any) {
      console.warn("Could not fetch campaign-level metrics:", e.message);
    }
    
    return metrics;
  }

  async disconnect(connectionId: string) {
    // Optional revoke
  }

  /**
   * Resolves geoTargetConstants resource names to readable State/City names.
   */
  async resolveGeoConstants(
    accessToken: string,
    adAccountId: string,
    resourceNames: string[],
    loginCustomerId?: string
  ): Promise<Record<string, { name: string; canonicalName: string; targetType: string }>> {
    const map: Record<string, { name: string; canonicalName: string; targetType: string }> = {};
    const unique = Array.from(new Set(resourceNames.filter(Boolean)));
    for (let i = 0; i < unique.length; i += 100) {
      const batch = unique.slice(i, i + 100).map(r => `"${r}"`).join(", ");
      try {
        const res = await this.executeSearch(
          accessToken,
          adAccountId,
          `SELECT geo_target_constant.resource_name, geo_target_constant.name, geo_target_constant.canonical_name, geo_target_constant.target_type FROM geo_target_constant WHERE geo_target_constant.resource_name IN (${batch})`,
          loginCustomerId
        );
        for (const row of res) {
          const g = row.geoTargetConstant;
          if (g?.resourceName) {
            map[g.resourceName] = {
              name: g.name || "",
              canonicalName: g.canonicalName || "",
              targetType: g.targetType || ""
            };
          }
        }
      } catch (e: any) {
        console.warn("Could not resolve geo constants batch:", e.message);
      }
    }
    return map;
  }

  /**
   * Fetches keyword criteria metrics (keyword_view) including CPC bids & auction quality signals,
   * plus actual buyer search queries (search_term_view).
   */
  async fetchKeywordAndSearchTermMetrics(
    accessToken: string,
    adAccountId: string,
    metadata?: any
  ): Promise<Array<{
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
    conversions: number;
    sales: number;
    qualityScore: number | null;
    bidAmount: number | null;
    biddingStrategy: string | null;
    topImpressionPct: number | null;
    absTopImpressionPct: number | null;
    impressionShare: number | null;
    lostRankIS: number | null;
    creativeQuality: string | null;
    landingPageExp: string | null;
    expectedCtr: string | null;
    dateWindow: string;
  }>> {
    const loginCid = metadata?.loginCustomerId;
    const rows: Array<any> = [];

    // 1. Targeted Keywords (keyword_view) - All-time & active bidding/quality telemetry
    try {
      const kwQuery = `
        SELECT ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type,
               ad_group_criterion.status, ad_group_criterion.cpc_bid_micros,
               ad_group_criterion.effective_cpc_bid_micros,
               ad_group_criterion.quality_info.quality_score,
               ad_group_criterion.quality_info.creative_quality_score,
               ad_group_criterion.quality_info.post_click_quality_score,
               ad_group_criterion.quality_info.search_predicted_ctr,
               campaign.id, campaign.name, campaign.bidding_strategy_type,
               ad_group.name, ad_group.cpc_bid_micros,
               metrics.impressions, metrics.clicks, metrics.cost_micros,
               metrics.conversions, metrics.conversions_value,
               metrics.top_impression_percentage, metrics.absolute_top_impression_percentage,
               metrics.search_impression_share, metrics.search_rank_lost_impression_share
        FROM keyword_view
        WHERE metrics.impressions > 0
        ORDER BY metrics.cost_micros DESC
        LIMIT 250
      `;
      const kwRes = await this.executeSearch(accessToken, adAccountId, kwQuery, loginCid);
      for (const r of kwRes) {
        const kwText = r.adGroupCriterion?.keyword?.text;
        if (!kwText) continue;
        const bidMicros =
          r.adGroupCriterion?.effectiveCpcBidMicros ??
          r.adGroupCriterion?.cpcBidMicros ??
          r.adGroup?.cpcBidMicros ??
          null;
        const bidAmount = bidMicros != null ? Math.round((Number(bidMicros) / 1000000) * 100) / 100 : null;
        const toPct = (v: any) => (v != null && !isNaN(Number(v)) ? Math.round(Number(v) * 1000) / 10 : null);

        rows.push({
          campaignId: r.campaign?.id?.toString() || "",
          campaignName: r.campaign?.name || "Unknown Campaign",
          adGroupName: r.adGroup?.name || "",
          keywordText: kwText,
          matchType: r.adGroupCriterion?.keyword?.matchType || "BROAD",
          targetingType: "KEYWORD",
          status: r.adGroupCriterion?.status || "ENABLED",
          spend: Number(r.metrics?.costMicros || 0) / 1000000,
          impressions: Number(r.metrics?.impressions || 0),
          clicks: Number(r.metrics?.clicks || 0),
          conversions: Number(r.metrics?.conversions || 0),
          sales: Number(r.metrics?.conversionsValue || 0),
          qualityScore: r.adGroupCriterion?.qualityInfo?.qualityScore ?? null,
          bidAmount,
          biddingStrategy: r.campaign?.biddingStrategyType || null,
          topImpressionPct: toPct(r.metrics?.topImpressionPercentage),
          absTopImpressionPct: toPct(r.metrics?.absoluteTopImpressionPercentage),
          impressionShare: toPct(r.metrics?.searchImpressionShare),
          lostRankIS: toPct(r.metrics?.searchRankLostImpressionShare),
          creativeQuality: r.adGroupCriterion?.qualityInfo?.creativeQualityScore || null,
          landingPageExp: r.adGroupCriterion?.qualityInfo?.postClickQualityScore || null,
          expectedCtr: r.adGroupCriterion?.qualityInfo?.searchPredictedCtr || null,
          dateWindow: "ALL_TIME"
        });
      }
    } catch (e: any) {
      console.warn("Could not fetch Google keyword_view:", e.message);
    }

    // 2. Actual Search Terms (search_term_view) over past 365 days
    try {
      const end = new Date().toISOString().split("T")[0];
      const startDt = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
      const stQuery = `
        SELECT search_term_view.search_term, search_term_view.status,
               campaign.id, campaign.name, campaign.bidding_strategy_type, ad_group.name,
               metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions, metrics.conversions_value
        FROM search_term_view
        WHERE segments.date >= '${startDt}' AND segments.date <= '${end}' AND metrics.impressions > 0
        ORDER BY metrics.cost_micros DESC
        LIMIT 250
      `;
      const stRes = await this.executeSearch(accessToken, adAccountId, stQuery, loginCid);
      for (const r of stRes) {
        const term = r.searchTermView?.searchTerm;
        if (!term) continue;
        rows.push({
          campaignId: r.campaign?.id?.toString() || "",
          campaignName: r.campaign?.name || "Unknown Campaign",
          adGroupName: r.adGroup?.name || "",
          keywordText: term,
          matchType: "SEARCH_TERM",
          targetingType: "SEARCH_TERM",
          status: r.searchTermView?.status || "NONE",
          spend: Number(r.metrics?.costMicros || 0) / 1000000,
          impressions: Number(r.metrics?.impressions || 0),
          clicks: Number(r.metrics?.clicks || 0),
          conversions: Number(r.metrics?.conversions || 0),
          sales: Number(r.metrics?.conversionsValue || 0),
          qualityScore: null,
          bidAmount: null,
          biddingStrategy: r.campaign?.biddingStrategyType || null,
          topImpressionPct: null,
          absTopImpressionPct: null,
          impressionShare: null,
          lostRankIS: null,
          creativeQuality: null,
          landingPageExp: null,
          expectedCtr: null,
          dateWindow: "365d"
        });
      }
    } catch (e: any) {
      console.warn("Could not fetch Google search_term_view:", e.message);
    }

    return rows;
  }

  /**
   * Fetches Day-of-Week and Hour-of-Day performance segments plus active Ad Schedule bid modifiers.
   */
  async fetchTimingAndScheduleMetrics(
    accessToken: string,
    adAccountId: string,
    metadata?: any
  ): Promise<Array<{
    granularity: "HOUR_OF_DAY" | "DAY_OF_WEEK" | "DAY_HOUR" | "AD_SCHEDULE";
    campaignId: string;
    campaignName: string;
    dayOfWeek: number;
    dayName: string | null;
    hourOfDay: number;
    endHour: number | null;
    bidModifier: number | null;
    spend: number;
    impressions: number;
    clicks: number;
    conversions: number;
    sales: number;
    dateWindow: string;
  }>> {
    const loginCid = metadata?.loginCustomerId;
    const dayIndexMap: Record<string, { idx: number; label: string }> = {
      SUNDAY: { idx: 0, label: "Sunday" },
      MONDAY: { idx: 1, label: "Monday" },
      TUESDAY: { idx: 2, label: "Tuesday" },
      WEDNESDAY: { idx: 3, label: "Wednesday" },
      THURSDAY: { idx: 4, label: "Thursday" },
      FRIDAY: { idx: 5, label: "Friday" },
      SATURDAY: { idx: 6, label: "Saturday" }
    };

    const rows: Array<any> = [];

    // 1. Hourly + Day-of-Week performance over LAST_30_DAYS
    try {
      const timingQuery = `
        SELECT segments.day_of_week, segments.hour,
               campaign.id, campaign.name,
               metrics.impressions, metrics.clicks, metrics.cost_micros,
               metrics.conversions, metrics.conversions_value
        FROM campaign
        WHERE segments.date DURING LAST_30_DAYS AND metrics.impressions > 0
      `;
      const res = await this.executeSearch(accessToken, adAccountId, timingQuery, loginCid);

      const hourAgg = new Map<number, { spend: number; impressions: number; clicks: number; conversions: number; sales: number }>();
      const dayAgg = new Map<number, { dayName: string; spend: number; impressions: number; clicks: number; conversions: number; sales: number }>();
      const dayHourAgg = new Map<string, { dayOfWeek: number; dayName: string; hourOfDay: number; spend: number; impressions: number; clicks: number; conversions: number; sales: number }>();

      for (const r of res) {
        const dayKey = String(r.segments?.dayOfWeek || "").toUpperCase();
        const dayMeta = dayIndexMap[dayKey];
        const hour = Number(r.segments?.hour);
        if (!dayMeta || isNaN(hour)) continue;

        const spend = Number(r.metrics?.costMicros || 0) / 1000000;
        const impressions = Number(r.metrics?.impressions || 0);
        const clicks = Number(r.metrics?.clicks || 0);
        const conversions = Number(r.metrics?.conversions || 0);
        const sales = Number(r.metrics?.conversionsValue || 0);

        const hCur = hourAgg.get(hour) || { spend: 0, impressions: 0, clicks: 0, conversions: 0, sales: 0 };
        hCur.spend += spend;
        hCur.impressions += impressions;
        hCur.clicks += clicks;
        hCur.conversions += conversions;
        hCur.sales += sales;
        hourAgg.set(hour, hCur);

        const dCur = dayAgg.get(dayMeta.idx) || { dayName: dayMeta.label, spend: 0, impressions: 0, clicks: 0, conversions: 0, sales: 0 };
        dCur.spend += spend;
        dCur.impressions += impressions;
        dCur.clicks += clicks;
        dCur.conversions += conversions;
        dCur.sales += sales;
        dayAgg.set(dayMeta.idx, dCur);

        const dhKey = `${dayMeta.idx}_${hour}`;
        const dhCur = dayHourAgg.get(dhKey) || { dayOfWeek: dayMeta.idx, dayName: dayMeta.label, hourOfDay: hour, spend: 0, impressions: 0, clicks: 0, conversions: 0, sales: 0 };
        dhCur.spend += spend;
        dhCur.impressions += impressions;
        dhCur.clicks += clicks;
        dhCur.conversions += conversions;
        dhCur.sales += sales;
        dayHourAgg.set(dhKey, dhCur);
      }

      for (const [hourOfDay, m] of Array.from(hourAgg.entries())) {
        rows.push({
          granularity: "HOUR_OF_DAY",
          campaignId: "ALL",
          campaignName: "All Google Campaigns",
          dayOfWeek: -1,
          dayName: null,
          hourOfDay,
          endHour: hourOfDay + 1,
          bidModifier: null,
          spend: Math.round(m.spend * 100) / 100,
          impressions: m.impressions,
          clicks: m.clicks,
          conversions: Math.round(m.conversions * 100) / 100,
          sales: Math.round(m.sales * 100) / 100,
          dateWindow: "30d"
        });
      }

      for (const [dayOfWeek, m] of Array.from(dayAgg.entries())) {
        rows.push({
          granularity: "DAY_OF_WEEK",
          campaignId: "ALL",
          campaignName: "All Google Campaigns",
          dayOfWeek,
          dayName: m.dayName,
          hourOfDay: -1,
          endHour: null,
          bidModifier: null,
          spend: Math.round(m.spend * 100) / 100,
          impressions: m.impressions,
          clicks: m.clicks,
          conversions: Math.round(m.conversions * 100) / 100,
          sales: Math.round(m.sales * 100) / 100,
          dateWindow: "30d"
        });
      }

      for (const m of Array.from(dayHourAgg.values())) {
        rows.push({
          granularity: "DAY_HOUR",
          campaignId: "ALL",
          campaignName: "All Google Campaigns",
          dayOfWeek: m.dayOfWeek,
          dayName: m.dayName,
          hourOfDay: m.hourOfDay,
          endHour: m.hourOfDay + 1,
          bidModifier: null,
          spend: Math.round(m.spend * 100) / 100,
          impressions: m.impressions,
          clicks: m.clicks,
          conversions: Math.round(m.conversions * 100) / 100,
          sales: Math.round(m.sales * 100) / 100,
          dateWindow: "30d"
        });
      }
    } catch (e: any) {
      console.warn("Could not fetch Google timing segments:", e.message);
    }

    // 2. Active Campaign Ad Schedule criteria & bid adjustments
    try {
      const schedQuery = `
        SELECT campaign.id, campaign.name,
               campaign_criterion.ad_schedule.day_of_week,
               campaign_criterion.ad_schedule.start_hour,
               campaign_criterion.ad_schedule.end_hour,
               campaign_criterion.bid_modifier
        FROM campaign_criterion
        WHERE campaign_criterion.type = 'AD_SCHEDULE'
        LIMIT 250
      `;
      const schedRes = await this.executeSearch(accessToken, adAccountId, schedQuery, loginCid);
      for (const r of schedRes) {
        const sched = r.campaignCriterion?.adSchedule;
        const dayMeta = dayIndexMap[String(sched?.dayOfWeek || "").toUpperCase()];
        if (!dayMeta || sched?.startHour == null) continue;
        rows.push({
          granularity: "AD_SCHEDULE",
          campaignId: r.campaign?.id?.toString() || "ALL",
          campaignName: r.campaign?.name || "Google Campaign",
          dayOfWeek: dayMeta.idx,
          dayName: dayMeta.label,
          hourOfDay: Number(sched.startHour),
          endHour: sched.endHour != null ? Number(sched.endHour) : null,
          bidModifier: r.campaignCriterion?.bidModifier != null ? Number(r.campaignCriterion.bidModifier) : 1,
          spend: 0,
          impressions: 0,
          clicks: 0,
          conversions: 0,
          sales: 0,
          dateWindow: "ACTIVE"
        });
      }
    } catch (e: any) {
      console.warn("Could not fetch Google AD_SCHEDULE criteria:", e.message);
    }

    return rows;
  }

  /**
   * Fetches state & city level performance from geographic_view plus campaign location targeting rules.
   */
  async fetchGeoPerformanceAndTargeting(
    accessToken: string,
    adAccountId: string,
    dateRange: DateRange,
    metadata?: any
  ): Promise<{
    regions: Array<{
      state: string;
      spend: number;
      impressions: number;
      clicks: number;
      conversions: number;
      topCities: Array<{ city: string; spend: number; clicks: number; impressions: number; conversions: number; locationType: string }>;
      campaigns: Array<{ campaignName: string; spend: number; impressions: number; clicks: number; ctr: number; conversions: number }>;
    }>;
    locationCriteria: Array<{
      campaignId: string;
      campaignName: string;
      locationName: string;
      negative: boolean;
    }>;
  }> {
    const loginCid = metadata?.loginCustomerId;
    const start = dateRange.start.toISOString().split("T")[0];
    const end = dateRange.end.toISOString().split("T")[0];

    const geoRows = await this.executeSearch(
      accessToken,
      adAccountId,
      `
        SELECT geographic_view.country_criterion_id, geographic_view.location_type,
               segments.geo_target_state, segments.geo_target_city,
               campaign.id, campaign.name,
               metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions
        FROM geographic_view
        WHERE segments.date >= '${start}' AND segments.date <= '${end}' AND metrics.impressions > 0
        ORDER BY metrics.cost_micros DESC
        LIMIT 800
      `,
      loginCid
    );

    const critRows = await this.executeSearch(
      accessToken,
      adAccountId,
      `
        SELECT campaign.id, campaign.name, campaign_criterion.location.geo_target_constant, campaign_criterion.negative
        FROM campaign_criterion
        WHERE campaign_criterion.type = 'LOCATION' AND campaign.status = 'ENABLED'
        LIMIT 200
      `,
      loginCid
    ).catch(() => []);

    const constantsToResolve: string[] = [];
    for (const r of geoRows) {
      if (r.segments?.geoTargetState) constantsToResolve.push(r.segments.geoTargetState);
      if (r.segments?.geoTargetCity) constantsToResolve.push(r.segments.geoTargetCity);
    }
    for (const c of critRows) {
      if (c.campaignCriterion?.location?.geoTargetConstant) {
        constantsToResolve.push(c.campaignCriterion.location.geoTargetConstant);
      }
    }

    const constMap = await this.resolveGeoConstants(accessToken, adAccountId, constantsToResolve, loginCid);

    const stateAgg = new Map<string, {
      spend: number;
      impressions: number;
      clicks: number;
      conversions: number;
      cities: Map<string, { spend: number; clicks: number; impressions: number; conversions: number; locationType: string }>;
      campaigns: Map<string, { spend: number; impressions: number; clicks: number; conversions: number }>;
    }>();

    for (const r of geoRows) {
      const stInfo = r.segments?.geoTargetState ? constMap[r.segments.geoTargetState] : null;
      const ctInfo = r.segments?.geoTargetCity ? constMap[r.segments.geoTargetCity] : null;

      let stateName = stInfo?.name || "";
      if (!stateName && ctInfo?.canonicalName) {
        const parts = ctInfo.canonicalName.split(",");
        if (parts.length >= 2) stateName = parts[parts.length - 2].trim();
      }
      if (!stateName) continue;
      if (stateName === "National Capital Territory of Delhi") stateName = "Delhi";

      const cityName = ctInfo?.name || "";
      const spend = Number(r.metrics?.costMicros || 0) / 1000000;
      const impressions = Number(r.metrics?.impressions || 0);
      const clicks = Number(r.metrics?.clicks || 0);
      const conversions = Number(r.metrics?.conversions || 0);
      const campName = r.campaign?.name || "Google Campaign";
      const locType = r.geographicView?.locationType || "LOCATION_OF_PRESENCE";

      if (!stateAgg.has(stateName)) {
        stateAgg.set(stateName, {
          spend: 0,
          impressions: 0,
          clicks: 0,
          conversions: 0,
          cities: new Map(),
          campaigns: new Map()
        });
      }
      const st = stateAgg.get(stateName)!;
      st.spend += spend;
      st.impressions += impressions;
      st.clicks += clicks;
      st.conversions += conversions;

      if (cityName) {
        const existingCity = st.cities.get(cityName) || { spend: 0, clicks: 0, impressions: 0, conversions: 0, locationType: locType };
        existingCity.spend += spend;
        existingCity.clicks += clicks;
        existingCity.impressions += impressions;
        existingCity.conversions += conversions;
        st.cities.set(cityName, existingCity);
      }

      const existingCamp = st.campaigns.get(campName) || { spend: 0, impressions: 0, clicks: 0, conversions: 0 };
      existingCamp.spend += spend;
      existingCamp.impressions += impressions;
      existingCamp.clicks += clicks;
      existingCamp.conversions += conversions;
      st.campaigns.set(campName, existingCamp);
    }

    const regions = Array.from(stateAgg.entries()).map(([state, d]) => ({
      state,
      spend: Math.round(d.spend * 100) / 100,
      impressions: d.impressions,
      clicks: d.clicks,
      conversions: Math.round(d.conversions * 100) / 100,
      topCities: Array.from(d.cities.entries())
        .map(([city, c]) => ({
          city,
          spend: Math.round(c.spend * 100) / 100,
          clicks: c.clicks,
          impressions: c.impressions,
          conversions: Math.round(c.conversions * 100) / 100,
          locationType: c.locationType
        }))
        .sort((a, b) => b.spend - a.spend)
        .slice(0, 12),
      campaigns: Array.from(d.campaigns.entries())
        .map(([campaignName, c]) => ({
          campaignName,
          spend: Math.round(c.spend * 100) / 100,
          impressions: c.impressions,
          clicks: c.clicks,
          ctr: c.impressions > 0 ? Math.round((c.clicks / c.impressions) * 10000) / 100 : 0,
          conversions: Math.round(c.conversions * 100) / 100
        }))
        .sort((a, b) => b.spend - a.spend)
        .slice(0, 12)
    }));

    const locationCriteria = critRows.map((c: any) => {
      const geoRes = c.campaignCriterion?.location?.geoTargetConstant || "";
      return {
        campaignId: c.campaign?.id?.toString() || "",
        campaignName: c.campaign?.name || "",
        locationName: constMap[geoRes]?.canonicalName || geoRes,
        negative: Boolean(c.campaignCriterion?.negative)
      };
    });

    return { regions, locationCriteria };
  }
}
