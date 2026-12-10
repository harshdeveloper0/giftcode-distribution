"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@ably/pubsub-device";

function formatDate(value) {
  if (!value) return "No copy activity";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function RiskBadge({ flagged, blocked, score }) {
  if (blocked) {
    return (
      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">
        Blocked
      </span>
    );
  }

  if (flagged) {
    return (
      <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700">
        Review · {score}/100
      </span>
    );
  }

  return (
    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
      Normal
    </span>
  );
}

function StatCard({ label, value, note, icon, tone = "blue" }) {
  const tones = {
    blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-700",
    slate: "bg-slate-100 text-slate-700",
    green: "bg-emerald-50 text-emerald-700",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl text-base ${tones[tone]}`}>
          {icon}
        </span>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>
      <p className="mt-1 text-[10px] text-slate-400">{note}</p>
    </div>
  );
}

export default function AutomationMonitor() {
  const [devices, setDevices] = useState([]);
  const [recentEvents, setRecentEvents] = useState([]);
  const [view, setView] = useState("devices");
  const [summary, setSummary] = useState({
    totalCopyEvents: 0,
    monitoredDevices: 0,
    flaggedDevices: 0,
    blockedDevices: 0,
  });
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [alertToast, setAlertToast] = useState(null);
  const [realtimeStatus, setRealtimeStatus] = useState("connecting");
  const previousFlaggedRef = useRef(null);
  const requestInFlightRef = useRef(false);

  const loadMonitor = useCallback(async (manual = false) => {
    if (requestInFlightRef.current) return;
    requestInFlightRef.current = true;
    if (manual) setRefreshing(true);

    try {
      const response = await fetch("/api/admin/automation", {
        cache: "no-store",
      });

      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error("Automation API returned an invalid response.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to load automation activity.");
      }

      const incomingDevices = data.devices || [];
      const currentFlagged = incomingDevices
        .filter((item) => item.flagged && item.device.status !== "blocked")
        .map((item) => item.id);

      if (previousFlaggedRef.current !== null) {
        const previous = new Set(previousFlaggedRef.current);
        const newlyFlagged = incomingDevices.find(
          (item) =>
            item.flagged &&
            item.device.status !== "blocked" &&
            !previous.has(item.id)
        );

        if (newlyFlagged) {
          setAlertToast({
            name: newlyFlagged.user.name,
            phone: newlyFlagged.user.phone,
            device: newlyFlagged.device.deviceModel,
          });
        }
      }

      previousFlaggedRef.current = currentFlagged;
      setDevices(incomingDevices);
      setRecentEvents(data.recentEvents || []);
      setSummary(data.summary || {
        totalCopyEvents: 0,
        monitoredDevices: 0,
        flaggedDevices: 0,
        blockedDevices: 0,
      });
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load automation activity.");
    } finally {
      requestInFlightRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadMonitor();
    const interval = window.setInterval(() => loadMonitor(), 10000);
    return () => window.clearInterval(interval);
  }, [loadMonitor]);

  // Admin-only realtime alerts. The API issues a subscribe-only scoped token.
  useEffect(() => {
    let client;
    let channel;
    let cancelled = false;

    const handleConnected = () => {
      if (!cancelled) setRealtimeStatus("connected");
    };
    const handleDisconnected = () => {
      if (!cancelled) setRealtimeStatus("reconnecting");
    };
    const handleFailed = () => {
      if (!cancelled) setRealtimeStatus("fallback");
    };
    const handleAlert = (message) => {
      const payload = message?.data || {};
      if (cancelled) return;

      setAlertToast({
        name: payload.userName || "User",
        phone: payload.phone || "",
        device: payload.deviceModel || payload.deviceType || "Unknown device",
      });
      loadMonitor();
    };

    async function connectAdminAlerts() {
      try {
        client = createClient({ authUrl: "/api/ably/admin-token" });
        channel = client.channels.get("automation-alerts");

        client.connection.on("connected", handleConnected);
        client.connection.on("disconnected", handleDisconnected);
        client.connection.on("suspended", handleDisconnected);
        client.connection.on("failed", handleFailed);

        await channel.subscribe("automation-alert", handleAlert);
        if (!cancelled) setRealtimeStatus("connected");
      } catch (connectionError) {
        console.warn("Admin realtime alerts unavailable; using refresh fallback:", connectionError);
        if (!cancelled) setRealtimeStatus("fallback");
      }
    }

    connectAdminAlerts();

    return () => {
      cancelled = true;
      if (channel) channel.unsubscribe("automation-alert", handleAlert);
      if (client) {
        client.connection.off("connected", handleConnected);
        client.connection.off("disconnected", handleDisconnected);
        client.connection.off("suspended", handleDisconnected);
        client.connection.off("failed", handleFailed);
        client.close();
      }
    };
  }, [loadMonitor]);

  useEffect(() => {
    if (!alertToast) return;
    const timeout = window.setTimeout(() => setAlertToast(null), 7000);
    return () => window.clearTimeout(timeout);
  }, [alertToast]);

  useEffect(() => {
    if (!message) return;
    const timeout = window.setTimeout(() => setMessage(""), 4500);
    return () => window.clearTimeout(timeout);
  }, [message]);

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return recentEvents;

    return recentEvents.filter((item) =>
      [item.userName, item.phone, item.game, item.deviceType, item.deviceModel]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [recentEvents, search]);

  const filteredDevices = useMemo(() => {
    const query = search.trim().toLowerCase();

    return devices.filter((item) => {
      const blocked = item.device.status === "blocked";
      const matchesFilter =
        filter === "all" ||
        (filter === "flagged" && item.flagged && !blocked) ||
        (filter === "blocked" && blocked);

      const text = [
        item.user?.name,
        item.user?.phone,
        item.device?.deviceType,
        item.device?.deviceModel,
        item.device?.os,
        item.device?.browser,
      ].filter(Boolean).join(" ").toLowerCase();

      return matchesFilter && (!query || text.includes(query));
    });
  }, [devices, filter, search]);

  async function updateDeviceStatus(item) {
    const currentlyBlocked = item.device.status === "blocked";
    const action = currentlyBlocked ? "unblock" : "block";

    const confirmed = window.confirm(
      currentlyBlocked
        ? `Unblock this device for ${item.user.name}? They will need to log in again.`
        : `Block ${item.user.name}'s device? Its active sessions will be revoked.`
    );

    if (!confirmed) return;

    setBusyId(item.id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/admin/automation/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error("The server returned an invalid response.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to update device.");
      }

      setMessage(data.message || "Device status updated.");
      await loadMonitor();
    } catch (err) {
      setError(err.message || "Unable to update device.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1450px] space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-600">
            Safety & activity
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Automation Monitor
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review unusual Copy-button activity by user and device.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className={`rounded-full px-2.5 py-1.5 text-[10px] font-semibold ${realtimeStatus === "connected" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
            {realtimeStatus === "connected" ? "Live alerts connected" : "10s refresh fallback"}
          </span>
          <button
          type="button"
          onClick={() => loadMonitor(true)}
          disabled={refreshing}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
        >
          {refreshing ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>
      </div>

      {alertToast && (
        <div role="alert" className="flex items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div>
            <p className="text-sm font-bold text-amber-900">Suspicious activity detected</p>
            <p className="mt-1 text-xs leading-5 text-amber-800">
              {alertToast.name} · {alertToast.phone} · {alertToast.device}
            </p>
            <p className="mt-1 text-[10px] text-amber-700">Open the flagged device below to review the activity.</p>
          </div>
          <button type="button" onClick={() => setAlertToast(null)} className="text-sm font-bold text-amber-800" aria-label="Dismiss alert">×</button>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}
      {message && (
        <div role="status" className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-700">
          {message}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Copy actions" value={loading ? "—" : summary.totalCopyEvents.toLocaleString("en-IN")} note="Last 24 hours" icon="↗" tone="blue" />
        <StatCard label="Monitored devices" value={loading ? "—" : summary.monitoredDevices} note="Devices with copy activity" icon="▣" tone="slate" />
        <StatCard label="Needs review" value={loading ? "—" : summary.flaggedDevices} note="Suspicious activity signals" icon="!" tone="amber" />
        <StatCard label="Blocked devices" value={loading ? "—" : summary.blockedDevices} note="Admin-blocked devices" icon="⊘" tone="green" />
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Activity monitor</h2>
              <p className="mt-1 text-xs text-slate-400">
                {view === "devices" ? "Review device risk and block suspicious devices." : "Latest 50 successful Copy-button actions, with server timestamps."}
              </p>
            </div>

            <div className="flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setView("devices")}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${view === "devices" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                Devices
              </button>
              <button
                type="button"
                onClick={() => setView("logs")}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${view === "logs" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                Copy log
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={view === "devices" ? "Search user, phone or device..." : "Search user, phone or game..."}
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 outline-none focus:border-blue-500"
            />
            {view === "devices" && (
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="all">All devices</option>
                <option value="flagged">Needs review</option>
                <option value="blocked">Blocked</option>
              </select>
            )}
          </div>
        </div>

        {view === "devices" ? (
          loading ? (
            <div className="p-12 text-center text-sm text-slate-500">Loading activity...</div>
          ) : filteredDevices.length === 0 ? (
            <div className="p-10 text-center sm:p-14">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-xl text-slate-500">✓</div>
              <p className="mt-3 text-sm font-semibold text-slate-800">
                {filter === "flagged" ? "No suspicious devices" : filter === "blocked" ? "No blocked devices" : "No copy activity yet"}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Copy-button activity will appear here when users copy a giftcode.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredDevices.map((item) => {
                const blocked = item.device.status === "blocked";

                return (
                  <article key={item.id} className="space-y-3 p-4 sm:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">{item.user.name}</h3>
                          <RiskBadge flagged={item.flagged} blocked={blocked} score={item.riskScore} />
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{item.user.phone}</p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {item.device.deviceType} · {item.device.deviceModel} · {item.device.os} · {item.device.browser}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => updateDeviceStatus(item)}
                        disabled={busyId === item.id}
                        className={`rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-50 ${
                          blocked
                            ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            : "border border-red-100 bg-red-50 text-red-700 hover:bg-red-100"
                        }`}
                      >
                        {busyId === item.id
                          ? "Updating..."
                          : blocked
                            ? "Unblock device"
                            : "Block device"}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-[10px] text-slate-400">Copy actions · 10 min</p>
                        <p className="mt-1 text-lg font-bold text-slate-900">{item.copyCount10m}</p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-[10px] text-slate-400">Copy actions · 24 hr</p>
                        <p className="mt-1 text-lg font-bold text-slate-900">{item.copyCount24h}</p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-[10px] text-slate-400">Risk score</p>
                        <p className={`mt-1 text-lg font-bold ${item.flagged ? "text-amber-700" : "text-slate-900"}`}>{item.riskScore}/100</p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-[10px] text-slate-400">Last copy</p>
                        <p className="mt-1 text-xs font-semibold text-slate-800">{formatDate(item.lastCopyAt)}</p>
                      </div>
                    </div>

                    {item.riskReasons?.length > 0 && (
                      <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-amber-800">Why this device was flagged</p>
                        <ul className="mt-2 space-y-1">
                          {item.riskReasons.map((reason) => (
                            <li key={reason} className="text-xs leading-5 text-amber-900">• {reason}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )
        ) : loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading copy log...</div>
        ) : filteredEvents.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No copy actions match this search.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredEvents.map((event) => (
              <div key={event.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-bold text-slate-900">{event.userName}</p>
                    <span className="text-[10px] text-slate-400">{event.phone}</span>
                    {event.flagged && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-700">Review · {event.riskScore}/100</span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {event.game} · {event.deviceType} · {event.deviceModel}
                  </p>
                </div>
                <p className="shrink-0 text-[11px] font-medium tabular-nums text-slate-600">{formatDate(event.at)}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="text-[11px] leading-5 text-slate-400">
        Detection is heuristic, not proof of automation. It records successful Copy-button actions inside GiftcodeHub only; it does not inspect clipboard contents, other apps or activity on third-party websites. Activity records are retained for 90 days.
      </p>
    </div>
  );
}
