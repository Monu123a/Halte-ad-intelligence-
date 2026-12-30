import prisma from "@/lib/prisma";

export interface KeywordRow {
  id: string;
  platform: "GOOGLE" | "AMAZON";
  campaignId: string;
  campaignName: string;
  adGroupName: string;
  keywordText: string;
  matchType: string;
  targetingType: string;
  status: string;
  brand: string;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  sales: number;
  orders: number;
  ctr: number;
  cpc: number;
  acos: number | null;
  roas: number | null;
  qualityScore: number | null;
  bidAmount?: number | null;
  biddingStrategy?: string | null;
  topImpressionPct?: number | null;
  absTopImpressionPct?: number | null;
  impressionShare?: number | null;
  lostRankIS?: number | null;
  creativeQuality?: string | null;
  landingPageExp?: string | null;
  expectedCtr?: string | null;
  suggestedBidLow?: number | null;
  suggestedBidHigh?: number | null;
  placement?: string | null;
  isWasted?: boolean;
  wasteReason?: string | null;
}

export interface TimingRow {
  id: string;
  platform: "GOOGLE" | "AMAZON";
  granularity: string;
  dayOfWeek: number;
  dayName: string | null;
  hourOfDay: number;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  sales: number;
  ctr: number;
  cpc: number;
  roas: number | null;
  acos: number | null;
}

export interface AdScheduleRow {
  id: string;
  campaignId: string;
  campaignName: string;
  brand: string;
  dayOfWeek: number;
  dayName: string | null;
  startHour: number;
  endHour: number | null;
  bidModifier: number | null;
}

export interface KeywordResearchBlueprint {
  brand: "BKR" | "Gardena" | "Gorilla" | "Velcro";
  platform: "GOOGLE" | "AMAZON";
  categoryFocus: string;
  exactPhraseKeywords: string[];
  longTailAndRegionalKeywords: string[];
  negativeKeywords: string[];
  biddingAndStructureTip: string;
}

export interface GoogleGeoSummaryRow {
  state: string;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  ctr: number;
  cpc: number;
  topCities: Array<{
    city: string;
    spend: number;
    clicks: number;
    impressions: number;
    conversions: number;
    locationType: string;
  }>;
  locationCriteria: Array<{
    campaignName: string;
    locationName: string;
    negative: boolean;
  }>;
}

export interface AmazonTargetingStrategyRow {
  strategy: string;
  campaignsCount: number;
  spend: number;
  sales: number;
  impressions: number;
  acos: number | null;
  roas: number | null;
}

export interface AmazonCampaignBiddingRow {
  campaignId: string;
  campaignName: string;
  brand: string;
  strategy: string;
  spend: number;
  clicks: number;
  orders: number;
  sales: number;
  cpc: number;
  breakEvenCpc: number | null;
  acos: number | null;
  roas: number | null;
  bidAction: string;
}

export type AmazonSuggestionType = "SCALE_BID" | "HARVEST_EXACT" | "REDUCE_BID" | "ADD_NEGATIVE";

export interface AmazonKeywordSuggestion {
  id: string;
  actionType: AmazonSuggestionType;
  keywordText: string;
  targetingType: string;
  matchType: string;
  brand: string;
  campaignName: string;
  adGroupName: string;
  spend: number;
  clicks: number;
  orders: number;
  sales: number;
  acos: number | null;
  roas: number | null;
  currentBid: number | null;
  recommendedBid: number | null;
  suggestionTitle: string;
  suggestionReason: string;
}

export interface KeywordIntelligencePayload {
  google: {
    targetedKeywords: KeywordRow[];
    searchTerms: KeywordRow[];
    wastedSearchTerms: KeywordRow[];
    topWinners: KeywordRow[];
    geoBreakdown: GoogleGeoSummaryRow[];
    timingByHour: TimingRow[];
    timingByDay: TimingRow[];
    adSchedules: AdScheduleRow[];
    totalKeywordSpend: number;
    totalKeywordConversions: number;
  };
  amazon: {
    keywordsAndSearchTerms: KeywordRow[];
    targetedKeywords: KeywordRow[];
    searchTerms: KeywordRow[];
    wastedSearchTerms: KeywordRow[];
    keywordSuggestions: AmazonKeywordSuggestion[];
    strategyBreakdown: AmazonTargetingStrategyRow[];
    campaignBiddingRows: AmazonCampaignBiddingRow[];
    timingByDay: TimingRow[];
    timingByHour: TimingRow[];
    hasGranularKeywordReport: boolean;
  };
  researchBlueprints: KeywordResearchBlueprint[];
}

export const KEYWORD_RESEARCH_BLUEPRINTS: KeywordResearchBlueprint[] = [
  // --- GOOGLE ADS RESEARCH ---
  {
    brand: "BKR",
    platform: "GOOGLE",
    categoryFocus: "Brush Cutters, Tillers, Chainsaws, Snow Chains & Foggers",
    exactPhraseKeywords: [
      "\"brush cutter machine price\"",
      "\"petrol brush cutter 52cc\"",
      "\"car tire chains for snow\"",
      "\"snow chains for suv india\"",
      "\"thermal fogging machine\"",
      "\"electric lawn mower for home\"",
      "\"petrol chainsaw wood cutter\"",
      "\"mini power tiller for agriculture\""
    ],
    longTailAndRegionalKeywords: [
      "ghas katne ki machine petrol",
      "kheti power tiller mini price",
      "bkr brush cutter cg 530",
      "snow chain for thar scorpio manali",
      "mosquito fogging machine price india",
      "pole pruner tree cutter long reach"
    ],
    negativeKeywords: [
      "tractor",
      "mini tractor",
      "second hand",
      "olx",
      "on rent",
      "rental",
      "repair video",
      "spare parts diagram",
      "gehu katne ki machine",
      "harvester",
      "barbeque",
      "foam sprayer",
      "free"
    ],
    biddingAndStructureTip:
      "Split Snow Chains into an isolated HP/J&K/UK/Ladakh/Chandigarh campaign with negative exclusions for grass/tractor terms. Pause zero-conversion broad 'brush cutter' terms and bid on Exact/Phrase SKU & 52cc/2-stroke intent."
  },
  {
    brand: "Gardena",
    platform: "GOOGLE",
    categoryFocus: "Retractable Hose Reels, Sprinklers, Micro-Drip & Combisystem",
    exactPhraseKeywords: [
      "\"gardena hose reel\"",
      "\"retractable garden hose reel wall mounted\"",
      "\"garden water sprinkler automatic\"",
      "\"balcony drip irrigation kit\"",
      "\"electric hedge trimmer for garden\"",
      "\"gardena combisystem tools\"",
      "\"automatic water timer for garden\""
    ],
    longTailAndRegionalKeywords: [
      "wall mounted rollup hose pipe 20m",
      "terrace garden drip irrigation system india",
      "lawn sprinkler oscillating metal",
      "gardena pruning secateurs original",
      "heavy duty garden hose pipe reel"
    ],
    negativeKeywords: [
      "plastic pipe cheap",
      "borewell",
      "submersible pump",
      "agricultural 3 inch pipe",
      "car washer nozzle",
      "diy pvc pipe",
      "plumber"
    ],
    biddingAndStructureTip:
      "Concentrate 70% of Gardena P.Max & Search budget in Tier-1 villa/terrace hubs (Bengaluru, Chandigarh Tricity, Pune, Mumbai, Delhi NCR, Hyderabad) where ROAS/conversion rate is highest."
  },
  {
    brand: "Gorilla",
    platform: "GOOGLE",
    categoryFocus: "Waterproof Patch & Seal Tape, Super Glue Gel & Construction Adhesive",
    exactPhraseKeywords: [
      "\"gorilla glue india\"",
      "\"waterproof leak repair tape\"",
      "\"strong glue for metal and plastic\"",
      "\"heavy duty double sided mounting tape\"",
      "\"water tank leakage repair tape\"",
      "\"gorilla patch and seal tape\""
    ],
    longTailAndRegionalKeywords: [
      "roof leakage waterproof tape heavy duty",
      "industrial strength adhesive tape waterproof",
      "best glue for broken plastic and wood",
      "submersible waterproof seal tape"
    ],
    negativeKeywords: [
      "masking tape",
      "cello tape",
      "paper tape",
      "craft glue",
      "fevicol price",
      "stationery",
      "wholesale carton"
    ],
    biddingAndStructureTip:
      "Phrase match 'strong glue' (86 conv) and 'adhesive tape' (128 conv) are Google Search profit engines. Scale budget and add problem-solution modifiers ('leakage', 'water tank', 'crack seal')."
  },
  {
    brand: "Velcro",
    platform: "GOOGLE",
    categoryFocus: "ONE-WRAP Cable Ties, Industrial Hook & Loop Fasteners",
    exactPhraseKeywords: [
      "\"velcro cable ties\"",
      "\"velcro sticky back tape heavy duty\"",
      "\"hook and loop fastener roll\"",
      "\"reusable cable organizer straps\"",
      "\"velcro brand industrial tape\""
    ],
    longTailAndRegionalKeywords: [
      "wire management velcro strap roll",
      "self adhesive hook and loop tape heavy duty",
      "velcro plant ties garden",
      "server rack cable tie velcro"
    ],
    negativeKeywords: [
      "gehu katne ki machine",
      "grass cutting machine",
      "dhan cutter",
      "tractor",
      "brush cutter",
      "shoe velcro repair",
      "garment stitching"
    ],
    biddingAndStructureTip:
      "URGENT FIX: Veclro_Shopping has been matching agricultural 'grass/wheat cutter' search queries with 0 conversions. Add farm machinery terms to a shared Shopping Negative Keyword list immediately."
  },

  // --- AMAZON INDIA RESEARCH ---
  {
    brand: "BKR",
    platform: "AMAZON",
    categoryFocus: "Sponsored Products (Exact/Phrase) & Sponsored Brands Video",
    exactPhraseKeywords: [
      "brush cutter 4 stroke",
      "petrol grass cutting machine",
      "chainsaw wood cutting machine petrol",
      "electric lawn mower for home garden",
      "mosquito fogging machine",
      "hedge trimmer electric",
      "trimmer line 3mm heavy duty",
      "snow chain for car tyres"
    ],
    longTailAndRegionalKeywords: [
      "grass cutter machine for garden home use",
      "petrol chain saw machine for tree cutting",
      "portable thermal fogger machine 2 litre",
      "bkr brush cutter 52cc",
      "lawn mower 18 inch electric"
    ],
    negativeKeywords: [
      "toy chainsaw",
      "mini toy",
      "spare carburettor",
      "bosch",
      "stihl",
      "kisankraft",
      "manual hand sickle",
      "battery toy"
    ],
    biddingAndStructureTip:
      "Top Amazon revenue drivers are Fogger_SP_Manual (₹3.30L sales, 8.4x ROAS), BKR_Lawnmower_SP_Auto (27.2x ROAS), and Hedgetrimmer_SP_Manual (8.7x ROAS). Harvest converting ASINs/terms from Auto campaigns into Exact Match SP Manual campaigns and shift STV video spend toward verified product-intent keywords."
  },
  {
    brand: "Gardena",
    platform: "AMAZON",
    categoryFocus: "Sponsored Products Manual KW & Retractable Hose / Watering",
    exactPhraseKeywords: [
      "garden hose reel",
      "wall mounted hose pipe reel",
      "garden water sprinkler",
      "gardena pipe connector",
      "gardena secateurs",
      "garden watering spray gun"
    ],
    longTailAndRegionalKeywords: [
      "retractable garden hose pipe 20m",
      "automatic lawn sprinkler rotating",
      "drip irrigation kit for home garden",
      "gardena combisystem rake"
    ],
    negativeKeywords: [
      "flexible green pipe 100ft",
      "cheap garden pipe",
      "car wash foam cannon",
      "kitchen sink pipe",
      "bathroom shower hose"
    ],
    biddingAndStructureTip:
      "KTK Gardena Manual SP (₹1.98L sales) and Hosereel_SP_Auto (₹1.91L sales, 11.5x ROAS) prove strong premium buyer intent. Pause zero-sales SD Remarketing campaigns and bid aggressively on Exact Match 'garden hose reel' + 'gardena' brand defense terms."
  },
  {
    brand: "Gorilla",
    platform: "AMAZON",
    categoryFocus: "Sponsored Products — Adhesives, Sealants & Mounting Tapes",
    exactPhraseKeywords: [
      "gorilla glue",
      "gorilla tape waterproof",
      "waterproof leak tape",
      "double sided heavy duty mounting tape",
      "super glue gel strong"
    ],
    longTailAndRegionalKeywords: [
      "waterproof tape for pipe leakage",
      "heavy duty tape for wall mounting without drill",
      "gorilla wood glue original"
    ],
    negativeKeywords: [
      "3m masking tape",
      "bopp packing tape",
      "duct tape roll cheap",
      "school glue stick"
    ],
    biddingAndStructureTip:
      "Separate high-margin Gorilla SKU exact campaigns (Super Glue Gel, Patch & Seal, Mounting Tape) out of broad GIF/Sale Auto buckets to keep ACOS below 20%."
  },
  {
    brand: "Velcro",
    platform: "AMAZON",
    categoryFocus: "Sponsored Products — Cable Management & Sticky-Back Fasteners",
    exactPhraseKeywords: [
      "velcro tape self adhesive",
      "velcro cable ties",
      "hook and loop tape with glue",
      "velcro strap roll",
      "velcro double sided tape"
    ],
    longTailAndRegionalKeywords: [
      "heavy duty velcro tape for sofa cushion",
      "mosquito net velcro tape roll",
      "reusable cable ties for pc desk"
    ],
    negativeKeywords: [
      "mosquito net full",
      "zip tie nylon",
      "masking tape",
      "stitching velcro non adhesive"
    ],
    biddingAndStructureTip:
      "Velcro_SP_Manual (₹443.8 sales at 12.16% ACOS / 8.22x ROAS) & SPT_Velcro_All ASIN_Self_EV (2.7x–7.5x ROAS) perform strongly on Exact self-adhesive & cable-tie searches."
  }
];

function classifyWaste(kw: {
  campaignName: string;
  keywordText: string;
  clicks: number;
  conversions: number;
  spend: number;
}): { isWasted: boolean; reason: string | null } {
  const cLower = kw.campaignName.toLowerCase();
  const kLower = kw.keywordText.toLowerCase();

  // Cross-brand mismatch detection (e.g. Velcro Shopping hitting cutter/tractor queries)
  if ((cLower.includes("velcro") || cLower.includes("veclro")) && /cutter|tractor|katne|machine|fogger|sprayer|mower/i.test(kLower)) {
    return { isWasted: true, reason: "Brand Mismatch (Velcro ad shown on farm/cutter query)" };
  }
  if (cLower.includes("snowchain") && !/snow|chain|tyre|tire|ice/i.test(kLower)) {
    return { isWasted: true, reason: "Irrelevant Query (SnowChain ad shown on non-snow query)" };
  }
  if (kw.spend >= 30 && kw.clicks >= 2 && kw.conversions === 0) {
    return { isWasted: true, reason: `Zero Conversions (₹${Math.round(kw.spend)} spent, ${kw.clicks} clicks)` };
  }
  return { isWasted: false, reason: null };
}

export async function getKeywordIntelligenceData(): Promise<KeywordIntelligencePayload> {
  const [kwMetrics, googleGeoMetrics, amazonCampaigns, timingMetrics] = await Promise.all([
    prisma.keywordMetric.findMany({
      orderBy: [{ spend: "desc" }, { impressions: "desc" }]
    }),
    prisma.geoMetric.findMany({
      where: {
        adConnection: { platform: "GOOGLE" },
        date: new Date("2020-01-01T00:00:00.000Z")
      },
      orderBy: { spend: "desc" }
    }),
    prisma.campaign.findMany({
      where: { adConnection: { platform: "AMAZON" } },
      include: {
        brand: true,
        adSets: { include: { dailyMetrics: true } }
      }
    }),
    prisma.adTimingMetric.findMany({
      orderBy: [{ dayOfWeek: "asc" }, { hourOfDay: "asc" }]
    })
  ]);

  const mapRow = (m: typeof kwMetrics[0]): KeywordRow => {
    const spend = Number(m.spend);
    let waste: { isWasted: boolean; reason: string | null };
    if (m.platform === "GOOGLE") {
      waste = classifyWaste({
        campaignName: m.campaignName,
        keywordText: m.keywordText,
        clicks: m.clicks,
        conversions: m.conversions,
        spend
      });
    } else if (spend >= 150 && m.orders === 0) {
      waste = { isWasted: true, reason: `Zero Orders (₹${Math.round(spend)} spent, ${m.clicks} clicks)` };
    } else if (m.acos !== null && m.acos > 60 && spend >= 300) {
      waste = { isWasted: true, reason: `High ACOS (${m.acos}% on ₹${Math.round(spend)} spend)` };
    } else {
      waste = { isWasted: false, reason: null };
    }

    return {
      id: m.id,
      platform: m.platform as "GOOGLE" | "AMAZON",
      campaignId: m.campaignId,
      campaignName: m.campaignName,
      adGroupName: m.adGroupName,
      keywordText: m.keywordText,
      matchType: m.matchType,
      targetingType: m.targetingType,
      status: m.status,
      brand: m.brand || "Halte / General",
      spend: Math.round(spend * 100) / 100,
      impressions: m.impressions,
      clicks: m.clicks,
      conversions: Math.round(m.conversions * 100) / 100,
      sales: Math.round(Number(m.sales) * 100) / 100,
      orders: m.orders,
      ctr: m.ctr,
      cpc: m.cpc,
      acos: m.acos,
      roas: m.roas,
      qualityScore: m.qualityScore,
      bidAmount: m.bidAmount,
      biddingStrategy: m.biddingStrategy,
      topImpressionPct: m.topImpressionPct,
      absTopImpressionPct: m.absTopImpressionPct,
      impressionShare: m.impressionShare,
      lostRankIS: m.lostRankIS,
      creativeQuality: m.creativeQuality,
      landingPageExp: m.landingPageExp,
      expectedCtr: m.expectedCtr,
      suggestedBidLow: m.suggestedBidLow,
      suggestedBidHigh: m.suggestedBidHigh,
      placement: m.placement,
      isWasted: waste.isWasted,
      wasteReason: waste.reason
    };
  };

  const googleAll = kwMetrics.filter(m => m.platform === "GOOGLE").map(mapRow);
  const targetedKeywords = googleAll.filter(m => m.targetingType === "KEYWORD");
  const searchTerms = googleAll.filter(m => m.targetingType === "SEARCH_TERM");
  const wastedSearchTerms = [...searchTerms, ...targetedKeywords].filter(k => k.isWasted);
  const topWinners = [...targetedKeywords]
    .filter(k => k.conversions > 0)
    .sort((a, b) => b.conversions - a.conversions)
    .slice(0, 15);

  const geoBreakdown: GoogleGeoSummaryRow[] = googleGeoMetrics.map(g => {
    const raw = (g.rawResponse as any) || {};
    const spend = Number(g.spend);
    const clicks = g.clicks;
    const impressions = g.impressions;
    const conversions = Number(raw.conversionsExact ?? g.leads ?? 0);
    return {
      state: g.region,
      spend: Math.round(spend * 100) / 100,
      impressions,
      clicks,
      conversions: Math.round(conversions * 10) / 10,
      ctr: impressions > 0 ? Math.round((clicks / impressions) * 10000) / 100 : 0,
      cpc: clicks > 0 ? Math.round((spend / clicks) * 100) / 100 : 0,
      topCities: Array.isArray(raw.topCities) ? raw.topCities : [],
      locationCriteria: Array.isArray(raw.locationCriteria) ? raw.locationCriteria : []
    };
  });

  // Amazon Keyword/Search Term rows from API sync or uploaded reports
  const amazonKeywordsAndSearchTerms = kwMetrics.filter(m => m.platform === "AMAZON").map(mapRow);
  const amazonTargetedKeywords = amazonKeywordsAndSearchTerms.filter(k => k.targetingType === "KEYWORD");
  const amazonSearchTerms = amazonKeywordsAndSearchTerms.filter(k => k.targetingType === "SEARCH_TERM");
  const amazonWastedSearchTerms = amazonKeywordsAndSearchTerms.filter(k => k.isWasted);

  // Amazon Strategy Breakdown across all campaigns
  const stratMap = new Map<string, { campaignsCount: number; spend: number; sales: number; impressions: number }>();
  for (const c of amazonCampaigns) {
    let spend = 0;
    let sales = 0;
    let impressions = 0;
    for (const a of c.adSets) {
      for (const dm of a.dailyMetrics) {
        spend += Number(dm.spend);
        impressions += dm.impressions;
        const raw = dm.rawResponse as any;
        sales += Number(raw?.sales || 0);
      }
    }
    const nameLower = c.name.toLowerCase();
    const obj = (c.objective || "SP").toUpperCase();
    let strategy = "Sponsored Products (Auto Discovery)";
    if (obj === "SB2" || obj === "SB" || nameLower.includes("sbv") || nameLower.includes("sb ")) {
      strategy = "Sponsored Brands & Video (SBV)";
    } else if (obj === "SD" || nameLower.startsWith("sd") || nameLower.includes("_sd_")) {
      strategy = "Sponsored Display (Remarketing/Views)";
    } else if (obj === "ST" || nameLower.startsWith("stv_")) {
      strategy = "Amazon Streaming TV / Brand Reach";
    } else if (nameLower.includes("kw") || nameLower.includes("keyword") || nameLower.includes("manual") || nameLower.includes("direct") || nameLower.includes("spt_")) {
      strategy = "Sponsored Products (Manual Keyword / Direct)";
    }

    const cur = stratMap.get(strategy) || { campaignsCount: 0, spend: 0, sales: 0, impressions: 0 };
    cur.campaignsCount += 1;
    cur.spend += spend;
    cur.sales += sales;
    cur.impressions += impressions;
    stratMap.set(strategy, cur);
  }

  const strategyBreakdown: AmazonTargetingStrategyRow[] = Array.from(stratMap.entries())
    .map(([strategy, d]) => ({
      strategy,
      campaignsCount: d.campaignsCount,
      spend: Math.round(d.spend),
      sales: Math.round(d.sales),
      impressions: d.impressions,
      acos: d.sales > 0 ? Math.round((d.spend / d.sales) * 1000) / 10 : null,
      roas: d.spend > 0 ? Math.round((d.sales / d.spend) * 100) / 100 : null
    }))
    .sort((a, b) => b.spend - a.spend);

  // Campaign-level Amazon Bidding & Break-Even CPC diagnostics
  const campaignBiddingRows: AmazonCampaignBiddingRow[] = [];
  const amzDowMap = new Map<number, { dayName: string; spend: number; impressions: number; clicks: number; orders: number; sales: number }>();
  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  for (const c of amazonCampaigns) {
    let cSpend = 0;
    let cClicks = 0;
    let cOrders = 0;
    let cSales = 0;

    for (const a of c.adSets) {
      for (const dm of a.dailyMetrics) {
        const s = Number(dm.spend);
        const raw = (dm.rawResponse as any) || {};
        const o = Number(raw?.orders || raw?.conversions || 0);
        const rev = Number(raw?.sales || 0);
        cSpend += s;
        cClicks += dm.clicks;
        cOrders += o;
        cSales += rev;

        const dt = new Date(dm.date);
        const ist = new Date(dt.getTime() + 330 * 60 * 1000);
        const dow = ist.getUTCDay();
        const curDay = amzDowMap.get(dow) || { dayName: dayNames[dow], spend: 0, impressions: 0, clicks: 0, orders: 0, sales: 0 };
        curDay.spend += s;
        curDay.impressions += dm.impressions;
        curDay.clicks += dm.clicks;
        curDay.orders += o;
        curDay.sales += rev;
        amzDowMap.set(dow, curDay);
      }
    }

    if (cSpend > 0 || cSales > 0) {
      const roas = cSpend > 0 ? Math.round((cSales / cSpend) * 100) / 100 : null;
      const acos = cSales > 0 ? Math.round((cSpend / cSales) * 1000) / 10 : null;
      const cpc = cClicks > 0 ? Math.round((cSpend / cClicks) * 100) / 100 : 0;
      // Target 25% ACOS break-even CPC when clicks exist
      const breakEvenCpc = cClicks > 0 && cSales > 0 ? Math.round(((cSales * 0.25) / cClicks) * 100) / 100 : null;
      const nameLower = c.name.toLowerCase();
      const strategy = (c.objective || "SP").toUpperCase().includes("SB")
        ? "Sponsored Brands"
        : nameLower.includes("manual") || nameLower.includes("kw")
        ? "Manual Keyword"
        : nameLower.includes("auto")
        ? "Auto Discovery"
        : c.objective || "Sponsored Products";

      let bidAction = "Hold & Monitor";
      if (cSpend >= 500 && cSales === 0) bidAction = "Pause / Lower Bids -40%";
      else if (roas != null && roas >= 4) bidAction = "Increase Bid +20% / Scale Budget";
      else if (acos != null && acos > 45) bidAction = "Trim Bids -25% & Add Negatives";
      else if (roas != null && roas >= 2.5) bidAction = "Efficient (Optimize Placements)";

      campaignBiddingRows.push({
        campaignId: c.id,
        campaignName: c.name,
        brand: c.brand?.name || "Halte / General",
        strategy,
        spend: Math.round(cSpend),
        clicks: cClicks,
        orders: cOrders,
        sales: Math.round(cSales),
        cpc,
        breakEvenCpc,
        acos,
        roas,
        bidAction
      });
    }
  }
  campaignBiddingRows.sort((a, b) => b.spend - a.spend);

  const mapTiming = (t: typeof timingMetrics[0]): TimingRow => ({
    id: t.id,
    platform: t.platform as "GOOGLE" | "AMAZON",
    granularity: t.granularity,
    dayOfWeek: t.dayOfWeek,
    dayName: t.dayName,
    hourOfDay: t.hourOfDay,
    spend: Math.round(Number(t.spend) * 100) / 100,
    impressions: t.impressions,
    clicks: t.clicks,
    conversions: Math.round(t.conversions * 100) / 100,
    sales: Math.round(Number(t.sales) * 100) / 100,
    ctr: t.ctr,
    cpc: t.cpc,
    roas: t.roas,
    acos: t.acos
  });

  const googleTimingByHour = timingMetrics
    .filter((t) => t.platform === "GOOGLE" && t.granularity === "HOUR_OF_DAY" && t.campaignId === "ALL")
    .map(mapTiming)
    .sort((a, b) => a.hourOfDay - b.hourOfDay);

  const googleTimingByDay = timingMetrics
    .filter((t) => t.platform === "GOOGLE" && t.granularity === "DAY_OF_WEEK" && t.campaignId === "ALL")
    .map(mapTiming)
    .sort((a, b) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7));

  const googleAdSchedules: AdScheduleRow[] = timingMetrics
    .filter((t) => t.platform === "GOOGLE" && t.granularity === "AD_SCHEDULE")
    .map((t) => ({
      id: t.id,
      campaignId: t.campaignId,
      campaignName: t.campaignName,
      brand: t.brand || "Halte / General",
      dayOfWeek: t.dayOfWeek,
      dayName: t.dayName,
      startHour: t.hourOfDay,
      endHour: t.endHour,
      bidModifier: t.bidModifier
    }))
    .sort((a, b) => a.campaignName.localeCompare(b.campaignName) || ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7));

  const dbAmzHours = timingMetrics
    .filter((t) => t.platform === "AMAZON" && t.granularity === "HOUR_OF_DAY")
    .map(mapTiming)
    .sort((a, b) => a.hourOfDay - b.hourOfDay);

  const dbAmzDays = timingMetrics
    .filter((t) => t.platform === "AMAZON" && t.granularity === "DAY_OF_WEEK")
    .map(mapTiming)
    .sort((a, b) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7));

  const derivedAmzDays: TimingRow[] = Array.from(amzDowMap.entries())
    .map(([dow, d]) => ({
      id: `amz-dow-${dow}`,
      platform: "AMAZON" as const,
      granularity: "DAY_OF_WEEK",
      dayOfWeek: dow,
      dayName: d.dayName,
      hourOfDay: -1,
      spend: Math.round(d.spend * 100) / 100,
      impressions: d.impressions,
      clicks: d.clicks,
      conversions: d.orders,
      sales: Math.round(d.sales * 100) / 100,
      ctr: d.impressions > 0 ? Math.round((d.clicks / d.impressions) * 10000) / 100 : 0,
      cpc: d.clicks > 0 ? Math.round((d.spend / d.clicks) * 100) / 100 : 0,
      roas: d.spend > 0 ? Math.round((d.sales / d.spend) * 100) / 100 : null,
      acos: d.sales > 0 ? Math.round((d.spend / d.sales) * 1000) / 10 : null
    }))
    .sort((a, b) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7));

  const exactKeywordSet = new Set(
    amazonTargetedKeywords
      .filter((k) => k.matchType.toUpperCase() === "EXACT")
      .map((k) => `${k.campaignName.toLowerCase()}|${k.keywordText.toLowerCase()}`)
  );

  const keywordSuggestions: AmazonKeywordSuggestion[] = [];

  for (const k of amazonTargetedKeywords) {
    const baseBid = k.bidAmount ?? (k.cpc > 0 ? k.cpc : null);
    if (k.orders >= 1 && (k.roas ?? 0) >= 4) {
      const recBid = baseBid != null ? Math.round(baseBid * 1.2 * 100) / 100 : null;
      keywordSuggestions.push({
        id: `sug-${k.id}`,
        actionType: "SCALE_BID",
        keywordText: k.keywordText,
        targetingType: k.targetingType,
        matchType: k.matchType,
        brand: k.brand,
        campaignName: k.campaignName,
        adGroupName: k.adGroupName,
        spend: k.spend,
        clicks: k.clicks,
        orders: k.orders,
        sales: k.sales,
        acos: k.acos,
        roas: k.roas,
        currentBid: k.bidAmount ?? null,
        recommendedBid: recBid,
        suggestionTitle: recBid != null ? `Raise Bid +20% (to ₹${recBid})` : "Scale Keyword Budget",
        suggestionReason: `${k.roas}x ROAS (${k.acos ?? 0}% ACOS) across ${k.orders} order(s) generating ₹${k.sales.toLocaleString()}`
      });
    } else if (k.spend >= 100 && k.orders >= 1 && (k.acos ?? 0) > 35) {
      const recBid = baseBid != null ? Math.round(baseBid * 0.75 * 100) / 100 : null;
      keywordSuggestions.push({
        id: `sug-${k.id}`,
        actionType: "REDUCE_BID",
        keywordText: k.keywordText,
        targetingType: k.targetingType,
        matchType: k.matchType,
        brand: k.brand,
        campaignName: k.campaignName,
        adGroupName: k.adGroupName,
        spend: k.spend,
        clicks: k.clicks,
        orders: k.orders,
        sales: k.sales,
        acos: k.acos,
        roas: k.roas,
        currentBid: k.bidAmount ?? null,
        recommendedBid: recBid,
        suggestionTitle: recBid != null ? `Trim Bid -25% (to ₹${recBid})` : "Reduce Bid / Cap CPC",
        suggestionReason: `High ${k.acos}% ACOS on ₹${k.spend.toLocaleString()} spend — lower bid to protect margin`
      });
    }
  }

  for (const s of amazonSearchTerms) {
    const alreadyExact = exactKeywordSet.has(`${s.campaignName.toLowerCase()}|${s.keywordText.toLowerCase()}`);
    if (s.orders >= 1 && (s.roas ?? 0) >= 3 && !alreadyExact) {
      const baseCpc = s.cpc > 0 ? s.cpc : (s.bidAmount ?? 3);
      const recBid = Math.round(Math.max(baseCpc * 1.15, s.bidAmount ?? 0) * 100) / 100;
      keywordSuggestions.push({
        id: `sug-${s.id}`,
        actionType: "HARVEST_EXACT",
        keywordText: s.keywordText,
        targetingType: s.targetingType,
        matchType: s.matchType,
        brand: s.brand,
        campaignName: s.campaignName,
        adGroupName: s.adGroupName,
        spend: s.spend,
        clicks: s.clicks,
        orders: s.orders,
        sales: s.sales,
        acos: s.acos,
        roas: s.roas,
        currentBid: s.bidAmount ?? null,
        recommendedBid: recBid,
        suggestionTitle: `Add as Exact Match @ ₹${recBid}`,
        suggestionReason: `Proven shopper search term: ${s.orders} order(s), ₹${s.sales.toLocaleString()} sales (${s.roas}x ROAS)`
      });
    }
  }

  for (const w of amazonWastedSearchTerms) {
    keywordSuggestions.push({
      id: `sug-${w.id}`,
      actionType: "ADD_NEGATIVE",
      keywordText: w.keywordText,
      targetingType: w.targetingType,
      matchType: w.matchType,
      brand: w.brand,
      campaignName: w.campaignName,
      adGroupName: w.adGroupName,
      spend: w.spend,
      clicks: w.clicks,
      orders: w.orders,
      sales: w.sales,
      acos: w.acos,
      roas: w.roas,
      currentBid: w.bidAmount ?? null,
      recommendedBid: 0,
      suggestionTitle: w.targetingType === "SEARCH_TERM" ? "Add Negative Exact" : "Pause / Lower Bid -50%",
      suggestionReason: w.wasteReason || `₹${w.spend.toLocaleString()} wasted with 0 orders`
    });
  }

  keywordSuggestions.sort((a, b) => {
    const rank = { HARVEST_EXACT: 1, SCALE_BID: 2, ADD_NEGATIVE: 3, REDUCE_BID: 4 };
    const diff = rank[a.actionType] - rank[b.actionType];
    if (diff !== 0) return diff;
    return (b.sales + b.spend) - (a.sales + a.spend);
  });

  return {
    google: {
      targetedKeywords,
      searchTerms,
      wastedSearchTerms,
      topWinners,
      geoBreakdown,
      timingByHour: googleTimingByHour,
      timingByDay: googleTimingByDay,
      adSchedules: googleAdSchedules,
      totalKeywordSpend: Math.round(targetedKeywords.reduce((s, k) => s + k.spend, 0)),
      totalKeywordConversions: Math.round(targetedKeywords.reduce((s, k) => s + k.conversions, 0))
    },
    amazon: {
      keywordsAndSearchTerms: amazonKeywordsAndSearchTerms,
      targetedKeywords: amazonTargetedKeywords,
      searchTerms: amazonSearchTerms,
      wastedSearchTerms: amazonWastedSearchTerms,
      keywordSuggestions,
      strategyBreakdown,
      campaignBiddingRows,
      timingByDay: dbAmzDays.length > 0 ? dbAmzDays : derivedAmzDays,
      timingByHour: dbAmzHours,
      hasGranularKeywordReport: amazonKeywordsAndSearchTerms.length > 0
    },
    researchBlueprints: KEYWORD_RESEARCH_BLUEPRINTS
  };
}
