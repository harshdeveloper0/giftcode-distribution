"use client";

import { useEffect, useState } from "react";

async function readJson(response) {
  const raw = await response.text();
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error("Server se valid response nahi mila.");
  }
}

export default function MiniBrowserAdminControl() {
  const [enabled, setEnabled] = useState(false);
  const [url, setUrl] = useState("");
  const [savedUrl, setSavedUrl] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [realtime, setRealtime] = useState(null);

  async function loadSettings() {
    try {
      const response = await fetch("/api/browser/control", { cache: "no-store" });
      const data = await readJson(response);
      if (!response.ok) throw new Error(data.message || "Settings load nahi hui.");
      setEnabled(Boolean(data.enabled));
      setUrl(data.url || "");
      setSavedUrl(data.url || "");
      setUpdatedAt(data.updatedAt || null);
      setError("");
    } catch (loadError) {
      setError(loadError.message || "Settings load nahi hui.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSettings();
  }, []);

  async function save(nextEnabled = enabled) {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/browser/control", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: nextEnabled, url: url.trim() }),
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(data.message || "Setting save nahi hui.");

      setEnabled(Boolean(data.enabled));
      setUrl(data.url || "");
      setSavedUrl(data.url || "");
      setUpdatedAt(data.updatedAt || null);
      setRealtime(Boolean(data.realtime));
      setMessage(data.message || "Browser setting updated.");
    } catch (saveError) {
      setError(saveError.message || "Browser setting update nahi hui.");
    } finally {
      setSaving(false);
    }
  }

  const changed = url.trim() !== savedUrl;

  if (loading) {
    return <div className="rounded-3xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Browser control load ho raha hai...</div>;
  }

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-6">
      <section className="relative overflow-hidden rounded-[28px] bg-[#07111f] p-6 text-white shadow-2xl shadow-slate-950/10 sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full border border-cyan-300/10" />
        <div className="pointer-events-none absolute -bottom-48 right-32 h-80 w-80 rounded-full border border-emerald-300/10" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-cyan-300">Platform control / 01</p>
            <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Mini Browser Control</h1>
            <p className="mt-3 text-sm leading-6 text-slate-300">Ek switch se sabhi logged-in users ke Mini Browser ko live ON ya OFF karo. Page refresh karne ki zaroorat nahi.</p>
          </div>
          <div className={`flex items-center gap-3 self-start rounded-2xl border px-4 py-3 ${enabled ? "border-emerald-400/30 bg-emerald-400/10" : "border-amber-300/20 bg-amber-300/10"}`}>
            <span className={`h-3 w-3 rounded-full ${enabled ? "animate-pulse bg-emerald-400" : "bg-amber-300"}`} />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Browser status</p>
              <p className={`text-lg font-black ${enabled ? "text-emerald-300" : "text-amber-200"}`}>{enabled ? "SYSTEM ONLINE" : "SYSTEM OFFLINE"}</p>
            </div>
          </div>
        </div>
      </section>

      {error && <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</div>}
      {message && <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{message}</div>}

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.65fr)]">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-blue-600">Master switch</p>
              <h2 className="mt-2 text-xl font-extrabold text-slate-900">User browser access</h2>
              <p className="mt-1 max-w-lg text-xs leading-5 text-slate-500">ON karne par users ko Browser tab mein configured website dikhegi. OFF par sabke open browser page par turant disabled screen aa jayegi.</p>
            </div>
            <span className={`rounded-full px-3 py-1.5 text-[10px] font-black uppercase tracking-wider ${enabled ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{enabled ? "Enabled" : "Disabled"}</span>
          </div>

          <div className="mt-7 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <p className="text-sm font-extrabold text-slate-900">Mini Browser for all users</p>
              <p className="mt-1 text-xs text-slate-500">Current state: {enabled ? "ON" : "OFF"}</p>
            </div>
            <button
              type="button"
              onClick={() => save(!enabled)}
              disabled={saving || (!enabled && !url.trim())}
              aria-pressed={enabled}
              className={`min-h-14 rounded-2xl px-7 text-sm font-black tracking-wide text-white shadow-lg transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${enabled ? "bg-rose-600 shadow-rose-600/20 hover:bg-rose-700" : "bg-emerald-600 shadow-emerald-600/20 hover:bg-emerald-700"}`}
            >
              {saving ? "UPDATING..." : enabled ? "TURN BROWSER OFF" : "TURN BROWSER ON"}
            </button>
          </div>

          <div className="mt-7">
            <label htmlFor="mini-browser-url" className="mb-2 block text-xs font-bold text-slate-700">Website URL / Giftcode page route</label>
            <input
              id="mini-browser-url"
              type="url"
              inputMode="url"
              autoComplete="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://example.com/giftcode"
              className="min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-xl text-[11px] leading-5 text-slate-500">HTTPS URL paste karo. Website iframe embedding allow nahi karti toh users Open button se new tab mein khol sakte hain.</p>
              <button type="button" onClick={() => save(enabled)} disabled={saving || !changed || !url.trim()} className="min-h-11 shrink-0 rounded-xl bg-blue-600 px-5 text-xs font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40">{saving ? "Saving..." : "Save URL"}</button>
            </div>
          </div>
        </div>

        <aside className="space-y-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h3 className="text-sm font-extrabold text-slate-900">Live control status</h3>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <span className="text-xs text-slate-500">Browser</span>
                <span className={`text-xs font-bold ${enabled ? "text-emerald-700" : "text-amber-700"}`}>{enabled ? "ON" : "OFF"}</span>
              </div>
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <span className="text-xs text-slate-500">Realtime push</span>
                <span className={`text-xs font-bold ${realtime === true ? "text-emerald-700" : realtime === false ? "text-amber-700" : "text-slate-500"}`}>{realtime === true ? "Published" : realtime === false ? "Fallback" : "Ready"}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-slate-500">Last updated</span>
                <span className="text-right text-[11px] font-semibold text-slate-700">{updatedAt ? new Date(updatedAt).toLocaleString("en-IN") : "Not yet"}</span>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-cyan-100 bg-cyan-50/70 p-5 sm:p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-100 text-lg text-cyan-800">⚡</div>
            <h3 className="mt-4 text-sm font-extrabold text-cyan-950">How live switch works</h3>
            <p className="mt-2 text-xs leading-6 text-cyan-900/80">Setting MongoDB mein save hoti hai, phir Ably se connected browser tabs ko event jata hai. Realtime disconnect par users ka page 10 seconds ke andar state dobara check karta hai.</p>
          </div>
        </aside>
      </section>
    </div>
  );
}
