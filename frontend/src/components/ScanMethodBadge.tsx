"use client";

import React from "react";
import { Camera, ImageUp, Keyboard, Terminal } from "lucide-react";
import type { ScanMethod } from "@/lib/types";

const METHOD_META: Record<
  ScanMethod,
  { label: string; className: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  CAMERA: {
    label: "Kamera QR",
    className: "bg-sky-100 text-sky-800 border-sky-200",
    Icon: Camera,
  },
  KEYBOARD: {
    label: "Input Keyboard",
    className: "bg-indigo-100 text-indigo-800 border-indigo-200",
    Icon: Keyboard,
  },
  IMAGE_FILE: {
    label: "File QR / PDF",
    className: "bg-violet-100 text-violet-800 border-violet-200",
    Icon: ImageUp,
  },
  API: {
    label: "Direct API",
    className: "bg-slate-100 text-slate-700 border-slate-200",
    Icon: Terminal,
  },
};

export function ScanMethodBadge({
  method,
}: {
  method?: ScanMethod | string | null;
}) {
  if (!method) return null;
  const key = method.toUpperCase() as ScanMethod;
  const meta = METHOD_META[key] ?? METHOD_META.API;
  const Icon = meta.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.className}`}
    >
      <Icon className="h-3 w-3" />
      {meta.label}
    </span>
  );
}
