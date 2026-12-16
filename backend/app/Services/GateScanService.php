<?php

namespace App\Services;

use App\Jobs\SendCoarriWebhookJob;
use App\Jobs\TriggerBarrierGateJob;
use App\Models\IntegrationLog;
use App\Models\Ticket;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class GateScanService
{
    public const OUTCOME_SUCCESS = 'SCANNED_IN';
    public const OUTCOME_ALREADY_SCANNED = 'ALREADY_SCANNED';
    public const OUTCOME_NOT_FOUND = 'TICKET_NOT_FOUND';

    /**
     * Atomically validate and mark a gate-in ticket using a DB transaction and pessimistic row lock.
     *
     * @return array{outcome: string, status_code: int, message: string, ticket: ?Ticket, integration_logs?: array<int, IntegrationLog>}
     */
    public function scan(string $ticketCode, string $gateLane = 'GATE-IN-01', string $scanMethod = 'API'): array
    {
        $queueConnection = (string) config('smartgate.queue_connection', 'redis');

        return DB::transaction(function () use ($ticketCode, $gateLane, $scanMethod, $queueConnection): array {
            /** @var Ticket|null $ticket */
            $ticket = Ticket::query()
                ->where('ticket_code', $ticketCode)
                ->lockForUpdate()
                ->first();

            if (! $ticket) {
                return [
                    'outcome' => self::OUTCOME_NOT_FOUND,
                    'status_code' => 404,
                    'message' => "Tiket dengan kode {$ticketCode} tidak ditemukan.",
                    'ticket' => null,
                ];
            }

            if ($ticket->isScannedIn()) {
                $scannedAt = $ticket->scanned_in_at
                    ? $ticket->scanned_in_at->timezone('Asia/Jakarta')->locale('id')->translatedFormat('d M Y, H:i:s').' WIB'
                    : '-';

                return [
                    'outcome' => self::OUTCOME_ALREADY_SCANNED,
                    'status_code' => 409,
                    'message' => sprintf(
                        'Tiket %s sudah pernah masuk pada %s (%s via %s).',
                        $ticket->ticket_code,
                        $scannedAt,
                        $ticket->gate_lane ?? 'GATE-IN-01',
                        $ticket->scan_method ?? 'API'
                    ),
                    'ticket' => $ticket,
                ];
            }

            $ticket->forceFill([
                'status' => Ticket::STATUS_SCANNED_IN,
                'gate_lane' => $gateLane,
                'scan_method' => $scanMethod,
                'scanned_in_at' => now(),
            ])->save();

            $coarriPayload = $this->buildCoarriPayload($ticket);
            $barrierPayload = $this->buildBarrierPayload($ticket);

            $coarriLog = IntegrationLog::create([
                'ticket_id' => $ticket->id,
                'correlation_id' => (string) Str::uuid(),
                'service_name' => IntegrationLog::SERVICE_COARRI,
                'endpoint' => (string) config('smartgate.coarri_webhook_url'),
                'request_payload' => $coarriPayload,
                'status' => IntegrationLog::STATUS_QUEUED,
                'retry_count' => 0,
            ]);

            $barrierLog = IntegrationLog::create([
                'ticket_id' => $ticket->id,
                'correlation_id' => (string) Str::uuid(),
                'service_name' => IntegrationLog::SERVICE_BARRIER_GATE,
                'endpoint' => (string) config('smartgate.barrier_gate_url'),
                'request_payload' => $barrierPayload,
                'status' => IntegrationLog::STATUS_QUEUED,
                'retry_count' => 0,
            ]);

            SendCoarriWebhookJob::dispatch($coarriLog->id)
                ->onConnection($queueConnection)
                ->afterCommit();

            TriggerBarrierGateJob::dispatch($barrierLog->id)
                ->onConnection($queueConnection)
                ->afterCommit();

            return [
                'outcome' => self::OUTCOME_SUCCESS,
                'status_code' => 200,
                'message' => "Gate-In berhasil untuk {$ticket->ticket_code}. Palang gerbang & laporan Coarri sedang diproses.",
                'ticket' => $ticket->fresh(),
                'integration_logs' => [$coarriLog, $barrierLog],
            ];
        });
    }

    private function buildCoarriPayload(Ticket $ticket): array
    {
        return [
            'event' => 'COARRI_GATE_IN',
            'ticket_code' => $ticket->ticket_code,
            'container_number' => $ticket->container_number,
            'plate_number' => $ticket->plate_number,
            'driver_name' => $ticket->driver_name,
            'cargo_type' => $ticket->cargo_type,
            'gate_lane' => $ticket->gate_lane,
            'scan_method' => $ticket->scan_method,
            'scanned_in_at' => $ticket->scanned_in_at?->toIso8601String(),
            'notes' => $ticket->notes,
        ];
    }

    private function buildBarrierPayload(Ticket $ticket): array
    {
        return [
            'command' => 'OPEN_BARRIER',
            'gate_lane' => $ticket->gate_lane ?? 'GATE-IN-01',
            'ticket_code' => $ticket->ticket_code,
            'plate_number' => $ticket->plate_number,
            'container_number' => $ticket->container_number,
            'triggered_at' => now()->toIso8601String(),
        ];
    }
}
