"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Download,
  LayoutDashboard,
  QrCode,
  Wifi,
  WifiOff,
} from "lucide-react";
import { usePwa } from "./PwaProvider";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard Tiket", icon: LayoutDashboard },
  { href: "/scanner", label: "Gate Scanner", icon: QrCode },
  { href: "/logs", label: "Integration Logs", icon: Activity },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isOnline, canInstall, promptInstall } = usePwa();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-slate-900 text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div>
              <div className="text-base font-bold tracking-tight">
                Smart Gate-In TPS
              </div>
              <div className="text-xs text-slate-400">
                Gerbang Masuk Kontainer TPS
              </div>
            </div>
          </Link>

          <nav className="flex items-center gap-1.5 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${active
                      ? "bg-emerald-500 text-slate-950 shadow-sm"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                    }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {canInstall && (
              <button
                type="button"
                onClick={promptInstall}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
              >
                <Download className="h-3.5 w-3.5" />
                Install App
              </button>
            )}

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${isOnline
                  ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                  : "bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40"
                }`}
            >
              {isOnline ? (
                <>
                  <Wifi className="h-3.5 w-3.5" />
                  Online
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5" />
                  Offline
                </>
              )}
            </span>
          </div>
        </div>

        {!isOnline && (
          <div className="bg-amber-500 px-4 py-1.5 text-center text-xs font-semibold text-slate-950">
            Koneksi terputus — Data gerbang dan pemindaian membutuhkan jaringan
            aktif.
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        Smart Gate-In TPS
      </footer>
    </div>
  );
}
