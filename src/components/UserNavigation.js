"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/giftcode", label: "Giftcodes", icon: "▤" },
  { href: "/browser", label: "Mini Browser", icon: "◫" },
];

export default function UserNavigation() {
  const pathname = usePathname();

  return (
    <>
      <nav aria-label="Main navigation" className="mx-auto hidden w-full max-w-7xl gap-2 px-6 pt-3 sm:flex">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition ${active ? "bg-blue-50 text-blue-700" : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"}`}
            >
              <span className="text-base">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-3 pb-[max(env(safe-area-inset-bottom),10px)] pt-2 shadow-[0_-8px_30px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-2 gap-2">
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition ${active ? "bg-blue-50 text-blue-700" : "text-slate-500 active:bg-slate-100"}`}
              >
                <span className="text-lg leading-5">{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
