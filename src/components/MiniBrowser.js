"use client";

import { createClient } from "@ably/pubsub-device";
import { useCallback, useEffect, useRef, useState } from "react";

function safeJson(response) {
  return response.text().then((raw) => {
    try {
      return raw ? JSON.parse(raw) : {};
    } catch {
      throw new Error("Server se valid response nahi mila. Thodi der baad try karo.");
    }
  });
}

export default function MiniBrowser() {
  const [control, setControl] = useState({ enabled: false, url: "", updatedAt: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [realtime, setRealtime] = useState("connecting");
  const [frameKey, setFrameKey] = useState(0);
  const inFlightRef = useRef(false);

  const loadControl = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    try {
      const response = await fetch("/api/browser/control", { cache: "no-store" });
      const data = await safeJson(response);
      if (response.status === 401) {
        window.location.replace("/login");
        return;
      }
      if (!response.ok) throw new Error(data.message || "Browser status load nahi hua.");
      setControl({ enabled: Boolean(data.enabled), url: data.url || "", updatedAt: data.updatedAt || null });
      setError("");
    } catch (loadError) {
      setError(loadError.message || "Browser status load nahi hua.");
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadControl();

    let client;
    let channel;
    let cancelled = false;

    const onStateChange = (message) => {
      const next = message?.data;
      if (!next || typeof next.enabled !== "boolean") return;
      setControl({ enabled: next.enabled, url: next.url || "", updatedAt: next.updatedAt || null });
      setError("");
      if (!next.enabled) setFrameKey((value) => value + 1);
    };

    const updateStatus = (status) => {
      if (!cancelled) setRealtime(status);
    };

    async function connect() {
      try {
        client = createClient({ authUrl: "/api/ably/token" });
        channel = client.channels.get("mini-browser-control");
        client.connection.on("connected", () => updateStatus("connected"));
        client.connection.on("disconnected", () => updateStatus("reconnecting"));
        client.connection.on("suspended", () => updateStatus("reconnecting"));
        client.connection.on("failed", () => updateStatus("fallback"));
        await channel.subscribe("mini-browser-state", onStateChange);
        updateStatus("connected");
      } catch (connectionError) {
        console.warn("Mini browser realtime connection unavailable:", connectionError);
        updateStatus("fallback");
      }
    }

    connect();

    const interval = window.setInterval(loadControl, 10000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      if (channel) channel.unsubscribe("mini-browser-state", onStateChange);
      if (client) client.close();
    };
  }, [loadControl]);

  function refreshFrame() {
    setFrameKey((value) => value + 1);
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-6xl px-3 py-8 sm:px-6">
        <div className="animate-pulse rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Mini Browser status check ho raha hai...
        </div>
      </div>
    );
  }

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-150px)] w-full max-w-[1500px] flex-col gap-4 px-3 pb-28 pt-4 sm:px-6 sm:pb-8 sm:pt-6">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-2xl">
              ◫
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">GiftcodeHub Workspace</p>
              <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Mini Browser</h1>
              <p className="mt-1 max-w-xl text-xs leading-5 text-slate-300 sm:text-sm">
                Admin-controlled website view. Availability changes live without refreshing this page.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start rounded-full border border-white/10 bg-white/10 px-3 py-2 text-[11px] font-semibold">
            <span className={`h-2 w-2 rounded-full ${realtime === "connected" ? "bg-emerald-400" : "bg-amber-300"}`} />
            {realtime === "connected" ? "Live connection" : "Sync fallback"}
          </div>
        </div>

        {error && (
          <div className="border-b border-rose-100 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 sm:px-6">
            {error}
          </div>
        )}

        {!control.enabled ? (
          <div className="flex min-h-[360px] flex-col items-center justify-center px-6 py-12 text-center sm:min-h-[460px]">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-slate-100 text-4xl text-slate-400">◫</div>
            <h2 className="mt-6 text-xl font-bold text-slate-900">Mini Browser is currently OFF</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
              Admin ne browser access temporarily disable kiya hua hai. Jaise hi admin ON karega, ye page automatically active ho jayega.
            </p>
            <span className="mt-5 rounded-full bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-700">Waiting for admin</span>
          </div>
        ) : !control.url ? (
          <div className="flex min-h-[360px] flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-blue-50 text-4xl text-blue-600">↗</div>
            <h2 className="mt-6 text-xl font-bold text-slate-900">Browser is ON</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">Admin ko website URL configure karna baaki hai. URL save hote hi browser yahan load ho jayega.</p>
          </div>
        ) : (
          <div className="p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2.5 sm:p-3">
              <div className="flex min-w-0 flex-1 items-center gap-2 px-1">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-sm text-emerald-700">●</span>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Secure website</p>
                  <p className="truncate text-xs font-semibold text-slate-700">{control.url}</p>
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <button type="button" onClick={refreshFrame} className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 active:scale-[0.98]">↻ Refresh</button>
                <a href={control.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center rounded-xl bg-slate-900 px-3 text-xs font-bold text-white active:scale-[0.98]">Open ↗</a>
              </div>
            </div>

            <div className="relative h-[68dvh] min-h-[480px] overflow-hidden rounded-2xl border border-slate-200 bg-white sm:h-[72dvh] sm:min-h-[600px]">
              <iframe
                key={`${control.url}-${frameKey}`}
                title="GiftcodeHub Mini Browser"
                src={control.url}
                className="h-full w-full border-0 bg-white"
                loading="eager"
                referrerPolicy="no-referrer"
                allow="clipboard-read; clipboard-write; autoplay; fullscreen"
                sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
              />
            </div>
            <p className="px-1 pt-3 text-[10px] leading-5 text-slate-500">
              Note: Kuch websites apni security policy ki wajah se embedded view block karti hain. Aisa hone par Open button se website new tab mein khol sakte ho.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
