"use client";

import React from "react";
import Link from "next/link";
import { RefreshCw, WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-xs">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
        <WifiOff className="h-8 w-8" />
      </div>
      <h1 className="mt-5 text-xl font-bold text-slate-900">
        Tidak Ada Koneksi Internet
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Perangkat sedang offline. Periksa sambungan jaringan untuk memuat data
        tiket atau memindai gerbang masuk.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" />
          Muat Ulang
        </button>
        <Link
          href="/"
          className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Kembali ke Dashboard
        </Link>
      </div>
    </div>
  );
}
