"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import type { KeywordIntelligencePayload } from "@/lib/keywordIntelligence";
import { IndiaGeoMap } from "@/components/IndiaGeoMap";
import {
  Search,
  Copy,
  Check,
  AlertTriangle,
  MapPin,
  Sparkles,
  Target,
  ExternalLink,
  UploadCloud,
  Loader2,
  CheckCircle2
} from "lucide-react";

export function KeywordGeoResearchPanel({
  platform,
  data
}: {
  platform: "GOOGLE" | "AMAZON";
  data?: KeywordIntelligencePayload;
}) {
  const [googleTab, setGoogleTab] = useState<"KEYWORDS" | "SEARCH_TERMS" | "GEO" | "RESEARCH">("KEYWORDS");
  const [amazonTab, setAmazonTab] = useState<"STRATEGY" | "KEYWORDS" | "RESEARCH">(
    data?.amazon.hasGranularKeywordReport ? "KEYWORDS" : "STRATEGY"
  );
  const [amazonKwSubFilter, setAmazonKwSubFilter] = useState<"ALL" | "KEYWORD" | "SEARCH_TERM" | "WASTED">("ALL");
  const [isUploadingAmzKw, setIsUploadingAmzKw] = useState(false);
  const [amzKwUploadMsg, setAmzKwUploadMsg] = useState<{ success: boolean; message: string } | null>(null);
  const [brandFilter, setBrandFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleAmzKwFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingAmzKw(true);
    setAmzKwUploadMsg(null);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch("/api/sync/amazon/upload", { method: "POST", body: formData });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Upload failed");
      setAmzKwUploadMsg({ success: true, message: json.message });
      setTimeout(() => window.location.reload(), 1000);
    } catch (err: any) {
      setAmzKwUploadMsg({ success: false, message: err.message || "Failed to upload keyword report" });
      setIsUploadingAmzKw(false);
    }
  };

  const copyList = (key: string, items: string[]) => {
    navigator.clipboard.writeText(items.join("\n"));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const blueprints = useMemo(() => {
    const list = (data?.researchBlueprints || []).filter((b) => b.platform === platform);
    if (brandFilter === "ALL") return list;
    return list.filter((b) => b.brand.toLowerCase() === brandFilter.toLowerCase());
  }, [data, platform, brandFilter]);

  if (!data) return null;

  if (platform === "GOOGLE") {
    const q = searchQuery.toLowerCase().trim();
    const filterRows = (rows: any[]) =>
      rows.filter((r) => {
        if (brandFilter !== "ALL" && r.brand?.toLowerCase() !== brandFilter.toLowerCase()) return false;
        if (!q) return true;
        return (
          r.keywordText.toLowerCase().includes(q) ||
          r.campaignName.toLowerCase().includes(q) ||
          (r.brand || "").toLowerCase().includes(q)
        );
      });

    const filteredKeywords = filterRows(data.google.targetedKeywords);
    const filteredSearchTerms = filterRows(data.google.searchTerms);
    const wastedTermsToCopy = data.google.wastedSearchTerms.map((w) => w.keywordText);

    return (
      <div className="border border-stone rounded-md bg-card overflow-hidden space-y-0">
        {/* Header */}
        <div className="px-4 py-3.5 bg-[#FAF9F6] border-b border-stone flex flex-wrap justify-between items-center gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-[#EA4335]" />
              <h3 className="font-serif text-[16px] font-semibold text-ink m-0">
                Google Keyword &amp; Geographical Targeting Research
              </h3>
              <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-red-50 text-[#C5221F] border border-red-200">
                {data.google.targetedKeywords.length} Keywords &bull; {data.google.searchTerms.length} Search Terms &bull; {data.google.geoBreakdown.length} States
              </span>
            </div>
            <p className="text-[12px] text-ink-soft m-0 mt-0.5">
              Live Google Ads keyword bids, buyer search term waste audit, and state/city geographic performance
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Brand filter */}
            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="text-[11.5px] px-2.5 py-1 rounded border border-stone bg-card text-ink font-medium outline-none"
            >
              <option value="ALL">All Brands</option>
              <option value="BKR">BKR</option>
              <option value="Gardena">Gardena</option>
              <option value="Gorilla">Gorilla</option>
              <option value="Velcro">Velcro</option>
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-soft absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Filter keyword, campaign, city..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="text-[11.5px] pl-8 pr-3 py-1 bg-card border border-stone rounded outline-none focus:border-slate w-52"
              />
            </div>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="px-4 py-2 bg-stone/10 border-b border-stone flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setGoogleTab("KEYWORDS")}
              className={`px-3 py-1.5 rounded text-[11.5px] font-semibold transition-all ${
                googleTab === "KEYWORDS" ? "bg-ink text-white" : "bg-card text-ink-soft border border-stone hover:text-ink"
              }`}
            >
              🎯 Targeted Keywords ({filteredKeywords.length})
            </button>
            <button
              onClick={() => setGoogleTab("SEARCH_TERMS")}
              className={`px-3 py-1.5 rounded text-[11.5px] font-semibold transition-all ${
                googleTab === "SEARCH_TERMS" ? "bg-[#EA4335] text-white" : "bg-card text-ink-soft border border-stone hover:text-ink"
              }`}
            >
              ⚠️ Search Terms &amp; Waste ({filteredSearchTerms.length})
            </button>
            <button
              onClick={() => setGoogleTab("GEO")}
              className={`px-3 py-1.5 rounded text-[11.5px] font-semibold transition-all ${
                googleTab === "GEO" ? "bg-green text-white" : "bg-card text-ink-soft border border-stone hover:text-ink"
              }`}
            >
              📍 Geo &amp; City Targeting ({data.google.geoBreakdown.length} States)
            </button>
            <button
              onClick={() => setGoogleTab("RESEARCH")}
              className={`px-3 py-1.5 rounded text-[11.5px] font-semibold transition-all ${
                googleTab === "RESEARCH" ? "bg-slate text-white" : "bg-card text-ink-soft border border-stone hover:text-ink"
              }`}
            >
              🧪 Keyword Research Bank ({blueprints.length})
            </button>
          </div>

          {googleTab === "SEARCH_TERMS" && wastedTermsToCopy.length > 0 && (
            <button
              onClick={() => copyList("google_negatives", wastedTermsToCopy)}
              className="text-[11px] font-semibold px-2.5 py-1 rounded bg-rust-tint text-rust border border-rust/30 hover:bg-rust hover:text-white transition-colors flex items-center gap-1.5"
            >
              {copiedKey === "google_negatives" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === "google_negatives" ? "Copied Negatives!" : `Copy ${wastedTermsToCopy.length} Negative Terms`}</span>
            </button>
          )}
        </div>

        {/* Content */}
        {googleTab === "KEYWORDS" && (
          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full text-left text-[12px] border-collapse">
              <thead className="sticky top-0 bg-[#FAF9F6] z-10 border-b border-stone text-ink-soft text-[11px] uppercase">
                <tr>
                  <th className="py-2.5 px-4">Keyword</th>
                  <th className="py-2.5 px-3">Match</th>
                  <th className="py-2.5 px-3">Brand</th>
                  <th className="py-2.5 px-3">Campaign</th>
                  <th className="py-2.5 px-3 text-right">Spend</th>
                  <th className="py-2.5 px-3 text-right">Impr.</th>
                  <th className="py-2.5 px-3 text-right">Clicks</th>
                  <th className="py-2.5 px-3 text-right">CTR</th>
                  <th className="py-2.5 px-3 text-right">CPC</th>
                  <th className="py-2.5 px-3 text-right">Conv.</th>
                  <th className="py-2.5 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone">
                {filteredKeywords.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-ink-soft">
                      No keyword records synced yet. Trigger Google Ads sync to populate live keyword bids.
                    </td>
                  </tr>
                ) : (
                  filteredKeywords.slice(0, 100).map((k) => (
                    <tr key={k.id} className="hover:bg-[#FAF9F6]/70">
                      <td className="py-2.5 px-4 font-semibold text-ink">{k.keywordText}</td>
                      <td className="py-2.5 px-3">
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-stone/30 text-ink">
                          {k.matchType}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-ink-soft">{k.brand}</td>
                      <td className="py-2.5 px-3 text-ink-soft max-w-[200px] truncate" title={k.campaignName}>
                        {k.campaignName}
                      </td>
                      <td className="py-2.5 px-3 text-right font-serif font-semibold">₹{k.spend.toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-ink-soft">{k.impressions.toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-ink-soft">{k.clicks.toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{k.ctr}%</td>
                      <td className="py-2.5 px-3 text-right font-mono">₹{k.cpc}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-green">{k.conversions}</td>
                      <td className="py-2.5 px-4">
                        {k.conversions >= 5 ? (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-green-tint text-green border border-green/20">
                            Scale Winner
                          </span>
                        ) : k.isWasted ? (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-rust-tint text-rust border border-rust/20">
                            Pause / Tighten
                          </span>
                        ) : (
                          <span className="text-[10px] text-stone-dark font-mono">{k.status}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {googleTab === "SEARCH_TERMS" && (
          <div className="space-y-3 p-4">
            {data.google.wastedSearchTerms.length > 0 && (
              <div className="bg-rust-tint/50 border border-rust/30 rounded p-3 text-[12px] flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rust shrink-0 mt-0.5" />
                <div>
                  <strong className="text-rust">Wasted Search Spend Detected:</strong>{" "}
                  <span className="text-ink">
                    {data.google.wastedSearchTerms.length} search terms / keywords show irrelevant cross-brand matches or ₹30+ spend with 0 conversions (e.g., <em>Veclro_Shopping</em> matching agricultural cutters and <em>SnowChain</em> matching sprayers/tractors). Copy and add as Negative Keywords in Google Ads.
                  </span>
                </div>
              </div>
            )}
            <div className="overflow-x-auto max-h-[380px] overflow-y-auto border border-stone rounded">
              <table className="w-full text-left text-[12px] border-collapse">
                <thead className="sticky top-0 bg-[#FAF9F6] z-10 border-b border-stone text-ink-soft text-[11px] uppercase">
                  <tr>
                    <th className="py-2.5 px-4">Actual Buyer Search Term</th>
                    <th className="py-2.5 px-3">Triggered Campaign</th>
                    <th className="py-2.5 px-3 text-right">Spend</th>
                    <th className="py-2.5 px-3 text-right">Impr.</th>
                    <th className="py-2.5 px-3 text-right">Clicks</th>
                    <th className="py-2.5 px-3 text-right">Conv.</th>
                    <th className="py-2.5 px-4">Diagnostic</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone">
                  {filteredSearchTerms.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-ink-soft">
                        No search term records found for this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredSearchTerms.slice(0, 100).map((s) => (
                      <tr key={s.id} className={s.isWasted ? "bg-rust-tint/20" : "hover:bg-[#FAF9F6]/70"}>
                        <td className="py-2.5 px-4 font-semibold text-ink">{s.keywordText}</td>
                        <td className="py-2.5 px-3 text-ink-soft">{s.campaignName}</td>
                        <td className="py-2.5 px-3 text-right font-serif font-semibold">₹{s.spend.toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-ink-soft">{s.impressions.toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-ink-soft">{s.clicks.toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-green">{s.conversions}</td>
                        <td className="py-2.5 px-4">
                          {s.isWasted ? (
                            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-rust-tint text-rust border border-rust/20">
                              {s.wasteReason}
                            </span>
                          ) : s.conversions > 0 ? (
                            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-green-tint text-green border border-green/20">
                              Add as Exact Match
                            </span>
                          ) : (
                            <span className="text-[10.5px] text-ink-soft">Monitor</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {googleTab === "GEO" && (
          <div className="p-4 space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2 bg-[#FAF9F6] p-3 rounded border border-stone text-[12px]">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-green" />
                <span>
                  Live Google Ads <strong>geographic_view</strong> telemetry across Indian States &amp; Cities (Locations of Presence &amp; Interest).
                </span>
              </div>
              <Link
                href="/geo?platform=GOOGLE"
                className="text-[11.5px] font-semibold text-green hover:underline flex items-center gap-1"
              >
                <span>Open Full Google Geo Matrix</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>

            <IndiaGeoMap
              platformLabel="Google Ads"
              defaultMetric="clicks"
              statesData={data.google.geoBreakdown.map((g) => ({
                state: g.state,
                spend: g.spend,
                impressions: g.impressions,
                clicks: g.clicks,
                ctr: g.ctr,
                cpc: g.cpc,
                conversions: g.conversions,
                cpl: g.conversions > 0 ? Math.round(g.spend / g.conversions) : 0,
                topCities: g.topCities,
              }))}
            />

            <div className="overflow-x-auto max-h-[380px] overflow-y-auto border border-stone rounded">
              <table className="w-full text-left text-[12px] border-collapse">
                <thead className="sticky top-0 bg-[#FAF9F6] z-10 border-b border-stone text-ink-soft text-[11px] uppercase">
                  <tr>
                    <th className="py-2.5 px-4">State / Region</th>
                    <th className="py-2.5 px-3 text-right">Spend</th>
                    <th className="py-2.5 px-3 text-right">Impressions</th>
                    <th className="py-2.5 px-3 text-right">Clicks</th>
                    <th className="py-2.5 px-3 text-right">CTR</th>
                    <th className="py-2.5 px-3 text-right">CPC</th>
                    <th className="py-2.5 px-3 text-right">Conv.</th>
                    <th className="py-2.5 px-4">Top Cities &amp; Volume</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone">
                  {data.google.geoBreakdown
                    .filter((g) => !q || g.state.toLowerCase().includes(q) || g.topCities.some((c) => c.city.toLowerCase().includes(q)))
                    .map((g) => (
                      <tr key={g.state} className="hover:bg-[#FAF9F6]/70">
                        <td className="py-2.5 px-4 font-semibold text-ink">{g.state}</td>
                        <td className="py-2.5 px-3 text-right font-serif font-semibold">₹{g.spend.toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-ink-soft">{g.impressions.toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-ink-soft">{g.clicks.toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{g.ctr}%</td>
                        <td className="py-2.5 px-3 text-right font-mono">₹{g.cpc}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-green">{g.conversions}</td>
                        <td className="py-2.5 px-4 text-[11px] text-ink-soft">
                          {g.topCities.slice(0, 3).map((c) => `${c.city} (₹${Math.round(c.spend)})`).join(", ") || "State-level"}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {googleTab === "RESEARCH" && (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            {blueprints.map((bp) => (
              <div key={`${bp.platform}-${bp.brand}`} className="border border-stone rounded-md p-4 bg-[#FAF9F6] space-y-3">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-serif text-[15px] font-bold text-ink">{bp.brand} — Google Ads</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-tint text-blue">Search &amp; Shopping</span>
                    </div>
                    <div className="text-[11.5px] text-ink-soft mt-0.5">{bp.categoryFocus}</div>
                  </div>
                  <button
                    onClick={() => copyList(`bp-${bp.platform}-${bp.brand}`, [...bp.exactPhraseKeywords, ...bp.longTailAndRegionalKeywords])}
                    className="text-[11px] font-semibold px-2.5 py-1 bg-card border border-stone rounded hover:border-ink flex items-center gap-1"
                  >
                    {copiedKey === `bp-${bp.platform}-${bp.brand}` ? <Check className="w-3 h-3 text-green" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === `bp-${bp.platform}-${bp.brand}` ? "Copied" : "Copy KWs"}</span>
                  </button>
                </div>

                <div>
                  <div className="text-[10.5px] font-bold uppercase text-ink-soft mb-1">High-Intent Exact &amp; Phrase Keywords</div>
                  <div className="flex flex-wrap gap-1.5">
                    {bp.exactPhraseKeywords.map((kw) => (
                      <span key={kw} className="text-[11px] bg-card border border-stone px-2 py-0.5 rounded font-mono text-ink">
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[10.5px] font-bold uppercase text-ink-soft mb-1">Hindi / Regional &amp; Long-Tail Terms</div>
                  <div className="flex flex-wrap gap-1.5">
                    {bp.longTailAndRegionalKeywords.map((kw) => (
                      <span key={kw} className="text-[11px] bg-green-tint text-green border border-green/20 px-2 py-0.5 rounded">
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10.5px] font-bold uppercase text-rust">Negative Keywords to Exclude</span>
                    <button
                      onClick={() => copyList(`neg-${bp.platform}-${bp.brand}`, bp.negativeKeywords)}
                      className="text-[10px] underline text-rust"
                    >
                      {copiedKey === `neg-${bp.platform}-${bp.brand}` ? "Copied!" : "Copy Negatives"}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {bp.negativeKeywords.map((nk) => (
                      <span key={nk} className="text-[10.5px] bg-rust-tint text-rust px-1.5 py-0.5 rounded">
                        -{nk}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="text-[11.5px] text-ink-soft pt-2 border-t border-stone">
                  <Sparkles className="w-3.5 h-3.5 text-amber inline mr-1" />
                  <strong className="text-ink">Strategy:</strong> {bp.biddingAndStructureTip}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // --- AMAZON KEYWORD INTELLIGENCE PANEL ---
  const q = searchQuery.toLowerCase().trim();
  const filteredAmzKws = data.amazon.keywordsAndSearchTerms.filter((k) => {
    if (brandFilter !== "ALL" && k.brand?.toLowerCase() !== brandFilter.toLowerCase()) return false;
    if (amazonKwSubFilter === "KEYWORD" && k.targetingType !== "KEYWORD") return false;
    if (amazonKwSubFilter === "SEARCH_TERM" && k.targetingType !== "SEARCH_TERM") return false;
    if (amazonKwSubFilter === "WASTED" && !k.isWasted) return false;
    if (!q) return true;
    return (
      k.keywordText.toLowerCase().includes(q) ||
      k.campaignName.toLowerCase().includes(q) ||
      k.adGroupName.toLowerCase().includes(q)
    );
  });
  const amzWastedTerms = data.amazon.wastedSearchTerms.map((w) => w.keywordText);

  return (
    <div className="border border-stone rounded-md bg-card overflow-hidden">
      <div className="px-4 py-3.5 bg-[#FAF9F6] border-b border-stone flex flex-wrap justify-between items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-[#FF9900]" />
            <h3 className="font-serif text-[16px] font-semibold text-ink m-0">
              Amazon Keyword &amp; Targeting Strategy Research
            </h3>
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-amber-tint text-amber border border-amber/20">
              {data.amazon.targetedKeywords.length} Keywords &bull; {data.amazon.searchTerms.length} Search Terms
            </span>
          </div>
          <p className="text-[12px] text-ink-soft m-0 mt-0.5">
            SP/SB Targeted Keywords, Customer Search Terms, Targeting Mix performance split, and brand keyword blueprints
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="cursor-pointer text-[11px] font-semibold px-2.5 py-1 rounded border border-stone bg-card hover:bg-stone/20 text-ink flex items-center gap-1.5 transition-colors">
            {isUploadingAmzKw ? <Loader2 className="w-3.5 h-3.5 animate-spin text-slate" /> : <UploadCloud className="w-3.5 h-3.5 text-[#FF9900]" />}
            <span>{isUploadingAmzKw ? "Uploading..." : "Upload Keyword / Search Term CSV"}</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleAmzKwFileUpload}
              disabled={isUploadingAmzKw}
              className="hidden"
            />
          </label>

          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="text-[11.5px] px-2.5 py-1 rounded border border-stone bg-card text-ink font-medium outline-none"
          >
            <option value="ALL">All Brands</option>
            <option value="BKR">BKR</option>
            <option value="Gardena">Gardena</option>
            <option value="Gorilla">Gorilla</option>
            <option value="Velcro">Velcro</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-ink-soft absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter Amazon keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="text-[11.5px] pl-8 pr-3 py-1 bg-card border border-stone rounded outline-none focus:border-slate w-48"
            />
          </div>
        </div>
      </div>

      {amzKwUploadMsg && (
        <div
          className={`mx-4 mt-3 p-2.5 rounded text-[12px] flex items-center gap-2 ${
            amzKwUploadMsg.success ? "bg-green-tint text-green border border-green/20" : "bg-rust-tint text-rust border border-rust/20"
          }`}
        >
          {amzKwUploadMsg.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{amzKwUploadMsg.message}</span>
        </div>
      )}

      {/* Tab Bar */}
      <div className="px-4 py-2 bg-stone/10 border-b border-stone flex flex-wrap gap-1.5">
        <button
          onClick={() => setAmazonTab("STRATEGY")}
          className={`px-3 py-1.5 rounded text-[11.5px] font-semibold transition-all ${
            amazonTab === "STRATEGY" ? "bg-ink text-white" : "bg-card text-ink-soft border border-stone hover:text-ink"
          }`}
        >
          📊 Targeting Mix (Manual vs Auto vs Video)
        </button>
        <button
          onClick={() => setAmazonTab("KEYWORDS")}
          className={`px-3 py-1.5 rounded text-[11.5px] font-semibold transition-all ${
            amazonTab === "KEYWORDS" ? "bg-[#FF9900] text-white" : "bg-card text-ink-soft border border-stone hover:text-ink"
          }`}
        >
          🔑 Search Term / Keyword Rows ({filteredAmzKws.length})
        </button>
        <button
          onClick={() => setAmazonTab("RESEARCH")}
          className={`px-3 py-1.5 rounded text-[11.5px] font-semibold transition-all ${
            amazonTab === "RESEARCH" ? "bg-slate text-white" : "bg-card text-ink-soft border border-stone hover:text-ink"
          }`}
        >
          🧪 Amazon Keyword Research Bank ({blueprints.length})
        </button>
      </div>

      {amazonTab === "STRATEGY" && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px] border-collapse">
            <thead className="bg-[#FAF9F6] border-b border-stone text-ink-soft text-[11px] uppercase">
              <tr>
                <th className="py-2.5 px-4">Amazon Targeting Strategy</th>
                <th className="py-2.5 px-3 text-right">Campaigns</th>
                <th className="py-2.5 px-3 text-right">Total Spend</th>
                <th className="py-2.5 px-3 text-right">Impressions</th>
                <th className="py-2.5 px-3 text-right">Ad Sales (GMV)</th>
                <th className="py-2.5 px-3 text-right">ACOS</th>
                <th className="py-2.5 px-4 text-right">ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone">
              {data.amazon.strategyBreakdown.map((st) => (
                <tr key={st.strategy} className="hover:bg-[#FAF9F6]/70">
                  <td className="py-3 px-4 font-semibold text-ink">{st.strategy}</td>
                  <td className="py-3 px-3 text-right font-mono text-ink-soft">{st.campaignsCount}</td>
                  <td className="py-3 px-3 text-right font-serif font-semibold">₹{st.spend.toLocaleString()}</td>
                  <td className="py-3 px-3 text-right font-mono text-ink-soft">{st.impressions.toLocaleString()}</td>
                  <td className="py-3 px-3 text-right font-serif font-semibold text-green">₹{st.sales.toLocaleString()}</td>
                  <td className="py-3 px-3 text-right font-mono">{st.acos != null ? `${st.acos}%` : "—"}</td>
                  <td className="py-3 px-4 text-right font-serif font-bold text-ink">{st.roas != null ? `${st.roas}x` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {amazonTab === "KEYWORDS" && (
        <div className="p-4 space-y-3">
          {data.amazon.keywordsAndSearchTerms.length === 0 ? (
            <div className="bg-[#FEF5E6] border border-[#FF9900]/30 rounded p-4 text-[12.5px] text-ink space-y-3">
              <div className="font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#FF9900]" />
                <span>No Granular Amazon Search Term / Keyword Rows Synced Yet</span>
              </div>
              <p className="m-0 text-ink-soft leading-relaxed">
                Your existing Amazon upload (<code>Campaign_Nov_19_2026.csv</code>) only contained campaign-level summaries without keyword/search-term columns. Export a <strong>Sponsored Products Search Term Report</strong> or <strong>Targeting Report</strong> (.csv / .xlsx) from Amazon Advertising Console and upload it below (or authorize <strong>Amazon Ads API</strong> in Connections for automatic daily keyword &amp; search-term sync).
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="cursor-pointer inline-flex items-center gap-1.5 bg-[#FF9900] hover:bg-[#e58900] text-white text-[11.5px] font-semibold px-3 py-1.5 rounded transition-colors">
                  {isUploadingAmzKw ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                  <span>{isUploadingAmzKw ? "Processing Report..." : "Upload Amazon Search Term / Targeting Report"}</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleAmzKwFileUpload}
                    disabled={isUploadingAmzKw}
                    className="hidden"
                  />
                </label>
                <a
                  href="/api/auth/amazon/connect"
                  className="inline-flex items-center gap-1 bg-card border border-stone hover:border-ink text-ink text-[11.5px] font-semibold px-3 py-1.5 rounded transition-colors"
                >
                  <span>Connect Amazon Ads API</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { k: "ALL", label: `All (${data.amazon.keywordsAndSearchTerms.length})` },
                      { k: "KEYWORD", label: `Targeted Keywords (${data.amazon.targetedKeywords.length})` },
                      { k: "SEARCH_TERM", label: `Customer Search Terms (${data.amazon.searchTerms.length})` },
                      { k: "WASTED", label: `Wasted Spend (${data.amazon.wastedSearchTerms.length})` },
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.k}
                      onClick={() => setAmazonKwSubFilter(sub.k)}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors ${
                        amazonKwSubFilter === sub.k
                          ? "bg-ink text-white border-ink"
                          : "bg-[#FAF9F6] text-ink-soft border-stone hover:text-ink"
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>

                {amzWastedTerms.length > 0 && (
                  <button
                    onClick={() => copyList("amazon_negatives", amzWastedTerms)}
                    className="text-[11px] font-semibold px-2.5 py-1 rounded bg-rust-tint text-rust border border-rust/30 hover:bg-rust hover:text-white transition-colors flex items-center gap-1.5"
                  >
                    {copiedKey === "amazon_negatives" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === "amazon_negatives" ? "Copied Negatives!" : `Copy ${amzWastedTerms.length} Negative Terms`}</span>
                  </button>
                )}
              </div>

              <div className="overflow-x-auto max-h-[380px] overflow-y-auto border border-stone rounded">
                <table className="w-full text-left text-[12px] border-collapse">
                  <thead className="sticky top-0 bg-[#FAF9F6] z-10 border-b border-stone text-ink-soft text-[11px] uppercase">
                    <tr>
                      <th className="py-2.5 px-4">Keyword / Search Term</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Match</th>
                      <th className="py-2.5 px-3">Brand</th>
                      <th className="py-2.5 px-3">Campaign</th>
                      <th className="py-2.5 px-3 text-right">Spend</th>
                      <th className="py-2.5 px-3 text-right">Clicks</th>
                      <th className="py-2.5 px-3 text-right">Orders</th>
                      <th className="py-2.5 px-3 text-right">Sales</th>
                      <th className="py-2.5 px-3 text-right">ACOS</th>
                      <th className="py-2.5 px-3 text-right">ROAS</th>
                      <th className="py-2.5 px-4">Diagnostic</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone">
                    {filteredAmzKws.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="py-8 text-center text-ink-soft">
                          No Amazon keyword or search term rows match the current filter.
                        </td>
                      </tr>
                    ) : (
                      filteredAmzKws.slice(0, 150).map((k) => (
                        <tr key={k.id} className={k.isWasted ? "bg-rust-tint/20" : "hover:bg-[#FAF9F6]/70"}>
                          <td className="py-2.5 px-4 font-semibold text-ink">{k.keywordText}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                k.targetingType === "SEARCH_TERM"
                                  ? "bg-amber-tint text-amber border border-amber/20"
                                  : "bg-slate-tint text-slate border border-slate/20"
                              }`}
                            >
                              {k.targetingType === "SEARCH_TERM" ? "Search Term" : "Keyword"}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[10.5px]">{k.matchType}</td>
                          <td className="py-2.5 px-3 text-ink-soft">{k.brand}</td>
                          <td className="py-2.5 px-3 text-ink-soft max-w-[180px] truncate" title={k.campaignName}>{k.campaignName}</td>
                          <td className="py-2.5 px-3 text-right font-serif font-semibold">₹{k.spend.toLocaleString()}</td>
                          <td className="py-2.5 px-3 text-right font-mono">{k.clicks}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold">{k.orders}</td>
                          <td className="py-2.5 px-3 text-right font-serif font-semibold text-green">₹{k.sales.toLocaleString()}</td>
                          <td className="py-2.5 px-3 text-right font-mono">{k.acos != null ? `${k.acos}%` : "—"}</td>
                          <td className="py-2.5 px-3 text-right font-serif font-bold">{k.roas != null ? `${k.roas}x` : "—"}</td>
                          <td className="py-2.5 px-4">
                            {k.isWasted ? (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-rust-tint text-rust border border-rust/20">
                                {k.wasteReason || "Negative Candidate"}
                              </span>
                            ) : k.orders > 0 && (k.roas ?? 0) >= 3 ? (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-green-tint text-green border border-green/20">
                                Harvest Exact
                              </span>
                            ) : (
                              <span className="text-[10px] text-stone-dark font-mono">{k.status}</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {amazonTab === "RESEARCH" && (
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {blueprints.map((bp) => (
            <div key={`${bp.platform}-${bp.brand}`} className="border border-stone rounded-md p-4 bg-[#FAF9F6] space-y-3">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-[15px] font-bold text-ink">{bp.brand} — Amazon India</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-tint text-amber">SP Exact / Phrase</span>
                  </div>
                  <div className="text-[11.5px] text-ink-soft mt-0.5">{bp.categoryFocus}</div>
                </div>
                <button
                  onClick={() => copyList(`bp-${bp.platform}-${bp.brand}`, [...bp.exactPhraseKeywords, ...bp.longTailAndRegionalKeywords])}
                  className="text-[11px] font-semibold px-2.5 py-1 bg-card border border-stone rounded hover:border-ink flex items-center gap-1"
                >
                  {copiedKey === `bp-${bp.platform}-${bp.brand}` ? <Check className="w-3 h-3 text-green" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === `bp-${bp.platform}-${bp.brand}` ? "Copied" : "Copy KWs"}</span>
                </button>
              </div>

              <div>
                <div className="text-[10.5px] font-bold uppercase text-ink-soft mb-1">High-Converting Buyer Keywords</div>
                <div className="flex flex-wrap gap-1.5">
                  {bp.exactPhraseKeywords.map((kw) => (
                    <span key={kw} className="text-[11px] bg-card border border-stone px-2 py-0.5 rounded font-mono text-ink">
                      {kw}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[10.5px] font-bold uppercase text-ink-soft mb-1">Long-Tail Discovery &amp; SKU Modifiers</div>
                <div className="flex flex-wrap gap-1.5">
                  {bp.longTailAndRegionalKeywords.map((kw) => (
                    <span key={kw} className="text-[11px] bg-green-tint text-green border border-green/20 px-2 py-0.5 rounded">
                      {kw}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[10.5px] font-bold uppercase text-rust">Negative Exact / Phrase Exclusions</span>
                  <button
                    onClick={() => copyList(`neg-${bp.platform}-${bp.brand}`, bp.negativeKeywords)}
                    className="text-[10px] underline text-rust"
                  >
                    {copiedKey === `neg-${bp.platform}-${bp.brand}` ? "Copied!" : "Copy Negatives"}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {bp.negativeKeywords.map((nk) => (
                    <span key={nk} className="text-[10.5px] bg-rust-tint text-rust px-1.5 py-0.5 rounded">
                      -{nk}
                    </span>
                  ))}
                </div>
              </div>

              <div className="text-[11.5px] text-ink-soft pt-2 border-t border-stone">
                <Sparkles className="w-3.5 h-3.5 text-amber inline mr-1" />
                <strong className="text-ink">Strategy:</strong> {bp.biddingAndStructureTip}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
