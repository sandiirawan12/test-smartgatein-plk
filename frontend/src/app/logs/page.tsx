"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { fetchIntegrationLogs } from "@/lib/api";
import { formatTanggalWaktuWib } from "@/lib/formatDate";
import type { IntegrationLog, PaginationMeta } from "@/lib/types";

export default function IntegrationLogsPage() {
  const [logs, setLogs] = useState<IntegrationLog[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [serviceFilter, setServiceFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchIntegrationLogs({
        page,
        per_page: 15,
        service_name: serviceFilter || undefined,
        status: statusFilter || undefined,
      });
      if (res.success) {
        setLogs(res.data || []);
        setMeta(res.meta || null);
      }
    } finally {
      setLoading(false);
    }
  }, [page, serviceFilter, statusFilter]);

  useEffect(() => {
    let active = true;

    fetchIntegrationLogs({
      page,
      per_page: 15,
      service_name: serviceFilter || undefined,
      status: statusFilter || undefined,
    })
      .then((res) => {
        if (!active) return;
        if (res.success) {
          setLogs(res.data || []);
          setMeta(res.meta || null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, serviceFilter, statusFilter]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(loadLogs, 5000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Log Integrasi Gerbang
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Riwayat pengiriman laporan{" "}
            <span className="font-mono font-semibold">Coarri</span> dan perintah
            buka{" "}
            <span className="font-mono font-semibold">Barrier Gate</span>.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600"
            />
            Auto-refresh 5s
          </label>
          <button
            type="button"
            onClick={loadLogs}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <select
          value={serviceFilter}
          onChange={(e) => {
            setServiceFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="">Semua Service</option>
          <option value="COARRI_WEBHOOK">COARRI_WEBHOOK</option>
          <option value="BARRIER_GATE">BARRIER_GATE</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="">Semua Status</option>
          <option value="QUEUED">QUEUED</option>
          <option value="RETRYING">RETRYING</option>
          <option value="SUCCESS">SUCCESS</option>
          <option value="FAILED">FAILED</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading && logs.length === 0 ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Memuat log integrasi...
          </div>
        ) : logs.length === 0 ? (
          <div className="py-16 text-center">
            <Activity className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-600">
              Belum ada log pengiriman. Scan tiket masuk di halaman Gate
              Scanner untuk melihat riwayatnya di sini.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {logs.map((log) => {
              const expanded = expandedId === log.id;
              return (
                <div key={log.id} className="p-4 hover:bg-slate-50/70">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                          {log.service_name}
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-900">
                          {log.ticket?.ticket_code ?? `Ticket #${log.ticket_id}`}
                        </span>
                        {log.ticket && (
                          <span className="font-mono text-xs text-slate-500">
                            ({log.ticket.container_number})
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        Endpoint:{" "}
                        <span className="font-mono text-slate-700">
                          {log.endpoint}
                        </span>
                        <span className="mx-1.5 text-slate-300">&bull;</span>
                        <span>
                          {formatTanggalWaktuWib(log.processed_at || log.created_at)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700">
                        HTTP: {log.http_status ?? "-"}
                      </span>
                      <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700">
                        Retry: {log.retry_count}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                          log.status === "SUCCESS"
                            ? "bg-emerald-100 text-emerald-800"
                            : log.status === "FAILED"
                            ? "bg-rose-100 text-rose-800"
                            : log.status === "RETRYING"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {log.status}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(expanded ? null : log.id)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Payload
                        {expanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 md:grid-cols-2">
                      <div>
                        <div className="mb-1 text-[11px] font-bold uppercase text-slate-500">
                          Request Payload
                        </div>
                        <pre className="max-h-52 overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-[11px] text-emerald-300">
                          {JSON.stringify(log.request_payload, null, 2)}
                        </pre>
                      </div>
                      <div>
                        <div className="mb-1 text-[11px] font-bold uppercase text-slate-500">
                          Response Payload
                        </div>
                        <pre className="max-h-52 overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-[11px] text-sky-300">
                          {JSON.stringify(
                            log.response_payload ?? {
                              info: log.error_message || "Menunggu worker...",
                            },
                            null,
                            2
                          )}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span>
              Halaman {meta.current_page} dari {meta.last_page} (Total{" "}
              {meta.total} log)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={meta.current_page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={meta.current_page >= meta.last_page}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
