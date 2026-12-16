<?php

use App\Http\Controllers\Api\GateScanController;
use App\Http\Controllers\Api\IntegrationLogController;
use App\Http\Controllers\Api\MockExternalController;
use App\Http\Controllers\Api\TicketController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json([
    'success' => true,
    'service' => 'smart-gate-in-api',
    'timestamp' => now()->toIso8601String(),
]));

Route::get('/tickets/stats', [TicketController::class, 'stats']);
Route::get('/tickets', [TicketController::class, 'index']);
Route::post('/tickets', [TicketController::class, 'store']);
Route::get('/tickets/{id}', [TicketController::class, 'show']);
Route::get('/tickets/{id}/gate-pass', [TicketController::class, 'gatePass']);

Route::post('/gate/scan', [GateScanController::class, 'scan']);

Route::get('/integration-logs', [IntegrationLogController::class, 'index']);

// Mock external TPS Coarri webhook & Automatic Barrier Gate receiver endpoints
Route::post('/mock/coarri', [MockExternalController::class, 'receiveCoarri']);
Route::post('/mock/barrier-gate', [MockExternalController::class, 'openBarrierGate']);
