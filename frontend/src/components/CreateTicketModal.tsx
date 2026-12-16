"use client";

import React, { useState } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { createTicket } from "@/lib/api";
import type { Ticket } from "@/lib/types";

interface CreateTicketModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (ticket: Ticket) => void;
}

export function CreateTicketModal({
  open,
  onClose,
  onCreated,
}: CreateTicketModalProps) {
  const [containerNumber, setContainerNumber] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [driverName, setDriverName] = useState("");
  const [cargoType, setCargoType] = useState("FCL 40FT");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setFieldErrors({});

    try {
      const { status, body } = await createTicket({
        container_number: containerNumber,
        plate_number: plateNumber,
        driver_name: driverName,
        cargo_type: cargoType,
        notes: notes || undefined,
      });

      if (status === 201 && body.success && body.data) {
        onCreated(body.data);
        setContainerNumber("");
        setPlateNumber("");
        setDriverName("");
        setCargoType("FCL 40FT");
        setNotes("");
        onClose();
        return;
      }

      setErrorMsg(body.message || "Gagal membuat tiket baru.");
      if (body.errors) {
        setFieldErrors(body.errors);
      }
    } catch {
      setErrorMsg("Koneksi ke server gagal. Periksa jaringan Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Buat Tiket Gate-In
            </h2>
            <p className="text-xs text-slate-500">
              Kode tiket &amp; QR Gate Pass dibuat otomatis setelah disimpan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Nomor Kontainer / Muatan *
            </label>
            <input
              type="text"
              required
              placeholder="MSCU8472910"
              value={containerNumber}
              onChange={(e) => setContainerNumber(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono uppercase focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            {fieldErrors.container_number && (
              <p className="mt-1 text-xs text-rose-600">
                {fieldErrors.container_number[0]}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Nomor Polisi Truk *
              </label>
              <input
                type="text"
                required
                placeholder="B 9124 UYX"
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono uppercase focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
              {fieldErrors.plate_number && (
                <p className="mt-1 text-xs text-rose-600">
                  {fieldErrors.plate_number[0]}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Jenis Muatan
              </label>
              <select
                value={cargoType}
                onChange={(e) => setCargoType(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="FCL 40FT">FCL 40FT</option>
                <option value="FCL 20FT">FCL 20FT</option>
                <option value="FCL 40FT HC">FCL 40FT HC</option>
                <option value="REEFER 20FT">REEFER 20FT</option>
                <option value="LCL">LCL</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Nama Sopir *
            </label>
            <input
              type="text"
              required
              placeholder="Nama lengkap sopir"
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            {fieldErrors.driver_name && (
              <p className="mt-1 text-xs text-rose-600">
                {fieldErrors.driver_name[0]}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Catatan (Opsional)
            </label>
            <textarea
              rows={2}
              placeholder="Catatan muatan (opsional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Buat Tiket
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
