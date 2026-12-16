<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->json([
    'service' => 'Smart Gate-In TPS API',
    'status' => 'ok',
    'health' => '/api/health',
]));
