<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTicketRequest;
use App\Models\Ticket;
use App\Services\GatePassPdfService;
use App\Services\TicketService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class TicketController extends Controller
{
    public function __construct(
        private readonly TicketService $ticketService,
        private readonly GatePassPdfService $gatePassPdfService,
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $paginator = $this->ticketService->list(
            filters: $request->only(['status', 'search']),
            perPage: (int) $request->integer('per_page', 10),
        );

        return ApiResponse::success(
            data: $paginator->items(),
            message: 'Daftar tiket berhasil diambil.',
            code: 'TICKETS_FETCHED',
            meta: [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'stats' => $this->ticketService->getStats(),
            ],
        );
    }

    public function store(StoreTicketRequest $request): JsonResponse
    {
        $ticket = $this->ticketService->create($request->validated());

        return ApiResponse::success(
            data: $ticket,
            message: 'Tiket Gate-In berhasil dibuat.',
            code: 'TICKET_CREATED',
            status: 201,
        );
    }

    public function show(string $id): JsonResponse
    {
        $ticket = $this->findTicket($id);
        if (! $ticket) {
            return ApiResponse::error(
                message: 'Tiket tidak ditemukan.',
                code: 'TICKET_NOT_FOUND',
                status: 404,
            );
        }

        $ticket->load('integrationLogs');

        return ApiResponse::success(
            data: array_merge($ticket->toArray(), [
                'qr_data_uri' => $this->gatePassPdfService->generateQrDataUri($ticket->ticket_code),
            ]),
            message: 'Detail tiket berhasil diambil.',
            code: 'TICKET_FETCHED',
        );
    }

    public function gatePass(string $id): Response|JsonResponse
    {
        $ticket = $this->findTicket($id);
        if (! $ticket) {
            return ApiResponse::error(
                message: 'Tiket tidak ditemukan.',
                code: 'TICKET_NOT_FOUND',
                status: 404,
            );
        }

        return $this->gatePassPdfService->download($ticket);
    }

    public function stats(): JsonResponse
    {
        return ApiResponse::success(
            data: $this->ticketService->getStats(),
            message: 'Statistik tiket berhasil diambil.',
            code: 'STATS_FETCHED',
        );
    }

    private function findTicket(string $identifier): ?Ticket
    {
        if (ctype_digit($identifier)) {
            return Ticket::find((int) $identifier);
        }

        return Ticket::where('ticket_code', strtoupper(trim($identifier)))->first();
    }
}
