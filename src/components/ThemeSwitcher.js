"use client";

import { useState } from "react";
import { useTheme } from "@/components/ThemeProvider";

export default function ThemeSwitcher() {
  const [open, setOpen] = useState(false);
  const { theme, setTheme, themes } = useTheme();
  const current = themes.find((item) => item.id === theme) || themes[0];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
      >
        <span className="flex h-4 w-4 overflow-hidden rounded-full ring-1 ring-black/10">
          <span className="h-full w-1/2" style={{ background: current.swatches[0] }} />
          <span className="h-full w-1/2" style={{ background: current.swatches[1] }} />
        </span>
        <span className="hidden sm:inline">{current.label}</span>
        <span aria-hidden="true">⌄</span>
      </button>

      {open && (
        <>
          <button type="button" aria-label="Close theme menu" className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
          <div role="menu" className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl shadow-slate-900/15">
            <p className="px-3 pb-2 pt-2 text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">Choose appearance</p>
            {themes.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitemradio"
                aria-checked={theme === item.id}
                onClick={() => { setTheme(item.id); setOpen(false); }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${theme === item.id ? "bg-blue-50" : "hover:bg-slate-50"}`}
              >
                <span className="flex h-7 w-7 overflow-hidden rounded-lg ring-1 ring-black/10">
                  <span className="h-full w-1/2" style={{ background: item.swatches[0] }} />
                  <span className="h-full w-1/2" style={{ background: item.swatches[1] }} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold text-slate-800">{item.label}</span>
                  <span className="block text-[10px] text-slate-400">{item.description}</span>
                </span>
                {theme === item.id && <span className="text-xs font-black text-blue-600">✓</span>}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
