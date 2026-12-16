"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  ImageUp,
  Keyboard,
  Loader2,
  QrCode,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { ScanMethodBadge } from "@/components/ScanMethodBadge";
import { fetchTickets, scanGate } from "@/lib/api";
import { formatJamWib, formatTanggalWaktuWib } from "@/lib/formatDate";
import type { ScanMethod, Ticket } from "@/lib/types";

type FeedbackState =
  | { kind: "idle" }
  | {
      kind: "success";
      message: string;
      ticket: Ticket;
      timestamp: string;
    }
  | {
      kind: "already_scanned";
      message: string;
      ticket?: Ticket;
      timestamp: string;
    }
  | {
      kind: "rejected";
      message: string;
      timestamp: string;
    };

interface ScanHistoryEntry {
  code: string;
  httpStatus: number;
  outcome: string;
  method: ScanMethod;
  message: string;
  at: string;
}

async function pdfPageToPngFile(pdfFile: File): Promise<File> {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const data = new Uint8Array(await pdfFile.arrayBuffer());
  const doc = await pdfjsLib.getDocument({ data }).promise;
  const page = await doc.getPage(1);
  const viewport = page.getViewport({ scale: 2.2 });

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvas context tidak tersedia");
  }

  await page.render({ canvas, canvasContext: context, viewport }).promise;

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );
  if (!blob) {
    throw new Error("Gagal merender halaman PDF ke gambar");
  }

  return new File([blob], "gate-pass-page-1.png", { type: "image/png" });
}

function ScannerContent() {
  const searchParams = useSearchParams();
  const initialCode = searchParams.get("code") || "";

  const [ticketCode, setTicketCode] = useState(initialCode);
  const [gateLane, setGateLane] = useState("GATE-IN-01");
  const [scanning, setScanning] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>({ kind: "idle" });
  const [history, setHistory] = useState<ScanHistoryEntry[]>([]);
  const [sampleTickets, setSampleTickets] = useState<Ticket[]>([]);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const [fileScanning, setFileScanning] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scanningRef = useRef(false);
  const qrScannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
    isScanning?: boolean;
  } | null>(null);
  const lastCameraFrameRef = useRef<{ code: string; lastSeenAt: number }>({
    code: "",
    lastSeenAt: 0,
  });
  const lastKeyboardSubmitRef = useRef<{ code: string; at: number }>({
    code: "",
    at: 0,
  });

  const loadPendingTickets = useCallback(async () => {
    try {
      const res = await fetchTickets({ status: "PENDING", per_page: 8 });
      if (res.success && res.data) {
        setSampleTickets(res.data);
      }
    } catch {
      // ignore background list failure
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchTickets({ status: "PENDING", per_page: 8 })
      .then((res) => {
        if (active && res.success && res.data) {
          setSampleTickets(res.data);
        }
      })
      .catch(() => {});
    inputRef.current?.focus();

    return () => {
      active = false;
    };
  }, []);

  const executeScan = useCallback(
    async (rawCode: string, method: ScanMethod = "KEYBOARD") => {
      const normalized = rawCode.trim().toUpperCase();
      if (!normalized || scanningRef.current) return;

      scanningRef.current = true;
      setScanning(true);
      const nowStr = formatJamWib();

      try {
        const { status, body } = await scanGate({
          ticket_code: normalized,
          gate_lane: gateLane,
          scan_method: method,
        });

        setHistory((prev) => [
          {
            code: normalized,
            httpStatus: status,
            outcome: body.code,
            method,
            message: body.message,
            at: nowStr,
          },
          ...prev.slice(0, 9),
        ]);

        if (status === 200 && body.success && body.data?.ticket) {
          setFeedback({
            kind: "success",
            message: body.message,
            ticket: body.data.ticket,
            timestamp: nowStr,
          });
          if (method === "CAMERA") {
            setCameraNotice(`Berhasil masuk: ${normalized}. Jauhkan QR sejenak jika ingin tes scan ulang.`);
          }
          setTicketCode("");
          loadPendingTickets();
        } else if (status === 409 || body.code === "ALREADY_SCANNED") {
          setFeedback({
            kind: "already_scanned",
            message: body.message,
            ticket: body.data?.ticket,
            timestamp: nowStr,
          });
          if (method === "CAMERA") {
            setCameraNotice(`Ditolak: Barcode ${normalized} sudah digunakan.`);
          }
        } else {
          setFeedback({
            kind: "rejected",
            message: body.message || "Pemindaian ditolak.",
            timestamp: nowStr,
          });
          if (method === "CAMERA") {
            setCameraNotice(`Ditolak: ${body.message || "Barcode tidak valid."}`);
          }
        }
      } catch {
        setFeedback({
          kind: "rejected",
          message: "Gagal menghubungi server Gate API.",
          timestamp: nowStr,
        });
      } finally {
        if (method === "CAMERA") {
          lastCameraFrameRef.current = {
            code: normalized,
            lastSeenAt: Date.now(),
          };
        }
        scanningRef.current = false;
        setScanning(false);
        inputRef.current?.focus();
      }
    },
    [gateLane, loadPendingTickets]
  );

  const executeScanRef = useRef(executeScan);
  useEffect(() => {
    executeScanRef.current = executeScan;
  }, [executeScan]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = ticketCode.trim().toUpperCase();
    if (!normalized || scanningRef.current) return;

    const now = Date.now();
    if (
      normalized === lastKeyboardSubmitRef.current.code &&
      now - lastKeyboardSubmitRef.current.at < 800
    ) {
      return;
    }
    lastKeyboardSubmitRef.current = { code: normalized, at: now };
    executeScan(normalized, "KEYBOARD");
  };

  const stopCamera = useCallback(async () => {
    if (qrScannerRef.current) {
      try {
        if (qrScannerRef.current.isScanning) {
          await qrScannerRef.current.stop();
        }
        qrScannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      qrScannerRef.current = null;
    }
    setCameraActive(false);
    setCameraStarting(false);
    setCameraNotice(null);
    lastCameraFrameRef.current = { code: "", lastSeenAt: 0 };
  }, []);

  const startCamera = async (overrideCameraId?: string) => {
    setCameraError(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function"
    ) {
      setCameraError(
        "Browser tidak menyediakan akses kamera pada origin ini. Pastikan aplikasi dibuka via https:// atau http://localhost:3000, atau gunakan unggah gambar QR di bawah."
      );
      return;
    }

    setCameraStarting(true);

    try {
      await stopCamera();
      setCameraStarting(true);

      const { Html5Qrcode } = await import("html5-qrcode");

      let availableCameras = cameras;
      if (availableCameras.length === 0) {
        try {
          availableCameras = await Html5Qrcode.getCameras();
          setCameras(availableCameras);
        } catch {
          availableCameras = [];
        }
      }

      const preferredCamera =
        overrideCameraId ||
        selectedCameraId ||
        availableCameras.find((cam) =>
          /back|rear|environment/i.test(cam.label)
        )?.id ||
        availableCameras[0]?.id;

      if (preferredCamera && !selectedCameraId) {
        setSelectedCameraId(preferredCamera);
      }

      const scanner = new Html5Qrcode("qr-reader-region");
      qrScannerRef.current = scanner;

      const scanConfig = {
        fps: 10,
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
          const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
          const side = Math.max(150, Math.min(260, Math.floor(minEdge * 0.72)));
          return { width: side, height: side };
        },
      };

      const onDecoded = (decodedText: string) => {
        const normalized = decodedText.trim().toUpperCase();
        if (!normalized) return;

        const now = Date.now();

        // While request is in-flight, keep refreshing lastSeenAt so steady paper doesn't queue a duplicate scan
        if (scanningRef.current) {
          if (normalized === lastCameraFrameRef.current.code) {
            lastCameraFrameRef.current.lastSeenAt = now;
          }
          return;
        }

        // Ignore consecutive frames of the same QR still held continuously in front of the lens
        if (
          normalized === lastCameraFrameRef.current.code &&
          now - lastCameraFrameRef.current.lastSeenAt < 1200
        ) {
          lastCameraFrameRef.current.lastSeenAt = now;
          return;
        }

        lastCameraFrameRef.current = { code: normalized, lastSeenAt: now };
        setTicketCode(normalized);
        executeScanRef.current(normalized, "CAMERA");
      };

      const cameraTarget: string | MediaTrackConstraints = preferredCamera
        ? preferredCamera
        : { facingMode: "user" };

      try {
        await scanner.start(cameraTarget, scanConfig, onDecoded, () => {});
      } catch (primaryErr) {
        if (!preferredCamera) {
          await scanner.start(
            { facingMode: "environment" },
            scanConfig,
            onDecoded,
            () => {}
          );
        } else {
          throw primaryErr;
        }
      }

      setCameraActive(true);
    } catch (err) {
      await stopCamera();
      const rawMessage = err instanceof Error ? err.message : String(err);
      setCameraError(
        `Kamera tidak dapat dimulai (${rawMessage}). Pastikan izin kamera di browser diizinkan dan kamera tidak dipakai aplikasi lain, atau gunakan unggah gambar QR / input keyboard.`
      );
    } finally {
      setCameraStarting(false);
    }
  };

  const handleImageFileScan = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setCameraError(null);
    setFileScanning(true);
    try {
      const isPdf =
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf");
      const imageFile = isPdf ? await pdfPageToPngFile(file) : file;

      const { Html5Qrcode } = await import("html5-qrcode");
      const fileScanner = new Html5Qrcode("qr-file-decoder");
      const decodedText = await fileScanner.scanFile(imageFile, false);
      fileScanner.clear();
      setTicketCode(decodedText);
      await executeScan(decodedText, "IMAGE_FILE");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setCameraError(
        `QR Code pada file tidak terbaca (${msg}). Pastikan file gambar atau PDF Gate Pass jelas dan tidak terpotong.`
      );
    } finally {
      setFileScanning(false);
    }
  };

  useEffect(() => {
    return () => {
      if (qrScannerRef.current) {
        if (qrScannerRef.current.isScanning) {
          qrScannerRef.current.stop().catch(() => {});
        }
        try {
          qrScannerRef.current.clear();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Scanner Gerbang Masuk (Gate-In)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Scan QR Gate Pass lewat kamera, pilih file PDF/gambar QR, atau ketik
          kode tiket. Setiap tiket hanya berlaku untuk 1 kali masuk.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Input & Camera */}
        <div className="space-y-5 lg:col-span-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Keyboard className="h-4 w-4 text-emerald-600" />
                Input Manual / Barcode Scanner
              </div>
              <select
                value={gateLane}
                onChange={(e) => setGateLane(e.target.value)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value="GATE-IN-01">GATE-IN-01</option>
                <option value="GATE-IN-02">GATE-IN-02</option>
                <option value="GATE-IN-03">GATE-IN-03</option>
              </select>
            </div>

            <form onSubmit={handleFormSubmit} className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                value={ticketCode}
                onChange={(e) => setTicketCode(e.target.value)}
                placeholder="Scan atau ketik kode tiket"
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm uppercase focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
              <button
                type="submit"
                disabled={scanning || !ticketCode.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {scanning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <QrCode className="h-4 w-4" />
                )}
                Scan In
              </button>
            </form>

            {/* Quick pick pending tickets */}
            {sampleTickets.length > 0 ? (
              <div>
                <div className="mb-1.5 text-xs font-semibold text-slate-500">
                  Pilih cepat tiket yang belum masuk:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {sampleTickets.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTicketCode(t.ticket_code);
                        inputRef.current?.focus();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-[11px] font-medium text-amber-800 transition hover:bg-amber-100"
                    >
                      <span>{t.ticket_code}</span>
                      <span className="rounded bg-white/70 px-1 text-[10px]">
                        PENDING
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-400">
                Tidak ada tiket PENDING saat ini.
              </div>
            )}
          </div>

          {/* Camera Scanner Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Camera className="h-4 w-4 text-sky-600" />
                Kamera &amp; File QR / PDF
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf,application/pdf"
                  onChange={handleImageFileScan}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={fileScanning}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {fileScanning ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImageUp className="h-3.5 w-3.5" />
                  )}
                  {fileScanning ? "Membaca file..." : "Scan Gambar / PDF"}
                </button>

                {cameraActive ? (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    <CameraOff className="h-3.5 w-3.5" />
                    Matikan Kamera
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={cameraStarting}
                    onClick={() => startCamera()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {cameraStarting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Camera className="h-3.5 w-3.5" />
                    )}
                    {cameraStarting ? "Menghubungkan..." : "Aktifkan Kamera"}
                  </button>
                )}
              </div>
            </div>

            {cameras.length > 1 && (
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-slate-600">
                  Pilih Kamera:
                </label>
                <select
                  value={selectedCameraId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedCameraId(nextId);
                    if (cameraActive) {
                      startCamera(nextId);
                    }
                  }}
                  className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
                >
                  {cameras.map((cam, idx) => (
                    <option key={cam.id} value={cam.id}>
                      {cam.label || `Kamera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {cameraError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                {cameraError}
              </div>
            )}

            {cameraActive && cameraNotice && (
              <div
                className={`rounded-xl border p-3 text-xs font-medium ${
                  feedback.kind === "already_scanned"
                    ? "border-amber-300 bg-amber-50 text-amber-900"
                    : feedback.kind === "rejected"
                    ? "border-rose-300 bg-rose-50 text-rose-900"
                    : "border-emerald-300 bg-emerald-50 text-emerald-900"
                }`}
              >
                {cameraNotice}
              </div>
            )}

            <div className="relative min-h-[240px] w-full overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-950">
              <div id="qr-reader-region" className="w-full" />
              {!cameraActive && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-slate-100 px-4 text-center text-xs text-slate-500">
                  <Camera className="mb-2 h-7 w-7 text-slate-400" />
                  <span>
                    Klik <strong>Aktifkan Kamera</strong> untuk memindai QR Code
                    langsung, atau klik <strong>Scan Gambar / PDF</strong> untuk
                    memilih file gambar maupun PDF Gate Pass.
                  </span>
                </div>
              )}
            </div>
            <div id="qr-file-decoder" className="hidden" />
          </div>
        </div>

        {/* Right: Visual Feedback & Recent Scan Log */}
        <div className="space-y-5 lg:col-span-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">
              Hasil Scan
            </h2>

            {feedback.kind === "idle" && (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 py-12 text-center">
                <QrCode className="h-12 w-12 text-slate-300" />
                <p className="mt-3 text-sm font-semibold text-slate-600">
                  Siap Memindai
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Hasil scan tiket akan muncul di sini.
                </p>
              </div>
            )}

            {feedback.kind === "success" && (
              <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-8 w-8 shrink-0 text-emerald-600" />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                          BERHASIL &bull; GERBANG DIBUKA
                        </span>
                        <ScanMethodBadge method={feedback.ticket.scan_method} />
                      </div>
                      <span className="text-xs text-emerald-700">
                        {feedback.timestamp}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-emerald-950">
                      {feedback.message}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-white/80 p-3 text-xs">
                      <div>
                        <span className="text-slate-500">Kode Tiket:</span>{" "}
                        <strong className="font-mono">
                          {feedback.ticket.ticket_code}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Kontainer:</span>{" "}
                        <strong className="font-mono">
                          {feedback.ticket.container_number}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">No. Polisi:</span>{" "}
                        <strong className="font-mono">
                          {feedback.ticket.plate_number}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Sopir:</span>{" "}
                        <strong>{feedback.ticket.driver_name}</strong>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {feedback.kind === "already_scanned" && (
              <div className="rounded-2xl border-2 border-amber-500 bg-amber-50 p-5">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="h-8 w-8 shrink-0 text-amber-600" />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-amber-600 px-2.5 py-0.5 text-xs font-bold text-white">
                          DITOLAK &bull; BARCODE SUDAH DIGUNAKAN
                        </span>
                        {feedback.ticket?.scan_method && (
                          <ScanMethodBadge method={feedback.ticket.scan_method} />
                        )}
                      </div>
                      <span className="text-xs text-amber-800">
                        {feedback.timestamp}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-amber-950">
                      {feedback.message}
                    </p>
                    {feedback.ticket && (
                      <div className="mt-3 rounded-xl bg-white/80 p-3 text-xs text-amber-950">
                        Tiket{" "}
                        <span className="font-mono font-bold">
                          {feedback.ticket.ticket_code}
                        </span>{" "}
                        ({feedback.ticket.container_number}) sudah masuk pada{" "}
                        <strong>
                          {formatTanggalWaktuWib(feedback.ticket.scanned_in_at)}
                        </strong>
                        .
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {feedback.kind === "rejected" && (
              <div className="rounded-2xl border-2 border-rose-500 bg-rose-50 p-5">
                <div className="flex items-start gap-3">
                  <XCircle className="h-8 w-8 shrink-0 text-rose-600" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-bold text-white">
                        DITOLAK / TIDAK VALID
                      </span>
                      <span className="text-xs text-rose-800">
                        {feedback.timestamp}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-rose-950">
                      {feedback.message}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Scan History */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">
              Riwayat Scan
            </h2>
            {history.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <AlertTriangle className="h-4 w-4" />
                Belum ada riwayat scan.
              </div>
            ) : (
              <div className="space-y-2">
                {history.map((item, idx) => (
                  <div
                    key={`${item.code}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-slate-900">
                          {item.code}
                        </span>
                        <ScanMethodBadge method={item.method} />
                        <span className="text-[11px] text-slate-400">
                          {item.at}
                        </span>
                      </div>
                      <p className="truncate text-slate-600">{item.message}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                        item.httpStatus === 200
                          ? "bg-emerald-100 text-emerald-800"
                          : item.httpStatus === 409
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {item.httpStatus}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ScannerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Memuat Gate Scanner...
        </div>
      }
    >
      <ScannerContent />
    </Suspense>
  );
}
