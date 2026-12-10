"use client";

import { useCallback, useEffect, useState } from "react";

export default function MiniBrowserControl() {
  const [enabled, setEnabled] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [realtimeConfigured, setRealtimeConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/browser-control", {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load status.");

      setEnabled(Boolean(data.enabled));
      setUpdatedAt(data.updatedAt || null);
      setRealtimeConfigured(Boolean(data.realtimeConfigured));
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load browser status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  async function toggleBrowser() {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/browser-control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !enabled }),
      });

      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error("Server returned an invalid response. Check the API route.");
      }

      if (!response.ok) throw new Error(data.message || "Unable to change browser status.");

      setEnabled(Boolean(data.enabled));
      setUpdatedAt(data.updatedAt || new Date().toISOString());
      setMessage(data.message || "Browser status updated.");
      if (data.warning) setError(data.warning);
    } catch (err) {
      setError(err.message || "Unable to change browser status.");
    } finally {
      setSaving(false);
    }
  }

  const formattedTime = updatedAt
    ? new Date(updatedAt).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Not changed yet";

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-600">
          Workspace control
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Mini Browser
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Turn the Mini Browser availability on or off for all users.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-700">
          {message}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-xl ${enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
              ▣
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">User access</p>
              <p className={`mt-1 text-xs font-semibold ${enabled ? "text-emerald-700" : "text-slate-500"}`}>
                {loading ? "Checking status..." : enabled ? "Mini Browser is ON" : "Mini Browser is OFF"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleBrowser}
            disabled={loading || saving}
            aria-pressed={enabled}
            className={`inline-flex min-w-36 items-center justify-center rounded-xl px-6 py-3 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${enabled ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700"}`}
          >
            {saving ? "Updating..." : enabled ? "Turn OFF" : "Turn ON"}
          </button>
        </div>

        <div className="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Last updated
            </p>
            <p className="mt-2 text-xs font-semibold text-slate-700">{loading ? "—" : formattedTime}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Live control
            </p>
            <p className={`mt-2 text-xs font-semibold ${realtimeConfigured ? "text-emerald-700" : "text-amber-700"}`}>
              {realtimeConfigured ? "Ably configured · instant event" : "Ably not configured · polling fallback"}
            </p>
          </div>
        </div>

        <p className="mt-5 text-xs leading-5 text-slate-500">
          ON karne par signed-in users ko Mini Browser ka entry point bina page refresh ke dikhega. OFF karne par entry point hide ho jayega aur already-open Mini Browser page disable ho jayega.
        </p>
      </section>
    </div>
  );
}
