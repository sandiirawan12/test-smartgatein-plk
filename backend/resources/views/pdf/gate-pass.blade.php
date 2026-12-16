<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Gate Pass - {{ $ticket->ticket_code }}</title>
    <style>
        * { box-sizing: border-box; }
        body {
            font-family: DejaVu Sans, Arial, sans-serif;
            color: #0f172a;
            margin: 0;
            padding: 18px;
            font-size: 9.5px;
        }
        .card {
            border: 1.5px solid #0f172a;
            border-radius: 8px;
            overflow: hidden;
        }
        .header {
            background-color: #0f172a;
            color: #ffffff;
            padding: 12px 18px;
        }
        .header-table {
            width: 100%;
            border-collapse: collapse;
        }
        .brand-title {
            font-size: 14px;
            font-weight: bold;
            letter-spacing: 0.4px;
            margin: 0 0 2px 0;
        }
        .brand-sub {
            font-size: 9px;
            color: #cbd5e1;
            margin: 0;
        }
        .badge {
            display: inline-block;
            padding: 3px 8px;
            border-radius: 4px;
            font-size: 9px;
            font-weight: bold;
            text-transform: uppercase;
        }
        .badge-pending {
            background-color: #fef3c7;
            color: #92400e;
        }
        .badge-scanned {
            background-color: #d1fae5;
            color: #065f46;
        }
        .body {
            padding: 18px 20px;
        }
        .qr-hero {
            text-align: center;
            padding: 8px 0 14px 0;
            border-bottom: 1px dashed #cbd5e1;
            margin-bottom: 14px;
        }
        .qr-frame {
            border: 1.5px solid #cbd5e1;
            border-radius: 10px;
            padding: 12px;
            background: #ffffff;
            display: inline-block;
        }
        .qr-frame img {
            width: 280px;
            height: 280px;
            display: block;
        }
        .ticket-code {
            margin-top: 8px;
            font-size: 13px;
            font-weight: bold;
            color: #0f172a;
            letter-spacing: 0.8px;
        }
        .qr-caption {
            margin-top: 4px;
            font-size: 8.5px;
            color: #64748b;
        }
        .info-table {
            width: 100%;
            border-collapse: collapse;
        }
        .info-table td {
            padding: 4px 6px;
            border-bottom: 1px solid #f1f5f9;
            vertical-align: top;
            font-size: 9.5px;
        }
        .info-table tr:last-child td {
            border-bottom: none;
        }
        .info-key {
            width: 36%;
            color: #64748b;
            font-weight: bold;
        }
        .info-val {
            width: 64%;
            color: #0f172a;
        }
        .footer {
            background-color: #f8fafc;
            border-top: 1px solid #e2e8f0;
            padding: 8px 18px;
            font-size: 8px;
            color: #64748b;
            text-align: center;
        }
    </style>
</head>
<body>
    <div class="card">
        <div class="header">
            <table class="header-table">
                <tr>
                    <td>
                        <div class="brand-title">SMART GATE-IN TPS</div>
                        <div class="brand-sub">Gate Pass Masuk Kontainer</div>
                    </td>
                    <td style="text-align: right; vertical-align: middle;">
                        <span class="badge {{ $ticket->isScannedIn() ? 'badge-scanned' : 'badge-pending' }}">
                            {{ $ticket->status }}
                        </span>
                    </td>
                </tr>
            </table>
        </div>

        <div class="body">
            <div class="qr-hero">
                <div class="qr-frame">
                    <img src="{{ $qrDataUri }}" alt="QR Code {{ $ticket->ticket_code }}">
                </div>
                <div class="ticket-code">{{ $ticket->ticket_code }}</div>
                <div class="qr-caption">
                    Scan QR ini di gerbang masuk TPS (berlaku 1 kali).
                </div>
            </div>

            <table class="info-table">
                <tr>
                    <td class="info-key">Nomor Kontainer / Muatan</td>
                    <td class="info-val"><strong>{{ $ticket->container_number }}</strong></td>
                </tr>
                <tr>
                    <td class="info-key">Nomor Polisi Truk</td>
                    <td class="info-val">{{ $ticket->plate_number }}</td>
                </tr>
                <tr>
                    <td class="info-key">Nama Sopir</td>
                    <td class="info-val">{{ $ticket->driver_name }}</td>
                </tr>
                <tr>
                    <td class="info-key">Jenis Muatan</td>
                    <td class="info-val">{{ $ticket->cargo_type ?? '-' }}</td>
                </tr>
                <tr>
                    <td class="info-key">Jalur Gerbang</td>
                    <td class="info-val">{{ $ticket->gate_lane ?? 'GATE-IN-01' }}</td>
                </tr>
                <tr>
                    <td class="info-key">Waktu Dibuat</td>
                    <td class="info-val">{{ $ticket->created_at?->timezone('Asia/Jakarta')->locale('id')->translatedFormat('d M Y, H:i:s') }} WIB</td>
                </tr>
                <tr>
                    <td class="info-key">Waktu Masuk</td>
                    <td class="info-val">
                        {{ $ticket->scanned_in_at ? $ticket->scanned_in_at->timezone('Asia/Jakarta')->locale('id')->translatedFormat('d M Y, H:i:s').' WIB' : 'Belum masuk' }}
                        @if($ticket->scan_method)
                            ({{ $ticket->scan_method }})
                        @endif
                    </td>
                </tr>
                @if($ticket->notes)
                <tr>
                    <td class="info-key">Catatan</td>
                    <td class="info-val">{{ $ticket->notes }}</td>
                </tr>
                @endif
            </table>
        </div>

        <div class="footer">
            Dicetak pada {{ $generatedAt->timezone('Asia/Jakarta')->locale('id')->translatedFormat('d M Y, H:i:s') }} WIB
        </div>
    </div>
</body>
</html>
