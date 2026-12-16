<?php

namespace Database\Seeders;

use App\Models\IntegrationLog;
use App\Models\Ticket;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class SmartGateSeeder extends Seeder
{
    public function run(): void
    {
        if (Ticket::count() > 0) {
            return;
        }

        $pendingTickets = [
            [
                'ticket_code' => 'SGI-20261215-K4P8M1',
                'container_number' => 'MSCU8472910',
                'plate_number' => 'B 9124 UYX',
                'driver_name' => 'Budi Santoso',
                'cargo_type' => 'FCL 40FT',
                'notes' => 'Bongkar muat Blok A',
                'status' => Ticket::STATUS_PENDING,
            ],
            [
                'ticket_code' => 'SGI-20261215-R9N2T4',
                'container_number' => 'TEMU4519083',
                'plate_number' => 'B 9841 TEZ',
                'driver_name' => 'Agus Wijaya',
                'cargo_type' => 'REEFER 20FT',
                'notes' => 'Kontainer berpendingin (-18C)',
                'status' => Ticket::STATUS_PENDING,
            ],
            [
                'ticket_code' => 'SGI-20261215-L7W3Q6',
                'container_number' => 'OOLU7720194',
                'plate_number' => 'B 9302 KLA',
                'driver_name' => 'Hendra Kusuma',
                'cargo_type' => 'FCL 20FT',
                'notes' => null,
                'status' => Ticket::STATUS_PENDING,
            ],
        ];

        foreach ($pendingTickets as $ticketData) {
            Ticket::create($ticketData);
        }

        $scannedTicket = Ticket::create([
            'ticket_code' => 'SGI-20261215-C2V6J8',
            'container_number' => 'MAEU9912345',
            'plate_number' => 'B 9011 JKT',
            'driver_name' => 'Slamet Riyadi',
            'cargo_type' => 'FCL 40FT HC',
            'notes' => 'Lapangan penumpukan 2',
            'status' => Ticket::STATUS_SCANNED_IN,
            'gate_lane' => 'GATE-IN-01',
            'scan_method' => 'KEYBOARD',
            'scanned_in_at' => now()->subMinutes(18),
        ]);

        IntegrationLog::create([
            'ticket_id' => $scannedTicket->id,
            'correlation_id' => (string) Str::uuid(),
            'service_name' => IntegrationLog::SERVICE_COARRI,
            'endpoint' => (string) config('smartgate.coarri_webhook_url'),
            'request_payload' => [
                'event' => 'COARRI_GATE_IN',
                'ticket_code' => $scannedTicket->ticket_code,
                'container_number' => $scannedTicket->container_number,
                'plate_number' => $scannedTicket->plate_number,
            ],
            'response_payload' => [
                'acknowledged' => true,
                'report_type' => 'COARRI',
                'reference_id' => 'COARRI-94827104',
            ],
            'http_status' => 200,
            'status' => IntegrationLog::STATUS_SUCCESS,
            'retry_count' => 0,
            'processed_at' => now()->subMinutes(18),
        ]);

        IntegrationLog::create([
            'ticket_id' => $scannedTicket->id,
            'correlation_id' => (string) Str::uuid(),
            'service_name' => IntegrationLog::SERVICE_BARRIER_GATE,
            'endpoint' => (string) config('smartgate.barrier_gate_url'),
            'request_payload' => [
                'command' => 'OPEN_BARRIER',
                'gate_lane' => 'GATE-IN-01',
                'ticket_code' => $scannedTicket->ticket_code,
            ],
            'response_payload' => [
                'gate_status' => 'OPENED',
                'barrier_arm' => 'UP',
                'controller_ack_id' => 'BG-390281',
            ],
            'http_status' => 200,
            'status' => IntegrationLog::STATUS_SUCCESS,
            'retry_count' => 0,
            'processed_at' => now()->subMinutes(18),
        ]);
    }
}
