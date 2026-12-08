
"use client";

import { useEffect, useMemo, useState } from "react";

function formatDate(value) {
  if (!value) return "Unknown";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Unknown";

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function DeviceCard({ device }) {
  const isDesktop = device.deviceType === "desktop";

  return (
    <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/30 transition hover:border-blue-200 hover:shadow-md">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-lg text-blue-700">
            {isDesktop ? "▣" : "▤"}
          </div>

          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-slate-900">
              {device.user?.name || "Unknown user"}
            </h3>

            <p className="mt-1 break-all text-xs text-slate-400">
              {device.user?.phone || "Unknown phone"}
            </p>
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Online
        </span>
      </div>

      <div className="my-4 border-t border-slate-100" />

      <div className="space-y-3">
        {[
          [
            "Device",
            `${device.deviceType || "Other"} · ${device.deviceModel || "Unknown"}`,
          ],
          ["Operating system", device.os],
          ["Browser", device.browser],
          ["IP address", device.ipAddress],
        ].map(([label, value]) => (
          <div
            key={label}
            className="grid min-w-0 grid-cols-[105px_minmax(0,1fr)] gap-2 text-xs"
          >
            <span className="text-slate-400">{label}</span>

            <span className="min-w-0 break-all text-right font-medium text-slate-700">
              {value || "Unknown"}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <span className="text-[10px] text-slate-400">
          Last active
        </span>

        <span className="text-right text-[10px] font-medium text-slate-600">
          {formatDate(device.lastSeenAt)}
        </span>
      </div>
    </article>
  );
}

function DeviceGroup({ title, subtitle, devices }) {
  return (
    <section className="min-w-0 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900">
            {title}
          </h2>

          <p className="mt-1 text-xs text-slate-400">
            {subtitle}
          </p>
        </div>

        <span className="shrink-0 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
          {devices.length}
        </span>
      </div>

      {devices.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-5 py-8 text-center">
          <p className="text-sm font-medium text-slate-600">
            No devices found
          </p>

          <p className="mt-1 text-xs text-slate-400">
            Currently no matching devices are online.
          </p>
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {devices.map((device) => (
            <DeviceCard key={device.id} device={device} />
          ))}
        </div>
      )}
    </section>
  );
}

export default function DeviceApproval() {
  const [devices, setDevices] = useState([]);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  async function loadDevices(manual = false) {
    if (manual) setRefreshing(true);

    try {
      const response = await fetch("/api/admin/devices", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load devices."
        );
      }

      setDevices(data.devices || []);
      setLastUpdated(new Date());
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load devices.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadDevices();

    const interval = setInterval(() => {
      loadDevices();
    }, 15000);

    return () => clearInterval(interval);
  }, []);

  // Device filtering
  const filteredDevices = useMemo(() => {
    const query = search.trim().toLowerCase();

    return devices.filter((device) => {
      const matchesType =
        type === "all" || device.deviceType === type;

      const matchesSearch =
        !query ||
        device.user?.name?.toLowerCase().includes(query) ||
        device.user?.phone?.includes(query) ||
        device.os?.toLowerCase().includes(query) ||
        device.browser?.toLowerCase().includes(query) ||
        device.ipAddress?.toLowerCase().includes(query) ||
        device.deviceModel?.toLowerCase().includes(query);

      return matchesType && matchesSearch;
    });
  }, [devices, search, type]);

  // Summary counts
  const counts = {
    total: devices.length,

    android: devices.filter(
      (d) => d.deviceType === "android"
    ).length,

    desktop: devices.filter(
      (d) => d.deviceType === "desktop"
    ).length,

    ios: devices.filter(
      (d) => d.deviceType === "ios"
    ).length,
  };

  const groups = [
    {
      key: "android",
      title: "Android Devices",
      subtitle: "Users connected through Android",
    },
    {
      key: "desktop",
      title: "Desktop Devices",
      subtitle: "Windows, macOS and Linux devices",
    },
    {
      key: "ios",
      title: "iOS Devices",
      subtitle: "Users connected through iPhone or iPad",
    },
  ];

  const otherDevices = filteredDevices.filter(
    (device) =>
      !["android", "desktop", "ios"].includes(
        device.deviceType
      )
  );

  const showOtherGroup = [
    "all",
    "other",
    "tablet",
  ].includes(type);

  const otherTitle =
    type === "tablet"
      ? "Tablet Devices"
      : type === "other"
        ? "Other Devices"
        : "Other & Tablet Devices";

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1500px] space-y-7">

      {/* Header */}
      <div className="flex min-w-0 flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-600">
            Monitoring
          </p>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Live Devices
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Monitor active user sessions and connected devices.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-[10px] text-slate-400">
              Last updated
            </p>

            <p className="mt-1 text-xs font-medium text-slate-600">
              {lastUpdated
                ? lastUpdated.toLocaleTimeString()
                : "—"}
            </p>
          </div>

          <button
            onClick={() => loadDevices(true)}
            disabled={refreshing}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50 sm:w-auto"
          >
            {refreshing ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="break-words rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          [
            "Total Online",
            counts.total,
            "All connected devices",
            "bg-blue-50 text-blue-700",
            "◉",
          ],
          [
            "Android",
            counts.android,
            "Android devices",
            "bg-emerald-50 text-emerald-700",
            "▤",
          ],
          [
            "Desktop",
            counts.desktop,
            "Desktop devices",
            "bg-violet-50 text-violet-700",
            "▣",
          ],
          [
            "iOS",
            counts.ios,
            "iPhone and iPad",
            "bg-amber-50 text-amber-700",
            "▤",
          ],
        ].map(([label, value, note, color, icon]) => (
          <div
            key={label}
            className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">
                {label}
              </p>

              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base ${color}`}
              >
                {icon}
              </span>
            </div>

            <p className="mt-3 text-2xl font-bold text-slate-900">
              {loading ? "—" : value}
            </p>

            <p className="mt-1 text-[10px] text-slate-400">
              {note}
            </p>
          </div>
        ))}
      </div>

      {/* Search & Filter */}
      <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search user, phone, IP, browser..."
          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
        />

        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none focus:border-blue-500 sm:w-auto"
        >
          <option value="all">All devices</option>
          <option value="android">Android</option>
          <option value="desktop">Desktop</option>
          <option value="ios">iOS</option>
          <option value="tablet">Tablet</option>
          <option value="other">Other</option>
        </select>
      </div>

      {/* Device Groups */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading connected devices...
        </div>
      ) : filteredDevices.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <p className="font-semibold text-slate-700">
            No matching devices
          </p>

          <p className="mt-1 text-xs text-slate-400">
            Try changing your search or device filter.
          </p>
        </div>
      ) : (
        <div className="min-w-0 space-y-8">
          {groups
            .filter(
              (group) =>
                type === "all" || type === group.key
            )
            .map((group) => (
              <DeviceGroup
                key={group.key}
                title={group.title}
                subtitle={group.subtitle}
                devices={filteredDevices.filter(
                  (device) =>
                    device.deviceType === group.key
                )}
              />
            ))}

          {showOtherGroup && (
            <DeviceGroup
              title={otherTitle}
              subtitle="Tablets and unidentified devices"
              devices={otherDevices}
            />
          )}
        </div>
      )}
    </div>
  );
}
