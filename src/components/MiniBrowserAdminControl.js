"use client";

import { useEffect, useState } from "react";

async function readJson(response) {
  const raw = await response.text();
  try { return raw ? JSON.parse(raw) : {}; }
  catch { throw new Error("Server se valid response nahi mila."); }
}

export default function MiniBrowserAdminControl() {
  const [enabled, setEnabled] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    try {
      const response = await fetch("/api/browser/control", { cache: "no-store" });
      const data = await readJson(response);
      if (!response.ok) throw new Error(data.message || "Status load nahi hua.");
      setEnabled(Boolean(data.enabled));
      setUpdatedAt(data.updatedAt || null);
      setError("");
    } catch (err) { setError(err.message || "Status load nahi hua."); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  async function toggle() {
    setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/browser/control", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !enabled }),
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(data.message || "Browser status update nahi hua.");
      setEnabled(Boolean(data.enabled));
      setUpdatedAt(data.updatedAt || null);
      setMessage(data.message || "All user devices updated.");
    } catch (err) { setError(err.message || "Browser status update nahi hua."); }
    finally { setSaving(false); }
  }

  if (loading) return <div className="rounded-3xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Mini Browser control load ho raha hai...</div>;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <section className="relative overflow-hidden rounded-[28px] bg-[#07111f] p-6 text-white shadow-2xl sm:p-9">
        <div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full border border-cyan-300/10" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="text-[10px] font-black uppercase tracking-[0.22em] text-cyan-300">Platform control</p><h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Mini Browser</h1><p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">Sirf ek master switch. ON karte hi users ke Giftcode page par browser option live dikhega; OFF karte hi sabke open browser views band ho jayenge.</p></div>
          <div className={`flex items-center gap-3 self-start rounded-2xl border px-4 py-3 ${enabled ? "border-emerald-400/30 bg-emerald-400/10" : "border-amber-300/20 bg-amber-300/10"}`}><span className={`h-3 w-3 rounded-full ${enabled ? "animate-pulse bg-emerald-400" : "bg-amber-300"}`} /><div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Browser status</p><p className={`text-lg font-black ${enabled ? "text-emerald-300" : "text-amber-200"}`}>{enabled ? "SYSTEM ONLINE" : "SYSTEM OFFLINE"}</p></div></div>
        </div>
      </section>
      {error && <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{error}</div>}
      {message && <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{message}</div>}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[10px] font-black uppercase tracking-[0.16em] text-blue-600">Global access</p><h2 className="mt-2 text-xl font-extrabold text-slate-900">All user devices</h2><p className="mt-1 text-xs leading-5 text-slate-500">Users apna URL khud enter karenge. Admin ko URL configure karne ki zaroorat nahi.</p></div><button type="button" onClick={toggle} disabled={saving} aria-pressed={enabled} className={`min-h-14 rounded-2xl px-8 text-sm font-black tracking-wide text-white shadow-lg transition active:scale-[0.98] disabled:opacity-50 ${enabled ? "bg-rose-600 shadow-rose-600/20 hover:bg-rose-700" : "bg-emerald-600 shadow-emerald-600/20 hover:bg-emerald-700"}`}>{saving ? "UPDATING..." : enabled ? "TURN MINI BROWSER OFF" : "TURN MINI BROWSER ON"}</button></div>
        <div className="mt-7 grid gap-3 sm:grid-cols-2"><div className="rounded-2xl bg-slate-50 p-4"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Current state</p><p className={`mt-2 text-lg font-black ${enabled ? "text-emerald-700" : "text-amber-700"}`}>{enabled ? "ON · Available to users" : "OFF · Hidden from users"}</p></div><div className="rounded-2xl bg-slate-50 p-4"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Last changed</p><p className="mt-2 text-sm font-bold text-slate-700">{updatedAt ? new Date(updatedAt).toLocaleString("en-IN") : "Not yet"}</p></div></div>
        <p className="mt-5 text-xs leading-5 text-slate-500">Live update Ably se hota hai. Realtime connection unavailable ho toh user page 10 seconds ke andar status sync kar lega.</p>
      </section>
    </div>
  );
}
