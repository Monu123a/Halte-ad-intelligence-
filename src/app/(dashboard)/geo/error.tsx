"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GeoError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Geo Intelligence Error Boundary]:", error);
  }, [error]);

  return (
    <div className="bg-card border border-rust/30 rounded-md p-6 max-w-2xl mx-auto my-8 space-y-4">
      <div className="text-[11px] font-bold uppercase tracking-wider text-rust">
        Geographical Intelligence Error
      </div>
      <h2 className="font-serif text-[22px] font-semibold text-ink m-0">
        Unable to load regional telemetry
      </h2>
      <p className="text-[13px] text-ink-soft m-0">
        {error.message || "A server-side exception occurred while aggregating regional metrics."}
      </p>
      {error.digest && (
        <div className="text-[11px] font-mono text-stone-dark">
          Digest: {error.digest}
        </div>
      )}
      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={() => reset()}
          className="px-4 py-2 rounded bg-ink text-white text-[12.5px] font-semibold hover:bg-ink/90"
        >
          Retry
        </button>
        <Link
          href="/geo"
          className="px-4 py-2 rounded bg-card border border-stone text-[12.5px] font-semibold text-ink hover:bg-stone/20"
        >
          Reset Filters
        </Link>
        <Link
          href="/"
          className="px-4 py-2 rounded bg-card border border-stone text-[12.5px] font-semibold text-ink-soft hover:text-ink"
        >
          Back to Overview
        </Link>
      </div>
    </div>
  );
}
