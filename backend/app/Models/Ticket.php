<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Ticket extends Model
{
    use HasFactory;

    public const STATUS_PENDING = 'PENDING';
    public const STATUS_SCANNED_IN = 'SCANNED_IN';

    protected $fillable = [
        'ticket_code',
        'container_number',
        'plate_number',
        'driver_name',
        'cargo_type',
        'notes',
        'status',
        'gate_lane',
        'scan_method',
        'scanned_in_at',
    ];

    protected function casts(): array
    {
        return [
            'scanned_in_at' => 'datetime',
        ];
    }

    public function integrationLogs(): HasMany
    {
        return $this->hasMany(IntegrationLog::class)->latest('id');
    }

    public function isScannedIn(): bool
    {
        return $this->status === self::STATUS_SCANNED_IN;
    }
}
