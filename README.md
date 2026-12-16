# Smart Gate-In TPS

Aplikasi simulasi penerimaan muatan/kontainer di gerbang masuk TPS menggunakan Laravel (API + Redis Queue), PostgreSQL, dan Next.js (PWA).

## Stack

- **Backend**: Laravel 13 (PHP 8.4 FPM + Nginx), PostgreSQL 16, Redis 7
- **PDF & QR**: `barryvdh/laravel-dompdf` + `chillerlan/php-qrcode`
- **Frontend**: Next.js 16 + Tailwind CSS + PWA (`manifest.json` & `sw.js`) + `html5-qrcode` + `pdfjs-dist`

## Cara Menjalankan

Pastikan Docker sudah aktif, lalu jalankan dari root folder:

```bash
docker compose up --build
```

Setelah seluruh container berjalan:
- **Web App (Dashboard, Scanner, Log)**: `http://localhost:3000`
- **Backend API**: `http://localhost:8000`
- **PostgreSQL**: `localhost:5433` (`db: smart_gate_in`, `user: smartgate`, `pass: smartgate_secret`)
- **Redis**: `localhost:6379`

Migrasi database dan data awal (`SmartGateSeeder`) otomatis dijalankan saat container `backend` pertama kali naik.

## Daftar Endpoint

Koleksi Postman tersedia di `docs/SmartGateIn.postman_collection.json`.

| Method | Endpoint | Fungsi |
|---|---|---|
| `POST` | `/api/tickets` | Buat tiket baru & generate kode unik |
| `GET` | `/api/tickets` | List tiket (filter `?status=PENDING\|SCANNED_IN&search=...`) |
| `GET` | `/api/tickets/{id}` | Detail tiket (ID atau `ticket_code`) |
| `GET` | `/api/tickets/{id}/gate-pass` | Unduh PDF Gate Pass + QR Code |
| `POST` | `/api/gate/scan` | Validasi scan masuk (anti double-scan) |
| `GET` | `/api/integration-logs` | Riwayat pengiriman webhook Coarri & barrier gate |
| `POST` | `/api/mock/coarri` | Mock endpoint penerima laporan Coarri |
| `POST` | `/api/mock/barrier-gate` | Mock endpoint automatic barrier gate |

### Contoh Request & Response

Buat tiket (`POST /api/tickets`):
```bash
curl -X POST http://localhost:8000/api/tickets \
  -H "Content-Type: application/json" \
  -d '{"container_number":"MSCU9081723","plate_number":"B 9124 UYX","driver_name":"Budi Santoso","cargo_type":"FCL 40FT"}'
```
Response (`201`):
```json
{
  "success": true,
  "code": "TICKET_CREATED",
  "message": "Tiket Gate-In berhasil dibuat.",
  "data": { "id": 5, "ticket_code": "SGI-20261215-K4P8M1", "status": "PENDING" }
}
```

Scan gerbang (`POST /api/gate/scan`):
```bash
curl -X POST http://localhost:8000/api/gate/scan \
  -H "Content-Type: application/json" \
  -d '{"ticket_code":"SGI-20261215-K4P8M1","gate_lane":"GATE-IN-01","scan_method":"CAMERA"}'
```
- Jika valid (`200`): status tiket berubah jadi `SCANNED_IN`, lalu job Coarri & Barrier Gate masuk antrean Redis.
- Jika di-scan ulang (`409 Conflict`): ditolak dengan code `ALREADY_SCANNED`.

## Pengujian Concurrency & Queue

### Uji Paralel Double-Scan
Skrip di bawah membuat 1 tiket `PENDING`, lalu menembak 10 request `POST /api/gate/scan` secara bersamaan:

Windows (PowerShell):
```powershell
.\scripts\test-concurrency.ps1
```

Linux / macOS / Git Bash:
```bash
bash scripts/test-concurrency.sh http://localhost:8000 10
```

Hasil yang diharapkan: `200 OK = 1` dan `409 Conflict = 9`.

### Uji Unit & Feature (PHPUnit)
```bash
cd backend
php artisan test
```

### Simulasi Retry Coarri
Isi kolom `notes` dengan `SIMULATE_RETRY` saat membuat tiket. Saat tiket di-scan, mock `/api/mock/coarri` mengembalikan `503` pada percobaan pertama (`RETRYING`) dan `200` pada percobaan kedua (`SUCCESS`, `retry_count = 1`). Statusnya bisa dicek di menu `/logs`.

## Catatan Teknis

- **Pessimistic Locking (`lockForUpdate()`)**: Dipakai di dalam `DB::transaction()` pada `GateScanService` agar request paralel mengantre di level baris database. Lebih aman untuk kasus gerbang fisik dibanding optimistic locking yang memaksa client melakukan retry.
- **Dispatch `afterCommit()`**: Record awal `integration_logs` (`QUEUED`) dibuat sebelum job dikirim ke Redis setelah transaksi commit, sehingga worker tidak pernah membaca data yang belum ter-commit.
- **Nginx + PHP-FPM (`pm.max_children = 25`)**: Dipakai menggantikan `php artisan serve` agar pengujian paralel benar-benar diproses bersamaan.
- **Proxy `/api/[...path]` di Next.js**: Menghindari kendala CORS saat diakses lewat browser/PWA, sementara port `8000` tetap dibuka langsung untuk testing API. Service Worker (`sw.js`) sengaja tidak men-cache `/api/*` agar data selalu terbaru.
- **Port PostgreSQL `5433`**: Di-mapping ke `5433:5432` supaya tidak bentrok jika di host sudah terpasang PostgreSQL lokal pada port `5432`.
