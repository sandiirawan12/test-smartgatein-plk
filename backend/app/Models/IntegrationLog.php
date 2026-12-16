<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class IntegrationLog extends Model
{
    use HasFactory;

    public const SERVICE_COARRI = 'COARRI_WEBHOOK';
    public const SERVICE_BARRIER_GATE = 'BARRIER_GATE';

    public const STATUS_QUEUED = 'QUEUED';
    public const STATUS_RETRYING = 'RETRYING';
    public const STATUS_SUCCESS = 'SUCCESS';
    public const STATUS_FAILED = 'FAILED';

    protected $fillable = [
        'ticket_id',
        'correlation_id',
        'service_name',
        'endpoint',
        'request_payload',
        'response_payload',
        'http_status',
        'status',
        'retry_count',
        'error_message',
        'processed_at',
    ];

    protected function casts(): array
    {
        return [
            'request_payload' => 'array',
            'response_payload' => 'array',
            'http_status' => 'integer',
            'retry_count' => 'integer',
            'processed_at' => 'datetime',
        ];
    }

    public function ticket(): BelongsTo
    {
        return $this->belongsTo(Ticket::class);
    }
}
