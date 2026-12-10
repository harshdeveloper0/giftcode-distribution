
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  {
    label: "Overview",
    href: "/admin/dashboard",
    icon: "▦",
    enabled: true,
  },
  {
    label: "Live Devices",
    href: "/admin/devices",
    icon: "▣",
    enabled: true,
  },
  {
    label: "Users",
    href: "/admin/users",
    icon: "♙",
    enabled: true,
  },
  {
    label: "Automation",
    href: "/admin/automation",
    icon: "⚡",
    enabled: true,
  },
  {
    label: "Mini Browser",
    href: "/admin/browser",
    icon: "◫",
    enabled: true,
  },
  {
    label: "Distribution",
    href: "/admin/distribution",
    icon: "⇧",
    enabled: true,
  },
];

export default function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-full shrink-0 border-b border-slate-200 bg-[#111827] text-white md:sticky md:top-0 md:flex md:h-screen md:w-[250px] md:flex-col md:border-b-0 md:border-r md:border-slate-800">

      {/* Brand */}
      <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5 md:px-6 md:py-7">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold shadow-lg shadow-blue-900/30">
          G
        </div>

        <div className="min-w-0">
          <h1 className="text-lg font-bold tracking-tight">
            Giftcode<span className="text-blue-400">Hub</span>
          </h1>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Administration
          </p>
        </div>
      </div>

      {/* Navigation */}
      <div className="px-3 pt-5">
        <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
          Workspace
        </p>

        <nav className="flex gap-1.5 overflow-x-auto pb-3 md:flex-col md:overflow-visible md:pb-0">
          {navigation.map((item) => {
            const active =
              item.enabled &&
              (pathname === item.href ||
                pathname.startsWith(`${item.href}/`));

            if (!item.enabled) {
              return (
                <div
                  key={item.label}
                  className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-500"
                >
                  <span className="w-5 text-center">{item.icon}</span>
                  <span>{item.label}</span>
                  <span className="ml-auto rounded-md bg-white/5 px-1.5 py-0.5 text-[9px] uppercase">
                    Soon
                  </span>
                </div>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                  active
                    ? "bg-blue-600 text-white shadow-lg shadow-blue-950/30"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="w-5 text-center text-base">
                  {item.icon}
                </span>

                <span>{item.label}</span>

                {active && (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-white" />
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Footer */}
      <div className="mt-auto hidden p-4 md:block">
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-green-400" />
            <span className="text-xs font-medium text-slate-300">
              Admin workspace
            </span>
          </div>
          <p className="mt-2 text-[11px] leading-5 text-slate-500">
            Manage users, connected devices and giftcode distribution.
          </p>
        </div>

        <p className="mt-5 px-2 text-[10px] text-slate-600">
          GiftcodeHub © {new Date().getFullYear()}
        </p>
      </div>
    </aside>
  );
}
