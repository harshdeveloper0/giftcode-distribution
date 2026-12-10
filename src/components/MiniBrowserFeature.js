"use client";

import Link from "next/link";
import { createClient } from "@ably/pubsub-device";
import { useCallback, useEffect, useState } from "react";

const CHANNEL_NAME = "mini-browser-control";
const EVENT_NAME = "mini-browser-state";

export default function MiniBrowserFeature({ view = "nav" }) {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [connection, setConnection] = useState("connecting");

  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/mini-browser/status", {
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Unable to load mini-browser status.");
      const data = await response.json();
      setEnabled(Boolean(data.enabled));
    } catch (error) {
      // Keep the last known state. Polling retries on the next interval.
      console.warn("Mini-browser status refresh failed:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let client;
    let channel;
    let cancelled = false;

    const onState = (message) => {
      const payload = message?.data || {};
      if (!cancelled && typeof payload.enabled === "boolean") {
        setEnabled(payload.enabled);
        setLoading(false);
      }
    };
    const onConnected = () => !cancelled && setConnection("connected");
    const onDisconnected = () => !cancelled && setConnection("reconnecting");
    const onFailed = () => !cancelled && setConnection("fallback");

    async function connectRealtime() {
      try {
        await loadStatus();
        if (cancelled) return;

        client = createClient({ authUrl: "/api/ably/mini-browser-token" });
        channel = client.channels.get(CHANNEL_NAME);
        client.connection.on("connected", onConnected);
        client.connection.on("disconnected", onDisconnected);
        client.connection.on("suspended", onDisconnected);
        client.connection.on("failed", onFailed);

        await channel.subscribe(EVENT_NAME, onState);
        if (!cancelled) setConnection("connected");
      } catch (error) {
        console.warn("Mini-browser realtime unavailable; polling fallback active:", error);
        if (!cancelled) setConnection("fallback");
      }
    }

    connectRealtime();
    const interval = window.setInterval(loadStatus, 10000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      if (channel) channel.unsubscribe(EVENT_NAME, onState);
      if (client) {
        client.connection.off("connected", onConnected);
        client.connection.off("disconnected", onDisconnected);
        client.connection.off("suspended", onDisconnected);
        client.connection.off("failed", onFailed);
        client.close();
      }
    };
  }, [loadStatus]);

  if (view === "nav") {
    if (loading || !enabled) return null;

    return (
      <Link
        href="/browser"
        className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
      >
        Mini Browser
      </Link>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-6">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-600">
          GiftcodeHub tools
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Mini Browser
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Browser availability is controlled by the administrator.
        </p>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Checking browser availability...
        </div>
      ) : !enabled ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
          <p className="text-sm font-bold text-amber-900">Mini Browser is currently OFF</p>
          <p className="mt-2 text-xs leading-5 text-amber-800">
            Admin ne Mini Browser temporarily disable kiya hai. Enable hote hi ye page automatically update ho jayega.
          </p>
          <Link href="/giftcode" className="mt-4 inline-flex rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm">
            Back to Giftcodes
          </Link>
        </div>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <p className="text-sm font-bold text-slate-900">Mini Browser workspace</p>
              <p className="mt-1 text-xs text-slate-500">Feature access enabled by admin</p>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">Enabled</span>
          </div>
          <div className="bg-slate-50 p-5 sm:p-8">
            <div className="mx-auto flex min-h-64 max-w-2xl flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-700">▣</span>
              <h2 className="mt-4 text-base font-bold text-slate-900">Browser access is ON</h2>
              <p className="mt-2 max-w-md text-xs leading-5 text-slate-500">
                Admin control is working. The approved website destination and browser view will be connected in the next step.
              </p>
              <p className="mt-4 text-[10px] text-slate-400">
                Live control: {connection === "connected" ? "Connected" : "Reconnecting / fallback active"}
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
