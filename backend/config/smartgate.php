<?php

return [
    'coarri_webhook_url' => env('COARRI_WEBHOOK_URL', 'http://127.0.0.1:8000/api/mock/coarri'),
    'barrier_gate_url' => env('BARRIER_GATE_URL', 'http://127.0.0.1:8000/api/mock/barrier-gate'),
    'queue_connection' => env('SMARTGATE_QUEUE_CONNECTION', env('QUEUE_CONNECTION', 'redis')),
    'webhook_timeout' => (int) env('SMARTGATE_WEBHOOK_TIMEOUT', 5),
    'retry_backoff' => [2, 5, 10],
];
