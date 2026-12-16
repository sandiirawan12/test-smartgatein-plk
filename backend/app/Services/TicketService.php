<?php

namespace App\Services;

use App\Models\IntegrationLog;
use App\Models\Ticket;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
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
        return [
            'total_tickets' => Ticket::count(),
            'pending_tickets' => Ticket::where('status', Ticket::STATUS_PENDING)->count(),
            'scanned_in_tickets' => Ticket::where('status', Ticket::STATUS_SCANNED_IN)->count(),
            'integration_success' => IntegrationLog::where('status', IntegrationLog::STATUS_SUCCESS)->count(),
            'integration_failed' => IntegrationLog::where('status', IntegrationLog::STATUS_FAILED)->count(),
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
