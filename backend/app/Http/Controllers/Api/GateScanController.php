<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ScanGateRequest;
use App\Services\GateScanService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class GateScanController extends Controller
{
    public function __construct(private readonly GateScanService $gateScanService)
    {
    }

    public function scan(ScanGateRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $result = $this->gateScanService->scan(
            ticketCode: $validated['ticket_code'],
            gateLane: $validated['gate_lane'] ?? 'GATE-IN-01',
            scanMethod: $validated['scan_method'] ?? 'API',
        );

        if ($result['status_code'] === 200) {
            return ApiResponse::success(
                data: [
                    'ticket' => $result['ticket'],
                    'integration_logs' => $result['integration_logs'] ?? [],
                ],
                message: $result['message'],
                code: $result['outcome'],
                status: 200,
            );
        }

        return ApiResponse::error(
            message: $result['message'],
            code: $result['outcome'],
            status: $result['status_code'],
            data: $result['ticket'] ? ['ticket' => $result['ticket']] : null,
        );
    }
}
