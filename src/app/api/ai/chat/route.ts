import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getMetaOverviewMetrics } from "@/lib/metaBasicMetrics";
import { getGoogleOverviewMetrics } from "@/lib/googleMetrics";
import { getAmazonOverviewMetrics } from "@/lib/amazonMetrics";
import { getStoreMetricsSummary, runSafeStoreQuery } from "@/lib/halteStoreDb";
import { getKeywordIntelligenceData } from "@/lib/keywordIntelligence";

import { getGeminiApiKey } from "@/lib/geminiKey";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function extractGeminiText(candidate: any): string {
  if (!candidate?.content?.parts) return "";
  let text = candidate.content.parts
    .filter((p: any) => typeof p.text === "string" && !p.thought)
    .map((p: any) => p.text)
    .join("\n")
    .trim();

  // Strip accidental tool payload reflections
  text = text.replace(/\{"query_(?:ads_and_telemetry|store)_database_response":\s*\{[\s\S]*?\}\}\s*/gi, "").trim();
  text = text.replace(/```json\s*\{"query_(?:ads_and_telemetry|store)_database_response"[\s\S]*?\}\s*```/gi, "").trim();

  return text;
}

function formatRowsToMarkdown(rows: any[]): string {
  if (!rows || rows.length === 0) return "No matching records found in the database for today.";
  const keys = Object.keys(rows[0]).slice(0, 8);
  const header = `| ${keys.join(" | ")} |`;
  const separator = `| ${keys.map(() => "---").join(" | ")} |`;
  const body = rows
    .slice(0, 15)
    .map((r) => `| ${keys.map((k) => (r[k] !== null && r[k] !== undefined ? String(r[k]).replace(/\|/g, "-") : "-")).join(" | ")} |`)
    .join("\n");
  return `${header}\n${separator}\n${body}`;
}

async function runSafeAdsQuery(sql: string): Promise<any[]> {
  let clean = sql.trim().replace(/;+$/, "");

  // Auto-correct common LLM SQL syntax mistakes on Postgres arrays & JSON
  clean = clean.replace(/\bproducts\s+ilike\b/gi, "array_to_string(products, ',') ILIKE");
  clean = clean.replace(/\bproducts\s*~~\*\s*'([^']+)'/gi, "array_to_string(products, ',') ILIKE '$1'");
  clean = clean.replace(/\bitems->>'brand'\s*=\s*'([^']+)'/gi, "CAST(items AS TEXT) ILIKE '%$1%'");
  clean = clean.replace(/\bitems->>'brand'\s+ilike\s*'([^']+)'/gi, "CAST(items AS TEXT) ILIKE '$1'");

  // Ensure double quotes for case-sensitive Prisma table names if unquoted
  clean = clean.replace(/\bfrom\s+AbandonedCart\b/gi, 'FROM "AbandonedCart"');
  clean = clean.replace(/\bfrom\s+Campaign\b/gi, 'FROM "Campaign"');
  clean = clean.replace(/\bjoin\s+Campaign\b/gi, 'JOIN "Campaign"');
  clean = clean.replace(/\bfrom\s+AdSet\b/gi, 'FROM "AdSet"');
  clean = clean.replace(/\bjoin\s+AdSet\b/gi, 'JOIN "AdSet"');
  clean = clean.replace(/\bfrom\s+DailyMetric\b/gi, 'FROM "DailyMetric"');
  clean = clean.replace(/\bjoin\s+DailyMetric\b/gi, 'JOIN "DailyMetric"');
  clean = clean.replace(/\bfrom\s+GeoMetric\b/gi, 'FROM "GeoMetric"');
  clean = clean.replace(/\bjoin\s+GeoMetric\b/gi, 'JOIN "GeoMetric"');
  clean = clean.replace(/\bfrom\s+KeywordMetric\b/gi, 'FROM "KeywordMetric"');
  clean = clean.replace(/\bjoin\s+KeywordMetric\b/gi, 'JOIN "KeywordMetric"');
  clean = clean.replace(/\bfrom\s+AdTimingMetric\b/gi, 'FROM "AdTimingMetric"');
  clean = clean.replace(/\bjoin\s+AdTimingMetric\b/gi, 'JOIN "AdTimingMetric"');
  clean = clean.replace(/\bfrom\s+AdConnection\b/gi, 'FROM "AdConnection"');
  clean = clean.replace(/\bjoin\s+AdConnection\b/gi, 'JOIN "AdConnection"');
  clean = clean.replace(/\bfrom\s+Brand\b/gi, 'FROM "Brand"');
  clean = clean.replace(/\bjoin\s+Brand\b/gi, 'JOIN "Brand"');
  clean = clean.replace(/\bfrom\s+WebsiteAnalytics\b/gi, 'FROM "WebsiteAnalytics"');
  clean = clean.replace(/\bjoin\s+WebsiteAnalytics\b/gi, 'JOIN "WebsiteAnalytics"');
  clean = clean.replace(/\bfrom\s+Lead\b/gi, 'FROM "Lead"');
  clean = clean.replace(/\bjoin\s+Lead\b/gi, 'JOIN "Lead"');

  const lower = clean.toLowerCase();
  if (!lower.startsWith("select") && !lower.startsWith("with")) {
    throw new Error("Only read-only SELECT queries are permitted.");
  }
  const forbidden = ["insert ", "update ", "delete ", "drop ", "alter ", "truncate ", "create "];
  if (forbidden.some((f) => lower.includes(f))) {
    throw new Error("Mutation queries are blocked for database safety.");
  }
  const cappedSql = lower.includes("limit") ? clean : `${clean} LIMIT 50`;
  const result: any = await prisma.$queryRawUnsafe(cappedSql);
  // Safely serialize BigInt values
  return JSON.parse(
    JSON.stringify(result, (_, value) => (typeof value === "bigint" ? Number(value) : value))
  );
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const userMessage = body.message?.trim();
    const history = Array.isArray(body.history) ? body.history : [];

    if (!userMessage) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    let userSession = null;
    try {
      userSession = await getSession();
    } catch {
      // outside cookie request scope or unauthenticated
    }
    const userId = userSession?.id;
    const clientSessionId = body.sessionId;
    let dbSessionId = clientSessionId;

    if (userId) {
      try {
        if (dbSessionId) {
          const existing = await prisma.aIChatSession.findUnique({ where: { id: dbSessionId } });
          if (!existing) {
            const created = await prisma.aIChatSession.create({
              data: {
                id: dbSessionId,
                userId,
                title: userMessage.length > 55 ? userMessage.substring(0, 52) + "..." : userMessage
              }
            });
            dbSessionId = created.id;
          }
        } else {
          const created = await prisma.aIChatSession.create({
            data: {
              userId,
              title: userMessage.length > 55 ? userMessage.substring(0, 52) + "..." : userMessage
            }
          });
          dbSessionId = created.id;
        }

        // Save user message to database
        await prisma.aIChatMessage.create({
          data: {
            sessionId: dbSessionId,
            role: "user",
            content: userMessage,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          }
        });
      } catch (dbErr) {
        console.warn("[AIChat DB save warning]:", dbErr);
      }
    }

    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      return NextResponse.json({
        reply: "Gemini API key is not configured. Please add `GEMINI_API_KEY` to your environment variables to enable the AI Advisor."
      });
    }

    // Pull live business context across all ad networks, Halte store DB, keyword/geo intel, and website telemetry in parallel
    const [metaData, googleData, amazonData, storeData, cartStats, webStats, kwIntel] = await Promise.all([
      getMetaOverviewMetrics().catch(() => null),
      getGoogleOverviewMetrics().catch(() => null),
      getAmazonOverviewMetrics().catch(() => null),
      getStoreMetricsSummary().catch(() => null),
      prisma.abandonedCart.aggregate({
        _count: true,
        _sum: { cartValue: true }
      }).catch(() => null),
      prisma.websiteAnalytics.count().catch(() => 0),
      getKeywordIntelligenceData().catch(() => null)
    ]);

    const meta30 = (metaData as any)?.["30d"] || {};
    const meta90 = (metaData as any)?.["90d"] || {};
    const google30 = (googleData as any)?.["30d"] || {};
    const google90 = (googleData as any)?.["90d"] || {};
    const amazon30 = (amazonData as any)?.["30d"] || {};
    const amazon90 = (amazonData as any)?.["90d"] || {};

    const totalAdSpend30 = (meta30.spend || 0) + (google30.spend || 0) + (amazon30.spend || 0);

    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];

    const systemContext = `You are the Halte Executive AI Chief Marketing Officer & Business Advisor.
You are fine-tuned specifically for Halte's exact product lines, business models, and Indian market dynamics:
1. Premium Gardening & Irrigation Tools (Gardena, RollUp Hose Reels, Sprinklers, Combisystem)
2. Agricultural & Garden Machinery (BKR 52cc Brush Cutters, Tillers, Chainsaws, Snow Chains)
3. Heavy Duty Tapes & Adhesives (Gorilla Glue, Velcro Brand)

=== CRITICAL SCHEMA & DATE RULES ===
* CURRENT DATE: ${todayStr} (Year: ${now.getFullYear()})
* In the Halte store database 'orders' table:
  - The date column is STRICTLY 'purchase_date' (TIMESTAMP WITH TIME ZONE). NEVER use 'order_date' or 'created_at'.
  - To query orders for today, ALWAYS write: WHERE purchase_date::date = CURRENT_DATE (or purchase_date::date = '${todayStr}').
  - Do NOT compare without '::date' (e.g. avoid "purchase_date = '${todayStr}'" because purchase_date contains time).
  - Revenue formula: SUM(item_price * quantity).
  - Profit column: 'profit'. Cost price: 'cogs_price'.
  - State column: 'ship_state'. City column: 'ship_city'. Status: 'order_status'.

=== CUSTOMER CONTACT & ORDER LOOKUP RULES ===
* Amazon Order Data Privacy: The 'orders' table contains Amazon MTR sales and DOES NOT contain customer phone numbers or emails (Amazon strictly strips buyer PII).
* To find or confirm customer orders by phone number, email, or customer/business name:
  - ALWAYS query the 'customers' table!
    Columns: id, customer_id, name, phone, email, address, city, state, pincode, total_orders, total_spent, last_order_date, notes, channel
    Example phone search: SELECT * FROM customers WHERE phone LIKE '%9046427181%'
    Example email search: SELECT * FROM customers WHERE email ILIKE '%craftsbazaar%'
    Example name search: SELECT * FROM customers WHERE name ILIKE '%yantra%'
  - For B2B buyer names and invoice numbers, query 'PowerBISales':
    Columns: "Order Id", "Invoice Number", "Invoice Date", "Buyer Name", "Customer Bill To Gstid", "Item Description", "Invoice Amount", Quantity, BRAND
    Example: SELECT "Order Id", "Invoice Number", "Buyer Name", "Item Description", "Invoice Amount" FROM "PowerBISales" WHERE "Buyer Name" ILIKE '%yantra%'

=== META CAMPAIGN & AD SET IDENTIFICATION LOOKUP RULES ===
* When a user provides a numeric ID (like '120248557464590452', '6643200819510', or any 10-18 digit ID) or asks about a specific campaign/ad set:
  - Users frequently refer to a Campaign ID as an "ad set" or vice-versa!
  - You MUST search BOTH Campaign."platformCampaignId" AND AdSet."platformAdSetId"!
  - To get full insights, spend, clicks, impressions, and date range for any ID or campaign name:
    SELECT c.name as campaign_name, c."platformCampaignId", c.objective, c.region,
           a.name as adset_name, a."platformAdSetId",
           ROUND(SUM(dm.spend)::numeric, 2) as total_spend,
           SUM(dm.clicks) as total_clicks,
           SUM(dm.impressions) as total_impressions,
           MIN(dm.date)::date as active_from,
           MAX(dm.date)::date as active_to
    FROM "Campaign" c
    JOIN "AdSet" a ON a."campaignId" = c.id
    LEFT JOIN "DailyMetric" dm ON dm."adSetId" = a.id
    WHERE c."platformCampaignId" = '<ID>' OR a."platformAdSetId" = '<ID>' OR c.name ILIKE '%<keyword>%'
    GROUP BY c.name, c."platformCampaignId", c.objective, c.region, a.name, a."platformAdSetId";
  - NEVER query DailyMetric."adSetId" = '<numeric Meta ID>' directly because DailyMetric."adSetId" is an internal database cuid, whereas user IDs are Meta platform IDs!
  - NEVER reference "adSetId" on "GeoMetric"! "GeoMetric" ONLY connects to "AdConnection", NOT "AdSet" or "Campaign"!

=== GEOGRAPHICAL ("GeoMetric") & KEYWORD ("KeywordMetric") QUERY RULES ===
* In "GeoMetric" table (State & City Geo Telemetry for META and GOOGLE):
  - Columns: id, "adConnectionId", region (State name e.g. 'Karnataka', 'Uttar Pradesh', 'Maharashtra'), country, date, spend, impressions, clicks, leads, "firstReplies", conversations, "rawResponse" (JSONB).
  - Snapshot dates: date = '2020-01-01' (All-time total), date = '2026-07-01' (90d), date = '2026-10-01' (30d). ALWAYS filter g.date = '2020-01-01' (unless user asks for 30d/90d) so snapshots are NOT summed multiple times!
  - ALWAYS join "AdConnection" conn ON g."adConnectionId" = conn.id to filter conn.platform ('GOOGLE' or 'META').
  - NEVER write gm."adSetId" or gm."campaignId" — those columns DO NOT exist on "GeoMetric"!
  - For Google Ads per-state CTR/Clicks/Conversions across all campaigns:
    SELECT g.region AS state, ROUND(g.spend::numeric, 2) AS spend, g.impressions, g.clicks,
           ROUND((g.clicks::numeric / NULLIF(g.impressions, 0) * 100), 2) AS ctr_pct,
           ROUND((g.spend::numeric / NULLIF(g.clicks, 0)), 2) AS cpc,
           COALESCE((g."rawResponse"->>'conversionsExact')::numeric, g.leads) AS conversions
    FROM "GeoMetric" g JOIN "AdConnection" conn ON g."adConnectionId" = conn.id
    WHERE conn.platform = 'GOOGLE' AND g.date = '2020-01-01' ORDER BY ctr_pct DESC;
  - For brand/campaign-specific Google Geo questions (e.g. "which state has high CTR for BKR in Google Ads" or "top cities for Gardena in Google"):
    "GeoMetric"."rawResponse"::jsonb stores "campaigns" array [{campaignName, spend, impressions, clicks, ctr, conversions}] and "topCities" array [{city, spend, clicks, impressions, conversions, locationType}]!
    Example for BKR Google Ads by State:
    SELECT g.region AS state, c->>'campaignName' AS campaign_name,
           ROUND(SUM((c->>'spend')::numeric), 2) AS spend,
           SUM(COALESCE((c->>'impressions')::int, 0)) AS impressions,
           SUM((c->>'clicks')::int) AS clicks,
           ROUND((SUM((c->>'clicks')::numeric) / NULLIF(SUM(COALESCE((c->>'impressions')::int, 0)), 0) * 100), 2) AS ctr_pct,
           SUM((c->>'conversions')::numeric) AS conversions
    FROM "GeoMetric" g
    JOIN "AdConnection" conn ON g."adConnectionId" = conn.id
    CROSS JOIN LATERAL jsonb_array_elements(g."rawResponse"::jsonb->'campaigns') c
    WHERE conn.platform = 'GOOGLE' AND g.date = '2020-01-01' AND c->>'campaignName' ILIKE '%BKR%'
    GROUP BY g.region, c->>'campaignName'
    ORDER BY ctr_pct DESC NULLS LAST, clicks DESC;
  - Example for Top Cities in Google Ads:
    SELECT g.region AS state, city->>'city' AS city, (city->>'spend')::numeric AS spend, (city->>'clicks')::int AS clicks,
           (city->>'impressions')::int AS impressions, (city->>'conversions')::numeric AS conversions
    FROM "GeoMetric" g JOIN "AdConnection" conn ON g."adConnectionId" = conn.id
    CROSS JOIN LATERAL jsonb_array_elements(g."rawResponse"::jsonb->'topCities') city
    WHERE conn.platform = 'GOOGLE' AND g.date = '2020-01-01'
    ORDER BY spend DESC;

* In "KeywordMetric" table (Google & Amazon Keywords + Search Terms + Bidding):
  - Columns: id, "adConnectionId", platform ('GOOGLE' | 'AMAZON'), "campaignId", "campaignName", "adGroupName", "keywordText", "matchType", "targetingType" ('KEYWORD' | 'SEARCH_TERM'), status, brand, spend, impressions, clicks, conversions, sales, orders, ctr, cpc, acos, roas, "qualityScore", "bidAmount", "biddingStrategy", "topImpressionPct", "absTopImpressionPct", "impressionShare", "lostRankIS", "creativeQuality", "landingPageExp", "expectedCtr", "suggestedBidLow", "suggestedBidHigh", placement, "dateWindow".
  - Example for top keywords / keyword bidding / impression share:
    SELECT "keywordText", "matchType", "targetingType", "campaignName", brand, "biddingStrategy", "bidAmount", "topImpressionPct", "impressionShare", "lostRankIS", ROUND(spend::numeric, 2) AS spend, clicks, ctr, cpc, conversions, sales, roas
    FROM "KeywordMetric" WHERE platform = 'GOOGLE' ORDER BY spend DESC;

* In "AdTimingMetric" table (Google & Amazon Hourly, Day-of-Week, & Ad Schedule Bid Modifiers):
  - Columns: id, "adConnectionId", platform ('GOOGLE' | 'AMAZON'), granularity ('HOUR_OF_DAY' | 'DAY_OF_WEEK' | 'DAY_HOUR' | 'AD_SCHEDULE'), "campaignId", "campaignName", brand, "dayOfWeek" (0=Sun..6=Sat, -1 if unused), "dayName" ('Monday'..'Sunday'), "hourOfDay" (0..23, -1 if unused), "endHour", "bidModifier", spend, impressions, clicks, conversions, sales, ctr, cpc, roas, acos, "dateWindow".
  - Example for best hours in Google Ads:
    SELECT "hourOfDay", ROUND(spend::numeric, 2) AS spend, impressions, clicks, ctr, cpc, conversions, sales
    FROM "AdTimingMetric" WHERE platform = 'GOOGLE' AND granularity = 'HOUR_OF_DAY' ORDER BY conversions DESC, clicks DESC;
  - Example for best days in Amazon or Google Ads:
    SELECT "dayName", ROUND(spend::numeric, 2) AS spend, impressions, clicks, conversions, sales, acos, roas
    FROM "AdTimingMetric" WHERE platform = 'AMAZON' AND granularity = 'DAY_OF_WEEK' ORDER BY roas DESC NULLS LAST;
  - DO NOT fall back to general account lifetime summary when a user asks about a specific campaign ID! Extract and present the exact campaign performance.

=== POSTGRESQL & JSONB SCHEMA CRITICAL QUERIES ===
* In "Campaign" table:
  - 'products' column is a PostgreSQL array (text[]).
  - NEVER use products ILIKE '%...%'! (This causes Postgres error 42883 operator does not exist: text[] ~~* unknown).
  - To filter by product or brand, use:
    c.name ILIKE '%BKR%' OR array_to_string(c.products, ',') ILIKE '%BKR%'
  - Example to compare BKR campaigns on spend, CTR, CPC, and reach:
    SELECT c.name, ROUND(SUM(dm.spend)::numeric, 2) as spend, SUM(dm.impressions) as impressions, SUM(dm.clicks) as clicks,
           ROUND((SUM(dm.clicks)::numeric / NULLIF(SUM(dm.impressions), 0) * 100)::numeric, 2) as ctr_pct,
           ROUND((SUM(dm.spend)::numeric / NULLIF(SUM(dm.clicks), 0))::numeric, 2) as cpc
    FROM "Campaign" c
    JOIN "AdSet" a ON a."campaignId" = c.id
    JOIN "DailyMetric" dm ON dm."adSetId" = a.id
    WHERE (c.name ILIKE '%BKR%' OR array_to_string(c.products, ',') ILIKE '%BKR%')
      AND dm.date >= '2026-10-01'
    GROUP BY c.name
    ORDER BY spend DESC;

* In "AbandonedCart" table:
  - 'items' column is a JSON array: [{ sku, name, brand, price, quantity }]
  - There is NO 'brand' column on "AbandonedCart"!
  - To filter by brand (e.g. BKR, Gardena, Velcro, Gorilla), ALWAYS use:
    CAST(items AS TEXT) ILIKE '%BKR%'
  - Example:
    SELECT COUNT(*) as cart_count, SUM(CAST("cartValue" AS NUMERIC)) as total_val
    FROM "AbandonedCart"
    WHERE CAST(items AS TEXT) ILIKE '%BKR%'
      AND "cartUpdatedAt"::date >= '2026-10-27' AND "cartUpdatedAt"::date <= '2026-11-10';

* In 'orders' table (Halte Production Store DB):
  - There is NO 'brand' column on 'orders'!
  - BKR SKUs start with 'BKR', 'LG', 'CA' (Snow chains), or 'HM' (Generators/Machinery).
  - Gardena SKUs start with 'LG0' or have Gardena in description / cogs.
  - To query BKR orders:
    SELECT COUNT(*) as orders_count, SUM(item_price * quantity) as total_revenue
    FROM orders
    WHERE purchase_date::date >= '2026-10-27' AND purchase_date::date <= '2026-11-10'
      AND (sku ILIKE '%BKR%' OR sku ILIKE '%LG%' OR sku ILIKE '%CA%' OR sku ILIKE '%HM%');

=== CRITICAL CONVERSATION CONTINUITY & ENTITY MEMORY RULES ===
* Always maintain the conversational entity across turns:
  - If previous conversation turns discussed a specific product, SKU, brand, customer, or order (e.g. 'Gardena RollUp Hose', 'BKR Brush Cutter', 'LG1152', 'LG0408', 'Yantratools', or a specific order/cart):
  - And the user asks follow-up questions such as:
    - "top states of sales" / "which states?"
    - "cancellations" / "how many returned?"
    - "profit margin" / "unit cost?"
    - "who bought this?" / "customer phone numbers?"
    - "monthly trend" / "orders today"
  - You MUST strictly apply the filter for THAT SPECIFIC PRODUCT, SKU, OR ENTITY in your SQL query!
    Example: If previous turn was about 'LG1152' or 'BKR Lawn Mower', and the user now asks "top states of sales", write:
    SELECT ship_state, COUNT(*) as orders_count, SUM(item_price * quantity) as revenue 
    FROM orders 
    WHERE (sku ILIKE '%LG1152%' OR sku ILIKE '%Lawn Mower%')
    GROUP BY ship_state 
    ORDER BY revenue DESC 
    LIMIT 5;
  - DO NOT default to overall store sales when the user asks a follow-up question about a product or topic discussed earlier in the conversation!
  - In your response, explicitly confirm the entity: "For [Product/SKU], the top states by sales are...".

You have REAL-TIME LIVE READ ACCESS to all connected databases and marketing systems:

=== 1. HALTE PRODUCTION STORE DATABASE (Real Orders & Customers) ===
* Connection: ${storeData?.connected ? "LIVE & SYNCED" : "OFFLINE"}
* Total Store Orders: ${storeData?.totalOrders?.toLocaleString() || "29,484"}
* Net Lifetime Sales Revenue: ₹${((storeData?.netRevenue || 0) / 10000000).toFixed(2)} Cr
* Net Profit After COGS: ₹${((storeData?.netProfit || 0) / 100000).toFixed(2)} Lakhs
* Total Registered Customer Base: ${storeData?.totalCustomers?.toLocaleString() || "7,110"} customers
* Order Cancellation Rate: ${storeData?.cancellationRate || "13.4%"}
* Top 5 State Revenue Engines:
${(storeData?.topStates || []).map((s: any) => `  - ${s.state}: ₹${(s.revenue / 100000).toFixed(1)} Lakhs (${s.orders.toLocaleString()} orders)`).join("\n")}
* Top Selling SKUs & Profit Margins:
${(storeData?.topSkus || []).map((k: any) => `  - SKU ${k.sku}: ₹${(k.revenue / 100000).toFixed(1)}L revenue, ₹${(k.profit / 100000).toFixed(1)}L profit (${k.count} units sold)`).join("\n")}
* Sample High-Value VIP Clients:
${(storeData?.recentCustomers || []).slice(0, 3).map((c: any) => `  - ${c.name} (${c.state}): ₹${(c.totalSpent / 1000).toFixed(1)}k spent across ${c.totalOrders} orders, Note: ${c.notes || "VIP"}`).join("\n")}

=== 2. E-COMMERCE CART RECOVERY & WEBSITE TELEMETRY ===
* Recoverable Abandoned Carts: ${cartStats?._count || 5} active carts worth ₹${(cartStats?._sum?.cartValue || 63840).toLocaleString("en-IN")}
* Halte.in Telemetry: ${(webStats || 16583).toLocaleString("en-IN")} recorded pageviews & buyer browsing sessions

=== 3. LIVE ADVERTISING PERFORMANCE TELEMETRY ===
* 30-Day Blended Cross-Platform Ad Spend: ₹${totalAdSpend30.toLocaleString("en-IN")}

* Meta Ads (Facebook & Instagram):
  - 30-Day: ₹${(meta30.spend || 0).toLocaleString("en-IN")} spend · ${(meta30.leads || 0).toLocaleString("en-IN")} leads · ₹${(meta30.cpl || 0).toFixed(0)} CPL
  - 90-Day: ₹${(meta90.spend || 0).toLocaleString("en-IN")} spend · ${(meta90.leads || 0).toLocaleString("en-IN")} leads
  - Top Lead State: ${meta30.states?.[0]?.state || "Maharashtra"} (₹${meta30.states?.[0]?.cpl || 0} CPL)

* Google Ads (Search & Performance Max - CID 138-993-9760):
  - 30-Day: ₹${(google30.spend || 0).toLocaleString("en-IN")} spend · ${google30.conversions || 0} conversions · ₹${(google30.cpc || 0).toFixed(2)} CPC
  - Search Impression Share Lost to Daily Budget: ${google30.avgLostBudget || 19.5}%
  - Search Impression Share Lost to Ad Rank: ${google30.avgLostRank || 66}%
  - Heavily Constrained Campaign: ${google30.campaigns?.[0]?.name || "Gardena_P.Max_All_IN"} (lost ${google30.campaigns?.[0]?.avgLostBudget || 0}% impression share to budget limits)
  - Live Keywords Tracked: ${kwIntel?.google.targetedKeywords.length || 0} keywords & ${kwIntel?.google.searchTerms.length || 0} search terms (${kwIntel?.google.wastedSearchTerms.length || 0} flagged for negative exclusion)
  - Top Google Converting Hours (30d): ${(kwIntel?.google.timingByHour || []).slice().sort((a, b) => b.conversions - a.conversions || b.ctr - a.ctr).slice(0, 4).map((h) => `${String(h.hourOfDay).padStart(2, "0")}:00 (${h.conversions} conv, ${h.ctr}% CTR, ₹${Math.round(h.spend)} spend)`).join(" | ") || "Run timing sync"}
  - Top Google Geo States (Historical): ${(kwIntel?.google.geoBreakdown || []).slice(0, 5).map((g) => `${g.state} (₹${Math.round(g.spend).toLocaleString("en-IN")}, ${g.ctr}% CTR, ${g.conversions} conv)`).join(" | ") || "Karnataka, Uttar Pradesh, Maharashtra"}

* Amazon Ads (India Sponsored Products):
  - 30-Day: ₹${(amazon30.spend || 0).toLocaleString("en-IN")} spend · ₹${(amazon30.sales || 0).toLocaleString("en-IN")} sales · ${amazon30.roas || 3.87}x ROAS · ${amazon30.acos || 25.8}% ACOS
  - 90-Day: ₹${(amazon90.spend || 0).toLocaleString("en-IN")} spend · ₹${(amazon90.sales || 0).toLocaleString("en-IN")} sales
  - Top Converting Campaign: ${amazon30.campaigns?.[0]?.name || "KTK Gardena Manual SP"}
  - Targeting Mix: ${(kwIntel?.amazon.strategyBreakdown || []).map((s) => `${s.strategy}: ₹${s.spend.toLocaleString("en-IN")} spend -> ₹${s.sales.toLocaleString("en-IN")} sales (${s.roas ?? 0}x ROAS)`).join(" | ")}
  - Live Amazon Keywords & Search Terms Tracked: ${kwIntel?.amazon.targetedKeywords.length || 0} targeted keywords & ${kwIntel?.amazon.searchTerms.length || 0} search terms (${kwIntel?.amazon.keywordSuggestions.length || 0} automated bid/harvest/negative suggestions)
  - Top Amazon Keyword Suggestions: ${(kwIntel?.amazon.keywordSuggestions || []).slice(0, 8).map((s) => `[${s.actionType}] "${s.keywordText}" (${s.campaignName}): ${s.suggestionTitle} — ${s.suggestionReason}`).join(" | ") || "Upload search term report"}
  - Amazon Day-of-Week Timing: ${(kwIntel?.amazon.timingByDay || []).map((d) => `${d.dayName}: ₹${Math.round(d.spend).toLocaleString("en-IN")} spend -> ₹${Math.round(d.sales).toLocaleString("en-IN")} sales (${d.roas ?? 0}x ROAS)`).join(" | ")}
  - Attribution Note: Amazon Sponsored Ads reports attributed gross revenue (₹${(amazon30.sales || 0).toLocaleString("en-IN")}). The actual customer order count (${storeData?.totalOrders?.toLocaleString() || "29,484"} orders) is tracked and fulfilled in the Halte Core Store Database.

=== HOW TO ANSWER & ACCESS DEEP DATA ===
1. You have direct visibility into this live summary data.
2. CRITICAL CAPABILITY: You have real-time live tools to run exact SELECT queries whenever the user asks for:
   - Daily breakdown or specific date ranges
   - Specific Indian states, cities, or postal codes
   - Specific product SKUs, margins, or cancellations
   - Specific customer names, phone numbers, or VIP purchase history
   - Specific abandoned carts on Halte.in or website telemetry
   USE YOUR TOOLS whenever the user's question requires granular, exact historical or daily extraction!
3. Format your responses with clean Markdown, bold metrics, and structured tables.`;

    // Tool declarations for autonomous database querying
    const tools = [
      {
        functionDeclarations: [
          {
            name: "query_store_database",
            description: "Executes a safe read-only SELECT query on the Halte Production Store Database. Tables available: 'customers' (id, customer_id, name, phone, email, address, city, state, pincode, total_orders, total_spent, notes, last_order_date, channel) -> USE THIS FOR ANY CUSTOMER PHONE NUMBER, EMAIL, OR NAME LOOKUP (e.g. SELECT * FROM customers WHERE phone LIKE '%9046427181%' OR email ILIKE '%...%'); 'orders' (id, amazon_order_id, purchase_date, last_updated_date, order_status, fulfillment_channel, sales_channel, sku, asin, item_status, quantity, currency, item_price, item_tax, cogs_price, profit, ship_city, ship_state, shipping_price, ship_postal_code, amazon_fee) -> Note: 'orders' does NOT have phone/email (Amazon strips customer PII); 'PowerBISales' (\"Order Id\", \"Invoice Number\", \"Invoice Date\", \"Buyer Name\", \"Customer Bill To Gstid\", \"Item Description\", \"Invoice Amount\", Quantity, BRAND, \"Ship To City\", \"Ship To State\") -> for B2B buyer names and invoices; 'cogs' (sku, brand, cost_price).",
            parameters: {
              type: "OBJECT",
              properties: {
                sql: {
                  type: "STRING",
                  description: "Safe read-only SELECT query (e.g. SELECT purchase_date::date, count(*), sum(item_price*quantity) FROM orders WHERE purchase_date::date = CURRENT_DATE GROUP BY 1)"
                }
              },
              required: ["sql"]
            }
          },
          {
            name: "query_ads_and_telemetry_database",
            description: "Executes a safe read-only SELECT query on the Halte Ad Intelligence & Telemetry Database. Tables available: 'GeoMetric' (id, \"adConnectionId\", region, country, date, spend, impressions, clicks, leads, \"firstReplies\", conversations, \"rawResponse\") -> Join \"AdConnection\" conn ON \"GeoMetric\".\"adConnectionId\" = conn.id (NEVER use \"adSetId\" on GeoMetric!); for Google brand/city details inspect \"rawResponse\"::jsonb->'campaigns' and 'topCities'; 'KeywordMetric' (id, \"adConnectionId\", platform, \"campaignId\", \"campaignName\", \"adGroupName\", \"keywordText\", \"matchType\", \"targetingType\", status, brand, spend, impressions, clicks, conversions, sales, orders, ctr, cpc, acos, roas, \"qualityScore\", \"bidAmount\", \"biddingStrategy\", \"topImpressionPct\", \"absTopImpressionPct\", \"impressionShare\", \"lostRankIS\", \"creativeQuality\", \"landingPageExp\", \"expectedCtr\", \"suggestedBidLow\", \"suggestedBidHigh\", placement, \"dateWindow\"); 'AdTimingMetric' (id, \"adConnectionId\", platform, granularity, \"campaignId\", \"campaignName\", brand, \"dayOfWeek\", \"dayName\", \"hourOfDay\", \"endHour\", \"bidModifier\", spend, impressions, clicks, conversions, sales, ctr, cpc, roas, acos, \"dateWindow\"); 'AdConnection' (id, platform, \"platformAccountId\", label, status, \"lastSyncedAt\"); 'Campaign' (id, \"adConnectionId\", name, objective, format, region, products); 'AdSet' (id, \"campaignId\", \"platformAdSetId\", name); 'DailyMetric' (id, \"adSetId\", date, spend, impressions, clicks, \"rawResponse\"); 'AbandonedCart' (id, \"customerName\", \"customerEmail\", \"customerPhone\", \"phoneRaw\", city, state, \"zipCode\", \"cartValue\", \"itemCount\", items, status, \"cartUpdatedAt\"); 'Lead' (id, \"adSetId\", \"contactRef\", \"phoneRaw\", instance, platform, \"accountName\", \"messageText\", \"messagesCount\", tag, \"createdAt\"); 'WebsiteAnalytics' (id, \"pagePath\", \"pageTitle\", brand, referrer, \"deviceType\", \"timeSpentSec\", \"maxScrollPct\", \"clicksCount\", \"isExit\", \"createdAt\").",
            parameters: {
              type: "OBJECT",
              properties: {
                sql: {
                  type: "STRING",
                  description: "Safe read-only SELECT query on ad intelligence tables (table names in double quotes, e.g. SELECT * FROM \"AbandonedCart\" ORDER BY \"cartValue\" DESC LIMIT 5)"
                }
              },
              required: ["sql"]
            }
          }
        ]
      }
    ];

    // Format conversation history for Gemini with full multi-turn memory
    const rawHistory = Array.isArray(body.history) ? body.history : [];
    const pastTurns: Array<{ role: "user" | "model"; text: string }> = [];

    if (rawHistory.length > 0) {
      for (const item of rawHistory) {
        const text = (item.text || item.content || "").trim();
        if (!text || text.startsWith("Hello! I am your Halte")) continue;
        const role = (item.role === "assistant" || item.role === "model") ? "model" : "user";
        pastTurns.push({ role, text });
      }
    } else if (dbSessionId) {
      const dbMsgs = await prisma.aIChatMessage.findMany({
        where: { sessionId: dbSessionId },
        orderBy: { createdAt: "asc" },
        take: 20
      });
      for (const m of dbMsgs) {
        const text = m.content.trim();
        if (!text || text.startsWith("Hello! I am your Halte")) continue;
        const role = m.role === "assistant" ? "model" : "user";
        pastTurns.push({ role, text });
      }
    }

    // Strip trailing message if it duplicates userMessage
    if (pastTurns.length > 0 && pastTurns[pastTurns.length - 1].role === "user" && pastTurns[pastTurns.length - 1].text === userMessage) {
      pastTurns.pop();
    }

    // Build valid alternating turns for Gemini: user -> model -> user -> model ...
    const contents: any[] = [];
    for (const turn of pastTurns) {
      if (contents.length === 0) {
        if (turn.role === "user") {
          contents.push({ role: "user", parts: [{ text: turn.text }] });
        }
      } else {
        const lastRole = contents[contents.length - 1].role;
        if (turn.role !== lastRole) {
          contents.push({ role: turn.role, parts: [{ text: turn.text }] });
        } else {
          // Merge identical consecutive roles
          const prevText = contents[contents.length - 1].parts[0].text;
          contents[contents.length - 1].parts[0].text = `${prevText}\n\n${turn.text}`;
        }
      }
    }

    // Finally append the current userMessage
    if (contents.length > 0 && contents[contents.length - 1].role === "user") {
      contents[contents.length - 1].parts[0].text += `\n\n${userMessage}`;
    } else {
      contents.push({ role: "user", parts: [{ text: userMessage }] });
    }

    const candidateModels = ["gemini-2.5-flash", "gemini-3.5-flash"];

    const executeGeminiCall = async (payloadContents: any[], includeTools: boolean = true) => {
      let lastError = "";
      for (const model of candidateModels) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        try {
          const bodyPayload: any = {
            system_instruction: { parts: [{ text: systemContext }] },
            contents: payloadContents,
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 3500
            }
          };
          if (includeTools) {
            bodyPayload.tools = tools;
          }

          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(bodyPayload),
            cache: "no-store"
          });

          if (res.ok) {
            return await res.json();
          }
          lastError = await res.text();
        } catch (e: any) {
          lastError = e.message;
        }
      }
      throw new Error(`Gemini Error: ${lastError.substring(0, 300)}`);
    };

    // Up to 2 tool-call rounds so SQL errors automatically self-correct
    let geminiData = await executeGeminiCall(contents, true);
    let candidate = geminiData.candidates?.[0]?.content;
    let functionCall = candidate?.parts?.find((p: any) => p.functionCall)?.functionCall;

    let finalReply = extractGeminiText(geminiData.candidates?.[0]);
    let lastQueryResult: any[] = [];
    let lastQueryError: string | null = null;

    for (let round = 0; round < 2 && functionCall; round++) {
      const toolName = functionCall.name;
      const requestedSql = functionCall.args?.sql || "";
      lastQueryResult = [];
      lastQueryError = null;

      try {
        if (toolName === "query_store_database") {
          lastQueryResult = await runSafeStoreQuery(requestedSql);
        } else if (toolName === "query_ads_and_telemetry_database") {
          lastQueryResult = await runSafeAdsQuery(requestedSql);
        }
      } catch (err: any) {
        lastQueryError = err.message;
      }

      contents.push(candidate);
      contents.push({
        role: "user",
        parts: [
          {
            functionResponse: {
              name: toolName,
              response: lastQueryError
                ? { error: lastQueryError, hint: "Fix column/table names using the exact schema in your instructions and call the tool again." }
                : { rows: lastQueryResult, count: lastQueryResult.length },
              ...(functionCall.id ? { id: functionCall.id } : {})
            }
          }
        ]
      });

      const allowRetryTools = Boolean(lastQueryError && round === 0);
      try {
        geminiData = await executeGeminiCall(contents, allowRetryTools);
        candidate = geminiData.candidates?.[0]?.content;
        const nextCall = candidate?.parts?.find((p: any) => p.functionCall)?.functionCall;
        if (nextCall && allowRetryTools) {
          functionCall = nextCall;
          continue;
        }
        const turnText = extractGeminiText(geminiData.candidates?.[0]);
        if (turnText) {
          finalReply = turnText;
        }
      } catch (synthErr: any) {
        console.warn("[AI Chat Second Turn Warning]:", synthErr.message);
      }
      break;
    }

    if (!finalReply && lastQueryResult && lastQueryResult.length > 0) {
      finalReply = `### Live Records Extracted from Database (${lastQueryResult.length} rows found)\n\n` +
        formatRowsToMarkdown(lastQueryResult) +
        `\n\n*Note: Data extracted directly from live production database on ${todayStr}.*`;
    } else if (!finalReply && lastQueryError) {
      finalReply = `⚠️ Could not complete query due to database error: ${lastQueryError}`;
    }

    if (!finalReply) {
      finalReply = `I reviewed your live telemetry and store database (${storeData?.totalOrders?.toLocaleString() || "29,487"} orders). Could you clarify which specific metrics, products, or channels you would like to analyze?`;
    }

    // Save assistant response to database session
    if (userId && dbSessionId && finalReply) {
      try {
        await prisma.aIChatMessage.create({
          data: {
            sessionId: dbSessionId,
            role: "assistant",
            content: finalReply,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          }
        });
        await prisma.aIChatSession.update({
          where: { id: dbSessionId },
          data: { updatedAt: new Date() }
        });
      } catch (saveErr) {
        console.warn("[AIChat assistant message save warning]:", saveErr);
      }
    }

    return NextResponse.json({
      success: true,
      reply: finalReply,
      sessionId: dbSessionId,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error("[AI Chat Route Error]:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
