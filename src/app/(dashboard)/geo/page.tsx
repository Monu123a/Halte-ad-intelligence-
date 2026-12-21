import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getGeographicalReport } from "@/lib/geoIntelligence";
import { GeoClient } from "./GeoClient";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const metadata = {
  title: "Geographical Intelligence | Halte Ad Intelligence",
  description: "State, city and district ad intelligence, lead generation performance and campaign targeting matrix."
};

function parseSafeDate(raw?: string, endOfDay: boolean = false): Date | undefined {
  if (!raw || typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const d = new Date(trimmed.includes("T") ? trimmed : `${trimmed}T${endOfDay ? "23:59:59.999Z" : "00:00:00.000Z"}`);
  return isNaN(d.getTime()) ? undefined : d;
}

export default async function GeoIntelligencePage({
  searchParams,
}: {
  searchParams?: { timeRange?: string; range?: string; brand?: string; platform?: string; from?: string; to?: string };
}) {
  const session = await getSession();
  if (session?.role === "LEAD_TAGGER") {
    redirect("/leads");
  }

  const rangeParam = searchParams?.range || searchParams?.timeRange || "all";
  let validRange: "7d" | "90d" | "30d" | "custom" | "all" =
    rangeParam === "7d"
      ? "7d"
      : rangeParam === "90d"
      ? "90d"
      : rangeParam === "30d"
      ? "30d"
      : rangeParam === "custom"
      ? "custom"
      : "all";

  const brand = searchParams?.brand || "ALL";
  const platformParam = (searchParams?.platform || "ALL").toUpperCase();
  const validPlatform: "ALL" | "META" | "GOOGLE" =
    platformParam === "META" ? "META" : platformParam === "GOOGLE" ? "GOOGLE" : "ALL";
  const parsedFrom = parseSafeDate(searchParams?.from, false);
  const parsedTo = parseSafeDate(searchParams?.to, true);

  if (validRange === "custom" && !parsedFrom) {
    validRange = "all";
  }

  const customRange =
    validRange === "custom" && parsedFrom
      ? {
          from: parsedFrom,
          to: parsedTo ?? new Date(new Date().setHours(23, 59, 59, 999))
        }
      : undefined;

  const report = await getGeographicalReport(validRange, brand, customRange, validPlatform);

  return (
    <Suspense fallback={<div className="p-8 text-sm text-ink-soft">Loading Geographical Intelligence...</div>}>
      <GeoClient initialData={report} />
    </Suspense>
  );
}

