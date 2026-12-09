"use client";

import { useState, useMemo, useCallback } from "react";
import indiaMap from "@svg-maps/india";
import { MapPin, MousePointerClick, Eye, TrendingUp, IndianRupee, Target, Percent, ArrowDownRight } from "lucide-react";

interface SvgMapLocation {
  id: string;
  name: string;
  path: string;
}

const INDIA_LOCATIONS: SvgMapLocation[] = ((indiaMap as any)?.locations || []) as SvgMapLocation[];
const INDIA_VIEWBOX: string = (indiaMap as any)?.viewBox || "0 0 612 696";

export type GeoMapMetricKey =
  | "conversions"
  | "clicks"
  | "impressions"
  | "spend"
  | "ctr"
  | "cpc"
  | "cpl";

export interface IndiaMapStateDatum {
  state: string;
  spend: number;
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  conversions: number; // Leads / Google Conversions / Demand
  whatsAppLeads?: number;
  cpl?: number;
  topCities?: Array<{ city: string; spend: number; clicks: number; conversions: number }>;
}

const METRIC_META: Record<
  GeoMapMetricKey,
  {
    label: string;
    shortLabel: string;
    palette: [string, string]; // [lightRGB, darkRGB]
    format: (v: number) => string;
  }
> = {
  conversions: {
    label: "Conversions / Leads",
    shortLabel: "Conversions",
    palette: ["230, 244, 234", "19, 115, 51"], // Google Green scale
    format: (v) => Math.round(v).toLocaleString("en-IN"),
  },
  clicks: {
    label: "Clicks",
    shortLabel: "Clicks",
    palette: ["232, 240, 254", "23, 78, 166"], // Google Blue scale
    format: (v) => Math.round(v).toLocaleString("en-IN"),
  },
  impressions: {
    label: "Impressions",
    shortLabel: "Impr.",
    palette: ["232, 240, 254", "26, 115, 232"], // Google Blue scale
    format: (v) => (v >= 100000 ? `${(v / 100000).toFixed(1)}L` : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : Math.round(v).toString()),
  },
  spend: {
    label: "Ad Spend (₹)",
    shortLabel: "Spend",
    palette: ["254, 247, 224", "176, 96, 0"], // Amber/Orange scale
    format: (v) => `₹${Math.round(v).toLocaleString("en-IN")}`,
  },
  ctr: {
    label: "CTR (%)",
    shortLabel: "CTR",
    palette: ["232, 240, 254", "25, 103, 210"],
    format: (v) => `${v.toFixed(2)}%`,
  },
  cpc: {
    label: "Avg. CPC (₹)",
    shortLabel: "CPC",
    palette: ["252, 232, 230", "179, 20, 18"], // Rust/Red scale (darker = costlier)
    format: (v) => `₹${v.toFixed(2)}`,
  },
  cpl: {
    label: "Cost Per Lead / Conv (₹)",
    shortLabel: "CPL",
    palette: ["252, 232, 230", "179, 20, 18"],
    format: (v) => `₹${Math.round(v).toLocaleString("en-IN")}`,
  },
};

function normalizeStateKey(name: string): string {
  const lower = name.toLowerCase().trim();
  if (lower === "ladakh") return "jammu and kashmir";
  if (lower === "jammu & kashmir") return "jammu and kashmir";
  if (lower.includes("delhi")) return "delhi";
  if (lower.includes("dadra") || lower.includes("daman")) return "dadra and nagar haveli";
  if (lower === "orissa") return "odisha";
  if (lower === "pondicherry") return "puducherry";
  if (lower === "uttaranchal") return "uttarakhand";
  return lower;
}

function interpolateRgb(lightRgb: string, darkRgb: string, t: number): string {
  const [r1, g1, b1] = lightRgb.split(",").map((x) => parseInt(x.trim(), 10));
  const [r2, g2, b2] = darkRgb.split(",").map((x) => parseInt(x.trim(), 10));
  const clamped = Math.max(0, Math.min(1, t));
  // Apply slight sqrt curve so mid-tier states remain visually distinct from zero
  const eased = Math.pow(clamped, 0.65);
  const r = Math.round(r1 + (r2 - r1) * eased);
  const g = Math.round(g1 + (g2 - g1) * eased);
  const b = Math.round(b1 + (b2 - b1) * eased);
  return `rgb(${r}, ${g}, ${b})`;
}

export function IndiaGeoMap({
  statesData,
  platformLabel = "All Platforms",
  selectedState,
  onSelectState,
  defaultMetric = "clicks",
}: {
  statesData: IndiaMapStateDatum[];
  platformLabel?: string;
  selectedState?: string | null;
  onSelectState?: (stateName: string) => void;
  defaultMetric?: GeoMapMetricKey;
}) {
  const [metric, setMetric] = useState<GeoMapMetricKey>(defaultMetric);
  const [hoveredState, setHoveredState] = useState<string | null>(null);

  const stateLookup = useMemo(() => {
    const map = new Map<string, IndiaMapStateDatum>();
    for (const s of statesData) {
      const key = normalizeStateKey(s.state);
      const existing = map.get(key);
      if (!existing) {
        map.set(key, { ...s });
      } else {
        // Merge e.g. Ladakh + Jammu and Kashmir if both present
        const spend = existing.spend + s.spend;
        const impressions = existing.impressions + s.impressions;
        const clicks = existing.clicks + s.clicks;
        const conversions = existing.conversions + s.conversions;
        map.set(key, {
          ...existing,
          spend,
          impressions,
          clicks,
          conversions,
          ctr: impressions > 0 ? Math.round((clicks / impressions) * 10000) / 100 : 0,
          cpc: clicks > 0 ? Math.round((spend / clicks) * 100) / 100 : 0,
          whatsAppLeads: (existing.whatsAppLeads || 0) + (s.whatsAppLeads || 0),
          topCities: [...(existing.topCities || []), ...(s.topCities || [])],
        });
      }
    }
    return map;
  }, [statesData]);

  const getMetricValue = useCallback((d?: IndiaMapStateDatum): number => {
    if (!d) return 0;
    switch (metric) {
      case "clicks":
        return d.clicks || 0;
      case "impressions":
        return d.impressions || 0;
      case "spend":
        return d.spend || 0;
      case "ctr":
        return d.ctr || 0;
      case "cpc":
        return d.cpc || 0;
      case "cpl":
        return d.cpl ?? (d.conversions > 0 ? d.spend / d.conversions : 0);
      case "conversions":
      default:
        return d.conversions || 0;
    }
  }, [metric]);

  const { minVal, maxVal } = useMemo(() => {
    const vals = statesData.map((s) => getMetricValue(s)).filter((v) => v > 0);
    if (vals.length === 0) return { minVal: 0, maxVal: 0 };
    return { minVal: Math.min(...vals), maxVal: Math.max(...vals) };
  }, [statesData, getMetricValue]);

  const rankedStates = useMemo(() => {
    return [...statesData]
      .sort((a, b) => getMetricValue(b) - getMetricValue(a))
      .slice(0, 12);
  }, [statesData, getMetricValue]);

  const activeName = hoveredState || selectedState || rankedStates[0]?.state || null;
  const activeDatum = activeName ? stateLookup.get(normalizeStateKey(activeName)) : undefined;

  const meta = METRIC_META[metric];

  return (
    <div className="bg-card border border-stone rounded-md overflow-hidden">
      {/* Top Bar — Google Ads Style Geographic Header & Metric Selector */}
      <div className="px-5 py-4 bg-[#FAF9F6] border-b border-stone flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#1A73E8]" />
            <h2 className="font-serif text-[18px] font-semibold text-ink m-0">
              India Regional Performance Map &mdash; {platformLabel}
            </h2>
          </div>
          <p className="text-[12px] text-ink-soft m-0 mt-0.5">
            Darker states indicate higher volume or value for the selected metric. Hover or click any state to inspect districts &amp; cities.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-ink-soft mr-1">
            Color Map By:
          </span>
          <select
            value={metric}
            onChange={(e) => setMetric(e.target.value as GeoMapMetricKey)}
            className="text-[12px] font-semibold px-3 py-1.5 rounded border border-stone bg-card text-ink outline-none focus:border-[#1A73E8] cursor-pointer"
          >
            <option value="clicks">Clicks</option>
            <option value="conversions">Conversions / Leads</option>
            <option value="spend">Ad Spend (₹)</option>
            <option value="impressions">Impressions</option>
            <option value="ctr">CTR (%)</option>
            <option value="cpc">Avg. CPC (₹)</option>
            <option value="cpl">Cost Per Lead (₹)</option>
          </select>

          <div className="hidden xl:flex items-center gap-1">
            {(
              [
                { k: "clicks", label: "Clicks", icon: MousePointerClick },
                { k: "conversions", label: "Conv./Leads", icon: Target },
                { k: "spend", label: "Spend", icon: IndianRupee },
                { k: "impressions", label: "Impr.", icon: Eye },
                { k: "ctr", label: "CTR", icon: Percent },
                { k: "cpc", label: "CPC", icon: TrendingUp },
              ] as const
            ).map(({ k, label, icon: Icon }) => (
              <button
                key={k}
                type="button"
                onClick={() => setMetric(k)}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-all ${
                  metric === k
                    ? "bg-[#1A73E8] text-white shadow-2xs"
                    : "bg-card text-ink-soft border border-stone hover:text-ink"
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Map + State Inspector Split */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] divide-y lg:divide-y-0 lg:divide-x divide-stone">
        {/* LEFT: Interactive SVG Choropleth Map */}
        <div className="p-4 sm:p-6 bg-[#FCFCFA] relative flex flex-col items-center justify-between">
          {/* Floating Hover Card */}
          <div className="w-full flex justify-between items-start mb-2 min-h-[54px]">
            {activeDatum ? (
              <div className="bg-card/95 backdrop-blur-xs border border-stone rounded-md px-3.5 py-2 shadow-xs flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]">
                <span className="font-serif font-bold text-[14px] text-ink">{activeDatum.state}</span>
                <span className="font-mono font-bold text-[#1A73E8]">
                  {meta.shortLabel}: {meta.format(getMetricValue(activeDatum))}
                </span>
                <span className="text-ink-soft font-mono text-[11px]">
                  Spend: <strong className="text-ink">₹{Math.round(activeDatum.spend).toLocaleString("en-IN")}</strong>
                </span>
                <span className="text-ink-soft font-mono text-[11px]">
                  Clicks: <strong className="text-ink">{activeDatum.clicks.toLocaleString("en-IN")}</strong>
                </span>
                <span className="text-ink-soft font-mono text-[11px]">
                  CTR: <strong className="text-ink">{activeDatum.ctr}%</strong>
                </span>
              </div>
            ) : (
              <div className="text-[12px] text-ink-soft py-2">
                Hover over any state to inspect live {platformLabel} metrics
              </div>
            )}
          </div>

          {/* Vector SVG Map */}
          <div className="w-full max-w-[460px] mx-auto my-1">
            <svg
              viewBox={INDIA_VIEWBOX}
              className="w-full h-auto drop-shadow-xs select-none"
              role="img"
              aria-label="India State Performance Choropleth Map"
            >
              {INDIA_LOCATIONS.map((loc: SvgMapLocation) => {
                const datum = stateLookup.get(normalizeStateKey(loc.name));
                const val = getMetricValue(datum);
                const isSelected = selectedState && normalizeStateKey(selectedState) === normalizeStateKey(loc.name);
                const isHovered = hoveredState && normalizeStateKey(hoveredState) === normalizeStateKey(loc.name);

                let fill = "#EFEFE9";
                if (val > 0 && maxVal > 0) {
                  const ratio = maxVal === minVal ? 1 : (val - minVal) / (maxVal - minVal);
                  // Keep minimum non-zero tint visible (at least 0.15 intensity)
                  fill = interpolateRgb(meta.palette[0], meta.palette[1], 0.15 + 0.85 * ratio);
                }

                return (
                  <path
                    key={loc.id}
                    d={loc.path}
                    fill={fill}
                    stroke={isSelected ? "#111111" : isHovered ? "#1A73E8" : "#FFFFFF"}
                    strokeWidth={isSelected ? 1.8 : isHovered ? 1.4 : 0.75}
                    className="transition-colors duration-150 cursor-pointer"
                    onMouseEnter={() => setHoveredState(datum?.state || loc.name)}
                    onMouseLeave={() => setHoveredState(null)}
                    onClick={() => {
                      const resolvedName = datum?.state || loc.name;
                      if (onSelectState) onSelectState(resolvedName);
                    }}
                  >
                    <title>
                      {datum
                        ? `${datum.state}: ${meta.label} = ${meta.format(val)} | Spend ₹${Math.round(datum.spend).toLocaleString("en-IN")} | Clicks ${datum.clicks.toLocaleString("en-IN")}`
                        : `${loc.name}: No data in selected period`}
                    </title>
                  </path>
                );
              })}
            </svg>
          </div>

          {/* Google-Ads Style Gradient Scale Legend */}
          <div className="w-full max-w-[420px] mt-3 pt-3 border-t border-stone/60">
            <div className="flex justify-between text-[11px] font-mono text-ink-soft mb-1">
              <span>{minVal > 0 ? meta.format(minVal) : "0"} (Low)</span>
              <span className="font-sans font-semibold text-ink">{meta.label}</span>
              <span>{maxVal > 0 ? meta.format(maxVal) : "0"} (High)</span>
            </div>
            <div
              className="h-2.5 w-full rounded-full border border-stone/60"
              style={{
                background: `linear-gradient(to right, rgb(${meta.palette[0]}), rgb(${meta.palette[1]}))`,
              }}
            />
            <div className="flex items-center gap-3 text-[10.5px] text-ink-soft mt-1.5">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs inline-block bg-[#EFEFE9] border border-stone"></span>
                No activity in range
              </span>
              <span>&bull;</span>
              <span>Click any state to lock &amp; view city breakdown</span>
            </div>
          </div>
        </div>

        {/* RIGHT: Ranked State Leaderboard & City Breakdown */}
        <div className="p-5 flex flex-col justify-between bg-card space-y-4">
          <div className="space-y-3">
            <div className="flex justify-between items-center border-b border-stone pb-2">
              <span className="text-[12px] font-bold uppercase tracking-wider text-ink-soft">
                Top States by {meta.label}
              </span>
              <span className="text-[11px] font-mono text-ink-soft">{statesData.length} active states</span>
            </div>

            <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
              {rankedStates.map((st, idx) => {
                const val = getMetricValue(st);
                const pct = maxVal > 0 ? Math.max(4, Math.round((val / maxVal) * 100)) : 0;
                const isSelected = selectedState && normalizeStateKey(selectedState) === normalizeStateKey(st.state);

                return (
                  <button
                    key={st.state}
                    type="button"
                    onMouseEnter={() => setHoveredState(st.state)}
                    onMouseLeave={() => setHoveredState(null)}
                    onClick={() => onSelectState && onSelectState(st.state)}
                    className={`w-full text-left p-2 rounded border transition-all ${
                      isSelected
                        ? "border-ink bg-stone/15 shadow-2xs"
                        : "border-transparent hover:border-stone hover:bg-[#FAF9F6]"
                    }`}
                  >
                    <div className="flex justify-between items-center text-[12px] mb-1">
                      <span className="font-semibold text-ink flex items-center gap-1.5">
                        <span className="text-[10.5px] font-mono text-stone-dark w-4">{idx + 1}.</span>
                        <span>{st.state}</span>
                      </span>
                      <span className="font-mono font-bold text-ink">{meta.format(val)}</span>
                    </div>
                    <div className="w-full h-1.5 bg-stone/30 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: interpolateRgb(meta.palette[0], meta.palette[1], 0.3 + 0.7 * (pct / 100)),
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Focused State Mini Telemetry Card */}
          {activeDatum && (
            <div className="bg-[#FAF9F6] border border-stone rounded-md p-3.5 space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="font-serif text-[15px] font-bold text-ink">
                  {activeDatum.state} Snapshot
                </span>
                {onSelectState && (
                  <button
                    type="button"
                    onClick={() => onSelectState(activeDatum.state)}
                    className="text-[11px] font-semibold text-[#1A73E8] hover:underline flex items-center gap-0.5"
                  >
                    <span>Open Dossier</span>
                    <ArrowDownRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div className="bg-card border border-stone rounded p-2">
                  <div className="text-ink-soft">Spend</div>
                  <div className="font-serif font-bold text-[13px] text-ink">₹{Math.round(activeDatum.spend).toLocaleString("en-IN")}</div>
                </div>
                <div className="bg-card border border-stone rounded p-2">
                  <div className="text-ink-soft">Clicks / CTR</div>
                  <div className="font-mono font-bold text-[12px] text-ink">{activeDatum.clicks.toLocaleString("en-IN")} ({activeDatum.ctr}%)</div>
                </div>
                <div className="bg-card border border-stone rounded p-2">
                  <div className="text-ink-soft">Conv. / Leads</div>
                  <div className="font-mono font-bold text-[12px] text-green">{Math.round(activeDatum.conversions).toLocaleString("en-IN")}</div>
                </div>
              </div>

              {activeDatum.topCities && activeDatum.topCities.length > 0 && (
                <div className="text-[11px] text-ink-soft pt-1 border-t border-stone/60">
                  <span className="font-semibold text-ink">Top Cities: </span>
                  {activeDatum.topCities
                    .slice(0, 4)
                    .map((c) => `${c.city} (${c.clicks} clicks)`)
                    .join(" · ")}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
