<?php

namespace App\Services;

use App\Models\Ticket;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class TicketService
{
    public function list(array $filters = [], int $perPage = 10): LengthAwarePaginator
    {
        $query = Ticket::query()->latest('id');

        if (! empty($filters['status']) && in_array($filters['status'], [Ticket::STATUS_PENDING, Ticket::STATUS_SCANNED_IN], true)) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['search'])) {
            $term = trim((string) $filters['search']);
            $query->where(function ($q) use ($term) {
                $q->where('ticket_code', 'like', "%{$term}%")
                    ->orWhere('container_number', 'like', "%{$term}%")
                    ->orWhere('plate_number', 'like', "%{$term}%")
                    ->orWhere('driver_name', 'like', "%{$term}%");
            });
        }

        return $query->paginate(min(max($perPage, 1), 100));
    }

    public function create(array $data): Ticket
    {
        return Ticket::create([
            'ticket_code' => $this->generateUniqueCode(),
            'container_number' => $data['container_number'],
            'plate_number' => $data['plate_number'],
            'driver_name' => $data['driver_name'],
            'cargo_type' => $data['cargo_type'] ?? 'FCL 40FT',
            'notes' => $data['notes'] ?? null,
            'status' => Ticket::STATUS_PENDING,
        ]);
    }

    public function getStats(): array
    {
        $row = DB::selectOne("
            SELECT
                COUNT(*) AS total_tickets,
                COALESCE(SUM(CASE WHEN status = ? THEN 1 ELSE 0 END), 0) AS pending_tickets,
                COALESCE(SUM(CASE WHEN status = ? THEN 1 ELSE 0 END), 0) AS scanned_in_tickets,
                (SELECT COUNT(*) FROM integration_logs WHERE status = 'SUCCESS') AS integration_success,
                (SELECT COUNT(*) FROM integration_logs WHERE status = 'FAILED') AS integration_failed
            FROM tickets
        ", [Ticket::STATUS_PENDING, Ticket::STATUS_SCANNED_IN]);

        return [
            'total_tickets' => (int) ($row->total_tickets ?? 0),
            'pending_tickets' => (int) ($row->pending_tickets ?? 0),
            'scanned_in_tickets' => (int) ($row->scanned_in_tickets ?? 0),
            'integration_success' => (int) ($row->integration_success ?? 0),
            'integration_failed' => (int) ($row->integration_failed ?? 0),
        ];
    }

    private function generateUniqueCode(): string
    {
        do {
            $code = sprintf('SGI-%s-%s', now()->format('Ymd'), strtoupper(Str::random(6)));
        } while (Ticket::where('ticket_code', $code)->exists());

        return $code;
    }
}
