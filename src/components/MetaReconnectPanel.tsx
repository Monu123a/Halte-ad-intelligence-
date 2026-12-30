"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, CheckCircle2, AlertTriangle, KeyRound, ExternalLink } from "lucide-react";

export function MetaReconnectPanel({
  expiredAccounts,
}: {
  expiredAccounts: Array<{ id: string; label: string; platformAccountId: string }>;
}) {
  const router = useRouter();
  const [tokenInput, setTokenInput] = useState("");
  const [syncNow, setSyncNow] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showTokenForm, setShowTokenForm] = useState(expiredAccounts.length > 0);

  const handleTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/connections/meta-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: tokenInput.trim(), syncNow }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to reconnect Meta accounts");
      }
      setStatusMsg({ ok: true, text: json.message || "Meta accounts reconnected!" });
      setTokenInput("");
      router.refresh();
      setTimeout(() => window.location.reload(), 900);
    } catch (err: any) {
      setStatusMsg({ ok: false, text: err.message || "Error connecting Meta token" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mb-6 border border-[#e3d3a8] bg-amber-tint/70 rounded-md p-5 space-y-4">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[16px]">🔄</span>
            <h3 className="font-serif text-[17px] font-semibold text-ink m-0">
              {expiredAccounts.length > 0
                ? `Reconnect ${expiredAccounts.length} Expired Meta Ad Account${expiredAccounts.length > 1 ? "s" : ""}`
                : "Meta Graph API / System User Token Sync"}
            </h3>
          </div>
          <p className="text-[12.5px] text-ink-soft m-0 mt-1">
            {expiredAccounts.length > 0 ? (
              <>
                Expired accounts:{" "}
                <strong className="text-ink">
                  {expiredAccounts.map((a) => a.label).join(", ")}
                </strong>
                . Meta invalidated the previous 60-day OAuth session — reconnect once via Facebook login or paste a non-expiring Meta Business System User token below.
              </>
            ) : (
              "Refresh or upgrade all Meta Ad Accounts at once with a non-expiring System User token from Meta Business Suite."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="/api/auth/meta/connect"
            className="bg-[#1877F2] hover:bg-[#166fe5] text-white text-[12px] font-semibold px-3.5 py-2 rounded-sm inline-flex items-center gap-1.5 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Reconnect via Facebook Login</span>
          </a>
          <button
            type="button"
            onClick={() => setShowTokenForm(!showTokenForm)}
            className="bg-card border border-stone hover:border-ink text-ink text-[12px] font-semibold px-3 py-2 rounded-sm inline-flex items-center gap-1.5 transition-colors"
          >
            <KeyRound className="w-3.5 h-3.5 text-amber" />
            <span>{showTokenForm ? "Hide Token Form" : "Paste System User Token"}</span>
          </button>
        </div>
      </div>

      {showTokenForm && (
        <form onSubmit={handleTokenSubmit} className="bg-card border border-stone rounded p-4 space-y-3">
          <div className="text-[11.5px] text-ink-soft leading-relaxed">
            <strong className="text-ink">Permanent Option (Never Expires Every 60 Days):</strong> In{" "}
            <a
              href="https://business.facebook.com/settings/system-users"
              target="_blank"
              rel="noreferrer"
              className="underline font-semibold text-ink"
            >
              Meta Business Settings → System Users
            </a>
            , generate a token with{" "}
            <code className="bg-stone/40 px-1 py-0.5 rounded font-mono text-[10.5px]">ads_read</code>,{" "}
            <code className="bg-stone/40 px-1 py-0.5 rounded font-mono text-[10.5px]">ads_management</code> &amp;{" "}
            <code className="bg-stone/40 px-1 py-0.5 rounded font-mono text-[10.5px]">read_insights</code> (assigned to your 4 ad accounts), or copy a fresh Graph API Explorer user token and paste it below:
          </div>

          {statusMsg && (
            <div
              className={`p-2.5 rounded text-[12px] flex items-center gap-2 ${
                statusMsg.ok
                  ? "bg-green-tint text-green border border-green/20"
                  : "bg-rust-tint text-rust border border-rust/20"
              }`}
            >
              {statusMsg.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Paste Meta Access Token (EAAG... / System User Token)"
              className="flex-1 text-[12.5px] font-mono px-3 py-2 border border-stone rounded bg-[#FAF9F6] focus:outline-none focus:border-ink"
            />
            <button
              type="submit"
              disabled={submitting || !tokenInput.trim()}
              className="bg-ink hover:bg-ink/90 disabled:opacity-50 text-white text-[12px] font-semibold px-4 py-2 rounded inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${submitting ? "animate-spin" : ""}`} />
              <span>{submitting ? "Connecting & Syncing..." : "Connect & Sync All Meta Accounts"}</span>
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-[11.5px] text-ink-soft cursor-pointer select-none">
            <input
              type="checkbox"
              checked={syncNow}
              onChange={(e) => setSyncNow(e.target.checked)}
              className="rounded border-stone"
            />
            <span>Immediately pull last 30 days Meta campaign spend &amp; insights after connecting</span>
          </label>
        </form>
      )}
    </div>
  );
}
