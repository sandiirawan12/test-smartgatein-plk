"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Check,
  Copy,
  FileDown,
  Loader2,
  QrCode,
  X,
} from "lucide-react";
import { fetchTicketDetail, getGatePassPdfUrl } from "@/lib/api";
import { formatTanggalWaktuWib } from "@/lib/formatDate";
import { ScanMethodBadge } from "@/components/ScanMethodBadge";
import type { Ticket } from "@/lib/types";

interface TicketDetailModalProps {
  ticketId: number | null;
  onClose: () => void;
}

export function TicketDetailModal({
  ticketId,
  onClose,
}: TicketDetailModalProps) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!ticketId) {
      return;
    }

    let cancelled = false;

    fetchTicketDetail(ticketId)
      .then((res) => {
        if (!cancelled && res.success) {
          setTicket(res.data);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [ticketId]);

  if (!ticketId) return null;

  const activeTicket = ticket && ticket.id === ticketId ? ticket : null;
  const isLoading = loading || !activeTicket;

  const copyCode = async () => {
    if (!activeTicket) return;
    await navigator.clipboard.writeText(activeTicket.ticket_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            Detail Tiket
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {isLoading || !activeTicket ? (
            <div className="flex items-center justify-center py-12 text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Memuat detail tiket...
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                <div className="sm:col-span-2 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-base font-bold text-slate-900">
                      {activeTicket.ticket_code}
                    </span>
                    <button
                      type="button"
                      onClick={copyCode}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          Tersalin
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Salin Kode
                        </>
                      )}
                    </button>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        activeTicket.status === "SCANNED_IN"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {activeTicket.status}
                    </span>
                  </div>

                  <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Nomor Kontainer</dt>
                      <dd className="font-mono font-semibold text-slate-900">
                        {activeTicket.container_number}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">No. Polisi Truk</dt>
                      <dd className="font-mono font-semibold text-slate-900">
                        {activeTicket.plate_number}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Nama Sopir</dt>
                      <dd className="font-medium text-slate-900">
                        {activeTicket.driver_name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Jenis Muatan</dt>
                      <dd className="font-medium text-slate-900">
                        {activeTicket.cargo_type || "-"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Jalur Gerbang</dt>
                      <dd className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
                        <span>{activeTicket.gate_lane || "-"}</span>
                        <ScanMethodBadge method={activeTicket.scan_method} />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Waktu Masuk</dt>
                      <dd className="font-medium text-slate-900">
                        {formatTanggalWaktuWib(
                          activeTicket.scanned_in_at,
                          "Belum masuk"
                        )}
                      </dd>
                    </div>
                  </dl>

                  {activeTicket.notes && (
                    <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
                      <span className="font-semibold">Catatan:</span>{" "}
                      {activeTicket.notes}
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                  {activeTicket.qr_data_uri ? (
                    <Image
                      src={activeTicket.qr_data_uri}
                      alt={`QR ${activeTicket.ticket_code}`}
                      width={144}
                      height={144}
                      unoptimized
                      className="h-36 w-36 rounded-lg border border-slate-200 bg-white p-1.5"
                    />
                  ) : (
                    <QrCode className="h-24 w-24 text-slate-400" />
                  )}
                  <p className="mt-2 text-[11px] text-slate-500">
                    Tunjukkan QR ini di gerbang masuk
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                <a
                  href={getGatePassPdfUrl(activeTicket.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  <FileDown className="h-4 w-4" />
                  Unduh Gate Pass (PDF)
                </a>

                {activeTicket.status === "PENDING" && (
                  <Link
                    href={`/scanner?code=${encodeURIComponent(activeTicket.ticket_code)}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    <QrCode className="h-4 w-4" />
                    Scan di Gerbang
                  </Link>
                )}
              </div>

              {activeTicket.integration_logs && activeTicket.integration_logs.length > 0 && (
                <div className="space-y-2 border-t border-slate-200 pt-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Log Pengiriman Gerbang &amp; Coarri
                  </h3>
                  <div className="space-y-2">
                    {activeTicket.integration_logs.map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <span className="font-mono font-semibold text-slate-900">
                            {log.service_name}
                          </span>
                          <span className="ml-2 text-slate-500">
                            HTTP {log.http_status ?? "-"} &bull; Retry:{" "}
                            {log.retry_count} &bull;{" "}
                            {formatTanggalWaktuWib(log.processed_at || log.created_at)}
                          </span>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            log.status === "SUCCESS"
                              ? "bg-emerald-100 text-emerald-800"
                              : log.status === "FAILED"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {log.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
