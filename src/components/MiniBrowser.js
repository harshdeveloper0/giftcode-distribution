"use client";

import { createClient } from "@ably/pubsub-device";
import { useCallback, useEffect, useRef, useState } from "react";

async function readJson(response) {
  const raw = await response.text();
  try { return raw ? JSON.parse(raw) : {}; }
  catch { throw new Error("Server se valid response nahi mila."); }
}

function normalizeUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) throw new Error("Website URL enter karo.");
  const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  const parsed = new URL(candidate);
  if (!["https:", "http:"].includes(parsed.protocol)) throw new Error("Sirf HTTP/HTTPS website allowed hai.");
  if (parsed.protocol === "http:" && !["localhost", "127.0.0.1"].includes(parsed.hostname)) {
    throw new Error("Public websites ke liye HTTPS URL use karo.");
  }
  return parsed.toString();
}

export default function MiniBrowser({ onOpenChange, nextCode, onCopy, copiedId }) {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [opened, setOpened] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [activeUrl, setActiveUrl] = useState("");
  const [error, setError] = useState("");
  const [frameKey, setFrameKey] = useState(0);
  const [realtime, setRealtime] = useState("connecting");
  const inFlight = useRef(false);

  const applyState = useCallback((value) => {
    const next = Boolean(value?.enabled);
    setEnabled(next);
    if (!next) {
      setOpened(false);
      onOpenChange?.(false);
    }
  }, [onOpenChange]);

  const loadControl = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const response = await fetch("/api/browser/control", { cache: "no-store" });
      const data = await readJson(response);
      if (response.status === 401) { window.location.replace("/login"); return; }
      if (!response.ok) throw new Error(data.message || "Browser status load nahi hua.");
      applyState(data);
      setError("");
    } catch (err) {
      setError(err.message || "Browser status load nahi hua.");
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [applyState]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("gifthub-mini-browser-url") || "";
      setUrlInput(saved);
      if (saved) setActiveUrl(normalizeUrl(saved));
    } catch { /* local storage can be unavailable */ }
    loadControl();

    let client;
    let channel;
    let cancelled = false;
    const onState = (message) => applyState(message?.data);
    async function connect() {
      try {
        client = createClient({ authUrl: "/api/ably/token" });
        channel = client.channels.get("mini-browser-control");
        client.connection.on("connected", () => !cancelled && setRealtime("connected"));
        client.connection.on("disconnected", () => !cancelled && setRealtime("reconnecting"));
        client.connection.on("suspended", () => !cancelled && setRealtime("reconnecting"));
        client.connection.on("failed", () => !cancelled && setRealtime("fallback"));
        await channel.subscribe("mini-browser-state", onState);
        if (!cancelled) setRealtime("connected");
      } catch (err) {
        console.warn("Mini Browser realtime unavailable:", err);
        if (!cancelled) setRealtime("fallback");
      }
    }
    connect();
    const timer = window.setInterval(loadControl, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      if (channel) channel.unsubscribe("mini-browser-state", onState);
      if (client) client.close();
    };
  }, [applyState, loadControl]);

  function openBrowser() {
    setOpened(true);
    onOpenChange?.(true);
  }

  function closeBrowser() {
    setOpened(false);
    onOpenChange?.(false);
  }

  function navigate(event) {
    event.preventDefault();
    try {
      const safe = normalizeUrl(urlInput);
      setActiveUrl(safe);
      setUrlInput(safe);
      localStorage.setItem("gifthub-mini-browser-url", safe);
      setFrameKey((value) => value + 1);
      setError("");
    } catch (err) {
      setError(err.message || "Valid URL enter karo.");
    }
  }

  if (loading) return <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-500">Mini Browser status check ho raha hai...</div>;
  if (!enabled) return null;

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" style={{ background: "var(--app-surface)", color: "var(--app-text)" }}>
      {!opened ? (
        <button type="button" onClick={openBrowser} className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-50" style={{ color: "var(--app-text)" }}>
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-xl text-white">◫</span>
            <span className="min-w-0"><span className="block text-sm font-bold">Mini Browser</span><span className="mt-0.5 block text-xs" style={{ color: "var(--app-muted)" }}>Open your website inside GiftcodeHub</span></span>
          </span>
          <span className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white">Open</span>
        </button>
      ) : (
        <div className="p-3 sm:p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div><p className="text-sm font-extrabold">Mini Browser</p><p className="mt-0.5 text-[11px]" style={{ color: "var(--app-muted)" }}>Your URL stays saved on this device.</p></div>
            <button type="button" onClick={closeBrowser} className="min-h-10 rounded-xl border px-3 text-xs font-bold" style={{ borderColor: "var(--app-border)" }}>Close ✕</button>
          </div>
          <form onSubmit={navigate} className="flex gap-2">
            <input type="text" inputMode="url" value={urlInput} onChange={(event) => setUrlInput(event.target.value)} placeholder="Enter website URL" className="min-h-12 min-w-0 flex-1 rounded-xl border px-3 text-sm outline-none focus:border-blue-500" style={{ background: "var(--app-subtle)", color: "var(--app-text)", borderColor: "var(--app-border)" }} />
            <button type="submit" className="min-h-12 shrink-0 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white">Go</button>
          </form>
          {error && <p role="alert" className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}
          {activeUrl ? (
            <>
              {nextCode && (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-3 py-3">
                  <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-wide text-blue-700">Next available code · {nextCode.game}</p><code className="mt-1 block break-all text-sm font-black text-slate-900">{nextCode.code}</code></div>
                  <button type="button" onClick={() => onCopy?.(nextCode)} className="min-h-10 shrink-0 rounded-lg bg-blue-600 px-3 text-xs font-bold text-white">{copiedId === nextCode.id ? "Copied ✓" : "Copy"}</button>
                </div>
              )}
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2" style={{ background: "var(--app-subtle)" }}>
                <p className="min-w-0 truncate text-xs font-semibold" style={{ color: "var(--app-muted)" }}>{activeUrl}</p>
                <div className="flex shrink-0 gap-2">
                  <button type="button" onClick={() => setFrameKey((value) => value + 1)} className="rounded-lg border px-3 py-2 text-xs font-bold" style={{ borderColor: "var(--app-border)" }}>↻</button>
                  <a href={activeUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white">Open tab ↗</a>
                </div>
              </div>
              <div className="mt-3 h-[min(68dvh,760px)] min-h-[420px] overflow-hidden rounded-xl border" style={{ borderColor: "var(--app-border)" }}>
                <iframe key={`${activeUrl}-${frameKey}`} title="GiftcodeHub user mini browser" src={activeUrl} className="h-full w-full border-0 bg-white" loading="eager" referrerPolicy="strict-origin-when-cross-origin" allow="clipboard-read; clipboard-write; autoplay; fullscreen" sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation" />
              </div>
              <p className="mt-2 text-[10px] leading-5" style={{ color: "var(--app-muted)" }}>Some websites block embedded browsing. If the page does not load, use Open tab. GiftcodeHub cannot control another website's page or buttons across origins.</p>
            </>
          ) : (
            <div className="mt-3 rounded-xl border border-dashed p-8 text-center" style={{ borderColor: "var(--app-border)" }}><p className="text-sm font-bold">Enter a website to start</p><p className="mt-1 text-xs" style={{ color: "var(--app-muted)" }}>Paste the page URL above and tap Go.</p></div>
          )}
        </div>
      )}
      <div className="flex items-center justify-between border-t px-3 py-2 text-[10px]" style={{ borderColor: "var(--app-border)", color: "var(--app-muted)" }}><span>{realtime === "connected" ? "● Live admin control" : "○ Auto-sync enabled"}</span><span>{opened ? "Browser mode" : "Available"}</span></div>
    </section>
  );
}
