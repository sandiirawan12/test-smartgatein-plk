<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class MockExternalController extends Controller
{
    public function receiveCoarri(Request $request): JsonResponse
    {
        $attempt = (int) $request->header('X-Retry-Attempt', 1);
        $notes = strtoupper((string) $request->input('notes', ''));

        if (str_contains($notes, 'SIMULATE_FAIL')) {
            return response()->json([
                'acknowledged' => false,
                'report_type' => 'COARRI',
                'error' => 'Simulated permanent TPS host failure.',
                'attempt' => $attempt,
            ], 500);
        }

        if (str_contains($notes, 'SIMULATE_RETRY') && $attempt === 1) {
            return response()->json([
                'acknowledged' => false,
                'report_type' => 'COARRI',
                'error' => 'Simulated transient timeout on first Coarri attempt.',
                'attempt' => $attempt,
            ], 503);
        }

        return response()->json([
            'acknowledged' => true,
            'report_type' => 'COARRI',
            'reference_id' => 'COARRI-'.strtoupper(Str::random(8)),
            'ticket_code' => $request->input('ticket_code'),
            'container_number' => $request->input('container_number'),
            'attempt' => $attempt,
            'received_at' => now()->toIso8601String(),
        ], 200);
    }

    public function openBarrierGate(Request $request): JsonResponse
    {
        $attempt = (int) $request->header('X-Retry-Attempt', 1);

        return response()->json([
            'gate_status' => 'OPENED',
            'barrier_arm' => 'UP',
            'controller_ack_id' => 'BG-'.strtoupper(Str::random(6)),
            'gate_lane' => $request->input('gate_lane', 'GATE-IN-01'),
            'ticket_code' => $request->input('ticket_code'),
            'plate_number' => $request->input('plate_number'),
            'attempt' => $attempt,
            'opened_at' => now()->toIso8601String(),
        ], 200);
    }
}
