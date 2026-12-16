# Smart Gate-In TPS

Sistem pencatatan dan validasi penerimaan kontainer pada gerbang masuk Tempat Penimbunan Sementara (TPS). Proyek ini mencakup REST API Laravel dengan pessimistic row locking untuk mencegah double-scan, queue worker berbasis Redis untuk pengiriman laporan Coarri serta pemicu barrier gate, generator PDF Gate Pass ber-QR Code, dan antarmuka web Next.js yang dapat di-install sebagai PWA.

## Arsitektur

```
[Next.js PWA :3000]
       |  (/api/* runtime proxy)
       v
[Laravel API - Nginx + PHP-FPM :8000]
       |---> [PostgreSQL 16 :5433->5432]  (DB::transaction + lockForUpdate)
       |---> [Redis 7 :6379]              (afterCommit job dispatch)
                   |
                   v
           [Laravel Queue Worker]
             |--> POST /api/mock/coarri (retry & backoff)
             |--> POST /api/mock/barrier-gate
```

### Struktur Backend
- `app/Http/Requests/`: validasi dan normalisasi payload (`StoreTicketRequest`, `ScanGateRequest`).
- `app/Services/`: logika bisnis utama (`TicketService`, `GateScanService`, `GatePassPdfService`).
- `app/Jobs/`: pemrosesan asinkron ke Redis (`AbstractGateIntegrationJob`, `SendCoarriWebhookJob`, `TriggerBarrierGateJob`) dengan 3x percobaan dan backoff `[2, 5, 10]` detik.
- `app/Support/ApiResponse.php`: format respons JSON yang seragam.

## Menjalankan Aplikasi

Pastikan Docker dan Docker Compose sudah berjalan, lalu jalankan:

```bash
docker compose up --build
```

Layanan yang aktif:
- Frontend (Next.js + PWA): `http://localhost:3000`
- Backend API (Nginx + PHP-FPM): `http://localhost:8000`
- PostgreSQL 16: `localhost:5433` (database `smart_gate_in`, user `smartgate`, password `smartgate_secret`)
- Redis 7: `localhost:6379`
- Queue Worker: berjalan otomatis di background (`queue:work redis`)

Migrasi database dan seeder (`SmartGateSeeder`) dijalankan otomatis saat container `backend` startup jika tabel `tickets` masih kosong.

## Data Awal (Seeder)

| Kode Tiket | Kontainer | Status |
|---|---|---|
| `SGI-20261215-K4P8M1` | `MSCU8472910` | `PENDING` |
| `SGI-20261215-R9N2T4` | `TEMU4519083` | `PENDING` |
| `SGI-20261215-L7W3Q6` | `OOLU7720194` | `PENDING` |
| `SGI-20261215-C2V6J8` | `MAEU9912345` | `SCANNED_IN` |

## Daftar Endpoint API

Koleksi Postman tersedia di `docs/SmartGateIn.postman_collection.json`.

| Method | Endpoint | Keterangan |
|---|---|---|
| `GET` | `/api/health` | Healthcheck API |
| `POST` | `/api/tickets` | Buat tiket Gate-In baru |
| `GET` | `/api/tickets` | Daftar tiket (pagination, `?status=`, `?search=`) |
| `GET` | `/api/tickets/{id}` | Detail tiket berdasarkan ID atau kode tiket |
| `GET` | `/api/tickets/{id}/gate-pass` | Unduh PDF Gate Pass + QR Code |
| `POST` | `/api/gate/scan` | Validasi scan gerbang (`lockForUpdate()`) |
| `GET` | `/api/integration-logs` | Riwayat log webhook Coarri & barrier gate |
| `POST` | `/api/mock/coarri` | Mock receiver laporan Coarri |
| `POST` | `/api/mock/barrier-gate` | Mock receiver automatic barrier gate |

### Contoh Request & Response

#### `POST /api/tickets`
Request:
```json
{
  "container_number": "MSCU9081723",
  "plate_number": "B 9124 UYX",
  "driver_name": "Budi Santoso",
  "cargo_type": "FCL 40FT",
  "notes": "Bongkar muat Blok A"
}
```
Response (`201 Created`):
```json
{
  "success": true,
  "code": "TICKET_CREATED",
  "message": "Tiket Gate-In berhasil dibuat.",
  "data": {
    "id": 5,
    "ticket_code": "SGI-20261215-K4P8M1",
    "container_number": "MSCU9081723",
    "plate_number": "B 9124 UYX",
    "driver_name": "Budi Santoso",
    "cargo_type": "FCL 40FT",
    "status": "PENDING"
  }
}
```

#### `GET /api/tickets?status=PENDING&search=MSCU`
Response (`200 OK`):
```json
{
  "success": true,
  "code": "TICKETS_FETCHED",
  "message": "Daftar tiket berhasil diambil.",
  "data": [
    {
      "id": 1,
      "ticket_code": "SGI-20261215-K4P8M1",
      "container_number": "MSCU8472910",
      "plate_number": "B 9124 UYX",
      "driver_name": "Budi Santoso",
      "status": "PENDING",
      "scanned_in_at": null
    }
  ],
  "meta": {
    "current_page": 1,
    "last_page": 1,
    "per_page": 10,
    "total": 1
  }
}
```

#### `POST /api/gate/scan`
Request:
```json
{
  "ticket_code": "SGI-20261215-K4P8M1",
  "gate_lane": "GATE-IN-01",
  "scan_method": "CAMERA"
}
```
Response Berhasil (`200 OK`):
```json
{
  "success": true,
  "code": "SCANNED_IN",
  "message": "Gate-In berhasil untuk SGI-20261215-K4P8M1. Palang gerbang & laporan Coarri sedang diproses.",
  "data": {
    "ticket": {
      "id": 1,
      "ticket_code": "SGI-20261215-K4P8M1",
      "status": "SCANNED_IN",
      "gate_lane": "GATE-IN-01",
      "scan_method": "CAMERA",
      "scanned_in_at": "2026-12-15T11:12:05.000000Z"
    }
  }
}
```
Response Double-Scan (`409 Conflict`):
```json
{
  "success": false,
  "code": "ALREADY_SCANNED",
  "message": "Tiket SGI-20261215-K4P8M1 sudah pernah masuk pada 15 Des 2026, 18:12:05 WIB (GATE-IN-01 via CAMERA)."
}
```

#### `GET /api/integration-logs`
Response (`200 OK`):
```json
{
  "success": true,
  "code": "INTEGRATION_LOGS_FETCHED",
  "message": "Riwayat log integrasi berhasil diambil.",
  "data": [
    {
      "id": 3,
      "ticket_id": 1,
      "service_name": "COARRI_WEBHOOK",
      "http_status": 200,
      "status": "SUCCESS",
      "retry_count": 0
    }
  ]
}
```

## Pengujian Concurrency & Queue

### 1. Uji Paralel Anti Double-Scan
PowerShell (Windows):
```powershell
.\scripts\test-concurrency.ps1
```
Bash / Curl (Linux/macOS):
```bash
bash scripts/test-concurrency.sh http://localhost:8000 10
```
Skrip akan membuat 1 tiket baru lalu mengirim 10 request `POST /api/gate/scan` secara paralel. Hasil yang diharapkan: `200 OK = 1` dan `409 Conflict = 9`.

### 2. Automated Test Suite (PHPUnit)
```bash
cd backend
php artisan test
```

### 3. Uji Mekanisme Retry Coarri
Untuk menguji retry webhook Coarri, buat tiket dengan isi field `notes` mengandung `SIMULATE_RETRY`, lalu scan masuk tiket tersebut. Mock endpoint `/api/mock/coarri` akan mengembalikan `503` pada percobaan pertama (`RETRYING`) dan `200` pada percobaan kedua (`SUCCESS`, `retry_count = 1`), yang dapat dipantau di `GET /api/integration-logs` atau halaman `/logs`.

## Verifikasi PWA

1. Buka `http://localhost:3000` di Chrome/Edge.
2. Pada DevTools -> **Application**:
   - **Manifest** (`manifest.json`) terbaca dengan ikon `192x192` dan `512x512`.
   - **Service Workers** (`/sw.js`) aktif.
   - Endpoint `/api/*` di-bypass oleh Service Worker (network-only) agar data tiket tidak stale, sementara aset statis dan App Shell di-cache dengan fallback halaman `/offline` saat jaringan terputus.

## Keputusan Arsitektur & Trade-Off

- **Pessimistic Locking (`lockForUpdate()`)**: Dipilih dibanding optimistic locking agar permintaan scan paralel pada milidetik yang sama langsung mengantre di level baris database (`ticket_code` berindeks unik) dan menolak duplikasi dengan `409 Conflict` tanpa perlu mekanisme retry di sisi client.
- **Pre-insert `integration_logs` + `afterCommit()`**: Status awal `QUEUED` dicatat dalam transaksi yang sama sebelum job dikirim ke Redis setelah commit (`afterCommit()`), mencegah worker memproses job sebelum data tiket ter-commit ke database.
- **Nginx + PHP-FPM Multi-Worker (`pm.max_children = 25`)**: Digunakan menggantikan `php artisan serve` agar request paralel benar-benar ditangani secara konkuren oleh worker PHP terpisah saat pengujian race condition.
- **Next.js API Proxy (`/api/[...path]`)**: Menyatukan origin panggilan frontend ke `/api/*` sehingga bebas masalah CORS saat diakses melalui `localhost` maupun IP lokal untuk uji PWA, sementara port `8000` tetap terbuka langsung untuk pengujian API.
- **Port Host PostgreSQL `5433`**: Dipetakan ke `5433:5432` agar tidak bentrok dengan instalasi PostgreSQL lokal yang umumnya memakai port `5432`.
- **QR PNG via GD (`chillerlan/php-qrcode`)**: Menghindari ketergantungan ekstensi `imagick` di image Alpine saat merender QR Code ke DomPDF.
