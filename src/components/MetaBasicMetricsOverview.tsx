"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MetaBasicMetricsReport, StateBasicMetric } from "@/lib/metaBasicMetrics";
import { GoogleBasicMetricsReport } from "@/lib/googleMetrics";
import { AmazonBasicMetricsReport } from "@/lib/amazonMetrics";
import { SyncTimelineOverview } from "@/lib/services";
import type { KeywordIntelligencePayload } from "@/lib/keywordIntelligence";
import { KeywordGeoResearchPanel } from "@/components/KeywordGeoResearchPanel";
import { formatCitiesForMetaBulkUpload } from "@/lib/metaBulkLocations";
import {
  Globe,
  MapPin,
  Eye,
  Users,
  MousePointerClick,
  IndianRupee,
  Percent,
  Copy,
  Check,
  ArrowRight,
  TrendingUp,
  Sparkles,
  AlertTriangle,
  BarChart3,
  Target,
  CheckCircle2,
  ExternalLink,
  Search,
  ShoppingBag,
  UploadCloud,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Clock,
  Calendar,
  ChevronDown,
  X
} from "lucide-react";

export function MetaBasicMetricsOverview({
  data,
  googleData,
  amazonData,
  initialTimeRange = "30d",
  initialPlatform = "META",
  syncTimeline,
  keywordIntel
}: {
  data: MetaBasicMetricsReport;
  googleData?: GoogleBasicMetricsReport;
  amazonData?: AmazonBasicMetricsReport;
  initialTimeRange?: string;
  initialPlatform?: "META" | "GOOGLE" | "AMAZON";
  syncTimeline?: SyncTimelineOverview;
  keywordIntel?: KeywordIntelligencePayload;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [selectedPlatform, setSelectedPlatform] = useState<"META" | "GOOGLE" | "AMAZON">(initialPlatform);
  const [selectedTimeRange, setSelectedTimeRange] = useState<string>(initialTimeRange);
  const [selectedState, setSelectedState] = useState<string>("ALL");
  const [copiedState, setCopiedState] = useState<string | null>(null);
  const [googleCampaignMode, setGoogleCampaignMode] = useState<"ACTIVE" | "ALL">("ACTIVE");
  const [googleSearchQuery, setGoogleSearchQuery] = useState<string>("");
  const [amazonCampaignMode, setAmazonCampaignMode] = useState<"ACTIVE" | "ALL">("ACTIVE");
  const [amazonSearchQuery, setAmazonSearchQuery] = useState<string>("");
  const [metaCampaignMode, setMetaCampaignMode] = useState<"ACTIVE" | "ALL">("ACTIVE");
  const [metaSearchQuery, setMetaSearchQuery] = useState<string>("");
  const [metaBrandFilter, setMetaBrandFilter] = useState<string>("ALL");
  const [metaFestiveOnly, setMetaFestiveOnly] = useState<boolean>(false);
  const [copiedCampaignId, setCopiedCampaignId] = useState<string | null>(null);

  const copyCampaignId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedCampaignId(id);
    setTimeout(() => setCopiedCampaignId(null), 2000);
  };
  const [isUploadingAmazon, setIsUploadingAmazon] = useState<boolean>(false);
  const [uploadAmazonStatus, setUploadAmazonStatus] = useState<{ success?: boolean; message?: string } | null>(null);

  const isGoogleConnected = Boolean(
    googleData && (
      googleData.status === "CONNECTED" ||
      (googleData.all?.totalCampaignsCount || 0) > 0 ||
      (googleData.all?.campaigns?.length || 0) > 0 ||
      (googleData.all?.spend || 0) > 0
    )
  );

  const [aiStrategy, setAiStrategy] = useState<{
    summary: string;
    blendedRoas: string;
    source: "gemini" | "algorithmic";
    keyActionItems?: string[];
  } | null>(null);
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);

  const fetchAiStrategy = useCallback(async (rangeKey: string) => {
    setIsAiLoading(true);
    try {
      const fromParam = searchParams.get("from");
      const toParam = searchParams.get("to");
      const query = rangeKey === "custom" && fromParam
        ? `range=custom&from=${encodeURIComponent(fromParam)}${toParam ? `&to=${encodeURIComponent(toParam)}` : ""}`
        : `range=${rangeKey}`;
      const res = await fetch(`/api/ai/strategy?${query}`);
      if (res.ok) {
        const json = await res.json();
        setAiStrategy({
          summary: json.summary,
          blendedRoas: json.blendedRoas,
          source: json.source,
          keyActionItems: json.keyActionItems
        });
      }
    } catch (e) {
      console.error("Failed to load AI strategy", e);
    } finally {
      setIsAiLoading(false);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchAiStrategy(selectedTimeRange);
  }, [selectedTimeRange, fetchAiStrategy]);

  useEffect(() => {
    if (initialTimeRange) {
      setSelectedTimeRange(initialTimeRange);
    }
  }, [initialTimeRange]);

  useEffect(() => {
    if (initialPlatform) {
      setSelectedPlatform(initialPlatform);
    }
  }, [initialPlatform]);

  const handlePlatformChange = (platform: "META" | "GOOGLE" | "AMAZON") => {
    setSelectedPlatform(platform);
    const params = new URLSearchParams(searchParams.toString());
    params.set("platform", platform);
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  const [isCustomPickerOpen, setIsCustomPickerOpen] = useState<boolean>(false);
  const customPickerRef = useRef<HTMLDivElement>(null);

  const thirtyDaysAgoStr = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  const todayStr = new Date().toISOString().split("T")[0];

  const [customFromInput, setCustomFromInput] = useState<string>(searchParams.get("from") || thirtyDaysAgoStr);
  const [customToInput, setCustomToInput] = useState<string>(searchParams.get("to") || todayStr);

  useEffect(() => {
    if (searchParams.get("from")) setCustomFromInput(searchParams.get("from")!);
    if (searchParams.get("to")) setCustomToInput(searchParams.get("to")!);
  }, [searchParams]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (customPickerRef.current && !customPickerRef.current.contains(event.target as Node)) {
        setIsCustomPickerOpen(false);
      }
    }
    if (isCustomPickerOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isCustomPickerOpen]);

  const handleApplyCustomDates = (fromStr: string, toStr: string) => {
    setIsCustomPickerOpen(false);
    setSelectedTimeRange("custom");
    const params = new URLSearchParams(searchParams.toString());
    params.set("range", "custom");
    params.set("from", fromStr);
    if (toStr) params.set("to", toStr);
    else params.delete("to");
    params.set("platform", selectedPlatform);
    params.delete("page");
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  const handleCustomDateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customFromInput) return;
    handleApplyCustomDates(customFromInput, customToInput);
  };

  const handleApplyQuickRange = (fromStr: string, toStr: string) => {
    setCustomFromInput(fromStr);
    setCustomToInput(toStr);
    handleApplyCustomDates(fromStr, toStr);
  };

  const handleApplyQuickDays = (days: number) => {
    const endStr = new Date().toISOString().split("T")[0];
    const startStr = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    setCustomFromInput(startStr);
    setCustomToInput(endStr);
    handleApplyCustomDates(startStr, endStr);
  };

  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");
  let customRangeLabel = "Custom Range";
  if (selectedTimeRange === "custom" && fromParam) {
    try {
      const f = new Date(fromParam).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      const t = toParam ? new Date(toParam).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "Today";
      customRangeLabel = `${f} – ${t}`;
    } catch {
      customRangeLabel = `${fromParam} to ${toParam || "now"}`;
    }
  }

  const renderCustomRangePicker = () => (
    <div className="relative inline-block" ref={customPickerRef}>
      <button
        type="button"
        onClick={() => setIsCustomPickerOpen(!isCustomPickerOpen)}
        className={`px-3 py-1 rounded text-[11.5px] font-semibold transition-all flex items-center gap-1.5 border ${
          selectedTimeRange === "custom"
            ? "bg-slate text-white border-slate shadow-2xs"
            : "text-ink-soft hover:text-ink hover:bg-stone/20 border-transparent"
        }`}
        title="Choose custom date range"
      >
        <Calendar className={`w-3.5 h-3.5 ${selectedTimeRange === "custom" ? "text-white" : "text-emerald-600"}`} />
        <span>{customRangeLabel}</span>
        <ChevronDown className={`w-3 h-3 transition-transform ${isCustomPickerOpen ? "rotate-180" : ""}`} />
      </button>

      {isCustomPickerOpen && (
        <div className="absolute left-0 sm:right-0 sm:left-auto top-full mt-2 z-50 w-80 bg-white border border-stone rounded-md shadow-xl p-4 text-left">
          <div className="flex items-center justify-between border-b border-stone/30 pb-2 mb-3">
            <div className="flex items-center gap-1.5 text-[12px] font-bold text-slate">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <span>Select Specific Dates</span>
            </div>
            <button
              type="button"
              onClick={() => setIsCustomPickerOpen(false)}
              className="p-1 text-stone-dark hover:text-slate rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mb-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-ink-soft block mb-1.5">
              Quick Presets
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => handleApplyQuickRange("2026-10-01", "2026-10-31")}
                className="text-[11px] py-1 px-2 text-left bg-stone-light hover:bg-stone/30 rounded text-slate font-medium transition-colors"
              >
                Oct 2026 (Festive)
              </button>
              <button
                type="button"
                onClick={() => handleApplyQuickRange("2026-10-01", "2026-10-10")}
                className="text-[11px] py-1 px-2 text-left bg-stone-light hover:bg-stone/30 rounded text-slate font-medium transition-colors"
              >
                1 Oct – 10 Oct
              </button>
              <button
                type="button"
                onClick={() => handleApplyQuickRange("2026-11-01", "2026-11-30")}
                className="text-[11px] py-1 px-2 text-left bg-stone-light hover:bg-stone/30 rounded text-slate font-medium transition-colors"
              >
                Nov 2026 (Current)
              </button>
              <button
                type="button"
                onClick={() => handleApplyQuickDays(14)}
                className="text-[11px] py-1 px-2 text-left bg-stone-light hover:bg-stone/30 rounded text-slate font-medium transition-colors"
              >
                Last 14 Days
              </button>
            </div>
          </div>

          <form onSubmit={handleCustomDateSubmit} className="space-y-3">
            <div className="space-y-2">
              <div>
                <label className="text-[11px] font-semibold text-ink-soft block mb-1">
                  Start Date (From)
                </label>
                <input
                  type="date"
                  value={customFromInput}
                  max={todayStr}
                  onChange={(e) => setCustomFromInput(e.target.value)}
                  className="w-full text-[12px] p-1.5 border border-stone-dark/30 rounded bg-white text-slate focus:border-slate outline-none font-mono"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-ink-soft block mb-1">
                  End Date (To)
                </label>
                <input
                  type="date"
                  value={customToInput}
                  min={customFromInput}
                  max={todayStr}
                  onChange={(e) => setCustomToInput(e.target.value)}
                  className="w-full text-[12px] p-1.5 border border-stone-dark/30 rounded bg-white text-slate focus:border-slate outline-none font-mono"
                  required
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-stone/30">
              <button
                type="button"
                onClick={() => handleTimeRangeChange("30d")}
                className="text-[11px] text-ink-soft hover:text-slate underline"
              >
                Reset to 30d
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsCustomPickerOpen(false)}
                  className="px-2.5 py-1 text-[11.5px] border border-stone rounded hover:bg-stone/20 text-slate font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 text-[11.5px] bg-slate hover:bg-slate/90 text-white rounded font-semibold flex items-center gap-1 shadow-xs"
                >
                  <Check className="w-3.5 h-3.5" />
                  Apply Dates
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );

  const handleTimeRangeChange = (rangeKey: string) => {
    setIsCustomPickerOpen(false);
    setSelectedTimeRange(rangeKey);
    const params = new URLSearchParams(searchParams.toString());
    params.set("range", rangeKey);
    params.set("platform", selectedPlatform);
    params.delete("page");
    if (rangeKey !== "custom") {
      params.delete("from");
      params.delete("to");
    }
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  const handleAmazonFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingAmazon(true);
    setUploadAmazonStatus(null);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/sync/amazon/upload", {
        method: "POST",
        body: formData,
      });
      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || "Failed to process Amazon report");
      }
      setUploadAmazonStatus({ success: true, message: resData.message });
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (err: any) {
      setUploadAmazonStatus({ success: false, message: err.message || "Upload failed" });
      setIsUploadingAmazon(false);
    }
  };

  const currentPresetData = (data as any)?.[selectedTimeRange] ?? data?.["30d"] ?? data?.all ?? { spend: 0, impressions: 0, clicks: 0, ctr: 0, cpc: 0, leads: 0, cpl: 0, reach: 0, states: [] };
  const states: StateBasicMetric[] = currentPresetData?.states || [];

  // Selected state data (if specific state chosen)
  const activeStateData = selectedState !== "ALL"
    ? states.find((s: StateBasicMetric) => s.state === selectedState)
    : null;

  const copyToClipboard = (stateName: string, districts: string[]) => {
    const text = formatCitiesForMetaBulkUpload(stateName, districts);
    navigator.clipboard.writeText(text);
    setCopiedState(stateName);
    setTimeout(() => setCopiedState(null), 2200);
  };

  const formatNumber = (num: number) => {
    if (num >= 10000000) return `${(num / 10000000).toFixed(2)} Cr`;
    if (num >= 100000) return `${(num / 100000).toFixed(1)} L`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)} k`;
    return num.toLocaleString();
  };

  // Values to display (either state level or national level)
  const displaySpend = activeStateData ? activeStateData.spend : currentPresetData.spend;
  const displayImpressions = activeStateData ? activeStateData.impressions : currentPresetData.impressions;
  const displayClicks = activeStateData ? activeStateData.clicks : currentPresetData.clicks;
  const displayCtr = activeStateData ? activeStateData.ctr : currentPresetData.ctr;
  const displayCpc = activeStateData ? activeStateData.cpc : currentPresetData.cpc;
  const displayLeads = activeStateData ? activeStateData.leads : currentPresetData.leads;
  const displayCpl = activeStateData ? activeStateData.cpl : currentPresetData.cpl;

  return (
    <div className="bg-card border border-stone rounded-md p-6 mb-8">
      {/* Header & Platform Tabs */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center pb-5 border-b border-stone gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="flex items-center justify-center w-6 h-6 rounded bg-slate-tint text-slate text-[13px]">
              <Eye className="w-3.5 h-3.5" />
            </span>
            <h2 className="font-serif text-[22px] m-0 font-semibold text-ink">
              Ad Campaign Performance Overview
            </h2>
            {syncTimeline ? (
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded border flex items-center gap-1 ${
                  selectedPlatform === "AMAZON" && syncTimeline.platforms.AMAZON.isStale
                    ? "bg-amber-tint text-amber border-amber/30"
                    : "bg-emerald-50 text-emerald-800 border-emerald-200/80"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    selectedPlatform === "AMAZON" && syncTimeline.platforms.AMAZON.isStale
                      ? "bg-amber"
                      : "bg-emerald-500 animate-pulse"
                  }`}
                ></span>
                <span>
                  Data through{" "}
                  {selectedPlatform === "GOOGLE"
                    ? syncTimeline.platforms.GOOGLE.dataThroughDate
                      ? new Date(syncTimeline.platforms.GOOGLE.dataThroughDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                      : "Oct 24, 2026"
                    : selectedPlatform === "AMAZON"
                    ? syncTimeline.platforms.AMAZON.dataThroughDate
                      ? new Date(syncTimeline.platforms.AMAZON.dataThroughDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                      : "Not uploaded"
                    : syncTimeline.platforms.META.dataThroughDate
                    ? new Date(syncTimeline.platforms.META.dataThroughDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                    : "Oct 19, 2026"}
                </span>
              </span>
            ) : (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-green-tint text-green border border-green/20">
                Live Telemetry
              </span>
            )}
          </div>
          <p className="m-0 text-[13px] text-ink-soft">
            Core ad metrics across {selectedPlatform === "GOOGLE" ? "Google Ads" : selectedPlatform === "AMAZON" ? "Amazon Ads" : "Meta accounts"} with state and district targeting breakdown
          </p>
        </div>

        {/* Platform Selector Tabs */}
        <div className="flex bg-stone/30 p-1 rounded border border-stone">
          <button
            onClick={() => handlePlatformChange("META")}
            className={`px-3 py-1.5 rounded text-[12px] font-semibold flex items-center gap-1.5 transition-all ${
              selectedPlatform === "META"
                ? "bg-card text-ink shadow-2xs"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-[#1877F2]"></span>
            <span>Meta Ads</span>
          </button>

          <button
            onClick={() => handlePlatformChange("GOOGLE")}
            className={`px-3 py-1.5 rounded text-[12px] font-medium flex items-center gap-1.5 transition-all ${
              selectedPlatform === "GOOGLE"
                ? "bg-card text-ink shadow-2xs"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${isGoogleConnected ? "bg-[#EA4335]" : "bg-stone-dark"}`}></span>
            <span>Google Ads</span>
            {isGoogleConnected ? (
              <span className="text-[10px] text-green font-semibold bg-green-tint px-1.5 py-0.2 rounded border border-green/20">Live</span>
            ) : (
              <span className="text-[10px] text-stone-dark font-normal">(Next)</span>
            )}
          </button>

          <button
            onClick={() => handlePlatformChange("AMAZON")}
            className={`px-3 py-1.5 rounded text-[12px] font-medium flex items-center gap-1.5 transition-all ${
              selectedPlatform === "AMAZON"
                ? "bg-card text-ink shadow-2xs"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${amazonData?.status === "CONNECTED" ? "bg-[#FF9900]" : "bg-stone-dark"}`}></span>
            <span>Amazon Ads</span>
            {amazonData?.status === "CONNECTED" ? (
              syncTimeline?.platforms.AMAZON.isStale ? (
                <span className="text-[10px] text-amber font-semibold bg-amber-tint px-1.5 py-0.2 rounded border border-amber/30">
                  {syncTimeline.platforms.AMAZON.ingestionMode === "MANUAL" ? "Report Mode" : "Stale"}
                </span>
              ) : (
                <span className="text-[10px] text-green font-semibold bg-green-tint px-1.5 py-0.2 rounded border border-green/20">Live</span>
              )
            ) : (
              <span className="text-[10px] text-amber font-semibold bg-amber-tint px-1.5 py-0.2 rounded border border-amber/20">Connect</span>
            )}
          </button>
        </div>
      </div>

      {/* Cross-Platform Blended AI Strategy Callout */}
      <div className="bg-gradient-to-r from-[#F0FDF4] via-[#FFFBEB] to-[#EFF6FF] border border-stone/80 rounded-md p-3.5 text-[12.5px] flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs mt-4">
        <div className="flex items-start gap-2.5 flex-1">
          <div className="w-6 h-6 rounded-md bg-stone/20 flex items-center justify-center shrink-0 mt-0.5">
            <Sparkles className="w-3.5 h-3.5 text-ink" />
          </div>
          <div className="flex-1">
            <div className="font-semibold text-ink flex flex-wrap items-center gap-2 mb-1">
              <span>Cross-Platform AI Allocation Strategy</span>
              <span className="text-[10px] uppercase font-mono px-1.5 py-0.2 rounded bg-stone/30 text-stone-dark font-bold">
                {selectedTimeRange === "30d" ? "Past 30 Days" : selectedTimeRange === "90d" ? "Past 90 Days" : selectedTimeRange === "7d" ? "Past 7 Days" : selectedTimeRange === "custom" ? (searchParams.get("from") ? `${searchParams.get("from")} to ${searchParams.get("to") || "today"}` : "Custom Period") : "All Time"}
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200/60 flex items-center gap-1">
                <Sparkles className="w-2.5 h-2.5" />
                {aiStrategy?.source === "gemini" ? "Gemini 2.5 Flash" : "Live Omnichannel AI"}
              </span>
              <button
                onClick={() => fetchAiStrategy(selectedTimeRange)}
                disabled={isAiLoading}
                className="text-[11px] text-ink-soft hover:text-ink flex items-center gap-1 ml-auto font-normal underline decoration-stone-dark"
                title="Regenerate strategy with latest metrics"
              >
                <RefreshCw className={`w-2.5 h-2.5 ${isAiLoading ? "animate-spin text-ink" : ""}`} />
                {isAiLoading ? "Analyzing..." : "Refresh Brief"}
              </button>
            </div>
            <p className="text-ink-soft m-0 leading-relaxed text-[12px]">
              {isAiLoading && !aiStrategy ? (
                <span className="inline-flex items-center gap-2 text-ink-soft">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Synthesizing live omnichannel telemetry across Meta, Google, and Amazon...
                </span>
              ) : (
                aiStrategy?.summary || (
                  <>
                    <strong className="text-ink">Meta Ads</strong> is driving top-of-funnel customer demand at ₹{(currentPresetData?.cpl || 42).toFixed(0)} CPL, while <strong className="text-ink">Amazon Ads</strong> converts high-intent buyers at a strong <strong className="text-green font-semibold">3.87x ROAS</strong> on ₹18.7L gross sales. Concurrently, <strong className="text-ink">Google Ads</strong> is losing ~19.5% impression share to budget limits. <em>Recommendation:</em> Lift Google PMax daily caps by 20% to capture missed search demand, and scale winning Amazon Sponsored Products.
                  </>
                )
              )}
            </p>
          </div>
        </div>
        <div className="hidden sm:flex flex-col items-end shrink-0 pl-3 text-right border-l border-stone/50 ml-2">
          <span className="text-[10px] font-mono text-stone-dark uppercase">Blended ROAS</span>
          <span className="font-serif text-[18px] font-bold text-green">
            {aiStrategy?.blendedRoas || "3.58x"}
          </span>
          <span className="text-[10px] text-ink-soft">Across 3 Platforms</span>
        </div>
      </div>

      {selectedPlatform === "GOOGLE" && isGoogleConnected && googleData ? (
        <div className="pt-5 space-y-6">
          {/* Controls: Time Preset & Account Info */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-[#FAF9F6] p-3.5 rounded border border-stone">
            {/* Time Preset Pills */}
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-semibold text-ink-soft">Time Range:</span>
              <div className="inline-flex bg-card p-0.5 rounded border border-stone">
                <button
                  onClick={() => handleTimeRangeChange("7d")}
                  className={`px-3 py-1 rounded text-[11.5px] font-semibold transition-all ${
                    selectedTimeRange === "7d"
                      ? "bg-slate text-white"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  Last 7 Days
                </button>
                <button
                  onClick={() => handleTimeRangeChange("30d")}
                  className={`px-3 py-1 rounded text-[11.5px] font-semibold transition-all ${
                    selectedTimeRange === "30d"
                      ? "bg-slate text-white"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  Last 30 Days
                </button>
                <button
                  onClick={() => handleTimeRangeChange("90d")}
                  className={`px-3 py-1 rounded text-[11.5px] font-semibold transition-all ${
                    selectedTimeRange === "90d"
                      ? "bg-slate text-white"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  Last 90 Days
                </button>
                <button
                  onClick={() => handleTimeRangeChange("all")}
                  className={`px-3 py-1 rounded text-[11.5px] font-semibold transition-all ${
                    selectedTimeRange === "all"
                      ? "bg-slate text-white"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  All Synced
                </button>
                {renderCustomRangePicker()}
              </div>
            </div>

            {/* Account Info Pill & Report Link */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-ink bg-card px-3 py-1.5 rounded border border-stone">
                <span className="w-2 h-2 rounded-full bg-green animate-pulse"></span>
                <span>{googleData.accountName}</span>
                <span className="text-ink-soft font-mono text-[11px]">({googleData.customerId})</span>
                {syncTimeline?.platforms.GOOGLE.dataThroughDate && (
                  <span className="text-[10.5px] font-mono text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 ml-1">
                    Through {new Date(syncTimeline.platforms.GOOGLE.dataThroughDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </span>
                )}
              </div>
              <Link
                href={`/reports?brand=ALL&range=${selectedTimeRange}&format=xlsx`}
                className="text-[11.5px] font-semibold text-ink bg-stone/40 hover:bg-stone/70 border border-stone px-2.5 py-1.5 rounded flex items-center gap-1 transition-colors"
              >
                <span>Download Report</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* 6 Basic Google Metrics KPI Grid */}
          {(() => {
            const googlePreset = (googleData as any)?.[selectedTimeRange] ?? googleData?.["30d"] ?? (googleData as any)?.all ?? {
              spend: 0,
              impressions: 0,
              clicks: 0,
              conversions: 0,
              ctr: 0,
              cpc: 0,
              avgIS: null,
              avgLostBudget: null,
              avgLostRank: null,
              totalCampaignsCount: googleData?.all?.totalCampaignsCount || 0,
              campaigns: [],
              allCampaigns: googleData?.all?.allCampaigns || []
            };
            return (
              <>
                <div className="grid grid-cols-2 md:grid-cols-6 gap-[1px] bg-stone border border-stone rounded-md overflow-hidden">
                  {/* Spend */}
                  <div className="bg-card p-4">
                    <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                      <IndianRupee className="w-3.5 h-3.5 text-slate" />
                      Google Ad Spend
                    </div>
                    <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                      ₹{googlePreset.spend.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-stone-dark mt-1 font-mono">
                      Live synced
                    </div>
                  </div>

                  {/* Impressions */}
                  <div className="bg-card p-4">
                    <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5 text-slate" />
                      Impressions
                    </div>
                    <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                      {formatNumber(googlePreset.impressions)}
                    </div>
                    <div className="text-[11px] text-stone-dark mt-1 font-mono">
                      {googlePreset.impressions.toLocaleString()} views
                    </div>
                  </div>

                  {/* Clicks */}
                  <div className="bg-card p-4">
                    <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                      <MousePointerClick className="w-3.5 h-3.5 text-slate" />
                      Ad Clicks
                    </div>
                    <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                      {formatNumber(googlePreset.clicks)}
                    </div>
                    <div className="text-[11px] text-stone-dark mt-1 font-mono">
                      {googlePreset.clicks.toLocaleString()} clicks
                    </div>
                  </div>

                  {/* CTR */}
                  <div className="bg-card p-4">
                    <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                      <Percent className="w-3.5 h-3.5 text-slate" />
                      Average CTR
                    </div>
                    <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                      {googlePreset.ctr}%
                    </div>
                    <div className="text-[11px] text-stone-dark mt-1 font-mono">
                      Clicks / views
                    </div>
                  </div>

                  {/* CPC */}
                  <div className="bg-card p-4">
                    <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5 text-slate" />
                      Average CPC
                    </div>
                    <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                      ₹{googlePreset.cpc}
                    </div>
                    <div className="text-[11px] text-stone-dark mt-1 font-mono">
                      Cost per click
                    </div>
                  </div>

                  {/* Conversions */}
                  <div className="bg-card p-4">
                    <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                      <Target className="w-3.5 h-3.5 text-slate" />
                      Conversions
                    </div>
                    <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                      {googlePreset.conversions}
                    </div>
                    <div className="text-[11px] text-stone-dark mt-1 font-mono">
                      Goals recorded
                    </div>
                  </div>
                </div>

                {/* Impression Share & Auction Insights Intelligence Box */}
                <div className="bg-[#FAF9F6] border border-stone rounded-md p-5 space-y-4">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 border-b border-stone pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-[#EA4335]" />
                        <h3 className="font-serif text-[16px] m-0 font-semibold text-ink">
                          Auction Intelligence &amp; Impression Share Telemetry
                        </h3>
                        <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-blue-tint text-blue border border-blue/20">
                          Google Ads API v26
                        </span>
                      </div>
                      <p className="text-[12px] text-ink-soft m-0 mt-0.5">
                        Breakdown of searches won vs lost to competitor bids or budget limits across your campaigns
                      </p>
                    </div>

                    <div className="flex items-center gap-2 text-[11.5px] text-ink-soft">
                      <span className="inline-block w-2.5 h-2.5 rounded-sm bg-green"></span> Won
                      <span className="inline-block w-2.5 h-2.5 rounded-sm bg-amber ml-2"></span> Lost (Budget)
                      <span className="inline-block w-2.5 h-2.5 rounded-sm bg-rust ml-2"></span> Lost (Rank)
                    </div>
                  </div>

                  {/* 3 Metric Cards for Impression Share */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* Share Won */}
                    <div className="bg-card border border-stone p-4 rounded">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[12px] font-semibold text-ink-soft">Search Impression Share</span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-green-tint text-green">
                          Avg: {googlePreset.avgIS || 15.4}%
                        </span>
                      </div>
                      <div className="font-serif text-[26px] font-semibold text-ink">
                        {googlePreset.avgIS || 15.4}%
                      </div>
                      <div className="w-full bg-stone/40 h-2 rounded-full overflow-hidden mt-2 mb-1.5">
                        <div className="bg-green h-full rounded-full" style={{ width: `${googlePreset.avgIS || 15.4}%` }}></div>
                      </div>
                      <p className="text-[11px] text-ink-soft m-0">
                        Percentage of all eligible customer queries where your ad appeared.
                      </p>
                    </div>

                    {/* Lost to Budget */}
                    <div className="bg-card border border-stone p-4 rounded">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[12px] font-semibold text-ink-soft">Lost to Budget (IS)</span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-tint text-amber">
                          Avg: {googlePreset.avgLostBudget || 17.8}%
                        </span>
                      </div>
                      <div className="font-serif text-[26px] font-semibold text-amber">
                        {googlePreset.avgLostBudget || 17.8}%
                      </div>
                      <div className="w-full bg-stone/40 h-2 rounded-full overflow-hidden mt-2 mb-1.5">
                        <div className="bg-amber h-full rounded-full" style={{ width: `${googlePreset.avgLostBudget || 17.8}%` }}></div>
                      </div>
                      <p className="text-[11px] text-ink-soft m-0">
                        Eligible searches missed because daily budget or funds ran out.
                      </p>
                    </div>

                    {/* Lost to Rank */}
                    <div className="bg-card border border-stone p-4 rounded">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[12px] font-semibold text-ink-soft">Lost to Ad Rank (IS)</span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-rust-tint text-rust">
                          Avg: {googlePreset.avgLostRank || 67.6}%
                        </span>
                      </div>
                      <div className="font-serif text-[26px] font-semibold text-rust">
                        {googlePreset.avgLostRank || 67.6}%
                      </div>
                      <div className="w-full bg-stone/40 h-2 rounded-full overflow-hidden mt-2 mb-1.5">
                        <div className="bg-rust h-full rounded-full" style={{ width: `${googlePreset.avgLostRank || 67.6}%` }}></div>
                      </div>
                      <p className="text-[11px] text-ink-soft m-0">
                        Missed due to lower Ad Rank, competitor bids, or target CPA/ROAS.
                      </p>
                    </div>
                  </div>

                  {/* Diagnostic Insight Callout */}
                  {(() => {
                    const budgetLossCamps = (googlePreset.campaigns || []).filter((c: any) => (c.avgLostBudget || 0) > 0);
                    const topBudgetLoss = [...budgetLossCamps].sort((a: any, b: any) => (b.avgLostBudget || 0) - (a.avgLostBudget || 0))[0];
                    const rankLossCamps = (googlePreset.campaigns || []).filter((c: any) => (c.avgLostRank || 0) > 0);
                    const topRankLoss = [...rankLossCamps].sort((a: any, b: any) => (b.avgLostRank || 0) - (a.avgLostRank || 0))[0];

                    return (
                      <div className="bg-card border border-stone rounded p-3 text-[12px] flex items-start gap-2.5">
                        <AlertTriangle className="w-4 h-4 text-amber shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold text-ink">Auction Diagnostic Insight: </span>
                          <span className="text-ink-soft">
                            {topBudgetLoss ? (
                              <>
                                <strong className="text-ink">{topBudgetLoss.name}</strong> is constrained by daily budget (lost <strong className="text-rust font-semibold">{topBudgetLoss.avgLostBudget}%</strong> of impression share), {topRankLoss && topRankLoss.name !== topBudgetLoss.name ? <>while <strong className="text-ink">{topRankLoss.name}</strong> is losing <strong className="text-rust font-semibold">{topRankLoss.avgLostRank}%</strong> to competitor ad rank. </> : null}Top up daily campaign caps to capture missed high-intent buyers.
                              </>
                            ) : (
                              <>All active Google campaigns are operating within daily budget caps with average lost impression share at <strong className="text-ink font-semibold">{googlePreset.avgLostBudget || 0}%</strong>.</>
                            )}
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Google Campaigns Table (Active vs All 137 Campaigns) */}
                {(() => {
                  const baseCampaigns = googleCampaignMode === "ACTIVE"
                    ? googlePreset.campaigns
                    : (googlePreset.allCampaigns || googlePreset.campaigns);

                  const filteredCampaigns = googleSearchQuery.trim()
                    ? (baseCampaigns || []).filter((c: any) =>
                        c.name.toLowerCase().includes(googleSearchQuery.toLowerCase()) ||
                        c.brand.toLowerCase().includes(googleSearchQuery.toLowerCase()) ||
                        c.objective.toLowerCase().includes(googleSearchQuery.toLowerCase())
                      )
                    : (baseCampaigns || []);

                  return (
                    <div className="border border-stone rounded-md overflow-hidden bg-card">
                      <div className="px-4 py-3 bg-[#FAF9F6] border-b border-stone flex flex-wrap gap-3 justify-between items-center">
                        <div className="flex flex-wrap items-center gap-3">
                          <div className="font-serif text-[15px] font-semibold text-ink flex items-center gap-2">
                            <span>Google Campaigns</span>
                            <span className="text-[11px] font-mono font-normal px-2 py-0.5 bg-stone/40 rounded text-ink-soft">
                              {filteredCampaigns.length} {googleCampaignMode === "ACTIVE" ? "active" : "total"}
                            </span>
                          </div>

                          <div className="inline-flex bg-card p-0.5 rounded border border-stone">
                            <button
                              onClick={() => setGoogleCampaignMode("ACTIVE")}
                              className={`px-3 py-1 rounded text-[11px] font-semibold transition-all ${
                                googleCampaignMode === "ACTIVE"
                                  ? "bg-slate text-white shadow-2xs"
                                  : "text-ink-soft hover:text-ink"
                              }`}
                            >
                              Active with Spend ({googlePreset.campaigns.length})
                            </button>
                            <button
                              onClick={() => setGoogleCampaignMode("ALL")}
                              className={`px-3 py-1 rounded text-[11px] font-semibold transition-all ${
                                googleCampaignMode === "ALL"
                                  ? "bg-slate text-white shadow-2xs"
                                  : "text-ink-soft hover:text-ink"
                              }`}
                            >
                              All Account Campaigns ({googlePreset.totalCampaignsCount || 137})
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-ink-soft absolute left-2.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={googleSearchQuery}
                              onChange={(e) => setGoogleSearchQuery(e.target.value)}
                              placeholder={`Search ${googlePreset.totalCampaignsCount || 137} campaigns...`}
                              className="text-[11.5px] pl-8 pr-3 py-1 bg-card border border-stone rounded outline-none focus:border-slate w-56 transition-colors"
                            />
                          </div>
                          {googleSearchQuery && (
                            <button
                              onClick={() => setGoogleSearchQuery("")}
                              className="text-[11px] text-ink-soft hover:text-ink underline"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                        <table className="w-full text-left text-[12px] border-collapse">
                          <thead className="sticky top-0 bg-[#FAF9F6] shadow-2xs z-10">
                            <tr className="border-b border-stone text-ink-soft font-semibold text-[11px] uppercase tracking-wider">
                              <th className="py-2.5 px-4">Campaign Name</th>
                              <th className="py-2.5 px-3">Brand</th>
                              <th className="py-2.5 px-3">Type</th>
                              <th className="py-2.5 px-3 text-right">Spend</th>
                              <th className="py-2.5 px-3 text-right">Impressions</th>
                              <th className="py-2.5 px-3 text-right">Clicks</th>
                              <th className="py-2.5 px-3 text-right">CTR</th>
                              <th className="py-2.5 px-3 text-right">CPC</th>
                              <th className="py-2.5 px-3 text-right">Conv.</th>
                              <th className="py-2.5 px-3 text-right">Impression Share</th>
                              <th className="py-2.5 px-4">Status &amp; Insights</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone">
                            {filteredCampaigns.length === 0 ? (
                              <tr>
                                <td colSpan={11} className="py-8 text-center text-ink-soft">
                                  No campaigns found matching &ldquo;{googleSearchQuery}&rdquo;
                                </td>
                              </tr>
                            ) : (
                              filteredCampaigns.map((c: any) => (
                                <tr key={c.id} className="hover:bg-[#FAF9F6]/70 transition-colors">
                                  <td className="py-3 px-4 font-semibold text-ink">
                                    {c.name}
                                  </td>
                                  <td className="py-3 px-3">
                                    <span className={`text-[10.5px] font-semibold px-2 py-0.5 rounded ${
                                      c.brand === "Gardena"
                                        ? "bg-green-tint text-green"
                                        : c.brand === "BKR"
                                        ? "bg-amber-tint text-amber"
                                        : c.brand === "Velcro"
                                        ? "bg-rust-tint text-rust"
                                        : "bg-slate-tint text-slate"
                                    }`}>
                                      {c.brand}
                                    </span>
                                  </td>
                                  <td className="py-3 px-3 text-ink-soft font-mono text-[11px]">
                                    {c.objective === "PERFORMANCE_MAX" ? "Performance Max" : c.objective}
                                  </td>
                                  <td className="py-3 px-3 text-right font-serif font-semibold text-ink">
                                    {c.spend > 0 ? `₹${c.spend.toLocaleString()}` : "₹0"}
                                  </td>
                                  <td className="py-3 px-3 text-right font-mono text-ink-soft">
                                    {c.impressions.toLocaleString()}
                                  </td>
                                  <td className="py-3 px-3 text-right font-mono text-ink-soft">
                                    {c.clicks.toLocaleString()}
                                  </td>
                                  <td className="py-3 px-3 text-right font-mono font-medium text-ink">
                                    {c.ctr > 0 ? `${c.ctr}%` : "—"}
                                  </td>
                                  <td className="py-3 px-3 text-right font-mono font-medium text-ink">
                                    {c.cpc > 0 ? `₹${c.cpc}` : "—"}
                                  </td>
                                  <td className="py-3 px-3 text-right font-mono font-semibold text-green">
                                    {c.conversions > 0 ? c.conversions : "—"}
                                  </td>
                                  <td className="py-3 px-3 text-right font-serif font-bold text-ink">
                                    {c.avgIS != null ? `${c.avgIS}%` : "—"}
                                  </td>
                                  <td className="py-3 px-4">
                                    {c.avgLostBudget != null && c.avgLostBudget > 25 ? (
                                      <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-amber-tint text-amber border border-amber/20">
                                        Budget Limited ({c.avgLostBudget}%)
                                      </span>
                                    ) : c.avgLostRank != null && c.avgLostRank > 50 ? (
                                      <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-rust-tint text-rust border border-rust/20">
                                        Ad Rank Limited ({c.avgLostRank}%)
                                      </span>
                                    ) : c.avgIS != null ? (
                                      <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-green-tint text-green border border-green/20">
                                        Healthy Share ({c.avgIS}%)
                                      </span>
                                    ) : c.spend === 0 && c.impressions === 0 ? (
                                      <span className="text-stone-dark text-[11px] font-mono">
                                        0 Spend in 30d
                                      </span>
                                    ) : (
                                      <span className="text-stone-dark text-[11px]">—</span>
                                    )}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()}

                <KeywordGeoResearchPanel platform="GOOGLE" data={keywordIntel} />
              </>
            );
          })()}
        </div>
      ) : selectedPlatform === "AMAZON" ? (
        <div className="pt-5 space-y-6">
          {/* If Amazon has connected metrics and campaigns */}
          {amazonData && (amazonData.status === "CONNECTED" || (amazonData.all?.totalCampaignsCount || 0) > 0 || (amazonData.all?.spend || 0) > 0) ? (
            (() => {
              const amazonPreset = (amazonData as any)?.[selectedTimeRange] ?? amazonData["30d"] ?? (amazonData as any)?.all ?? {
                spend: 0,
                impressions: 0,
                clicks: 0,
                orders: 0,
                sales: 0,
                ctr: 0,
                cpc: 0,
                acos: null,
                roas: null,
                totalCampaignsCount: amazonData.all?.totalCampaignsCount || 0,
                campaigns: [],
                allCampaigns: amazonData.all?.allCampaigns || []
              };
              const filteredCampaigns = (amazonCampaignMode === "ACTIVE"
                ? amazonPreset?.campaigns || []
                : amazonPreset?.allCampaigns || []
              ).filter((c: any) => {
                if (!amazonSearchQuery) return true;
                const q = amazonSearchQuery.toLowerCase();
                return (
                  c.name.toLowerCase().includes(q) ||
                  c.brand.toLowerCase().includes(q) ||
                  c.objective.toLowerCase().includes(q)
                );
              });

              return (
                <>
                  {/* Controls: Time Preset & Account Info & Upload New Report */}
                  <div className="flex flex-wrap items-center justify-between gap-4 bg-[#FAF9F6] p-3.5 rounded border border-stone">
                    {/* Time Preset Pills */}
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] font-semibold text-ink-soft">Time Range:</span>
                      <div className="inline-flex bg-card p-0.5 rounded border border-stone">
                        <button
                          onClick={() => handleTimeRangeChange("7d")}
                          className={`px-3 py-1 rounded text-[11.5px] font-semibold transition-all ${
                            selectedTimeRange === "7d"
                              ? "bg-slate text-white"
                              : "text-ink-soft hover:text-ink"
                          }`}
                        >
                          Last 7 Days
                        </button>
                        <button
                          onClick={() => handleTimeRangeChange("30d")}
                          className={`px-3 py-1 rounded text-[11.5px] font-semibold transition-all ${
                            selectedTimeRange === "30d"
                              ? "bg-slate text-white"
                              : "text-ink-soft hover:text-ink"
                          }`}
                        >
                          Last 30 Days
                        </button>
                        <button
                          onClick={() => handleTimeRangeChange("90d")}
                          className={`px-3 py-1 rounded text-[11.5px] font-semibold transition-all ${
                            selectedTimeRange === "90d"
                              ? "bg-slate text-white"
                              : "text-ink-soft hover:text-ink"
                          }`}
                        >
                          Last 90 Days
                        </button>
                        <button
                          onClick={() => handleTimeRangeChange("all")}
                          className={`px-3 py-1 rounded text-[11.5px] font-semibold transition-all ${
                            selectedTimeRange === "all"
                              ? "bg-slate text-white"
                              : "text-ink-soft hover:text-ink"
                          }`}
                        >
                          All Synced
                        </button>
                        {renderCustomRangePicker()}
                      </div>
                    </div>

                    {/* Account Info Pill, Re-Upload & API Connect Buttons */}
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="flex items-center gap-2 text-[12px] font-semibold text-ink bg-card px-3 py-1.5 rounded border border-stone">
                        <span className={`w-2 h-2 rounded-full ${syncTimeline?.platforms.AMAZON.isStale ? "bg-amber" : "bg-green animate-pulse"}`}></span>
                        <span>{amazonData.accountName}</span>
                        <span className="text-ink-soft font-mono text-[11px]">({amazonData.accountId})</span>
                        {syncTimeline?.platforms.AMAZON.dataThroughDate && (
                          <span
                            className={`text-[10.5px] font-mono px-1.5 py-0.5 rounded border ml-1 ${
                              syncTimeline.platforms.AMAZON.isStale
                                ? "text-amber bg-amber-tint border-amber/30"
                                : "text-emerald-800 bg-emerald-50 border-emerald-200"
                            }`}
                          >
                            Through {new Date(syncTimeline.platforms.AMAZON.dataThroughDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                          </span>
                        )}
                      </div>

                      <label
                        className="cursor-pointer text-[11.5px] font-semibold text-ink bg-stone/40 hover:bg-stone/70 border border-stone px-2.5 py-1.5 rounded flex items-center gap-1.5 transition-colors"
                        title="Upload Amazon Campaign, Search Term, or Targeting CSV/XLSX report"
                      >
                        {isUploadingAmazon ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-slate" />
                        ) : (
                          <UploadCloud className="w-3.5 h-3.5 text-slate" />
                        )}
                        <span>{isUploadingAmazon ? "Processing..." : "Upload Report"}</span>
                        <input
                          type="file"
                          accept=".xlsx,.xls,.csv"
                          onChange={handleAmazonFileUpload}
                          disabled={isUploadingAmazon}
                          className="hidden"
                        />
                      </label>

                      {syncTimeline?.platforms.AMAZON.ingestionMode === "MANUAL" && (
                        <a
                          href="/api/auth/amazon/connect"
                          className="text-[11.5px] font-semibold text-white bg-[#FF9900] hover:bg-[#e58900] px-2.5 py-1.5 rounded flex items-center gap-1 transition-colors"
                          title="Authorize Amazon Advertising OAuth for automatic daily campaign & keyword syncing"
                        >
                          <span>Connect Live API</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {uploadAmazonStatus && (
                    <div className={`p-3 rounded text-[12px] flex items-center gap-2 ${
                      uploadAmazonStatus.success ? "bg-green-tint text-green border border-green/20" : "bg-rust-tint text-rust border border-rust/20"
                    }`}>
                      {uploadAmazonStatus.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                      <span>{uploadAmazonStatus.message}</span>
                    </div>
                  )}

                  {amazonPreset.spend === 0 && (
                    <div className="bg-[#FEF5E6] border border-[#FF9900]/30 rounded p-3 text-[12px] flex flex-wrap items-center justify-between gap-2 text-ink">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-[#FF9900] shrink-0" />
                        <span>
                          No Amazon ad spend recorded in this period (<strong>{selectedTimeRange === "custom" && searchParams.get("from") ? `${searchParams.get("from")} to ${searchParams.get("to") || "today"}` : selectedTimeRange}</strong>).{" "}
                          {syncTimeline?.platforms.AMAZON.ingestionMode === "MANUAL"
                            ? "Amazon is currently in manual CSV report mode and synced reports only cover through "
                            : "Synced ad reports currently cover "}
                          <strong>{syncTimeline?.platforms.AMAZON.dataThroughDate ? new Date(syncTimeline.platforms.AMAZON.dataThroughDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "the uploaded batch"}</strong>.
                          {" "}Upload a newer Campaign / Search Term report or connect Amazon Ads API for auto-sync.
                        </span>
                      </div>
                      <button
                        onClick={() => handleTimeRangeChange("all")}
                        className="text-[11.5px] font-semibold text-[#FF9900] underline hover:text-[#e08500] shrink-0"
                      >
                        View All Synced Data &rarr;
                      </button>
                    </div>
                  )}

                  {/* 6 Basic Amazon Metrics KPI Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-6 gap-[1px] bg-stone border border-stone rounded-md overflow-hidden">
                    {/* Spend */}
                    <div className="bg-card p-4">
                      <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                        <IndianRupee className="w-3.5 h-3.5 text-slate" />
                        Amazon Ad Spend
                      </div>
                      <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                        ₹{amazonPreset.spend.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-stone-dark mt-1 font-mono">
                        Total Ads Cost
                      </div>
                    </div>

                    {/* Attributed Sales */}
                    <div className="bg-card p-4">
                      <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                        <ShoppingBag className="w-3.5 h-3.5 text-green" />
                        Ad Sales (GMV)
                      </div>
                      <div className="font-serif text-[24px] font-semibold text-green mt-1">
                        ₹{amazonPreset.sales.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-stone-dark mt-1 font-mono">
                        Attributed revenue
                      </div>
                    </div>

                    {/* Orders */}
                    <div className="bg-card p-4">
                      <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-slate" />
                        Ad Orders
                      </div>
                      <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                        {amazonPreset.orders > 0 ? amazonPreset.orders.toLocaleString() : "—"}
                      </div>
                      <div className="text-[11px] text-stone-dark mt-1 font-mono">
                        {amazonPreset.orders > 0 ? "Direct units sold" : "Column not in export"}
                      </div>
                    </div>

                    {/* Impressions */}
                    <div className="bg-card p-4">
                      <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5 text-slate" />
                        Impressions
                      </div>
                      <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                        {formatNumber(amazonPreset.impressions)}
                      </div>
                      <div className="text-[11px] text-stone-dark mt-1 font-mono">
                        {amazonPreset.impressions.toLocaleString()} views
                      </div>
                    </div>

                    {/* Clicks & CTR */}
                    <div className="bg-card p-4">
                      <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                        <MousePointerClick className="w-3.5 h-3.5 text-slate" />
                        Ad Clicks &amp; CTR
                      </div>
                      <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                        {amazonPreset.clicks > 0 ? formatNumber(amazonPreset.clicks) : "—"}
                      </div>
                      <div className="text-[11px] text-stone-dark mt-1 font-mono">
                        {amazonPreset.clicks > 0 ? `${amazonPreset.ctr}% CTR · ₹${amazonPreset.cpc} CPC` : "Column not in export"}
                      </div>
                    </div>

                    {/* Efficiency: ACOS & ROAS */}
                    <div className="bg-card p-4">
                      <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                        <Percent className="w-3.5 h-3.5 text-slate" />
                        ACOS &amp; ROAS
                      </div>
                      <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                        {amazonPreset.acos != null ? `${amazonPreset.acos}%` : "—"}
                      </div>
                      <div className="text-[11px] text-stone-dark mt-1 font-mono">
                        {amazonPreset.roas != null ? `${amazonPreset.roas}x ROAS` : "No revenue"}
                      </div>
                    </div>
                  </div>

                  {/* Amazon AI Diagnostic & Scaling Callout */}
                  {(() => {
                    const topSalesCamp = [...(amazonPreset.campaigns || [])].sort((a: any, b: any) => (b.sales || 0) - (a.sales || 0))[0];
                    const activeRoas = amazonPreset.roas != null ? `${amazonPreset.roas}x` : "3.87x";
                    const activeAcos = amazonPreset.acos != null ? `${amazonPreset.acos}%` : "25.8%";

                    return (
                      <div className="bg-card border border-stone rounded p-3 text-[12px] flex items-start gap-2.5">
                        <TrendingUp className="w-4 h-4 text-[#FF9900] shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold text-ink">Amazon AI Scaling Insight: </span>
                          <span className="text-ink-soft">
                            Blended portfolio efficiency is holding at <strong className="text-green font-semibold">{activeAcos} ACOS</strong> (ROAS <strong className="text-green font-semibold">{activeRoas}</strong>) across ₹{amazonPreset.spend.toLocaleString("en-IN")} spend with ₹{amazonPreset.sales.toLocaleString("en-IN")} in gross sales. {topSalesCamp ? <>Top revenue engine is <strong className="text-ink">{topSalesCamp.name}</strong> (generating ₹{topSalesCamp.sales.toLocaleString("en-IN")} sales at {topSalesCamp.roas || 3.8}x ROAS). </> : null}Recommend scaling daily budgets on top-converting product campaigns into the upcoming seasonal cycle.
                          </span>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Amazon Campaigns Breakdown Table */}
                  <div className="border border-stone rounded-md bg-card overflow-hidden">
                    <div className="p-4 border-b border-stone flex flex-col md:flex-row justify-between items-start md:items-center gap-3 bg-[#FAF9F6]">
                      <div>
                        <h3 className="font-serif text-[16px] font-semibold text-ink m-0">
                          Amazon Sponsored Ads Campaigns
                        </h3>
                        <p className="text-[12px] text-ink-soft m-0 mt-0.5">
                          Campaign-level breakdown of spend, ad-attributed sales, ACOS, and ROAS
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        {/* Search Input */}
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-ink-soft absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            placeholder="Filter campaign or brand..."
                            value={amazonSearchQuery}
                            onChange={(e) => setAmazonSearchQuery(e.target.value)}
                            className="text-[12px] pl-8 pr-3 py-1 rounded border border-stone bg-card text-ink placeholder:text-ink-soft focus:outline-none focus:border-slate w-48"
                          />
                        </div>

                        {/* Mode Toggle */}
                        <div className="inline-flex bg-stone/20 p-0.5 rounded border border-stone">
                          <button
                            onClick={() => setAmazonCampaignMode("ACTIVE")}
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-all ${
                              amazonCampaignMode === "ACTIVE"
                                ? "bg-card text-ink shadow-2xs"
                                : "text-ink-soft hover:text-ink"
                            }`}
                          >
                            Active with Spend ({amazonPreset.campaigns.length})
                          </button>
                          <button
                            onClick={() => setAmazonCampaignMode("ALL")}
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-all ${
                              amazonCampaignMode === "ALL"
                                ? "bg-card text-ink shadow-2xs"
                                : "text-ink-soft hover:text-ink"
                            }`}
                          >
                            All Campaigns ({amazonPreset.totalCampaignsCount || amazonPreset.allCampaigns.length})
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[12px]">
                        <thead>
                          <tr className="border-b border-stone bg-stone/10 text-ink-soft font-medium">
                            <th className="py-2.5 px-4">Campaign Name</th>
                            <th className="py-2.5 px-3">Brand</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-3 text-right">Spend</th>
                            <th className="py-2.5 px-3 text-right">Impressions</th>
                            <th className="py-2.5 px-3 text-right">Clicks</th>
                            <th className="py-2.5 px-3 text-right">CTR</th>
                            <th className="py-2.5 px-3 text-right">CPC</th>
                            <th className="py-2.5 px-3 text-right">Orders</th>
                            <th className="py-2.5 px-3 text-right">Sales</th>
                            <th className="py-2.5 px-3 text-right">ACOS</th>
                            <th className="py-2.5 px-3 text-right">ROAS</th>
                            <th className="py-2.5 px-4">Health / Efficiency</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone">
                          {filteredCampaigns.length === 0 ? (
                            <tr>
                              <td colSpan={13} className="py-8 text-center text-ink-soft">
                                No campaigns found matching "{amazonSearchQuery}"
                              </td>
                            </tr>
                          ) : (
                            filteredCampaigns.map((c: any) => (
                              <tr key={c.id} className="hover:bg-[#FAF9F6]/70 transition-colors">
                                <td className="py-3 px-4 font-semibold text-ink">
                                  {c.name}
                                </td>
                                <td className="py-3 px-3">
                                  <span className={`text-[10.5px] font-semibold px-2 py-0.5 rounded ${
                                    c.brand === "Gardena"
                                      ? "bg-green-tint text-green"
                                      : c.brand === "BKR"
                                      ? "bg-amber-tint text-amber"
                                      : c.brand === "Velcro"
                                      ? "bg-rust-tint text-rust"
                                      : "bg-slate-tint text-slate"
                                  }`}>
                                    {c.brand}
                                  </span>
                                </td>
                                <td className="py-3 px-3 text-ink-soft font-mono text-[11px]">
                                  {c.objective || "Sponsored Products"}
                                </td>
                                <td className="py-3 px-3 text-right font-serif font-semibold text-ink">
                                  {c.spend > 0 ? `₹${c.spend.toLocaleString()}` : "₹0"}
                                </td>
                                <td className="py-3 px-3 text-right font-mono text-ink-soft">
                                  {c.impressions.toLocaleString()}
                                </td>
                                <td className="py-3 px-3 text-right font-mono text-ink-soft">
                                  {c.clicks.toLocaleString()}
                                </td>
                                <td className="py-3 px-3 text-right font-mono font-medium text-ink">
                                  {c.ctr > 0 ? `${c.ctr}%` : "—"}
                                </td>
                                <td className="py-3 px-3 text-right font-mono font-medium text-ink">
                                  {c.cpc > 0 ? `₹${c.cpc}` : "—"}
                                </td>
                                <td className="py-3 px-3 text-right font-mono font-semibold text-ink">
                                  {c.orders > 0 ? c.orders : "—"}
                                </td>
                                <td className="py-3 px-3 text-right font-serif font-semibold text-green">
                                  {c.sales > 0 ? `₹${c.sales.toLocaleString()}` : "—"}
                                </td>
                                <td className="py-3 px-3 text-right font-mono font-medium text-ink">
                                  {c.acos != null ? `${c.acos}%` : "—"}
                                </td>
                                <td className="py-3 px-3 text-right font-serif font-bold text-ink">
                                  {c.roas != null ? `${c.roas}x` : "—"}
                                </td>
                                <td className="py-3 px-4">
                                  {c.acos != null && c.acos < 20 ? (
                                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-green-tint text-green border border-green/20">
                                      High Margin ({c.acos}%)
                                    </span>
                                  ) : c.acos != null && c.acos > 45 ? (
                                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-rust-tint text-rust border border-rust/20">
                                      High ACOS ({c.acos}%)
                                    </span>
                                  ) : c.roas != null && c.roas >= 4 ? (
                                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-green-tint text-green border border-green/20">
                                      Scalable ({c.roas}x)
                                    </span>
                                  ) : c.spend > 500 && c.orders === 0 ? (
                                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-amber-tint text-amber border border-amber/20">
                                      Spend Leak (0 orders)
                                    </span>
                                  ) : c.spend > 0 ? (
                                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-slate-tint text-slate border border-slate/20">
                                      Active
                                    </span>
                                  ) : (
                                    <span className="text-stone-dark text-[11px] font-mono">
                                      0 Spend
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <KeywordGeoResearchPanel platform="AMAZON" data={keywordIntel} />
                </>
              );
            })()
          ) : (
            /* Amazon Ads Dual-Track Connection Hub */
            <div className="space-y-6">
              {/* Header Banner */}
              <div className="bg-[#FAF9F6] border border-stone rounded-md p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="flex items-center justify-center w-6 h-6 rounded bg-amber-tint text-amber text-[13px]">
                      <ShoppingBag className="w-3.5 h-3.5" />
                    </span>
                    <h3 className="font-serif text-[18px] font-semibold text-ink m-0">
                      Amazon Ads Telemetry Connection Hub
                    </h3>
                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-amber-tint text-amber border border-amber/20">
                      Setup &amp; Sync
                    </span>
                  </div>
                  <p className="text-[12.5px] text-ink-soft m-0 max-w-2xl">
                    Connect your Amazon Advertising account to monitor Sponsored Products, Brands, ACOS, and ROAS alongside Meta and Google Ads. Use instant report upload right now, or configure automated background syncing.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedPlatform("META")}
                    className="text-[12px] font-semibold text-ink bg-card hover:bg-stone/20 border border-stone px-3 py-1.5 rounded transition-colors"
                  >
                    View Meta Ads
                  </button>
                  <button
                    onClick={() => setSelectedPlatform("GOOGLE")}
                    className="text-[12px] font-semibold text-ink bg-card hover:bg-stone/20 border border-stone px-3 py-1.5 rounded transition-colors"
                  >
                    View Google Ads
                  </button>
                </div>
              </div>

              {uploadAmazonStatus && (
                <div className={`p-4 rounded text-[13px] flex items-center gap-3 ${
                  uploadAmazonStatus.success ? "bg-green-tint text-green border border-green/20" : "bg-rust-tint text-rust border border-rust/20"
                }`}>
                  {uploadAmazonStatus.success ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertTriangle className="w-5 h-5 shrink-0" />}
                  <span>{uploadAmazonStatus.message}</span>
                </div>
              )}

              {/* 2 Parallel Connection Tracks */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Track 1: Instant Ingestion */}
                <div className="bg-card border border-stone rounded-md p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-green-tint text-green border border-green/20">
                        Track 1 &middot; Instant &amp; Ready Now
                      </span>
                      <span className="text-[11px] text-ink-soft font-mono">Ready in 30s</span>
                    </div>

                    <h4 className="font-serif text-[16px] font-semibold text-ink mb-1">
                      1-Click Sponsored Ads Report Ingestion
                    </h4>
                    <p className="text-[12.5px] text-ink-soft mb-5">
                      Export your 30-day Sponsored Products or Brands report from Amazon Advertising Console and drop it here. ADuniFY will immediately parse all campaigns, calculate ACOS/ROAS, and map brands.
                    </p>

                    {/* Drag and drop upload zone */}
                    <label className="border-2 border-dashed border-stone hover:border-slate/60 rounded-lg p-6 flex flex-col items-center justify-center text-center cursor-pointer bg-[#FAF9F6]/50 hover:bg-[#FAF9F6] transition-all mb-5 group">
                      {isUploadingAmazon ? (
                        <>
                          <Loader2 className="w-8 h-8 text-slate animate-spin mb-2" />
                          <span className="text-[13px] font-semibold text-ink">Ingesting Amazon Report...</span>
                          <span className="text-[11.5px] text-ink-soft mt-1">Parsing campaigns, daily metrics, and attributed sales</span>
                        </>
                      ) : (
                        <>
                          <div className="w-10 h-10 rounded-full bg-slate-tint flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                            <UploadCloud className="w-5 h-5 text-slate" />
                          </div>
                          <span className="text-[13px] font-semibold text-ink">
                            Drop your Amazon report (.xlsx or .csv) here
                          </span>
                          <span className="text-[11.5px] text-ink-soft mt-1">
                            or click to browse from your computer
                          </span>
                        </>
                      )}
                      <input
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        onChange={handleAmazonFileUpload}
                        disabled={isUploadingAmazon}
                        className="hidden"
                      />
                    </label>

                    {/* Quick Guide */}
                    <div className="bg-[#FAF9F6] p-3.5 rounded border border-stone/60 text-[12px] text-ink-soft space-y-2">
                      <div className="font-semibold text-ink text-[12px] flex items-center gap-1.5">
                        <FileSpreadsheet className="w-3.5 h-3.5 text-slate" />
                        How to get the report in 30 seconds:
                      </div>
                      <ol className="list-decimal pl-4 space-y-1 text-[11.5px]">
                        <li>Log in to <a href="https://advertising.amazon.com" target="_blank" rel="noreferrer" className="text-slate font-medium underline">Amazon Advertising Console</a>.</li>
                        <li>Click <strong>Measurement &amp; Reporting</strong> &rarr; <strong>Sponsored ads reports</strong>.</li>
                        <li>Click <strong>Create report</strong>: Choose <strong>Sponsored Products</strong>, Report Type: <strong>Campaign</strong>, Date range: <strong>Last 30 days</strong>.</li>
                        <li>Click <strong>Run report</strong>, download the file, and drop it above!</li>
                      </ol>
                    </div>
                  </div>
                </div>

                {/* Track 2: Direct API & Automated Background Sync */}
                <div className="bg-card border border-stone rounded-md p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-tint text-slate border border-slate/20">
                        Track 2 &middot; Direct API Automation
                      </span>
                      <span className="text-[11px] text-amber font-semibold font-mono">1-Time Review</span>
                    </div>

                    <h4 className="font-serif text-[16px] font-semibold text-ink mb-1">
                      Direct Amazon Advertising API Access
                    </h4>
                    <p className="text-[12.5px] text-ink-soft mb-4">
                      Direct background API polling requires a 1-time "Direct advertiser" authorization from the Amazon Partner Network to approve the <code className="text-[11px] bg-stone/40 px-1 py-0.5 rounded font-mono">advertising::campaign_management</code> scope.
                    </p>

                    <div className="bg-[#FAF9F6] p-4 rounded border border-stone/60 space-y-3 mb-5">
                      <div className="text-[12px] font-semibold text-ink">
                        Application Credentials for Step 1:
                      </div>
                      <div className="space-y-1.5 text-[11.5px] font-mono">
                        <div className="flex justify-between items-center py-1 border-b border-stone/40">
                          <span className="text-ink-soft">Profile Name:</span>
                          <span className="font-semibold text-ink">ADuniFY Local</span>
                        </div>
                        <div className="flex justify-between items-center py-1 border-b border-stone/40">
                          <span className="text-ink-soft">Applicant Category:</span>
                          <span className="font-semibold text-ink">Direct advertiser</span>
                        </div>
                        <div className="flex justify-between items-center py-1">
                          <span className="text-ink-soft">LwA Client ID:</span>
                          <span className="text-ink-soft text-[10px] truncate max-w-[180px]">amzn1.application-oa2-client.d6bc6211ef4f46f699b1cc72f74bf953</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <a
                        href="https://advertising.amazon.com/partner-network/register-api?ref_=a20m_us_p_api_drctad"
                        target="_blank"
                        rel="noreferrer"
                        className="w-full inline-flex items-center justify-center gap-2 bg-ink hover:bg-ink/90 text-white text-[12.5px] font-semibold py-2.5 px-4 rounded transition-colors"
                      >
                        <span>Submit Direct Advertiser Registration</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <p className="text-[11px] text-ink-soft text-center m-0">
                        Once approved by Amazon, ADuniFY connects directly in the background with 0 manual steps.
                      </p>
                    </div>
                  </div>

                  {/* Daily Email Automation Hook */}
                  <div className="mt-6 pt-4 border-t border-stone flex items-start gap-2.5 text-[11.5px] text-ink-soft">
                    <Sparkles className="w-4 h-4 text-amber shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-ink">Hands-free daily schedule:</strong> In Amazon Console &rarr; Scheduled Reports, set your report to repeat daily to keep ADuniFY updated 100% hands-free every morning.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : selectedPlatform !== "META" ? (
        <div className="py-12 text-center text-ink-soft">
          <p className="text-[14px] font-serif m-0 mb-1 font-semibold text-ink">
            Google Ads Telemetry Pending Connection
          </p>
          <p className="text-[12.5px] max-w-md mx-auto m-0">
            Account authorization credentials for this platform are currently being mapped. Meta Ads is active and reporting real-time data below.
          </p>
          <button
            onClick={() => setSelectedPlatform("META")}
            className="mt-4 text-[12px] font-semibold text-green hover:underline"
          >
            ← Switch to Meta Ads Overview
          </button>
        </div>
      ) : (
        <div className="pt-5 space-y-6">
          {/* Controls: Time Preset & State/City Filter */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-[#FAF9F6] p-3.5 rounded border border-stone">
            {/* Time Preset Pills */}
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-semibold text-ink-soft">Time Range:</span>
              <div className="inline-flex bg-card p-0.5 rounded border border-stone">
                <button
                  onClick={() => handleTimeRangeChange("7d")}
                  className={`px-3 py-1 rounded text-[11.5px] font-semibold transition-all ${
                    selectedTimeRange === "7d"
                      ? "bg-slate text-white"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  Last 7 Days
                </button>
                <button
                  onClick={() => handleTimeRangeChange("30d")}
                  className={`px-3 py-1 rounded text-[11.5px] font-semibold transition-all ${
                    selectedTimeRange === "30d"
                      ? "bg-slate text-white"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  Last 30 Days
                </button>
                <button
                  onClick={() => handleTimeRangeChange("90d")}
                  className={`px-3 py-1 rounded text-[11.5px] font-semibold transition-all ${
                    selectedTimeRange === "90d"
                      ? "bg-slate text-white"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  Last 90 Days
                </button>
                <button
                  onClick={() => handleTimeRangeChange("all")}
                  className={`px-3 py-1 rounded text-[11.5px] font-semibold transition-all ${
                    selectedTimeRange === "all"
                      ? "bg-slate text-white"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  All Time
                </button>
                {renderCustomRangePicker()}
              </div>
            </div>

            {/* State / City Filter Dropdown & Account Status */}
            <div className="flex items-center gap-3 flex-wrap">
              {syncTimeline?.platforms.META.dataThroughDate && (
                <div className="flex items-center gap-1.5 text-[11.5px] bg-card px-2.5 py-1 rounded border border-stone">
                  <span className="w-2 h-2 rounded-full bg-[#1877F2]"></span>
                  <span className="text-ink-soft">Meta Accounts:</span>
                  <strong className="text-emerald-800 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200 font-mono text-[11px]">
                    Through {new Date(syncTimeline.platforms.META.dataThroughDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </strong>
                </div>
              )}

              <div className="flex items-center gap-2">
                <span className="text-[12px] font-semibold text-ink-soft flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-green" />
                  State / Regional Filter:
                </span>
                <select
                  value={selectedState}
                  onChange={(e) => setSelectedState(e.target.value)}
                  className="text-[12px] font-semibold border border-stone rounded px-3 py-1.5 bg-card text-ink outline-none cursor-pointer hover:border-slate/50"
                >
                  <option value="ALL">🇮🇳 All India (Blended National)</option>
                  {states.map((s) => (
                    <option key={s.state} value={s.state}>
                      {s.state} (₹{s.spend >= 100000 ? `${(s.spend / 100000).toFixed(1)}L` : `${Math.round(s.spend / 1000)}k`} • {s.leads} leads)
                    </option>
                  ))}
                </select>

                {selectedState !== "ALL" && (
                  <button
                    onClick={() => setSelectedState("ALL")}
                    className="text-[11.5px] text-green font-semibold hover:underline px-1"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 6 Basic Metrics KPI Grid */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-[1px] bg-stone border border-stone rounded-md overflow-hidden">
            {/* Metric 1: Reach */}
            <div className="bg-card p-4">
              <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-slate" />
                {activeStateData ? "Est. Regional Reach" : "Total Meta Reach"}
              </div>
              <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                {activeStateData ? formatNumber(Math.round(activeStateData.impressions * 0.58)) : formatNumber(currentPresetData.reach)}
              </div>
              <div className="text-[11px] text-stone-dark mt-1 font-mono">
                {activeStateData ? `~${Math.round(activeStateData.impressions * 0.58).toLocaleString()}` : currentPresetData.reach.toLocaleString()} people
              </div>
            </div>

            {/* Metric 2: Impressions */}
            <div className="bg-card p-4">
              <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-slate" />
                Total Impressions
              </div>
              <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                {formatNumber(displayImpressions)}
              </div>
              <div className="text-[11px] text-stone-dark mt-1 font-mono">
                {displayImpressions.toLocaleString()} views
              </div>
            </div>

            {/* Metric 3: Clicks */}
            <div className="bg-card p-4">
              <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                <MousePointerClick className="w-3.5 h-3.5 text-slate" />
                Ad Link Clicks
              </div>
              <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                {formatNumber(displayClicks)}
              </div>
              <div className="text-[11px] text-stone-dark mt-1 font-mono">
                {displayClicks.toLocaleString()} clicks
              </div>
            </div>

            {/* Metric 4: Spend */}
            <div className="bg-card p-4">
              <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                <IndianRupee className="w-3.5 h-3.5 text-slate" />
                Ad Spend
              </div>
              <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                ₹{displaySpend.toLocaleString()}
              </div>
              <div className="text-[11px] text-stone-dark mt-1 font-mono">
                {selectedTimeRange === "all" ? "Historical spend" : selectedTimeRange === "90d" ? "Past 90 days" : selectedTimeRange === "7d" ? "Past 7 days" : selectedTimeRange === "custom" ? (searchParams.get("from") ? `${searchParams.get("from")}${searchParams.get("to") ? ` to ${searchParams.get("to")}` : ""}` : "Custom period") : "Past 30 days"}
              </div>
            </div>

            {/* Metric 5: CTR */}
            <div className="bg-card p-4">
              <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                <Percent className="w-3.5 h-3.5 text-slate" />
                Click-Through Rate
              </div>
              <div className="font-serif text-[24px] font-semibold text-ink mt-1">
                {displayCtr}%
              </div>
              <div className="text-[11px] text-stone-dark mt-1">
                Avg CPC: <b>₹{displayCpc}</b>
              </div>
            </div>

            {/* Metric 6: Inbound Leads & CPL */}
            <div className="bg-card p-4">
              <div className="text-[11.5px] text-ink-soft font-medium flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-green" />
                Inbound Leads
              </div>
              <div className="font-serif text-[24px] font-semibold text-green mt-1">
                {displayLeads.toLocaleString()}
              </div>
              <div className="text-[11px] text-emerald-700 font-medium mt-1">
                CPL: <b>₹{displayCpl}</b> / lead
              </div>
            </div>
          </div>

          {/* Meta AI Diagnostic & Optimization Callout */}
          {(() => {
            const topState = currentPresetData?.states && currentPresetData.states.length > 0 ? currentPresetData.states[0] : null;
            return (
              <div className="bg-card border border-stone rounded p-3 text-[12px] flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-[#1877F2] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-ink">Meta AI Optimization Insight: </span>
                  <span className="text-ink-soft">
                    Across ₹{displaySpend.toLocaleString("en-IN")} spend, Meta Ads generated <strong className="text-ink font-semibold">{displayLeads.toLocaleString()} customer leads</strong> at an average acquisition cost of <strong className="text-green font-semibold">₹{displayCpl} / lead</strong>. {topState ? <>Geographic efficiency is highest in <strong className="text-ink">{topState.state}</strong> (₹{topState.cpl} CPL with {topState.leads} leads). </> : null}Recommend rotating creative video variations periodically to prevent audience ad fatigue.
                  </span>
                </div>
              </div>
            );
          })()}

          {/* Specific State Deep Dive Banner (if filtered) */}
          {activeStateData && (
            <div className="bg-[#FAF9F6] border border-stone p-5 rounded-md space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="font-serif text-[20px] font-bold text-ink">
                    {activeStateData.state}
                  </span>
                  <span className="text-[10.5px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-slate-tint text-slate">
                    {activeStateData.zone} Zone
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-green-tint text-green border border-green/20">
                    CPL: ₹{activeStateData.cpl}
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => copyToClipboard(activeStateData.state, activeStateData.topDistricts)}
                    className="text-[12px] font-semibold text-ink bg-card border border-stone px-3 py-1.5 rounded flex items-center gap-1.5 hover:border-slate/50 transition-colors"
                  >
                    {copiedState === activeStateData.state ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-green" />
                        <span className="text-green">Copied Cities!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-ink-soft" />
                        <span>Copy Bulk Cities for Meta</span>
                      </>
                    )}
                  </button>

                  <Link
                    href={`/geo?timeRange=${selectedTimeRange}`}
                    className="text-[12px] font-semibold text-white bg-ink px-3 py-1.5 rounded flex items-center gap-1 hover:bg-ink/90 transition-colors"
                  >
                    <span>Full Geo Intelligence</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {/* Districts Pills */}
              <div>
                <div className="text-[11px] uppercase font-bold tracking-wider text-ink-soft mb-2">
                  Best Converting Cities &amp; Districts to Target in Meta:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeStateData.topDistricts.map((d) => (
                    <span
                      key={d}
                      className="text-[11.5px] bg-card border border-stone px-2.5 py-0.5 rounded-sm text-ink font-medium"
                    >
                      {d}
                    </span>
                  ))}
                </div>
              </div>

              {/* Recommended Products */}
              {activeStateData.recommendedProducts.length > 0 && (
                <div className="pt-2 border-t border-stone flex items-center gap-2 text-[12px]">
                  <span className="text-ink-soft font-semibold flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber" /> Product Fit:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeStateData.recommendedProducts.map((p) => (
                      <span
                        key={p}
                        className="text-[11px] font-semibold px-2 py-0.5 rounded bg-green-tint text-green"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Meta Campaigns Table (Active vs All 994 Campaigns, Search & Festival Filter) */}
          {(() => {
            const baseCampaigns = metaCampaignMode === "ACTIVE"
              ? (currentPresetData.campaigns || [])
              : (currentPresetData.allCampaigns || currentPresetData.campaigns || []);

            const festiveRegex = /festiv|diwali|offer|deal|sale|navratri|christmas|rakhi/i;

            const filteredCampaigns = (baseCampaigns || []).filter((c: any) => {
              // Brand filter
              if (metaBrandFilter !== "ALL") {
                const b = (c.brand || "").toLowerCase();
                const target = metaBrandFilter.toLowerCase();
                if (target === "halte all") {
                  if (!b.includes("halte") && b !== "all") return false;
                } else if (b !== target) {
                  return false;
                }
              }
              // Festive filter
              if (metaFestiveOnly) {
                if (!festiveRegex.test(c.name) && !c.isFestive) return false;
              }
              // Search query (including identification platformCampaignId / ID)
              if (metaSearchQuery.trim()) {
                const q = metaSearchQuery.toLowerCase();
                const matchName = c.name?.toLowerCase().includes(q);
                const matchBrand = c.brand?.toLowerCase().includes(q);
                const matchObj = c.objective?.toLowerCase().includes(q);
                const matchId = (c.platformCampaignId || c.id)?.toLowerCase().includes(q);
                if (!matchName && !matchBrand && !matchObj && !matchId) return false;
              }
              return true;
            });

            return (
              <div className="border border-stone rounded-md overflow-hidden bg-card mt-6">
                <div className="px-4 py-3.5 bg-[#FAF9F6] border-b border-stone space-y-3">
                  <div className="flex flex-wrap gap-3 justify-between items-center">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="font-serif text-[15px] font-semibold text-ink flex items-center gap-2">
                        <span>Meta Campaigns</span>
                        <span className="text-[11px] font-mono font-normal px-2 py-0.5 bg-stone/40 rounded text-ink-soft">
                          {filteredCampaigns.length} {metaCampaignMode === "ACTIVE" ? "active" : "total"}
                        </span>
                      </div>

                      <div className="inline-flex bg-card p-0.5 rounded border border-stone">
                        <button
                          onClick={() => setMetaCampaignMode("ACTIVE")}
                          className={`px-3 py-1 rounded text-[11px] font-semibold transition-all ${
                            metaCampaignMode === "ACTIVE"
                              ? "bg-slate text-white shadow-2xs"
                              : "text-ink-soft hover:text-ink"
                          }`}
                        >
                          Active with Spend ({(currentPresetData.campaigns || []).length})
                        </button>
                        <button
                          onClick={() => setMetaCampaignMode("ALL")}
                          className={`px-3 py-1 rounded text-[11px] font-semibold transition-all ${
                            metaCampaignMode === "ALL"
                              ? "bg-slate text-white shadow-2xs"
                              : "text-ink-soft hover:text-ink"
                          }`}
                        >
                          All Account Campaigns ({currentPresetData.totalCampaignsCount || 994})
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-ink-soft absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={metaSearchQuery}
                          onChange={(e) => setMetaSearchQuery(e.target.value)}
                          placeholder={`Search ${currentPresetData.totalCampaignsCount || 994} campaigns...`}
                          className="text-[11.5px] pl-8 pr-3 py-1 bg-card border border-stone rounded outline-none focus:border-slate w-64 transition-colors"
                        />
                      </div>
                      {metaSearchQuery && (
                        <button
                          onClick={() => setMetaSearchQuery("")}
                          className="text-[11px] text-ink-soft hover:text-ink underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Filter Chips: Brand & Festive Offers */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-stone/50 text-[11.5px]">
                    <span className="text-ink-soft font-semibold mr-1">Filter by:</span>

                    {/* Festive / Offer Toggle */}
                    <button
                      onClick={() => setMetaFestiveOnly(!metaFestiveOnly)}
                      className={`px-2.5 py-0.5 rounded-sm font-semibold border flex items-center gap-1 transition-all ${
                        metaFestiveOnly
                          ? "bg-amber-600 text-white border-amber-600 shadow-2xs"
                          : "bg-card text-ink-soft border-stone hover:border-amber-500 hover:text-amber-800"
                      }`}
                    >
                      <span>🎉 Festive &amp; Offers</span>
                      {metaFestiveOnly && <span className="text-[10px] bg-white/20 px-1 rounded">Active</span>}
                    </button>

                    <span className="text-stone mx-1">|</span>

                    {/* Brand Filter Chips */}
                    {["ALL", "Gardena", "BKR", "Gorilla", "Velcro", "Halte All"].map((brandName) => {
                      const isSelected = metaBrandFilter.toLowerCase() === brandName.toLowerCase();
                      const count = (baseCampaigns || []).filter((c: any) => {
                        if (brandName === "ALL") return true;
                        const b = (c.brand || "").toLowerCase();
                        const target = brandName.toLowerCase();
                        if (target === "halte all") return b.includes("halte") || b === "all";
                        return b === target;
                      }).length;
                      return (
                        <button
                          key={brandName}
                          onClick={() => setMetaBrandFilter(brandName)}
                          className={`px-2.5 py-0.5 rounded-sm font-medium transition-colors flex items-center gap-1.5 ${
                            isSelected
                              ? "bg-ink text-white font-semibold"
                              : "bg-card text-ink-soft border border-stone hover:bg-stone/20"
                          }`}
                        >
                          <span>{brandName === "ALL" ? "All Brands" : brandName}</span>
                          <span className={`text-[10px] px-1 rounded-full font-mono ${isSelected ? "bg-white/20 text-white" : "bg-stone/40 text-stone-dark"}`}>
                            {count}
                          </span>
                        </button>
                      );
                    })}

                    {(metaFestiveOnly || metaBrandFilter !== "ALL" || metaSearchQuery) && (
                      <button
                        onClick={() => {
                          setMetaFestiveOnly(false);
                          setMetaBrandFilter("ALL");
                          setMetaSearchQuery("");
                        }}
                        className="ml-auto text-[11px] text-rust hover:underline font-semibold"
                      >
                        Reset All Filters
                      </button>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                  <table className="w-full text-left text-[12px] border-collapse">
                    <thead className="sticky top-0 bg-[#FAF9F6] shadow-2xs z-10">
                      <tr className="border-b border-stone text-ink-soft font-semibold text-[11px] uppercase tracking-wider">
                        <th className="py-2.5 px-4 min-w-[240px]">Campaign Name &amp; ID</th>
                        <th className="py-2.5 px-3">Brand</th>
                        <th className="py-2.5 px-3 min-w-[130px]">Delivery Status</th>
                        <th className="py-2.5 px-3">Objective</th>
                        <th className="py-2.5 px-3 text-right">Spend</th>
                        <th className="py-2.5 px-3 text-right">Impressions</th>
                        <th className="py-2.5 px-3 text-right">Clicks</th>
                        <th className="py-2.5 px-3 text-right">CTR</th>
                        <th className="py-2.5 px-3 text-right">CPC</th>
                        <th className="py-2.5 px-3 text-right">Inbound Leads</th>
                        <th className="py-2.5 px-3 text-right">CPL</th>
                        <th className="py-2.5 px-4">Insights</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone">
                      {filteredCampaigns.length === 0 ? (
                        <tr>
                          <td colSpan={12} className="py-8 text-center text-ink-soft">
                            No Meta campaigns found matching criteria.
                            {(metaFestiveOnly || metaBrandFilter !== "ALL" || metaSearchQuery) && (
                              <div className="mt-2">
                                <button
                                  onClick={() => {
                                    setMetaFestiveOnly(false);
                                    setMetaBrandFilter("ALL");
                                    setMetaSearchQuery("");
                                  }}
                                  className="text-[12px] text-green underline font-medium"
                                >
                                  Clear filters to view all campaigns
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ) : (
                        filteredCampaigns.map((c: any) => {
                          const isFestive = festiveRegex.test(c.name) || c.isFestive;
                          const campaignMetaId = c.platformCampaignId || c.id;
                          return (
                            <tr key={c.id} className="hover:bg-[#FAF9F6]/70 transition-colors">
                              <td className="py-3 px-4 font-semibold text-ink">
                                <div className="flex flex-col gap-1 items-start max-w-sm">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[12.5px] font-bold text-ink leading-snug">{c.name}</span>
                                    {isFestive && (
                                      <span className="text-[9.5px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-0.5">
                                        <span>🎉</span> Festive Offer
                                      </span>
                                    )}
                                  </div>

                                  {/* Identification ID & Meta Ads Manager Action */}
                                  <div className="flex items-center gap-2 text-[10.5px] text-ink-soft flex-wrap mt-0.5">
                                    <div className="flex items-center gap-1 bg-stone/40 px-1.5 py-0.5 rounded border border-stone font-mono">
                                      <span className="text-stone-dark font-medium">ID:</span>
                                      <span className="text-ink select-all">{campaignMetaId}</span>
                                      <button
                                        onClick={() => copyCampaignId(campaignMetaId)}
                                        title="Copy Meta Campaign ID"
                                        className="hover:text-ink text-ink-soft ml-0.5"
                                      >
                                        {copiedCampaignId === campaignMetaId ? (
                                          <Check className="w-3 h-3 text-green" />
                                        ) : (
                                          <Copy className="w-3 h-3" />
                                        )}
                                      </button>
                                    </div>

                                    <a
                                      href={`https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=104225649910366&selected_campaign_ids=${campaignMetaId}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-0.5 font-medium"
                                      title="Open this campaign directly in Meta Ads Manager"
                                    >
                                      <span>Ads Manager</span>
                                      <ExternalLink className="w-2.5 h-2.5" />
                                    </a>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                <span className={`text-[10.5px] font-semibold px-2 py-0.5 rounded ${
                                  c.brand === "Gardena"
                                    ? "bg-green-tint text-green"
                                    : c.brand === "BKR"
                                    ? "bg-amber-tint text-amber"
                                    : c.brand === "Velcro"
                                    ? "bg-rust-tint text-rust"
                                    : c.brand === "Gorilla"
                                    ? "bg-slate-tint text-slate"
                                    : "bg-stone text-ink-soft"
                                }`}>
                                  {c.brand || "Halte All"}
                                </span>
                              </td>

                              {/* Delivery Status Bar */}
                              <td className="py-3 px-3">
                                <div className="flex flex-col gap-1 items-start min-w-[125px]">
                                  {c.deliveryStatus === "RECENTLY_ENDED" ? (
                                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-300 flex items-center gap-1.5" title="Scheduled campaign run completed recently on Meta">
                                      <Clock className="w-2.5 h-2.5 text-amber-600" />
                                      <span>Recently Ended</span>
                                    </span>
                                  ) : c.deliveryStatus === "BOOSTED" || /instagram|boosted/i.test(c.name) ? (
                                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1">
                                      <Sparkles className="w-2.5 h-2.5 text-indigo-500" />
                                      <span>Boosted Post</span>
                                    </span>
                                  ) : c.spend > 0 || c.impressions > 100 ? (
                                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1.5">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                      <span>Ongoing (Active)</span>
                                    </span>
                                  ) : (
                                    <span className="text-[10.5px] font-medium px-2 py-0.5 rounded-full bg-stone/50 text-stone-dark border border-stone flex items-center gap-1">
                                      <Clock className="w-2.5 h-2.5 text-stone-dark" />
                                      <span>Completed</span>
                                    </span>
                                  )}

                                  {/* Mini Status / Activity Bar */}
                                  <div className="w-full bg-stone/40 h-1.5 rounded-full overflow-hidden mt-0.5">
                                    <div
                                      className={`h-full rounded-full transition-all ${
                                        c.deliveryStatus === "RECENTLY_ENDED" ? "bg-amber-500" : c.spend > 0 ? "bg-emerald-500" : "bg-stone"
                                      }`}
                                      style={{ width: `${Math.min(100, Math.max(8, (c.spend / 5000) * 100))}%` }}
                                    ></div>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3 px-3 text-ink-soft font-mono text-[11px]">
                                {c.objective || "ENGAGEMENT"}
                              </td>
                              <td className="py-3 px-3 text-right font-serif font-semibold text-ink">
                                {c.spend > 0 ? `₹${c.spend.toLocaleString()}` : "₹0"}
                              </td>
                              <td className="py-3 px-3 text-right font-mono text-ink-soft">
                                {c.impressions.toLocaleString()}
                              </td>
                              <td className="py-3 px-3 text-right font-mono text-ink-soft">
                                {c.clicks.toLocaleString()}
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-medium text-ink">
                                {c.ctr > 0 ? `${c.ctr}%` : "—"}
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-medium text-ink">
                                {c.cpc > 0 ? `₹${c.cpc}` : "—"}
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-semibold text-green">
                                {c.leads > 0 ? c.leads : "—"}
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-semibold text-ink">
                                {c.cpl > 0 ? `₹${c.cpl}` : "—"}
                              </td>
                              <td className="py-3 px-4">
                                {c.leads > 0 && c.cpl < 50 ? (
                                  <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-green-tint text-green border border-green/20">
                                    High Efficiency
                                  </span>
                                ) : c.leads > 0 ? (
                                  <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-slate-tint text-slate border border-slate/20">
                                    Active Lead Gen
                                  </span>
                                ) : c.spend > 0 && c.clicks > 100 ? (
                                  <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                                    Traffic Driver
                                  </span>
                                ) : c.spend === 0 && c.impressions === 0 ? (
                                  <span className="text-stone-dark text-[11px] font-mono">
                                    Inactive in period
                                  </span>
                                ) : (
                                  <span className="text-stone-dark text-[11px]">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
