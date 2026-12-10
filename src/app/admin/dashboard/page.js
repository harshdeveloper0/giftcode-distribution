
import Link from "next/link";

import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";
import Device from "@/models/Device";

function StatCard({ label, value, note, icon, accent }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/30 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">
            {label}
          </p>

          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
            {value.toLocaleString("en-IN")}
          </p>
        </div>

        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl text-lg ${accent}`}
        >
          {icon}
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-400">{note}</p>
    </div>
  );
}

function formatDate(value) {
  if (!value) return "No activity recorded";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function DeviceType({ type }) {
  const label = {
    android: "Android",
    ios: "iOS",
    desktop: "Desktop",
    tablet: "Tablet",
  }[type] || "Other";

  return (
    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium capitalize text-slate-600">
      {label}
    </span>
  );
}

export default async function AdminDashboardPage() {
  await connectDB();

  const onlineSince = new Date(Date.now() - 2 * 60 * 1000);

  const onlineFilter = {
    status: "approved",
    lastSeenAt: { $gte: onlineSince },
  };

  const [
    totalUsers,
    activeUsers,
    onlineDevices,
    onlineDeviceRecords,
  ] = await Promise.all([
    User.countDocuments({ role: "user" }),

    User.countDocuments({
      role: "user",
      isActive: true,
    }),

    Device.countDocuments(onlineFilter),

    Device.find(onlineFilter)
      .populate("userId", "name phone role isActive")
      .sort({ lastSeenAt: -1 })
      .limit(6)
      .lean(),
  ]);



  // Count all unique currently online users, not just the six recent records.
  const allOnlineUserIds = await Device.distinct(
    "userId",
    onlineFilter
  );

  const onlineUsers = await User.countDocuments({
    _id: { $in: allOnlineUserIds },
    role: "user",
    isActive: true,
  });

  const recentDevices = onlineDeviceRecords.filter(
    (device) =>
      device.userId?.role === "user" &&
      device.userId?.isActive !== false
  );

  const androidCount = await Device.countDocuments({
    ...onlineFilter,
    deviceType: "android",
  });

  const desktopCount = await Device.countDocuments({
    ...onlineFilter,
    deviceType: "desktop",
  });

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-7">

      {/* Welcome */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#172554] via-[#1e40af] to-[#2563eb] p-6 text-white shadow-lg shadow-blue-900/10 sm:p-8">
        <div className="absolute -right-16 -top-28 h-72 w-72 rounded-full border border-white/10" />
        <div className="absolute -bottom-36 right-36 h-72 w-72 rounded-full border border-white/10" />

        <div className="relative max-w-xl">
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-200">
            Dashboard Overview
          </span>

          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Welcome to your workspace.
          </h1>

          <p className="mt-2 text-sm leading-6 text-blue-100">
            Monitor your registered users, connected devices and
            platform activity from one place.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/admin/users"
              className="rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-blue-800 transition hover:bg-blue-50"
            >
              Manage Users →
            </Link>

            <Link
              href="/admin/devices"
              className="rounded-lg border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              View Devices
            </Link>

            <Link
              href="/admin/automation"
              className="rounded-lg border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              Automation Monitor
            </Link>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Platform Statistics
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Current account and device overview
            </p>
          </div>

          <span className="rounded-full bg-green-50 px-3 py-1 text-[10px] font-semibold text-green-700">
            Live data
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Users"
            value={totalUsers}
            note="All registered user accounts"
            icon="♙"
            accent="bg-blue-50 text-blue-700"
          />

          <StatCard
            label="Active Accounts"
            value={activeUsers}
            note="Accounts currently enabled"
            icon="✓"
            accent="bg-emerald-50 text-emerald-700"
          />

          <StatCard
            label="Online Users"
            value={onlineUsers}
            note="Unique users active recently"
            icon="◉"
            accent="bg-violet-50 text-violet-700"
          />

          <StatCard
            label="Connected Devices"
            value={onlineDevices}
            note="Devices with recent heartbeat"
            icon="▣"
            accent="bg-amber-50 text-amber-700"
          />
        </div>
      </section>

      {/* Online devices */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/30">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="font-bold text-slate-900">
              Recently Active Devices
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Users currently active on the platform
            </p>
          </div>

          <Link
            href="/admin/devices"
            className="text-xs font-semibold text-blue-600 hover:text-blue-800"
          >
            View all devices →
          </Link>
        </div>

        {recentDevices.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-xl text-slate-400">
              ▣
            </div>
            <p className="mt-4 text-sm font-semibold text-slate-700">
              No active devices
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Devices will appear here when users are online.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentDevices.map((device) => (
              <div
                key={device._id.toString()}
                className="flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    {device.deviceType === "desktop" ? "▣" : "▤"}
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-800">
                      {device.userId.name}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-400">
                      {device.userId.phone}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                  <DeviceType type={device.deviceType} />

                  <span className="max-w-[170px] truncate text-xs text-slate-500">
                    {device.os} · {device.browser}
                  </span>

                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Online
                  </span>

                  <span className="text-[10px] text-slate-400">
                    {formatDate(device.lastSeenAt)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 border-t border-slate-100 bg-slate-50/70">
          <div className="p-4 text-center">
            <p className="text-xl font-bold text-slate-900">
              {androidCount}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Android devices
            </p>
          </div>

          <div className="border-l border-slate-200 p-4 text-center">
            <p className="text-xl font-bold text-slate-900">
              {desktopCount}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Desktop devices
            </p>
          </div>
        </div>
      </section>

      {/* Quick links */}
      <section>
        <h2 className="mb-4 text-base font-bold text-slate-900">
          Quick Access
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/admin/users"
            className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-blue-200 hover:shadow-md"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-lg text-blue-700">
              ♙
            </span>
            <h3 className="mt-4 text-sm font-bold text-slate-900">
              User Management
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Search users, view account details and manage access.
            </p>
            <p className="mt-4 text-xs font-semibold text-blue-600 group-hover:translate-x-1">
              Open module →
            </p>
          </Link>

          <Link
            href="/admin/devices"
            className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-blue-200 hover:shadow-md"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-lg text-violet-700">
              ▣
            </span>
            <h3 className="mt-4 text-sm font-bold text-slate-900">
              Live Devices
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Monitor Android, desktop and other connected devices.
            </p>
            <p className="mt-4 text-xs font-semibold text-blue-600 group-hover:translate-x-1">
              Open module →
            </p>
          </Link>
        </div>
      </section>
    </div>
  );
}
