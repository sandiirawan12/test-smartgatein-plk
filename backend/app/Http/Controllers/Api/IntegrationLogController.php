<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\IntegrationLog;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class IntegrationLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = IntegrationLog::query()
            ->with('ticket:id,ticket_code,container_number,plate_number,driver_name,status')
            ->latest('id');

        if ($request->filled('service_name')) {
            $query->where('service_name', strtoupper(trim((string) $request->input('service_name'))));
        }

        if ($request->filled('status')) {
            $query->where('status', strtoupper(trim((string) $request->input('status'))));
        }

        if ($request->filled('ticket_id')) {
            $query->where('ticket_id', $request->integer('ticket_id'));
        }

        if ($request->filled('search')) {
            $term = trim((string) $request->input('search'));
            $query->whereHas('ticket', function ($q) use ($term) {
                $q->where('ticket_code', 'like', "%{$term}%")
                    ->orWhere('container_number', 'like', "%{$term}%");
            });
        }

        $perPage = min(max($request->integer('per_page', 15), 1), 100);
        $paginator = $query->paginate($perPage);

        return ApiResponse::success(
            data: $paginator->items(),
            message: 'Riwayat log integrasi berhasil diambil.',
            code: 'INTEGRATION_LOGS_FETCHED',
            meta: [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        );
    }
}
