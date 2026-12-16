"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Container,
  Eye,
  FileDown,
  Loader2,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ServerCrash,
} from "lucide-react";
import { CreateTicketModal } from "@/components/CreateTicketModal";
import { ScanMethodBadge } from "@/components/ScanMethodBadge";
import { TicketDetailModal } from "@/components/TicketDetailModal";
import { fetchTickets, getGatePassPdfUrl } from "@/lib/api";
import { formatTanggalWaktuWib } from "@/lib/formatDate";
import type { PaginationMeta, Ticket, TicketStats } from "@/lib/types";

export default function DashboardPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [stats, setStats] = useState<TicketStats | null>(null);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [searchInput, setSearchInput] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchTickets({
        page,
        per_page: 10,
        status: statusFilter || undefined,
        search: debouncedSearch || undefined,
      });

      if (res.success) {
        setTickets(res.data || []);
        setMeta(res.meta || null);
        if (res.meta?.stats) {
          setStats(res.meta.stats);
        }
      } else {
        setError(res.message || "Gagal memuat data tiket.");
      }
    } catch {
      setError("Tidak dapat terhubung ke server API.");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, debouncedSearch]);

  useEffect(() => {
    let active = true;

    fetchTickets({
      page,
      per_page: 10,
      status: statusFilter || undefined,
      search: debouncedSearch || undefined,
    })
      .then((res) => {
        if (!active) return;
        if (res.success) {
          setTickets(res.data || []);
          setMeta(res.meta || null);
          if (res.meta?.stats) {
            setStats(res.meta.stats);
          }
          setError(null);
        } else {
          setError(res.message || "Gagal memuat data tiket.");
        }
      })
      .catch(() => {
        if (active) setError("Tidak dapat terhubung ke server API.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, statusFilter, debouncedSearch]);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Monitoring Tiket Gate-In
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Daftar muatan masuk TPS, cetak PDF Gate Pass, dan pantau status
            gerbang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/scanner"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <QrCode className="h-4 w-4 text-emerald-600" />
            Buka Scanner
          </Link>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Buat Tiket Baru
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Tiket</span>
            <Container className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {stats?.total_tickets ?? "-"}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-amber-700">
            <span>Menunggu (PENDING)</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-900">
            {stats?.pending_tickets ?? "-"}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-700">
            <span>Masuk (SCANNED_IN)</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-900">
            {stats?.scanned_in_tickets ?? "-"}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Integrasi Sukses / Gagal</span>
            <ServerCrash className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-700">
              {stats?.integration_success ?? "-"}
            </span>
            <span className="text-sm text-slate-400">/</span>
            <span className="text-lg font-semibold text-rose-600">
              {stats?.integration_failed ?? "-"}
            </span>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari kode tiket, nomor kontainer, nomor polisi, atau sopir..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-10 pr-4 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { value: "", label: "Semua" },
            { value: "PENDING", label: "PENDING" },
            { value: "SCANNED_IN", label: "SCANNED_IN" },
          ].map((tab) => (
            <button
              key={tab.value || "ALL"}
              type="button"
              onClick={() => {
                setStatusFilter(tab.value);
                setPage(1);
              }}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                statusFilter === tab.value
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}

          <button
            type="button"
            onClick={loadTickets}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Tickets Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading && tickets.length === 0 ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Memuat daftar tiket...
          </div>
        ) : tickets.length === 0 ? (
          <div className="py-16 text-center">
            <Container className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-600">
              Belum ada tiket yang sesuai filter.
            </p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Buat Tiket Pertama
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Kode Tiket</th>
                  <th className="px-4 py-3.5">Kontainer</th>
                  <th className="px-4 py-3.5">Truk &amp; Sopir</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Waktu Masuk</th>
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tickets.map((ticket) => (
                  <tr key={ticket.id} className="hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => setSelectedTicketId(ticket.id)}
                        className="font-mono text-xs font-bold text-slate-900 underline decoration-slate-300 underline-offset-4 hover:text-emerald-700"
                      >
                        {ticket.ticket_code}
                      </button>
                      {ticket.cargo_type && (
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {ticket.cargo_type}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono font-semibold text-slate-800">
                      {ticket.container_number}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-mono text-xs font-semibold text-slate-800">
                        {ticket.plate_number}
                      </div>
                      <div className="text-xs text-slate-500">
                        {ticket.driver_name}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                          ticket.status === "SCANNED_IN"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {ticket.status === "SCANNED_IN" ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <Clock className="h-3.5 w-3.5" />
                        )}
                        {ticket.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600">
                      {ticket.scanned_in_at ? (
                        <div>
                          <div>
                            {formatTanggalWaktuWib(ticket.scanned_in_at)}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                            <span>{ticket.gate_lane}</span>
                            <ScanMethodBadge method={ticket.scan_method} />
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">Belum masuk</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedTicketId(ticket.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          title="Lihat Detail & QR"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Detail
                        </button>
                        <a
                          href={getGatePassPdfUrl(ticket.id)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                          title="Unduh PDF Gate Pass"
                        >
                          <FileDown className="h-3.5 w-3.5" />
                          PDF
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span>
              Halaman {meta.current_page} dari {meta.last_page} (Total{" "}
              {meta.total} tiket)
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

      <CreateTicketModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(createdTicket) => {
          loadTickets();
          setSelectedTicketId(createdTicket.id);
        }}
      />

      <TicketDetailModal
        ticketId={selectedTicketId}
        onClose={() => setSelectedTicketId(null)}
      />
    </div>
  );
}
